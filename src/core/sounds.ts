export type UiSound = 'tap' | 'session-start' | 'session-end' | 'timer-end';

const SOUND_PATTERNS: Record<UiSound, Array<{ frequency: number; duration: number; delay: number }>> = {
  tap: [{ frequency: 660, duration: 0.045, delay: 0 }],
  'session-start': [
    { frequency: 523, duration: 0.11, delay: 0 },
    { frequency: 659, duration: 0.13, delay: 0.1 },
  ],
  'session-end': [
    { frequency: 659, duration: 0.11, delay: 0 },
    { frequency: 523, duration: 0.16, delay: 0.11 },
  ],
  'timer-end': [
    { frequency: 784, duration: 0.12, delay: 0 },
    { frequency: 988, duration: 0.2, delay: 0.13 },
  ],
};

let audioContext: AudioContext | null = null;
let audioFailureReported = false;

function reportAudioFailure(error: unknown): void {
  if (audioFailureReported) return;
  audioFailureReported = true;
  console.warn('Efek suara tidak dapat diputar:', error);
}

export function playUiSound(sound: UiSound): void {
  if (typeof window === 'undefined' || !window.AudioContext) return;

  try {
    audioContext ??= new window.AudioContext();
    if (audioContext.state === 'suspended') void audioContext.resume().catch(reportAudioFailure);

    const now = audioContext.currentTime;
    for (const note of SOUND_PATTERNS[sound]) {
      const startAt = now + note.delay;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note.frequency, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.12, startAt + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + note.duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + note.duration + 0.01);
    }
  } catch (error) {
    reportAudioFailure(error);
  }
}
