/**
 * Shopping List Screen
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
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SIZES } from '@/constants/theme';
import { api } from '@/services/api';
import { storage } from '@/services/storage';
import { useThemedStyles } from '@/services/theme';

export default function ShoppingScreen() {
  const styles = useThemedStyles(baseStyles);
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState('');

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
      const items = await api.getShoppingItems(userId);
      setItems(items || []);
    } catch (e) {
      console.error('Load shopping error:', e);
    } finally {
      setLoading(false);
    }
  };

  const addItem = async () => {
    if (!newItem.trim() || !userId) return;
    setAdding(true);
    try {
      await api.addShoppingItem({
        user_id: userId,
        product_name: newItem.trim(),
        quantity: 1,
        unit: 'pcs',
      });
      setNewItem('');
      loadItems();
    } catch (e) {
      Alert.alert('Error', 'Failed to add item.');
    } finally {
      setAdding(false);
    }
  };

  const toggleItem = async (id: string) => {
    try {
      await api.toggleShoppingItem(id);
      loadItems();
    } catch (e) {
      console.error('Toggle error:', e);
    }
  };

  const deleteItem = async (id: string) => {
    try {
      await api.deleteShoppingItem(id);
      loadItems();
    } catch (e) {
      console.error('Delete error:', e);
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
          <Text style={styles.headerTitle}>Shopping List</Text>
        </View>

        <View style={styles.addCard}>
          <View style={styles.inputRow}>
            <View style={styles.inputWrapper}>
              <TextInput
                value={newItem}
                onChangeText={setNewItem}
                placeholder="Add item (e.g., Milk, Bread)"
                style={styles.input}
              />
            </View>
            <TouchableOpacity style={styles.addButton} onPress={addItem} disabled={adding || !newItem.trim() || !userId}>
              <Text style={styles.addButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingState}>
            <Text style={styles.loadingText}>Loading items...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🛒</Text>
            <Text style={styles.emptyTitle}>Your shopping list is empty</Text>
            <Text style={styles.emptySubtitle}>
              Add items manually or scan a product to add its ingredients.
            </Text>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item }: { item: any }) => (
              <TouchableOpacity style={styles.itemCard} onPress={() => toggleItem(item.id)}>
                <View style={styles.itemCheckbox}>
                  <Text style={[styles.itemCheckboxText, item.purchased && styles.itemCheckboxChecked]}>
                    {item.purchased ? '✓' : '○'}
                  </Text>
                </View>
                <View style={styles.itemInfo}>
                  <Text style={[
                    styles.itemName,
                    item.purchased && styles.itemNamePurchased,
                  ]}>
                    {item.product_name}
                  </Text>
                  <View style={styles.itemMeta}>
                    {item.brand && (
                      <Text style={styles.itemMetaText}>{item.brand}</Text>
                    )}
                    {item.quantity && (
                      <Text style={styles.itemMetaText}>
                        {item.quantity} {item.unit || ''}
                      </Text>
                    )}
                    {item.priority && (
                      <Text style={[styles.itemMetaText, styles.itemPriority]}>
                        {item.priority}
                      </Text>
                    )}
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
  inputWrapper: {
    flex: 1,
  },
  input: {
    fontSize: 16,
    color: COLORS.onSurface,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    backgroundColor: COLORS.surfaceVariant,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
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
    marginBottom: 12,
    marginHorizontal: SIZES.spacing,
    padding: SIZES.spacing,
    overflow: 'hidden',
  },
  itemCheckbox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SIZES.spacingSm,
  },
  itemCheckboxText: {
    fontSize: 14,
    color: COLORS.primary,
  },
  itemCheckboxChecked: {
    color: '#FFFFFF',
    backgroundColor: COLORS.primary,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.onSurface,
    marginBottom: 4,
  },
  itemNamePurchased: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.onSurfaceVariant,
    textDecorationLine: 'line-through',
  },
  itemMeta: {
    flexDirection: 'row',
    gap: 8,
  },
  itemMetaText: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
  },
  itemPriority: {
    fontSize: 12,
    color: COLORS.primary,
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
