import type { ComparisonData } from './types'

/** True when geography selection is exclusively "Global" (worldwide rollup view). */
export function isGlobalOnlyGeographies(geographies: string[]): boolean {
  return geographies.length > 0 && geographies.every((g) => g === 'Global')
}

/** Segment types shown in dropdowns — only By Region when Global-only is selected. */
export function getSelectableSegmentTypes(
  data: ComparisonData | null,
  geographies: string[]
): string[] {
  if (!data?.dimensions?.segments) return []
  const all = Object.keys(data.dimensions.segments)
  if (isGlobalOnlyGeographies(geographies)) {
    return all.filter((t) => t === 'By Region')
  }
  return all.filter((t) => t !== 'By Region')
}

export function defaultSegmentTypeForGeographies(
  data: ComparisonData | null,
  geographies: string[]
): string {
  const selectable = getSelectableSegmentTypes(data, geographies)
  if (selectable.length > 0) return selectable[0]
  return Object.keys(data?.dimensions?.segments || {})[0] || ''
}
