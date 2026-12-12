/**
 * Motor de sonidos de animales.
 *
 * Funciona en dos capas:
 *  1. FICHEROS DE AUDIO (preferente): si existe un archivo en
 *     `src/assets/sounds/animals/<id>.mp3` o `<id>.ogg`, se reproduce ese audio.
 *     Ids válidos: perro, gato, vaca, pato, oveja, rana.
 *     Si hay ambos formatos, se prioriza el .ogg.
 *  2. SÍNTESIS PROCEDURAL (respaldo): si no hay archivo para un animal, se genera
 *     una vocalización naturalista con la Web Audio API.
 *
 *  - 🐶 Perro: ladrido doble con filtrado de formantes
 *  - 🐱 Gato: "miau" de tres fases con vibrato felino
 *  - 🐮 Vaca: mugido grave de pecho con doble formante
 *  - 🦆 Pato: graznido nasal de doble impulso
 *  - 🐑 Oveja: balido con trémolo de 13Hz
 *  - 🐸 Rana: croar gutural con tren de pulsos AM
 */

/**
 * Carga todos los audios disponibles en la carpeta de sonidos de animales.
 * Vite (import.meta.glob) devuelve la URL final de cada archivo, por lo que
 * funciona igual en desarrollo y en la app empaquetada.
 */
const soundModules = import.meta.glob('../assets/sounds/animals/*.{mp3,ogg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Mapa id de animal -> URL del fichero de audio. */
const ANIMAL_SOUND_FILES: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  const isOgg = (p: string) => p.toLowerCase().endsWith('.ogg');
  // Se ordena para que el .ogg tenga prioridad si existen ambos formatos.
  Object.keys(soundModules)
    .sort((a, b) => Number(isOgg(b)) - Number(isOgg(a)))
    .forEach((filePath) => {
      const id = filePath.split('/').pop()!.replace(/\.(mp3|ogg)$/i, '').toLowerCase();
      if (!map[id]) map[id] = soundModules[filePath];
    });
  return map;
})();

class AnimalSoundEngine {
  private ctx: AudioContext | null = null;
  private volume: number = 0.75;
  private noiseBuffer: AudioBuffer | null = null;
  private fileAudios: Map<string, HTMLAudioElement> = new Map();

  /** Reproduce el fichero del animal si existe. Devuelve true si lo intentó. */
  private playFileSound(animalId: string): boolean {
    const url = ANIMAL_SOUND_FILES[animalId];
    if (!url || typeof Audio === 'undefined') return false;

    try {
      // Se cachea un elemento base para tener el audio precargado y se clona
      // en cada reproducción para permitir sonidos solapados o repetidos.
      let base = this.fileAudios.get(url);
      if (!base) {
        base = new Audio(url);
        base.preload = 'auto';
        this.fileAudios.set(url, base);
      }

      const player = base.cloneNode(true) as HTMLAudioElement;
      player.volume = this.volume;
      const played = player.play();
      if (played && typeof played.catch === 'function') {
        played.catch(() => this.playSynthSound(animalId));
      }
      return true;
    } catch {
      return false;
    }
  }

  private initContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // Pre-create 1 second of noise buffer for acoustic breath/attacks
    if (this.ctx && !this.noiseBuffer) {
      const bufferSize = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  /**
   * 🐶 Dog Bark: Two realistic energetic barks with vocal throat + air punch
   */
  public playDogBark() {
    const ctx = this.initContext();
    if (!ctx) return;

    const renderSingleBark = (timeOffset: number, pitchFactor = 1, volumeFactor = 1) => {
      const t0 = ctx.currentTime + timeOffset;
      const duration = 0.16;

      // 1. Throat vocal chord oscillator (sawtooth with pitch bend)
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      const formant1 = ctx.createBiquadFilter();
      const formant2 = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360 * pitchFactor, t0);
      osc.frequency.exponentialRampToValueAtTime(130 * pitchFactor, t0 + duration);

      // Formants simulating dog vocal tract
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(480, t0);
      formant1.Q.setValueAtTime(3.5, t0);

      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(1250, t0);
      formant2.Q.setValueAtTime(4.0, t0);

      oscGain.gain.setValueAtTime(0.001, t0);
      oscGain.gain.linearRampToValueAtTime(this.volume * 0.7 * volumeFactor, t0 + 0.02);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      // 2. Breath / snap noise burst for the bark attack
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const noiseFilter = ctx.createBiquadFilter();
        const noiseGain = ctx.createGain();

        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(800, t0);
        noiseFilter.Q.setValueAtTime(2.0, t0);

        noiseGain.gain.setValueAtTime(0.001, t0);
        noiseGain.gain.linearRampToValueAtTime(this.volume * 0.45 * volumeFactor, t0 + 0.015);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(ctx.destination);

        noise.start(t0);
        noise.stop(t0 + 0.09);
      }

      // Connect vocal route
      osc.connect(formant1);
      formant1.connect(oscGain);
      osc.connect(formant2);
      formant2.connect(oscGain);
      oscGain.connect(ctx.destination);

      osc.start(t0);
      osc.stop(t0 + duration);
    };

    renderSingleBark(0, 1.05, 1.0);
    renderSingleBark(0.18, 0.92, 0.85);
  }

  /**
   * 🐱 Cat Meow: Natural "M-ee-ow" curve with feline vibrato & vowel shifting
   */
  public playCatMeow() {
    const ctx = this.initContext();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    const duration = 0.52;

    // Pitch oscillator with rising and falling glide
    const osc = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    const vibratoGain = ctx.createGain();
    const mainGain = ctx.createGain();
    const formantFilter = ctx.createBiquadFilter();
    const bodyFilter = ctx.createBiquadFilter();

    osc.type = 'triangle';

    // "M-ee-ow" pitch trajectory:
    // Starts at 380Hz, peaks at 580Hz around 0.22s, then glides down to 390Hz
    osc.frequency.setValueAtTime(360, t0);
    osc.frequency.exponentialRampToValueAtTime(580, t0 + 0.22);
    osc.frequency.exponentialRampToValueAtTime(370, t0 + duration);

    // Subtle 5.5Hz vibrato (typical cat purr/vibrato inflection)
    vibrato.frequency.setValueAtTime(5.5, t0);
    vibratoGain.gain.setValueAtTime(10, t0);
    vibrato.connect(osc.frequency);

    // Formant filter: opens from 650Hz to 2100Hz on "ee" and closes down to 900Hz on "ow"
    formantFilter.type = 'bandpass';
    formantFilter.frequency.setValueAtTime(650, t0);
    formantFilter.frequency.exponentialRampToValueAtTime(1950, t0 + 0.22);
    formantFilter.frequency.exponentialRampToValueAtTime(950, t0 + duration);
    formantFilter.Q.setValueAtTime(3.0, t0);

    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(2600, t0);

    // Amplitude envelope
    mainGain.gain.setValueAtTime(0.001, t0);
    mainGain.gain.linearRampToValueAtTime(this.volume * 0.75, t0 + 0.12);
    mainGain.gain.setValueAtTime(this.volume * 0.7, t0 + 0.35);
    mainGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(formantFilter);
    formantFilter.connect(bodyFilter);
    bodyFilter.connect(mainGain);
    mainGain.connect(ctx.destination);

    vibrato.start(t0);
    osc.start(t0);
    vibrato.stop(t0 + duration);
    osc.stop(t0 + duration);
  }

  /**
   * 🐮 Cow Moo: Deep resonant chest fundamental (90-105Hz) with warm throat acoustics
   */
  public playCowMoo() {
    const ctx = this.initContext();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    const duration = 0.75;

    // Dual harmonic oscillators for warm chest resonance
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter1 = ctx.createBiquadFilter();
    const filter2 = ctx.createBiquadFilter();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(102, t0);
    osc1.frequency.linearRampToValueAtTime(112, t0 + 0.25);
    osc1.frequency.linearRampToValueAtTime(94, t0 + duration);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(103, t0);
    osc2.frequency.linearRampToValueAtTime(113, t0 + 0.25);
    osc2.frequency.linearRampToValueAtTime(95, t0 + duration);

    // Octave sub-harmonic
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(51, t0);
    osc3.frequency.linearRampToValueAtTime(47, t0 + duration);

    // Warm cow muzzle resonance
    filter1.type = 'lowpass';
    filter1.frequency.setValueAtTime(320, t0);
    filter1.frequency.linearRampToValueAtTime(450, t0 + 0.3);
    filter1.frequency.linearRampToValueAtTime(280, t0 + duration);
    filter1.Q.setValueAtTime(3.0, t0);

    filter2.type = 'bandpass';
    filter2.frequency.setValueAtTime(260, t0);
    filter2.Q.setValueAtTime(2.5, t0);

    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(this.volume * 0.85, t0 + 0.16);
    gain.gain.setValueAtTime(this.volume * 0.8, t0 + 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc1.connect(filter1);
    osc2.connect(filter1);
    osc3.connect(filter2);
    filter1.connect(gain);
    filter2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(t0);
    osc2.start(t0);
    osc3.start(t0);
    osc1.stop(t0 + duration);
    osc2.stop(t0 + duration);
    osc3.stop(t0 + duration);
  }

  /**
   * 🦆 Duck Quack: Fast nasal double-burst with characteristic duck beak resonance
   */
  public playDuckQuack() {
    const ctx = this.initContext();
    if (!ctx) return;

    const renderQuackBurst = (offset: number, scale = 1, volumeFactor = 1) => {
      const t0 = ctx.currentTime + offset;
      const duration = 0.14;

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      const nasalFormant1 = ctx.createBiquadFilter();
      const nasalFormant2 = ctx.createBiquadFilter();

      // Sharp pulse wave
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(380 * scale, t0);
      osc.frequency.exponentialRampToValueAtTime(240 * scale, t0 + duration);

      // Duck bill nasal formants (sharp resonant peaks at 750Hz and 1650Hz)
      nasalFormant1.type = 'bandpass';
      nasalFormant1.frequency.setValueAtTime(760, t0);
      nasalFormant1.Q.setValueAtTime(6.0, t0);

      nasalFormant2.type = 'bandpass';
      nasalFormant2.frequency.setValueAtTime(1650, t0);
      nasalFormant2.Q.setValueAtTime(5.5, t0);

      oscGain.gain.setValueAtTime(0.001, t0);
      oscGain.gain.linearRampToValueAtTime(this.volume * 0.85 * volumeFactor, t0 + 0.02);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(nasalFormant1);
      nasalFormant1.connect(oscGain);
      osc.connect(nasalFormant2);
      nasalFormant2.connect(oscGain);
      oscGain.connect(ctx.destination);

      osc.start(t0);
      osc.stop(t0 + duration);
    };

    renderQuackBurst(0, 1.05, 1.0);
    renderQuackBurst(0.18, 0.95, 0.88);
  }

  /**
   * 🐑 Sheep Bleat: Classic vocal flutter with 13Hz pitch-amplitude tremolo
   */
  public playSheepBleat() {
    const ctx = this.initContext();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    const duration = 0.62;

    const osc = ctx.createOscillator();
    const tremolo = ctx.createOscillator();
    const tremoloGain = ctx.createGain();
    const amGain = ctx.createGain();
    const mainGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(205, t0);
    osc.frequency.linearRampToValueAtTime(195, t0 + duration);

    // 13.5Hz sheep bleat wobble (FM)
    tremolo.frequency.setValueAtTime(13.5, t0);
    tremoloGain.gain.setValueAtTime(18, t0);
    tremolo.connect(osc.frequency);

    // Nasal vowel filter
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(880, t0);
    filter.Q.setValueAtTime(3.2, t0);

    // Fast amplitude flutter (AM)
    const amOsc = ctx.createOscillator();
    const amDepth = ctx.createGain();
    amOsc.frequency.setValueAtTime(13.5, t0);
    amDepth.gain.setValueAtTime(0.25, t0);
    amOsc.connect(amDepth);

    mainGain.gain.setValueAtTime(0.001, t0);
    mainGain.gain.linearRampToValueAtTime(this.volume * 0.78, t0 + 0.06);
    mainGain.gain.setValueAtTime(this.volume * 0.72, t0 + 0.4);
    mainGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(filter);
    filter.connect(mainGain);
    mainGain.connect(ctx.destination);

    tremolo.start(t0);
    amOsc.start(t0);
    osc.start(t0);

    tremolo.stop(t0 + duration);
    amOsc.stop(t0 + duration);
    osc.stop(t0 + duration);
  }

  /**
   * 🐸 Frog Croak: Deep rhythmic vocal-sac click train with double guttural pulse
   */
  public playFrogCroak() {
    const ctx = this.initContext();
    if (!ctx) return;

    const renderSingleCroak = (offset: number, scale = 1, volumeFactor = 1) => {
      const t0 = ctx.currentTime + offset;
      const duration = 0.16;

      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const mainGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      // Vocal sac fundamental
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160 * scale, t0);
      osc.frequency.linearRampToValueAtTime(115 * scale, t0 + duration);

      // Low frequency vocal-sac pulse clicks (55Hz amplitude chop)
      lfo.type = 'square';
      lfo.frequency.setValueAtTime(55, t0);
      lfoGain.gain.setValueAtTime(0.35, t0);
      lfo.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, t0);
      filter.Q.setValueAtTime(4.0, t0);

      mainGain.gain.setValueAtTime(0.001, t0);
      mainGain.gain.linearRampToValueAtTime(this.volume * 0.85 * volumeFactor, t0 + 0.02);
      mainGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(filter);
      filter.connect(mainGain);
      mainGain.connect(ctx.destination);

      lfo.start(t0);
      osc.start(t0);
      lfo.stop(t0 + duration);
      osc.stop(t0 + duration);
    };

    renderSingleCroak(0, 1.05, 1.0);
    renderSingleCroak(0.18, 0.95, 0.9);
  }

  /**
   * Play animal by key: usa el fichero de audio si existe; si no, la síntesis.
   */
  public playAnimalSound(animalId: string) {
    if (this.playFileSound(animalId)) return;
    this.playSynthSound(animalId);
  }

  /** Vocalización sintetizada (respaldo cuando no hay fichero de audio). */
  private playSynthSound(animalId: string) {
    switch (animalId) {
      case 'perro':
        this.playDogBark();
        break;
      case 'gato':
        this.playCatMeow();
        break;
      case 'vaca':
        this.playCowMoo();
        break;
      case 'pato':
        this.playDuckQuack();
        break;
      case 'oveja':
        this.playSheepBleat();
        break;
      case 'rana':
        this.playFrogCroak();
        break;
      default:
        this.playDogBark();
        break;
    }
  }
}

export const animalSounds = new AnimalSoundEngine();
