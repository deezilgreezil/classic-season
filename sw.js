// Makes this game installable as an app. It stores nothing itself. When the game's page opens,
// it asks the site whether there is a newer version first, so nobody is left on an old saved copy.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  event.respondWith(
    fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((page) => (page.redirected ? Response.redirect(page.url) : page))
      .catch(() => fetch(request))
  );
});
