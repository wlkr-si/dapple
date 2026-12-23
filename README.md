# Dapple

[![Part of WLKR.SI](https://wlkr.si/badge.svg)](https://wlkr.si)

Write anything in glass and pull a light across it.

**[dapple.wlkr.si](https://dapple.wlkr.si)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/night.jpg">
  <img alt="The word Dapple in clear glass with a light above it, throwing shadows and rainbows" src="docs/media/day.jpg">
</picture>

Nothing here is a filter or a shader. Your word becomes real letter outlines, and a program written in [Blood](https://blood-lang.org) follows millions of rays through them on your processor: bending at every edge, splitting by wavelength, bouncing around inside and landing on the wall.

## Try it

Put a word in the address. Add `.png` for the picture.

```
https://dapple.wlkr.si/Hello
https://dapple.wlkr.si/Hello.png?glass=diamond&light=beam&x=-0.5&y=-0.4
```

| Setting | Values |
| --- | --- |
| `glass` | `water`, `crown`, `flint`, `diamond` |
| `light` | `window`, `bulb`, `beam` |
| `x`, `y` | Where the light is, from -1 to 1 |
| `hour` | `night` or `day`, for pictures |
| `w`, `h` | 64 to 1600 pixels, for pictures |

These work as letters too: ❤️ ⭐ 🌙 💧 💎 ☁️ 🍃 ❄️ 🎄 ☀️ 🔺 ⚪ 🔍

Agents can use the same thing: options as JSON at [/api](https://dapple.wlkr.si/api), and an MCP server at `https://dapple.wlkr.si/mcp` with one tool, `write_in_glass`.

## Run it

You need [Blood 0.0.19](https://github.com/anomalyco/blood/releases/tag/v0.0.19) and Clang 16 or later. Blood's compiler runs on Apple silicon and on x86-64 processors with AVX2.

```sh
git clone https://github.com/wlkr-si/dapple && cd dapple
blood pkg fetch
blood build dapple.cli.main --opt 3 -o build/dapple
./build/dapple render "Hello" -o hello.png
```

`dapple render --help` lists everything. `--json` prints the result for scripts, and `dapple reel` turns a storyboard into video frames.

For the site you also need Node 24 or later, pnpm, and an `lld` that matches your Clang:

```sh
tools/check
./build/dapple-server
```

Then open http://localhost:8790. Or build everything in a container with `docker build -t dapple .`

## How the light works

- **The glass is measured.** Each glass uses its published [Sellmeier](https://en.wikipedia.org/wiki/Sellmeier_equation) or dispersion formula, so flint splits white light more than water because flint does.
- **The letters are exact.** Rays meet the font's own Bézier curves, four at a time with SIMD, with no flattening into straight pieces. That is what keeps the bright curves inside an "a" smooth.
- **Every edge splits the light.** Fresnel's equations decide how much reflects and how much passes. Strong paths are always followed. Weak ones survive by chance, and carry more light when they do.
- **It is two-dimensional.** Light travels in the plane of the wall. The bevel, and the way letters bend what is behind them, are shading added on top.

[docs/how-it-works.md](docs/how-it-works.md) has the details, including the measurements behind them.

## What Blood does here

One core package, built three ways. There is no graphics library, and no JavaScript in the light.

| | |
| --- | --- |
| **In the browser** | 109 KB of WebAssembly, 43 KB compressed: the TrueType reader, layout, ray tracer and film developer. Up to eight threads trace into one shared memory. |
| **On the server** | One 1.6 MB program: HTTP, routing, a worker pool, a cache, rate limits, JPEG, PNG and WebP encoding, and the MCP server. |
| **In the terminal** | The same core on every processor thread. |

TypeScript draws the controls, using [wlkr/ui](https://ui.wlkr.si).

## Limits

- Blood is early pre-alpha, and its authors say not to rely on its cryptography or TLS. Dapple uses neither: a separate web server handles HTTPS.
- Threads need a browser that allows shared memory. Without it, Dapple runs on one thread at a lower resolution.
- Words can be 48 letters. Geist covers Latin and Cyrillic; other scripts are skipped.

Found something wrong? [Open an issue](https://github.com/wlkr-si/dapple/issues).

## License

[MIT](LICENSE). The letters are [Geist](https://github.com/vercel/geist-font), under the [SIL Open Font License](assets/fonts/OFL.txt). The WLKR.SI name and logo are not part of the MIT license.
