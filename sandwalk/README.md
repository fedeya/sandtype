# Sandwalk

[Download Sandwalk](https://github.com/fedeya/sandtype/raw/refs/heads/main/Sandwalk.html) and open the file in a browser. Reach the light 24 meters away without waking the worm.

Alternate **A** and **D**, use the left and right arrow keys, or tap opposite sides of the screen. Hold a key or touch to drag your foot and extend your stride. Using the same foot twice makes you slip.

Vary the time between steps. The worm recognizes both steady beats and repeating pairs of intervals. Stand still when the ridge of sand crosses your path. Your fastest successful crossing is saved locally.

Press **Esc** for help before you start or to pause during a crossing. Press **M** to toggle sound.

## Development

Sandwalk shares [Sandtype’s](../README.md) WebGL renderer, WebAssembly engine and [assets](../docs/credits.md). The [crossing simulation](../blood/crossing.blood) handles foot placement, timing and detection. The [refuge geometry](../blood/refuge.blood) supplies the rocks and beacon.

From the repository root, run `npm ci` once. With the checked-in engine, these commands test the crossing and regenerate only `Sandwalk.html`.

```sh
node --test sandwalk/crossing.test.mjs
node sandwalk/build.mjs
```

After changing Blood code, run `npm run build` to recompile the engine and rebuild both games.
