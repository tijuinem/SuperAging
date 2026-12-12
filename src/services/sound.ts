class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;
  private volume: number = 0.6;

  constructor() {
    // Lazy initialized on first user gesture
  }

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public playTone(freq: number, type: OscillatorType = 'sine', duration: number = 0.15, delay: number = 0) {
    if (!this.enabled) return;
    try {
      this.initContext();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);

      const startTime = this.ctx.currentTime + delay;
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(this.volume * 0.4, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration);
    } catch {
      // Audio playback fails silently if restricted
    }
  }

  public playClick() {
    this.playTone(480, 'sine', 0.06);
  }

  public playFlip() {
    this.playTone(320, 'triangle', 0.09);
  }

  public playSuccess() {
    if (!this.enabled) return;
    // Pleasant major triad arpeggio
    this.playTone(523.25, 'triangle', 0.15, 0);       // C5
    this.playTone(659.25, 'triangle', 0.15, 0.08);    // E5
    this.playTone(783.99, 'triangle', 0.22, 0.16);    // G5
    this.playTone(1046.50, 'triangle', 0.35, 0.24);   // C6
  }

  public playCorrect() {
    if (!this.enabled) return;
    this.playTone(587.33, 'sine', 0.12, 0);     // D5
    this.playTone(880.00, 'sine', 0.25, 0.09);  // A5
  }

  public playBonus() {
    if (!this.enabled) return;
    this.playTone(783.99, 'triangle', 0.12, 0);       // G5
    this.playTone(1046.50, 'triangle', 0.16, 0.07);   // C6
    this.playTone(1318.51, 'triangle', 0.22, 0.14);   // E6
  }

  public playError() {
    if (!this.enabled) return;
    // Gentle low buzz, not jarring
    this.playTone(220, 'sawtooth', 0.18, 0);
    this.playTone(196, 'sawtooth', 0.22, 0.12);
  }

  public playWrong() {
    this.playError();
  }

  public playVictory() {
    if (!this.enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 'triangle', 0.2, idx * 0.11);
    });
  }

  public playSimonTone(index: number) {
    const freqs = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]; // C4, D4, E4, G4, A4, C5
    const freq = freqs[index % freqs.length] || 330;
    this.playTone(freq, 'sine', 0.28);
  }
}

export const sound = new SoundEngine();
