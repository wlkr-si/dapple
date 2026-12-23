# Dapple

Glass letters lit by a real ray tracer, written in Blood. Read [docs/how-it-works.md](docs/how-it-works.md) first.

- Run `tools/check` before a commit. It checks, lints and builds everything.
- `core/` stays pure: no files, clock, network or threads. Anything a person can do in the interface must also work through the CLI, the address and MCP.
- The word, glass, tint, light, x, y, motion, drop and smash have the same names and ranges everywhere. Change them in `core/scene.blood`, `core/motion.blood`, `server/ask.blood`, `cli/main.blood` and `web/src/link.ts` together.
- Browser worker threads must never allocate. Only the lead worker calls `dapple_set` and `blood_alloc`.
- Judge changes to motion with `build/dapple dance Word | build/dapple reel --sound out.wav`, and check that heaps settle and that everything can break: a long phrase, tall thin letters, letters with holes and all the emoji shapes.
- Judge changes to the light by eye, by day and by night, with all three lamps: `build/dapple render` is quick.
- A light that moves by itself never stops, so it must not strobe. After changing a path or the exposure, check that less than a quarter of the screen flashes more than three times a second, by day and by night, with the light passing through glass.
- Judge the smoothing in motion, in the browser, by day and by night. Threads mean it is too weak and blotches mean the coarse steps are too weak. It works on the light of one ray, so keep `ink` right whenever exposures of different strength share a film.
- Interface components in `web/src/components/wlkr` come from [wlkr/ui](https://ui.wlkr.si). Update them with its CLI and do not edit them here.
- No comments in code. No automated test suites.
- Say only what is measured. Blood is pre-alpha, and its TLS and cryptography stay unused.
- [docs/deployment.md](docs/deployment.md) covers releases.
