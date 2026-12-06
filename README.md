<div align="center">

# Endless Sanctum (无尽迷塔)

**A 2D pixel logic puzzle maze in plain HTML5 Canvas and Web Audio, with no build step and no external dependencies.**

**English** · [简体中文](README.zh-CN.md)

[![Play Online](https://img.shields.io/badge/Play-saudade.me-f5b951?style=flat-square&labelColor=0F172A)](https://saudade.me/endless-puzzle-maze/)
[![Vanilla JS](https://img.shields.io/badge/Vanilla_JS-HTML5_Canvas_%2B_Web_Audio-28364d?style=flat-square)](https://github.com/saudademjj/endless-puzzle-maze)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-0D6B4E?style=flat-square&labelColor=0F172A)](https://github.com/saudademjj/endless-puzzle-maze)
[![MIT](https://img.shields.io/badge/MIT-0F172A?style=flat-square)](LICENSE)

**[Play in your browser](https://saudade.me/endless-puzzle-maze/)**

</div>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/preview-finale-f60.png" alt="Floor 60 finale puzzle in the Void Sanctum palette" />
      <br />
      <sub><strong>Floor 60 (Void Sanctum)</strong>: 11×11 finale combining all puzzle mechanics</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/preview-vault-echo.png" alt="Floor 15 mirror twin vault in the Copper Cellar palette" />
      <br />
      <sub><strong>Floor 15 (Copper Cellar)</strong>: mirror twin vault with optional star core</sub>
    </td>
  </tr>
</table>

## What the game is like

Endless Sanctum is a turn-based 2D puzzle maze drawn with 16×16 solid-color pixel sprites and synthesized Web Audio sound. Every generated floor is checked by an in-browser BFS solver before you play it.

- **Mechanics that interact**: push crates into broken bridges to build crossings, bounce crates over walls with springs, send them through portals, or slide them on ice as stops. Flip levers to toggle blue/orange gates and reverse every conveyor belt. Light your lantern at a bronze brazier to melt ice tiles and stop mid-slide. Move a mirrored shadow twin across walls to hit switches and pick up keys.
- **Handcrafted and procedural floors**: starts with a 12-floor wordless intro that teaches each mechanic by playing, followed by 16 handcrafted vault puzzles (every 3rd floor from F15 to F60) and infinite deeper floors assembled from 4×4 room modules across 6 visual themes.
- **Optional star cores**: hidden on intro, vault, and deep floors, each verified reachable by the solver.
- **Helpful hints without nagging**: fog of war remembers explored tiles when you reset a floor (`R`). Press `H` once for the next move direction and a short hint, or twice for the next 3 steps. If you walk into a dead end, the solver offers a one-click rewind to the last solvable step.

## Modes

| Mode | Rules |
| :--- | :--- |
| **Endless Sanctum** | 12 intro floors, 16 handcrafted vaults, and infinite procedural floors with a 60-floor map jump and seed switcher |
| **Speedrun** | 180-second timed run; clearing floors adds time (`+12 / +15 / +18 s`), with a `+4 s` bonus for clears under 12 seconds without hints |
| **Iron Abyss** | Full visibility, strict move limit, one life, no undo or hints; pick 1 of 3 blessings every 2 floors |
| **Daily Sanctum** | Three shared daily seeded puzzles (Easy, Intermediate, Master) with shareable results |
| **Custom** | 6 presets, grid size from 7×7 to 15×15, selectable mechanics, custom seeds, and share links |
| **Workshop** | 30-brush level editor with one-click BFS solvability check, instant playtest, `MZ3:` codes, and `#play=` links |

## Controls

| Action | Key / Input |
| :--- | :--- |
| Move | `W` `A` `S` `D`, arrow keys, swipe, or tap an adjacent/explored tile |
| Undo | `Z` or `Backspace` (requires a blessing in Iron Abyss) |
| Reset floor | `R` (keeps explored fog outline; disabled in Iron Abyss) |
| Hint | `H` (1st press: direction; 2nd press: 3-step path; dead-end rewind; disabled in Iron Abyss) |
| Wait / flip sun-moon beat | `Space` |
| Toggle fog | `F` (always visible in Iron Abyss) |
| Pause / menu | `Esc` |

## Run locally and test

Serve the folder with any static HTTP server:

```bash
git clone https://github.com/saudademjj/endless-puzzle-maze.git
cd endless-puzzle-maze
python3 -m http.server 8080
```

Open `http://127.0.0.1:8080/` in a browser.

To run the Node 18+ solver regression and seed stress test:

```bash
node test_engine.mjs
```

<details>
<summary>Files</summary>

```text
endless-puzzle-maze/
├── index.html      # Multi-mode layout, floor map, medals, modals
├── style.css       # Light and dark solid-color themes
├── engine.js       # Game rules, full-state BFS solver, 16 vaults, 4x4 room generator, dead-end check
├── renderer.js     # Offscreen 16x16 pixel sprite atlas, 6 palettes, fog and particle effects
├── audio.js        # Zero-sample Web Audio synthesizer
├── app.js          # Mode state machine, saves, replay, workshop share links
├── test_engine.mjs # Node regression and random-seed solver stress test
└── docs/           # Preview screenshots
```

</details>

## License

[MIT](LICENSE)
