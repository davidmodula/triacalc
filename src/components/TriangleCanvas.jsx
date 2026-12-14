import React, { useState } from 'react'
import { formatMeters, formatAngle, formatSig, unitSuffix, angleSuffix } from '../utils/units'

// Repère SVG (le dessin s'adapte à la largeur ; ~0,88 px par unité sur un écran de 360 px)
const W = 380
const H = 240
const TOP_RESERVED = 38 // zone occupée par les badges HTML en haut à gauche/droite
const PILL_H = 22
const FONT = 12
const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

// Mesure réelle du texte (repli sur une estimation hors navigateur)
let measureCtx = null
function textWidth(text, weight) {
  try {
    if (!measureCtx && typeof document !== 'undefined') {
      measureCtx = document.createElement('canvas').getContext('2d')
    }
    if (measureCtx) {
      measureCtx.font = `${weight} ${FONT}px ${FONT_FAMILY}`
      return measureCtx.measureText(text).width
    }
  } catch {
    // ignore
  }
  return text.length * FONT * 0.6
}

/**
 * Arc SVG de l'angle au sommet V, entre les rayons V->P1 et V->P2
 */
function buildAngleArc(V, P1, P2, radius) {
  const a1 = Math.atan2(P1.y - V.y, P1.x - V.x)
  const a2 = Math.atan2(P2.y - V.y, P2.x - V.x)
  let diff = a2 - a1
  while (diff <= -Math.PI) diff += 2 * Math.PI
  while (diff > Math.PI) diff -= 2 * Math.PI

  const startX = V.x + radius * Math.cos(a1)
  const startY = V.y + radius * Math.sin(a1)
  const endX = V.x + radius * Math.cos(a1 + diff)
  const endY = V.y + radius * Math.sin(a1 + diff)
  const sweep = diff >= 0 ? 1 : 0
  return `M ${startX.toFixed(1)} ${startY.toFixed(1)} A ${radius} ${radius} 0 0 ${sweep} ${endX.toFixed(1)} ${endY.toFixed(1)}`
}

const dist = (P, Q) => Math.hypot(P.x - Q.x, P.y - Q.y)

/**
 * Écarte les étiquettes qui se chevauchent puis les ramène dans le cadre.
 */
function resolveOverlaps(items) {
  const gap = 3
  const bound = (it) => {
    it.x = clamp(it.x, it.w / 2 + 2, W - it.w / 2 - 2)
    it.y = clamp(it.y, TOP_RESERVED + it.h / 2, H - it.h / 2 - 2)
  }
  items.forEach(bound)
  for (let iter = 0; iter < 60; iter++) {
    let moved = false
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const A = items[i]
        const B = items[j]
        const ox = (A.w + B.w) / 2 + gap - Math.abs(A.x - B.x)
        const oy = (A.h + B.h) / 2 + gap - Math.abs(A.y - B.y)
        if (ox > 0 && oy > 0) {
          moved = true
          if (oy <= ox) {
            const s = A.y <= B.y ? -1 : 1
            A.y += (s * oy) / 2
            B.y -= (s * oy) / 2
          } else {
            const s = A.x <= B.x ? -1 : 1
            A.x += (s * ox) / 2
            B.x -= (s * ox) / 2
          }
          bound(A)
          bound(B)
        }
      }
    }
    if (!moved) break
  }
  return items
}

export default function TriangleCanvas({
  isRightMode,
  solution,
  sideUnits,
  settings,
  orientation = 0, // 0: C en bas à droite, 1: C en bas à gauche, 2: C en haut à droite, 3: C en haut à gauche
  activeField,
  onSelectField,
  isDark,
}) {
  const [trueScale, setTrueScale] = useState(false)

  const hasFullSolution = solution && !solution.angleOnly && Number.isFinite(solution.a)
  const hasAngleOnly = solution && solution.angleOnly && Number.isFinite(solution.A)

  const sideText = (key) => {
    if (!hasFullSolution) return key
    const u = sideUnits[key] || 'm'
    const val = formatMeters(solution[key], u, settings.precision, settings.fracDenom)
    return `${key} = ${val}${unitSuffix(u)}`
  }

  const angleText = (key) => {
    if (isRightMode && key === 'C') return '90°'
    if (!solution || !Number.isFinite(solution[key])) return key
    const val = formatAngle(solution[key], settings.angleUnit, settings.precision)
    return `${key} = ${val}${angleSuffix(settings.angleUnit)}`
  }

  const colors = {
    grid: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)',
    fill: isDark ? 'rgba(30, 58, 138, 0.24)' : 'rgba(14, 165, 233, 0.10)',
    a: isDark ? '#34D399' : '#047857',
    b: isDark ? '#38BDF8' : '#0369A1',
    c: isDark ? '#F59E0B' : '#B45309',
    angle: isDark ? '#C084FC' : '#6D28D9',
    height: isDark ? '#94A3B8' : '#475569',
    pillBg: isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.96)',
    pillBorder: isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.18)',
    nodeBg: isDark ? '#0B1221' : '#FFFFFF',
  }

  const cx = W / 2
  const cy = TOP_RESERVED + (H - TOP_RESERVED) / 2

  let ptA, ptB, ptC
  let isAdapted = false
  let footH = null

  if (isRightMode) {
    // -------------------- TRIANGLE RECTANGLE --------------------
    const rawAngleDeg = hasFullSolution || hasAngleOnly ? solution.A : 32
    let drawAngleDeg = rawAngleDeg
    if (!trueScale && (rawAngleDeg < 18 || rawAngleDeg > 72)) {
      drawAngleDeg = clamp(rawAngleDeg, 18, 72)
      isAdapted = hasFullSolution || hasAngleOnly
    } else if (trueScale) {
      drawAngleDeg = clamp(rawAngleDeg, 2.5, 87.5)
    }

    const rad = (drawAngleDeg * Math.PI) / 180
    // Marge réservée aux étiquettes du côté horizontal (cote b + angles A et C)
    const LABEL_MARGIN = 48
    const maxBoxW = 210
    const maxBoxH = H - TOP_RESERVED - 2 * LABEL_MARGIN + 8

    let drawW = Math.cos(rad)
    let drawH = Math.sin(rad)
    const scale = Math.min(maxBoxW / drawW, maxBoxH / drawH)
    drawW = Math.max(12, drawW * scale)
    drawH = Math.max(8, drawH * scale)

    const flipH = orientation === 1 || orientation === 3
    const flipV = orientation === 2 || orientation === 3

    // Le côté horizontal (b) laisse toujours la même place à ses étiquettes, en haut comme en bas
    const left = cx - drawW / 2
    const right = cx + drawW / 2
    const top = flipV ? TOP_RESERVED + LABEL_MARGIN - 4 : H - LABEL_MARGIN - drawH
    const bottom = top + drawH

    // C = angle droit, a = côté vertical (B–C), b = côté horizontal (A–C)
    ptC = { x: flipH ? left : right, y: flipV ? top : bottom }
    ptA = { x: flipH ? right : left, y: flipV ? top : bottom }
    ptB = { x: flipH ? left : right, y: flipV ? bottom : top }
  } else {
    // -------------------- TRIANGLE QUELCONQUE --------------------
    let sA = 10
    let sB = 10
    let sC = 11
    let angA = 56.6
    if (hasFullSolution) {
      sA = solution.a
      sB = solution.b
      sC = solution.c
      angA = solution.A
    }

    const rawA = { x: 0, y: 0 }
    const rawB = { x: sC, y: 0 }
    const rawC = {
      x: sB * Math.cos((angA * Math.PI) / 180),
      y: sB * Math.sin((angA * Math.PI) / 180),
    }

    const spanX0 = Math.max(Math.max(rawA.x, rawB.x, rawC.x) - Math.min(rawA.x, rawB.x, rawC.x), 1e-6)
    if (!trueScale && hasFullSolution && rawC.y / spanX0 < 0.22) {
      rawC.y = spanX0 * 0.28
      isAdapted = true
    }

    const minX = Math.min(rawA.x, rawB.x, rawC.x)
    const maxX = Math.max(rawA.x, rawB.x, rawC.x)
    const widthRaw = Math.max(maxX - minX, 1e-6)
    const heightRaw = Math.max(rawC.y, 1e-6)

    const maxBoxW = 220
    const maxBoxH = 116
    const scale = Math.min(maxBoxW / widthRaw, maxBoxH / heightRaw)

    const drawnW = widthRaw * scale
    const drawnH = heightRaw * scale
    const offsetX = (W - drawnW) / 2 - minX * scale
    const baseY = cy + drawnH / 2

    ptA = { x: offsetX + rawA.x * scale, y: baseY }
    ptB = { x: offsetX + rawB.x * scale, y: baseY }
    ptC = { x: offsetX + rawC.x * scale, y: baseY - rawC.y * scale }
    footH = { x: ptC.x, y: baseY }
  }

  const centroid = {
    x: (ptA.x + ptB.x + ptC.x) / 3,
    y: (ptA.y + ptB.y + ptC.y) / 3,
  }

  // Position d'une étiquette de côté : à l'extérieur, décalée selon sa taille réelle
  function sideLabelPos(P1, P2, w, h, base = 8) {
    const mx = (P1.x + P2.x) / 2
    const my = (P1.y + P2.y) / 2
    const dx = P2.x - P1.x
    const dy = P2.y - P1.y
    const len = Math.hypot(dx, dy) || 1
    let nx = -dy / len
    let ny = dx / len
    if (nx * (mx - centroid.x) + ny * (my - centroid.y) < 0) {
      nx = -nx
      ny = -ny
    }
    const d = base + Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2)
    return { x: mx + nx * d, y: my + ny * d }
  }

  function vertexLabelPos(V, w, h, base = 10) {
    const vx = V.x - centroid.x
    const vy = V.y - centroid.y
    const len = Math.hypot(vx, vy) || 1
    const ux = vx / len
    const uy = vy / len
    const d = base + Math.abs(ux) * (w / 2) + Math.abs(uy) * (h / 2)
    return { x: V.x + ux * d, y: V.y + uy * d }
  }

  // ---------- Étiquettes ----------
  const labels = [
    { key: 'a', text: sideText('a'), color: colors.a, bold: true, side: [ptB, ptC] },
    { key: 'b', text: sideText('b'), color: colors.b, bold: true, side: [ptA, ptC] },
    { key: 'c', text: sideText('c'), color: colors.c, bold: true, side: [ptA, ptB] },
    { key: 'A', text: angleText('A'), color: colors.angle, bold: false, vertex: ptA },
    { key: 'B', text: angleText('B'), color: colors.angle, bold: false, vertex: ptB },
    { key: 'C', text: angleText('C'), color: isRightMode ? colors.a : colors.angle, bold: false, vertex: ptC },
  ]

  if (!isRightMode && footH) {
    const hText = hasFullSolution
      ? `h = ${formatMeters(solution.height, sideUnits.c || 'm', settings.precision, settings.fracDenom)}${unitSuffix(sideUnits.c || 'm')}`
      : 'h'
    labels.push({ key: 'h', text: hText, color: colors.height, bold: false, muted: true, height: true })
  }

  labels.forEach((l) => {
    l.w = Math.max(30, textWidth(l.text, l.bold ? 700 : 600) + 16)
    l.h = PILL_H
    if (l.side) {
      Object.assign(l, sideLabelPos(l.side[0], l.side[1], l.w, l.h))
    } else if (l.vertex) {
      Object.assign(l, vertexLabelPos(l.vertex, l.w, l.h))
    } else if (l.height) {
      // Posée sur la hauteur pointillée elle-même (ne masque aucun côté)
      l.x = ptC.x
      l.y = (ptC.y + footH.y) / 2
    }
  })
  resolveOverlaps(labels)

  // Équerre de l'angle droit
  let rightSquarePath = ''
  if (isRightMode) {
    const sq = Math.min(16, dist(ptA, ptC) * 0.25, dist(ptB, ptC) * 0.25)
    const ux = Math.sign(ptA.x - ptC.x) || -1
    const uy = Math.sign(ptB.y - ptC.y) || -1
    const p1 = { x: ptC.x + ux * sq, y: ptC.y }
    const p2 = { x: ptC.x + ux * sq, y: ptC.y + uy * sq }
    const p3 = { x: ptC.x, y: ptC.y + uy * sq }
    rightSquarePath = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y}`
  }

  // Rayons d'arc limités pour ne pas déborder des côtés courts
  const arcR = (V, P1, P2, r) => Math.max(6, Math.min(r, dist(V, P1) * 0.4, dist(V, P2) * 0.4))

  const select = (key) => onSelectField && onSelectField(key)

  const renderPill = (l) => {
    const isActive = activeField === l.key
    const interactive = !l.muted && !(isRightMode && l.key === 'C')
    return (
      <g
        key={l.key}
        onClick={interactive ? () => select(l.key) : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  select(l.key)
                }
              }
            : undefined
        }
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? `Modifier ${l.text}` : undefined}
        className={interactive ? 'cursor-pointer select-none focus:outline-none' : 'select-none'}
      >
        <rect
          x={l.x - l.w / 2}
          y={l.y - l.h / 2}
          width={l.w}
          height={l.h}
          rx={6}
          fill={colors.pillBg}
          stroke={isActive ? l.color : colors.pillBorder}
          strokeWidth={isActive ? 2 : 1}
        />
        <text
          x={l.x}
          y={l.y + FONT * 0.36}
          textAnchor="middle"
          fontSize={FONT}
          fontWeight={l.bold ? 700 : 600}
          fill={l.color}
          fontFamily={FONT_FAMILY}
        >
          {l.text}
        </text>
      </g>
    )
  }

  const slopePctText =
    isRightMode && solution?.slopes ? `${formatSig(solution.slopes.pct, settings.precision)} %` : null

  const sideLine = (P, Q, key, color) => (
    <g key={key}>
      <line
        x1={P.x}
        y1={P.y}
        x2={Q.x}
        y2={Q.y}
        stroke={color}
        strokeWidth={activeField === key ? 5 : 3.5}
        strokeLinecap="round"
        pointerEvents="none"
      />
      {/* zone tactile élargie, invisible */}
      <line
        x1={P.x}
        y1={P.y}
        x2={Q.x}
        y2={Q.y}
        stroke="transparent"
        strokeWidth="22"
        strokeLinecap="round"
        className="cursor-pointer"
        onClick={() => select(key)}
      />
    </g>
  )

  return (
    <div className="relative w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-sm overflow-hidden">
      <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-10">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wide uppercase bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {isRightMode ? 'Triangle 90°' : 'Quelconque'}
          </span>
          {slopePctText && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30">
              Pente {slopePctText}
            </span>
          )}
        </div>

        {(hasFullSolution || hasAngleOnly) && (
          <button
            type="button"
            onClick={() => setTrueScale((v) => !v)}
            className="pointer-events-auto px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-sky-500 transition-colors"
            aria-label="Basculer entre proportions lisibles et échelle réelle 1:1"
          >
            {trueScale ? 'Échelle 1:1' : isAdapted ? 'Adapté • 1:1' : 'Lisible • 1:1'}
          </button>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block"
        style={{ maxHeight: 300 }}
        role="img"
        aria-label={`Dessin du triangle${hasFullSolution ? ` : ${labels.filter((l) => !l.muted).map((l) => l.text).join(', ')}` : ''}`}
      >
        <defs>
          <pattern id="triGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke={colors.grid} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#triGrid)" />

        <polygon points={`${ptA.x},${ptA.y} ${ptB.x},${ptB.y} ${ptC.x},${ptC.y}`} fill={colors.fill} />

        {/* Hauteur h (mode quelconque) */}
        {!isRightMode && footH && (
          <g>
            {(footH.x < Math.min(ptA.x, ptB.x) || footH.x > Math.max(ptA.x, ptB.x)) && (
              <line
                x1={footH.x}
                y1={footH.y}
                x2={footH.x < ptA.x ? ptA.x : ptB.x}
                y2={footH.y}
                stroke={colors.height}
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.7"
              />
            )}
            <line
              x1={ptC.x}
              y1={ptC.y}
              x2={footH.x}
              y2={footH.y}
              stroke={colors.height}
              strokeWidth="1.6"
              strokeDasharray="4 4"
            />
            <polyline
              points={`${footH.x + (footH.x <= ptB.x ? 7 : -7)},${footH.y} ${footH.x + (footH.x <= ptB.x ? 7 : -7)},${footH.y - 7} ${footH.x},${footH.y - 7}`}
              fill="none"
              stroke={colors.height}
              strokeWidth="1.2"
            />
          </g>
        )}

        {isRightMode && (
          <path d={rightSquarePath} fill="none" stroke={colors.a} strokeWidth="2" strokeLinejoin="round" opacity="0.9" />
        )}

        <path d={buildAngleArc(ptA, ptB, ptC, arcR(ptA, ptB, ptC, 22))} fill="none" stroke={colors.angle} strokeWidth="2" opacity="0.85" />
        <path d={buildAngleArc(ptB, ptA, ptC, arcR(ptB, ptA, ptC, 20))} fill="none" stroke={colors.angle} strokeWidth="2" opacity="0.85" />
        {!isRightMode && (
          <path d={buildAngleArc(ptC, ptA, ptB, arcR(ptC, ptA, ptB, 20))} fill="none" stroke={colors.angle} strokeWidth="2" opacity="0.85" />
        )}

        {sideLine(ptA, ptC, 'b', colors.b)}
        {sideLine(ptB, ptC, 'a', colors.a)}
        {sideLine(ptA, ptB, 'c', colors.c)}

        {[
          { pt: ptA, c: colors.b },
          { pt: ptB, c: colors.c },
          { pt: ptC, c: colors.a },
        ].map(({ pt, c }, i) => (
          <circle key={i} cx={pt.x} cy={pt.y} r="4.5" fill={colors.nodeBg} stroke={c} strokeWidth="2.5" pointerEvents="none" />
        ))}

        {labels.map(renderPill)}
      </svg>
    </div>
  )
}
