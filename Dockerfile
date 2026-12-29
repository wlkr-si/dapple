FROM debian:trixie-slim AS blood
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates clang-19 curl git libc6-dev lld-19 && rm -rf /var/lib/apt/lists/*
ENV BLOOD_VERSION=0.0.26 BLOOD_SHA256=48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6
RUN curl -fsSL "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/blood-$BLOOD_VERSION-linux-x86_64.tar.gz" -o /tmp/blood.tar.gz \
    && echo "$BLOOD_SHA256  /tmp/blood.tar.gz" | sha256sum -c - \
    && mkdir -p /opt/blood && tar -xzf /tmp/blood.tar.gz -C /opt/blood && rm /tmp/blood.tar.gz
ARG CPU=
ENV PATH="/opt/blood:$PATH" BLOOD_CC=clang-19 WASM_LD=wasm-ld-19
WORKDIR /app
COPY workspace.blood package.lock* ./
COPY core core
COPY print print
COPY cli cli
COPY server server
COPY wasm wasm
COPY tools tools
COPY assets/fonts assets/fonts
RUN blood pkg fetch \
    && blood check \
    && tools/build-wasm \
    && if [ -n "$CPU" ]; then export BLOOD_CPU="$CPU"; fi \
    && mkdir -p /out \
    && blood build dapple.server.main --opt 3 -o /out/dapple-server \
    && blood build dapple.cli.main --opt 3 -o /out/dapple

FROM node:26-trixie-slim AS web
WORKDIR /app/web
RUN npm install -g pnpm@11.15.0
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile
COPY web/ ./
COPY --from=blood /app/web/src/engine/built/ src/engine/built/
RUN pnpm run build

FROM debian:trixie-slim AS runtime
RUN useradd -u 10001 -r dapple
WORKDIR /app
COPY assets/fonts assets/fonts
COPY --from=blood /out/dapple-server /out/dapple /usr/local/bin/
COPY --from=web /app/web/dist web/dist
USER dapple
ENV PORT=8790 DAPPLE_BIND=all DAPPLE_ORIGIN=https://dapple.wlkr.si
EXPOSE 8790
CMD ["dapple-server"]
