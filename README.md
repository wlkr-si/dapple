# Dapple

Write anything in glass. Pull a light across it, drop it in a heap, or smash it and watch the shards find their way home.

**[dapple.wlkr.si](https://dapple.wlkr.si)**

![The words stained glass, each letter a different colour, bursting into shards around a light and falling in a heap](docs/media/smash.webp)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/night.jpg">
  <img alt="The word Dapple in stained glass, each letter a different colour, throwing coloured light across a wall" src="docs/media/day.jpg">
</picture>

Your word becomes real letter outlines, and Dapple follows millions of rays through them: bending at every edge, splitting by wavelength, bouncing around inside and landing on the wall. A program written in [Blood](https://blood-lang.org) reads the font, compiles the letter curves into one flat plate, runs the physics, shatters glass, works out what each piece sounds like when it lands, and packs clips into MP4. In browsers with WebGPU, compute shaders read that plate directly to trace, smooth and develop on your graphics card; everywhere else — and in the terminal and on the server — the same Blood core traces on your processor.

## Try it

- **Drag the light**, or press the arrow keys. Or let it move by itself: **Orbit** goes round the word, **Zigzag** weaves across it and **Trace** passes through the letters. They keep going until you stop them.
- **Drag a letter.** It knocks the others about, then they all drift home.
- **Drop** lets them fall. Keep typing and new letters rain in. On a phone, tilt to pour them.
- **Smash** shatters every letter. Double-tap one to break just that one, or throw it hard at something. Left hanging, the pieces drift back together. **Lift** mends a heap.
- **Share** makes a video clip of your word with sound, or a 4K picture. Both are made on your own machine. If the light is moving, the clip follows one full loop of it.
- **Reset** puts the light, the glass and the letters back, and keeps your word.

Put a word in the address. Add `.png` for the picture.

```
https://dapple.wlkr.si/Hello
https://dapple.wlkr.si/Hello.png?glass=diamond&light=beam&x=-0.5&y=-0.4
```

Words with dots or slashes go in the query instead: `/?word=AC%2FDC`, or `/word.png?word=AC%2FDC`.

| Setting | Values |
| --- | --- |
| `glass` | `water`, `crown`, `flint`, `diamond` |
| `tint` | `stained` gives every letter its own colour. Or `clear`, `ruby`, `amber`, `emerald`, `cobalt`, `amethyst` |
| `light` | `window`, `bulb`, `beam` |
| `x`, `y` | Where the light is, from -1 to 1 |
| `motion` | `still`, `orbit`, `zigzag`, `trace`. Moves the light on the page. Pictures ignore it. |
| `drop` | `1` lets the letters fall |
| `smash` | `1` shatters them first, with `drop=1` |
| `hour` | `night` or `day`, for pictures |
| `w`, `h` | 64 to 1600 pixels, for pictures |

These work as letters too: ❤️ ⭐ 🌙 💧 💎 ☁️ 🍃 ❄️ 🎄 ☀️ 🔺 ⚪ 🔍

Agents can use the same thing: options as JSON at [/api](https://dapple.wlkr.si/api), and an MCP server at `https://dapple.wlkr.si/mcp` with one tool, `write_in_glass`.

## Run it

You need [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26) and Clang 16 or later. Blood's compiler runs on Apple silicon and on x86-64 processors with AVX2.

```sh
git clone https://github.com/wlkr-si/dapple && cd dapple
blood pkg fetch
blood build dapple.cli.main --opt 3 -o build/dapple
./build/dapple render "Hello" -o hello.png
```

`dapple render --help` lists everything. `--drop` lets the letters fall first, `--smash` shatters them, and `--json` prints the result for scripts.

To film a clip from the terminal, `dance` writes a storyboard and `reel` turns it into frames and sound:

```sh
./build/dapple dance "Hello" --motion trace | ./build/dapple reel --shots 160000 --sound hello.wav |
  ffmpeg -f rawvideo -pix_fmt rgba -s 1920x1080 -r 60 -i - -pix_fmt yuv420p hello.mp4
ffmpeg -i hello.mp4 -i hello.wav -c:v copy with-sound.mp4
```

At full size that takes about a second a frame. `--width 960 --height 540` is much quicker.

For the site you also need Node 24 or later, pnpm, and an `lld` that matches your Clang:

```sh
tools/check
./build/dapple-server
```

Then open http://localhost:8790. Or build everything in a container with `docker build -t dapple .`

## How the light works

- **The glass is measured.** Each glass uses its published [Sellmeier](https://en.wikipedia.org/wiki/Sellmeier_equation) or dispersion formula, so flint splits white light more than water because flint does.
- **The letters are exact.** Rays meet the font's own Bézier curves, four at a time with SIMD, with no flattening into straight pieces. That is what keeps the bright curves inside an "a" smooth.
- **Colour is what the glass keeps.** Tinted glass absorbs some wavelengths more than others, and more the further light travels through it, so thick parts come out deeper. In stained glass the colours mix on the wall.
- **Every edge splits the light.** Fresnel's equations decide how much reflects and how much passes. Strong paths are always followed. Weak ones survive by chance, and carry more light when they do.
- **Moving glass is blurred the way a camera would blur it.** Fast frames are exposed up to four times, each with the letters and the light a little further on.
- **Few rays still look like light.** A moving frame has time for only a fraction of the rays a still one gets, so Dapple works out which detail is real light and which is just gaps between rays, and smooths the gaps away. When the light stops, more rays arrive and the sharp edges come back.
- **It is two-dimensional.** Light travels in the plane of the wall. The bevel, and the way letters bend what is behind them, are shading added on top.

## How the glass moves and sounds

- **Letters collide as their real shapes.** Each has its own weight and balance point, so an "L" topples and an "O" rolls.
- **Breaking is a real cut.** Each shard keeps its exact piece of the letter's curved edge, so it bends light the way that piece should. It gets its own weight, its own bevel and its own small note.
- **Every shape has a note.** Small letters ring high, large ones low, and all of them sit on one five-note scale, so any word sounds in tune. Water drips instead.
- **Nothing is recorded.** Each strike is worked out from how hard the pieces met.

[docs/how-it-works.md](docs/how-it-works.md) has the details, including the measurements behind them.

## What Blood does here

One core package, built three ways, with WebGPU compute shaders in the browser reading the same flat geometry plate Blood produces.

| | |
| --- | --- |
| **In the browser** | Blood compiled to WebAssembly handles the TrueType reader, layout, light paths, physics, shattering, glass sounds and MP4 writer. In WebGPU browsers, compute shaders run the ray tracer, smoothing and film developer on your GPU directly from Blood's plate. Where WebGPU is unavailable, Dapple falls back automatically to the multi-threaded Blood WebAssembly engine on your CPU, with up to eight threads sharing one memory. |
| **On the server** | One 1.7 MB program: HTTP, routing, a worker pool, a cache, rate limits, JPEG, PNG and WebP encoding, and the MCP server. |
| **In the terminal** | The same core on every processor thread. |

TypeScript draws the controls, using [wlkr/ui](https://ui.wlkr.si), drives the WebGPU pipeline and hands finished frames to the browser's own H.264 and AAC encoders for clips.

## Limits

- Blood is early pre-alpha, and its authors say not to rely on its cryptography or TLS. Dapple uses neither: a separate web server handles HTTPS.
- Without WebGPU, multi-threaded CPU tracing needs a browser that allows shared memory. Without it, Dapple falls back to one CPU thread at a lower resolution.
- Clips need a browser that can encode H.264. Where it can't, the button is hidden. Firefox can't encode AAC, so its clips are silent.
- There can be 120 pieces of glass at once, so in a long phrase only the first letters shatter.
- Words can be 48 letters. Geist covers Latin and Cyrillic; other scripts are skipped.

Found something wrong? [Open an issue](https://github.com/wlkr-si/dapple/issues).

## License

[MIT](LICENSE). The letters are [Geist](https://github.com/vercel/geist-font), under the [SIL Open Font License](assets/fonts/OFL.txt). The WLKR.SI name and logo are not part of the MIT license.
