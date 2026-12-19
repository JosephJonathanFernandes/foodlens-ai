/**
 * Barcode normalization and GS1 check-digit validation.
 */

const VALID_GTIN_LENGTHS = new Set([8, 12, 13, 14]);

export interface NormalizedBarcode {
  /** Cleaned digits-only barcode */
  code: string;
  /** True if length is 8/12/13/14 and GS1 check digit passes */
  isValidGtin: boolean;
  /** Equivalent UPC-A / EAN-13 lookup variants (primary first) */
  variants: string[];
}

export function isValidGtinCheckDigit(digits: string): boolean {
  if (!VALID_GTIN_LENGTHS.has(digits.length) || !/^\d+$/.test(digits)) {
    return false;
  }

  const payload = digits.slice(0, -1);
  const checkDigit = Number(digits[digits.length - 1]);

  let sum = 0;
  for (let i = 0; i < payload.length; i++) {
    const digit = Number(payload[payload.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }

  const expected = (10 - (sum % 10)) % 10;
  return checkDigit === expected;
}

/**
 * Canonical cache key form: NutriGraphAPI recommends keying the 24h cache on
 * UPC-12 so the same product scanned as UPC-A or EAN-13 shares one entry.
 */
export function canonicalBarcode(raw: string): string {
  const code = (raw ?? '').replace(/\D/g, '');
  if (!code) return '';
  if (code.length === 13 && code.startsWith('0')) return code.slice(1); // EAN-13 -> UPC-12
  if (code.length === 14 && code.startsWith('00')) return code.slice(2);
  if (code.length === 14 && code.startsWith('0')) return code.slice(1);
  return code;
}

export function normalizeBarcode(raw: string): NormalizedBarcode {
  const code = (raw ?? '').replace(/\D/g, '');
  const isValidGtin = isValidGtinCheckDigit(code);

  const variants = new Set<string>();
  if (code.length > 0) {
    variants.add(code);
    // 12-digit UPC-A <-> 13-digit EAN-13 equivalence
    if (code.length === 12) {
      variants.add(`0${code}`);
    } else if (code.length === 13 && code.startsWith('0')) {
      variants.add(code.slice(1));
    }
  }

  return {
    code,
    isValidGtin,
    variants: Array.from(variants),
  };
}
