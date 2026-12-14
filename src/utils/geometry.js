import { angleToSlopes } from './units'

const RAD = Math.PI / 180
const DEG = 180 / Math.PI
const EPS = 1e-9

function clampUnit(x) {
  return Math.max(-1, Math.min(1, x))
}

function buildRightSolution(a, b, c, A, B) {
  const area = 0.5 * a * b
  const perimeter = a + b + c
  const heightToC = c > EPS ? (a * b) / c : 0
  return {
    angleOnly: false,
    a,
    b,
    c,
    A,
    B,
    C: 90,
    area,
    perimeter,
    height: a,
    heightToC,
    slopes: angleToSlopes(A),
  }
}

/**
 * Solve Right Triangle (C = 90°).
 * inputs: { a, b, c, A, B } where sides are in meters (>0) and angles in degrees (0<ang<90).
 * Slope fields (%, ratio, pitch, drop) should be converted to angle A before calling.
 */
export function solveRightTriangle({ a, b, c, A, B }) {
  const hasA_side = Number.isFinite(a)
  const hasB_side = Number.isFinite(b)
  const hasC_side = Number.isFinite(c)
  const hasA_ang = Number.isFinite(A)
  const hasB_ang = Number.isFinite(B)

  if ((hasA_side && a <= 0) || (hasB_side && b <= 0) || (hasC_side && c <= 0)) {
    return { error: 'Les longueurs des côtés doivent être supérieures à 0.' }
  }
  if ((hasA_ang && (A <= 0 || A >= 90)) || (hasB_ang && (B <= 0 || B >= 90))) {
    return { error: 'En mode 90°, les angles A et B doivent être compris entre 0° et 90°.' }
  }

  const sideCount = (hasA_side ? 1 : 0) + (hasB_side ? 1 : 0) + (hasC_side ? 1 : 0)
  const angCount = (hasA_ang ? 1 : 0) + (hasB_ang ? 1 : 0)

  // Angle/Slope-only conversion mode (0 sides, 1 angle/slope)
  if (sideCount === 0 && angCount === 1) {
    const resolvedA = hasA_ang ? A : 90 - B
    const resolvedB = 90 - resolvedA
    return {
      solutions: [
        {
          angleOnly: true,
          a: NaN,
          b: NaN,
          c: NaN,
          A: resolvedA,
          B: resolvedB,
          C: 90,
          area: NaN,
          perimeter: NaN,
          height: NaN,
          heightToC: NaN,
          slopes: angleToSlopes(resolvedA),
        },
      ],
    }
  }

  if (sideCount === 0 && angCount >= 2) {
    return { error: 'Entrez au moins un côté avec un angle/pente, ou un seul angle/pente pour convertir.' }
  }
  if (sideCount + angCount < 2) {
    return { error: 'Entrez 2 valeurs (ou 1 angle/pente seul pour convertir).' }
  }
  if (sideCount + angCount > 2) {
    return { error: 'Trop de données verrouillées : gardez exactement 2 valeurs (utilisez × pour en libérer une).' }
  }

  // Case 1: 2 sides
  if (sideCount === 2) {
    if (hasA_side && hasB_side) {
      const hyp = Math.hypot(a, b)
      const angA = Math.atan2(a, b) * DEG
      return { solutions: [buildRightSolution(a, b, hyp, angA, 90 - angA)] }
    }
    if (hasA_side && hasC_side) {
      if (a >= c) return { error: "L'hypoténuse c doit être strictement plus grande que le côté a." }
      const sideB = Math.sqrt((c - a) * (c + a))
      const angA = Math.atan2(a, sideB) * DEG
      return { solutions: [buildRightSolution(a, sideB, c, angA, 90 - angA)] }
    }
    if (hasB_side && hasC_side) {
      if (b >= c) return { error: "L'hypoténuse c doit être strictement plus grande que le côté b." }
      const sideA = Math.sqrt((c - b) * (c + b))
      const angA = Math.atan2(sideA, b) * DEG
      return { solutions: [buildRightSolution(sideA, b, c, angA, 90 - angA)] }
    }
  }

  // Case 2: 1 side + 1 angle
  const resolvedA = hasA_ang ? A : 90 - B
  const resolvedB = 90 - resolvedA
  const radA = resolvedA * RAD

  if (hasA_side) {
    return { solutions: [buildRightSolution(a, a / Math.tan(radA), a / Math.sin(radA), resolvedA, resolvedB)] }
  }
  if (hasB_side) {
    return { solutions: [buildRightSolution(b * Math.tan(radA), b, b / Math.cos(radA), resolvedA, resolvedB)] }
  }
  if (hasC_side) {
    return { solutions: [buildRightSolution(c * Math.sin(radA), c * Math.cos(radA), c, resolvedA, resolvedB)] }
  }

  return { error: 'Combinaison de données impossible à résoudre.' }
}

function buildGeneralSolution(a, b, c, A, B, C) {
  const area = 0.5 * a * b * Math.sin(C * RAD)
  const perimeter = a + b + c
  const heightC = c > EPS ? (2 * area) / c : 0
  const heightA = a > EPS ? (2 * area) / a : 0
  const heightB = b > EPS ? (2 * area) / b : 0
  return {
    angleOnly: false,
    a,
    b,
    c,
    A,
    B,
    C,
    area,
    perimeter,
    height: heightC,
    heightA,
    heightB,
    heightC,
    slopes: null,
  }
}

/**
 * Côté-Angle-Côté numériquement stable (triangles très plats ou en aiguille).
 * x, y : côtés connus ; theta : angle compris entre eux (deg).
 * Retourne z (côté opposé à theta), angX (opposé à x) et angY (opposé à y).
 */
function solveSASStable(x, y, theta) {
  const t = theta * RAD
  const sinHalf = Math.sin(t / 2)
  // z² = (x − y)² + 4xy·sin²(θ/2)  — évite l'annulation de la loi des cosinus pour θ petit
  const z = Math.sqrt((x - y) * (x - y) + 4 * x * y * sinHalf * sinHalf)
  const angX = Math.atan2(x * Math.sin(t), y - x * Math.cos(t)) * DEG
  const angY = 180 - theta - angX
  return { z, angX, angY }
}

/** Angle opposé au côté a, par la formule de la demi-tangente (stable pour angles ~0° ou ~180°). */
function angleFromSides(a, b, c) {
  const s = (a + b + c) / 2
  const num = Math.max(0, (s - b) * (s - c))
  const den = Math.max(0, s * (s - a))
  return 2 * Math.atan2(Math.sqrt(num), Math.sqrt(den)) * DEG
}

/**
 * Solve General Triangle (SSS, SAS, ASA, AAS, SSA including ambiguous Δ² case).
 */
export function solveGeneralTriangle({ a, b, c, A, B, C }) {
  const has = {
    a: Number.isFinite(a),
    b: Number.isFinite(b),
    c: Number.isFinite(c),
    A: Number.isFinite(A),
    B: Number.isFinite(B),
    C: Number.isFinite(C),
  }

  if ((has.a && a <= 0) || (has.b && b <= 0) || (has.c && c <= 0)) {
    return { error: 'Les longueurs des côtés doivent être supérieures à 0.' }
  }
  if (
    (has.A && (A <= 0 || A >= 180)) ||
    (has.B && (B <= 0 || B >= 180)) ||
    (has.C && (C <= 0 || C >= 180))
  ) {
    return { error: 'Chaque angle doit être compris entre 0° et 180°.' }
  }

  const sideCount = (has.a ? 1 : 0) + (has.b ? 1 : 0) + (has.c ? 1 : 0)
  const angCount = (has.A ? 1 : 0) + (has.B ? 1 : 0) + (has.C ? 1 : 0)
  const total = sideCount + angCount

  if (total < 3) {
    return { error: 'En mode triangle quelconque, entrez 3 valeurs (dont au moins 1 côté).' }
  }
  if (total > 3) {
    return { error: 'Trop de données verrouillées : gardez exactement 3 valeurs (utilisez × pour en libérer).' }
  }
  if (sideCount === 0) {
    return { error: 'Entrez au moins un côté pour déterminer les dimensions du triangle.' }
  }

  // 1. SSS
  if (sideCount === 3) {
    const longest = Math.max(a, b, c)
    if (a + b + c - longest <= longest * (1 + 1e-12)) {
      return { error: 'Ces 3 côtés ne peuvent pas former un triangle (la somme de 2 côtés doit dépasser le 3e).' }
    }
    const angA = angleFromSides(a, b, c)
    const angB = angleFromSides(b, c, a)
    const angC = 180 - angA - angB
    return { solutions: [buildGeneralSolution(a, b, c, angA, angB, angC)] }
  }

  // 2. ASA / AAS (1 side + 2 angles)
  if (sideCount === 1 && angCount === 2) {
    let angA = A
    let angB = B
    let angC = C
    if (!has.A) angA = 180 - angB - angC
    if (!has.B) angB = 180 - angA - angC
    if (!has.C) angC = 180 - angA - angB

    if (angA <= EPS || angB <= EPS || angC <= EPS) {
      return { error: 'La somme des angles saisis doit être inférieure à 180°.' }
    }

    const ratio = has.a
      ? a / Math.sin(angA * RAD)
      : has.b
      ? b / Math.sin(angB * RAD)
      : c / Math.sin(angC * RAD)

    const sA = has.a ? a : ratio * Math.sin(angA * RAD)
    const sB = has.b ? b : ratio * Math.sin(angB * RAD)
    const sC = has.c ? c : ratio * Math.sin(angC * RAD)
    return { solutions: [buildGeneralSolution(sA, sB, sC, angA, angB, angC)] }
  }

  // 3. SAS or SSA (2 sides + 1 angle)
  if (sideCount === 2 && angCount === 1) {
    // SAS cases (angle compris entre les deux côtés)
    if (has.a && has.b && has.C) {
      const r = solveSASStable(a, b, C)
      return { solutions: [buildGeneralSolution(a, b, r.z, r.angX, r.angY, C)] }
    }
    if (has.b && has.c && has.A) {
      const r = solveSASStable(b, c, A)
      return { solutions: [buildGeneralSolution(r.z, b, c, A, r.angX, r.angY)] }
    }
    if (has.a && has.c && has.B) {
      const r = solveSASStable(a, c, B)
      return { solutions: [buildGeneralSolution(a, r.z, c, r.angX, B, r.angY)] }
    }

    // SSA cases (potentially ambiguous -> 1 or 2 solutions!)
    const solveSSA = (knownSide1, knownAng1, knownSide2, mapFn) => {
      const sinAng2 = (knownSide2 * Math.sin(knownAng1 * RAD)) / knownSide1
      if (sinAng2 > 1 + 1e-9) {
        return { error: "Triangle impossible : le côté opposé à l'angle est trop court pour fermer le triangle." }
      }
      // sin à 1e-10 près de 1 : cas limite (angle droit), une seule solution
      const clamped = sinAng2 >= 1 - 1e-10 ? 1 : sinAng2
      const ang2a = Math.asin(clamped) * DEG
      const ang2b = 180 - ang2a

      const candidates = [ang2a]
      if (Math.abs(ang2b - ang2a) > 1e-4) {
        candidates.push(ang2b)
      }

      const sols = []
      for (const ang2 of candidates) {
        const ang3 = 180 - knownAng1 - ang2
        if (ang3 > 1e-7 && ang2 > 1e-7) {
          const side3 = (knownSide1 * Math.sin(ang3 * RAD)) / Math.sin(knownAng1 * RAD)
          if (side3 > EPS) {
            sols.push(mapFn(knownSide1, knownSide2, side3, knownAng1, ang2, ang3))
          }
        }
      }

      if (sols.length === 0) {
        return { error: 'Aucune solution géométrique valide pour cette combinaison.' }
      }
      return { solutions: sols }
    }

    if (has.a && has.b && has.A) {
      return solveSSA(a, A, b, (s1, s2, s3, ag1, ag2, ag3) => buildGeneralSolution(s1, s2, s3, ag1, ag2, ag3))
    }
    if (has.a && has.b && has.B) {
      return solveSSA(b, B, a, (s1, s2, s3, ag1, ag2, ag3) => buildGeneralSolution(s2, s1, s3, ag2, ag1, ag3))
    }
    if (has.b && has.c && has.B) {
      return solveSSA(b, B, c, (s1, s2, s3, ag1, ag2, ag3) => buildGeneralSolution(s3, s1, s2, ag3, ag1, ag2))
    }
    if (has.b && has.c && has.C) {
      return solveSSA(c, C, b, (s1, s2, s3, ag1, ag2, ag3) => buildGeneralSolution(s3, s2, s1, ag3, ag2, ag1))
    }
    if (has.a && has.c && has.A) {
      return solveSSA(a, A, c, (s1, s2, s3, ag1, ag2, ag3) => buildGeneralSolution(s1, s3, s2, ag1, ag3, ag2))
    }
    if (has.a && has.c && has.C) {
      return solveSSA(c, C, a, (s1, s2, s3, ag1, ag2, ag3) => buildGeneralSolution(s2, s3, s1, ag2, ag3, ag1))
    }
  }

  return { error: 'Combinaison de données non reconnue.' }
}

/**
 * Elevation / Grade Level solver (all lengths in meters).
 */
export function solveElevationTarget({ startElevM, distM, tanSlope, direction = 1 }) {
  if (!Number.isFinite(startElevM) || !Number.isFinite(distM)) {
    return { error: "Veuillez remplir l'élévation de départ et la distance horizontale." }
  }
  if (!Number.isFinite(tanSlope)) {
    return { error: 'Pente invalide : entrez une valeur positive (un angle doit être inférieur à 90°).' }
  }
  if (distM <= 0) {
    return { error: 'La distance horizontale doit être supérieure à 0.' }
  }
  if (tanSlope < 0) {
    return { error: 'Entrez une pente positive et choisissez Montée (+) ou Descente (-).' }
  }
  const deltaH = distM * tanSlope * (direction >= 0 ? 1 : -1)
  const endElevM = startElevM + deltaH
  const inclinedM = Math.hypot(distM, deltaH)
  const angleDeg = Math.atan(tanSlope) * DEG
  return {
    startElevM,
    endElevM,
    deltaH,
    distM,
    inclinedM,
    angleDeg,
    slopes: angleDeg > 0 && angleDeg < 90 ? angleToSlopes(angleDeg) : null,
  }
}

export function solveElevationSlope({ startElevM, endElevM, distM }) {
  if (!Number.isFinite(startElevM) || !Number.isFinite(endElevM) || !Number.isFinite(distM)) {
    return { error: 'Veuillez remplir les deux élévations et la distance horizontale.' }
  }
  if (distM <= 0) {
    return { error: 'La distance horizontale doit être supérieure à 0.' }
  }
  const deltaH = endElevM - startElevM
  const absDelta = Math.abs(deltaH)
  const inclinedM = Math.hypot(distM, absDelta)
  const tanSlope = absDelta / distM
  const angleDeg = Math.atan(tanSlope) * DEG
  return {
    startElevM,
    endElevM,
    deltaH,
    distM,
    inclinedM,
    angleDeg,
    direction: deltaH >= 0 ? 1 : -1,
    slopes: angleDeg > 0 && angleDeg < 90 ? angleToSlopes(angleDeg) : null,
  }
}
