import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Public web app URL — used for pages that only exist on the web (plans, terms, privacy). */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || 'https://qefashub.com').replace(/\/$/, '');

const PRODUCTION_API_URL = 'https://api.qefashub.com/api';
const DEFAULT_LOCAL_PORT = '5000';

const LOCAL_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

function parseUrl(url: string): { protocol: string; host: string; port: string; path: string } | null {
  const m = url.match(/^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/i);
  if (!m) return null;
  return { protocol: m[1].toLowerCase(), host: m[2], port: m[3] || '', path: (m[4] || '/api').replace(/\/$/, '') };
}

/** Host of the machine running Metro (e.g. "10.192.178.248"), when it is on the local network. */
function getDevMachineHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    // Older manifests / Expo Go fallbacks
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;
  if (!hostUri) return null;
  let host = String(hostUri).split(':')[0];
  if (!LOCAL_HOST_RE.test(host)) return null; // tunnel mode etc. — can't reach the backend this way
  // Android emulator: the host machine is 10.0.2.2, not localhost
  if (Platform.OS === 'android' && (host === 'localhost' || host.startsWith('127.'))) host = '10.0.2.2';
  return host;
}

/**
 * Backend API base URL.
 *
 * - EXPO_PUBLIC_API_URL pointing at a public host (e.g. https://api.qefashub.com/api) is always used as-is.
 * - In development, a local/LAN EXPO_PUBLIC_API_URL (or none) is rewritten to the IP of the machine
 *   running Metro, so the app keeps working when your Wi-Fi IP changes. Port and path come from the
 *   env value (default :5000/api).
 */
function resolveApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/$/, '');
  const parsed = envUrl ? parseUrl(envUrl) : null;
  const envIsLocal = !envUrl || (!!parsed && parsed.protocol === 'http' && LOCAL_HOST_RE.test(parsed.host));

  if (__DEV__ && envIsLocal) {
    const devHost = getDevMachineHost();
    if (devHost) {
      return `http://${devHost}:${parsed?.port || DEFAULT_LOCAL_PORT}${parsed?.path || '/api'}`;
    }
  }

  return envUrl || PRODUCTION_API_URL;
}

export const API_URL = resolveApiUrl();

if (__DEV__) {
  console.log(`[config] API_URL = ${API_URL}`);
}
