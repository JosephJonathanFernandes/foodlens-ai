import { describe, expect, it } from 'vitest';
import { isValidGtinCheckDigit, normalizeBarcode } from '../lib/food/barcode';

describe('normalizeBarcode', () => {
  it('strips spaces, hyphens and other non-digits', () => {
    expect(normalizeBarcode(' 400-638 1333931 ').code).toBe('4006381333931');
  });

  it('returns empty code and no variants for empty input', () => {
    const r = normalizeBarcode('');
    expect(r.code).toBe('');
    expect(r.variants).toEqual([]);
    expect(r.isValidGtin).toBe(false);
  });

  it('accepts a valid EAN-13 check digit', () => {
    const r = normalizeBarcode('4006381333931');
    expect(r.isValidGtin).toBe(true);
  });

  it('accepts a valid UPC-A (12-digit) check digit', () => {
    const r = normalizeBarcode('036000291452');
    expect(r.isValidGtin).toBe(true);
  });

  it('accepts a valid EAN-8 check digit', () => {
    const r = normalizeBarcode('96385074');
    expect(r.isValidGtin).toBe(true);
  });

  it('rejects an invalid check digit', () => {
    expect(isValidGtinCheckDigit('4006381333930')).toBe(false);
    expect(normalizeBarcode('4006381333930').isValidGtin).toBe(false);
  });

  it('rejects unsupported lengths', () => {
    expect(isValidGtinCheckDigit('12345')).toBe(false);
  });

  it('adds the EAN-13 variant for a 12-digit UPC-A', () => {
    const r = normalizeBarcode('036000291452');
    expect(r.variants).toEqual(['036000291452', '0036000291452']);
  });

  it('adds the UPC-A variant for a 13-digit EAN-13 starting with 0', () => {
    const r = normalizeBarcode('0036000291452');
    expect(r.variants[0]).toBe('0036000291452');
    expect(r.variants).toContain('036000291452');
  });
});
