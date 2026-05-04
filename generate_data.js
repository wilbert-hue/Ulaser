const fs = require('fs');
const path = require('path');

const years = [2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];

const regions = {
  'North America': ['U.S.', 'Canada'],
  Europe: ['U.K.', 'Germany', 'Italy', 'France', 'Spain', 'Russia', 'Rest of Europe'],
  'Asia Pacific': ['China', 'India', 'Japan', 'South Korea', 'ASEAN', 'Australia', 'Rest of Asia Pacific'],
  'Latin America': ['Brazil', 'Argentina', 'Mexico', 'Rest of Latin America'],
  'Middle East': ['GCC', 'Rest of Middle East'],
  Africa: ['South Africa', 'Rest of Africa'],
};

/** Top-level regions for Global "By Region" segment — flat leaves only */
const REGION_ROLLUPS = ['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East', 'Africa'];

/** Share templates: numbers at leaves are proportional weights (any scale). Objects branch. */
const segmentTemplates = {
  'By Laser Type': {
    'Solid-State Lasers': {
      'Nd:YAG': 22,
      'Yb:YAG': 24,
      'Tm:YAG': 14,
      'Er:YAG': 14,
      'Others (Ce:YAG, Ho:YAG, etc.)': 26,
    },
    'Fiber Lasers': {
      'Continuous Wave Fiber Lasers': 32,
      'Pulsed Fiber Lasers': 28,
      'Raman Fiber Lasers': 18,
      'SBC Fiber Arrays': 22,
    },
    'Gas Lasers': {
      'Chemical High-Energy Lasers': 22,
      'Excimer Lasers': 38,
      'Industrial Gas Lasers (CO2 etc.)': 40,
    },
    'Semiconductor Lasers': {
      'Semiconductor Lasers': 100,
    },
    'Other Laser Types': {
      'Other Laser Types': 100,
    },
  },
  'By Organ Type': {
    'By Mobility / Deployment Model': {
      'Fixed / Stationary': 55,
      Mobile: 45,
    },
    'By Component': {
      'Raw & Active Materials': {
        'YAG Crystals (Pure, Nd, Yb, Tm, Er)': 28,
        'Specialty Laser Glasses': 18,
        'Fiber Gain Media': 32,
        'Other Laser Crystals': 22,
      },
      'Optical Materials & Components': {
        'Sapphire Crystals': 28,
        'Infrared Windows & Optical Substrates': 42,
        'Large-Aperture Optics': 30,
      },
      'Pump Sources': {
        'Laser Diodes & Diode Arrays': 58,
        'Pump Modules': 42,
      },
      'Beam Control & Delivery Subsystems': {
        'Beam Control & Delivery Subsystems': 100,
      },
      'Thermal Management Subsystems': {
        'Thermal Management Subsystems': 100,
      },
      'Others (Power & Electronics Subsystems, etc.)': {
        'Others (Power & Electronics Subsystems, etc.)': 100,
      },
    },
  },
  'Application / Use Case': {
    'Defense & Security': {
      'Counter-UAS': 22,
      'Counter-RAM': 18,
      'Laser Guidance Systems': 20,
      'Defensive Countermeasures & DIRCM': 24,
      'Other Defense & Security Applications': 16,
    },
    'Industrial Manufacturing': {
      Cutting: 18,
      Welding: 20,
      Drilling: 10,
      'Surface Treatment & Hardening': 12,
      'Laser Cladding / DED': 10,
      'Marking & Engraving': 10,
      'Microprocessing & Precision Machining': 12,
      'Quality Control & Inspection': 8,
    },
    Medical: {
      'Surgical Lasers': 32,
      'Dental Surgery Lasers': 14,
      'Aesthetic Treatment Lasers': 28,
      'Diagnostic Imaging': 26,
    },
    'Sensing & Navigation': {
      'LiDAR & 3D Scanning': 38,
      'Doppler Vibrometry': 12,
      'Ring Laser Gyroscopes': 18,
      'Laser Altimeters': 14,
      'Other Sensing & Navigations': 18,
    },
    'Scientific & Research': {
      'Scientific & Research': 100,
    },
    'Others (Telecom, FSO, etc.)': {
      'Others (Telecom, FSO, etc.)': 100,
    },
  },
  'By End User': {
    'Industrial Manufacturing': {
      'Automotive & EV': 35,
      'Heavy Equipment & Metal Fabrication': 30,
      'Electronics & Semiconductor Manufacturing': 35,
    },
    Medical: {
      'Hospitals & Surgical Centers': 42,
      'Specialty Clinics': 26,
      'Medical Device Manufacturers': 32,
    },
    'Defense & Government': {
      'Armed Forces': 40,
      'Homeland Security & Border Defense': 18,
      'Defense Labs & R&D': 12,
      'Defense Contractors & Integrators': 30,
    },
    Aerospace: {
      'Commercial Aircraft': 42,
      'Space Launch & Satellite': 38,
      'Propulsion & Testing': 20,
    },
    Energy: {
      'Nuclear Fusion Programs': 22,
      'Oil & Gas Inspection & Processing': 78,
    },
    'Research Institutions': {
      'Research Institutions': 100,
    },
    'Others (Telecom & Photonics, etc.)': {
      'Others (Telecom & Photonics, etc.)': 100,
    },
  },
};

const regionBaseValues = {
  'North America': 118,
  Europe: 95,
  'Asia Pacific': 62,
  'Latin America': 22,
  'Middle East': 14,
  Africa: 12,
};

const countryShares = {
  'North America': { 'U.S.': 0.82, Canada: 0.18 },
  Europe: {
    'U.K.': 0.18,
    Germany: 0.22,
    Italy: 0.12,
    France: 0.16,
    Spain: 0.1,
    Russia: 0.08,
    'Rest of Europe': 0.14,
  },
  'Asia Pacific': {
    China: 0.28,
    India: 0.12,
    Japan: 0.25,
    'South Korea': 0.12,
    ASEAN: 0.1,
    Australia: 0.07,
    'Rest of Asia Pacific': 0.06,
  },
  'Latin America': {
    Brazil: 0.45,
    Argentina: 0.15,
    Mexico: 0.25,
    'Rest of Latin America': 0.15,
  },
  'Middle East': { GCC: 0.62, 'Rest of Middle East': 0.38 },
  Africa: { 'South Africa': 0.35, 'Rest of Africa': 0.65 },
};

const regionGrowthRates = {
  'North America': 0.11,
  Europe: 0.105,
  'Asia Pacific': 0.14,
  'Latin America': 0.12,
  'Middle East': 0.115,
  Africa: 0.108,
};

let seed = 42;
function seededRandom() {
  seed = (seed * 16807 + 0) % 2147483647;
  return (seed - 1) / 2147483646;
}

function addNoise(value, noiseLevel = 0.03) {
  return value * (1 + (seededRandom() - 0.5) * 2 * noiseLevel);
}

function roundTo1(val) {
  return Math.round(val * 10) / 10;
}

function roundToInt(val) {
  return Math.round(val);
}

function seriesFromGrowth(base2021, growthRate, roundFn, mult = 1) {
  const series = {};
  for (let i = 0; i < years.length; i++) {
    const yr = years[i];
    series[yr] = roundFn(addNoise(base2021 * Math.pow(1 + growthRate, i) * mult));
  }
  return series;
}

/** Sum two year-series objects */
function addSeries(a, b) {
  const o = {};
  years.forEach((y) => {
    o[y] = (a[y] || 0) + (b[y] || 0);
  });
  return o;
}

function extractYears(subtree) {
  const nk = Object.keys(subtree).find((kk) => /^\d{4}$/.test(kk));
  if (nk) {
    const s = {};
    years.forEach((y) => {
      s[y] = subtree[y] || 0;
    });
    return s;
  }
  let agg = {};
  Object.keys(subtree).forEach((k) => {
    if (/^\d{4}$/.test(k)) return;
    const c = subtree[k];
    if (c && typeof c === 'object' && typeof c[years[0]] === 'number') {
      agg = addSeries(agg, c);
    } else if (c && typeof c === 'object') {
      agg = addSeries(agg, extractYears(c));
    }
  });
  return agg;
}

/** Nested template → time-series tree + rolled-up year totals at each branch node */
function templateToNestedSeries(template, base2021, growthRate, roundFn) {
  function walk(branch, allocate, g) {
    if (branch === null || typeof branch !== 'object' || Array.isArray(branch)) {
      throw new Error('Invalid branch');
    }
    const ks = Object.keys(branch);
    if (ks.length === 0) return {};

    const allLeaves = ks.every((k) => typeof branch[k] === 'number');
    if (allLeaves) {
      const sum = ks.reduce((a, k) => a + branch[k], 0);
      const obj = {};
      ks.forEach((k) => {
        const frac = branch[k] / sum;
        const gi = g * (0.92 + seededRandom() * 0.14);
        obj[k] = seriesFromGrowth(allocate * frac, gi, roundFn, 1);
      });
      return obj;
    }

    const fracEach = 1 / ks.length;
    const obj = {};
    ks.forEach((k) => {
      const sub = branch[k];
      const allocateHere = allocate * fracEach;
      const gi = g * (0.95 + seededRandom() * 0.1);
      if (typeof sub === 'number') {
        throw new Error('Invalid template: number beside object');
      }
      obj[k] = walk(sub, allocateHere, gi);
      rollUpIntoParent(obj, k);
    });
    return obj;
  }

  function rollUpIntoParent(parentObj, childKey) {
    const subtree = parentObj[childKey];
    if (typeof subtree[years[0]] === 'number') return;

    let total = {};
    years.forEach((y) => {
      total[y] = 0;
    });

    Object.keys(subtree).forEach((ck) => {
      const cell = subtree[ck];
      if (cell && typeof cell[years[0]] === 'number') {
        total = addSeries(total, cell);
      } else if (cell && typeof cell === 'object') {
        rollUpIntoParent(subtree, ck);
        total = addSeries(total, extractYears(cell));
      }
    });

    Object.assign(subtree, total);
  }

  const out = walk(template, base2021, growthRate);
  Object.keys(out).forEach((k) => rollUpIntoParent(out, k));
  return out;
}

/** Global By Region shares (sum 1) across macro regions — matches REGION_ROLLUPS */
const GLOBAL_REGION_WEIGHTS = {
  'North America': 28,
  Europe: 24,
  'Asia Pacific': 22,
  'Latin America': 10,
  'Middle East': 9,
  Africa: 7,
};

function buildGlobalRegionSegment(totalBase2021, growthRate, roundFn) {
  const sum = REGION_ROLLUPS.reduce((a, r) => a + GLOBAL_REGION_WEIGHTS[r], 0);
  const out = {};
  REGION_ROLLUPS.forEach((r) => {
    const frac = GLOBAL_REGION_WEIGHTS[r] / sum;
    const g = growthRate * (0.95 + seededRandom() * 0.06);
    out[r] = seriesFromGrowth(totalBase2021 * frac, g, roundFn, 1);
  });
  return out;
}

function emptySkeleton(branch) {
  if (branch === null || typeof branch !== 'object') return {};
  if (typeof branch === 'number') return {};
  const o = {};
  Object.keys(branch).forEach((k) => {
    const sub = branch[k];
    o[k] = typeof sub === 'number' ? {} : emptySkeleton(sub);
  });
  return o;
}

function generateData(isVolume) {
  const roundFn = isVolume ? roundToInt : roundTo1;
  const mult = isVolume ? 620 : 1;

  const globalMarketBase = REGION_ROLLUPS.reduce((acc, rr) => acc + regionBaseValues[rr], 0) * mult;
  const globalGrowth =
    REGION_ROLLUPS.reduce((acc, rr) => acc + regionGrowthRates[rr], 0) / REGION_ROLLUPS.length;

  const data = {};

  seed = isVolume ? 9001 : 42;

  /** World-level cut (same scale as sum of regional markets) */
  data.Global = { 'By Country': {} };
  Object.keys(segmentTemplates).forEach((stype) => {
    data.Global[stype] = templateToNestedSeries(
      segmentTemplates[stype],
      globalMarketBase / 3.85,
      globalGrowth,
      roundFn
    );
  });
  data.Global['By Region'] = buildGlobalRegionSegment(globalMarketBase, globalGrowth, roundFn);

  for (const [regionName, countries] of Object.entries(regions)) {
    seed = regionName.charCodeAt(0) + (isVolume ? 101 : 0);
    const regionBase = regionBaseValues[regionName] * mult;
    const regionGrowth = regionGrowthRates[regionName];

    data[regionName] = {};

    Object.keys(segmentTemplates).forEach((stype) => {
      data[regionName][stype] = templateToNestedSeries(
        segmentTemplates[stype],
        regionBase / 3.8,
        regionGrowth,
        roundFn
      );
    });

    data[regionName]['By Country'] = {};
    countries.forEach((country) => {
      const cs = countryShares[regionName][country];
      const cGrowth = regionGrowth * (1 + (seededRandom() - 0.5) * 0.05);
      const cbase = regionBase * cs;

      seed = country.charCodeAt(0) * 31 + regionName.charCodeAt(2) + (isVolume ? 200 : 0);
      data[regionName]['By Country'][country] = seriesFromGrowth(cbase, cGrowth, roundFn, 1);
    });

    countries.forEach((country) => {
      const cs = countryShares[regionName][country];
      const countryBase = regionBase * cs;
      const countryGrowth = regionGrowth * (1 + (seededRandom() - 0.5) * 0.06);

      data[country] = {};
      seed = country.charCodeAt(0) * 11 + country.length + (isVolume ? 303 : 0);

      Object.keys(segmentTemplates).forEach((stype) => {
        data[country][stype] = templateToNestedSeries(
          segmentTemplates[stype],
          countryBase / 3.9,
          countryGrowth,
          roundFn
        );
      });

      data[country]['By Country'] = {};
      data[country]['By Country'][country] = seriesFromGrowth(countryBase, countryGrowth, roundFn, 1);
    });
  }

  return data;
}

function buildSegmentationAnalysis() {
  const g = {};

  Object.keys(segmentTemplates).forEach((stype) => {
    g[stype] = emptySkeleton(segmentTemplates[stype]);
  });

  g['By Region'] = {};
  REGION_ROLLUPS.forEach((r) => {
    g['By Region'][r] = {};
  });

  return { Global: g };
}

seed = 42;
const valueData = generateData(false);
seed = 7777;
const volumeData = generateData(true);

const outDir = path.join(__dirname, 'public', 'data');
fs.writeFileSync(path.join(outDir, 'value.json'), JSON.stringify(valueData, null, 2));
fs.writeFileSync(path.join(outDir, 'volume.json'), JSON.stringify(volumeData, null, 2));
fs.writeFileSync(path.join(outDir, 'segmentation_analysis.json'), JSON.stringify(buildSegmentationAnalysis(), null, 2));

console.log('Generated value.json, volume.json, segmentation_analysis.json');
