/**
 * Home Screen - FoodLens AI
 * Premium consumer dashboard
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES, LANGUAGES } from '@/constants/theme';
import { api } from '@/services/api';
import { storage } from '@/services/storage';
import { useThemedStyles } from '@/services/theme';

export default function HomeScreen() {
  const router = useRouter();
  const styles = useThemedStyles(baseStyles);
  const [language, setLanguage] = useState('en');
  const [userId, setUserId] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const stored = storage.getItem('foodlens_user_id');
    if (stored) {
      setUserId(stored);
    }
    const storedLang = storage.getItem('foodlens_language');
    if (storedLang) {
      setLanguage(storedLang);
    }
    loadRecentScans();
  }, []);

  const loadRecentScans = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const scans = await api.getShoppingItems(userId);
      setRecentScans(scans || []);
    } catch (e) {
      setRecentScans([]);
    } finally {
      setLoading(false);
    }
  };

  const handleScan = () => {
    router.push('/scan');
  };

  const handleUpload = async () => {
    if (!userId) {
      Alert.alert('Profile', 'Please complete onboarding first.');
      router.push('/onboarding');
      return;
    }
    router.push('/review');
  };

  const handleLanguageChange = (code: string) => {
    setLanguage(code);
    storage.setItem('foodlens_language', code);
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.brandBox}>
            <Text style={styles.brandMark}>FL</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.profileButton} onPress={() => router.push('/profile')}>
              <Text style={styles.profileIcon}>👤</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.appName}>FoodLens AI</Text>
          <Text style={styles.tagline}>Intelligent Food Label Scanner & Simplifier</Text>
        </View>

        <View style={styles.explanationCard}>
          <Text style={styles.explanationTitle}>Understand everything on your food package</Text>
          <Text style={styles.explanationText}>
            Scan the front, back, sides, and close-ups of any food label. FoodLens AI reads the
            ingredients, nutrition facts, allergens, and marketing claims — then explains them in
            simple language, translated into your preferred language.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity style={styles.actionCard} onPress={handleScan}>
              <View style={styles.actionIcon}>📷</View>
              <Text style={styles.actionLabel}>Scan Label</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={handleUpload}>
              <View style={styles.actionIcon}>🖼️</View>
              <Text style={styles.actionLabel}>Upload Image</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/product-lookup')}>
              <View style={styles.actionIcon}>🔎</View>
              <Text style={styles.actionLabel}>Product Lookup</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/history')}>
              <View style={styles.actionIcon}>📜</View>
              <Text style={styles.actionLabel}>History</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/shopping')}>
              <View style={styles.actionIcon}>🛒</View>
              <Text style={styles.actionLabel}>Shopping List</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/expiry')}>
              <View style={styles.actionIcon}>⏰</View>
              <Text style={styles.actionLabel}>Expiry Tracker</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/diary')}>
              <View style={styles.actionIcon}>📊</View>
              <Text style={styles.actionLabel}>Nutrition Diary</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/pantry')}>
              <View style={styles.actionIcon}>🧺</View>
              <Text style={styles.actionLabel}>Pantry & Recipes</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/glossary')}>
              <View style={styles.actionIcon}>🔍</View>
              <Text style={styles.actionLabel}>Ingredient Glossary</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/mealplan')}>
              <View style={styles.actionIcon}>🍽️</View>
              <Text style={styles.actionLabel}>Meal Planner</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Language</Text>
          </View>
          <View style={styles.languageRow}>
            {LANGUAGES.map((lang) => (
              <TouchableOpacity
                key={lang.code}
                style={[
                  styles.languageChip,
                  language === lang.code && styles.languageChipActive,
                ]}
                onPress={() => handleLanguageChange(lang.code)}
              >
                <Text style={[styles.languageText, language === lang.code && styles.languageTextActive]}>
                  {lang.nativeName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Scans</Text>
            <TouchableOpacity style={styles.viewAll} onPress={() => router.push('/history')}>
              <Text style={styles.viewAllText}>View all →</Text>
            </TouchableOpacity>
          </View>
          {loading ? (
            <View style={styles.loadingState}>
              <Text style={styles.loadingText}>Loading scans...</Text>
            </View>
          ) : recentScans.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No scans yet</Text>
              <Text style={styles.emptySubtitle}>Scan a food package to get started.</Text>
            </View>
          ) : (
            <View style={styles.recentList}>
              {recentScans.slice(0, 4).map((scan: any) => (
                <TouchableOpacity
                  key={scan.id}
                  style={styles.recentCard}
                  onPress={() => router.push(`/report?scan_id=${scan.id}`)}
                >
                  <View style={styles.recentImagePlaceholder} />
                  <View style={styles.recentInfo}>
                    <Text style={styles.recentName}>{scan.product_name || 'Unnamed Product'}</Text>
                    <Text style={styles.recentBrand}>{scan.brand || 'Unknown Brand'}</Text>
                    <Text style={styles.recentStatus}>{scan.status}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => {}}>
          <Text style={[styles.navIcon, styles.navActive]}>🏠</Text>
          <Text style={[styles.navLabel, styles.navActive]}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/history')}>
          <Text style={styles.navIcon}>📜</Text>
          <Text style={styles.navLabel}>History</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/shopping')}>
          <Text style={styles.navIcon}>🛒</Text>
          <Text style={styles.navLabel}>Shop</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/profile')}>
          <Text style={styles.navIcon}>👤</Text>
          <Text style={styles.navLabel}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: SIZES.spacing,
    paddingBottom: SIZES.spacingXl,
    gap: SIZES.spacingLg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacing,
    paddingTop: 8,
    marginBottom: 16,
  },
  brandBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMark: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileIcon: {
    fontSize: 20,
  },
  appName: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    fontWeight: '500',
  },
  explanationCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusLg,
    padding: SIZES.spacing,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: SIZES.spacingLg,
  },
  explanationTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: SIZES.spacingSm,
  },
  explanationText: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    lineHeight: 22,
  },
  section: {
    marginBottom: SIZES.spacingLg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: SIZES.spacingSm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.spacingSm,
  },
  viewAll: {
    paddingVertical: 4,
  },
  viewAllText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '700',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: SIZES.spacingLg,
  },
  actionCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  actionIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 13,
    color: COLORS.onSurface,
    fontWeight: '700',
    textAlign: 'center',
  },
  languageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
  },
  languageChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  languageText: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
  },
  languageTextActive: {
    color: COLORS.primaryDark,
  },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SIZES.spacingLg,
  },
  recentList: {
    gap: 12,
  },
  recentCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    padding: SIZES.spacingSm,
    marginBottom: 10,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  recentImagePlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SIZES.spacingSm,
  },
  recentInfo: {
    flex: 1,
  },
  recentName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.onSurface,
  },
  recentBrand: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
  },
  recentStatus: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radiusLg,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.outlineVariant,
    paddingVertical: 8,
    justifyContent: 'space-around',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  navIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.onSurfaceVariant,
  },
  navActive: {
    color: COLORS.primary,
  },
});
