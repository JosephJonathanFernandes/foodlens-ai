/**
 * Product Report Screen - Complete 12-section report with voice explanations
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  FlatList,
  Share,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { COLORS, SIZES, LANGUAGES, API_BASE_URL } from '@/constants/theme';
import { api } from '@/services/api';
import { speak, stopSpeaking } from '@/services/speech';
import { storage, cache } from '@/services/storage';
import { useThemedStyles } from '@/services/theme';

type Tab = 'overview' | 'ingredients' | 'nutrition' | 'allergens' | 'claims' | 'complete';

const TAB_LABELS: Record<Tab, string> = {
  overview: 'Overview',
  ingredients: 'Ingredients',
  nutrition: 'Nutrition',
  allergens: 'Allergens',
  claims: 'Claims',
  complete: 'Complete label',
};

export default function ReportScreen() {
  const router = useRouter();
  const styles = useThemedStyles(baseStyles);
  const params = useLocalSearchParams() as { scan_id?: string };
  const scanId = params?.scan_id ?? '';
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedIngredients, setExpandedIngredients] = useState<Set<string>>(new Set());
  const [explainingEverything, setExplainingEverything] = useState(false);
  const [explainEverythingText, setExplainEverythingText] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [personalized, setPersonalized] = useState<any>(null);
  const [addingAction, setAddingAction] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [portion, setPortion] = useState('');

  const scaleValue = (item: any, portionStr: string): number | null => {
    const p = parseFloat(portionStr);
    if (!p || p <= 0) return null;
    const v = parseFloat(String(item.value).replace(',', '.'));
    if (isNaN(v)) return null;
    if (item.basis && item.basis !== 'per_100g') return null;
    return Math.round(v * (p / 100) * 10) / 10;
  };

  useEffect(() => {
    const storedLang = storage.getItem('foodlens_language');
    if (storedLang) {
      setLanguage(storedLang);
    }
    if (!scanId) {
      setError('No scan ID provided.');
      setLoading(false);
      return;
    }
    loadReport();
  }, [scanId, language]);

  const loadReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getFullReport(scanId);
      setReport(data);
      cache.set(`report_${scanId}`, data); // offline cache
      if (language !== 'en') {
        const translated = await api.translateReport(scanId, language);
        setReport(translated);
      }
    } catch (err: any) {
      // Offline fallback: show cached report if available
      const cached = cache.get<any>(`report_${scanId}`);
      if (cached) {
        setReport(cached);
        setOffline(true);
      } else {
        setError(err?.message || 'Failed to load report');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = (code: string) => {
    setLanguage(code);
    storage.setItem('foodlens_language', code);
    if (code !== 'en' && report) {
      api.translateReport(scanId, code)
        .then(setReport)
        .catch((err: any) => console.error('Translate failed:', err));
    } else if (code === 'en') {
      loadReport();
    }
  };

  const toggleIngredient = (id: string) => {
    setExpandedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExplainEverything = async () => {
    setExplainingEverything(true);
    setExplainEverythingText('');
    try {
      const parts: string[] = [];
      parts.push('Product: ' + (report?.product_name || 'Unknown product'));
      parts.push('Brand: ' + (report?.brand || 'Not listed'));
      if (report?.summary) parts.push('\nSummary: ' + report.summary);
      const ings = report?.ingredients ?? [];
      if (ings.length) {
        parts.push('\nIngredients (' + ings.length + '):');
        ings.forEach((ing: any) => {
          const name = ing.ingredient || ing.raw_name || 'Unknown';
          const simple = ing.simple_name || name;
          parts.push('  - ' + name + ' (' + simple + ')');
        });
      }
      const alls = report?.allergens ?? {};
      if (alls && Object.keys(alls).length) {
        parts.push('\nAllergens detected: ' + Object.keys(alls).join(', '));
      }
      parts.push('\nThis explanation is based on label text extracted via OCR. No health score is assigned.');
      setExplainEverythingText(parts.join('\n'));
    } catch (err: any) {
      setExplainEverythingText('Unable to generate explanation.');
    } finally {
      setExplainingEverything(false);
    }
  };

  const loadPersonalized = async () => {
    const userId = storage.getItem('foodlens_user_id');
    if (!userId || !scanId) return;
    try {
      const data = await api.getPersonalizedReport(scanId, userId);
      setPersonalized(data);
    } catch (e) {
      // personalization is optional
    }
  };

  useEffect(() => {
    if (scanId) loadPersonalized();
  }, [scanId]);

  const handleFavorite = async () => {
    const userId = storage.getItem('foodlens_user_id');
    if (!userId) {
      Alert.alert('Profile', 'Complete onboarding first.');
      return;
    }
    try {
      await api.addFavorite(userId, {
        product_name: report?.product_name,
        brand: report?.brand,
      });
      Alert.alert('Saved', 'Added to your favorites.');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not save favorite.');
    }
  };

  const handleScanAction = async (action: 'diary' | 'shopping' | 'pantry') => {
    const userId = storage.getItem('foodlens_user_id');
    if (!userId) {
      Alert.alert('Profile', 'Complete onboarding first.');
      return;
    }
    setAddingAction(action);
    try {
      if (action === 'diary') {
        await api.addDiaryFromScan(userId, scanId, 'snack');
        Alert.alert('Added to diary', 'This product was logged in your nutrition diary.');
      } else if (action === 'shopping') {
        await api.addShoppingFromScan(userId, scanId);
        Alert.alert('Added to shopping list', 'The product ingredients were added to your shopping list.');
      } else {
        await api.addPantryFromScan(userId, scanId);
        Alert.alert('Added to pantry', 'The product ingredients were added to your pantry.');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Action failed. Is the backend running?');
    } finally {
      setAddingAction(null);
    }
  };

  const handleShare = async () => {
    try {
      const r = report ?? {};
      const lines: string[] = [];
      lines.push(`FoodLens AI Report`);
      lines.push(`Product: ${r.product_name || 'Unknown'}`);
      if (r.brand) lines.push(`Brand: ${r.brand}`);
      if (r.nova?.nova_group) lines.push(`Processing: NOVA ${r.nova.nova_group} (${r.nova.label})`);
      const ings = r.ingredients ?? [];
      if (ings.length) {
        lines.push(`\nIngredients (${ings.length}):`);
        ings.slice(0, 20).forEach((i: any) => lines.push(`- ${i.raw_name}`));
      }
      const alls = r.allergens ?? [];
      if (alls.length) lines.push(`\nAllergens: ${alls.map((a: any) => a.allergen).join(', ')}`);
      const nut = r.nutrition ?? [];
      if (nut.length) {
        lines.push(`\nNutrition:`);
        nut.forEach((n: any) => lines.push(`- ${n.nutrient}: ${n.value ?? ''} ${n.unit ?? ''}`));
      }
      lines.push(`\nShared from FoodLens AI`);
      await Share.share({ message: lines.join('\n'), title: 'FoodLens AI Report' });
    } catch (e) {
      console.error('Share error:', e);
    }
  };

  const handleSpeakEverything = async () => {
    if (isSpeaking) {
      await stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    if (!explainEverythingText) return;
    setIsSpeaking(true);
    try {
      await speak(explainEverythingText, language);
    } catch (err: any) {
      console.error('Speech error:', err);
    } finally {
      setIsSpeaking(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <StatusBar style="auto" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading report…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <StatusBar style="auto" />
        <View style={styles.errorWrapper}>
          <Text style={styles.errorTitle}>Unable to load report</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Link href="/">
            <TouchableOpacity style={styles.retryButton}>
              <Text style={styles.retryText}>Back to Home</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </SafeAreaView>
    );
  }

  const images = report?.images ?? [];
  const ingredients = report?.ingredients ?? [];
  const nutrition = report?.nutrition ?? [];
  const allergens = report?.allergens ?? [];
  const claims = report?.claims ?? [];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>← Back to Home</Text>
          </Link>
          <View style={styles.titleWrapper}>
            <Text style={styles.headerTitle}>Product Report</Text>
            <Text style={styles.headerSub}>Scan ID: {scanId}</Text>
          </View>
        </View>

        {offline && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineText}>
              📴 Offline - showing the last saved copy of this report.
            </Text>
          </View>
        )}

        <View style={styles.languageBar}>
          <Text style={styles.languageLabel}>Language:</Text>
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

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Product Overview</Text>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Product Name</Text>
            <Text style={styles.fieldValue}>{report?.product_name || 'Not identified'}</Text>
          </View>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Brand</Text>
            <Text style={styles.fieldValue}>{report?.brand || 'Not identified'}</Text>
          </View>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Status</Text>
            <Text style={[styles.fieldValue, { color: COLORS.primary, fontWeight: '700' }]}>
              {report?.status}
            </Text>
          </View>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Images Captured</Text>
            <Text style={styles.fieldValue}>{images.length}</Text>
          </View>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Language</Text>
            <Text style={styles.fieldValue}>
              {LANGUAGES.find((l) => l.code === language)?.nativeName || language}
            </Text>
          </View>
          {report?.summary && (
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>Summary</Text>
              <Text style={styles.fieldValue}>{report.summary}</Text>
            </View>
          )}
        </View>

        {report?.warnings?.length && (
          <View style={styles.warningCard}>
            {report.warnings.map((w: string, i: number) => (
              <Text key={i} style={styles.warningText}>
                • {w}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.tabBar}>
          {Object.entries(TAB_LABELS).map(([key, label]) => {
            const t = key as Tab;
            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.tab,
                  activeTab === t && styles.tabActive,
                ]}
                onPress={() => setActiveTab(t)}
              >
                <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.tabContent}>
          {activeTab === 'overview' && (
            <View>
              <Text style={styles.sectionTitle}>Product Summary</Text>
              <Text style={styles.bodyText}>
                {report?.summary || 'No summary available.'}
              </Text>

              {report?.nova?.nova_group && (
                <View style={styles.novaCard}>
                  <View style={styles.novaHeader}>
                    <View style={[
                      styles.novaBadge,
                      report.nova.nova_group === 4
                        ? { backgroundColor: COLORS.errorLight }
                        : report.nova.nova_group === 3
                        ? { backgroundColor: COLORS.warningLight }
                        : { backgroundColor: COLORS.successLight },
                    ]}>
                      <Text style={[
                        styles.novaBadgeText,
                        report.nova.nova_group === 4
                          ? { color: COLORS.error }
                          : report.nova.nova_group === 3
                          ? { color: COLORS.warning }
                          : { color: COLORS.success },
                      ]}>
                        NOVA {report.nova.nova_group}
                      </Text>
                    </View>
                    <Text style={styles.novaLabel}>{report.nova.label}</Text>
                  </View>
                  <Text style={styles.novaDescription}>{report.nova.description}</Text>
                  <Text style={styles.novaNote}>
                    NOVA classifies by processing level, not nutrients. It is not a health score.
                  </Text>
                </View>
              )}

              {/* Personalized verdict */}
              {personalized && personalized.safety_score !== undefined && (
                <View style={[
                  styles.verdictCard,
                  personalized.safety_score >= 80
                    ? styles.verdictGood
                    : personalized.safety_score >= 50
                    ? styles.verdictCaution
                    : styles.verdictWarning,
                ]}>
                  <Text style={styles.verdictTitle}>
                    {personalized.safety_score >= 80 ? '✅' : personalized.safety_score >= 50 ? '⚠️' : '🚫'}{' '}
                    {personalized.safety_score >= 80
                      ? 'Looks fine for you'
                      : personalized.safety_score >= 50
                      ? 'Check before consuming'
                      : 'Conflicts with your profile'}
                  </Text>
                  <Text style={styles.verdictSubtitle}>
                    Personalized match: {personalized.safety_score}/100 based on your dietary profile
                  </Text>
                  {personalized.warnings?.slice(0, 4).map((w: any, i: number) => (
                    <Text key={i} style={styles.verdictWarningText}>• {w.message}</Text>
                  ))}
                </View>
              )}

              {/* Quick actions */}
              <Text style={styles.actionsTitle}>Add this product to</Text>
              <View style={styles.scanActionsRow}>
                <TouchableOpacity
                  style={styles.scanActionButton}
                  onPress={() => handleScanAction('diary')}
                  disabled={addingAction !== null}
                >
                  <Text style={styles.scanActionIcon}>📊</Text>
                  <Text style={styles.scanActionLabel}>{addingAction === 'diary' ? '…' : 'Diary'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.scanActionButton}
                  onPress={() => handleScanAction('shopping')}
                  disabled={addingAction !== null}
                >
                  <Text style={styles.scanActionIcon}>🛒</Text>
                  <Text style={styles.scanActionLabel}>{addingAction === 'shopping' ? '…' : 'Shopping'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.scanActionButton}
                  onPress={() => handleScanAction('pantry')}
                  disabled={addingAction !== null}
                >
                  <Text style={styles.scanActionIcon}>🧺</Text>
                  <Text style={styles.scanActionLabel}>{addingAction === 'pantry' ? '…' : 'Pantry'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.shareRow}>
                <TouchableOpacity style={[styles.shareButton, styles.shareHalf]} onPress={handleShare}>
                  <Text style={styles.shareButtonText}>📤 Share</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.favoriteButton, styles.shareHalf]} onPress={handleFavorite}>
                  <Text style={styles.favoriteButtonText}>★ Favorite</Text>
                </TouchableOpacity>
              </View>
              {explainingEverything && (
                <View style={styles.explainCard}>
                  <Text style={styles.explainTitle}>Explain Everything</Text>
                  <Text style={styles.explainText}>{explainEverythingText}</Text>
                  <View style={styles.explainActions}>
                    <TouchableOpacity
                      style={[
                        styles.explainSpeakButton,
                        isSpeaking && styles.explainSpeakButtonActive,
                      ]}
                      onPress={handleSpeakEverything}
                    >
                      <Text style={[styles.explainSpeakButtonText, isSpeaking && styles.explainSpeakButtonActiveText]}>
                        {isSpeaking ? '⏹ Stop' : '🔊 Speak'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              {!explainingEverything && (
                <TouchableOpacity style={styles.explainButton} onPress={handleExplainEverything}>
                  <Text style={styles.explainButtonText}>
                    {explainingEverything ? 'Generating…' : 'Explain everything'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {activeTab === 'ingredients' && (
            <View>
              <Text style={styles.sectionTitle}>
                Ingredients ({ingredients.length})
              </Text>
              {ingredients.length === 0 ? (
                <Text style={styles.emptyText}>No ingredients extracted from this label.</Text>
              ) : (
                <FlatList
                  data={ingredients}
                  keyExtractor={(item, index) => String(index)}
                  renderItem={({ item }: { item: any }) => (
                    <IngredientCard item={item} expanded={expandedIngredients.has(String(item.raw_name))} onToggle={toggleIngredient} />
                  )}
                  contentContainerStyle={{ paddingBottom: SIZES.spacingLg }}
                />
              )}
            </View>
          )}

          {activeTab === 'nutrition' && (
            <View>
              <Text style={styles.sectionTitle}>Nutrition Breakdown</Text>
              {nutrition.length === 0 ? (
                <Text style={styles.emptyText}>No nutrition values extracted from this label.</Text>
              ) : (
                <>
                  {/* Serving-size calculator */}
                  <View style={styles.portionBox}>
                    <Text style={styles.portionLabel}>Your portion (g)</Text>
                    <TextInput
                      style={styles.portionInput}
                      value={portion}
                      onChangeText={(t) => setPortion(t.replace(/[^0-9.]/g, ''))}
                      placeholder="100"
                      keyboardType="numeric"
                    />
                    <Text style={styles.portionHint}>
                      {portion ? `Scaled from per-100g values` : 'Enter grams to scale values'}
                    </Text>
                  </View>
                  <FlatList
                    data={nutrition}
                    keyExtractor={(item) => item.nutrient}
                    renderItem={({ item }: { item: any }) => {
                      const scaled = scaleValue(item, portion);
                      return (
                        <View style={styles.nutritionRow}>
                          <Text style={styles.nutritionLabel}>{item.nutrient}</Text>
                          <View style={styles.nutritionValueWrapper}>
                            <Text style={styles.nutritionValue}>{item.value}</Text>
                            <Text style={styles.nutritionUnit}>{item.unit || ''}</Text>
                            <Text style={styles.nutritionBasis}>[{item.basis || ''}]</Text>
                            {scaled !== null && (
                              <Text style={styles.nutritionScaled}>→ {scaled}{item.unit || ''}</Text>
                            )}
                          </View>
                        </View>
                      );
                    }}
                    contentContainerStyle={{ paddingBottom: SIZES.spacingLg }}
                  />
                </>
              )}
            </View>
          )}

          {activeTab === 'allergens' && (
            <View>
              <Text style={styles.sectionTitle}>Allergen Information</Text>
              {allergens.length === 0 ? (
                <Text style={styles.emptyText}>
                  No allergens detected in extracted text. This does not guarantee the product is allergen-free.
                </Text>
              ) : (
                <FlatList
                  data={allergens}
                  keyExtractor={(item) => item.allergen}
                  renderItem={({ item }: { item: any }) => (
                    <View style={styles.allergenRow}>
                      <Text style={styles.allergenName}>{item.allergen}</Text>
                      <Text style={[
                        styles.allergenType,
                        item.warning_type === 'declared' && styles.allergenDeclared,
                        item.warning_type === 'may_contain' && styles.allergenMayContain,
                        item.warning_type === 'cross_contamination' && styles.allergenCross,
                      ]}>
                        {item.warning_type}
                      </Text>
                    </View>
                  )}
                  contentContainerStyle={{ paddingBottom: SIZES.spacingLg }}
                />
              )}
              <Text style={styles.noteText}>
                This does not guarantee the product is allergen-free. Always check the full packaging.
              </Text>
            </View>
          )}

          {activeTab === 'claims' && (
            <View>
              <Text style={styles.sectionTitle}>Marketing Claims Analysis</Text>
              {claims.length === 0 ? (
                <Text style={styles.emptyText}>No marketing claims detected on this label.</Text>
              ) : (
                <FlatList
                  data={claims}
                  keyExtractor={(item) => item.claim}
                  renderItem={({ item }: { item: any }) => (
                    <View style={styles.claimCard}>
                      <Text style={styles.claimName}>{item.claim.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}</Text>
                      <Text style={styles.claimMeaning}>{item.meaning}</Text>
                      <Text style={styles.claimCaveat}>{item.caveat}</Text>
                      <Text style={styles.claimVerified}>
                        Independently verified: {item.verified ? 'Yes' : 'No'}
                      </Text>
                    </View>
                  )}
                  contentContainerStyle={{ paddingBottom: SIZES.spacingLg }}
                />
              )}
            </View>
          )}

          {activeTab === 'complete' && (
            <View>
              <Text style={styles.sectionTitle}>Complete Label Data</Text>
              {images.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Captured Images</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageGallery}>
                    {images.map((img: any) => (
                      <Image
                        key={img.id}
                        source={{ uri: `${API_BASE_URL}${img.url}` }}
                        style={styles.labelImage}
                        contentFit="cover"
                        transition={150}
                      />
                    ))}
                  </ScrollView>
                </View>
              )}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Raw OCR Text</Text>
                <Text style={styles.bodyText}>
                  {report?.images?.length ? 'OCR performed on ' + report.images.length + ' image(s). Per-image confidence available in OCR Results.' : 'No OCR data.'}
                </Text>
              </View>
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Total Ingredients</Text>
                <Text style={styles.fieldValue}>{ingredients.length}</Text>
              </View>
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Nutrition Values</Text>
                <Text style={styles.fieldValue}>{nutrition.length}</Text>
              </View>
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Allergens</Text>
                <Text style={styles.fieldValue}>{allergens.length}</Text>
              </View>
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>Marketing Claims</Text>
                <Text style={styles.fieldValue}>{claims.length}</Text>
              </View>

              {report?.compliance && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Label Completeness</Text>
                  <View style={styles.complianceHeader}>
                    <Text style={styles.compliancePercent}>
                      {report.compliance.completeness_percent}%
                    </Text>
                    <Text style={styles.complianceSub}>
                      {report.compliance.present_count}/{report.compliance.total} mandatory declarations found
                    </Text>
                  </View>
                  <View style={styles.complianceTrack}>
                    <View
                      style={[
                        styles.complianceFill,
                        { width: `${report.compliance.completeness_percent}%` },
                        report.compliance.completeness_percent < 50 && { backgroundColor: COLORS.error },
                      ]}
                    />
                  </View>
                  {report.compliance.checks.map((c: any, i: number) => (
                    <View key={i} style={styles.complianceRow}>
                      <Text style={styles.complianceIcon}>
                        {c.status === 'present' ? '✓' : c.status === 'missing' ? '✕' : '?'}
                      </Text>
                      <Text style={[
                        styles.complianceLabel,
                        c.status === 'missing' && { color: COLORS.error },
                      ]}>
                        {c.label}
                      </Text>
                    </View>
                  ))}
                  <Text style={styles.noteText}>{report.compliance.note}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function IngredientCard({ item, expanded, onToggle }: { item: any; expanded: boolean; onToggle: (id: string) => void }) {
  const styles = useThemedStyles(baseStyles);
  const id = String(item.raw_name);
  const isAdditive = item.ingredient?.is_additive ?? false;
  const matchConfidence = item.confidence ?? 0;

  return (
    <View style={[styles.ingredientCard, isAdditive && styles.ingredientCardAdditive]}>
      <TouchableOpacity style={styles.ingredientHeader} onPress={() => onToggle(id)}>
        <View style={styles.ingredientHeaderRow}>
          <Text style={styles.ingredientName}>{item.ingredient || item.raw_name || 'Unknown'}</Text>
          {item.ingredient?.simple_name && (
            <Text style={styles.ingredientSimpleName}>({item.ingredient.simple_name})</Text>
          )}
        </View>
        <View style={styles.ingredientMeta}>
          <Text style={[
            styles.ingredientChip,
            isAdditive && styles.ingredientChipAdditive,
          ]}>
            {isAdditive ? 'ADDITIVE' : 'INGREDIENT'}
          </Text>
          {item.ingredient?.ins_number && (
            <Text style={styles.ingredientChip}>INS {item.ingredient.ins_number}</Text>
          )}
          {item.ingredient?.e_number && (
            <Text style={styles.ingredientChip}>{item.ingredient.e_number}</Text>
          )}
          <Text style={styles.ingredientConfidence}>Match: {matchConfidence}%</Text>
        </View>
        <Text style={styles.expandIcon}>{expanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.ingredientBody}>
          {item.ingredient?.what_it_does && (
            <View style={styles.explainField}>
              <Text style={styles.explainFieldLabel}>What it does:</Text>
              <Text style={styles.explainFieldText}>{item.ingredient.what_it_does}</Text>
            </View>
          )}
          {item.ingredient?.why_manufacturers_use_it && (
            <View style={styles.explainField}>
              <Text style={styles.explainFieldLabel}>Why used:</Text>
              <Text style={styles.explainFieldText}>{item.ingredient.why_manufacturers_use_it}</Text>
            </View>
          )}
          {item.ingredient?.considerations && (
            <View style={styles.explainField}>
              <Text style={styles.explainFieldLabel}>Considerations:</Text>
              <Text style={styles.explainFieldText}>{item.ingredient.considerations}</Text>
            </View>
          )}
          {item.ingredient?.regulatory_info && (
            <View style={styles.explainField}>
              <Text style={styles.explainFieldLabel}>Regulatory info:</Text>
              <Text style={styles.explainFieldText}>{item.ingredient.regulatory_info}</Text>
            </View>
          )}
          {item.ingredient?.uncertain && (
            <View style={styles.explainFieldUncertain}>
              <Text style={styles.explainFieldText}>
                ⚠ No reliable knowledge-base information. Based on label text only.
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.onSurfaceVariant,
    fontSize: 14,
  },
  errorWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SIZES.spacingLg,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.error,
    textAlign: 'center',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: SIZES.spacing,
    paddingBottom: SIZES.spacingLg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacing,
    paddingTop: 8,
    marginBottom: 10,
  },
  backText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '600',
  },
  titleWrapper: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.onSurface,
  },
  headerSub: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    marginTop: 2,
  },
  languageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacing,
    marginBottom: 10,
    gap: 8,
  },
  languageLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.onSurfaceVariant,
    marginRight: 6,
  },
  languageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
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
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    padding: SIZES.spacing,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    marginBottom: 12,
    marginHorizontal: SIZES.spacing,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: 10,
  },
  fieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.outlineVariant,
    paddingHorizontal: -4,
  },
  fieldLabel: {
    fontSize: 13.5,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
  },
  fieldValue: {
    fontSize: 13.5,
    color: COLORS.onSurface,
    fontWeight: '700',
  },
  warningCard: {
    backgroundColor: COLORS.warningLight,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: SIZES.spacing,
    paddingVertical: 10,
    marginHorizontal: SIZES.spacing,
    marginBottom: 10,
  },
  warningText: {
    fontSize: 13,
    color: COLORS.warning,
    lineHeight: 18,
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: SIZES.spacing,
    marginBottom: 2,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.outlineVariant,
  },
  tabActive: {
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.onSurfaceVariant,
  },
  tabTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  tabContent: {
    paddingHorizontal: SIZES.spacing,
    paddingBottom: SIZES.spacingLg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    lineHeight: 22,
    marginBottom: 12,
  },
  emptyText: {
    color: COLORS.onSurfaceVariant,
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
  explainCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: SIZES.radius,
    padding: SIZES.spacing,
    marginBottom: 12,
    marginHorizontal: SIZES.spacing,
  },
  explainTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginBottom: 6,
  },
  explainText: {
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
    lineHeight: 22,
  },
  explainButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    paddingVertical: 14,
    alignItems: 'center',
    marginHorizontal: SIZES.spacing,
    marginBottom: 12,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  explainButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  explainActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
    gap: 10,
  },
  explainSpeakButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  explainSpeakButtonActive: {
    backgroundColor: COLORS.error,
  },
  explainSpeakButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  explainSpeakButtonActiveText: {
    color: '#FFFFFF',
  },
  nutritionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.outlineVariant,
    paddingHorizontal: -4,
  },
  nutritionLabel: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
    width: 130,
  },
  nutritionValueWrapper: {
    flexDirection: 'row',
    gap: 12,
    flex: 1,
  },
  nutritionValue: {
    fontSize: 14,
    color: COLORS.onSurface,
    fontWeight: '700',
  },
  nutritionUnit: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
  },
  nutritionBasis: {
    fontSize: 10.5,
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
  },
  allergenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.outlineVariant,
    paddingHorizontal: -4,
  },
  allergenName: {
    fontSize: 14,
    color: COLORS.onSurface,
    fontWeight: '700',
  },
  allergenType: {
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 12,
  },
  allergenDeclared: {
    backgroundColor: COLORS.errorLight,
    color: COLORS.error,
  },
  allergenMayContain: {
    backgroundColor: COLORS.warningLight,
    color: COLORS.warning,
  },
  allergenCross: {
    backgroundColor: COLORS.errorLight,
    color: COLORS.error,
  },
  claimCard: {
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radiusSm,
    padding: SIZES.spacingSm,
    marginBottom: 8,
  },
  claimName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginBottom: 4,
  },
  claimMeaning: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    marginBottom: 4,
  },
  claimCaveat: {
    fontSize: 12.5,
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
    marginBottom: 4,
  },
  claimVerified: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
    fontWeight: '600',
  },
  noteText: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
    marginTop: 8,
  },
  ingredientCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    marginBottom: 8,
    marginHorizontal: -4,
    overflow: 'hidden',
  },
  ingredientCardAdditive: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
  },
  ingredientHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SIZES.spacingSm,
  },
  ingredientHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  ingredientName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.onSurface,
  },
  ingredientSimpleName: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  ingredientMeta: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  ingredientChip: {
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceVariant,
    color: COLORS.onSurfaceVariant,
  },
  ingredientChipAdditive: {
    backgroundColor: COLORS.warningLight,
    color: COLORS.warning,
  },
  ingredientConfidence: {
    fontSize: 9.5,
    color: COLORS.onSurfaceVariant,
  },
  expandIcon: {
    fontSize: 14,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  ingredientBody: {
    padding: SIZES.spacingSm,
    backgroundColor: COLORS.surfaceVariant,
  },
  explainField: {
    marginBottom: 8,
  },
  explainFieldLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginBottom: 2,
  },
  explainFieldText: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    lineHeight: 18,
  },
  explainFieldUncertain: {
    marginTop: 8,
    padding: 8,
    backgroundColor: COLORS.warningLight,
    borderRadius: SIZES.radiusSm,
  },
  novaCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    padding: SIZES.spacing,
    marginBottom: 12,
  },
  novaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  novaBadge: {
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  novaBadgeText: {
    fontSize: 15,
    fontWeight: '900',
  },
  novaLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.onSurface,
    flex: 1,
  },
  novaDescription: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    lineHeight: 19,
  },
  novaNote: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
    marginTop: 6,
  },
  shareButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: SIZES.radius,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  shareButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  imageGallery: {
    gap: 8,
    paddingVertical: 4,
  },
  labelImage: {
    width: 120,
    height: 120,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceVariant,
  },
  verdictCard: {
    borderRadius: SIZES.radius,
    padding: SIZES.spacing,
    marginBottom: 12,
    borderWidth: 1,
  },
  verdictGood: {
    backgroundColor: COLORS.successLight,
    borderColor: COLORS.success,
  },
  verdictCaution: {
    backgroundColor: COLORS.warningLight,
    borderColor: COLORS.warning,
  },
  verdictWarning: {
    backgroundColor: COLORS.errorLight,
    borderColor: COLORS.error,
  },
  verdictTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.onSurface,
    marginBottom: 4,
  },
  verdictSubtitle: {
    fontSize: 12.5,
    color: COLORS.onSurfaceVariant,
    marginBottom: 6,
  },
  verdictWarningText: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    lineHeight: 18,
  },
  actionsTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.onSurfaceVariant,
    marginBottom: 8,
  },
  scanActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  scanActionButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 4,
  },
  scanActionIcon: {
    fontSize: 22,
  },
  scanActionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.onSurface,
  },
  shareRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  shareHalf: {
    flex: 1,
    marginBottom: 0,
  },
  favoriteButton: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 12,
    alignItems: 'center',
  },
  favoriteButtonText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  complianceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  compliancePercent: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.primary,
  },
  complianceSub: {
    fontSize: 12.5,
    color: COLORS.onSurfaceVariant,
    flex: 1,
  },
  complianceTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceVariant,
    overflow: 'hidden',
    marginBottom: 12,
  },
  complianceFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  complianceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 8,
  },
  complianceIcon: {
    fontSize: 13,
    fontWeight: '800',
    width: 16,
    color: COLORS.onSurfaceVariant,
  },
  complianceLabel: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
    flex: 1,
  },
  offlineBanner: {
    backgroundColor: COLORS.warningLight,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: SIZES.spacing,
    paddingVertical: 8,
    marginHorizontal: SIZES.spacing,
    marginBottom: 8,
  },
  offlineText: {
    fontSize: 13,
    color: COLORS.warning,
    fontWeight: '600',
  },
  portionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radius,
    padding: SIZES.spacingSm,
    marginBottom: 10,
  },
  portionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.onSurfaceVariant,
  },
  portionInput: {
    width: 80,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.onSurface,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    paddingHorizontal: 10,
    paddingVertical: 6,
    textAlign: 'center',
  },
  portionHint: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.onSurfaceVariant,
    fontStyle: 'italic',
  },
  nutritionScaled: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
