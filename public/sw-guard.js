/*
 * Runs inside the service worker, before anything is saved for use without signal.
 *
 * While a new version is going out, an address can for a moment answer with the
 * app's page in place of a file it doesn't have yet. Saved like that, the page
 * would stand in for the file on this phone for good. So such an answer counts as
 * "not there", and one that was saved before is fetched again.
 * What goes to and from /api is never looked at here.
 */
(() => {
  const addressOf = (what) => new URL(typeof what === 'string' || what instanceof URL ? what : what.url, self.location.href);
  const isFile = ({ origin, pathname }) =>
    origin === self.location.origin && !pathname.startsWith('/api/') && /\.[a-z0-9]+$/i.test(pathname) && !pathname.endsWith('.html');
  const isWrong = (what, answer) => /^text\/html/i.test(answer.headers.get('content-type') || '') && isFile(addressOf(what));

  const ask = self.fetch.bind(self);
  self.fetch = async (what, how) => {
    const answer = await ask(what, how);
    return isWrong(what, answer) ? new Response(null, { status: 404, statusText: 'Not this file' }) : answer;
  };

  const find = self.caches.match.bind(self.caches);
  self.caches.match = async (what, how) => {
    const kept = await find(what, how);
    if (!kept || !isWrong(what, kept)) return kept;
    const names = how && how.cacheName ? [how.cacheName] : await self.caches.keys();
    const shelves = await Promise.all(names.map((name) => self.caches.open(name)));
    await Promise.all(shelves.map((shelf) => shelf.delete(what)));
    try {
      const fresh = await self.fetch(addressOf(what).href, { cache: 'reload', credentials: 'same-origin' });
      if (!fresh.ok) return undefined;
      if (how && how.cacheName) await shelves[0].put(what, fresh.clone());
      return fresh;
    } catch {
      return undefined; // No signal: it is asked for again next time.
    }
  };
})();
