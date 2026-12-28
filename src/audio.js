// 16-bit Chiptune Music & Retro SFX Engine (Web Audio API — zero external assets)

class RetroAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.currentTrack = null;
    this.stepTimer = null;
    this.stepIndex = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.stopMusic();
    } else if (this.currentTrack) {
      const track = this.currentTrack;
      this.currentTrack = null;
      this.playMusic(track);
    }
  }

  noteToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  tone(freq, duration, type = 'square', volume = 0.08, slideTo = null, delay = 0) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration, volume = 0.09, filterFreq = 1200, delay = 0) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  // Retro Sound Effects
  sfxSelect() {
    this.tone(520, 0.05, 'square', 0.06);
    this.tone(760, 0.07, 'square', 0.06, null, 0.045);
  }

  sfxMove() {
    this.tone(320, 0.035, 'square', 0.04);
  }

  sfxPunch() {
    this.noise(0.07, 0.11, 900);
    this.tone(180, 0.07, 'triangle', 0.1, 65);
  }

  sfxHit() {
    this.noise(0.09, 0.13, 600);
    this.tone(135, 0.09, 'sawtooth', 0.09, 55);
  }

  sfxHurt() {
    this.tone(240, 0.12, 'sawtooth', 0.1, 90);
    this.noise(0.1, 0.1, 450);
  }

  sfxJump() {
    this.tone(220, 0.11, 'square', 0.06, 480);
  }

  sfxDash() {
    this.noise(0.08, 0.08, 2200);
    this.tone(420, 0.08, 'triangle', 0.05, 190);
  }

  sfxSpecial(kind = 'energy') {
    if (kind === 'thunder') {
      this.noise(0.24, 0.14, 700);
      this.tone(680, 0.16, 'sawtooth', 0.08, 120);
    } else if (kind === 'shield') {
      this.tone(880, 0.06, 'triangle', 0.09, 1320);
      this.tone(660, 0.1, 'square', 0.05, 440, 0.05);
    } else if (kind === 'laser') {
      this.tone(980, 0.18, 'sawtooth', 0.07, 320);
    } else if (kind === 'claw') {
      this.noise(0.08, 0.12, 3000);
      this.tone(540, 0.07, 'sawtooth', 0.07, 920);
    } else if (kind === 'doom') {
      this.tone(140, 0.25, 'sawtooth', 0.1, 65);
      this.tone(210, 0.2, 'square', 0.06, 95, 0.04);
    } else {
      this.tone(480, 0.14, 'square', 0.07, 820);
    }
  }

  sfxUltimate() {
    const notes = [330, 440, 554, 659, 880];
    notes.forEach((n, i) => {
      this.tone(n, 0.14, 'square', 0.08, null, i * 0.045);
    });
    this.noise(0.32, 0.12, 1000, 0.1);
  }

  sfxTag() {
    this.tone(440, 0.05, 'triangle', 0.08, 880);
    this.tone(660, 0.08, 'square', 0.06, 990, 0.04);
  }

  sfxPickup() {
    this.tone(587, 0.06, 'square', 0.07);
    this.tone(880, 0.1, 'square', 0.07, null, 0.06);
  }

  sfxExplosion() {
    this.noise(0.35, 0.15, 350);
    this.tone(110, 0.3, 'sawtooth', 0.11, 32);
  }

  sfxVictory() {
    const fanfare = [523, 659, 784, 1046];
    fanfare.forEach((n, i) => {
      this.tone(n, i === 3 ? 0.35 : 0.12, 'square', 0.08, null, i * 0.11);
    });
  }

  // Heroic & Ominous 8-bit/16-bit Loops
  playMusic(trackName) {
    if (this.currentTrack === trackName && this.stepTimer) return;
    this.stopMusic();
    this.currentTrack = trackName;
    if (!this.enabled || !trackName) return;

    const TRACKS = {
      title: {
        tempoMs: 175,
        lead: [52, 0, 52, 55, 59, 0, 57, 55, 52, 0, 48, 50, 52, 0, 0, 0,
               55, 0, 55, 59, 64, 0, 62, 59, 57, 0, 55, 54, 52, 0, 0, 0],
        bass: [40, 40, 40, 40, 43, 43, 43, 43, 36, 36, 38, 38, 40, 40, 40, 40,
               43, 43, 43, 43, 48, 48, 47, 47, 45, 45, 43, 42, 40, 40, 40, 40],
      },
      action: {
        tempoMs: 135,
        lead: [64, 0, 64, 67, 64, 62, 60, 0, 59, 0, 60, 62, 64, 0, 0, 0,
               67, 0, 67, 71, 69, 67, 64, 0, 62, 64, 62, 59, 64, 0, 0, 0],
        bass: [40, 40, 47, 40, 45, 45, 48, 45, 43, 43, 47, 43, 40, 40, 47, 40,
               43, 43, 50, 43, 45, 45, 52, 45, 47, 47, 50, 47, 40, 40, 47, 40],
      },
      doom: {
        tempoMs: 120,
        lead: [52, 53, 52, 0, 55, 53, 52, 48, 52, 53, 57, 0, 55, 53, 52, 0,
               59, 60, 59, 0, 64, 60, 59, 55, 57, 55, 53, 52, 48, 47, 52, 0],
        bass: [36, 36, 36, 43, 37, 37, 37, 44, 36, 36, 40, 36, 35, 35, 39, 35,
               40, 40, 40, 47, 41, 41, 41, 48, 38, 38, 37, 37, 36, 35, 36, 36],
      },
      battleworld: {
        tempoMs: 155,
        lead: [60, 0, 63, 67, 66, 0, 63, 60, 58, 0, 60, 63, 62, 0, 55, 0,
               67, 0, 70, 72, 70, 67, 66, 63, 62, 0, 63, 62, 60, 0, 0, 0],
        bass: [36, 36, 43, 36, 39, 39, 46, 39, 34, 34, 41, 34, 31, 31, 38, 31,
               36, 36, 43, 36, 41, 41, 48, 41, 38, 38, 43, 38, 36, 36, 36, 36],
      },
    };

    const song = TRACKS[trackName] || TRACKS.action;
    this.stepIndex = 0;

    const tick = () => {
      if (!this.enabled || this.currentTrack !== trackName) return;
      const i = this.stepIndex % song.lead.length;
      const leadNote = song.lead[i];
      const bassNote = song.bass[i];
      if (leadNote > 0) {
        this.tone(this.noteToFreq(leadNote), (song.tempoMs / 1000) * 0.82, 'square', 0.028);
      }
      if (bassNote > 0) {
        this.tone(this.noteToFreq(bassNote), (song.tempoMs / 1000) * 0.9, 'triangle', 0.045);
      }
      if (i % 4 === 2 && (trackName === 'action' || trackName === 'doom')) {
        this.noise(0.03, 0.022, 2400);
      }
      this.stepIndex++;
    };

    this.stepTimer = setInterval(tick, song.tempoMs);
  }

  stopMusic() {
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }
}

export const audio = new RetroAudio();
