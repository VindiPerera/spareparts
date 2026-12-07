import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'token';
const URL_KEY = 'server_url';

/** Shown when no address has been saved yet. Set EXPO_PUBLIC_API_URL for your own server. */
export const DEFAULT_SERVER = process.env.EXPO_PUBLIC_API_URL ?? 'https://evdiscover.jaan.lk';

let serverUrl = DEFAULT_SERVER;
let token: string | null = null;
let onUnauthorized: () => void = () => {};

export class ApiError extends Error {
  constructor(message: string, public status: number, public errors: Record<string, string[]> = {}) {
    super(message);
  }
}

export async function loadSession(): Promise<{ token: string | null; serverUrl: string }> {
  token = await SecureStore.getItemAsync(TOKEN_KEY);
  serverUrl = (await SecureStore.getItemAsync(URL_KEY)) ?? DEFAULT_SERVER;
  return { token, serverUrl };
}

export async function saveSession(newToken: string | null, newServerUrl?: string): Promise<void> {
  token = newToken;
  if (newServerUrl) {
    serverUrl = newServerUrl.replace(/\/+$/, '');
    await SecureStore.setItemAsync(URL_KEY, serverUrl);
  }
  if (newToken) {
    await SecureStore.setItemAsync(TOKEN_KEY, newToken);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

/** An opId makes a queued change safe to send twice: the server carries it out only once. */
export async function api<T>(method: string, path: string, body?: unknown, opId?: string): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  // Without a limit, an unreachable address leaves the app waiting forever.
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    response = await fetch(`${serverUrl}/api/v1${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opId ? { 'X-Op-Id': opId } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(`Could not reach ${serverUrl} within 15 seconds. Check the address, the Wi-Fi, and that the server is running.`, 0);
  } finally {
    clearTimeout(timer);
  }

  const json = await response.json().catch(() => ({}));

  if (response.status === 401 && token) {
    onUnauthorized();
  }

  if (!response.ok) {
    const errors: Record<string, string[]> = json.errors ?? {};
    const first = Object.values(errors)[0]?.[0];
    throw new ApiError(first ?? json.message ?? `Server error (${response.status}).`, response.status, errors);
  }

  return json as T;
}
