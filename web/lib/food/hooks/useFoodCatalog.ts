'use client';

/**
 * useFoodCatalog - client hook for barcode lookup and product search.
 *
 * Calls the app's own route handlers (/api/food/*) so the NutriGraphAPI key
 * stays on the server. Use it from a client component.
 */
import { useCallback, useState } from 'react';
import type { FoodProduct, FoodSearchResponse } from '../types';

export interface UseFoodCatalogResult {
  product: FoodProduct | null;
  search: FoodSearchResponse | null;
  loading: boolean;
  error: string | null;
  lookupBarcode: (code: string) => Promise<FoodProduct | null>;
  searchProducts: (query: string, limit?: number) => Promise<FoodSearchResponse | null>;
  reset: () => void;
}

export function useFoodCatalog(): UseFoodCatalogResult {
  const [product, setProduct] = useState<FoodProduct | null>(null);
  const [search, setSearch] = useState<FoodSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupBarcode = useCallback(async (code: string): Promise<FoodProduct | null> => {
    const barcode = code?.trim();
    if (!barcode) return null;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/food/barcode/${encodeURIComponent(barcode)}`);
      if (res.status === 404) {
        setProduct(null);
        setError('Product not found');
        return null;
      }
      if (!res.ok) {
        throw new Error(`Lookup failed (${res.status})`);
      }
      const data = (await res.json()) as FoodProduct;
      setProduct(data);
      return data;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Lookup failed';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const searchProducts = useCallback(
    async (query: string, limit = 15): Promise<FoodSearchResponse | null> => {
      const q = query?.trim();
      if (q.length < 2) {
        setError('Enter at least 2 characters');
        return null;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/food/search?q=${encodeURIComponent(q)}&limit=${limit}`);
        if (!res.ok) {
          throw new Error(`Search failed (${res.status})`);
        }
        const data = (await res.json()) as FoodSearchResponse;
        setSearch(data);
        return data;
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Search failed';
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const reset = useCallback(() => {
    setProduct(null);
    setSearch(null);
    setError(null);
    setLoading(false);
  }, []);

  return { product, search, loading, error, lookupBarcode, searchProducts, reset };
}
