# Sandtype

Every keystroke is a footstep. The worm can hear your rhythm.

**[Download Sandtype](https://github.com/fedeya/sandtype/raw/refs/heads/main/Sandtype.html)** · [Watch the worm](media/worm.mp4) · [How it works](docs/engine.md)

![Sandtype in Stealth mode at sunrise, with a trail of words and a vibration meter over the dunes](media/sandtype.png)

Open the downloaded `Sandtype.html` in a modern browser. The game runs offline from a single file, including the [Blood](https://blood-lang.org/) engine compiled to WebAssembly, the WebGL 2 renderer and the sound.

## Two ways to play

**Stealth** — Cross the dunes without attracting the worm. Try two quick letters, a pause, then three slow ones. Change it up next time. The worm can learn a repeating pattern, even a short step followed by a long one. If the sand starts to rise, stop typing for a moment. The clock keeps running.

**Summon** — Bring the worm to you. Type one character per beat at 150 BPM. Listen for the drum or watch the dot move through the circle. A correct letter between beats advances the text but earns no point.

| Time limit | Stealth | Summon |
| --- | --- | --- |
| 15 seconds | 30 meters | 25 beats |
| 30 seconds | 60 meters | 50 beats |
| 60 seconds | 120 meters | 100 beats |

The first keystroke starts the clock. Copy spaces too. If you miss a letter, type the highlighted character to keep going. On a phone, tap the words to open the keyboard.

| Control | Action |
| --- | --- |
| Esc | Pause, resume or skip an attack |
| Tab then Enter | Restart |
| F2 | Toggle immersive mode |
| Sun | Choose Sunrise, Sunset, Two moons, Sandstorm or Eclipse |
| Globe | Switch between English, Spanish and Portuguese |
| Help icon | Open How to play and try a walking rhythm |

English is the default. Personal bests stay on your device. The game respects your system’s reduced motion setting and uses a simpler Canvas 2D scene if WebGL 2 is unavailable.

## Blood Mode

Select **BLOOD** for a red eclipse, a programming vocabulary and a heartbeat that follows the worm. The globe switches the programming words between English, Spanish and Portuguese. Each language has its own Blood Mode records. Select **BLOOD** again to return to your previous landscape.

[Listen to Blood Mode](media/blood-mode.mp3) · [Hear the three attacks](media/worm.wav)

## Development

The compiled engine and both offline games are included. To edit the web version, use Node.js 22 and run the following from the repository root.

```sh
npm ci
npm run build:web
npm test
```

Open `index.html` to test the web build or `Sandtype.html` to test the standalone file. To rebuild the engine too, install Blood and `wasm-ld`, then run `npm run test:blood` and `npm run build`. See [the build guide](docs/engine.md) for tool versions and source files.

[Sandwalk](sandwalk/README.md) is a second experiment with the same desert. You control each foot separately on a 24-meter crossing.

[Credits and licenses](docs/credits.md)
