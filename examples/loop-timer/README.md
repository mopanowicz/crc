# Looping Timer (`timer-ng`)

A lightweight, single-page Angular interval timer application for running configurable repeating **activity** and **rest** cycles with live progress tracking, Web Audio cues, and haptic vibration feedback.

## Specification

### 1. Configuration Inputs
Users configure the workout/interval loop using three numeric inputs (all inputs are disabled while the timer is running):

| Parameter | Property | Default | Minimum | Description |
| :--- | :--- | :---: | :---: | :--- |
| **Repetitions** | `repetitions` | `30` | `1` | Total number of activity intervals in the loop. |
| **Activity (seconds)** | `activityLength` | `45` | `1` | Duration of each activity phase in seconds. |
| **Rest (seconds)** | `restLength` | `45` | `0` | Duration of each rest phase between repetitions in seconds (`0` skips rest). |

### 2. Timer States & Lifecycle
The timer operates as a four-state machine (`idle` | `activity` | `rest` | `done`) driven by a high-resolution (`25 ms`) timestamp-based interval (`Date.now()`) tracking elapsed milliseconds per phase (`phaseElapsedMs`):

- **`idle`**: Initial and reset state (`currentRep = 1`, `currentTime = 0`, `running = false`).
- **`activity`**: Counts down from `activityLength` to `0`.
  - When `currentTime` reaches `0` on a tick:
    - If `currentRep >= repetitions`, transitions to `done` and stops the timer.
    - Otherwise, transitions to `rest`.
- **`rest`**: Counts down from `restLength` to `0`.
  - If `restLength === 0`, immediately advances to the next phase.
  - When `currentTime` reaches `0` on a tick, increments `currentRep` and transitions to `activity`.
- **`done`**: Loop complete (`running = false`). Starting again resets `currentRep` to `1` and begins a fresh loop.

### 3. Controls
- **Start / Resume** (disabled while running): Displays `Resume` while paused (and `Start` otherwise). Begins a new loop if in `idle` or `done`, or resumes from the current phase and remaining time if paused.
- **Pause** (disabled while not running): Stops the 1-second interval while preserving the active phase, repetition, and remaining time.
- **Reset**: Stops the timer and returns to `idle` (`currentRep = 1`, `currentTime = 0`).

### 4. Statistics & Progress Calculations
All durations are formatted as `<m>m <s>s` for values `>= 60s` and `<s>s` otherwise.

- **Total loop duration** (no rest after the final repetition):
  ```text
  totalSeconds = max(1, repetitions) * max(1, activityLength)
               + (max(1, repetitions) - 1) * max(0, restLength)
  ```
- **Elapsed time**:
  - `idle`: `0`
  - `done`: `totalSeconds`
  - `activity`: `(currentRep - 1) * (activityLength + restLength) + (activityLength - currentTime)`
  - `rest`: `(currentRep - 1) * (activityLength + restLength) + activityLength + (restLength - currentTime)`
- **Remaining time**: `max(0, totalSeconds - elapsedSeconds)`
- **Overall progress bar**: `(elapsedSeconds / totalSeconds) * 100%` (fills from `0%` to `100%`).
- **Phase progress bar**: `(currentTime / phaseLength) * 100%` during `activity` and `rest` (drains from `100%` to `0%`), `0%` in `idle` or `done`.

### 5. Audio & Haptic Feedback
Synthesized via the browser Web Audio API (`AudioContext`, lazily initialized and resumed on demand) with optional `navigator.vibrate` haptics when supported:

| Event | Audio Cue | Vibration Pattern (ms) |
| :--- | :--- | :--- |
| **Activity start** | Two `880 Hz` sine tones (`0.15s` each, `150ms` apart) | `[100, 50, 100]` |
| **Rest start** | Single `440 Hz` sine tone (`0.3s`) | `200` |
| **Countdown tick** (`3s`, `2s`, `1s` left) | `1000 Hz` square tone (`0.08s`, gain `0.15`) | `30` |
| **Loop complete (`done`)** | Ascending sine triad: `523 Hz` (`0.2s`), `659 Hz` (`0.2s` @ `+150ms`), `784 Hz` (`0.4s` @ `+300ms`) | `[100, 50, 100, 50, 300]` |

### 6. User Interface
Centered (horizontally and vertically via a `100dvh` flex container), responsive single-column card layout (`max-width: 440px`) containing:
1. **Header**: Centered `Looping Timer` heading with fluid typography.
2. **Inputs**: 3-column responsive grid (`repeat(3, minmax(0, 1fr))`) for Repetitions, Activity, and Rest, stacking to a single column on screens `<= 360px`.
3. **Stats card**: Total loop time, Elapsed / Total, Remaining time, dedicated Progress percentage row, and overall progress bar.
4. **Phase display card**: Phase-colored card showing uppercase phase label, fluid countdown readout (`48px`–`72px`), `Rep X / N` metadata, and phase progress bar.
   - `idle`: Neutral gray (`#f4f4f5`)
   - `activity`: Green (`#dcfce7` background, `#22c55e` border, `#166534` text)
   - `rest`: Red (`#fee2e2` background, `#ef4444` border, `#991b1b` text)
   - `done`: Purple (`#f3e8ff` background, `#a855f7` border, `#6b21a8` text)
5. **Controls**: Flexible, touch-friendly (`min-height: 44px`) `Start` (changes to `Resume` while paused), `Pause`, and `Reset` buttons that wrap cleanly on narrow screens.

## Architecture & Tech Stack

- **Framework**: Angular `^22.3.4` (standalone root component with Signals & `computed()`, `FormsModule`, `CommonModule`)
- **Language**: TypeScript `~6.0.2`
- **Build System**: Angular CLI / `@angular/build` `^22.3.2`
- **Testing**: Vitest `^4.0.8` with `jsdom` `^28.0.0`
- **Formatting**: Prettier `^3.8.1`

### Project Structure

```text
src/
├── index.html          # Application shell
├── main.ts             # Angular bootstrap entry point
├── styles.css          # Global styles
└── app/
    ├── app.ts          # Root standalone component, timer state machine, and Beep audio/haptic helper
    ├── app.html        # Timer template
    ├── app.css         # Component styles and phase themes
    ├── app.config.ts   # Application providers (error listeners, router)
    ├── app.routes.ts   # Route definitions (currently empty)
    └── app.spec.ts     # Unit tests
```

## Development

```bash
# Start development server at http://localhost:4200/
npm start

# Build for production (outputs to dist/)
npm run build

# Watch and rebuild in development mode
npm run watch

# Run unit tests with Vitest
npm test
```
