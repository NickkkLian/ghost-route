/**
 * Recorder module: saves the stage as a video. The stage is recorded as it plays, from the start
 * marker to the end of the race, at normal speed, silent, with the whole picture and the wordmark.
 */

import { STAGE_FONTS } from './look.js';

const TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

/** @returns {boolean} true when this browser can record a canvas */
export function canRecord() {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

/** @returns {string} 'YYYYMMDD-HHMM' for file names */
function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
}

export class Recorder {
  constructor() {
    this.recorder = null;
    this.cancelled = false;
    this.cleanup = null;
  }

  /** @returns {boolean} whether a save is running */
  get busy() {
    return this.recorder !== null;
  }

  /**
   * Record the race once and download it.
   * @param {import('./stage.js').Stage} stage
   * @param {import('./player.js').Player} player
   * @param {(done: number, total: number) => void} onProgress - seconds recorded and seconds to record
   * @returns {Promise<{name: string, bytes: number} | null>} the file saved, or null when cancelled
   */
  async saveVideo(stage, player, onProgress) {
    if (!canRecord()) throw new Error('unsupported');
    await Promise.all(STAGE_FONTS.map((f) => document.fonts.load(f)));
    this.cancelled = false;

    const speed = player.speed;
    const wasPlaying = player.playing;
    player.pause();
    player.setSpeed(1);
    stage.setRecording(true);
    player.seek(player.mainStart);
    // give the stage a moment to show the whole picture before the first frame is recorded
    await new Promise((r) => setTimeout(r, 120));

    const stream = stage.canvas.captureStream(30);
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6_000_000 } : undefined);
    this.recorder = recorder;
    const chunks = [];
    recorder.addEventListener('dataavailable', (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    });
    const stopped = new Promise((resolve) => recorder.addEventListener('stop', resolve, { once: true }));

    const total = Math.max(0.1, player.timelineEnd() - player.mainStart);
    const progress = setInterval(() => onProgress(Math.min(total, Math.max(0, player.time - player.mainStart)), total), 200);
    const ended = new Promise((resolve) => player.on('ended', resolve));
    this.cleanup = () => {
      clearInterval(progress);
      stream.getTracks().forEach((t) => t.stop());
      stage.setRecording(false);
      player.pause();
      player.setSpeed(speed);
      this.recorder = null;
      if (wasPlaying) player.play();
    };

    onProgress(0, total);
    recorder.start(250);
    player.play();
    await Promise.race([ended, stopped]);
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    this.cleanup();

    if (this.cancelled) return null;
    const blob = new Blob(chunks, { type: 'video/webm' });
    const name = `ghost-route-replay-${stamp()}.webm`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { name, bytes: blob.size };
  }

  /** Stop saving and throw the partial file away. */
  cancel() {
    this.cancelled = true;
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
  }
}
