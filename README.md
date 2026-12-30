# 🏠 The Switch House — 8-bit Edition

A top-down 8-bit puzzle game based on the classic **3 light switches and 1 lamp** riddle.

## The Riddle

You have 3 light switches downstairs and 1 lamp upstairs. You can flip the switches as much as you want, but you can only go upstairs **once**. How do you figure out which switch controls the lamp?

**Solution:** Turn on switch 1 for ~15 seconds (the bulb gets hot), then turn it off. Turn on switch 2 and ride the elevator up. If the lamp is ON → switch 2. If it's OFF but WARM → switch 1. If it's OFF and COLD → switch 3.

## How to Play

You control a little character in a top-down house:

- **Tap any object** (switch, bulb, elevator) — your character walks over and uses it
- **D-pad + A button** (mobile) or **arrow keys/WASD + Space** (desktop) for manual control
- Flip switches downstairs, then tap the **elevator** to ride upstairs
- Upstairs, tap a **bulb** to feel its temperature
- Ride back down and make your **deduction**

### Mechanics

- **Heat simulation** — bulbs heat up while on (10/sec) and cool down when off (4/sec). Temperature is hidden until you touch the bulb
- **One trip up** — the elevator only goes up once per floor
- **Notebook** — every action is logged for deduction
- **Timer** — later floors add time pressure
- **Chiptune sound effects** — generated with WebAudio, no assets needed

## Floors

| Floor | Challenge |
|-------|-----------|
| **1 — The Classic** | 3 switches, 1 lamp. Learn the heat trick. |
| **2 — The Twin Problem** | 4 switches, 2 lamps. One switch powers BOTH lamps, the rest are duds. |
| **3 — The Timer** | 5 switches, 3 lamps, 2-minute time limit. |

Wrong deduction? The house rewires itself and you try again with a fresh random mapping.

## Run It

No build step, no dependencies. Open `index.html` in any modern browser, or serve it:

```bash
python3 -m http.server 8000
```

Playable at: **https://cd-online.github.io/switch-house-game/**

## Files

| File | Description |
|------|-------------|
| `index.html` | Game shell, HUD, touch controls, modals |
| `style.css` | 8-bit styling, pixelated canvas rendering |
| `game.js` | Engine: game loop, avatar sprites, collision, elevator, heat sim, levels, sound |
