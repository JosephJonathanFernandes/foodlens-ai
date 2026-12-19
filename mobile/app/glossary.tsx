/**
 * Ingredient Glossary - search the knowledge base of food ingredients & additives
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
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES } from '@/constants/theme';
import { api } from '@/services/api';
import { useThemedStyles } from '@/services/theme';

export default function GlossaryScreen() {
  const styles = useThemedStyles(baseStyles);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const data = await api.listIngredients(100);
      setItems(data || []);
    } catch (e) {
      console.error('Glossary load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (text: string) => {
    setQuery(text);
    if (!text.trim()) {
      loadAll();
      return;
    }
    setLoading(true);
    try {
      const data = await api.searchIngredients(text.trim());
      setItems(data || []);
    } catch (e) {
      console.error('Glossary search error:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>←</Text>
          </Link>
          <Text style={styles.headerTitle}>Ingredient Glossary</Text>
        </View>

        <View style={styles.searchBox}>
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={handleSearch}
            placeholder="Search by name, E-number or INS (e.g. E621)"
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Text style={styles.clear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🔍</Text>
            <Text style={styles.emptyTitle}>No matches</Text>
            <Text style={styles.emptySubtitle}>Try a different name or E-number.</Text>
          </View>
        ) : (
          items.map((ing) => {
            const isOpen = expanded === ing.id;
            return (
              <TouchableOpacity
                key={ing.id}
                style={styles.card}
                onPress={() => setExpanded(isOpen ? null : ing.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ingName}>{ing.name}</Text>
                    {ing.simple_name && ing.simple_name !== ing.name && (
                      <Text style={styles.ingSimple}>{ing.simple_name}</Text>
                    )}
                  </View>
                  <View style={styles.badges}>
                    {ing.ins_number && <Text style={styles.badge}>INS {ing.ins_number}</Text>}
                    {ing.e_number && <Text style={styles.badge}>{ing.e_number}</Text>}
                    {ing.is_additive && <Text style={styles.additiveBadge}>ADDITIVE</Text>}
                  </View>
                </View>
                {ing.function && <Text style={styles.ingFunction}>{ing.function}</Text>}

                {isOpen && (
                  <View style={styles.details}>
                    {ing.why_used && (
                      <Text style={styles.detailText}><Text style={styles.detailLabel}>Why used: </Text>{ing.why_used}</Text>
                    )}
                    {ing.considerations && (
                      <Text style={styles.detailText}><Text style={styles.detailLabel}>Considerations: </Text>{ing.considerations}</Text>
                    )}
                    {ing.regulatory_info && (
                      <Text style={styles.detailText}><Text style={styles.detailLabel}>Regulatory: </Text>{ing.regulatory_info}</Text>
                    )}
                    {ing.alternative_names && (
                      <Text style={styles.detailText}><Text style={styles.detailLabel}>Also known as: </Text>{ing.alternative_names}</Text>
                    )}
                    {ing.scientific_terminology && (
                      <Text style={styles.detailText}><Text style={styles.detailLabel}>Scientific: </Text>{ing.scientific_terminology}</Text>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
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
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius, borderWidth: 1, borderColor: COLORS.outlineVariant,
    paddingHorizontal: 12, marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.onSurface, paddingVertical: 12 },
  clear: { fontSize: 14, color: COLORS.onSurfaceVariant, paddingLeft: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 50 },
  emptyIcon: { fontSize: 44, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: COLORS.onSurface, marginBottom: 6 },
  emptySubtitle: { fontSize: 14, color: COLORS.onSurfaceVariant },
  card: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius, borderWidth: 1,
    borderColor: COLORS.outlineVariant, padding: SIZES.spacing, marginBottom: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  ingName: { fontSize: 15.5, fontWeight: '800', color: COLORS.onSurface },
  ingSimple: { fontSize: 13, color: COLORS.primaryDark, fontWeight: '600', marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end' },
  badge: {
    fontSize: 9.5, fontWeight: '800', backgroundColor: COLORS.surfaceVariant,
    color: COLORS.onSurfaceVariant, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8,
  },
  additiveBadge: {
    fontSize: 9.5, fontWeight: '800', backgroundColor: COLORS.warningLight,
    color: COLORS.warning, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8,
  },
  ingFunction: { fontSize: 13, color: COLORS.onSurfaceVariant, marginTop: 6, fontWeight: '600' },
  details: {
    marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.outlineVariant,
  },
  detailText: { fontSize: 13, color: COLORS.onSurfaceVariant, lineHeight: 19, marginBottom: 6 },
  detailLabel: { fontWeight: '800', color: COLORS.primaryDark },
});
