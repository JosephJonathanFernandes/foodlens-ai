/**
 * Profile Screen - User profile & dietary preferences
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES, DIETARY_OPTIONS } from '@/constants/theme';
import { api } from '@/services/api';
import { storage } from '@/services/storage';
import { useTheme, useThemedStyles } from '@/services/theme';

export default function ProfileScreen() {
  const { isDark, toggleTheme } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const [userId, setUserId] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const stored = storage.getItem('foodlens_user_id');
    if (stored) {
      setUserId(stored);
      loadUserData(stored);
    }
  }, []);

  const loadUserData = async (id: string) => {
    setLoading(true);
    try {
      const [u, p] = await Promise.all([
        api.getUser(id),
        api.getUserDietaryProfile(id),
      ]);
      setUser(u);
      setProfile(p);
    } catch (e) {
      console.error('Load profile error:', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleDietary = (id: string) => {
    setProfile((prev: any) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const isSelected = (id: string) => !!profile?.[id];

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      await api.updateDietaryProfile(userId, profile);
      Alert.alert('Saved', 'Your preferences have been updated.');
    } catch (e) {
      Alert.alert('Error', 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (!userId) return;
    try {
      const data = await api.exportUserData(userId);
      await Share.share({
        title: 'FoodLens AI backup',
        message: JSON.stringify(data, null, 2),
      });
    } catch (e: any) {
      Alert.alert('Export failed', e?.message || 'Could not export your data.');
    }
  };

  if (loading || !userId) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <StatusBar style="auto" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>←</Text>
          </Link>
          <Text style={styles.title}>Profile</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.profileHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>👤</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.userName}>{user.name || 'FoodLens User'}</Text>
              <Text style={styles.userEmail}>{user.email || 'No email set'}</Text>
              <Text style={styles.userId}>ID: {userId}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.editButton} onPress={() => {}}>
            <Text style={styles.editText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Appearance */}
        <View style={styles.card}>
          <View style={styles.appearanceRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.appearanceTitle}>Dark mode</Text>
              <Text style={styles.appearanceSubtitle}>
                {isDark ? 'Dark theme is on' : 'Light theme is on'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.switch, isDark && styles.switchOn]}
              onPress={toggleTheme}
              accessibilityRole="switch"
              accessibilityState={{ checked: isDark }}
            >
              <View style={[styles.switchThumb, isDark && styles.switchThumbOn]} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Data backup */}
        <View style={styles.card}>
          <Text style={styles.appearanceTitle}>Your data</Text>
          <Text style={styles.appearanceSubtitle}>
            Export your scans, diary, pantry and preferences as JSON.
          </Text>
          <TouchableOpacity style={styles.exportButton} onPress={handleExport}>
            <Text style={styles.exportButtonText}>⬇ Export my data</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dietary Preferences</Text>
          <Text style={styles.sectionSubtitle}>
            We'll flag ingredients that match your preferences when you scan labels.
          </Text>
          <View style={styles.dietaryGrid}>
            {DIETARY_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[
                  styles.dietaryChip,
                  isSelected(opt.id) && styles.dietaryChipActive,
                ]}
                onPress={() => toggleDietary(opt.id)}
              >
                <Text style={styles.dietaryIcon}>{opt.icon}</Text>
                <Text style={[styles.dietaryLabel, isSelected(opt.id) && styles.dietaryLabelActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  appearanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appearanceTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.onSurface,
  },
  appearanceSubtitle: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    marginTop: 2,
  },
  switch: {
    width: 52,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.outlineVariant,
    padding: 3,
    justifyContent: 'center',
  },
  switchOn: {
    backgroundColor: COLORS.primary,
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
  exportButton: {
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  exportButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: SIZES.spacing,
    paddingBottom: SIZES.spacingXl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacing,
    paddingTop: 8,
    marginBottom: 20,
  },
  backText: {
    color: COLORS.primaryDark,
    fontSize: 20,
    fontWeight: '800',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.onSurface,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: SIZES.spacingLg,
    marginHorizontal: SIZES.spacing,
    padding: SIZES.spacing,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SIZES.spacing,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SIZES.spacing,
  },
  avatarText: {
    fontSize: 26,
  },
  profileInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    marginBottom: 2,
  },
  userId: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.surfaceVariant,
    marginTop: SIZES.spacingSm,
  },
  editText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '700',
    marginLeft: 8,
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
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    marginBottom: SIZES.spacing,
  },
  dietaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: SIZES.spacingLg,
  },
  dietaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    gap: 8,
  },
  dietaryChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  dietaryIcon: {
    fontSize: 18,
  },
  dietaryLabel: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
  },
  dietaryLabelActive: {
    color: COLORS.primaryDark,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusLg,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
  },
});
