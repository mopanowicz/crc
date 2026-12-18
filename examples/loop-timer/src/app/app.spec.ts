import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Looping Timer');
  });

  it('should recalculate total and remaining time when inputs change', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    // Default: 30 * 45 + 29 * 45 = 2655
    expect(app.totalSeconds()).toBe(2655);
    expect(app.remainingSeconds()).toBe(2655);

    app.repetitions.set(10);
    expect(app.totalSeconds()).toBe(10 * 45 + 9 * 45);
    expect(app.remainingSeconds()).toBe(855);

    app.activityLength.set(30);
    expect(app.totalSeconds()).toBe(10 * 30 + 9 * 45);

    app.restLength.set(15);
    expect(app.totalSeconds()).toBe(10 * 30 + 9 * 15);
    expect(app.remainingSeconds()).toBe(435);

    app.restLength.set(0);
    expect(app.totalSeconds()).toBe(300);
  });

  it('should sanitize invalid, empty, or negative input values', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.repetitions.set(0);
    app.activityLength.set(-10);
    app.restLength.set(-5);

    expect(app.safeRepetitions()).toBe(1);
    expect(app.safeActivityLength()).toBe(1);
    expect(app.safeRestLength()).toBe(0);
    expect(app.totalSeconds()).toBe(1);
  });

  it('should run exact loop duration without extra 0s ticks', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.repetitions.set(2);
    app.activityLength.set(3);
    app.restLength.set(2);
    // Total = 2*3 + 1*2 = 8s
    expect(app.totalSeconds()).toBe(8);

    app.start();
    expect(app.phase()).toBe('activity');
    expect(app.currentRep()).toBe(1);
    expect(app.currentTime()).toBe(3);
    expect(app.elapsedSeconds()).toBe(0);
    expect(app.remainingSeconds()).toBe(8);

    vi.advanceTimersByTime(2000);
    expect(app.phase()).toBe('activity');
    expect(app.currentTime()).toBe(1);
    expect(app.elapsedSeconds()).toBe(2);
    expect(app.remainingSeconds()).toBe(6);

    // 3rd second finishes rep 1 activity and transitions directly to rest
    vi.advanceTimersByTime(1000);
    expect(app.phase()).toBe('rest');
    expect(app.currentTime()).toBe(2);
    expect(app.elapsedSeconds()).toBe(3);
    expect(app.remainingSeconds()).toBe(5);

    // 2 seconds of rest transition directly to rep 2 activity
    vi.advanceTimersByTime(2000);
    expect(app.phase()).toBe('activity');
    expect(app.currentRep()).toBe(2);
    expect(app.currentTime()).toBe(3);
    expect(app.elapsedSeconds()).toBe(5);
    expect(app.remainingSeconds()).toBe(3);

    // Final 3 seconds finish the loop at exact t = 8s
    vi.advanceTimersByTime(3000);
    expect(app.phase()).toBe('done');
    expect(app.running()).toBe(false);
    expect(app.currentTime()).toBe(0);
    expect(app.elapsedSeconds()).toBe(8);
    expect(app.remainingSeconds()).toBe(0);
    expect(app.totalProgress()).toBe(100);
  });

  it('should skip rest phase cleanly when restLength is 0', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.repetitions.set(2);
    app.activityLength.set(2);
    app.restLength.set(0);
    expect(app.totalSeconds()).toBe(4);

    app.start();
    vi.advanceTimersByTime(2000);
    expect(app.phase()).toBe('activity');
    expect(app.currentRep()).toBe(2);
    expect(app.currentTime()).toBe(2);
    expect(app.elapsedSeconds()).toBe(2);

    vi.advanceTimersByTime(2000);
    expect(app.phase()).toBe('done');
    expect(app.elapsedSeconds()).toBe(4);
  });

  it('should show Resume only while paused', async () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    fixture.detectChanges();

    const startBtn = () => fixture.nativeElement.querySelector('.controls button') as HTMLButtonElement;
    expect(startBtn().textContent?.trim()).toBe('Start');

    app.start();
    fixture.detectChanges();
    expect(app.paused()).toBe(false);
    expect(startBtn().textContent?.trim()).toBe('Start');

    app.pause();
    fixture.detectChanges();
    expect(app.paused()).toBe(true);
    expect(startBtn().textContent?.trim()).toBe('Resume');

    app.reset();
    fixture.detectChanges();
    expect(app.paused()).toBe(false);
    expect(startBtn().textContent?.trim()).toBe('Start');
  });

  it('should drain the phase progress bar smoothly all the way to 0% during a cycle', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.repetitions.set(1);
    app.activityLength.set(2);
    app.restLength.set(0);

    app.start();
    expect(app.progress()).toBe(100);

    vi.advanceTimersByTime(1000);
    expect(app.progress()).toBe(50);

    vi.advanceTimersByTime(500);
    expect(app.progress()).toBe(25);

    vi.advanceTimersByTime(475);
    expect(app.progress()).toBeCloseTo(1.25, 2);

    vi.advanceTimersByTime(25);
    expect(app.phase()).toBe('done');
    expect(app.progress()).toBe(0);
  });

  it('should recalculate phase progress and countdown when inputs change while paused', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.repetitions.set(2);
    app.activityLength.set(10);
    app.restLength.set(5);

    app.start();
    vi.advanceTimersByTime(2000);
    app.pause();

    expect(app.currentTime()).toBe(8);
    expect(app.progress()).toBe(80);

    // Increasing activity length recalculates remaining time & progress bar immediately
    app.activityLength.set(20);
    expect(app.currentTime()).toBe(18);
    expect(app.progress()).toBe(90);

    // Decreasing activity length recalculates remaining time & progress bar immediately
    app.activityLength.set(4);
    expect(app.currentTime()).toBe(2);
    expect(app.progress()).toBe(50);

    // Decreasing below elapsed clamps cleanly to 0
    app.activityLength.set(1);
    expect(app.currentTime()).toBe(0);
    expect(app.progress()).toBe(0);
  });
});
