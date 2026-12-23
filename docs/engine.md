# Building Sandtype

The repository includes a compiled WebAssembly engine and two self-contained games. Open [Sandtype.html](../Sandtype.html) or [Sandwalk.html](../Sandwalk.html) locally to play. To serve Sandtype from a static host, keep [index.html](../index.html), `src/sandtype.css`, `dist/sandtype.js`, `assets/logo.svg` and `assets/fonts/` in their existing relative locations.

## Build and test

Use Node.js 22. The native build was tested with [Blood](https://blood-lang.org/) 0.0.19 and `wasm-ld`. The [build script](../scripts/blood.mjs) looks for Blood on your PATH and in `~/.blood/bin`. It checks for the linker on your PATH and in the active rustup toolchain. Set `BLOOD` or `BLOOD_WASM_LD` to supply explicit executable paths.

```sh
npm ci
npm run test:blood
npm run build
npm test
```

- `npm run test:blood` runs the Blood checker, linter and native tests.
- `npm run build:wasm` compiles [blood/](../blood/) for `wasm32-unknown-unknown` and rejects external imports.
- `npm run build:web` bundles the checked-in [engine](../dist/sandtype.wasm) with the browser code. This step only needs Node and the npm dependencies.
- `npm run build` runs both build steps. Commit the generated files with source changes so the downloads stay current.
- `npm test` runs the Node tests against the compiled engine and verifies that both offline games and the web bundle embed the same bytes.

## Game rules

[run.blood](../blood/run.blood) owns the clock, score, word order, rhythm detection and metronome. Each language starts with 16 fixed words on the first round. Subsequent rounds shuffle the whole list.

In Stealth, each correct key moves the player one meter. The detector measures variation across recent intervals and checks for repeating pairs. A typo adds 20 danger points. Danger starts falling after 480 ms of silence. At 100 points the worm catches the player.

In Summon, the beat interval is 400 ms. A correct character within 105 ms of the beat earns a point. Only one key per beat can score, and two keys less than 180 ms apart cannot both score.

[meter.blood](../blood/meter.blood) keeps a circular history of 512 events. The results chart shows up to six seconds of activity. WPM counts five characters per word, including spaces.

## Browser code

Edit [the page](../index.html), [styles](../src/sandtype.css) and [controller](../src/sandtype.js) for UI changes. The [language files](../src/locales/) share the same keys. [Input handling](../src/input.mjs) combines keystrokes and browser composition events. On a US Mac keyboard, press Option + N, release, then press N to type ñ. The completed character produces one step.

[The WebAssembly bridge](../src/blood.cjs) compiles the module once. Runs and trails reuse their allocated memory on reset. New allocations can move to a fresh instance so older views stay valid. Keep the layouts in [game.js](../src/game.js) and [motion.mjs](../src/scene/motion.mjs) in sync with the corresponding Blood `@repr(C)` structures. Copy shared results before the next call.

## Rendering and sound

[walk.blood](../blood/walk.blood) projects up to twelve footprints per frame. [desert.blood](../blood/desert.blood) stores sixteen stages of displaced sand in a 3D texture. The terrain shader adjusts each print for direction, drag and age. [geometry.blood](../blood/geometry.blood) generates the meshes, noise, teeth and particles for the [WebGL renderer](../src/scene/webgl.js). Canvas 2D provides a simpler fallback.

[worm.blood](../blood/worm.blood) synchronizes the chase and the three attacks. Charge approaches along the ground, Landslide pulls the camera downhill and Sinkhole opens beneath the player. All three play once per cycle, with no immediate repeats between cycles.

[audio.blood](../blood/audio.blood) controls the ambient mix. [Web Audio](../src/audio.js) combines twelve footfalls, eight scuffs and synthesized grains. The [AudioWorklet](../src/resonance.worklet) runs its own WebAssembly instance for the low frequencies. If the browser blocks it, the recordings and dynamic mix still work. Game cues use milliseconds and Web Audio uses seconds.

In Blood Mode, [eclipse.blood](../blood/eclipse.blood) controls the liquid surface, heartbeat, lightning, thunder delay and sand gust. The [transition shader](../src/scene/transitions.mjs) shapes the title in the film. Append `?blood` to the game URL to start in this mode. Reduced motion skips the transitions and lightning flashes.
