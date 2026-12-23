# Running the site

Dapple is one container. It keeps nothing on disk: a scene lives in its link, and the picture cache is memory only.

```sh
docker build -t dapple .
docker run --read-only --cap-drop ALL -p 8790:8790 -e DAPPLE_ORIGIN=https://example.com dapple
```

Put a web server that handles HTTPS in front of it. Browsers only allow the shared memory Dapple's threads use on HTTPS pages and on `localhost`. The container sends the other headers that shared memory needs, so pass them through.

Blood's compiler needs a processor with AVX2. The result can run on older ones: build with `--build-arg CPU=x86-64-v2` and copy the image over. [`deploy/compose.yaml`](../deploy/compose.yaml) is the Compose file behind [dapple.wlkr.si](https://dapple.wlkr.si).

## Settings

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `8790` | |
| `DAPPLE_BIND` | this machine only | `all` listens on every address |
| `DAPPLE_ORIGIN` | `http://localhost:8790` | Used in share cards and MCP links |
| `DAPPLE_SHOTS` | `360000` | Light shots in each picture |
| `DAPPLE_PER_SECOND` | `3` | New pictures a second, with a burst of 24. Cached ones are free. |
| `DAPPLE_PER_CALLER` | `2` | The same for one address, with a burst of 14. Read from `CF-Connecting-IP`, then `X-Forwarded-For`, so only trust it behind your own proxy. |
| `DAPPLE_CACHE_BYTES` | `268435456` | |
| `BLOOD_THREADS` | every thread | |
