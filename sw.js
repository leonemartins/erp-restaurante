/* GestorPro PWA service worker — cache somente do shell estático do aplicativo. */
const CACHE_NAME = "gestorpro-shell-v19";
const APP_SHELL = ["./index.html", "./manifest.webmanifest", "./icons/gestorpro.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("gestorpro-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // O service worker não intercepta serviços externos, inclusive o Supabase/CDNs.
  if (url.origin !== self.location.origin) return;
  // Restringe o cache ao caminho do app, sem afetar outros projetos no mesmo domínio.
  const appPath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(appPath)) return;
  // Não armazenar rotas de API nem URLs com parâmetros.
  if (url.search || /\/(auth|rest|functions|realtime|storage|graphql)\/v1\//i.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  const isAppStaticAsset = /\.(?:html|webmanifest|svg|png|ico|css|js)$/i.test(url.pathname);
  if (!isAppStaticAsset) return;

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
