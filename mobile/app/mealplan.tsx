/**
 * Weekly Meal Planner - plan recipes and generate a shopping list.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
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

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function mondayOfWeek(d: Date): Date {
  const copy = new Date(d);
  const day = copy.getDay(); // 0=Sun
  const diff = (day + 6) % 7; // days since Monday
  copy.setDate(copy.getDate() - diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default function MealPlanScreen() {
  const styles = useThemedStyles(baseStyles);
  const [userId, setUserId] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<Date>(mondayOfWeek(new Date()));
  const [week, setWeek] = useState<any>(null);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRecipe, setSelectedRecipe] = useState<any>(null);
  const [selectedDay, setSelectedDay] = useState(0);
  const [selectedMeal, setSelectedMeal] = useState('dinner');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const stored = storage.getItem('foodlens_user_id');
    if (stored) {
      setUserId(stored);
      loadAll(stored, weekStart);
    }
  }, []);

  useEffect(() => {
    if (userId) loadWeek(userId, weekStart);
  }, [weekStart]);

  const loadAll = async (id: string, ws: Date) => {
    setLoading(true);
    try {
      const [weekData, recipeList] = await Promise.all([
        api.getMealPlanWeek(id, isoDate(ws)),
        api.getPantryRecipes(id),
      ]);
      setWeek(weekData);
      setRecipes(recipeList || []);
    } catch (e) {
      console.error('Meal plan load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadWeek = async (id: string, ws: Date) => {
    try {
      const weekData = await api.getMealPlanWeek(id, isoDate(ws));
      setWeek(weekData);
    } catch (e) {
      console.error('Week load error:', e);
    }
  };

  const shiftWeek = (delta: number) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + delta * 7);
    setWeekStart(d);
  };

  const addEntry = async () => {
    if (!userId || !selectedRecipe) {
      Alert.alert('Pick a recipe', 'Choose a recipe to add first.');
      return;
    }
    const day = week?.days?.[selectedDay]?.date ?? isoDate(weekStart);
    try {
      await api.addMealPlanEntry({
        user_id: userId,
        plan_date: day,
        meal_type: selectedMeal,
        recipe_id: selectedRecipe.id,
        recipe_name: selectedRecipe.name,
      });
      setSelectedRecipe(null);
      loadWeek(userId, weekStart);
    } catch (e) {
      Alert.alert('Error', 'Failed to add meal.');
    }
  };

  const removeEntry = async (id: string) => {
    if (!userId) return;
    try {
      await api.deleteMealPlanEntry(id);
      loadWeek(userId, weekStart);
    } catch (e) {
      console.error('Delete meal error:', e);
    }
  };

  const generateShoppingList = async () => {
    if (!userId) return;
    setGenerating(true);
    try {
      const items = await api.getMealPlanShoppingList(userId, isoDate(weekStart));
      if (!items || items.length === 0) {
        Alert.alert('Nothing to add', 'Everything for this week is already in your pantry.');
        return;
      }
      for (const item of items) {
        await api.addShoppingItem({
          user_id: userId,
          product_name: item.name,
          quantity: item.quantity,
          unit: 'pcs',
        });
      }
      Alert.alert('Added to shopping list', `${items.length} ingredient(s) added.`);
    } catch (e) {
      Alert.alert('Error', 'Failed to generate shopping list.');
    } finally {
      setGenerating(false);
    }
  };

  const weekLabel = useMemo(() => {
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 6);
    return `${weekStart.toLocaleDateString()} – ${end.toLocaleDateString()}`;
  }, [weekStart]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>←</Text>
          </Link>
          <Text style={styles.headerTitle}>Meal Planner</Text>
        </View>

        {/* Week navigation */}
        <View style={styles.weekNav}>
          <TouchableOpacity style={styles.weekArrow} onPress={() => shiftWeek(-1)}>
            <Text style={styles.weekArrowText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.weekLabel}>{weekLabel}</Text>
          <TouchableOpacity style={styles.weekArrow} onPress={() => shiftWeek(1)}>
            <Text style={styles.weekArrowText}>›</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : (
          <>
            {/* Add a meal */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Add a meal</Text>

              <Text style={styles.subLabel}>Recipe</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {recipes.length === 0 ? (
                  <Text style={styles.hintText}>Add items to your pantry to get recipe ideas.</Text>
                ) : (
                  recipes.map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.chip, selectedRecipe?.id === r.id && styles.chipActive]}
                      onPress={() => setSelectedRecipe(r)}
                    >
                      <Text style={[styles.chipText, selectedRecipe?.id === r.id && styles.chipTextActive]}>
                        {r.name}
                      </Text>
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>

              <Text style={styles.subLabel}>Day</Text>
              <View style={styles.chipRowWrap}>
                {DAY_LABELS.map((d, i) => (
                  <TouchableOpacity
                    key={d}
                    style={[styles.dayChip, selectedDay === i && styles.chipActive]}
                    onPress={() => setSelectedDay(i)}
                  >
                    <Text style={[styles.chipText, selectedDay === i && styles.chipTextActive]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.subLabel}>Meal</Text>
              <View style={styles.chipRowWrap}>
                {MEALS.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.dayChip, selectedMeal === m && styles.chipActive]}
                    onPress={() => setSelectedMeal(m)}
                  >
                    <Text style={[styles.chipText, selectedMeal === m && styles.chipTextActive]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.addButton} onPress={addEntry}>
                <Text style={styles.addButtonText}>+ Add to plan</Text>
              </TouchableOpacity>
            </View>

            {/* Shopping list */}
            <TouchableOpacity
              style={[styles.shopButton, generating && styles.shopButtonDisabled]}
              onPress={generateShoppingList}
              disabled={generating}
            >
              <Text style={styles.shopButtonText}>
                {generating ? 'Generating…' : '🛒 Add week’s missing ingredients to shopping list'}
              </Text>
            </TouchableOpacity>

            {/* Week plan */}
            <Text style={styles.sectionTitle}>This week</Text>
            {(week?.days ?? []).map((day: any, i: number) => (
              <View key={i} style={styles.dayCard}>
                <Text style={styles.dayTitle}>
                  {DAY_LABELS[i]} · {day.date?.slice(5)}
                </Text>
                {day.entries.length === 0 ? (
                  <Text style={styles.emptyDay}>No meals planned</Text>
                ) : (
                  day.entries.map((entry: any) => (
                    <View key={entry.id} style={styles.entryRow}>
                      <View style={styles.mealBadge}>
                        <Text style={styles.mealBadgeText}>{entry.meal_type}</Text>
                      </View>
                      <Text style={styles.entryName}>{entry.recipe_name}</Text>
                      <TouchableOpacity onPress={() => removeEntry(entry.id)} style={styles.removeBtn}>
                        <Text style={styles.removeText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            ))}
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
    paddingTop: 8, marginBottom: 12,
  },
  backText: { color: COLORS.primaryDark, fontSize: 20, fontWeight: '800' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: COLORS.onSurface },
  weekNav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius, borderWidth: 1,
    borderColor: COLORS.outlineVariant, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 14,
  },
  weekArrow: { paddingHorizontal: 12, paddingVertical: 4 },
  weekArrowText: { fontSize: 24, color: COLORS.primary, fontWeight: '800' },
  weekLabel: { fontSize: 14, fontWeight: '700', color: COLORS.onSurface },
  card: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusLg, borderWidth: 1,
    borderColor: COLORS.outlineVariant, padding: SIZES.spacing, marginBottom: 14,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, marginBottom: 10 },
  subLabel: { fontSize: 12, fontWeight: '800', color: COLORS.onSurfaceVariant, marginTop: 6, marginBottom: 6, textTransform: 'uppercase' },
  chipRow: { gap: 8, paddingVertical: 2 },
  chipRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16,
    backgroundColor: COLORS.surfaceVariant, borderWidth: 1, borderColor: COLORS.outlineVariant,
  },
  dayChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12,
    backgroundColor: COLORS.surfaceVariant, borderWidth: 1, borderColor: COLORS.outlineVariant,
  },
  chipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: COLORS.onSurfaceVariant },
  chipTextActive: { color: COLORS.primaryDark, fontWeight: '800' },
  hintText: { fontSize: 13, color: COLORS.onSurfaceVariant, fontStyle: 'italic' },
  addButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.radius, paddingVertical: 12,
    alignItems: 'center', marginTop: 14,
  },
  addButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  shopButton: {
    backgroundColor: COLORS.primaryDark, borderRadius: SIZES.radius, paddingVertical: 14,
    alignItems: 'center', marginBottom: 18,
  },
  shopButtonDisabled: { opacity: 0.6 },
  shopButtonText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700', textAlign: 'center', paddingHorizontal: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, marginBottom: 8 },
  dayCard: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius, borderWidth: 1,
    borderColor: COLORS.outlineVariant, padding: 12, marginBottom: 8,
  },
  dayTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.primaryDark, marginBottom: 6 },
  emptyDay: { fontSize: 12.5, color: COLORS.onSurfaceVariant, fontStyle: 'italic' },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  mealBadge: {
    backgroundColor: COLORS.surfaceVariant, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2,
  },
  mealBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.onSurfaceVariant },
  entryName: { flex: 1, fontSize: 13.5, fontWeight: '600', color: COLORS.onSurface },
  removeBtn: { padding: 4 },
  removeText: { fontSize: 13, color: COLORS.error, fontWeight: '800' },
});
