# ⚡ LaserGlow

A free, libre, open-source web toy for drawing **visually stunning lasers** with your mouse.
Black canvas, additive glow, smooth trails — pure HTML/CSS/JS, **zero dependencies, zero tracking**.

## Features
- **Laser styles**: Spiral, Lightning, Coil, Spiky Straight, Wave, Burst, Orbit, Flower.
- **Cursor multiplier (1–10×)**: spawn duplicate cursors that each fire their own laser.
- **Formations**: arrange the duplicates in a Circle, Beehive (hex grid), Line, Grid, Spiral, or Flower around the main cursor.
- **Color modes**: Rainbow, Neon, Fire, or a custom single color.
- **Live controls**: spread, arms/density, length, speed, glow, trail fade, formation rotation.
- **Keyboard**: `Space` pause · `C` clear · `H` hide UI. Hold mouse / touch for extra power.
- **Share on X**: one click opens a pre-filled tweet with the live link.

## Run locally
Just open `index.html` in a browser — no build step.

```bash
# or serve it
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy (GitHub Pages)
This repo is published as a static site:

```bash
git add -A
git commit -m "LaserGlow release"
git push
```

Enable Pages in repo **Settings → Pages → Source: main branch, / (root)**.
The live URL is set in `SITE_URL` at the top of `main.js` (used by the Share button).

## License
[MIT](LICENSE) — free as in freedom. Libre software.
