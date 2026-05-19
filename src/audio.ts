type ToneName = "boot" | "scroll" | "confirm" | "button" | "pause" | "error";

const tones: Record<ToneName, [number, number]> = {
  boot: [196, 0.18],
  scroll: [520, 0.045],
  confirm: [760, 0.09],
  button: [330, 0.05],
  pause: [180, 0.12],
  error: [100, 0.16],
};

export class ArcadeAudio {
  private context?: AudioContext;

  constructor(private getMuted: () => boolean) {}

  play(name: ToneName) {
    if (this.getMuted()) return;
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    this.context ??= new AudioContextCtor();

    const [frequency, duration] = tones[name];
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "square";
    oscillator.frequency.value = frequency;
    gain.gain.value = 0.0001;
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start();
    gain.gain.exponentialRampToValueAtTime(0.07, this.context.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + duration);
    oscillator.stop(this.context.currentTime + duration + 0.01);
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

