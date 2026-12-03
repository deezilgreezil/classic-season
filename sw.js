// Makes this game installable as an app. It caches nothing and doesn't intercept requests,
// so the game always loads the latest version.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
