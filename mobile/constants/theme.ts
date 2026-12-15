/**
 * FoodLens AI - Premium Design System
 * Warm, trustworthy, consumer-grade aesthetic (not "AI-looking")
 */

export const COLORS = {
  // Primary - warm green (natural, food-focused)
  primary: '#2E7D32',
  primaryDark: '#1B5E20',
  primaryLight: '#E8F5E9',
  primaryHover: '#388E3C',

  // Secondary - warm neutral
  secondary: '#795548',
  secondaryLight: '#EFEBE9',

  // Backgrounds
  background: '#FAFAF9',      // warm off-white
  backgroundAlt: '#F5F5F4',
  surface: '#FFFFFF',
  surfaceVariant: '#F5F5F4',

  // Text
  onSurface: '#1C1C1C',
  onSurfaceVariant: '#444440',
  onSurfaceLight: '#666666',

  // Accent colors
  accent: '#1565C0',          // blue for info
  accentWarm: '#F57C00',      // orange for warnings
  accentCool: '#388E3C',      // green for good

  // Status
  success: '#2E7D32',
  successLight: '#E8F5E9',
  warning: '#F57C00',
  warningLight: '#FFF8E1',
  error: '#C62828',
  errorLight: '#FFEBEE',
  info: '#1565C0',
  infoLight: '#E3F2FD',

  // Borders
  outline: '#C7C7C5',
  outlineVariant: '#DADAD5',

  // Shadows
  shadow: '#0000001A',
};

/** Dark palette - same keys as COLORS, tuned for dark backgrounds. */
export const DARK_COLORS: typeof COLORS = {
  primary: '#81C784',
  primaryDark: '#A5D6A7',
  primaryLight: '#1E3320',
  primaryHover: '#66BB6A',
  secondary: '#BCAAA4',
  secondaryLight: '#2E2A28',
  background: '#121212',
  backgroundAlt: '#1A1A1A',
  surface: '#1E1E1E',
  surfaceVariant: '#2A2A2A',
  onSurface: '#EDEDED',
  onSurfaceVariant: '#B8B8B2',
  onSurfaceLight: '#999990',
  accent: '#64B5F6',
  accentWarm: '#FFB74D',
  accentCool: '#81C784',
  success: '#81C784',
  successLight: '#1E3320',
  warning: '#FFB74D',
  warningLight: '#3A2E15',
  error: '#EF9A9A',
  errorLight: '#3A1E1E',
  info: '#64B5F6',
  infoLight: '#1A2A3A',
  outline: '#3A3A38',
  outlineVariant: '#33332F',
  shadow: '#00000080',
};

export const SIZES = {
  radius: 16,
  radiusSm: 10,
  radiusLg: 24,
  radiusXl: 32,
  spacing: 16,
  spacingSm: 8,
  spacingLg: 24,
  spacingXl: 32,
  headerHeight: 56,
  cardHeight: 200,
};

export const FONTS = {
  regular: 'System',
  medium: 'System',
  bold: 'System',
  semiBold: 'System',
};

export const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
] as const;

export const DIETARY_OPTIONS = [
  { id: 'avoid_milk', label: 'Milk/Dairy', icon: '🥛', category: 'allergen' },
  { id: 'avoid_peanuts', label: 'Peanuts', icon: '🥜', category: 'allergen' },
  { id: 'avoid_tree_nuts', label: 'Tree Nuts', icon: '🌰', category: 'allergen' },
  { id: 'avoid_soy', label: 'Soy', icon: '🫛', category: 'allergen' },
  { id: 'avoid_wheat', label: 'Wheat', icon: '🌾', category: 'allergen' },
  { id: 'avoid_eggs', label: 'Eggs', icon: '🥚', category: 'allergen' },
  { id: 'avoid_fish', label: 'Fish', icon: '🐟', category: 'allergen' },
  { id: 'avoid_crustaceans', label: 'Crustaceans', icon: '🦐', category: 'allergen' },
  { id: 'avoid_sesame', label: 'Sesame', icon: '🌱', category: 'allergen' },
  { id: 'avoid_mustard', label: 'Mustard', icon: '🌿', category: 'allergen' },
  { id: 'avoid_gluten', label: 'Gluten', icon: '🥖', category: 'allergen' },
  { id: 'is_vegetarian', label: 'Vegetarian', icon: '🥗', category: 'lifestyle' },
  { id: 'is_vegan', label: 'Vegan', icon: '🌿', category: 'lifestyle' },
  { id: 'is_halal', label: 'Halal', icon: '🕌', category: 'lifestyle' },
  { id: 'is_kosher', label: 'Kosher', icon: '✡️', category: 'lifestyle' },
  { id: 'is_low_sugar', label: 'Low Sugar', icon: '🍬', category: 'health' },
  { id: 'is_low_sodium', label: 'Low Sodium', icon: '🧂', category: 'health' },
  { id: 'is_low_fat', label: 'Low Fat', icon: '🧈', category: 'health' },
  { id: 'is_high_protein', label: 'High Protein', icon: '🥩', category: 'health' },
  { id: 'is_diabetes_friendly', label: 'Diabetes-Friendly', icon: '🩺', category: 'health' },
] as const;

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:8000';
