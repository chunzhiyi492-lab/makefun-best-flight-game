// All sound is synthesised with WebAudio oscillators and filtered noise:
// no audio files, nothing fetched, and the engine note follows the throttle.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.windGain = null;
    this.muted = false;
    this.started = false;
  }

  // Browsers only let audio start after a user gesture.
  ensure() {
    if (this.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 62;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 124;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      this.engineOsc.connect(engineFilter);
      this.engineOsc2.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();

      // Wind: looped white noise through a band-pass filter.
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const wind = this.ctx.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0;
      wind.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      wind.start();

      this.started = true;
    } catch {
      this.started = false;
    }
  }

  // Call every frame: engine pitch follows throttle, wind follows speed.
  update(throttle, speed01, flying) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const target = flying ? 0.05 + throttle * 0.075 : 0.0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(58 + throttle * 64, t, 0.1);
    this.engineOsc2.frequency.setTargetAtTime(116 + throttle * 128, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying ? 0.02 + speed01 * 0.06 : 0.0, t, 0.15);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  beep(freq, dur, type = 'sine', vol = 0.18) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur);
  }

  ringChime() {
    this.beep(880, 0.18, 'sine', 0.22);
    setTimeout(() => this.beep(1318, 0.28, 'sine', 0.18), 70);
  }

  warningBeep() {
    this.beep(440, 0.12, 'square', 0.08);
  }

  crashThud() {
    this.beep(70, 0.5, 'sawtooth', 0.3);
    this.beep(45, 0.7, 'triangle', 0.25);
  }

  successFanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.beep(f, 0.3, 'triangle', 0.2), i * 110);
    });
  }
}
