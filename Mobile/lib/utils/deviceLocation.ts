/**
 * Mobile counterpart of the web's deviceDetector location helpers.
 * Produces the same "City, Country" string and the same headers
 * (x-device-location, x-client-timezone, x-location-permission).
 */
import * as Location from 'expo-location';

let cachedLocation: string | null = null;
let permissionGranted = false;

export function getTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** "Africa/Lagos" → "Lagos, Africa" (same fallback format as the web). */
export function getTimezoneLocation(): string {
  const tz = getTimeZone();
  const parts = tz.split('/');
  if (parts.length === 2) return `${parts[1].replace(/_/g, ' ')}, ${parts[0]}`;
  return tz.replace(/_/g, ' ');
}

/**
 * Asks for foreground location (once; the OS remembers the answer) and
 * reverse-geocodes it. Never throws — falls back to the timezone location.
 */
export async function requestDeviceLocationPermission(): Promise<string> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    permissionGranted = status === 'granted';
    if (!permissionGranted) {
      cachedLocation = getTimezoneLocation();
      return cachedLocation;
    }

    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));

    const [place] = await Location.reverseGeocodeAsync({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    const city = place?.city || place?.subregion || place?.region;
    const country = place?.country;
    cachedLocation = city && country ? `${city}, ${country}` : getTimezoneLocation();
  } catch {
    cachedLocation = cachedLocation ?? getTimezoneLocation();
  }
  return cachedLocation;
}

export function getLocationHeaders(): Record<string, string> {
  return {
    'x-device-location': cachedLocation ?? getTimezoneLocation(),
    'x-client-timezone': getTimeZone(),
    'x-location-permission': permissionGranted ? 'granted' : 'denied',
  };
}
