/**
 * Onboarding screen - Dietary preferences setup
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES, DIETARY_OPTIONS } from '@/constants/theme';
import { api } from '@/services/api';
import { storage } from '@/services/storage';
import { useThemedStyles } from '@/services/theme';

export default function OnboardingScreen() {
  const router = useRouter();
  const styles = useThemedStyles(baseStyles);
  const [step, setStep] = useState(0);
  const [selectedDietary, setSelectedDietary] = useState<Record<string, boolean>>({});
  const [language, setLanguage] = useState('en');
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const stored = storage.getItem('foodlens_user_id');
    if (stored) {
      setUserId(stored);
    } else {
      const newId = 'user_' + Math.random().toString(36).slice(2, 12);
      storage.setItem('foodlens_user_id', newId);
      setUserId(newId);
    }
  }, []);

  const toggleDietary = (id: string) => {
    setSelectedDietary((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const isSelected = (id: string) => !!selectedDietary[id];

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      await api.createUser({
        id: userId,
        name: '',
        language,
      });

      const dietaryData: any = {
        user_id: userId,
      };

      DIETARY_OPTIONS.forEach((opt) => {
        if (isSelected(opt.id)) {
          dietaryData[opt.id] = true;
        }
      });

      await api.updateDietaryProfile(userId, dietaryData);
      storage.setItem('foodlens_language', language);
      setStep(2);
    } catch (e) {
      console.error('Onboarding save error:', e);
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    {
      title: 'Welcome to FoodLens AI',
      subtitle: 'Understand everything on your food package',
      description: 'Scan ingredients, nutrition, allergens & claims. Get personalized explanations in your language.',
    },
    {
      title: 'Your Dietary Profile',
      subtitle: 'Help us personalize your experience',
      description: 'Select your dietary preferences & allergies. We\'ll flag ingredients that matter to you.',
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {step === 0 && (
          <View style={styles.welcomeCard}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>🥗</Text>
            </View>
            <Text style={styles.stepTitle}>{steps[0].title}</Text>
            <Text style={styles.stepSubtitle}>{steps[0].subtitle}</Text>
            <Text style={styles.stepDescription}>{steps[0].description}</Text>
            <View style={styles.languageRow}>
              <Text style={styles.languageLabel}>Language:</Text>
              {LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.languageChip,
                    language === lang.code && styles.languageChipActive,
                  ]}
                  onPress={() => setLanguage(lang.code)}
                >
                  <Text style={[styles.languageText, language === lang.code && styles.languageTextActive]}>
                    {lang.nativeName}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.nextButton}
              onPress={() => setStep(1)}
            >
              <Text style={styles.nextButtonText}>Get Started →</Text>
            </TouchableOpacity>
          </View>
        )}
        {step === 1 && (
          <View style={styles.dietaryCard}>
            <View style={styles.headerRow}>
              <Text style={styles.stepTitle}>{steps[1].title}</Text>
              <Text style={styles.stepCounter}>{step + 1} / {steps.length}</Text>
            </View>
            <Text style={styles.stepSubtitle}>{steps[1].subtitle}</Text>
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
              style={styles.nextButton}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.nextButtonText}>
                {saving ? 'Saving...' : 'Save & Continue →'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {step === 2 && (
          <View style={styles.successCard}>
            <View style={styles.successIcon}>✅</View>
            <Text style={styles.successTitle}>All set!</Text>
            <Text style={styles.successSubtitle}>
              Your FoodLens AI profile is ready. Start scanning food packages to understand everything on the label.
            </Text>
            <TouchableOpacity
              style={styles.doneButton}
              onPress={() => {
                router.push('/');
              }}
            >
              <Text style={styles.doneButtonText}>Start Scanning →</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const LANGUAGES = [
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
  welcomeCard: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacingLg,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SIZES.spacingLg,
  },
  iconText: {
    fontSize: 36,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.onSurface,
    textAlign: 'center',
    marginBottom: SIZES.spacingSm,
  },
  stepSubtitle: {
    fontSize: 18,
    color: COLORS.primary,
    fontWeight: '700',
    marginBottom: SIZES.spacingSm,
  },
  stepDescription: {
    fontSize: 15,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: SIZES.spacingLg,
  },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: SIZES.spacingLg,
  },
  languageLabel: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
    marginBottom: 8,
    alignSelf: 'flex-start',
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
  nextButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusLg,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
    marginTop: SIZES.spacingLg,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  dietaryCard: {
    paddingHorizontal: SIZES.spacing,
    paddingBottom: SIZES.spacingXl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.spacingSm,
  },
  stepCounter: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '700',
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
  doneButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusLg,
    paddingVertical: 18,
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
    marginTop: SIZES.spacingLg,
  },
  doneButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  successCard: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacingLg,
  },
  successIcon: {
    fontSize: 64,
    marginBottom: SIZES.spacingLg,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: SIZES.spacingSm,
  },
  successSubtitle: {
    fontSize: 16,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: SIZES.spacingLg,
  },
});
