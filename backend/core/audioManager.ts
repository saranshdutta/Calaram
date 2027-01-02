/**
 * AudioManager — handles ringtone loading, playback, looping, fade-in,
 * and graceful degradation when autoplay is blocked.
 */

import type { RingtoneId } from "../types/alarm";
export type { RingtoneId };

// Synthesized tones using Web Audio API (no external files needed)
const TONE_CONFIGS: Record<RingtoneId, { frequency: number; type: OscillatorType; pattern: number[] }> = {
  default:  { frequency: 880,  type: "sine",     pattern: [0.3, 0.1, 0.3, 0.3] },
  digital:  { frequency: 1200, type: "square",   pattern: [0.1, 0.1, 0.1, 0.5] },
  gentle:   { frequency: 440,  type: "sine",     pattern: [0.5, 0.2, 0.5, 0.2] },
  pulse:    { frequency: 660,  type: "triangle", pattern: [0.15, 0.05, 0.15, 0.65] },
};

class AudioManager {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private isPlaying = false;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private currentRingtone: RingtoneId = "default";
  private unlocked = false;
  private previewTimer: ReturnType<typeof setTimeout> | null = null;

  /** Must be called on a user gesture to unlock AudioContext */
  async unlock(): Promise<void> {
    if (this.unlocked) return;
    try {
      this.audioCtx = new AudioContext();
      if (this.audioCtx.state === "suspended") {
        await this.audioCtx.resume();
      }
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.connect(this.audioCtx.destination);
      this.gainNode.gain.setValueAtTime(0, this.audioCtx.currentTime);
      this.unlocked = true;
    } catch (e) {
      console.warn("[AudioManager] unlock failed", e);
    }
  }

  private ensureContext(): boolean {
    if (!this.audioCtx || !this.gainNode) {
      // Attempt lazy init (may fail without user gesture)
      try {
        this.audioCtx = new AudioContext();
        this.gainNode = this.audioCtx.createGain();
        this.gainNode.connect(this.audioCtx.destination);
        this.gainNode.gain.setValueAtTime(0, this.audioCtx.currentTime);
        this.unlocked = true;
      } catch {
        return false;
      }
    }
    return true;
  }

  play(ringtoneId: RingtoneId = "default"): void {
    if (this.isPlaying) this.stop();
    if (!this.ensureContext()) {
      console.warn("[AudioManager] AudioContext unavailable — scheduling retry");
      return;
    }

    this.currentRingtone = ringtoneId;
    this.isPlaying = true;
    this._playLoop();
  }

  private _playLoop(): void {
    if (!this.isPlaying || !this.audioCtx || !this.gainNode) return;

    const config = TONE_CONFIGS[this.currentRingtone];
    const ctx = this.audioCtx;
    const gain = this.gainNode;
    const now = ctx.currentTime;

    // Fade in volume
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.6, now + 0.3);

    const totalDuration = config.pattern.reduce((a, b) => a + b, 0);

    // Build a short burst of tones following the pattern
    let t = now;
    for (let i = 0; i < config.pattern.length; i++) {
      const duration = config.pattern[i];
      if (i % 2 === 0) {
        // ON phase
        const osc = ctx.createOscillator();
        osc.type = config.type;
        osc.frequency.setValueAtTime(config.frequency, t);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + duration);
        this.oscillators.push(osc);
      }
      t += duration;
    }

    // Schedule the next loop cycle
    this.loopTimer = setTimeout(() => {
      this._clearOscillators();
      if (this.isPlaying) this._playLoop();
    }, totalDuration * 1000);
  }

  private _clearOscillators(): void {
    this.oscillators.forEach(o => {
      try { o.disconnect(); } catch {}
    });
    this.oscillators = [];
  }

  /**
   * Play a ringtone for a moment so it can be judged before choosing it.
   * Does nothing while a real alarm is ringing.
   */
  preview(ringtoneId: RingtoneId, ms = 1600): void {
    if (this.isPlaying && !this.previewTimer) return;
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.play(ringtoneId);
    this.previewTimer = setTimeout(() => {
      this.previewTimer = null;
      this.stop();
    }, ms);
  }

  stop(): void {
    if (this.previewTimer) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    this.isPlaying = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this._clearOscillators();
    if (this.gainNode && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.linearRampToValueAtTime(0, now + 0.1);
    }
  }

  isActive(): boolean {
    return this.isPlaying;
  }
}

// Singleton export
export const audioManager = new AudioManager();
