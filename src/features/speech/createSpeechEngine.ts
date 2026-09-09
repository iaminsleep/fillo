import type { Fillo } from "@/sdk/fillo";
import { ParakeetSpeechEngine } from "./parakeet/ParakeetSpeechEngine";
import type { SpeechEngine } from "./core/SpeechEngine";
import { speechWorkerUrl } from "@/features/speech/parakeet/workerUrl";

export function createSpeechEngine(fillo: Fillo): SpeechEngine {
  const { localModelBaseUrl } = fillo.config.speech;
  return new ParakeetSpeechEngine(
    {
      encoder: `${localModelBaseUrl}/encoder-model.int8.onnx`,
      decoder: `${localModelBaseUrl}/decoder_joint-model.int8.onnx`,
      tokenizer: `${localModelBaseUrl}/vocab.txt`,
    },

    speechWorkerUrl(localModelBaseUrl),
  );
}
