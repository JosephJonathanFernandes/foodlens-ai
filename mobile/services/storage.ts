/**
 * Offline storage: AsyncStorage-backed with a synchronous in-memory mirror.
 *
 * Callers keep using the simple synchronous getItem/setItem API, while values
 * are persisted to AsyncStorage in the background. Call hydrateStorage() once
 * at app start (in the root layout) to load persisted values into memory.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const memory: Record<string, string> = {};
let hydrated = false;

/** Load all persisted keys into the in-memory mirror. Call once at startup. */
export async function hydrateStorage(): Promise<void> {
  if (hydrated) return;
  try {
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length) {
      const pairs = await AsyncStorage.multiGet(keys);
      for (const [key, value] of pairs) {
        if (value != null) memory[key] = value;
      }
    }
  } catch {
    // Offline storage unavailable - keep using memory only
  }
  hydrated = true;
}

export const storage = {
  getItem: (key: string): string | null => memory[key] ?? null,

  setItem: (key: string, value: string): void => {
    memory[key] = value;
    AsyncStorage.setItem(key, value).catch(() => {});
  },

  removeItem: (key: string): void => {
    delete memory[key];
    AsyncStorage.removeItem(key).catch(() => {});
  },
};

/** JSON helpers for caching structured data. */
export const cache = {
  get: <T>(key: string): T | null => {
    const raw = storage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  set: (key: string, value: unknown): void => {
    storage.setItem(key, JSON.stringify(value));
  },
};
