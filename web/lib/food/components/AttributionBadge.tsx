/**
 * AttributionBadge - renders the required data-source attribution.
 *
 * NutriGraphAPI ("Data by NutriGraphAPI") and Open Food Facts (ODbL) both
 * require attribution wherever their data is shown.
 */
import type { CSSProperties } from 'react';
import type { Attribution, FoodProduct, FoodSearchResponse } from '../types';

export interface AttributionBadgeProps {
  /** Attribution object, or a product / search response that carries one. */
  source: Attribution | FoodProduct | FoodSearchResponse;
  /** Optional style overrides. */
  style?: CSSProperties;
}

const BADGE_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  fontSize: 11,
  color: '#6b6b6b',
  textDecoration: 'none',
  padding: '2px 8px',
  borderRadius: 10,
  backgroundColor: '#f5f5f4',
};

function resolveAttribution(
  source: Attribution | FoodProduct | FoodSearchResponse
): Attribution {
  if ('attribution' in source && source.attribution) {
    return source.attribution;
  }
  return source as Attribution;
}

export function AttributionBadge({ source, style }: AttributionBadgeProps) {
  const attribution = resolveAttribution(source);

  return (
    <a
      href={attribution.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{ ...BADGE_STYLE, ...style }}
    >
      <span aria-hidden="true">ⓘ</span>
      {attribution.text}
    </a>
  );
}

export default AttributionBadge;
