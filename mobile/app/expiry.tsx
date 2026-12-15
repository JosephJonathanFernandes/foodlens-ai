/**
 * Expiry Tracker Screen
 */
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  TextInput,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES } from '@/constants/theme';
import { api } from '@/services/api';
import { storage } from '@/services/storage';
import { useThemedStyles } from '@/services/theme';

export default function ExpiryScreen() {
  const router = useRouter();
  const styles = useThemedStyles(baseStyles);
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItem, setNewItem] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newExpiry, setNewExpiry] = useState('');

  useEffect(() => {
    const stored = storage.getItem('foodlens_user_id');
    if (stored) {
      setUserId(stored);
      loadItems();
    }
  }, []);

  const loadItems = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const items = await api.getExpiryItems(userId);
      setItems(items || []);
    } catch (e) {
      console.error('Load expiry error:', e);
    } finally {
      setLoading(false);
    }
  };

  const addItem = async () => {
    if (!newItem.trim() || !newExpiry || !userId) return;
    try {
      await api.addExpiryItem({
        user_id: userId,
        product_name: newItem.trim(),
        brand: newBrand.trim() || undefined,
        expiry_date: newExpiry,
      });
      setNewItem('');
      setNewBrand('');
      setNewExpiry('');
      loadItems();
    } catch (e) {
      Alert.alert('Error', 'Failed to add item.');
    }
  };

  const deleteItem = async (id: string) => {
    try {
      await api.deleteExpiryItem(id);
      loadItems();
    } catch (e) {
      console.error('Delete error:', e);
    }
  };

  const getDaysColor = (days: number | null | undefined) => {
    if (!days) return COLORS.onSurfaceVariant;
    if (days < 0) return COLORS.error;
    if (days <= 3) return COLORS.warning;
    if (days <= 7) return COLORS.accentWarm;
    return COLORS.onSurfaceVariant;
  };

  const getDaysText = (days: number | null | undefined) => {
    if (!days) return 'Unknown';
    if (days < 0) return 'Expired ' + Math.abs(days) + ' day' + (Math.abs(days) !== 1 ? 's' : '') + ' ago';
    if (days === 0) return 'Expires today!';
    if (days === 1) return 'Expires tomorrow';
    return 'Expires in ' + days + ' days';
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Link href="/">
            <Text style={styles.backText}>←</Text>
          </Link>
          <Text style={styles.headerTitle}>Expiry Tracker</Text>
        </View>

        <View style={styles.addCard}>
          <View style={styles.inputRow}>
            <View style={styles.inputField}>
              <TextInput
                style={styles.input}
                placeholder="Product name"
                value={newItem}
                onChangeText={setNewItem}
              />
            </View>
            <View style={styles.inputField}>
              <TextInput
                style={styles.input}
                placeholder="Brand (optional)"
                value={newBrand}
                onChangeText={setNewBrand}
              />
            </View>
            <View style={styles.inputField}>
              <TextInput
                style={styles.input}
                placeholder="Expiry date (YYYY-MM-DD)"
                value={newExpiry}
                onChangeText={setNewExpiry}
              />
            </View>
            <TouchableOpacity style={styles.addButton} onPress={() => {
              if (!newItem.trim() || !newExpiry || !userId) return;
              api.addExpiryItem({
                user_id: userId,
                product_name: newItem.trim(),
                brand: newBrand.trim() || undefined,
                expiry_date: newExpiry,
              }).then(() => {
                setNewItem('');
                setNewBrand('');
                setNewExpiry('');
                loadItems();
              }).catch(() => Alert.alert('Error', 'Failed to add item.'));
            }}>
              <Text style={styles.addButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.expiringCard}>
          <Text style={styles.expiringTitle}>⚠️ Expiring Soon</Text>
          <Text style={styles.expiringSubtitle}>
            Check items that need to be used soon.
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingState}>
            <Text style={styles.loadingText}>Loading items...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📦</Text>
            <Text style={styles.emptyTitle}>No expiry items</Text>
            <Text style={styles.emptySubtitle}>
              Add items manually or from a scanned product.
            </Text>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item }: { item: any }) => (
              <TouchableOpacity style={styles.itemCard} onPress={() => router.push(`/report?scan_id=${item.scan_id}`)}>
                <View style={styles.itemLeft}>
                  <Text style={styles.itemName}>{item.product_name}</Text>
                  {item.brand && <Text style={styles.itemBrand}>{item.brand}</Text>}
                </View>
                <View style={styles.itemRight}>
                  <View style={styles.dayBadge}>
                    <Text style={[styles.dayText, { color: getDaysColor(item.days_remaining) }]}>
                      {getDaysText(item.days_remaining)}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    deleteItem(item.id);
                  }}
                >
                  <Text style={styles.deleteText}>🗑️</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            )}
            contentContainerStyle={{ paddingBottom: SIZES.spacingLg }}
          />
        )}
      </ScrollView>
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.spacing,
    paddingTop: 8,
    marginBottom: 16,
  },
  backText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.onSurface,
  },
  addCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    marginBottom: SIZES.spacingLg,
    marginHorizontal: SIZES.spacing,
    padding: SIZES.spacing,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: SIZES.spacingSm,
  },
  inputField: {
    flex: 1,
  },
  input: {
    fontSize: 14,
    color: COLORS.onSurface,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    backgroundColor: COLORS.surfaceVariant,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  expiringCard: {
    backgroundColor: COLORS.warningLight,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.warning,
    padding: SIZES.spacing,
    marginHorizontal: SIZES.spacing,
    marginBottom: SIZES.spacingLg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  expiringTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.warning,
  },
  expiringSubtitle: {
    fontSize: 13,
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
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radiusLg,
    marginHorizontal: SIZES.spacing,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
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
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    marginBottom: 10,
    marginHorizontal: SIZES.spacing,
    padding: SIZES.spacing,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemLeft: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.onSurface,
  },
  itemBrand: {
    fontSize: 13,
    color: COLORS.onSurfaceVariant,
  },
  itemRight: {
    alignItems: 'center',
  },
  dayBadge: {
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dayText: {
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: 18,
  },
});
