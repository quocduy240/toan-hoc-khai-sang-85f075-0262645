import { auth } from '../firebase';

let interceptorInstalled = false;

/**
 * Retrieves the currently signed-in user's fresh Firebase ID Token (or null when signed out).
 */
export async function getCurrentFirebaseIdToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

function isSameOriginApiUrl(input: RequestInfo | URL): boolean {
  if (typeof input === 'string') {
    return input.startsWith('/api/');
  }
  if (input instanceof URL) {
    return (
      typeof window !== 'undefined' &&
      input.origin === window.location.origin &&
      input.pathname.startsWith('/api/')
    );
  }
  if (typeof Request !== 'undefined' && input instanceof Request) {
    try {
      const parsed = new URL(input.url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
      return (
        typeof window !== 'undefined' &&
        parsed.origin === window.location.origin &&
        parsed.pathname.startsWith('/api/')
      );
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Transparently attaches `Authorization: Bearer <Firebase ID Token>` to same-origin `/api/*`
 * requests when a user is signed in with Firebase Auth. Never touches third-party URLs.
 */
export function installAuthFetchInterceptor(): void {
  if (interceptorInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }
  interceptorInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  const wrappedFetch: typeof window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    if (!isSameOriginApiUrl(input)) {
      return nativeFetch(input, init);
    }
    const headers = new Headers(
      init?.headers || (input instanceof Request ? input.headers : undefined)
    );
    if (!headers.has('Authorization')) {
      const token = await getCurrentFirebaseIdToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return nativeFetch(input, { ...init, headers });
  };

  try {
    const ownDesc = Object.getOwnPropertyDescriptor(window, 'fetch');

    if (ownDesc && (ownDesc.writable || typeof ownDesc.set === 'function')) {
      window.fetch = wrappedFetch;
    } else if (!ownDesc || ownDesc.configurable) {
      Object.defineProperty(window, 'fetch', {
        value: wrappedFetch,
        writable: true,
        configurable: true,
      });
    }
  } catch {
    // Some locked iframe environments define a non-configurable getter for window.fetch;
    // fail open without breaking app bootstrap (explicit authFetch calls still attach tokens).
  }
}

/**
 * Explicit helper for same-origin authenticated API calls.
 */
export async function authFetch(input: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Authorization')) {
    const token = await getCurrentFirebaseIdToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return fetch(input, { ...init, headers });
}
