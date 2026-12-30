# 🏠 The Switch House

A browser-based puzzle game based on the classic **3 light switches and 1 lamp** riddle.

## The Riddle

You have 3 light switches downstairs and 1 lamp upstairs. You can flip the switches as much as you want, but you can only go upstairs **once**. How do you figure out which switch controls the lamp?

**Solution:** Turn on switch 1 for a few minutes (the bulb gets hot), then turn it off. Turn on switch 2 and immediately go upstairs. If the lamp is ON → switch 2. If it's OFF but WARM → switch 1. If it's OFF and COLD → switch 3.

## The Game

This game turns that riddle into a playable experience with progressively harder levels:

| Floor | Challenge |
|-------|-----------|
| **1 — The Classic** | 3 switches, 1 lamp. Learn the heat trick. |
| **2 — The Twin Problem** | 4 switches, 2 lamps. One switch is a dud, one controls both lamps. |
| **3 — The Timer** | 5 switches, 3 lamps, 2-minute time limit. Think fast! |

### Mechanics

- **Heat simulation** — bulbs retain heat after being turned off (hot → warm → cold over time)
- **One inspection** — you only get one trip upstairs per floor
- **Notebook** — auto-records all your actions for deduction
- **Timer** — later floors add time pressure

## Run It

No build step required. Just open `index.html` in any modern browser.

Or serve it locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Files

| File | Description |
|------|-------------|
| `index.html` | Game shell and UI structure |
| `style.css` | All styling (dark theme, animations) |
| `game.js` | Game logic (switches, heat sim, levels, win/lose) |
