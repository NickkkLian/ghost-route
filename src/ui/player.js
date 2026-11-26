/**
 * Player module: owns the two <video> elements (the clip you are looking at and the earlier
 * attempt) and runs one timeline for both.
 *
 * Timeline time is in the main clip's clock. The ghost is shown at
 * ghostStart + (time - mainStart) * speedRatio (see lib/timemap.js). When the main clip
 * ends before the ghost's climb does, the timeline keeps running on its own clock so the
 * race can finish: the main clip holds its last frame.
 */

import { ghostTimeAt } from '../lib/timemap.js';

const FRAME = 1 / 30;

export class Player {
  constructor() {
    this.main = makeVideo();
    this.ghost = makeVideo();
    this.mainUrl = null;
    this.ghostUrl = null;
    this.listeners = new Map();
    this.mainStart = 0;
    this.ghostStart = 0;
    this.speedRatio = 1;
    this.speed = 1;
    this.showBeforeStart = false;
    this.fadeAtEnd = false;
    this.playing = false;
    this.virtualFrom = null; // { time, wall } while the timeline runs past the end of the main clip
    this.time = 0;
    this.lastTickWall = 0;
    const onEnded = (event) => {
      if (event.target === this.main) this.onMainEnded();
    };
    this.main.addEventListener('ended', onEnded);
    this.ghost.addEventListener('ended', onEnded);
  }

  /**
   * Load a video file as the main clip or the earlier attempt. On failure the previous clip stays.
   * @param {File} file
   * @param {'main' | 'ghost'} which
   * @returns {Promise<void>} resolves when the first frame can be drawn
   */
  load(file, which) {
    const url = URL.createObjectURL(file);
    const probe = makeVideo(false);
    return new Promise((resolve, reject) => {
      probe.addEventListener('loadeddata', () => {
        const old = which === 'main' ? this.mainUrl : this.ghostUrl;
        const video = which === 'main' ? this.main : this.ghost;
        video.src = url;
        video.addEventListener('loadeddata', () => {
          if (old) URL.revokeObjectURL(old);
          if (which === 'main') {
            this.mainUrl = url;
            this.time = 0;
            this.virtualFrom = null;
          } else {
            this.ghostUrl = url;
          }
          probe.removeAttribute('src');
          this.emit('loaded', which);
          resolve();
        }, { once: true });
        video.load();
      }, { once: true });
      probe.addEventListener('error', () => {
        URL.revokeObjectURL(url);
        reject(new Error('Video could not be opened'));
      }, { once: true });
      probe.src = url;
      probe.load();
    });
  }

  /** @returns {boolean} true when an earlier attempt is loaded */
  hasGhost() {
    return Boolean(this.ghostUrl);
  }

  /** @returns {number} length of the main clip in seconds (0 before it loads) */
  mainDuration() {
    return Number.isFinite(this.main.duration) ? this.main.duration : 0;
  }

  /** @returns {number} length of the ghost clip in seconds (0 when none) */
  ghostDuration() {
    return this.hasGhost() && Number.isFinite(this.ghost.duration) ? this.ghost.duration : 0;
  }

  /**
   * How long the timeline runs: until the later of the two climbs ends.
   * @returns {number} seconds on the main clip's clock
   */
  timelineEnd() {
    const main = this.mainDuration();
    if (!this.hasGhost()) return main;
    const ghostEnds = this.mainStart + (this.ghostDuration() - this.ghostStart) / this.speedRatio;
    return Math.max(main, ghostEnds);
  }

  /** @returns {{time: number, visible: boolean}} where the ghost should be right now */
  ghostTarget() {
    return ghostTimeAt({
      mainTime: this.time,
      mainStart: this.mainStart,
      ghostStart: this.ghostStart,
      speedRatio: this.speedRatio,
      ghostDuration: this.ghostDuration(),
      holdLast: !this.fadeAtEnd,
      showBeforeStart: this.showBeforeStart,
    });
  }

  /** Start or resume playing. From the end it starts again at the start marker. */
  play() {
    if (this.mainDuration() === 0) return;
    if (this.time >= this.timelineEnd() - 0.05) this.seek(this.mainStart);
    this.playing = true;
    this.main.playbackRate = this.speed;
    if (this.time < this.mainDuration() - 0.02) {
      this.virtualFrom = null;
      this.main.play().catch(() => {});
    } else {
      this.virtualFrom = { time: this.time, wall: performance.now() };
    }
    this.syncGhost(true);
    this.emit('play');
  }

  /** Pause both clips. */
  pause() {
    this.playing = false;
    this.virtualFrom = null;
    this.main.pause();
    this.ghost.pause();
    this.emit('pause');
  }

  /** @param {number} t - seconds on the main clip's clock */
  seek(t) {
    const end = this.timelineEnd();
    this.time = Math.max(0, Math.min(t, end));
    const mainTime = Math.min(this.time, Math.max(0, this.mainDuration() - 0.001));
    this.main.currentTime = mainTime;
    if (this.playing && this.time >= this.mainDuration()) this.virtualFrom = { time: this.time, wall: performance.now() };
    else if (this.playing) {
      this.virtualFrom = null;
      if (this.main.paused) this.main.play().catch(() => {});
    }
    this.syncGhost(true);
    this.emit('seek', this.time);
  }

  /** Step one frame (1/30 s) back or forward; pauses first. @param {-1 | 1} direction */
  stepFrame(direction) {
    if (this.playing) this.pause();
    this.seek(this.time + direction * FRAME);
  }

  /** @param {number} speed - 0.25, 0.5, 1 or 2 */
  setSpeed(speed) {
    this.speed = speed;
    this.main.playbackRate = speed;
    this.ghost.playbackRate = speed * this.speedRatio;
    if (this.virtualFrom) this.virtualFrom = { time: this.time, wall: performance.now() };
  }

  /**
   * Set a start marker.
   * @param {'main' | 'ghost'} which
   * @param {number} [time] - seconds on that clip's own clock; defaults to where that clip is now
   */
  setStart(which, time) {
    if (which === 'main') {
      this.mainStart = Math.max(0, Math.min(time ?? this.time, this.mainDuration()));
    } else {
      this.ghostStart = Math.max(0, Math.min(time ?? this.ghost.currentTime, this.ghostDuration()));
    }
    this.syncGhost(true);
    this.emit('markers');
  }

  /** @param {'main' | 'ghost'} which @returns {number} */
  getStart(which) {
    return which === 'main' ? this.mainStart : this.ghostStart;
  }

  /**
   * Exchange the main clip and the earlier attempt; each keeps its start marker.
   */
  swap() {
    [this.main, this.ghost] = [this.ghost, this.main];
    [this.mainUrl, this.ghostUrl] = [this.ghostUrl, this.mainUrl];
    [this.mainStart, this.ghostStart] = [this.ghostStart, this.mainStart];
    this.pause();
    this.time = 0;
    this.main.currentTime = 0;
    this.syncGhost(true);
    this.emit('swapped');
  }

  /**
   * Keep the ghost clip lined up with the timeline.
   * @param {boolean} [forceSeek=false] - move the ghost to the right frame even if it is close
   */
  syncGhost(forceSeek = false) {
    if (!this.hasGhost()) return;
    const target = this.ghostTarget();
    const duration = this.ghostDuration();
    const atEnd = target.time >= duration - 0.001;
    const before = this.time < this.mainStart;
    if (this.playing && !atEnd && !before) {
      this.ghost.playbackRate = this.speed * this.speedRatio;
      if (this.ghost.paused) this.ghost.play().catch(() => {});
      if (forceSeek || Math.abs(this.ghost.currentTime - target.time) > 0.08) this.ghost.currentTime = target.time;
    } else {
      if (!this.ghost.paused) this.ghost.pause();
      if (forceSeek || Math.abs(this.ghost.currentTime - target.time) > 0.02) this.ghost.currentTime = Math.min(target.time, Math.max(0, duration - 0.001));
    }
  }

  /**
   * Called once per drawn frame: advances the timeline and keeps the ghost lined up.
   * @param {number} now - performance.now()
   */
  tick(now) {
    if (this.playing) {
      if (this.virtualFrom) {
        this.time = this.virtualFrom.time + ((now - this.virtualFrom.wall) / 1000) * this.speed;
      } else {
        this.time = this.main.currentTime;
      }
      if (this.time >= this.timelineEnd() - 0.001) {
        this.time = this.timelineEnd();
        this.pause();
        this.emit('ended');
      } else {
        this.syncGhost();
      }
    }
    this.lastTickWall = now;
  }

  /** The main clip reached its end: carry on if the ghost's climb is still going. */
  onMainEnded() {
    if (!this.playing) return;
    if (this.timelineEnd() > this.mainDuration() + 0.05) {
      this.time = this.mainDuration();
      this.virtualFrom = { time: this.time, wall: performance.now() };
    }
  }

  /** @param {string} event @param {Function} callback */
  on(event, callback) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(callback);
  }

  /** @param {string} event @param {...any} args */
  emit(event, ...args) {
    (this.listeners.get(event) || []).forEach((cb) => cb(...args));
  }
}

/** A hidden, silent video element used only as a picture source. @param {boolean} [attach=true] add it to the page */
function makeVideo(attach = true) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.hidden = true;
  if (attach) document.body.appendChild(v);
  return v;
}
