import { SPEECH_SAMPLE_RATE } from "../config";
import { Resampler } from "./resample";

const WORKLET_PROCESSOR_NAME = "speech-capture-processor";

const WORKLET_SOURCE = `
class SpeechCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0]?.[0];
    if (input && input.length > 0) {
      this.port.postMessage(new Float32Array(input));
    }
    return true;
  }
}
registerProcessor("${WORKLET_PROCESSOR_NAME}", SpeechCaptureProcessor);
`;

const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

export class AudioCaptureService {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private sinkNode: GainNode | null = null;
  private resampler: Resampler | null = null;
  private recording = false;
  private captureSampleRate = SPEECH_SAMPLE_RATE;
  private chunkListeners = new Set<(chunk: Float32Array) => void>();

  get isRecording(): boolean {
    return this.recording;
  }

  onChunk(cb: (chunk: Float32Array) => void): () => void {
    this.chunkListeners.add(cb);
    return () => this.chunkListeners.delete(cb);
  }

  get sampleRate(): number {
    return this.captureSampleRate;
  }

  async start(): Promise<void> {
    if (this.recording) return;

    this.stream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
    this.audioContext = new AudioContext();
    this.captureSampleRate = this.audioContext.sampleRate;
    this.sourceNode = this.audioContext.createMediaStreamSource(this.stream);
    this.resampler = new Resampler(this.captureSampleRate, SPEECH_SAMPLE_RATE);

    this.sinkNode = this.audioContext.createGain();
    this.sinkNode.gain.value = 0;
    this.sinkNode.connect(this.audioContext.destination);

    this.recording = true;

    const workletOk = await this.tryStartWorklet();
    if (!workletOk) {
      this.startScriptProcessor();
    }

    if (this.audioContext.state === "suspended") {
      await this.audioContext.resume().catch(() => undefined);
    }
  }

  stop(): void {
    if (!this.recording && !this.audioContext) return;
    this.recording = false;
    this.teardown();
  }

  private ingest(block: Float32Array) {
    if (!this.recording || !this.resampler) return;
    const resampled = this.resampler.process(block);
    if (resampled.length === 0) return;
    for (const cb of this.chunkListeners) cb(resampled);
  }

  private async tryStartWorklet(): Promise<boolean> {
    if (!this.audioContext || !this.sourceNode || !this.sinkNode) return false;
    if (!this.audioContext.audioWorklet) return false;
    try {
      const blob = new Blob([WORKLET_SOURCE], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      await this.audioContext.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);

      this.workletNode = new AudioWorkletNode(this.audioContext, WORKLET_PROCESSOR_NAME);
      this.workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
        this.ingest(event.data);
      };
      this.sourceNode.connect(this.workletNode);
      this.workletNode.connect(this.sinkNode);
      return true;
    } catch {
      return false;
    }
  }

  private startScriptProcessor() {
    if (!this.audioContext || !this.sourceNode || !this.sinkNode) return;
    const bufferSize = 4096;
    this.processorNode = this.audioContext.createScriptProcessor(bufferSize, 1, 1);
    this.processorNode.onaudioprocess = (event) => {
      this.ingest(new Float32Array(event.inputBuffer.getChannelData(0)));
    };
    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.sinkNode);
  }

  private teardown() {
    this.disconnectNodes();
    this.cleanupStream();
    this.resampler?.reset();
    this.resampler = null;
    void this.audioContext?.close().catch(() => undefined);
    this.audioContext = null;
  }

  private disconnectNodes() {
    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      try {
        this.workletNode.disconnect();
      } catch {

      }
      this.workletNode = null;
    }
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {

      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {

      }
      this.sourceNode = null;
    }
    if (this.sinkNode) {
      try {
        this.sinkNode.disconnect();
      } catch {

      }
      this.sinkNode = null;
    }
  }

  private cleanupStream() {
    if (!this.stream) return;
    for (const track of this.stream.getTracks()) {
      track.stop();
    }
    this.stream = null;
  }
}
