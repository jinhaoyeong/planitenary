const RELOADED_KEY = 'reloaded-for-missing-file';

/**
 * Every version of the app has its own files, and a newer one takes the older
 * ones off the site. A page opened before that can ask for a part that is gone,
 * so it starts again as the new version. Only once a minute: when the file is
 * missing for another reason, reloading would not bring it back.
 */
export const reloadWhenFilesAreGone = () => {
  window.addEventListener('vite:preloadError', () => {
    if (!navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY)) < 60_000) return;
      sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  });
};
