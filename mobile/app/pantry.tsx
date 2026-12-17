/**
 * Pantry - track what's at home and discover recipes you can make
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES } from '@/constants/theme';
import { api } from '@/services/api';
import { storage } from '@/services/storage';
import { useThemedStyles } from '@/services/theme';

export default function PantryScreen() {
  const styles = useThemedStyles(baseStyles);
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pantry' | 'recipes'>('pantry');
  const [newItem, setNewItem] = useState('');
  const [expandedRecipe, setExpandedRecipe] = useState<string | null>(null);

  useEffect(() => {
    const stored = storage.getItem('foodlens_user_id');
    if (stored) {
      setUserId(stored);
      load(stored);
    }
  }, []);

  const load = async (id: string) => {
    setLoading(true);
    try {
      const [pantryItems, recipeList] = await Promise.all([
        api.getPantryItems(id),
        api.getPantryRecipes(id),
      ]);
      setItems(pantryItems || []);
      setRecipes(recipeList || []);
    } catch (e) {
      console.error('Pantry load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const addItem = async () => {
    if (!userId || !newItem.trim()) return;
    try {
      await api.addPantryItem({ user_id: userId, name: newItem.trim(), quantity: 1, unit: 'pcs' });
      setNewItem('');
      load(userId);
    } catch (e) {
      Alert.alert('Error', 'Failed to add item.');
    }
  };

  const deleteItem = async (id: string) => {
    try {
      await api.deletePantryItem(id);
      if (userId) load(userId);
    } catch (e) {
      console.error('Delete pantry error:', e);
    }
  };

  const addMissingToShopping = async (recipe: any) => {
    if (!userId) return;
    const missing = recipe.missing ?? [];
    if (missing.length === 0) {
      Alert.alert('Nothing missing', 'You have all the ingredients for this recipe.');
      return;
    }
    try {
      for (const name of missing) {
        await api.addShoppingItem({
          user_id: userId,
          product_name: name,
          quantity: 1,
          unit: 'pcs',
        });
      }
      Alert.alert('Added to shopping list', `${missing.length} missing ingredient(s) added.`);
    } catch (e) {
      Alert.alert('Error', 'Failed to add ingredients.');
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
          <Text style={styles.headerTitle}>Pantry & Recipes</Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tab, tab === 'pantry' && styles.tabActive]}
            onPress={() => setTab('pantry')}
          >
            <Text style={[styles.tabText, tab === 'pantry' && styles.tabTextActive]}>
              Pantry ({items.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'recipes' && styles.tabActive]}
            onPress={() => setTab('recipes')}
          >
            <Text style={[styles.tabText, tab === 'recipes' && styles.tabTextActive]}>
              Recipes ({recipes.length})
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : tab === 'pantry' ? (
          <>
            {/* Add item */}
            <View style={styles.addRow}>
              <TextInput
                style={styles.input}
                value={newItem}
                onChangeText={setNewItem}
                placeholder="Add item (e.g., Rice, Onion)"
                onSubmitEditing={addItem}
              />
              <TouchableOpacity style={styles.addButton} onPress={addItem}>
                <Text style={styles.addButtonText}>+</Text>
              </TouchableOpacity>
            </View>

            {items.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🧺</Text>
                <Text style={styles.emptyTitle}>Your pantry is empty</Text>
                <Text style={styles.emptySubtitle}>Add ingredients you have at home to get recipe ideas.</Text>
              </View>
            ) : (
              <View style={styles.chipsWrap}>
                {items.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.chip}
                    onLongPress={() => deleteItem(item.id)}
                  >
                    <Text style={styles.chipText}>{item.name}</Text>
                    <Text style={styles.chipQty}>{item.quantity} {item.unit || ''}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <Text style={styles.hint}>Tip: long-press an item to remove it.</Text>
          </>
        ) : (
          <>
            {recipes.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🍳</Text>
                <Text style={styles.emptyTitle}>No recipes yet</Text>
                <Text style={styles.emptySubtitle}>
                  Add ingredients to your pantry and we'll suggest recipes you can make.
                </Text>
              </View>
            ) : (
              recipes.map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.recipeCard}
                  onPress={() => setExpandedRecipe(expandedRecipe === r.id ? null : r.id)}
                >
                  <View style={styles.recipeHeader}>
                    <Text style={styles.recipeName}>{r.name}</Text>
                    <View style={styles.matchBadge}>
                      <Text style={styles.matchText}>{r.match_percent}%</Text>
                    </View>
                  </View>
                  {r.description && <Text style={styles.recipeDesc}>{r.description}</Text>}
                  <Text style={styles.recipeMeta}>
                    Have {r.available.length}/{r.ingredients.length} ingredients
                    {r.missing.length ? ` · missing: ${r.missing.join(', ')}` : ' · ready to cook!'}
                  </Text>
                  {expandedRecipe === r.id && r.steps.length > 0 && (
                    <View style={styles.stepsBox}>
                      {r.steps.map((s: string, i: number) => (
                        <Text key={i} style={styles.stepText}>
                          {i + 1}. {s}
                        </Text>
                      ))}
                      {r.tags?.length > 0 && (
                        <View style={styles.tagsWrap}>
                          {r.tags.map((t: string, i: number) => (
                            <Text key={i} style={styles.tagChip}>{t}</Text>
                          ))}
                        </View>
                      )}
                      {r.missing.length > 0 && (
                        <TouchableOpacity
                          style={styles.shopButton}
                          onPress={(e) => {
                            e.stopPropagation();
                            addMissingToShopping(r);
                          }}
                        >
                          <Text style={styles.shopButtonText}>
                            🛒 Add {r.missing.length} missing to shopping list
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </TouchableOpacity>
              ))
            )}
          </>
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
  tabBar: { flexDirection: 'row', marginBottom: 14 },
  tab: {
    flex: 1, alignItems: 'center', paddingVertical: 10,
    borderBottomWidth: 2, borderBottomColor: COLORS.outlineVariant,
  },
  tabActive: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 14, fontWeight: '600', color: COLORS.onSurfaceVariant },
  tabTextActive: { color: COLORS.primary, fontWeight: '800' },
  addRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  input: {
    flex: 1, fontSize: 14, color: COLORS.onSurface, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: SIZES.radiusSm, borderWidth: 1, borderColor: COLORS.outlineVariant,
    backgroundColor: COLORS.surfaceVariant,
  },
  addButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.radiusSm,
    paddingHorizontal: 16, justifyContent: 'center',
  },
  addButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  emptyState: { alignItems: 'center', paddingVertical: 50 },
  emptyIcon: { fontSize: 44, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: COLORS.onSurface, marginBottom: 6 },
  emptySubtitle: { fontSize: 14, color: COLORS.onSurfaceVariant, textAlign: 'center', paddingHorizontal: 20 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.outlineVariant,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
  },
  chipText: { fontSize: 13, fontWeight: '700', color: COLORS.onSurface },
  chipQty: { fontSize: 11, color: COLORS.onSurfaceVariant },
  hint: { fontSize: 12, color: COLORS.onSurfaceVariant, fontStyle: 'italic', marginTop: 12 },
  recipeCard: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusLg, borderWidth: 1,
    borderColor: COLORS.outlineVariant, padding: SIZES.spacing, marginBottom: 10,
  },
  recipeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  recipeName: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, flex: 1 },
  matchBadge: {
    backgroundColor: COLORS.primaryLight, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  matchText: { fontSize: 13, fontWeight: '800', color: COLORS.primaryDark },
  recipeDesc: { fontSize: 13, color: COLORS.onSurfaceVariant, marginBottom: 6 },
  recipeMeta: { fontSize: 12.5, color: COLORS.onSurfaceVariant },
  stepsBox: {
    marginTop: 10, backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radiusSm, padding: 10,
  },
  stepText: { fontSize: 13, color: COLORS.onSurfaceVariant, lineHeight: 19, marginBottom: 4 },
  shopButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  shopButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tagChip: {
    fontSize: 11, backgroundColor: COLORS.primaryLight, color: COLORS.primaryDark,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, fontWeight: '600',
  },
});
