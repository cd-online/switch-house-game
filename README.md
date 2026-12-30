# 🏠 The Switch House

A top-down 8-bit puzzle game based on the classic **3 light switches and 1 lamp** riddle.

**The entire game is a single self-contained `index.html`** — no build step, no dependencies, no external files. Just open it in any browser.

## The Riddle

You have 3 light switches downstairs and 1 lamp upstairs. You can flip the switches as much as you want, but you can only go upstairs **once**. How do you figure out which switch controls the lamp?

**Solution:** Turn on switch 1 for ~15 seconds (the bulb gets hot), then turn it off. Turn on switch 2 and ride the elevator up. If the lamp is ON → switch 2. If it's OFF but WARM → switch 1. If it's OFF and COLD → switch 3.

## How to Play

You see your little character in a top-down house:

- **Tap any switch** — your character physically walks over and flips it on or off
- **Tap the elevator** — your character walks in, the doors close, and they appear upstairs (one ride up only!)
- **Tap the bulb** — your character walks over and feels its temperature (hot / warm / cold)
- **Ride back down** — give your verdict: which switch controls which lamp?

Prefer manual control? Use the **D-pad + A button** (mobile) or **arrow keys/WASD + Space** (desktop).

### Mechanics

- **Heat simulation** — bulbs heat up while on and slowly cool when off. Temperature is hidden until your character touches the bulb
- **One trip up** — the elevator only goes up once per floor
- **Notebook** — every action is logged for deduction
- **Timer** — later floors add time pressure
- **Chiptune sound effects** — generated with WebAudio, no audio files

## Floors

| Floor | Challenge |
|-------|-----------|
| **1 — The Classic** | 3 switches, 1 lamp. Learn the heat trick. |
| **2 — The Twin Problem** | 4 switches, 2 lamps. One switch powers BOTH lamps, the rest are duds. |
| **3 — The Timer** | 5 switches, 3 lamps, 2-minute time limit. |

Wrong verdict? The house rewires itself and you try again with a fresh random mapping.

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
