import type { ComparisonData } from './types'

/** Segment types driven by geography hierarchy ("pivot geo") — pick regions in Geography, not here. */
const GEO_DIMENSION_SEGMENT_TYPES = ['By Region', 'By State', 'By Country'] as const

export function isGeoDimensionSegmentType(segmentType: string): boolean {
  return (GEO_DIMENSION_SEGMENT_TYPES as readonly string[]).includes(segmentType)
}

/** True when geography selection is exclusively "Global" (worldwide rollup view). */
export function isGlobalOnlyGeographies(geographies: string[]): boolean {
  return geographies.length > 0 && geographies.every((g) => g === 'Global')
}

/**
 * Product segment types for filters (Laser Type, Application, etc.).
 * Excludes geography-dimension segment types whether or not Geography is Global — volume/value
 * often use Global + By Laser Type; limiting Global-only to "By Region" hid real volume splits.
 */
export function getSelectableSegmentTypes(
  data: ComparisonData | null,
  _geographies: string[],
): string[] {
  if (!data?.dimensions?.segments) return []
  return Object.keys(data.dimensions.segments).filter((t) => !isGeoDimensionSegmentType(t))
}

export function defaultSegmentTypeForGeographies(
  data: ComparisonData | null,
  geographies: string[],
): string {
  const selectable = getSelectableSegmentTypes(data, geographies)
  if (selectable.length > 0) return selectable[0]
  return Object.keys(data?.dimensions?.segments || {})[0] || ''
}
