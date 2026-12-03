"use strict";

// Short synthesized cues keep the battlefield playable without downloading samples.
class BattleAudio {
  constructor() {
    this.enabled = true;
    try { this.enabled = localStorage.getItem("iron-basin.sound") !== "off"; } catch {}
    this.heard = new WeakSet();
    this.nextShot = 0;
    this.nextAlarm = 0;
  }
  unlock() {
    if (!this.enabled || document.hidden) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!this.ctx) {
        this.ctx = new Audio();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
    } catch {}
  }
  setEnabled(enabled) {
    this.enabled = enabled;
    try { localStorage.setItem("iron-basin.sound", enabled ? "on" : "off"); } catch {}
    if (enabled) this.unlock();
    this.setQuiet(!enabled);
  }
  setQuiet(quiet) {
    if (this.master) this.master.gain.value = this.enabled && !quiet ? 1 : 0;
  }
  tone(wave, start, end, duration, volume, delay = 0) {
    if (!this.enabled || this.ctx?.state !== "running" || document.hidden) return;
    const at = this.ctx.currentTime + delay;
    const voice = this.ctx.createOscillator(), envelope = this.ctx.createGain();
    voice.type = wave;
    voice.frequency.setValueAtTime(start, at);
    voice.frequency.exponentialRampToValueAtTime(end, at + duration);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    voice.connect(envelope).connect(this.master);
    voice.onended = () => { voice.disconnect(); envelope.disconnect(); };
    voice.start(at);
    voice.stop(at + duration);
  }
  confirm() {
    this.tone("sine", 570, 800, 0.08, 0.075);
  }
  update(sim, field) {
    if (!this.enabled || this.ctx?.state !== "running") return;
    const now = this.ctx.currentTime;
    for (const zone of sim.attackZones) {
      if (this.heard.has(zone)) continue;
      this.heard.add(zone);
      if (now < this.nextAlarm) continue;
      this.nextAlarm = now + 2;
      this.tone("triangle", 900, 650, 0.17, 0.17);
      this.tone("triangle", 900, 650, 0.22, 0.17, 0.22);
    }
    for (const shot of sim.shots) {
      if (this.heard.has(shot)) continue;
      this.heard.add(shot);
      if (now < this.nextShot || !shot.source || !sim.inSight(shot.x, shot.y)) continue;
      const [x, y] = field.p.screen(shot.x, shot.y);
      if (x < 0 || x > field.w || y < 0 || y > field.h) continue;
      this.nextShot = now + 0.1;
      const heavy = !shot.antiAir && (TYPES[shot.source].naval || TYPES[shot.source].armor || TYPES[shot.source].defense);
      if (heavy) this.tone("triangle", 145, 38, 0.24, 0.24);
      else this.tone("sawtooth", shot.antiAir ? 520 : 235, 65, 0.065, 0.065);
    }
  }
}
