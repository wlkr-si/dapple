# How Dapple works

## One core, three builds

| Folder | What it is |
| --- | --- |
| `core/` | Fonts, shapes, layout, glass, tracing, developing, physics, sound and the MP4 writer. No files, clock, network or threads. |
| `print/` | Runs the core on every processor thread and returns a picture. |
| `cli/` | The `dapple` command. |
| `server/` | Pages, pictures, cache, limits and the MCP server. |
| `wasm/` | The functions the browser calls. |
| `web/` | The interface, and the workers that share out the tracing. |

Blood checks the split. If the tracer wanted to open a file, its signature would have to say so, and then everything that calls it would stop compiling.

## From a word to a plate

1. `font.blood` reads the TrueType file: character map, outlines, composite glyphs and pair kerning.
2. `layout.blood` tries every line count and keeps the one that makes the letters largest.
3. `cut.blood` cuts each letter loose: its weight, balance point, 64 points around its rim, and a small grid saying how far any spot is from its edge.
4. `plate.blood` flattens the scene into one block of numbers. Curves go in groups of four, so one SIMD instruction works on four at once.

The plate holds no pointers. Browser threads read the same one from shared memory. When a letter moves, `piece.blood` turns its curves in place and writes them back, so nothing else has to know that glass can move.

## Tracing

A ray leaves the lamp as white light. Lamps only aim at the glass, because light that misses it has a simple formula and needs no rays.

Each ray is tested against letter bounds, then against the curves inside. A ray meets a quadratic Bézier where a quadratic equation is zero, so the hit and its angle are exact. A winding count tells glass from air, which lets overlapping shapes melt into one piece.

At the first surface, white light splits into three rays drawn from 96 wavelengths. After that, Fresnel's equations divide the light at every edge. A path carrying less than 15% of the original is kept or dropped by chance, and kept ones are strengthened to match. We compared 24 combinations of split and cutoff at equal time. This one came within 2% of the lowest error for a bulb and 8% for a beam.

## Film

Rays draw anti-aliased lines onto film: four 32-bit floats for each pixel, three for colour and one for light that has not touched glass. Keeping direct light apart is what allows two developers.

- **Night** hides most direct light and glows out of black.
- **Day** divides the light that arrived by the light that would have arrived with no glass there. Untouched wall comes out exactly white, blocked light becomes shadow, and extra light becomes colour.

## Falling

`tumble.blood` runs 480 small steps for each second of motion. In each step it:

1. Pulls letters down, or back home if they are hung up.
2. Looks for touching letters. Each rim point of one is checked against the distance grid of the other, which gives how deep it is and which way is out. That works for hollow shapes such as "a" and "C".
3. Pushes them apart, with friction, and with some bounce when they met fast.

Letters that wander too long on the way home stop colliding, so nobody gets stuck behind a neighbour.

On an M1 Max, the slowest frame of a 35-letter fall spent 0.6 milliseconds on physics.

## Ringing

`chime.blood` adds together five fading tones for each strike. Their pitches are spaced unevenly, as they are in a struck glass, and harder hits bring out the higher ones. A short echo is baked in. The note comes from the size of the letter, rounded to a five-note scale, with neighbours tuned a hair apart so equal letters don't blur into one tone. In a long phrase each letter is quieter, as smaller pieces are. Water uses a rising drip instead.

The browser asks for each sound once, keeps it, and plays it louder or softer after that.

## Clips

The browser's own encoder compresses the frames. Everything else is Blood: `dance.blood` says where the light goes and when the letters fall, `mix.blood` places each strike in the stereo track, and `mp4.blood` writes the opening of the file, which says where every frame and sound sits. The compressed frames follow it unchanged. The clip ends where it began, so it loops.

Pictures and clips are made at the largest size the device has memory for. If one still fails, the page says so and starts a fresh engine.

On an M1 Max a 6.6 second clip at 1080p and 60 frames a second took about 25 seconds to make.

## Sixty frames a second

When the lamp moves, old light has to fade. Dimming a 24 MB film every frame is slow, so Dapple leaves the film alone and makes each new frame's ink stronger. The film is rescaled only when the numbers grow large. The faster the glass moves, the faster old light fades.

A single exposure of a fast letter leaves a row of ghosts behind it. Dapple splits the frame into as many as four exposures and moves everything a little between them, which turns the ghosts into smooth blur.

All browser threads draw on one film without locks. Two threads sometimes touch a pixel at the same moment and one sample is lost. Giving each thread its own film avoided that, but made every frame add eight films together. In our test the shared film traced 13% more rays in the same time, with an eighth of the memory.

On an M1 Max with other work running, Chrome traced about 5 million rays a second on eight threads and drew 55 to 60 frames a second while dragging, at 1549 by 968.

## Notes on Blood 0.0.19

- The guide lists `-pthread` as an allowed WebAssembly linker flag, but Blood passes it to `wasm-ld`, which rejects it. [`tools/wasm-ld-shared`](../tools/wasm-ld-shared) wraps the linker to make memory shared instead.
- Blood does not mark its WebAssembly objects as safe for shared memory, so the wrapper turns that check off. This is sound here because worker threads never allocate, and JavaScript's `Atomics` separate the phases.
- The Linux compiler needs AVX2, but it can build for older processors: `docker build --build-arg CPU=x86-64-v2 .`
