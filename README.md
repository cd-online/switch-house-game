# 🏠 The Switch House

A top-down 8-bit puzzle game based on the classic **3 light switches and 1 lamp** riddle.

**The entire game is a single self-contained `index.html`** — no build step, no dependencies, no external files. Just open it in any browser.

## The Riddle

Three switches downstairs. One light bulb upstairs. One of the switches controls the bulb — which one?

You may flip the switches as much as you like, but the elevator goes up **only once**. When you return, you must give your verdict.

**Solution:** Turn on switch 1 for ~15 seconds (the bulb gets hot), then turn it off. Turn on switch 2 and ride the elevator up. If the lamp is ON → switch 2. If it's OFF but WARM → switch 1. If it's OFF and COLD → switch 3.

## How to Play

A welcome screen explains the problem before you begin. Then you see your little character in a top-down house:

- **Tap any switch** — your character physically walks over and flips it on or off
- **Tap the elevator** — your character walks in, the doors close, and they appear upstairs (one ride up only!)
- **Tap the bulb** — your character walks over and feels its temperature (hot / warm / cold)
- **Ride back down** — give your verdict: which switch controls the bulb?

Prefer manual control? Use the **D-pad + A button** (mobile) or **arrow keys/WASD + Space** (desktop).

### Mechanics

- **Heat simulation** — the bulb heats up while on and slowly cools when off. Temperature is hidden until your character touches it
- **One trip up** — the elevator only goes up once per round
- **Notebook** — every action is logged for deduction
- **Chiptune sound effects** — generated with WebAudio, no audio files
- **Rewire on failure** — a wrong verdict reshuffles which switch controls the bulb, so you can play again endlessly (🔄 Reset also works)

## Run It

Open `index.html` in any modern browser, or serve it:

```bash
python3 -m http.server 8000
```

Playable at: **https://cd-online.github.io/switch-house-game/**

## Robustness

- Single file: no separate CSS/JS files that can get out of sync in a browser cache
- A "Loading…" indicator is shown until the first frame renders — if it stays, the script didn't start
- Any JavaScript error is displayed in a red banner at the top of the page instead of failing silently
- Input works via click, pointer, touch, and mouse events with fallbacks for older browsers
