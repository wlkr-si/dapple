# How Dapple works

## One core, three builds

| Folder | What it is |
| --- | --- |
| `core/` | Fonts, shapes, layout, glass, tracing and developing. No files, clock, network or threads. |
| `print/` | Runs the core on every processor thread and returns a picture. |
| `cli/` | The `dapple` command. |
| `server/` | Pages, pictures, cache, limits and the MCP server. |
| `wasm/` | Five functions the browser calls. |
| `web/` | The interface, and the workers that share out the tracing. |

Blood checks the split. If the tracer wanted to open a file, its signature would have to say so, and then everything that calls it would stop compiling.

## From a word to a plate

1. `font.blood` reads the TrueType file: character map, outlines, composite glyphs and pair kerning.
2. `layout.blood` tries every line count and keeps the one that makes the letters largest.
3. `plate.blood` flattens the scene into one block of numbers. Curves go in groups of four, so one SIMD instruction works on four at once.

The plate holds no pointers. Browser threads read the same one from shared memory.

## Tracing

A ray leaves the lamp as white light. Lamps only aim at the glass, because light that misses it has a simple formula and needs no rays.

Each ray is tested against letter bounds, then against the curves inside. A ray meets a quadratic Bézier where a quadratic equation is zero, so the hit and its angle are exact. A winding count tells glass from air, which lets overlapping shapes melt into one piece.

At the first surface, white light splits into three rays drawn from 96 wavelengths. After that, Fresnel's equations divide the light at every edge. A path carrying less than 15% of the original is kept or dropped by chance, and kept ones are strengthened to match. We compared 24 combinations of split and cutoff at equal time. This one came within 2% of the lowest error for a bulb and 8% for a beam.

## Film

Rays draw anti-aliased lines onto film: four 32-bit floats for each pixel, three for colour and one for light that has not touched glass. Keeping direct light apart is what allows two developers.

- **Night** hides most direct light and glows out of black.
- **Day** divides the light that arrived by the light that would have arrived with no glass there. Untouched wall comes out exactly white, blocked light becomes shadow, and extra light becomes colour.

## Sixty frames a second

When the lamp moves, old light has to fade. Dimming a 24 MB film every frame is slow, so Dapple leaves the film alone and makes each new frame's ink stronger. The film is rescaled only when the numbers grow large.

All browser threads draw on one film without locks. Two threads sometimes touch a pixel at the same moment and one sample is lost. Giving each thread its own film avoided that, but made every frame add eight films together. In our test the shared film traced 13% more rays in the same time, with an eighth of the memory.

On an M1 Max with other work running, Chrome traced about 5 million rays a second on eight threads and drew 55 to 60 frames a second while dragging, at 1549 by 968.

## Notes on Blood 0.0.19

- The guide lists `-pthread` as an allowed WebAssembly linker flag, but Blood passes it to `wasm-ld`, which rejects it. [`tools/wasm-ld-shared`](../tools/wasm-ld-shared) wraps the linker to make memory shared instead.
- Blood does not mark its WebAssembly objects as safe for shared memory, so the wrapper turns that check off. This is sound here because worker threads never allocate, and JavaScript's `Atomics` separate the phases.
- The Linux compiler needs AVX2, but it can build for older processors: `docker build --build-arg CPU=x86-64-v2 .`
