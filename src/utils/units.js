export const LENGTH_UNITS = [
  { id: 'm', label: 'm', name: 'Mètres', toMeters: 1 },
  { id: 'cm', label: 'cm', name: 'Centimètres', toMeters: 0.01 },
  { id: 'mm', label: 'mm', name: 'Millimètres', toMeters: 0.001 },
  { id: 'pi', label: 'pi', name: 'Pieds (déc.)', toMeters: 0.3048 },
  { id: 'po', label: 'po', name: 'Pouces (déc.)', toMeters: 0.0254 },
  { id: 'pi-po', label: 'pi-po', name: "Pieds-pouces (1/16\")", toMeters: 0.3048 },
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

export function normalizeNumberStr(str) {
  if (typeof str !== 'string') return String(str ?? '')
  return str.trim().replace(/\s+/g, ' ').replace(/,/g, '.')
}

/**
 * Format a numeric value cleanly in French (comma decimal),
 * trimming unnecessary trailing zeros unless fixed is true.
 */
export function formatNumber(val, precision = 2, { fixed = false } = {}) {
  if (val === null || val === undefined || !Number.isFinite(val)) return ''
  const p = Math.max(0, Math.min(6, precision))
  const rounded = Math.abs(val) < 1e-10 ? 0 : val
  if (fixed) {
    return rounded.toFixed(p).replace('.', ',')
  }
  const fixedStr = rounded.toFixed(p)
  const trimmed = p > 0 ? fixedStr.replace(/\.?0+$/, '') : fixedStr
  const clean = trimmed === '-0' ? '0' : trimmed
  return clean.replace('.', ',')
}

/**
 * Parse a simple fraction or mixed number like "3/8", "6 3/8", "6-3/8", "6.375"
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
    const sign = whole < 0 || s.startsWith('-') ? -1 : 1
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

  const n = Number(s)
  return Number.isFinite(n) ? n : NaN
}

/**
 * Parse a feet-inches string into meters.
 * Supports:
 * - "14' 6 3/8\"" | "14'6 3/8" | "14' 6.5\"" | "14'6\""
 * - "14'" (feet only)
 * - "6 3/8\"" | "8.5\"" (inches only)
 * - "14 6 3/8" (feet inches fraction)
 * - "14 6" (feet inches)
 * - "14.5" (decimal feet fallback)
 */
export function parseFeetInchesToMeters(raw) {
  const s = normalizeNumberStr(raw)
    .replace(/[’′]/g, "'")
    .replace(/[”″]/g, '"')
    .trim()
  if (!s) return NaN

  const isNeg = s.startsWith('-')
  const body = isNeg ? s.slice(1).trim() : s.replace(/^\+/, '').trim()
  if (!body) return NaN

  let totalInches = NaN

  if (body.includes("'")) {
    const parts = body.split("'")
    const ftPart = parts[0].trim()
    const inPart = (parts[1] || '').replace(/"/g, '').trim()
    const ft = ftPart ? parseSimpleOrFraction(ftPart) : 0
    const inc = inPart ? parseSimpleOrFraction(inPart) : 0
    if (!Number.isFinite(ft) || !Number.isFinite(inc)) return NaN
    totalInches = ft * 12 + inc
  } else if (body.includes('"')) {
    const inPart = body.replace(/"/g, '').trim()
    const inc = parseSimpleOrFraction(inPart)
    if (!Number.isFinite(inc)) return NaN
    totalInches = inc
  } else {
    // Space separated: "14 6 3/8" or "14 6" or single number "14.5"
    const tokens = body.split(/\s+/)
    if (tokens.length === 3 && tokens[2].includes('/')) {
      const ft = Number(tokens[0])
      const inc = Number(tokens[1])
      const frac = parseSimpleOrFraction(tokens[2])
      if ([ft, inc, frac].every(Number.isFinite)) {
        totalInches = ft * 12 + inc + frac
      }
    } else if (tokens.length === 2 && !tokens[1].includes('/')) {
      const ft = Number(tokens[0])
      const inc = Number(tokens[1])
      if (Number.isFinite(ft) && Number.isFinite(inc)) {
        totalInches = ft * 12 + inc
      }
    } else {
      const ft = parseSimpleOrFraction(body)
      if (Number.isFinite(ft)) {
        totalInches = ft * 12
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
  const sign = meters < -1e-9 ? '-' : ''
  const totalInches = Math.abs(meters) / 0.0254
  let totalTicks = Math.round(totalInches * denom)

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
    if (inches === 0 && !fracStr) return `${sign}${feet}' 0"`
    if (!fracStr) return `${sign}${feet}' ${inches}"`
    if (inches === 0) return `${sign}${feet}' 0 ${fracStr}"`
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
 */
export function parseAngleToDeg(raw, unit = 'deg') {
  const s = normalizeNumberStr(String(raw ?? ''))
  if (!s) return NaN

  // Check if user entered explicit DMS format regardless of setting
  if (unit === 'dms' || /[°'"]|d/i.test(s)) {
    const isNeg = s.startsWith('-')
    const clean = s.replace(/^[+-]/, '').trim()
    // Extract numbers from DMS formats like "6° 07' 12\"", "6 7 12", "6d7m12s"
    const nums = clean.match(/\d+(?:\.\d+)?/g)
    if (!nums || nums.length === 0) return NaN
    const d = Number(nums[0]) || 0
    const m = Number(nums[1]) || 0
    const sec = Number(nums[2]) || 0
    const deg = d + m / 60 + sec / 3600
    return isNeg ? -deg : deg
  }

  const val = Number(s)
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
  const sign = deg < -1e-9 ? '-' : ''
  const absDeg = Math.abs(deg)

  const scale = Math.pow(10, secDecimals)
  let totalSecUnits = Math.round(absDeg * 3600 * scale)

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

/**
 * Parse a ratio input like "9,33:1", "2:1", "1:10", or plain "9,33".
 * Returns tan(angle) = vertical / horizontal.
 */
export function parseRatioToTan(raw, ratioMode = 'HV') {
  const s = normalizeNumberStr(String(raw ?? ''))
  if (!s) return NaN

  if (s.includes(':')) {
    const parts = s.split(':').map((p) => Number(p.trim()))
    if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return NaN
    if (parts[0] <= 0 || parts[1] <= 0) return NaN
    // HV mode: left is H, right is V -> tan = V / H
    // VH mode: left is V, right is H -> tan = V / H
    return ratioMode === 'HV' ? parts[1] / parts[0] : parts[0] / parts[1]
  }

  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) return NaN
  // In HV mode ("X : 1"), n is horizontal run per 1 vertical -> tan = 1 / n
  // In VH mode ("1 : X"), n is horizontal run per 1 vertical -> tan = 1 / n
  return 1 / n
}

export function formatRatioFromTan(tanVal, ratioMode = 'HV', precision = 2) {
  if (!Number.isFinite(tanVal) || tanVal <= 1e-9) return ''
  const runPerUnitRise = 1 / tanVal
  const numStr = formatNumber(runPerUnitRise, precision)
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

export function nextUnitInList(list, currentId) {
  const idx = list.findIndex((item) => item.id === currentId)
  return list[(idx + 1) % list.length].id
}
