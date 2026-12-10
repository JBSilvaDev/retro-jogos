const SHELL_CACHE_NAME = "joga-junto-shell-v30";
const RUNTIME_CACHE_NAME = "joga-junto-runtime-v1";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./game.html",
  "./manifest.webmanifest",
  "./src/styles.css",
  "./src/app.js",
  "./src/hangman-words.json",
  "./src/updater.js",
  "./src/games/__init__.py",
  "./src/games/base.py",
  "./src/games/tic_tac_toe.py",
  "./src/games/dots_and_boxes.py",
  "./src/games/hangman.py",
  "./src/games/board_race.py",
  "./src/games/chess.py",
  "./assets/icon.svg",
  "./assets/icon-512.png",
  "./assets/icon-192.png",
  "./assets/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const legacyCacheName = "joga-junto-v1";
    if (keys.includes(legacyCacheName)) {
      const legacy = await caches.open(legacyCacheName);
      const runtime = await caches.open(RUNTIME_CACHE_NAME);
      for (const request of await legacy.keys()) {
        if (new URL(request.url).origin !== self.location.origin) {
          const response = await legacy.match(request);
          if (response) await runtime.put(request, response);
        }
      }
    }
    await Promise.all(
      keys
        .filter((key) => key.startsWith("joga-junto-") && key !== SHELL_CACHE_NAME && key !== RUNTIME_CACHE_NAME)
        .map((key) => caches.delete(key)),
    );
  })());
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  if (new URL(request.url).origin !== self.location.origin) {
    event.respondWith(
      caches.open(RUNTIME_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") {
          try {
            await cache.put(request, response.clone());
          } catch (error) {
            console.warn("Não foi possível guardar um recurso offline:", request.url, error);
          }
        }
        return response;
      }),
    );
    return;
  }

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
