/**
 * Product Lookup - enter a barcode or search by name for instant product info
 * Uses the free Open Food Facts database (3M+ products) when not found locally.
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES } from '@/constants/theme';
import { api } from '@/services/api';
import { useThemedStyles } from '@/services/theme';

const NOVA_STYLES: Record<number, { bg: string; fg: string }> = {
  1: { bg: COLORS.successLight, fg: COLORS.success },
  2: { bg: COLORS.surfaceVariant, fg: COLORS.onSurfaceVariant },
  3: { bg: COLORS.warningLight, fg: COLORS.warning },
  4: { bg: COLORS.errorLight, fg: COLORS.error },
};

export default function ProductLookupScreen() {
  const styles = useThemedStyles(baseStyles);
  const params = useLocalSearchParams() as { barcode?: string };
  const [barcode, setBarcode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params?.barcode) {
      setBarcode(String(params.barcode));
      lookupByCode(String(params.barcode));
    }
  }, [params?.barcode]);

  const lookupByCode = async (code: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setSearchResults([]);
    try {
      const data = await api.lookupBarcode(code.trim());
      if (data?.found) {
        setResult(data);
      } else {
        setError('Product not found. Try scanning the package instead.');
      }
    } catch (e: any) {
      setError(e?.message || 'Lookup failed. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = () => lookupByCode(barcode);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setSearchResults([]);
    try {
      const data = await api.searchOpenFoodFacts(searchQuery.trim(), 10);
      setSearchResults(data?.results ?? []);
      if ((data?.results ?? []).length === 0) {
        setError('No products found for that search.');
      }
    } catch (e: any) {
      setError(e?.message || 'Search failed. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handlePickSearchResult = async (barcodeValue: string) => {
    setBarcode(barcodeValue);
    setLoading(true);
    setError(null);
    try {
      const data = await api.lookupBarcode(barcodeValue);
      if (data?.found) {
        setResult(data);
        setSearchResults([]);
      } else {
        setError('Product details unavailable.');
      }
    } catch (e: any) {
      setError(e?.message || 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const product = result?.product ?? {};
  const nova = result?.nova;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>←</Text>
          </Link>
          <Text style={styles.headerTitle}>Product Lookup</Text>
        </View>

        {/* Barcode entry */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Enter a barcode</Text>
          <Text style={styles.cardSubtitle}>
            Look up any packaged product instantly from the free Open Food Facts database.
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={barcode}
              onChangeText={setBarcode}
              placeholder="e.g. 3017620422003"
              keyboardType="numeric"
              onSubmitEditing={handleLookup}
            />
            <TouchableOpacity
              style={[styles.lookupButton, (!barcode.trim() || loading) && styles.buttonDisabled]}
              onPress={handleLookup}
              disabled={!barcode.trim() || loading}
            >
              <Text style={styles.lookupButtonText}>Look up</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search by name */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Search by name</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="e.g. Nutella, Maggi"
              onSubmitEditing={handleSearch}
            />
            <TouchableOpacity
              style={[styles.searchButton, (!searchQuery.trim() || loading) && styles.buttonDisabled]}
              onPress={handleSearch}
              disabled={!searchQuery.trim() || loading}
            >
              <Text style={styles.lookupButtonText}>Search</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Looking up product…</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Search results */}
        {searchResults.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Search results</Text>
            {searchResults.map((item: any, idx: number) => (
              <TouchableOpacity
                key={idx}
                style={styles.searchResultRow}
                onPress={() => handlePickSearchResult(item.barcode)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.searchResultName}>{item.product_name}</Text>
                  <Text style={styles.searchResultBrand}>{item.brand || ''}</Text>
                  <Text style={styles.searchResultBarcode}>{item.barcode}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Product result */}
        {result && (
          <View>
            <View style={styles.card}>
              <View style={styles.productHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>{product.product_name || 'Unknown product'}</Text>
                  {product.brand && <Text style={styles.productBrand}>{product.brand}</Text>}
                  {product.quantity && <Text style={styles.productMeta}>{product.quantity}</Text>}
                  <Text style={styles.productSource}>
                    Source: {
                      result.source === 'openfoodfacts'
                        ? 'Open Food Facts'
                        : result.source === 'nutrigraph'
                        ? 'NutriGraphAPI'
                        : 'Local database'
                    }
                  </Text>
                </View>
              </View>
            </View>

            {/* NOVA classification */}
            {nova && nova.nova_group && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Processing Level (NOVA)</Text>
                <View style={styles.novaHeader}>
                  <View style={[
                    styles.novaBadge,
                    { backgroundColor: (NOVA_STYLES[nova.nova_group] || NOVA_STYLES[2]).bg },
                  ]}>
                    <Text style={[styles.novaBadgeText, { color: (NOVA_STYLES[nova.nova_group] || NOVA_STYLES[2]).fg }]}>
                      NOVA {nova.nova_group}
                    </Text>
                  </View>
                  <Text style={styles.novaLabel}>{nova.label}</Text>
                </View>
                <Text style={styles.novaDescription}>{nova.description}</Text>
                {nova.markers?.length > 0 && (
                  <View style={styles.markersWrap}>
                    {nova.markers.map((m: string, i: number) => (
                      <Text key={i} style={styles.markerChip}>{m}</Text>
                    ))}
                  </View>
                )}
                <Text style={styles.novaNote}>
                  NOVA classifies by processing level, not by nutrients. It is not a health score.
                </Text>
              </View>
            )}

            {/* Allergens - keep on-pack (confirmed) separate from inferred */}
            {(product.allergens?.length > 0 || product.may_contain?.length > 0 || product.traces?.length > 0) && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Allergens</Text>
                {product.allergens?.length > 0 && (
                  <>
                    <Text style={styles.allergenSubLabel}>Declared on pack</Text>
                    <View style={styles.chipsWrap}>
                      {product.allergens.map((a: string, i: number) => (
                        <Text key={i} style={styles.allergenChip}>{a.replace('en:', '')}</Text>
                      ))}
                    </View>
                  </>
                )}
                {(product.may_contain?.length > 0 || product.traces?.length > 0) && (
                  <>
                    <Text style={styles.allergenSubLabel}>May contain / cross-contamination</Text>
                    <View style={styles.chipsWrap}>
                      {(product.may_contain || product.traces || []).map((a: string, i: number) => (
                        <Text key={i} style={styles.mayContainChip}>{String(a).replace('en:', '')}</Text>
                      ))}
                    </View>
                    {product.allergens_inferred?.length > 0 && (
                      <Text style={styles.tracesText}>
                        Some of these are AI-inferred or cross-contamination risks, not confirmed on-pack.
                      </Text>
                    )}
                  </>
                )}
              </View>
            )}

            {/* Nutrition */}
            {product.nutriments && Object.keys(product.nutriments).length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Nutrition (per 100g)</Text>
                <NutritionRow label="Energy" value={product.nutriments['energy-kcal_100g']} unit="kcal" />
                <NutritionRow label="Fat" value={product.nutriments['fat_100g']} unit="g" />
                <NutritionRow label="  Saturated" value={product.nutriments['saturated-fat_100g']} unit="g" />
                <NutritionRow label="Carbohydrates" value={product.nutriments['carbohydrates_100g']} unit="g" />
                <NutritionRow label="  Sugars" value={product.nutriments['sugars_100g']} unit="g" />
                <NutritionRow label="Protein" value={product.nutriments['proteins_100g']} unit="g" />
                <NutritionRow label="Sodium" value={product.nutriments['sodium_100g']} unit="g" />
                <NutritionRow label="Salt" value={product.nutriments['salt_100g']} unit="g" />
              </View>
            )}

            {/* Ingredients */}
            {product.ingredients_text && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Ingredients</Text>
                <Text style={styles.ingredientsText}>{product.ingredients_text}</Text>
              </View>
            )}

            {/* Source attribution */}
            {result.source === 'nutrigraph' && (
              <Text style={styles.attributionText}>Data by NutriGraphAPI</Text>
            )}
            {result.source === 'openfoodfacts' && (
              <Text style={styles.attributionText}>Data by Open Food Facts</Text>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function NutritionRow({ label, value, unit }: { label: string; value: any; unit: string }) {
  const styles = useThemedStyles(baseStyles);
  if (value === undefined || value === null || value === '') return null;
  return (
    <View style={styles.nutritionRow}>
      <Text style={styles.nutritionLabel}>{label}</Text>
      <Text style={styles.nutritionValue}>{String(value)} {unit}</Text>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingHorizontal: SIZES.spacing, paddingBottom: SIZES.spacingXl },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 8, marginBottom: 16,
  },
  backText: { color: COLORS.primaryDark, fontSize: 20, fontWeight: '800' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: COLORS.onSurface },
  card: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusLg,
    borderWidth: 1, borderColor: COLORS.outlineVariant, padding: SIZES.spacing,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, marginBottom: 6 },
  cardSubtitle: { fontSize: 13, color: COLORS.onSurfaceVariant, marginBottom: 12 },
  inputRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1, fontSize: 16, color: COLORS.onSurface, paddingVertical: 12, paddingHorizontal: 14,
    borderRadius: SIZES.radiusSm, borderWidth: 1, borderColor: COLORS.outlineVariant,
    backgroundColor: COLORS.surfaceVariant,
  },
  lookupButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.radiusSm,
    paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center',
  },
  searchButton: {
    backgroundColor: COLORS.primaryDark, borderRadius: SIZES.radiusSm,
    paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center',
  },
  lookupButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  buttonDisabled: { opacity: 0.5 },
  loadingBox: { alignItems: 'center', paddingVertical: 30 },
  loadingText: { marginTop: 10, fontSize: 14, color: COLORS.onSurfaceVariant },
  errorBanner: {
    backgroundColor: COLORS.errorLight, borderLeftWidth: 4, borderLeftColor: COLORS.error,
    borderRadius: SIZES.radiusSm, padding: 12, marginBottom: 12,
  },
  errorText: { color: COLORS.error, fontSize: 13, fontWeight: '600' },
  searchResultRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.outlineVariant,
  },
  searchResultName: { fontSize: 14, fontWeight: '700', color: COLORS.onSurface },
  searchResultBrand: { fontSize: 12, color: COLORS.onSurfaceVariant },
  searchResultBarcode: { fontSize: 11, color: COLORS.onSurfaceVariant, fontStyle: 'italic' },
  chevron: { fontSize: 22, color: COLORS.primary, fontWeight: '700' },
  productHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  productName: { fontSize: 22, fontWeight: '800', color: COLORS.onSurface, marginBottom: 2 },
  productBrand: { fontSize: 15, color: COLORS.primaryDark, fontWeight: '700', marginBottom: 2 },
  productMeta: { fontSize: 13, color: COLORS.onSurfaceVariant, marginBottom: 4 },
  productSource: { fontSize: 11, color: COLORS.onSurfaceVariant, fontStyle: 'italic' },
  novaHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  novaBadge: { borderRadius: SIZES.radiusSm, paddingHorizontal: 12, paddingVertical: 6 },
  novaBadgeText: { fontSize: 15, fontWeight: '900' },
  novaLabel: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, flex: 1 },
  novaDescription: { fontSize: 13.5, color: COLORS.onSurfaceVariant, lineHeight: 20, marginBottom: 8 },
  markersWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  markerChip: {
    fontSize: 11, backgroundColor: COLORS.surfaceVariant, color: COLORS.onSurfaceVariant,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
  },
  novaNote: { fontSize: 11.5, color: COLORS.onSurfaceVariant, fontStyle: 'italic' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  allergenChip: {
    fontSize: 12, backgroundColor: COLORS.errorLight, color: COLORS.error,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, fontWeight: '700',
  },
  tracesText: { fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 8, fontStyle: 'italic' },
  nutritionRow: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5,
    borderBottomWidth: 1, borderBottomColor: COLORS.outlineVariant,
  },
  nutritionLabel: { fontSize: 13.5, color: COLORS.onSurfaceVariant, fontWeight: '600' },
  nutritionValue: { fontSize: 13.5, color: COLORS.onSurface, fontWeight: '700' },
  ingredientsText: { fontSize: 13.5, color: COLORS.onSurfaceVariant, lineHeight: 20 },
  allergenSubLabel: {
    fontSize: 11.5, fontWeight: '800', color: COLORS.onSurfaceVariant,
    marginTop: 6, marginBottom: 4, textTransform: 'uppercase',
  },
  mayContainChip: {
    fontSize: 12, backgroundColor: COLORS.warningLight, color: COLORS.warning,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, fontWeight: '700',
  },
  attributionText: {
    fontSize: 11.5, color: COLORS.onSurfaceVariant, fontStyle: 'italic',
    textAlign: 'center', marginTop: 4, marginBottom: 12,
  },
});
