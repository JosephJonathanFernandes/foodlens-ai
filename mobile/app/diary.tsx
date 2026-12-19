/**
 * Nutrition Diary - track daily intake against goals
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

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];

// One-tap goal presets (general guidance, not medical advice)
const GOAL_PRESETS: Record<string, { label: string; calories: number; sugar_g: number; sodium_mg: number }> = {
  general: { label: 'General', calories: 2000, sugar_g: 50, sodium_mg: 2300 },
  diabetes: { label: 'Diabetes', calories: 1800, sugar_g: 25, sodium_mg: 1500 },
  heart: { label: 'Heart', calories: 1900, sugar_g: 30, sodium_mg: 1500 },
  weight_loss: { label: 'Weight loss', calories: 1600, sugar_g: 25, sodium_mg: 2000 },
  athlete: { label: 'Athlete', calories: 2800, sugar_g: 60, sodium_mg: 3000 },
};

export default function DiaryScreen() {
  const styles = useThemedStyles(baseStyles);
  const [userId, setUserId] = useState<string | null>(null);
  const [entries, setEntries] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [weekly, setWeekly] = useState<any>(null);
  const [streak, setStreak] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [sugar, setSugar] = useState('');
  const [sodium, setSodium] = useState('');
  const [meal, setMeal] = useState('snack');
  const [editingGoals, setEditingGoals] = useState(false);
  const [goalCal, setGoalCal] = useState('');
  const [goalSugar, setGoalSugar] = useState('');
  const [goalSodium, setGoalSodium] = useState('');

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
      const [entriesData, summaryData, goals, weeklyData, streakData] = await Promise.all([
        api.getDiaryEntries(id),
        api.getDiarySummary(id),
        api.getDiaryGoals(id),
        api.getDiaryWeekly(id),
        api.getDiaryStreak(id),
      ]);
      setEntries(entriesData || []);
      setSummary(summaryData);
      setWeekly(weeklyData);
      setStreak(streakData);
      if (goals) {
        setGoalCal(goals.calories ? String(goals.calories) : '');
        setGoalSugar(goals.sugar_g ? String(goals.sugar_g) : '');
        setGoalSodium(goals.sodium_mg ? String(goals.sodium_mg) : '');
      }
    } catch (e) {
      console.error('Diary load error:', e);
    } finally {
      setLoading(false);
    }
  };

  const addEntry = async () => {
    if (!userId || !name.trim()) return;
    try {
      await api.addDiaryEntry({
        user_id: userId,
        product_name: name.trim(),
        meal_type: meal,
        calories: calories ? parseFloat(calories) : undefined,
        sugar_g: sugar ? parseFloat(sugar) : undefined,
        sodium_mg: sodium ? parseFloat(sodium) : undefined,
      });
      setName('');
      setCalories('');
      setSugar('');
      setSodium('');
      load(userId);
    } catch (e) {
      Alert.alert('Error', 'Failed to add entry.');
    }
  };

  const deleteEntry = async (id: string) => {
    try {
      await api.deleteDiaryEntry(id);
      if (userId) load(userId);
    } catch (e) {
      console.error('Delete entry error:', e);
    }
  };

  const saveGoals = async () => {
    if (!userId) return;
    try {
      await api.setDiaryGoals({
        user_id: userId,
        calories: goalCal ? parseFloat(goalCal) : undefined,
        sugar_g: goalSugar ? parseFloat(goalSugar) : undefined,
        sodium_mg: goalSodium ? parseFloat(goalSodium) : undefined,
      });
      setEditingGoals(false);
      load(userId);
    } catch (e) {
      Alert.alert('Error', 'Failed to save goals.');
    }
  };

  const pct = (nutrient: string): number | null => {
    const p = summary?.percent_of_goal?.[nutrient];
    return p === null || p === undefined ? null : p;
  };

  const ProgressBar = ({ label, nutrient, unit }: { label: string; nutrient: string; unit: string }) => {
    const total = summary?.totals?.[nutrient];
    const percent = pct(nutrient);
    const goal = summary?.goals?.[nutrient];
    if (total === null || total === undefined) return null;
    const clamped = percent !== null ? Math.min(percent, 100) : 0;
    const over = percent !== null && percent > 100;
    return (
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>{label}</Text>
          <Text style={styles.progressValue}>
            {Math.round(total)} {unit}
            {goal ? ` / ${Math.round(goal)}` : ''}
            {percent !== null ? `  (${percent}%)` : ''}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${clamped}%` },
              over && { backgroundColor: COLORS.error },
            ]}
          />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>←</Text>
          </Link>
          <Text style={styles.headerTitle}>Nutrition Diary</Text>
        </View>

        {streak && streak.streak > 0 && (
          <View style={styles.streakBanner}>
            <Text style={styles.streakText}>
              🔥 {streak.streak}-day streak{streak.has_entry_today ? ' · logged today!' : ' · log today to keep it!'}
            </Text>
          </View>
        )}

        {/* Today's summary */}
        {summary && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Today</Text>
              <TouchableOpacity onPress={() => setEditingGoals(!editingGoals)}>
                <Text style={styles.editLink}>{editingGoals ? 'Cancel' : 'Edit goals'}</Text>
              </TouchableOpacity>
            </View>

            {editingGoals ? (
              <View>
                <Text style={styles.presetLabel}>Quick presets</Text>
                <View style={styles.presetRow}>
                  {Object.entries(GOAL_PRESETS).map(([key, p]) => (
                    <TouchableOpacity
                      key={key}
                      style={styles.presetChip}
                      onPress={() => {
                        setGoalCal(String(p.calories));
                        setGoalSugar(String(p.sugar_g));
                        setGoalSodium(String(p.sodium_mg));
                      }}
                    >
                      <Text style={styles.presetChipText}>{p.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput style={styles.input} value={goalCal} onChangeText={setGoalCal} placeholder="Calorie goal (kcal)" keyboardType="numeric" />
                <TextInput style={styles.input} value={goalSugar} onChangeText={setGoalSugar} placeholder="Sugar goal (g)" keyboardType="numeric" />
                <TextInput style={styles.input} value={goalSodium} onChangeText={setGoalSodium} placeholder="Sodium goal (mg)" keyboardType="numeric" />
                <TouchableOpacity style={styles.saveGoalsButton} onPress={saveGoals}>
                  <Text style={styles.saveGoalsText}>Save goals</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <ProgressBar label="Calories" nutrient="calories" unit="kcal" />
                <ProgressBar label="Sugar" nutrient="sugar_g" unit="g" />
                <ProgressBar label="Sodium" nutrient="sodium_mg" unit="mg" />
                <ProgressBar label="Protein" nutrient="protein_g" unit="g" />
                <ProgressBar label="Fibre" nutrient="fibre_g" unit="g" />
                {!summary.goals && (
                  <Text style={styles.goalHint}>Set goals to track your daily progress.</Text>
                )}
              </>
            )}
          </View>
        )}

        {/* Weekly insights */}
        {weekly && weekly.days && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>This week</Text>
            <View style={styles.weekChart}>
              {weekly.days.map((day: any, i: number) => {
                const maxCal = Math.max(...weekly.days.map((d: any) => d.totals.calories), 1);
                const height = Math.max(4, (day.totals.calories / maxCal) * 70);
                return (
                  <View key={i} style={styles.weekBarCol}>
                    <View style={[styles.weekBar, { height }]} />
                    <Text style={styles.weekBarLabel}>{day.date.slice(8, 10)}</Text>
                  </View>
                );
              })}
            </View>
            {weekly.insights?.map((insight: string, i: number) => (
              <Text key={i} style={styles.insightText}>• {insight}</Text>
            ))}
            <View style={styles.weekAverages}>
              <Text style={styles.weekAvg}>Avg sugar: {weekly.average_sugar}g</Text>
              <Text style={styles.weekAvg}>Avg sodium: {weekly.average_sodium}mg</Text>
              <Text style={styles.weekAvg}>Avg protein: {weekly.average_protein}g</Text>
            </View>
          </View>
        )}

        {/* Add entry */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add food</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Food name (e.g., Oats)" />
          <View style={styles.mealRow}>
            {MEALS.map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.mealChip, meal === m && styles.mealChipActive]}
                onPress={() => setMeal(m)}
              >
                <Text style={[styles.mealText, meal === m && styles.mealTextActive]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.nutrientRow}>
            <TextInput style={[styles.input, styles.nutrientInput]} value={calories} onChangeText={setCalories} placeholder="kcal" keyboardType="numeric" />
            <TextInput style={[styles.input, styles.nutrientInput]} value={sugar} onChangeText={setSugar} placeholder="sugar g" keyboardType="numeric" />
            <TextInput style={[styles.input, styles.nutrientInput]} value={sodium} onChangeText={setSodium} placeholder="sodium mg" keyboardType="numeric" />
          </View>
          <TouchableOpacity style={styles.addButton} onPress={addEntry} disabled={!name.trim()}>
            <Text style={styles.addButtonText}>+ Add entry</Text>
          </TouchableOpacity>
        </View>

        {/* Entries */}
        <Text style={styles.sectionTitle}>Today's entries ({entries.length})</Text>
        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
        ) : entries.length === 0 ? (
          <Text style={styles.emptyText}>No entries yet. Add your first food above.</Text>
        ) : (
          entries.map((e) => (
            <View key={e.id} style={styles.entryCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.entryName}>{e.product_name}</Text>
                <Text style={styles.entryMeta}>
                  {e.meal_type} · {e.calories ? `${Math.round(e.calories)} kcal` : 'no kcal'}
                  {e.sugar_g ? ` · ${e.sugar_g}g sugar` : ''}
                  {e.sodium_mg ? ` · ${e.sodium_mg}mg sodium` : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => deleteEntry(e.id)} style={styles.deleteButton}>
                <Text style={styles.deleteText}>🗑️</Text>
              </TouchableOpacity>
            </View>
          ))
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
  card: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusLg,
    borderWidth: 1, borderColor: COLORS.outlineVariant, padding: SIZES.spacing, marginBottom: 14,
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, marginBottom: 8 },
  editLink: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },
  progressBlock: { marginBottom: 12 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  progressLabel: { fontSize: 13.5, fontWeight: '700', color: COLORS.onSurfaceVariant },
  progressValue: { fontSize: 12.5, color: COLORS.onSurfaceVariant },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: COLORS.surfaceVariant, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  goalHint: { fontSize: 12, color: COLORS.onSurfaceVariant, fontStyle: 'italic', marginTop: 4 },
  input: {
    fontSize: 14, color: COLORS.onSurface, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: SIZES.radiusSm, borderWidth: 1, borderColor: COLORS.outlineVariant,
    backgroundColor: COLORS.surfaceVariant, marginBottom: 8,
  },
  mealRow: { flexDirection: 'row', gap: 6, marginBottom: 8, flexWrap: 'wrap' },
  mealChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14,
    backgroundColor: COLORS.surfaceVariant, borderWidth: 1, borderColor: COLORS.outlineVariant,
  },
  mealChipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  mealText: { fontSize: 12, fontWeight: '600', color: COLORS.onSurfaceVariant },
  mealTextActive: { color: COLORS.primaryDark, fontWeight: '800' },
  nutrientRow: { flexDirection: 'row', gap: 8 },
  nutrientInput: { flex: 1 },
  addButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.radius, paddingVertical: 12,
    alignItems: 'center', marginTop: 4,
  },
  addButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  saveGoalsButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.radius, paddingVertical: 12,
    alignItems: 'center',
  },
  saveGoalsText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.onSurface, marginBottom: 8 },
  emptyText: { fontSize: 14, color: COLORS.onSurfaceVariant, textAlign: 'center', paddingVertical: 20 },
  entryCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: SIZES.radius, borderWidth: 1, borderColor: COLORS.outlineVariant,
    padding: SIZES.spacingSm, marginBottom: 8,
  },
  entryName: { fontSize: 14.5, fontWeight: '700', color: COLORS.onSurface },
  entryMeta: { fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 2 },
  deleteButton: { padding: 8 },
  deleteText: { fontSize: 16 },
  weekChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 90,
    marginBottom: 10,
    gap: 4,
  },
  weekBarCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  weekBar: {
    width: '70%',
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  weekBarLabel: { fontSize: 10, color: COLORS.onSurfaceVariant, marginTop: 4 },
  insightText: { fontSize: 13, color: COLORS.onSurfaceVariant, lineHeight: 19, marginBottom: 2 },
  streakBanner: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: SIZES.radius,
    paddingHorizontal: SIZES.spacing,
    paddingVertical: 10,
    marginBottom: 14,
  },
  streakText: { fontSize: 14, fontWeight: '800', color: COLORS.primaryDark },
  presetLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.onSurfaceVariant, marginBottom: 6 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
  },
  presetChipText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  weekAverages: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  weekAvg: {
    fontSize: 11.5,
    color: COLORS.onSurfaceVariant,
    backgroundColor: COLORS.surfaceVariant,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
});
