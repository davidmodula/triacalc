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

  // Validate positive values
  if ((hasA_side && a <= 0) || (hasB_side && b <= 0) || (hasC_side && c <= 0)) {
    return { error: 'Les longueurs des côtés doivent être supérieures à 0.' }
  }
  if ((hasA_ang && (A <= 0 || A >= 90)) || (hasB_ang && (B <= 0 || B >= 90))) {
    return { error: 'En mode 90°, les angles A et B doivent être compris entre 0° et 90°.' }
  }

  const sideCount = (hasA_side ? 1 : 0) + (hasB_side ? 1 : 0) + (hasC_side ? 1 : 0)
  const angCount = (hasA_ang ? 1 : 0) + (hasB_ang ? 1 : 0)

  // Special Angle/Slope-only conversion mode (0 sides, 1 angle/slope)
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

  if (angCount === 2) {
    return { error: 'Il faut au moins un côté connu pour calculer les dimensions du triangle.' }
  }

  // Case 1: 2 sides
  if (sideCount === 2) {
    if (hasA_side && hasB_side) {
      const hyp = Math.hypot(a, b)
      const angA = Math.atan2(a, b) * DEG
      const angB = 90 - angA
      return { solutions: [buildRightSolution(a, b, hyp, angA, angB)] }
    }
    if (hasA_side && hasC_side) {
      if (a >= c) return { error: "L'hypoténuse c doit être strictement plus grande que le côté a." }
      const sideB = Math.sqrt(c * c - a * a)
      const angA = Math.asin(clampUnit(a / c)) * DEG
      return { solutions: [buildRightSolution(a, sideB, c, angA, 90 - angA)] }
    }
    if (hasB_side && hasC_side) {
      if (b >= c) return { error: "L'hypoténuse c doit être strictement plus grande que le côté b." }
      const sideA = Math.sqrt(c * c - b * b)
      const angA = Math.acos(clampUnit(b / c)) * DEG
      return { solutions: [buildRightSolution(sideA, b, c, angA, 90 - angA)] }
    }
  }

  // Case 2: 1 side + 1 angle
  const resolvedA = hasA_ang ? A : 90 - B
  const resolvedB = 90 - resolvedA
  const radA = resolvedA * RAD

  if (hasA_side) {
    const sideB = a / Math.tan(radA)
    const sideC = a / Math.sin(radA)
    return { solutions: [buildRightSolution(a, sideB, sideC, resolvedA, resolvedB)] }
  }
  if (hasB_side) {
    const sideA = b * Math.tan(radA)
    const sideC = b / Math.cos(radA)
    return { solutions: [buildRightSolution(sideA, b, sideC, resolvedA, resolvedB)] }
  }
  if (hasC_side) {
    const sideA = c * Math.sin(radA)
    const sideB = c * Math.cos(radA)
    return { solutions: [buildRightSolution(sideA, sideB, c, resolvedA, resolvedB)] }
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
    if (a + b <= c + EPS || a + c <= b + EPS || b + c <= a + EPS) {
      return { error: 'Ces 3 côtés ne peuvent pas former un triangle (la somme de 2 côtés doit dépasser le 3e).' }
    }
    const angA = Math.acos(clampUnit((b * b + c * c - a * a) / (2 * b * c))) * DEG
    const angB = Math.acos(clampUnit((a * a + c * c - b * b) / (2 * a * c))) * DEG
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
    // SAS cases
    if (has.a && has.b && has.C) {
      const sC = Math.sqrt(Math.max(0, a * a + b * b - 2 * a * b * Math.cos(C * RAD)))
      const angA = Math.acos(clampUnit((b * b + sC * sC - a * a) / (2 * b * sC))) * DEG
      const angB = 180 - angA - C
      return { solutions: [buildGeneralSolution(a, b, sC, angA, angB, C)] }
    }
    if (has.b && has.c && has.A) {
      const sA = Math.sqrt(Math.max(0, b * b + c * c - 2 * b * c * Math.cos(A * RAD)))
      const angB = Math.acos(clampUnit((sA * sA + c * c - b * b) / (2 * sA * c))) * DEG
      const angC = 180 - A - angB
      return { solutions: [buildGeneralSolution(sA, b, c, A, angB, angC)] }
    }
    if (has.a && has.c && has.B) {
      const sB = Math.sqrt(Math.max(0, a * a + c * c - 2 * a * c * Math.cos(B * RAD)))
      const angA = Math.acos(clampUnit((sB * sB + c * c - a * a) / (2 * sB * c))) * DEG
      const angC = 180 - angA - B
      return { solutions: [buildGeneralSolution(a, sB, c, angA, B, angC)] }
    }

    // SSA cases (potentially ambiguous -> 1 or 2 solutions!)
    const solveSSA = (knownSide1, knownAng1, knownSide2, mapFn) => {
      const sinAng2 = (knownSide2 * Math.sin(knownAng1 * RAD)) / knownSide1
      if (sinAng2 > 1 + 1e-6) {
        return { error: 'Triangle impossible : le côté opposé à l\'angle est trop court pour fermer le triangle.' }
      }
      const clamped = Math.min(1, sinAng2)
      const ang2a = Math.asin(clamped) * DEG
      const ang2b = 180 - ang2a

      const candidates = [ang2a]
      if (Math.abs(ang2b - ang2a) > 1e-4) {
        candidates.push(ang2b)
      }

      const sols = []
      for (const ang2 of candidates) {
        const ang3 = 180 - knownAng1 - ang2
        if (ang3 > 1e-5 && ang2 > 1e-5) {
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
  if (!Number.isFinite(startElevM) || !Number.isFinite(distM) || !Number.isFinite(tanSlope)) {
    return { error: 'Veuillez remplir l’élévation de départ, la distance et la pente.' }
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
