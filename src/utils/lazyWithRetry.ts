import { lazy, type ComponentType } from 'react';

const RELOAD_GUARD_KEY = 'tks_stale_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 20_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /ChunkLoadError/i.test(msg) ||
    /Unable to preload CSS/i.test(msg)
  );
}

async function clearStaleRuntimeCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            await reg.update();
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          } catch {
            // Ignore SW update failure
          }
        })
      );
    }
  } catch {
    // Ignore SW access errors
  }

  try {
    if ('caches' in window) {
      const names = await window.caches.keys();
      await Promise.all(
        names
          .filter((name) => /workbox|precache|vite-pwa/i.test(name))
          .map((name) => window.caches.delete(name))
      );
    }
  } catch {
    // Ignore CacheStorage errors
  }
}

export async function hardReloadFreshBuild(force = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!force) {
    try {
      const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
      if (last > 0 && Date.now() - last < RELOAD_COOLDOWN_MS) {
        return false;
      }
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // Proceed even if sessionStorage is restricted
    }
  }
  await clearStaleRuntimeCaches();
  window.location.reload();
  return true;
}

export function installVitePreloadErrorHandler(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void hardReloadFreshBuild(false);
  });
}

export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (firstErr) {
      if (isDynamicImportError(firstErr)) {
        const reloaded = await hardReloadFreshBuild(false);
        if (reloaded) {
          // Keep Suspense pending while the browser reloads to the new build
          return await new Promise<{ default: T }>(() => {});
        }
      }
      throw firstErr;
    }
  });
}
