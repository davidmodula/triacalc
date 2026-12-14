/**
 * Conversion « texte saisi <-> valeur canonique » pour chaque champ du calculateur de triangle.
 * Valeur canonique : mètres (côtés), degrés (angles), tangente (champs de pente).
 * Sert à reconvertir une saisie quand l'utilisateur change d'unité, sans jamais
 * réinterpréter les chiffres dans la nouvelle unité.
 */
import {
  DROP_UNITS,
  parseLengthToMeters,
  formatMeters,
  parseAngleToDeg,
  formatAngle,
  parseRatioToTan,
  formatRatioFromTan,
  parseSimpleOrFraction,
  formatSig,
} from './units'

export const SIDE_KEYS = ['a', 'b', 'c']
export const ANGLE_KEYS = ['A', 'B', 'C']
export const SLOPE_KEYS = ['slopePct', 'slopeRatio', 'slopePitch', 'slopeDrop']

export const isSideKey = (k) => SIDE_KEYS.includes(k)
export const isAngleKey = (k) => ANGLE_KEYS.includes(k)
export const isSlopeKey = (k) => SLOPE_KEYS.includes(k)

export function dropFactor(dropUnit) {
  return (DROP_UNITS.find((d) => d.id === dropUnit) || DROP_UNITS[0]).factor
}

/**
 * ctx = { sideUnits, angleUnit, ratioMode, dropUnit }
 * Retourne { value } ou { error }.
 */
export function parseField(key, raw, ctx) {
  const str = String(raw ?? '').trim()
  if (isSideKey(key)) {
    const unit = ctx.sideUnits[key]
    const m = parseLengthToMeters(str, unit)
    if (!Number.isFinite(m)) {
      return {
        error:
          unit === 'pi-po'
            ? `Valeur invalide pour le côté ${key} (ex. 14' 6 3/8", 14 6 3/8 ou 3/4").`
            : `Valeur invalide pour le côté ${key}.`,
      }
    }
    return { value: m }
  }
  if (isAngleKey(key)) {
    const deg = parseAngleToDeg(str, ctx.angleUnit)
    if (!Number.isFinite(deg)) {
      const dmsLike = ctx.angleUnit === 'dms' || /[°'"’”]/.test(str)
      return {
        error: dmsLike
          ? `Valeur invalide pour l'angle ${key} (format 6° 07' 12", minutes et secondes < 60).`
          : `Valeur invalide pour l'angle ${key}.`,
      }
    }
    return { value: deg }
  }
  if (key === 'slopePct') {
    const v = parseSimpleOrFraction(str)
    if (!Number.isFinite(v) || v <= 0) return { error: 'Entrez une pente (%) supérieure à 0.' }
    return { value: v / 100 }
  }
  if (key === 'slopeRatio') {
    const t = parseRatioToTan(str, ctx.ratioMode)
    if (!Number.isFinite(t) || t <= 0) return { error: 'Ratio invalide (ex. 2:1 ou 9,33).' }
    return { value: t }
  }
  if (key === 'slopePitch') {
    const v = parseSimpleOrFraction(str)
    if (!Number.isFinite(v) || v <= 0) return { error: 'Pente de toit invalide (ex. 4 pour 4/12).' }
    return { value: v / 12 }
  }
  if (key === 'slopeDrop') {
    const v = parseSimpleOrFraction(str)
    if (!Number.isFinite(v) || v <= 0) return { error: 'Chute invalide (doit être supérieure à 0).' }
    return { value: v / dropFactor(ctx.dropUnit) }
  }
  return { error: 'Champ inconnu.' }
}

/**
 * Texte d'affichage d'une valeur canonique, avec une précision généreuse
 * (la valeur exacte reste épinglée en mémoire, ce texte ne sert qu'à l'affichage).
 * ctx = { sideUnits, angleUnit, ratioMode, dropUnit, fracDenom, precision }
 */
export function formatField(key, value, ctx) {
  if (!Number.isFinite(value)) return ''
  const p = Math.max(ctx.precision ?? 2, 4)
  if (isSideKey(key)) return formatMeters(value, ctx.sideUnits[key], p, ctx.fracDenom)
  if (isAngleKey(key)) return formatAngle(value, ctx.angleUnit, p)
  if (key === 'slopePct') return formatSig(value * 100, p, 5)
  if (key === 'slopeRatio') return formatRatioFromTan(value, ctx.ratioMode, p)
  if (key === 'slopePitch') return formatSig(value * 12, p, 5)
  if (key === 'slopeDrop') return formatSig(value * dropFactor(ctx.dropUnit), p, 5)
  return ''
}

/** tangente -> angle A (deg) */
export function tanToDeg(t) {
  return (Math.atan(t) * 180) / Math.PI
}
