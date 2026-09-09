

type Release = () => Promise<void>;

let holder: Release | null = null;

export async function claimMicrophone(release: Release): Promise<void> {
  const previous = holder;
  holder = release;
  if (previous && previous !== release) {
    await previous();
  }
}

export function releaseMicrophone(release: Release): void {
  if (holder === release) holder = null;
}

export function resetMicrophoneForTests(): void {
  holder = null;
}
