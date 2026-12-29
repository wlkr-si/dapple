# How Dapple works

## One core, three builds

| Folder | What it is |
| --- | --- |
| `core/` | Fonts, shapes, layout, glass, tracing, smoothing, developing, physics, sound and the MP4 writer. No files, clock, network or threads. |
| `print/` | Runs the core on every processor thread and returns a picture. |
| `cli/` | The `dapple` command. |
| `server/` | Pages, pictures, cache, limits and the MCP server. |
| `wasm/` | The functions the browser calls. |
| `web/` | The interface, the WebGPU compute renderer, and the workers that drive Blood WebAssembly. |

Blood checks the split. If the tracer wanted to open a file, its signature would have to say so, and then everything that calls it would stop compiling.

## From a word to a plate

1. `font.blood` reads the TrueType file: character map, outlines, composite glyphs and pair kerning.
2. `layout.blood` tries every line count and keeps the one that makes the letters largest.
3. `cut.blood` cuts each letter loose: its weight, balance point, 64 points around its rim, and a small grid saying how far any spot is from its edge.
4. `plate.blood` flattens the scene into one block of numbers. Curves go in groups of four, so one SIMD instruction works on four at once.

The plate holds no pointers. Browser threads read the same one from shared memory, and in WebGPU browsers it is uploaded straight into a GPU storage buffer. When a letter moves, `piece.blood` turns its curves in place and writes them back, so nothing else has to know that glass can move.

## Tracing

A ray leaves the lamp as white light. Lamps only aim at the glass, because light that misses it has a simple formula and needs no rays. Direct light that never hits glass is computed analytically from a 1D visibility sweep around the lamp (`direct.blood` on CPU and matching compute passes on WebGPU), so traced rays spend their time on light that interacts with glass.

Each ray is tested against letter bounds, then against the curves inside. A ray meets a quadratic Bézier where a quadratic equation is zero, so the hit and its angle are exact. A winding count tells glass from air, which lets overlapping shapes melt into one piece.

At the first surface, white light splits into three rays drawn from 96 wavelengths. After that, Fresnel's equations divide the light at every edge. A path carrying less than 15% of the original is kept or dropped by chance, and kept ones are strengthened to match. We compared 24 combinations of split and cutoff at equal time. This one came within 2% of the lowest error for a bulb and 8% for a beam.

### Colour

`tint.blood` says how much of each wavelength a tint absorbs per unit of distance. Along a path of length `d`, light falls off as `exp(-loss × d)`. The line drawn on the film uses the average along the path, and the ray leaves with what is left. The curves are drawn by eye to look like ruby, amber, emerald, cobalt and amethyst glass, not measured from samples.

Every letter can have its own tint, so a ray remembers which piece of glass it last entered.

## Film

Rays draw anti-aliased lines onto film: four 32-bit floats for each pixel, three for colour and one for light that has not touched glass. On WebGPU, the trace shader writes clipped ray segments into a buffer and a hardware line-list render pass blends them additively into a floating-point texture (`rgba32float`, or scaled `rgba16float` fallback), which is merged with the analytic direct light into the float32 film each substep. Keeping direct light apart is what allows two developers.

- **Night** hides most direct light and glows out of black.
- **Day** divides the light that arrived by the light that would have arrived with no glass there. Untouched wall comes out exactly white, blocked light becomes shadow, and extra light becomes colour.

## Smoothing

Real light is far more rays than anyone can trace. When the lamp moves, a frame has time for so few that you can see each one as a thread. Physics doesn't put those threads there. They are the gaps between samples, and with enough rays they melt into even light.

`smooth.blood` removes them before the film is developed:

1. It shrinks the film to half size five times, so each step holds coarser detail than the last.
2. Working back up, it looks at the detail each step adds. We know how much light one ray carries, so we know how much of that detail chance alone would produce.
3. Detail weaker than that is dropped, and stronger detail is kept. Fine detail has to clear a higher bar, because a lone thread is the most distracting mistake.

Nothing is blurred by a fixed amount. A bright beam stays sharp in a moving frame because many rays agree on it. As rays pile up on a resting scene the bar falls, and every edge comes back. Light that never touched glass is judged on its own, which keeps shadow edges clean by day.

Weaker settings scored closer to a render with about 100 million rays, but looked blotchy in motion, so we chose the smoother one. Both beat no smoothing.

The browser spends about 3 milliseconds a frame on this, so it traces fewer rays than before, and the picture is still cleaner.

## Exposure

A bulb beside a word sends most of its light straight to the wall. A bulb inside a letter sends all of it through glass, which is about ten times as bright. So `plate.blood` looks out from the bulb in 96 directions, counts how many meet glass, and turns the exposure down when that is nearly half or more. By day it softens the shadows too. Like an eye, it flinches in a twentieth of a second and takes most of a second to recover, so passing from letter to gap to letter stays steady. Light that starts inside a coloured letter takes that letter's colour on its way out.

This matters most when the light moves by itself, because that never stops. In our test renders of "Dapple", passing through the word made up to 48% of the pixels flash more than three times a second. It is now 10% at most. On the live page, averaged over 45-pixel blocks so that grain doesn't count, the most we measured was 2%, by day over heaps of glass. [WCAG](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) sets its limit at a quarter of the central view.

## Paths for the light

`motion.blood` turns the layout of a word into a closed loop of 720 points, evenly spaced in time.

- **Orbit** is an ellipse around the word.
- **Zigzag** crosses the word and back, with four to eight turns each way depending on how many letters there are.
- **Trace** runs through the middle of each line of letters. A window or a beam swings overhead instead, since those are about direction rather than place.

The corners are rounded so that nothing stops dead. When a motion starts, the light joins the loop at the nearest point. When letters fall, the loop falls with them, by the average distance they have moved, and on the page the light slows to about half speed.

## Falling

`tumble.blood` runs 480 small steps for each second of motion. In each step it:

1. Pulls letters down, or back home if they are hung up.
2. Looks for touching letters. Each rim point of one is checked against the distance grid of the other, which gives how deep it is and which way is out. That works for hollow shapes such as "a" and "C".
3. Pushes them apart, with friction, and with some bounce when they met fast.

Letters that wander too long on the way home stop colliding, so nobody gets stuck behind a neighbour.

On an M1 Max, the slowest frame of a 35-letter fall spent 0.6 milliseconds on physics.

## Breaking

A letter breaks when something hits it faster than it could ever fall, so dropping a word never breaks it but throwing a letter can.

`shatter.blood` scatters eleven points around the impact, close together near it and further apart away from it. Each point owns the glass nearest to it. Finding those pieces means cutting the letter along a straight line up to ten times for each point:

1. Every curve that crosses the line is split exactly where it crosses. The halves are still curves, not chains of short straight lines.
2. The crossings are sorted along the line. Between the first and second is glass, between the second and third is air, and so on, which says where the new straight edges go. Holes need no special case.
3. A piece that comes apart in two becomes two shards. Dust is swept up.

Each shard then goes through the same steps as a new letter: weight, balance point, rim, distance grid and bevel. Nothing else in the program knows that shards exist, except that they remember which letter they came from. When every shard is home the letter is recast whole.

At most 120 pieces can exist at once. On an M1 Max, smashing a six-letter word ran at 55 to 60 frames a second in Chrome, and a 48-letter phrase at 44 to 56.

## Ringing

`chime.blood` adds together five fading tones for each strike. Their pitches are spaced unevenly, as they are in a struck glass, and harder hits bring out the higher ones. A short echo is baked in. The note comes from the size of the letter, rounded to a five-note scale, with neighbours tuned a hair apart so equal letters don't blur into one tone. In a long phrase each letter is quieter, as smaller pieces are. Water uses a rising drip instead. A break adds a burst of noise and a scatter of high notes.

The browser asks for each sound once, keeps it, and plays it louder or softer after that.

## Clips

The browser's own encoder compresses the frames. Everything else is Blood: `dance.blood` says where the light goes and when the letters fall, `mix.blood` places each strike in the stereo track, and `mp4.blood` writes the opening of the file, which says where every frame and sound sits. The compressed frames follow it unchanged. The clip ends where it began, so it loops. If the light is moving by itself, the clip lasts exactly one loop of its path, from 7 to 16 seconds.

Pictures and clips are made at the largest size the device has memory for. If one still fails, the page says so and starts a fresh engine.

On an M1 Max a 6.6 second clip at 1080p and 60 frames a second took about 35 seconds to make with other work running.

## Sixty frames a second

In browsers with WebGPU, the lead worker runs Blood in WebAssembly for font parsing, layout, physics, shattering, sound and MP4 muxing, then hands the flat plate and bevel tiles to WebGPU shaders (`web/src/engine/gpu.ts` and `web/src/engine/shaders.ts`). Each substep runs visibility, ray tracing, indirect hardware line rasterization with additive floating-point blending, and film merge with direct float32 exponential decay, followed by five-level smoothing and developing directly to an `OffscreenCanvas` (or to a readback buffer for 4K PNG pictures and MP4 clips). The ray count per frame adapts to GPU frame time. If WebGPU is unavailable or the GPU device is lost, the page falls back automatically to the Blood WebAssembly CPU engine on a fresh canvas.

On the CPU engine, dimming a 24 MB film every frame is slow, so Dapple leaves the film alone and makes each new frame's ink stronger, rescaling only when the numbers grow large. Coarse smoothing levels run directly on the lead thread to avoid extra worker barriers. The faster the glass moves, the faster old light fades.

A single exposure of a fast letter leaves a row of ghosts behind it. Dapple splits the frame into as many as four exposures and moves everything a little between them, which turns the ghosts into smooth blur.

In the multi-threaded CPU fallback, all browser threads draw on one film without locks. Two threads sometimes touch a pixel at the same moment and one sample is lost. Giving each thread its own film avoided that, but made every frame add eight films together. In our test the shared film traced 13% more rays in the same time, with an eighth of the memory.

Before WebGPU, on an M1 Max with other work running, Chrome traced about 2 million rays a second on eight CPU threads and drew about 67 frames a second with the light moving, at 1440 by 900. Phone-sized windows draw at a slightly lower resolution to keep that pace.

## A note on Safari

Browsers let threads share one compiled WebAssembly module. In a WebKit test build that crashed the page in 4 of 48 runs, inside WebKit's own compiler, when two threads' code was optimised at the same time. In Safari each thread therefore compiles its own copy. The same test then passed 144 times out of 144.

## Notes on Blood 0.0.26

- The guide lists `-pthread` as an allowed WebAssembly linker flag, but Blood passes it to `wasm-ld`, which rejects it. [`tools/wasm-ld-shared`](../tools/wasm-ld-shared) wraps the linker to make memory shared instead.
- Blood does not mark its WebAssembly objects as safe for shared memory, so the wrapper turns that check off. This is sound here because worker threads never allocate, and JavaScript's `Atomics` separate the phases.
- The Linux compiler needs AVX2, but it can build for older processors: `docker build --build-arg CPU=x86-64-v2 .`
