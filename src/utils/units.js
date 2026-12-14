export const LENGTH_UNITS = [
  { id: 'm', label: 'm', name: 'Mètres', toMeters: 1 },
  { id: 'cm', label: 'cm', name: 'Centimètres', toMeters: 0.01 },
  { id: 'mm', label: 'mm', name: 'Millimètres', toMeters: 0.001 },
  { id: 'pi', label: 'pi', name: 'Pieds (déc.)', toMeters: 0.3048 },
  { id: 'po', label: 'po', name: 'Pouces (déc.)', toMeters: 0.0254 },
  { id: 'pi-po', label: 'pi-po', name: 'Pieds-pouces (fract.)', toMeters: 0.3048 },
]

export const AREA_UNITS = [
  { id: 'm2', label: 'm²', name: 'Mètres carrés', toSqM: 1 },
  { id: 'pi2', label: 'pi²', name: 'Pieds carrés', toSqM: 0.09290304 },
  { id: 'po2', label: 'po²', name: 'Pouces carrés', toSqM: 0.00064516 },
  { id: 'acre', label: 'acres', name: 'Acres', toSqM: 4046.8564224 },
  { id: 'ha', label: 'ha', name: 'Hectares', toSqM: 10000 },
]

export const ANGLE_UNITS = [
  { id: 'deg', label: '°', name: 'Degrés décimaux' },
  { id: 'dms', label: 'DMS', name: 'Degrés, Min, Sec' },
  { id: 'rad', label: 'rad', name: 'Radians' },
  { id: 'grad', label: 'grad', name: 'Grades (gons)' },
]

export const DROP_UNITS = [
  { id: 'mm/m', label: 'mm/m', factor: 1000 },
  { id: 'cm/m', label: 'cm/m', factor: 100 },
  { id: 'po/pi', label: 'po/pi', factor: 12 },
]

export function gcd(a, b) {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  while (y) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

/** Trim, collapse whitespace (incl. espaces insécables) and turn decimal commas into points. */
export function normalizeNumberStr(str) {
  if (typeof str !== 'string') return String(str ?? '')
  return str.trim().replace(/\s+/g, ' ').replace(/,/g, '.')
}

/**
 * Normalise the many apostrophe / quote characters produced by mobile keyboards
 * (iOS « ponctuation intelligente », accent grave, prime…) and treat two apostrophes as
 * the inch mark: 14'' -> 14".
 */
export function normalizeQuotes(str) {
  return String(str ?? '')
    .replace(/[‘’‚′ʼ`´]/g, "'")
    .replace(/[“”„″«»]/g, '"')
    .replace(/''/g, '"')
}

/**
 * Format a numeric value cleanly in French (comma decimal),
 * trimming unnecessary trailing zeros unless fixed is true.
 */
export function formatNumber(val, precision = 2, { fixed = false } = {}) {
  if (val === null || val === undefined || !Number.isFinite(val)) return ''
  const p = Math.max(0, Math.min(6, precision))
  const rounded = Math.abs(val) < 1e-10 ? 0 : val
  let str = rounded.toFixed(p)
  if (/^-0(\.0+)?$/.test(str)) str = str.slice(1) // pas de « -0,000 »
  if (!fixed && p > 0) str = str.replace(/\.?0+$/, '')
  if (str === '-0') str = '0'
  return str.replace('.', ',')
}

/**
 * Number of decimals needed so that `val` keeps at least `minSig` significant digits,
 * never fewer than `precision` (setting) and never more than 6.
 * ex. 0,017455 at precision 2 -> 4 decimals -> « 0,0175 ».
 */
export function sigDecimals(val, precision = 2, minSig = 3) {
  if (!Number.isFinite(val) || val === 0) return precision
  const mag = Math.floor(Math.log10(Math.abs(val)))
  const needed = minSig - 1 - mag
  return Math.max(0, Math.min(6, Math.max(precision, needed)))
}

export function formatSig(val, precision = 2, minSig = 3) {
  return formatNumber(val, sigDecimals(val, precision, minSig))
}

/**
 * Parse a simple number, a fraction or a mixed number:
 * "3/8", "6 3/8", "6-3/8", "6.375", "6,375", "1 250,5" (séparateur de milliers espace).
 */
export function parseSimpleOrFraction(str) {
  const s = normalizeNumberStr(str)
  if (!s) return NaN

  // Mixed number: "6 3/8" or "6-3/8"
  const mixed = s.match(/^([+-]?\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/)
  if (mixed) {
    const whole = parseFloat(mixed[1])
    const num = parseFloat(mixed[2])
    const den = parseFloat(mixed[3])
    if (den === 0) return NaN
    const sign = s.startsWith('-') ? -1 : 1
    return sign * (Math.abs(whole) + num / den)
  }

  // Pure fraction: "3/8"
  const frac = s.match(/^([+-]?\d+)\s*\/\s*(\d+)$/)
  if (frac) {
    const num = parseFloat(frac[1])
    const den = parseFloat(frac[2])
    if (den === 0) return NaN
    return num / den
  }

  // Thousands separated by spaces: "1 250" or "1 250.5"
  if (/^[+-]?\d{1,3}( \d{3})+(\.\d+)?$/.test(s)) {
    return Number(s.replace(/ /g, ''))
  }

  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN
  const n = Number(s)
  return Number.isFinite(n) ? n : NaN
}

/**
 * Parse a feet-inches string into meters.
 * Avec symboles :
 *   14' 6 3/8"  |  14'6 3/8  |  14'-6 3/8"  |  14' - 6"  |  14'  |  6 3/8"  |  3/4"  |  14''(=14")
 * Sans symboles :
 *   "14 6 3/8" -> 14 pi 6 3/8 po      "14 6" -> 14 pi 6 po (pouces < 12)
 *   "6 3/8" / "6-3/8" / "3/4" -> pouces (une fraction désigne toujours des pouces)
 *   "14.5" / "14,5" -> pieds décimaux
 */
export function parseFeetInchesToMeters(raw) {
  const s = normalizeQuotes(normalizeNumberStr(raw)).trim()
  if (!s) return NaN

  const isNeg = s.startsWith('-')
  const body = isNeg ? s.slice(1).trim() : s.replace(/^\+/, '').trim()
  if (!body) return NaN

  let totalInches = NaN

  if (body.includes("'")) {
    const idx = body.indexOf("'")
    const ftPart = body.slice(0, idx).trim()
    const rest = body.slice(idx + 1)
    if (rest.includes("'")) return NaN
    // Le trait d'union après les pieds est un séparateur (14'-6"), jamais un signe moins.
    const inPart = rest.replace(/"\s*$/, '').trim().replace(/^-\s*/, '')
    if (inPart.includes('"') || inPart.startsWith('-')) return NaN
    const ft = ftPart ? parseSimpleOrFraction(ftPart) : 0
    const inc = inPart ? parseSimpleOrFraction(inPart) : 0
    if (!Number.isFinite(ft) || !Number.isFinite(inc) || ft < 0 || inc < 0) return NaN
    totalInches = ft * 12 + inc
  } else if (body.includes('"')) {
    const inPart = body.replace(/"\s*$/, '').trim()
    if (inPart.includes('"')) return NaN
    const inc = parseSimpleOrFraction(inPart)
    if (!Number.isFinite(inc) || inc < 0) return NaN
    totalInches = inc
  } else {
    const tokens = body.split(/\s+/)
    if (tokens.length === 1) {
      if (tokens[0].includes('/')) {
        // "3/4" ou "6-3/8" : pouces
        const inc = parseSimpleOrFraction(tokens[0])
        if (Number.isFinite(inc) && inc >= 0) totalInches = inc
      } else {
        const ft = parseSimpleOrFraction(tokens[0])
        if (Number.isFinite(ft) && ft >= 0) totalInches = ft * 12
      }
    } else if (tokens.length === 2) {
      if (tokens[1].includes('/')) {
        // "6 3/8" : pouces + fraction
        const inc = parseSimpleOrFraction(body)
        if (Number.isFinite(inc) && inc >= 0) totalInches = inc
      } else {
        const ft = parseSimpleOrFraction(tokens[0])
        const inc = parseSimpleOrFraction(tokens[1])
        if (Number.isFinite(ft) && Number.isFinite(inc) && ft >= 0 && inc >= 0 && inc < 12) {
          totalInches = ft * 12 + inc
        }
      }
    } else if (tokens.length === 3 && tokens[2].includes('/') && !tokens[1].includes('/')) {
      const ft = parseSimpleOrFraction(tokens[0])
      const inc = parseSimpleOrFraction(tokens[1])
      const frac = parseSimpleOrFraction(tokens[2])
      if ([ft, inc, frac].every(Number.isFinite) && ft >= 0 && inc >= 0 && inc < 12 && frac >= 0 && frac < 1) {
        totalInches = ft * 12 + inc + frac
      }
    }
  }

  if (!Number.isFinite(totalInches)) return NaN
  return (isNeg ? -1 : 1) * totalInches * 0.0254
}

/**
 * Parse any length input with its unit into meters.
 */
export function parseLengthToMeters(raw, unit = 'm') {
  if (raw === '' || raw === null || raw === undefined) return NaN
  if (unit === 'pi-po') {
    return parseFeetInchesToMeters(String(raw))
  }
  const val = parseSimpleOrFraction(String(raw))
  if (!Number.isFinite(val)) return NaN
  const def = LENGTH_UNITS.find((u) => u.id === unit) || LENGTH_UNITS[0]
  return val * def.toMeters
}

/**
 * Format meters to feet-inches-fraction (e.g. 14' 6 3/8")
 */
export function formatMetersToFeetInches(meters, denom = 16) {
  if (!Number.isFinite(meters)) return ''
  const totalInches = Math.abs(meters) / 0.0254
  const totalTicks = Math.round(totalInches * denom)
  const sign = meters < 0 && totalTicks > 0 ? '-' : ''

  const inchesWhole = Math.floor(totalTicks / denom)
  const remTicks = totalTicks % denom

  const feet = Math.floor(inchesWhole / 12)
  const inches = inchesWhole % 12

  let fracStr = ''
  if (remTicks > 0) {
    const g = gcd(remTicks, denom)
    fracStr = `${remTicks / g}/${denom / g}`
  }

  if (feet > 0) {
    if (!fracStr) return `${sign}${feet}' ${inches}"`
    return `${sign}${feet}' ${inches} ${fracStr}"`
  }

  if (inches === 0 && !fracStr) return `0"`
  if (!fracStr) return `${sign}${inches}"`
  if (inches === 0) return `${sign}${fracStr}"`
  return `${sign}${inches} ${fracStr}"`
}

/**
 * Format meters into any target unit.
 */
export function formatMeters(meters, unit = 'm', precision = 2, fracDenom = 16, opts = {}) {
  if (!Number.isFinite(meters)) return ''
  if (unit === 'pi-po') {
    return formatMetersToFeetInches(meters, fracDenom)
  }
  const def = LENGTH_UNITS.find((u) => u.id === unit) || LENGTH_UNITS[0]
  const val = meters / def.toMeters
  return formatNumber(val, precision, opts)
}

/** Unit suffix to append after a formatted length (pi-po already carries ' and "). */
export function unitSuffix(unit) {
  return unit === 'pi-po' ? '' : ` ${unit}`
}

/**
 * Convert square meters to target area unit.
 */
export function formatArea(sqMeters, unit = 'm2', precision = 2) {
  if (!Number.isFinite(sqMeters)) return ''
  const def = AREA_UNITS.find((u) => u.id === unit) || AREA_UNITS[0]
  return formatNumber(sqMeters / def.toSqM, precision)
}

export function parseAreaToSqM(raw, unit = 'm2') {
  const val = parseSimpleOrFraction(String(raw))
  if (!Number.isFinite(val)) return NaN
  const def = AREA_UNITS.find((u) => u.id === unit) || AREA_UNITS[0]
  return val * def.toSqM
}

/**
 * Parse angle input in deg, dms, rad, or grad into decimal degrees.
 * Le format DMS est détecté automatiquement (°, ', ", d) quel que soit le réglage.
 * En DMS, minutes et secondes doivent être < 60 (sinon NaN).
 */
export function parseAngleToDeg(raw, unit = 'deg') {
  const s = normalizeQuotes(normalizeNumberStr(String(raw ?? '')))
  if (!s) return NaN

  if (unit === 'dms' || /[°'"]|d/i.test(s)) {
    const isNeg = s.startsWith('-')
    const clean = s.replace(/^[+-]/, '').trim()
    if (/[^\d.\s°'"dmsDMS]/.test(clean)) return NaN
    const nums = clean.match(/\d+(?:\.\d+)?/g)
    if (!nums || nums.length === 0 || nums.length > 3) return NaN
    const d = Number(nums[0])
    const m = nums.length > 1 ? Number(nums[1]) : 0
    const sec = nums.length > 2 ? Number(nums[2]) : 0
    if (![d, m, sec].every(Number.isFinite)) return NaN
    if (m >= 60 || sec >= 60) return NaN
    // Une valeur décimale ne peut être suivie d'une sous-unité (ex. 6,5° 30')
    if ((nums.length > 1 && !Number.isInteger(d)) || (nums.length > 2 && !Number.isInteger(m))) return NaN
    const deg = d + m / 60 + sec / 3600
    return isNeg ? -deg : deg
  }

  const val = parseSimpleOrFraction(s)
  if (!Number.isFinite(val)) return NaN

  if (unit === 'rad') return (val * 180) / Math.PI
  if (unit === 'grad') return val * 0.9
  return val
}

/**
 * Format decimal degrees into DMS string: 6° 07' 12"
 */
export function formatDegToDMS(deg, secDecimals = 0) {
  if (!Number.isFinite(deg)) return ''
  const absDeg = Math.abs(deg)

  const scale = Math.pow(10, secDecimals)
  const totalSecUnits = Math.round(absDeg * 3600 * scale)
  const sign = deg < 0 && totalSecUnits > 0 ? '-' : ''

  const totalSec = Math.floor(totalSecUnits / scale)
  const secFrac = totalSecUnits % scale

  const d = Math.floor(totalSec / 3600)
  const remAfterD = totalSec % 3600
  const m = Math.floor(remAfterD / 60)
  const s = remAfterD % 60

  const mStr = String(m).padStart(2, '0')
  let sStr = String(s).padStart(2, '0')
  if (secDecimals > 0) {
    sStr += ',' + String(secFrac).padStart(secDecimals, '0')
  }
  return `${sign}${d}° ${mStr}' ${sStr}"`
}

/**
 * Format decimal degrees into selected angle unit.
 */
export function formatAngle(deg, unit = 'deg', precision = 2) {
  if (!Number.isFinite(deg)) return ''
  if (unit === 'dms') return formatDegToDMS(deg, precision >= 3 ? 1 : 0)
  if (unit === 'rad') return formatNumber((deg * Math.PI) / 180, Math.max(precision, 4))
  if (unit === 'grad') return formatNumber(deg * (10 / 9), precision)
  return formatNumber(deg, precision)
}

/** Suffix shown after a formatted angle. */
export function angleSuffix(unit) {
  if (unit === 'deg') return '°'
  if (unit === 'dms') return ''
  return ` ${unit}`
}

/**
 * Parse a ratio input like "9,33:1", "2:1", "1:10", or plain "9,33".
 * Returns tan(angle) = vertical / horizontal.
 * - Mode H:V : "2:1" = 2 horizontal pour 1 vertical.
 * - Mode V:H : "1:10" = 1 vertical pour 10 horizontal.
 * - Nombre seul : horizontal pour 1 vertical, dans les deux modes.
 */
export function parseRatioToTan(raw, ratioMode = 'HV') {
  const s = normalizeNumberStr(String(raw ?? ''))
  if (!s) return NaN

  if (s.includes(':')) {
    const parts = s.split(':').map((p) => parseSimpleOrFraction(p.trim()))
    if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return NaN
    if (parts[0] <= 0 || parts[1] <= 0) return NaN
    return ratioMode === 'HV' ? parts[1] / parts[0] : parts[0] / parts[1]
  }

  const n = parseSimpleOrFraction(s)
  if (!Number.isFinite(n) || n <= 0) return NaN
  return 1 / n
}

/** Ratio formatted with at least 3 significant digits (ex. 89° -> « 0,0175 : 1 »). */
export function formatRatioFromTan(tanVal, ratioMode = 'HV', precision = 2) {
  if (!Number.isFinite(tanVal) || tanVal <= 1e-9) return ''
  const numStr = formatSig(1 / tanVal, precision)
  return ratioMode === 'HV' ? `${numStr} : 1` : `1 : ${numStr}`
}

/**
 * Compute all slope representations from an angle in degrees (0 < deg < 90).
 */
export function angleToSlopes(deg) {
  if (!Number.isFinite(deg) || deg <= 0 || deg >= 90) return null
  const rad = (deg * Math.PI) / 180
  const tan = Math.tan(rad)
  const cos = Math.cos(rad)
  return {
    deg,
    rad,
    grad: deg * (10 / 9),
    dms: formatDegToDMS(deg, 0),
    pct: tan * 100,
    ratioRun: 1 / tan, // H per 1 V
    pitch12: tan * 12,
    dropMMM: tan * 1000,
    dropCMM: tan * 100,
    dropInFt: tan * 12,
    slopeFactor: 1 / cos,
    tan,
  }
}
