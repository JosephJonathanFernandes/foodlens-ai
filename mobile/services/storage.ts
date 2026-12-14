/**
 * Simple in-memory storage with localStorage-like API.
 * For production, replace with @react-native-async-storage/async-storage.
 */
const store: Record<string, string> = {};

export const storage = {
  getItem: (key: string): string | null => {
    return store[key] || null;
  },
  setItem: (key: string, value: string): void => {
    store[key] = value;
  },
  removeItem: (key: string): void => {
    delete store[key];
  },
};
