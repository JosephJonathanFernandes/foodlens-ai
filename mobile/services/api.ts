import { Alert } from 'react-native';
import { COLORS, API_BASE_URL } from '@/constants/theme';

const API = API_BASE_URL;

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const url = `${API}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  try {
    const res = await fetch(url, { ...options, headers });
    const body = await res.text();
    let data: any = null;
    if (body) {
      try {
        data = JSON.parse(body);
      } catch {
        data = body;
      }
    }
    if (!res.ok) {
      throw new Error(data?.message || `Request failed (${res.status})`);
    }
    return data;
  } catch (err: any) {
    console.error('API error:', path, err);
    throw err;
  }
}

export const api = {
  health: () => request('/api/health'),

  uploadScan: async (files: { uri: string; name: string; type: string }[], userId?: string) => {
    const form = new FormData();
    for (const file of files) {
      form.append('files', {
        uri: file.uri,
        name: file.name,
        type: file.type,
      } as any);
    }
    if (userId) {
      form.append('user_id', userId);
    }
    return request('/api/scan/upload', {
      method: 'POST',
      body: form,
      headers: {},
    });
  },

  processScan: async (scanId: string, language: string, userId?: string) => {
    return request('/api/scan/process', {
      method: 'POST',
      body: JSON.stringify({ scan_id: scanId, language, user_id: userId }),
    });
  },

  getScan: (scanId: string) => request(`/api/scan/${scanId}`),

  getFullReport: (scanId: string) => request(`/api/scan/report/${scanId}`),

  translateReport: async (scanId: string, targetLanguage: string) => {
    return request(
      `/api/scan/translate/report?scan_id=${encodeURIComponent(scanId)}&target_language=${encodeURIComponent(targetLanguage)}`,
      { method: 'POST' }
    );
  },

  getHistory: () => request('/api/scan/history'),

  deleteScan: (scanId: string) => request(`/api/scan/${scanId}`, { method: 'DELETE' }),

  createUser: (data: { id: string; email?: string; name?: string; language?: string }) => {
    return request('/api/user/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getUser: (userId: string) => request(`/api/user/users/${userId}`),

  updateUser: (userId: string, data: { id: string; email?: string; name?: string; language?: string }) => {
    return request(`/api/user/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteUser: (userId: string) => request(`/api/user/users/${userId}`, { method: 'DELETE' }),

  getDietaryProfile: (userId: string) => request(`/api/user/users/${userId}/dietary`),

  updateDietaryProfile: async (userId: string, data: any) => {
    return request(`/api/user/users/${userId}/dietary`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getUserScans: (userId: string) => request(`/api/user/users/${userId}/scans`),

  addFavorite: (userId: string, data: { product_id?: string; product_name?: string; brand?: string; barcode?: string }) => {
    return request(`/api/user/users/${userId}/favorites`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, ...data }),
    });
  },
  getFavorites: (userId: string) => request(`/api/user/users/${userId}/favorites`),
  deleteFavorite: (userId: string, favId: string) =>
    request(`/api/user/users/${userId}/favorites/${favId}`, { method: 'DELETE' }),

  getProduct: (productId: string) => request(`/api/product/products/${productId}`),

  getProductByBarcode: (barcode: string) => request(`/api/product/products/barcode/${barcode}`),

  lookupBarcode: (barcode: string) => request(`/api/product/lookup/${encodeURIComponent(barcode)}`),

  searchOpenFoodFacts: (q: string, limit = 10) =>
    request(`/api/product/search-off?q=${encodeURIComponent(q)}&limit=${limit}`),

  searchProducts: (q: string, limit = 10) => {
    return request(`/api/product/products/search?q=${encodeURIComponent(q)}&limit=${limit}`);
  },

  suggestSubstitutions: async (productId: string, userId?: string) => {
    const url = userId
      ? `/api/product/products/${productId}/suggest-substitutions?user_id=${encodeURIComponent(userId)}`
      : `/api/product/products/${productId}/suggest-substitutions`;
    return request(url);
  },

  addShoppingItem: async (data: {
    user_id: string;
    product_name: string;
    brand?: string;
    quantity?: number;
    unit?: string;
    purchased?: boolean;
    priority?: string;
    notes?: string;
  }) => {
    return request('/api/shopping', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getShoppingItems: (userId: string, purchasedOnly?: boolean) => {
    const url = purchasedOnly !== undefined
      ? `/api/shopping?user_id=${encodeURIComponent(userId)}&purchased_only=${purchasedOnly}`
      : `/api/shopping?user_id=${encodeURIComponent(userId)}`;
    return request(url);
  },

  updateShoppingItem: (itemId: string, data: any) => {
    return request(`/api/shopping/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteShoppingItem: (itemId: string) => request(`/api/shopping/${itemId}`, { method: 'DELETE' }),

  toggleShoppingItem: (itemId: string) => {
    return request(`/api/shopping/${itemId}/toggle`, { method: 'POST' });
  },

  addShoppingFromScan: async (userId: string, scanId: string) => {
    return request(`/api/shopping/from-scan?user_id=${encodeURIComponent(userId)}&scan_id=${encodeURIComponent(scanId)}`, {
      method: 'POST',
    });
  },

  addExpiryItem: async (data: {
    user_id: string;
    product_name: string;
    brand?: string;
    expiry_date: string;
    notified?: boolean;
    scan_id?: string;
  }) => {
    return request('/api/expiry', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getExpiryItems: (userId: string, includeExpired = true) => {
    return request(`/api/expiry?user_id=${encodeURIComponent(userId)}&include_expired=${includeExpired}`);
  },

  updateExpiryItem: (itemId: string, data: any) => {
    return request(`/api/expiry/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteExpiryItem: (itemId: string) => request(`/api/expiry/${itemId}`, { method: 'DELETE' }),

  getExpiringSoon: (userId: string, days = 3) => {
    return request(`/api/expiry/expiring-soon?user_id=${encodeURIComponent(userId)}&days=${days}`);
  },

  addExpiryFromScan: async (userId: string, scanId: string, expiryDate: string) => {
    return request(`/api/expiry/from-scan?user_id=${encodeURIComponent(userId)}&scan_id=${encodeURIComponent(scanId)}&expiry_date=${encodeURIComponent(expiryDate)}`, {
      method: 'POST',
    });
  },

  getPersonalizedReport: (scanId: string, userId?: string) => {
    const url = userId
      ? `/api/personalization/scans/${scanId}/personalized?user_id=${encodeURIComponent(userId)}`
      : `/api/personalization/scans/${scanId}/personalized`;
    return request(url);
  },

  getUserDietaryProfile: (userId: string) => request(`/api/personalization/users/${userId}/dietary`),

  // Nutrition Diary
  addDiaryEntry: (data: any) => {
    return request('/api/diary/entries', { method: 'POST', body: JSON.stringify(data) });
  },
  getDiaryEntries: (userId: string, entryDate?: string) => {
    const q = entryDate ? `&entry_date=${entryDate}` : '';
    return request(`/api/diary/entries?user_id=${encodeURIComponent(userId)}${q}`);
  },
  deleteDiaryEntry: (entryId: string) => request(`/api/diary/entries/${entryId}`, { method: 'DELETE' }),
  getDiarySummary: (userId: string, entryDate?: string) => {
    const q = entryDate ? `&entry_date=${entryDate}` : '';
    return request(`/api/diary/summary?user_id=${encodeURIComponent(userId)}${q}`);
  },
  getDiaryGoals: (userId: string) => request(`/api/diary/goals?user_id=${encodeURIComponent(userId)}`),
  setDiaryGoals: (data: any) => {
    return request('/api/diary/goals', { method: 'PUT', body: JSON.stringify(data) });
  },

  // Pantry & Recipes
  addPantryItem: (data: any) => {
    return request('/api/pantry/items', { method: 'POST', body: JSON.stringify(data) });
  },
  getPantryItems: (userId: string) => request(`/api/pantry/items?user_id=${encodeURIComponent(userId)}`),
  updatePantryItem: (itemId: string, data: any) => {
    return request(`/api/pantry/items/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  deletePantryItem: (itemId: string) => request(`/api/pantry/items/${itemId}`, { method: 'DELETE' }),
  getPantryRecipes: (userId: string, limit = 10) =>
    request(`/api/pantry/recipes?user_id=${encodeURIComponent(userId)}&limit=${limit}`),
  getPantryExpiring: (userId: string, days = 3) =>
    request(`/api/pantry/expiring?user_id=${encodeURIComponent(userId)}&days=${days}`),

  // Meal planner
  addMealPlanEntry: (data: any) =>
    request('/api/mealplan', { method: 'POST', body: JSON.stringify(data) }),
  getMealPlanWeek: (userId: string, weekStart: string) =>
    request(`/api/mealplan?user_id=${encodeURIComponent(userId)}&week_start=${encodeURIComponent(weekStart)}`),
  deleteMealPlanEntry: (entryId: string) =>
    request(`/api/mealplan/${entryId}`, { method: 'DELETE' }),
  getMealPlanShoppingList: (userId: string, weekStart: string) =>
    request(`/api/mealplan/shopping-list?user_id=${encodeURIComponent(userId)}&week_start=${encodeURIComponent(weekStart)}`),

  // Data export
  exportUserData: (userId: string) => request(`/api/user/users/${userId}/export`),
  addPantryFromScan: (userId: string, scanId: string) =>
    request(`/api/pantry/from-scan?user_id=${encodeURIComponent(userId)}&scan_id=${encodeURIComponent(scanId)}`, { method: 'POST' }),
  addDiaryFromScan: (userId: string, scanId: string, mealType = 'snack') =>
    request(`/api/diary/from-scan?user_id=${encodeURIComponent(userId)}&scan_id=${encodeURIComponent(scanId)}&meal_type=${mealType}`, { method: 'POST' }),
  getDiaryWeekly: (userId: string) =>
    request(`/api/diary/weekly?user_id=${encodeURIComponent(userId)}`),
  getDiaryStreak: (userId: string) =>
    request(`/api/diary/streak?user_id=${encodeURIComponent(userId)}`),

  // Ingredient glossary
  searchIngredients: (q: string) =>
    request(`/api/ingredients/search?q=${encodeURIComponent(q)}`),
  listIngredients: (limit = 100) =>
    request(`/api/ingredients/all?limit=${limit}`),

  translate: async (text: string, targetLanguage: string, sourceLanguage = 'en') => {
    return request('/api/translate', {
      method: 'POST',
      body: JSON.stringify({ text, target_language: targetLanguage, source_language: sourceLanguage }),
    });
  },

  compare: async (scanIdA: string, scanIdB: string) => {
    return request('/api/compare', {
      method: 'POST',
      body: JSON.stringify({ scan_id_a: scanIdA, scan_id_b: scanIdB }),
    });
  },

  getIngredient: (ingredientId: string) => request(`/api/ingredients/${ingredientId}`),
};
