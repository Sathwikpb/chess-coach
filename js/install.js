/* install.js: only for a hosted copy. Lets a phone keep it on the home screen and use it offline.
 * A double-clicked file needs none of this and skips it.
 */
(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = 'manifest.webmanifest';
  document.head.append(manifest);
  if (location.protocol === 'https:' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch((error) => console.error(error));
  }
})();
