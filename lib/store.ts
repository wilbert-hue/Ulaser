import { create } from 'zustand'
import type { FilterState, ComparisonData } from './types'
import type { ChartGroupId } from './chart-groups'
import { DEFAULT_CHART_GROUP } from './chart-groups'
import {
  defaultSegmentTypeForGeographies,
  getSelectableSegmentTypes,
  isGeoDimensionSegmentType,
  isGlobalOnlyGeographies,
} from './segment-geography'

interface DashboardStore {
  data: ComparisonData | null
  filteredData: any[] // Will hold filtered records
  filters: FilterState // Market analysis filters
  opportunityFilters: FilterState // Opportunity matrix filters (separate)
  isLoading: boolean
  error: string | null
  selectedChartGroup: ChartGroupId
  defaultFiltersLoaded: boolean // Track if default filters are loaded
  opportunityFiltersLoaded: boolean // Track if opportunity filters are loaded
  geographyFiltersBySegmentType: Record<string, string[]> // Store geography filters per segment type
  fromDashboardBuilder: boolean // Track if data came from dashboard builder
  dashboardBuilderFiles: { valueFile: File | null; volumeFile: File | null; projectName: string } | null
  intelligenceType: 'customer' | 'distributor' | null // Track which intelligence type is selected
  customerIntelligenceData: any[] | null // Store customer intelligence data
  distributorIntelligenceData: any[] | null // Store distributor intelligence data
  parentHeaders: { prop1: string; prop2: string; prop3: string } | null // Store parent headers for propositions
  rawIntelligenceData: { headers: string[]; rows: Record<string, any>[] } | null // Store raw Excel data as-is
  proposition2Data: { headers: string[]; rows: Record<string, any>[] } | null // Store Proposition 2 data
  proposition3Data: { headers: string[]; rows: Record<string, any>[] } | null // Store Proposition 3 data
  competitiveIntelligenceData: { headers: string[]; rows: Record<string, any>[] } | null // Store competitive intelligence CSV data
  dashboardName: string | null // Custom dashboard name
  currency: 'USD' | 'INR' // Currency preference
  
  // Actions
  setData: (data: ComparisonData) => void
  clearData: () => void // Clear all data and reset store for new market data
  updateFilters: (filters: Partial<FilterState>) => void
  updateOpportunityFilters: (filters: Partial<FilterState>) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  resetFilters: () => void
  resetOpportunityFilters: () => void
  setSelectedChartGroup: (groupId: ChartGroupId) => void
  loadDefaultFilters: () => void // Load default filters based on data
  loadDefaultOpportunityFilters: () => void // Load default opportunity filters
  saveGeographyFiltersForSegmentType: (segmentType: string, geographies: string[]) => void
  getGeographyFiltersForSegmentType: (segmentType: string) => string[] | undefined
  setDashboardBuilderContext: (files: { valueFile: File | null; volumeFile: File | null; projectName: string }) => void
  clearDashboardBuilderContext: () => void
  setIntelligenceType: (type: 'customer' | 'distributor' | null) => void
  setCustomerIntelligenceData: (data: any[]) => void
  setDistributorIntelligenceData: (data: any[]) => void
  setParentHeaders: (headers: { prop1: string; prop2: string; prop3: string } | null) => void
  setRawIntelligenceData: (data: { headers: string[]; rows: Record<string, any>[] } | null) => void
  setProposition2Data: (data: { headers: string[]; rows: Record<string, any>[] } | null) => void
  setProposition3Data: (data: { headers: string[]; rows: Record<string, any>[] } | null) => void
  setCompetitiveIntelligenceData: (data: { headers: string[]; rows: Record<string, any>[] } | null) => void
  setDashboardName: (name: string | null) => void
  setCurrency: (currency: 'USD' | 'INR') => void
}

// Helper function to check if data has B2B/B2C segmentation
export function hasB2BSegmentation(data: ComparisonData | null, segmentType: string): boolean {
  if (!data || !segmentType) return false
  const segmentDimension = data.dimensions.segments[segmentType]
  return !!(segmentDimension && (
    (segmentDimension.b2b_hierarchy && Object.keys(segmentDimension.b2b_hierarchy).length > 0) ||
    (segmentDimension.b2c_hierarchy && Object.keys(segmentDimension.b2c_hierarchy).length > 0) ||
    (segmentDimension.b2b_items && segmentDimension.b2b_items.length > 0) ||
    (segmentDimension.b2c_items && segmentDimension.b2c_items.length > 0)
  ))
}

// Helper function to get default filters based on data
function getDefaultFilters(data: ComparisonData | null): FilterState {
  if (!data) {
  return {
    geographies: [],
    segments: [],
    segmentType: '',
    yearRange: [2021, 2033],
    dataType: 'value',
    viewMode: 'segment-mode',
    businessType: undefined,
    aggregationLevel: null,
    showLevel1Totals: false,
  }
  }

  const startYear = data.metadata.start_year
  const baseYear = data.metadata.base_year
  const forecastYear = data.metadata.forecast_year

  const allGeoList = data.dimensions.geographies.all_geographies || []
  const firstGeography =
    allGeoList.find((g) => g !== 'Global') || allGeoList[0] || ''

  const firstSegmentType = defaultSegmentTypeForGeographies(
    data,
    firstGeography ? [firstGeography] : []
  )

  const segmentDimension = data.dimensions.segments[firstSegmentType]
  const firstSegments = segmentDimension?.items?.slice(0, 3) || []
  
  // Set default business type only if B2B/B2C exists
  let defaultBusinessType: 'B2B' | 'B2C' | undefined = undefined
  if (hasB2BSegmentation(data, firstSegmentType)) {
    defaultBusinessType = 'B2B'
  }

  return {
    geographies: firstGeography ? [firstGeography] : [],
    segments: firstSegments,
    segmentType: firstSegmentType,
    yearRange: [baseYear, Math.min(baseYear + 4, forecastYear)],
    dataType: 'value',
    viewMode: 'segment-mode',
    businessType: defaultBusinessType,
    aggregationLevel: null, // Automatic - determined by selected segments
    showLevel1Totals: false,
  }
}

// Helper function to get default opportunity matrix filters
// These are optimized for CAGR-based opportunity analysis
function getDefaultOpportunityFilters(data: ComparisonData | null): FilterState {
  if (!data) {
    return {
      geographies: [],
      segments: [],
      segmentType: '',
      yearRange: [2026, 2033], // Focus on forecast period for CAGR analysis
      dataType: 'value',
      viewMode: 'segment-mode',
      businessType: undefined,
      aggregationLevel: null, // Show all levels to see opportunities at different aggregation levels
      showLevel1Totals: false,
    }
  }

  const baseYear = data.metadata.base_year
  const forecastYear = data.metadata.forecast_year

  const allGeoList = data.dimensions.geographies.all_geographies || []
  const firstGeography =
    allGeoList.find((g) => g !== 'Global') || allGeoList[0] || ''

  const firstSegmentType = defaultSegmentTypeForGeographies(
    data,
    firstGeography ? [firstGeography] : []
  )
  
  // For opportunity matrix, don't pre-select segments - let user select them
  // This avoids issues where segments don't match the actual data structure
  // Empty segments array means "show all segments"
  const segments: string[] = []
  
  // Set default business type only if B2B/B2C exists
  let defaultBusinessType: 'B2B' | 'B2C' | undefined = undefined
  if (hasB2BSegmentation(data, firstSegmentType)) {
    defaultBusinessType = 'B2B'
  }

  return {
    geographies: firstGeography ? [firstGeography] : [],
    segments: segments, // Empty = show all segments (don't pre-filter)
    segmentType: firstSegmentType,
    yearRange: [baseYear, forecastYear], // Full forecast range for CAGR calculation
    dataType: 'value',
    viewMode: 'segment-mode',
    businessType: defaultBusinessType,
    aggregationLevel: null, // Automatic - determined by selected segments
    showLevel1Totals: false,
  }
}

/** Geography changes: reset geo-dimension pivots; keep product segment type when still valid under Global */
function geographyDrivenSegmentSync(
  data: ComparisonData | null,
  nextGeographies: string[],
  prevSegmentType: string,
  _geographiesWereUpdated: boolean,
): Partial<FilterState & { advancedSegments?: any[] }> | undefined {
  if (!data || nextGeographies.length === 0) return undefined

  const selectable = getSelectableSegmentTypes(data, nextGeographies)

  if (isGlobalOnlyGeographies(nextGeographies)) {
    if (selectable.length === 0) return undefined
    if (!prevSegmentType || !selectable.includes(prevSegmentType)) {
      return { segmentType: selectable[0], segments: [], advancedSegments: [] }
    }
    return undefined
  }

  if (prevSegmentType && isGeoDimensionSegmentType(prevSegmentType)) {
    return {
      segmentType: defaultSegmentTypeForGeographies(data, nextGeographies),
      segments: [],
      advancedSegments: [],
    }
  }
  return undefined
}

export const useDashboardStore = create<DashboardStore>((set, get) => ({
  data: null,
  filteredData: [],
  filters: getDefaultFilters(null),
  opportunityFilters: getDefaultOpportunityFilters(null),
  isLoading: false,
  error: null,
  selectedChartGroup: DEFAULT_CHART_GROUP,
  defaultFiltersLoaded: false,
  opportunityFiltersLoaded: false,
  geographyFiltersBySegmentType: {},
  fromDashboardBuilder: false,
  dashboardBuilderFiles: null,
  intelligenceType: null,
  customerIntelligenceData: null,
  distributorIntelligenceData: null,
  parentHeaders: null,
  rawIntelligenceData: null,
  proposition2Data: null,
  proposition3Data: null,
  competitiveIntelligenceData: null,
  dashboardName: null,
  currency: 'USD',
  
  setData: (data) => {
    const defaultFilters = getDefaultFilters(data)
    const defaultOpportunityFilters = getDefaultOpportunityFilters(data)
    
    // Preserve the current aggregation level when new data is uploaded
    // This allows users to keep their selected level when uploading new files
    const currentFilters = get().filters
    const preservedAggregationLevel = currentFilters?.aggregationLevel !== null 
      ? currentFilters.aggregationLevel 
      : defaultFilters.aggregationLevel
    
    set({ 
      data, 
      filteredData: [], // Clear filtered data when new data is set
      error: null,
      filters: {
        ...defaultFilters,
        aggregationLevel: preservedAggregationLevel // Preserve aggregation level
      },
      opportunityFilters: defaultOpportunityFilters,
      defaultFiltersLoaded: true,
      opportunityFiltersLoaded: true,
      geographyFiltersBySegmentType: {} // Clear geography filters for new market
    })
  },
  
  clearData: () => {
    console.log('🧹 Store: Clearing all data for new market')
    set({
      data: null,
      filteredData: [],
      filters: getDefaultFilters(null),
      opportunityFilters: getDefaultOpportunityFilters(null),
      error: null,
      defaultFiltersLoaded: false,
      opportunityFiltersLoaded: false,
      geographyFiltersBySegmentType: {},
      selectedChartGroup: DEFAULT_CHART_GROUP
    })
  },
  
  loadDefaultFilters: () => {
    console.log('🔧 Store: loadDefaultFilters called')
    const currentData = get().data
    if (currentData && !get().defaultFiltersLoaded) {
      const currentFilters = get().filters
      const defaultFilters = getDefaultFilters(currentData)
      // Preserve aggregationLevel if it was already set
      const preservedFilters = {
        ...defaultFilters,
        aggregationLevel: currentFilters.aggregationLevel !== null && currentFilters.aggregationLevel !== undefined 
          ? currentFilters.aggregationLevel 
          : defaultFilters.aggregationLevel
      }
      console.log('🔧 Store: loadDefaultFilters - preserving aggregationLevel:', preservedFilters.aggregationLevel)
      set({ 
        filters: preservedFilters,
        defaultFiltersLoaded: true
      })
    }
  },
  
  updateFilters: (newFilters) => {
    console.log('🔧 Store: updateFilters called with:', newFilters)
    set((state) => {
      let incoming: any = { ...newFilters }

      const tentativeGeoAfterVolume =
        incoming.geographies !== undefined
          ? incoming.geographies || []
          : state.filters.geographies

      // When switching to Volume, use a segment type that exists on volume rows (often only By Laser Type)
      if (incoming.dataType === 'volume' && state.filters.dataType !== 'volume') {
        const volumeRecords = state.data?.data.volume.geography_segment_matrix || []
        const volumeSegmentTypes = new Set(volumeRecords.map((r) => r.segment_type))
        const selectable = getSelectableSegmentTypes(state.data, tentativeGeoAfterVolume)
        let targetSegmentType = state.filters.segmentType

        const pickCompatible = (): string => {
          const fromSelectable = selectable.find((t) => volumeSegmentTypes.has(t))
          if (fromSelectable) return fromSelectable
          const firstVol = [...volumeSegmentTypes][0]
          return firstVol || targetSegmentType || selectable[0] || ''
        }

        if (!volumeSegmentTypes.has(targetSegmentType)) {
          targetSegmentType = pickCompatible()
        }

        console.log('🔧 Store: Switching to Volume - using segmentType:', targetSegmentType)
        incoming = {
          ...incoming,
          segmentType: targetSegmentType,
          segments: [],
          advancedSegments: [],
        }
      }

      const geoForSync =
        incoming.geographies !== undefined ? incoming.geographies || [] : state.filters.geographies
      const segmentTypeForGeoSync =
        incoming.segmentType !== undefined ? incoming.segmentType : state.filters.segmentType
      const geoSyncPatch = geographyDrivenSegmentSync(
        state.data,
        geoForSync,
        segmentTypeForGeoSync,
        incoming.geographies !== undefined,
      )
      if (geoSyncPatch) {
        incoming = { ...incoming, ...geoSyncPatch }
      }

      // If segmentType is changing, save current geographies and restore for new type
      if (incoming.segmentType !== undefined && incoming.segmentType !== state.filters.segmentType) {
        const oldSegmentType = state.filters.segmentType
        const newSegmentType = incoming.segmentType
        
        // Save current geography filters for the old segment type
        if (oldSegmentType && state.filters.geographies.length > 0) {
          state.geographyFiltersBySegmentType[oldSegmentType] = [...state.filters.geographies]
        }
        
        // Determine if we should clear or restore geographies for the new segment type
        const shouldClearGeographies = false // "By Region" is no longer a segment type
        const savedGeographies = state.geographyFiltersBySegmentType[newSegmentType]
        
        // Always keep the current geographies when switching segment types
        // The user expects geography selection to persist across segment type changes
        let newGeographies: string[] = []
        if (shouldClearGeographies) {
          newGeographies = []
        } else if (incoming.geographies !== undefined) {
          newGeographies = incoming.geographies || []
        } else {
          newGeographies = state.filters.geographies
        }
        
        // Preserve existing values - don't allow null/undefined to overwrite unless explicitly set
        const updatedFilters: FilterState = {
          ...state.filters,
          ...(incoming.aggregationLevel !== undefined && { aggregationLevel: incoming.aggregationLevel }),
          geographies: newGeographies,
          ...(incoming.segments !== undefined && { segments: incoming.segments || [] }),
          segmentType: newSegmentType,
          ...(incoming.yearRange !== undefined && { yearRange: incoming.yearRange || [2026, 2033] }),
          ...(incoming.dataType !== undefined && { dataType: incoming.dataType || 'value' }),
          ...(incoming.viewMode !== undefined && { viewMode: incoming.viewMode || 'segment-mode' }),
          ...(incoming.businessType !== undefined && { businessType: incoming.businessType }),
          ...((incoming as any).advancedSegments !== undefined && {
            advancedSegments: (incoming as any).advancedSegments || [],
          }),
          aggregationLevel:
            incoming.aggregationLevel !== undefined ? incoming.aggregationLevel : state.filters.aggregationLevel,
        }

        console.log('🔧 Store: Segment type changed, saved/restored geographies:', {
          oldSegmentType,
          newSegmentType,
          savedForOld: oldSegmentType ? state.geographyFiltersBySegmentType[oldSegmentType] : undefined,
          restoredForNew: newGeographies,
          shouldClear: shouldClearGeographies
        })
        
        return {
          filters: updatedFilters,
          geographyFiltersBySegmentType: { ...state.geographyFiltersBySegmentType }
        }
      }
      
      // Normal filter update (no segment type change)
      // If geographies are being updated, also save them for current segment type
      if (incoming.geographies !== undefined && state.filters.segmentType) {
        state.geographyFiltersBySegmentType[state.filters.segmentType] = [
          ...(incoming.geographies || []),
        ]
      }

      const updatedFilters: FilterState = {
        ...state.filters,
        ...(incoming.aggregationLevel !== undefined && { aggregationLevel: incoming.aggregationLevel }),
        ...(incoming.geographies !== undefined && { geographies: incoming.geographies || [] }),
        ...(incoming.segments !== undefined && { segments: incoming.segments || [] }),
        ...(incoming.segmentType !== undefined && { segmentType: incoming.segmentType || '' }),
        ...(incoming.yearRange !== undefined && { yearRange: incoming.yearRange || [2026, 2033] }),
        ...(incoming.dataType !== undefined && { dataType: incoming.dataType || 'value' }),
        ...(incoming.viewMode !== undefined && { viewMode: incoming.viewMode || 'segment-mode' }),
        ...(incoming.businessType !== undefined && { businessType: incoming.businessType }),
        ...((incoming as any).advancedSegments !== undefined && {
          advancedSegments: (incoming as any).advancedSegments || [],
        }),
        aggregationLevel:
          incoming.aggregationLevel !== undefined ? incoming.aggregationLevel : state.filters.aggregationLevel,
      }
      console.log('🔧 Store: Updated filters:', {
        ...updatedFilters,
        aggregationLevel: updatedFilters.aggregationLevel,
        advancedSegments: (updatedFilters as any).advancedSegments
      })
      return {
        filters: updatedFilters,
        geographyFiltersBySegmentType: { ...state.geographyFiltersBySegmentType }
      }
    })
  },
  
  saveGeographyFiltersForSegmentType: (segmentType: string, geographies: string[]) => {
    set((state) => ({
      geographyFiltersBySegmentType: {
        ...state.geographyFiltersBySegmentType,
        [segmentType]: [...geographies]
      }
    }))
  },
  
  getGeographyFiltersForSegmentType: (segmentType: string) => {
    return get().geographyFiltersBySegmentType[segmentType]
  },
  
  setDashboardBuilderContext: (files) => set({ 
    fromDashboardBuilder: true, 
    dashboardBuilderFiles: files 
  }),
  
  clearDashboardBuilderContext: () => set({ 
    fromDashboardBuilder: false, 
    dashboardBuilderFiles: null 
  }),
  
  setIntelligenceType: (type) => set({ intelligenceType: type }),
  
  setCustomerIntelligenceData: (data) => set({ customerIntelligenceData: data }),
  
  setDistributorIntelligenceData: (data) => set({ distributorIntelligenceData: data }),
  
  setParentHeaders: (headers) => set({ parentHeaders: headers }),
  
  setRawIntelligenceData: (data) => set({ rawIntelligenceData: data }),
  
  setProposition2Data: (data) => set({ proposition2Data: data }),
  
  setProposition3Data: (data) => set({ proposition3Data: data }),
  
  setCompetitiveIntelligenceData: (data) => set({ competitiveIntelligenceData: data }),
  
  setDashboardName: (name) => set({ dashboardName: name }),
  
  setCurrency: (currency) => set({ currency }),
  
  setLoading: (loading) => set({ isLoading: loading }),
  
  setError: (error) => set({ error, isLoading: false }),
  
  resetFilters: () => {
    console.log('🔧 Store: resetFilters called')
    const currentData = get().data
    const defaultFilters = getDefaultFilters(currentData)
    // Reset aggregationLevel to null when resetting
    set({ 
      filters: {
        ...defaultFilters,
        aggregationLevel: null // Explicitly reset to null on reset
      },
      defaultFiltersLoaded: true
    })
  },
  
  setSelectedChartGroup: (groupId) => {
    console.log('🔧 Store: setSelectedChartGroup called with:', groupId)
    set({ selectedChartGroup: groupId })
    // Load default opportunity filters when switching to opportunity matrix
    if (groupId === 'coherent-opportunity') {
      const currentData = get().data
      if (currentData) {
        const defaultOpportunityFilters = getDefaultOpportunityFilters(currentData)
        console.log('🔧 Store: Setting opportunity filters:', defaultOpportunityFilters)
        set({ 
          opportunityFilters: defaultOpportunityFilters,
          opportunityFiltersLoaded: true
        })
      } else {
        console.warn('🔧 Store: No data available when switching to opportunity matrix')
      }
    }
  },
  
  updateOpportunityFilters: (newFilters) => {
    set((state) => {
      let incoming: any = { ...newFilters }
      const geoForSync =
        incoming.geographies !== undefined ? incoming.geographies || [] : state.opportunityFilters.geographies
      const segmentTypeForGeoSync =
        incoming.segmentType !== undefined ? incoming.segmentType : state.opportunityFilters.segmentType
      const geoSyncPatch = geographyDrivenSegmentSync(
        state.data,
        geoForSync,
        segmentTypeForGeoSync,
        incoming.geographies !== undefined,
      )
      if (geoSyncPatch) incoming = { ...incoming, ...geoSyncPatch }

      const updatedFilters: FilterState = {
        ...state.opportunityFilters,
        ...(incoming.geographies !== undefined && { geographies: incoming.geographies || [] }),
        ...(incoming.segments !== undefined && { segments: incoming.segments || [] }),
        ...(incoming.segmentType !== undefined && { segmentType: incoming.segmentType || '' }),
        ...(incoming.yearRange !== undefined && { yearRange: incoming.yearRange || [2021, 2033] }),
        ...(incoming.dataType !== undefined && { dataType: incoming.dataType || 'value' }),
        ...(incoming.viewMode !== undefined && { viewMode: incoming.viewMode || 'segment-mode' }),
        ...(incoming.businessType !== undefined && { businessType: incoming.businessType }),
        ...(incoming.aggregationLevel !== undefined && { aggregationLevel: incoming.aggregationLevel }),
      }
      return { opportunityFilters: updatedFilters }
    })
  },
  
  resetOpportunityFilters: () => {
    const currentData = get().data
    const defaultOpportunityFilters = getDefaultOpportunityFilters(currentData)
    set({ 
      opportunityFilters: defaultOpportunityFilters,
      opportunityFiltersLoaded: true
    })
  },
  
  loadDefaultOpportunityFilters: () => {
    const currentData = get().data
    if (currentData && !get().opportunityFiltersLoaded) {
      const defaultOpportunityFilters = getDefaultOpportunityFilters(currentData)
      set({ 
        opportunityFilters: defaultOpportunityFilters,
        opportunityFiltersLoaded: true
      })
    }
  },
}))

