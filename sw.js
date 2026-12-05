/* sw.js: lets the hosted copy work without a connection (for example on a phone).
 * It always asks the network first, so a new version shows up as soon as it is published;
 * the saved copy is only used when there is no connection.
 * tests/test.js checks that every file the page loads is listed here.
 */
const CACHE = 'chess-coach';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/engine.js', 'js/openings.js', 'js/insight.js', 'js/lessons.js', 'js/branches.js', 'js/replies.js',
  'js/coach.js', 'js/pieces.js', 'js/words.js', 'js/mini.js', 'js/course.js', 'js/ui.js', 'js/storage.js',
  'js/brain.js', 'js/board.js', 'js/play.js', 'js/openings-ui.js', 'js/visual.js', 'js/puzzles.js',
  'js/train.js', 'js/pages.js', 'js/course-ui.js', 'js/app.js', 'js/install.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request)
    .then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request, { ignoreSearch: true })
      .then((saved) => saved || (request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
