(function (global) {
  'use strict';

  class MazeAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = !!m;
    }

    tone(freq, dur, type, gainPeak, delay, freqEnd) {
      if (this.muted) return;
      try {
        this.unlock();
        if (!this.ctx) return;
        const now = this.ctx.currentTime + (delay || 0);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainPeak || 0.075, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (_) {}
    }

    step() { this.tone(215 + Math.random() * 20, 0.05, 'triangle', 0.04, 0, 145); }
    bump() { this.tone(110, 0.085, 'sine', 0.055, 0, 68); }
    undo() { this.tone(330, 0.07, 'sine', 0.04, 0, 240); }
    ice() {
      this.tone(620, 0.15, 'sine', 0.045, 0, 980);
      this.tone(920, 0.14, 'triangle', 0.025, 0.02, 1240);
    }
    key() {
      this.tone(587.33, 0.14, 'sine', 0.068, 0);
      this.tone(880, 0.22, 'triangle', 0.062, 0.065);
    }
    phaseSwitch(phase) {
      if (phase === 1) {
        this.tone(329.63, 0.14, 'triangle', 0.068, 0, 440);
        this.tone(493.88, 0.16, 'sine', 0.048, 0.05);
      } else {
        this.tone(440, 0.14, 'triangle', 0.068, 0, 329.63);
        this.tone(293.66, 0.16, 'sine', 0.048, 0.05);
      }
    }
    portal() {
      this.tone(392, 0.16, 'sine', 0.052, 0, 784);
      this.tone(523.25, 0.18, 'triangle', 0.045, 0.04, 1046.5);
    }
    push() { this.tone(135, 0.11, 'triangle', 0.072, 0, 94); }
    plateSeat() {
      this.tone(523.25, 0.15, 'sine', 0.068, 0);
      this.tone(659.25, 0.2, 'sine', 0.062, 0.06);
      this.tone(783.99, 0.25, 'triangle', 0.052, 0.12);
    }
    crumble() {
      this.tone(180, 0.08, 'sawtooth', 0.032, 0, 75);
      this.tone(120, 0.1, 'triangle', 0.04, 0.05, 58);
    }
    spring() {
      this.tone(280, 0.16, 'sine', 0.065, 0, 740);
      this.tone(420, 0.14, 'triangle', 0.042, 0.04, 960);
    }
    torch() {
      this.tone(440, 0.16, 'triangle', 0.06, 0, 587.33);
      this.tone(659.25, 0.24, 'sine', 0.058, 0.06, 880);
    }
    lantern() {
      this.tone(523.25, 0.2, 'sine', 0.055, 0, 659.25);
      this.tone(783.99, 0.24, 'sine', 0.04, 0.06);
    }
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => this.tone(n, 0.34, i % 2 === 0 ? 'sine' : 'triangle', 0.062, i * 0.075));
    }
    uiClick() {
      this.tone(420, 0.045, 'triangle', 0.04, 0, 560);
    }
    startRun() {
      const notes = [392, 523.25, 659.25, 783.99];
      notes.forEach((n, i) => this.tone(n, 0.16, 'triangle', 0.055, i * 0.055));
    }
    tick() {
      this.tone(880, 0.04, 'square', 0.025, 0, 660);
    }
    timeBonus(streak) {
      const mult = 1 + Math.min(8, Math.max(0, (streak || 1) - 1)) * 0.055;
      this.tone(659.25 * mult, 0.1, 'triangle', 0.055, 0);
      this.tone(987.77 * mult, 0.16, 'sine', 0.055, 0.05);
    }
    badgeUnlock() {
      [587.33, 739.99, 880, 1174.66].forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.055, i * 0.065));
    }
    gameOver() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((n, i) => this.tone(n, 0.24, 'triangle', 0.058, i * 0.1));
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = MazeAudio;
  if (global) global.MazeAudio = MazeAudio;
})(typeof window !== 'undefined' ? window : globalThis);
