import { Component, signal, computed, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

type Phase = 'idle' | 'activity' | 'rest' | 'done';

class Beep {
  private ctx: AudioContext | null = null;
  private getCtx(): AudioContext | null {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) this.ctx = new Ctx();
    return this.ctx;
  }
  private vibrate(p: number | number[]) { if ('vibrate' in navigator) navigator.vibrate(p); }
  tone(f: number, d: number, v = 0.3, t: OscillatorType = 'sine') {
    const ctx = this.getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = t; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(v, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + d);
    o.start(); o.stop(ctx.currentTime + d);
  }
  activityStart() { this.tone(880, 0.15); setTimeout(() => this.tone(880, 0.15), 150); this.vibrate([100, 50, 100]); }
  restStart() { this.tone(440, 0.3); this.vibrate(200); }
  tick() { this.tone(1000, 0.08, 0.15, 'square'); this.vibrate(30); }
  done() { this.tone(523, 0.2); setTimeout(() => this.tone(659, 0.2), 150); setTimeout(() => this.tone(784, 0.4), 300); this.vibrate([100, 50, 100, 50, 300]); }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnDestroy {
  repetitions = signal(30);
  activityLength = signal(45);
  restLength = signal(45);

  safeRepetitions = computed(() => Math.max(1, Math.floor(Number(this.repetitions()) || 0)));
  safeActivityLength = computed(() => Math.max(1, Math.floor(Number(this.activityLength()) || 0)));
  safeRestLength = computed(() => Math.max(0, Math.floor(Number(this.restLength()) || 0)));

  currentRep = signal(1);
  phase = signal<Phase>('idle');
  phaseElapsedMs = signal(0);
  running = signal(false);
  paused = computed(() => !this.running() && (this.phase() === 'activity' || this.phase() === 'rest'));

  phaseDurationMs = computed(() => {
    if (this.phase() === 'activity') return this.safeActivityLength() * 1000;
    if (this.phase() === 'rest') return this.safeRestLength() * 1000;
    return 0;
  });

  phaseRemainingMs = computed(() => Math.max(0, this.phaseDurationMs() - this.phaseElapsedMs()));
  currentTime = computed(() => Math.ceil(this.phaseRemainingMs() / 1000));

  // Total time of whole loop: (reps * activity) + ((reps - 1) * rest)
  totalSeconds = computed(() => {
    const reps = this.safeRepetitions();
    const act = this.safeActivityLength();
    const rest = this.safeRestLength();
    return reps * act + (reps - 1) * rest;
  });

  elapsedMs = computed(() => {
    const totalMs = this.totalSeconds() * 1000;
    if (this.phase() === 'idle') return 0;
    if (this.phase() === 'done') return totalMs;
    const r = this.currentRep();
    const actMs = this.safeActivityLength() * 1000;
    const restMs = this.safeRestLength() * 1000;
    const completedCyclesMs = (r - 1) * (actMs + restMs);
    const phaseMs =
      this.phase() === 'activity'
        ? Math.min(actMs, this.phaseElapsedMs())
        : actMs + Math.min(restMs, this.phaseElapsedMs());
    return Math.min(totalMs, Math.max(0, completedCyclesMs + phaseMs));
  });

  elapsedSeconds = computed(() => Math.floor(this.elapsedMs() / 1000));
  remainingSeconds = computed(() => Math.max(0, this.totalSeconds() - this.elapsedSeconds()));

  totalProgress = computed(() => {
    const totalMs = this.totalSeconds() * 1000;
    if (totalMs === 0) return 0;
    return Math.min(100, Math.max(0, (this.elapsedMs() / totalMs) * 100));
  });

  progress = computed(() => {
    const dur = this.phaseDurationMs();
    if (!dur || this.phase() === 'idle' || this.phase() === 'done') return 0;
    return Math.min(100, Math.max(0, (this.phaseRemainingMs() / dur) * 100));
  });

  private interval: any = null;
  private lastTickTime = 0;
  private beeper = new Beep();

  start() {
    if (this.running()) return;
    if (this.phase() === 'idle' || this.phase() === 'done') {
      this.currentRep.set(1);
      this.startPhase('activity');
    } else {
      if (this.currentRep() > this.safeRepetitions()) {
        this.finish();
        return;
      }
      if (this.phaseRemainingMs() === 0) {
        this.nextPhase();
      }
    }
    if (this.phase() === 'done') return;
    this.running.set(true);
    this.lastTickTime = Date.now();
    this.interval = setInterval(() => this.tick(), 25);
  }
  pause() { this.running.set(false); clearInterval(this.interval); }
  reset() { this.pause(); this.phase.set('idle'); this.phaseElapsedMs.set(0); this.currentRep.set(1); }

  private startPhase(p: Phase, initialElapsedMs = 0) {
    this.phase.set(p);
    this.phaseElapsedMs.set(initialElapsedMs);
    if (p === 'activity') this.beeper.activityStart();
    if (p === 'rest') this.beeper.restStart();
    if (p === 'done') this.beeper.done();
  }
  private finish() {
    this.phase.set('done');
    this.phaseElapsedMs.set(0);
    this.beeper.done();
    this.pause();
  }
  private tick() {
    const now = Date.now();
    const delta = Math.max(0, now - this.lastTickTime);
    this.lastTickTime = now;
    if (delta === 0) return;

    const prevSec = this.currentTime();
    const nextElapsed = this.phaseElapsedMs() + delta;
    const dur = this.phaseDurationMs();

    if (nextElapsed >= dur) {
      this.nextPhase(nextElapsed - dur);
    } else {
      this.phaseElapsedMs.set(nextElapsed);
      const currSec = this.currentTime();
      if (currSec < prevSec && currSec <= 3 && currSec > 0) {
        this.beeper.tick();
      }
    }
  }
  private nextPhase(overflow = 0) {
    let remainingOverflow = overflow;
    while (true) {
      if (this.phase() === 'activity') {
        if (this.currentRep() >= this.safeRepetitions()) {
          this.finish();
          return;
        } else if (this.safeRestLength() === 0) {
          this.currentRep.update(v => v + 1);
          this.startPhase('activity', remainingOverflow);
        } else {
          this.startPhase('rest', remainingOverflow);
        }
      } else if (this.phase() === 'rest') {
        this.currentRep.update(v => v + 1);
        this.startPhase('activity', remainingOverflow);
      } else {
        return;
      }
      const dur = this.phaseDurationMs();
      if (dur > 0 && this.phaseElapsedMs() >= dur) {
        remainingOverflow = this.phaseElapsedMs() - dur;
      } else {
        return;
      }
    }
  }
  ngOnDestroy() { clearInterval(this.interval); }

  format(s: number): string {
    const safe = Math.max(0, Math.floor(s));
    const m = Math.floor(safe / 60);
    const sec = safe % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  }
}
