const SHELL_CACHE_NAME = "joga-junto-shell-v43";
const RUNTIME_CACHE_NAME = "joga-junto-runtime-v1";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./game.html",
  "./manifest.webmanifest",
  "./src/styles.css",
  "./src/app.js",
  "./src/qrcode.js",
  "./src/p2p.js",
  "./src/hangman-words.json",
  "./src/updater.js",
  "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js",
  "./src/games/__init__.py",
  "./src/games/base.py",
  "./src/games/tic_tac_toe.py",
  "./src/games/dots_and_boxes.py",
  "./src/games/hangman.py",
  "./src/games/board_race.py",
  "./src/games/chess.py",
  "./src/games/checkers.py",
  "./src/games/connect_four.py",
  "./assets/icon.svg",
];

self.addEventListener("install", (event) => {
  console.log("[SW:Install] Instalando Service Worker...");
  event.waitUntil(
    caches.open(SHELL_CACHE_NAME).then(async (cache) => {
      const results = await Promise.allSettled(
        APP_ASSETS.map(async (assetUrl) => {
          try {
            await cache.add(assetUrl);
            return assetUrl;
          } catch (err) {
            console.warn("[SW:Install] Aviso ao cachear ativo individual:", assetUrl, err);
            throw err;
          }
        })
      );
      const successful = results.filter((r) => r.status === "fulfilled").length;
      console.log(`[SW:Install] Shell cache concluído: ${successful}/${APP_ASSETS.length} arquivos salvos.`);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  console.log("[SW:Activate] Ativando novo Service Worker...");
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const legacyCacheName = "joga-junto-v1";
    if (keys.includes(legacyCacheName)) {
      try {
        const legacy = await caches.open(legacyCacheName);
        const runtime = await caches.open(RUNTIME_CACHE_NAME);
        for (const request of await legacy.keys()) {
          if (new URL(request.url).origin !== self.location.origin) {
            const response = await legacy.match(request);
            if (response) await runtime.put(request, response);
          }
        }
      } catch (legacyErr) {
        console.warn("[SW:Activate] Falha ao migrar cache legado:", legacyErr);
      }
    }
    await Promise.all(
      keys
        .filter((key) => key.startsWith("joga-junto-") && key !== SHELL_CACHE_NAME && key !== RUNTIME_CACHE_NAME)
        .map((key) => {
          console.log("[SW:Activate] Removendo cache obsoleto:", key);
          return caches.delete(key);
        }),
    );
  })());
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  // Recursos de origens externas (Pyodide CDN, Google Fonts, etc.)
  if (new URL(request.url).origin !== self.location.origin) {
    event.respondWith(
      caches.open(RUNTIME_CACHE_NAME).then(async (cache) => {
        try {
          const cached = await cache.match(request);
          if (cached) return cached;
          const response = await fetch(request);
          if (response.ok || response.type === "opaque") {
            try {
              await cache.put(request, response.clone());
            } catch (error) {
              console.warn("[SW:Fetch] Não foi possível guardar recurso offline:", request.url, error);
            }
          }
          return response;
        } catch (fetchError) {
          const fallback = await cache.match(request);
          if (fallback) return fallback;
          throw fetchError;
        }
      }),
    );
    return;
  }

  // Recursos da aplicação local
  const url = new URL(request.url);
  const cacheOptions = url.pathname.endsWith("/game.html") ? { ignoreSearch: true } : undefined;
  event.respondWith(
    caches.match(request, cacheOptions).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
