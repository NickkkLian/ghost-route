/**
 * Sound: Web Audio synthesis of the cues in DESIGN-DIRECTION §6, no audio files. Every number comes
 * from src/lib/soundcues.js; this file only builds the nodes. Off until the Sound switch is pressed;
 * the AudioContext is made on that first press. The saved video stays silent: it records the canvas only.
 */

import { RECIPES, touchVoices, overtakeSweep, holdFoundNotes, roomToneLevel } from '../lib/soundcues.js';

const SILENT = 0.0001;

export class Sound {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.played = 0; // cues played since the page opened (read by the smoke check)
    this.master = null; // the gain every voice goes through
    this.noiseBuffer = null; // two seconds of white noise, shared by every noise voice
    this.room = null;
    this.level = { gain: 0, seconds: 0, noise: 0 };
  }

  /** Make the AudioContext and the master chain (voices -> gain 0.8 -> compressor -> out). @returns {boolean} false when the browser has no Web Audio */
  init() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    const c = RECIPES.compressor;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = c.threshold;
    comp.ratio.value = c.ratio;
    comp.attack.value = c.attack;
    comp.release.value = c.release;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = RECIPES.master.gain;
    this.master.connect(comp);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = noise;
    this.ctx = ctx;
    return true;
  }

  /** The Sound switch. @param {boolean} on @returns {boolean} whether sound is on now */
  setOn(on) {
    if (on && !this.init()) return false;
    this.on = on;
    if (!this.ctx) return on;
    if (on) {
      this.ctx.resume().catch(() => {});
      return on;
    }
    // off: fade any room tone out, then let the context sleep
    if (this.room) this.setRoom({ gain: 0, seconds: 0.2, noise: 0 });
    else this.level = { gain: 0, seconds: 0, noise: 0 };
    const ctx = this.ctx;
    setTimeout(() => { if (!this.on) ctx.suspend().catch(() => {}); }, 300);
    return on;
  }

  /** @returns {boolean} true when Sound is on and the AudioContext exists */
  get ready() {
    return this.on && this.ctx !== null;
  }

  /** Room tone up (playing) or down (paused); the hiss follows the Lights. @param {boolean} playing @param {boolean} lightsOut */
  updateRoom(playing, lightsOut) {
    if (!this.ready) return;
    const level = roomToneLevel(playing, lightsOut);
    if (level.gain === this.level.gain && level.noise === this.level.noise) return;
    this.setRoom(level);
  }

  /** Room tone up, as while playing. @param {boolean} [lightsOut] add the hiss */
  playRoomTone(lightsOut = false) {
    this.updateRoom(true, lightsOut);
  }

  /** Room tone down, as on pause. */
  stopRoomTone() {
    this.updateRoom(false, false);
  }

  /** Ramp the room tone to a level from soundcues.roomToneLevel, building its nodes the first time. @param {{gain: number, seconds: number, noise: number}} level */
  setRoom(level) {
    this.level = level;
    if (!this.ctx) return;
    if (!this.room) this.buildRoom();
    const now = this.ctx.currentTime;
    ramp(this.room.out.gain, level.gain, now, level.seconds);
    ramp(this.room.noiseGain.gain, level.noise, now, level.seconds);
  }

  /** The room tone nodes: two beating sines and a triangle through a drifting low-pass, plus the Lights out hiss. Both start silent. */
  buildRoom() {
    const ctx = this.ctx;
    const r = RECIPES.room;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = (r.drift.low + r.drift.high) / 2;
    filter.Q.value = r.q;
    const out = ctx.createGain();
    out.gain.value = 0;
    filter.connect(out).connect(this.master);
    for (const f of r.sines) this.oscillator('sine', f, filter, 0.5);
    this.oscillator('triangle', r.triangle, filter, r.triangleGain);
    // the cutoff drifts between 180 and 260 Hz
    const lfo = ctx.createOscillator();
    lfo.frequency.value = r.drift.rate;
    const depth = ctx.createGain();
    depth.gain.value = (r.drift.high - r.drift.low) / 2;
    lfo.connect(depth).connect(filter.frequency);
    lfo.start();
    const noise = this.noise(true);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = r.noise.bandpass;
    band.Q.value = r.noise.q;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noise.connect(band).connect(noiseGain).connect(this.master);
    noise.start();
    this.room = { out, noiseGain };
  }

  /** A running oscillator through its own gain into a node. @returns {OscillatorNode} */
  oscillator(type, freq, to, gain) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(to);
    o.start();
    return o;
  }

  /** A white-noise source (not started). @param {boolean} [loop] @returns {AudioBufferSourceNode} */
  noise(loop = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = loop;
    return src;
  }

  /** A hand reaches a hold: your bell, or the ghost's an octave under from another room. @param {number} height @param {'you' | 'ghost'} who */
  playTouch(height, who) {
    if (!this.ready) return;
    const v = touchVoices(height, who);
    if (!v) return;
    this.bell(v, this.ctx.currentTime);
  }

  /** A bell from soundcues.touchVoices at a context time, with its low-pass and echo when given. */
  bell(v, at) {
    const ctx = this.ctx;
    let out = this.master;
    if (v.delay) {
      const dry = ctx.createGain();
      const delay = ctx.createDelay(1);
      delay.delayTime.value = v.delay.time;
      const fb = ctx.createGain();
      fb.gain.value = v.delay.feedback;
      dry.connect(this.master);
      dry.connect(delay);
      delay.connect(fb).connect(delay);
      delay.connect(this.master);
      out = dry;
      setTimeout(() => { delay.disconnect(); fb.disconnect(); }, (at - ctx.currentTime + v.attack + v.decay + 1.5) * 1000);
    }
    if (v.lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = v.lowpass;
      lp.connect(out);
      out = lp;
    }
    for (const voice of v.voices) {
      const o = ctx.createOscillator();
      o.type = voice.type;
      o.frequency.value = voice.freq;
      const g = ctx.createGain();
      envelope(g.gain, voice.gain, at, v.attack, v.decay);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + v.attack + v.decay + 0.05);
    }
    this.played++;
  }

  /** The lead changes hands. @param {'you' | 'ghost'} who - who took it */
  playOvertake(who) {
    if (!this.ready) return;
    const s = overtakeSweep(who);
    if (!s) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = this.noise();
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = s.q;
    band.frequency.setValueAtTime(s.from, now);
    band.frequency.exponentialRampToValueAtTime(s.to, now + s.sweep);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(s.peak, now + s.rise);
    g.gain.linearRampToValueAtTime(0, now + s.rise + s.fall);
    src.connect(band).connect(g).connect(this.master);
    src.start(now);
    src.stop(now + s.length);
    this.played++;
  }

  /** The ghost comes off: breath leaving, then a soft landing on the mat. */
  playFall() {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { glide, landing } = RECIPES.fall;
    this.glide(glide, now);
    const src = this.noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = landing.lowpass;
    const g = ctx.createGain();
    envelope(g.gain, landing.gain, now + landing.at, 0.002, landing.decay);
    src.connect(lp).connect(g).connect(this.master);
    src.start(now + landing.at);
    src.stop(now + landing.at + landing.decay + 0.1);
    this.played++;
  }

  /** A sine gliding from one pitch to another while its gain falls to nothing. */
  glide(spec, now) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(spec.from, now);
    o.frequency.exponentialRampToValueAtTime(spec.to, now + spec.seconds);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(spec.gain, now);
    g.gain.linearRampToValueAtTime(0, now + (spec.fade ?? spec.seconds));
    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + (spec.fade ?? spec.seconds) + 0.05);
  }

  /** The Lights go out: a breaker thrown in a big room. */
  playLights() {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { noise, thump } = RECIPES.lights;
    const src = this.noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(noise.from, now);
    lp.frequency.exponentialRampToValueAtTime(noise.to, now + noise.seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(noise.gain, now);
    g.gain.linearRampToValueAtTime(0, now + noise.seconds);
    src.connect(lp).connect(g).connect(this.master);
    src.start(now);
    src.stop(now + noise.seconds + 0.05);
    this.glide(thump, now);
    this.played++;
  }

  /**
   * Holds found: a fingertip on glass, then for a whole colour one bell per hold, lowest first.
   * @param {number[]} heights - each found hold's height on the route
   */
  playHoldFound(heights) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const t = RECIPES.holdFound;
    const o = ctx.createOscillator();
    o.type = t.type;
    o.frequency.value = t.freq;
    const g = ctx.createGain();
    envelope(g.gain, t.gain, now, t.attack, t.decay);
    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + t.attack + t.decay + 0.05);
    this.played++;
    if (heights.length < 2) return;
    const { attack, decay } = RECIPES.bell;
    for (const n of holdFoundNotes(heights)) {
      this.bell({ voices: [{ type: 'sine', freq: n.freq * 2, gain: RECIPES.holdFoundBell.gain }], attack, decay, lowpass: null, delay: null }, now + 0.06 + n.at);
    }
  }

  /** You reach the top: arrival, not a fanfare. */
  playTop() {
    if (!this.ready) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const t = RECIPES.top;
    for (const f of t.freqs) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      envelope(g.gain, t.gain, now, t.attack, t.decay);
      o.connect(g).connect(this.master);
      o.start(now);
      o.stop(now + t.attack + t.decay + 0.05);
    }
    this.played++;
  }

  /** Play one cue from soundcues.cuesBetween. @param {{cue: string, who?: string, height?: number}} c */
  play(c) {
    if (c.cue === 'touch') this.playTouch(c.height, c.who);
    else if (c.cue === 'overtake') this.playOvertake(c.who);
    else if (c.cue === 'fall') this.playFall();
    else if (c.cue === 'lights') this.playLights();
    else if (c.cue === 'top') this.playTop();
  }
}

/** Gain from 0 up to a peak, then an exponential fall to silence. */
function envelope(param, peak, at, attack, decay) {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + attack);
  param.exponentialRampToValueAtTime(SILENT, at + attack + decay);
}

/** Move a gain from where it is to a target over some seconds. */
function ramp(param, target, now, seconds) {
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(target, now + Math.max(0.01, seconds));
}
