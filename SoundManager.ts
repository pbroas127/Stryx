
class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private isMusicPlaying = false;
  private isMenuMusic = false;
  private musicElement: HTMLAudioElement | null = null;
  private musicSource: MediaElementAudioSourceNode | null = null;

  // Encoded URL to handle spaces correctly in the file path
  private readonly MUSIC_URL = 'https://raw.githubusercontent.com/pbroas127/Siege-Remake/main/Strategic%20Echoes%20in%20the%20Park.mp3';

  constructor() {}

  private init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    this.musicGain.connect(this.masterGain);
  }

  public playMenuSelect() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(260, this.ctx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  public playMenuBack() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  public playMove() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  public playCapture() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    
    const bufferSize = this.ctx.sampleRate * 0.3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, this.ctx.currentTime);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    const osc = this.ctx.createOscillator();
    const impactGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(80, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.4);
    impactGain.gain.setValueAtTime(0.8, this.ctx.currentTime);
    impactGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.4);

    osc.connect(impactGain);
    impactGain.connect(this.masterGain);

    noise.start();
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  public startMenuMusic() {
    this.startMusic(true);
  }

  public startMusic(isMenu = false) {
    this.init();
    if (!this.ctx || !this.musicGain) return;
    
    // Check if same type of music is already playing to avoid restarts
    if (this.isMusicPlaying && this.isMenuMusic === isMenu) return;

    this.isMusicPlaying = true;
    this.isMenuMusic = isMenu;

    if (!this.musicElement) {
      this.musicElement = new Audio(this.MUSIC_URL);
      this.musicElement.loop = true;
      this.musicElement.crossOrigin = 'anonymous';
      
      this.musicSource = this.ctx.createMediaElementSource(this.musicElement);
      this.musicSource.connect(this.musicGain);
    }

    // Modern browsers require a user interaction to resume the context
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.musicElement.play().catch(err => {
      console.warn("Audio playback failed (usually due to lack of user gesture):", err);
      this.isMusicPlaying = false;
    });
  }

  public stopMusic() {
    if (this.musicElement) {
      this.musicElement.pause();
      this.musicElement.currentTime = 0;
    }
    this.isMusicPlaying = false;
    this.isMenuMusic = false;
  }
}

export const soundManager = new SoundManager();
