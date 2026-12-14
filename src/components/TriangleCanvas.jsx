import React, { useState } from 'react'
import { formatMeters, formatAngle, formatNumber } from '../utils/units'

const W = 420
const H = 224

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function unitShort(u) {
  return u === 'pi-po' ? '' : ` ${u}`
}

/**
 * Draw an SVG arc for an angle at vertex V between ray1 (V->P1) and ray2 (V->P2)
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

export default function TriangleCanvas({
  isRightMode,
  solution,
  sideUnits,
  settings,
  orientation = 0, // 0: C bottom-right, 1: C bottom-left, 2: C top-right, 3: C top-left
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
    return `${key} = ${val}${unitShort(u)}`
  }

  const angleText = (key) => {
    if (isRightMode && key === 'C') return '90°'
    if (!solution || !Number.isFinite(solution[key])) return key
    const val = formatAngle(solution[key], settings.angleUnit, settings.precision)
    const suffix = settings.angleUnit === 'deg' ? '°' : settings.angleUnit === 'dms' ? '' : ` ${settings.angleUnit}`
    return `${key} = ${val}${suffix}`
  }

  const colors = {
    grid: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)',
    fill: isDark ? 'rgba(30, 58, 138, 0.24)' : 'rgba(14, 165, 233, 0.10)',
    a: isDark ? '#34D399' : '#059669',
    b: isDark ? '#38BDF8' : '#0284C7',
    c: isDark ? '#F59E0B' : '#D97706',
    angle: isDark ? '#C084FC' : '#7C3AED',
    height: isDark ? '#94A3B8' : '#64748B',
    pillBg: isDark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(255, 255, 255, 0.94)',
    pillBorder: isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.15)',
    textMuted: isDark ? '#94A3B8' : '#475569',
    nodeBg: isDark ? '#0B1221' : '#FFFFFF',
  }

  // -------------------------------------------------------
  // RIGHT TRIANGLE GEOMETRY
  // -------------------------------------------------------
  let ptA, ptB, ptC, isAdapted = false
  let footH = null

  if (isRightMode) {
    // Determine visual angle A (between 0 and 90)
    let rawAngleDeg = 32
    if (hasFullSolution) {
      rawAngleDeg = solution.A
    } else if (hasAngleOnly) {
      rawAngleDeg = solution.A
    }

    let drawAngleDeg = rawAngleDeg
    if (!trueScale && (rawAngleDeg < 18 || rawAngleDeg > 72)) {
      drawAngleDeg = clamp(rawAngleDeg, 18, 72)
      isAdapted = hasFullSolution || hasAngleOnly
    } else if (trueScale) {
      drawAngleDeg = clamp(rawAngleDeg, 2.5, 87.5)
    }

    const rad = (drawAngleDeg * Math.PI) / 180
    const maxBoxW = 248
    const maxBoxH = 132

    let drawW = Math.cos(rad)
    let drawH = Math.sin(rad)
    const scale = Math.min(maxBoxW / drawW, maxBoxH / drawH)
    drawW *= scale
    drawH *= scale
    if (drawH < 8) drawH = 8
    if (drawW < 12) drawW = 12

    const cx = W / 2
    const cy = H / 2 + 4
    const left = cx - drawW / 2
    const right = cx + drawW / 2
    const top = cy - drawH / 2
    const bottom = cy + drawH / 2

    const flipH = orientation === 1 || orientation === 3
    const flipV = orientation === 2 || orientation === 3

    // C is right angle, A is opposite vertical a, B is opposite horizontal b
    ptC = { x: flipH ? left : right, y: flipV ? top : bottom }
    ptA = { x: flipH ? right : left, y: flipV ? top : bottom }
    ptB = { x: flipH ? left : right, y: flipV ? bottom : top }
  } else {
    // -------------------------------------------------------
    // GENERAL TRIANGLE GEOMETRY
    // -------------------------------------------------------
    let sA = 10, sB = 10, sC = 11, angA = 56.6
    if (hasFullSolution) {
      sA = solution.a
      sB = solution.b
      sC = solution.c
      angA = solution.A
    }

    // Raw coordinates: A=(0,0), B=(sC,0), C=(sB cos A, sB sin A)
    let rawA = { x: 0, y: 0 }
    let rawB = { x: sC, y: 0 }
    let rawC = {
      x: sB * Math.cos((angA * Math.PI) / 180),
      y: sB * Math.sin((angA * Math.PI) / 180),
    }

    // If very flat in readable mode, lift height slightly
    const minX0 = Math.min(rawA.x, rawB.x, rawC.x)
    const maxX0 = Math.max(rawA.x, rawB.x, rawC.x)
    const spanX = Math.max(maxX0 - minX0, 1e-6)
    const spanY = Math.max(rawC.y, 1e-6)

    if (!trueScale && hasFullSolution && spanY / spanX < 0.22) {
      rawC.y = spanX * 0.28
      isAdapted = true
    }

    const minX = Math.min(rawA.x, rawB.x, rawC.x)
    const maxX = Math.max(rawA.x, rawB.x, rawC.x)
    const widthRaw = Math.max(maxX - minX, 1e-6)
    const heightRaw = Math.max(rawC.y, 1e-6)

    const maxBoxW = 248
    const maxBoxH = 128
    const scale = Math.min(maxBoxW / widthRaw, maxBoxH / heightRaw)

    const drawnW = widthRaw * scale
    const drawnH = heightRaw * scale
    const offsetX = (W - drawnW) / 2 - minX * scale
    const baseY = (H + drawnH) / 2 + 8

    ptA = { x: offsetX + rawA.x * scale, y: baseY }
    ptB = { x: offsetX + rawB.x * scale, y: baseY }
    ptC = { x: offsetX + rawC.x * scale, y: baseY - rawC.y * scale }
    footH = { x: ptC.x, y: baseY }
  }

  // Helper to compute outward offset for side label pills
  const centroid = {
    x: (ptA.x + ptB.x + ptC.x) / 3,
    y: (ptA.y + ptB.y + ptC.y) / 3,
  }

  function sideLabelPos(P1, P2, dist = 18) {
    const mx = (P1.x + P2.x) / 2
    const my = (P1.y + P2.y) / 2
    const dx = P2.x - P1.x
    const dy = P2.y - P1.y
    const len = Math.hypot(dx, dy) || 1
    // Two normals
    let nx = -dy / len
    let ny = dx / len
    // Pick normal pointing AWAY from centroid
    const vx = mx - centroid.x
    const vy = my - centroid.y
    if (nx * vx + ny * vy < 0) {
      nx = -nx
      ny = -ny
    }
    return {
      x: clamp(mx + nx * dist, 56, W - 56),
      y: clamp(my + ny * dist, 18, H - 14),
    }
  }

  function vertexLabelPos(V, dist = 24) {
    const vx = V.x - centroid.x
    const vy = V.y - centroid.y
    const len = Math.hypot(vx, vy) || 1
    return {
      x: clamp(V.x + (vx / len) * dist, 42, W - 42),
      y: clamp(V.y + (vy / len) * dist, 18, H - 14),
    }
  }

  // Side midpoints:
  // Side a = B <-> C
  // Side b = A <-> C
  // Side c = A <-> B
  const posSideA = sideLabelPos(ptB, ptC, isRightMode ? 28 : 22)
  const posSideB = sideLabelPos(ptA, ptC, isRightMode ? 20 : 22)
  const posSideC = sideLabelPos(ptA, ptB, isRightMode ? 22 : 20)

  const posAngA = vertexLabelPos(ptA, 26)
  const posAngB = vertexLabelPos(ptB, 22)
  const posAngC = vertexLabelPos(ptC, 20)

  // Right angle marker square in 90° mode
  let rightSquarePath = ''
  if (isRightMode) {
    const sq = Math.min(18, Math.hypot(ptA.x - ptC.x, ptA.y - ptC.y) * 0.25, Math.hypot(ptB.x - ptC.x, ptB.y - ptC.y) * 0.25)
    const ux = Math.sign(ptA.x - ptC.x) || -1
    const uy = Math.sign(ptB.y - ptC.y) || -1
    const p1 = { x: ptC.x + ux * sq, y: ptC.y }
    const p2 = { x: ptC.x + ux * sq, y: ptC.y + uy * sq }
    const p3 = { x: ptC.x, y: ptC.y + uy * sq }
    rightSquarePath = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y}`
  }

  const renderPill = (x, y, text, color, fieldKey, bold = true) => {
    const isActive = activeField === fieldKey
    const approxW = Math.max(28, text.length * 6.5 + 14)
    const h = 21
    return (
      <g
        key={fieldKey}
        onClick={() => onSelectField && onSelectField(fieldKey)}
        className="cursor-pointer select-none"
      >
        <rect
          x={x - approxW / 2}
          y={y - h / 2}
          width={approxW}
          height={h}
          rx={6}
          fill={colors.pillBg}
          stroke={isActive ? color : colors.pillBorder}
          strokeWidth={isActive ? 2 : 1}
        />
        <text
          x={x}
          y={y + 4}
          textAnchor="middle"
          fontSize="11"
          fontWeight={bold ? '700' : '600'}
          fill={color}
          fontFamily="Inter, system-ui, sans-serif"
        >
          {text}
        </text>
      </g>
    )
  }

  // Slope badge inside/near hypotenuse in 90° mode
  const slopePctText =
    isRightMode && solution?.slopes
      ? `${formatNumber(solution.slopes.pct, settings.precision)} %`
      : null

  return (
    <div className="relative w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-sm overflow-hidden">
      {/* Top overlay badges */}
      <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-10">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide uppercase bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {isRightMode ? 'Triangle 90°' : 'Triangle quelconque'}
          </span>
          {slopePctText && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
              Pente {slopePctText}
            </span>
          )}
        </div>

        {(hasFullSolution || hasAngleOnly) && (
          <button
            type="button"
            onClick={() => setTrueScale((v) => !v)}
            className="pointer-events-auto px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100/95 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-sky-500 transition-colors"
            title="Basculer entre proportions lisibles et échelle réelle 1:1"
          >
            {trueScale ? 'Échelle 1:1' : isAdapted ? 'Adapté • 1:1' : 'Lisible • 1:1'}
          </button>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[196px] sm:h-[214px] block"
        role="img"
        aria-label="Visualisateur géométrique du triangle"
      >
        {/* Subtle blueprint grid */}
        <defs>
          <pattern id="triGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke={colors.grid} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#triGrid)" />

        {/* Triangle Fill */}
        <polygon
          points={`${ptA.x},${ptA.y} ${ptB.x},${ptB.y} ${ptC.x},${ptC.y}`}
          fill={colors.fill}
        />

        {/* General triangle altitude dashed line h */}
        {!isRightMode && footH && (
          <g>
            {/* Extend base c with subtle dotted line if obtuse */}
            {(footH.x < Math.min(ptA.x, ptB.x) || footH.x > Math.max(ptA.x, ptB.x)) && (
              <line
                x1={footH.x}
                y1={footH.y}
                x2={footH.x < ptA.x ? ptA.x : ptB.x}
                y2={footH.y}
                stroke={colors.height}
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.65"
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
            {/* Small 90° tick at altitude foot */}
            <polyline
              points={`${footH.x + (footH.x <= ptB.x ? 7 : -7)},${footH.y} ${footH.x + (footH.x <= ptB.x ? 7 : -7)},${footH.y - 7} ${footH.x},${footH.y - 7}`}
              fill="none"
              stroke={colors.height}
              strokeWidth="1.2"
            />
            <text
              x={clamp(ptC.x + (ptC.x < W / 2 ? 12 : -12), 28, W - 28)}
              y={(ptC.y + footH.y) / 2 + 4}
              textAnchor={ptC.x < W / 2 ? 'start' : 'end'}
              fontSize="10.5"
              fontWeight="600"
              fill={colors.textMuted}
            >
              {hasFullSolution
                ? `h=${formatMeters(solution.height, sideUnits.c || 'm', settings.precision, settings.fracDenom)}${unitShort(sideUnits.c || 'm')}`
                : 'h'}
            </text>
          </g>
        )}

        {/* Right angle 90° square */}
        {isRightMode && (
          <path
            d={rightSquarePath}
            fill="none"
            stroke={colors.a}
            strokeWidth="2"
            strokeLinejoin="round"
            opacity="0.9"
          />
        )}

        {/* Angle arcs */}
        <path
          d={buildAngleArc(ptA, ptB, ptC, 22)}
          fill="none"
          stroke={colors.angle}
          strokeWidth="2"
          opacity="0.85"
        />
        <path
          d={buildAngleArc(ptB, ptA, ptC, 20)}
          fill="none"
          stroke={colors.angle}
          strokeWidth="2"
          opacity="0.85"
        />
        {!isRightMode && (
          <path
            d={buildAngleArc(ptC, ptA, ptB, 20)}
            fill="none"
            stroke={colors.angle}
            strokeWidth="2"
            opacity="0.85"
          />
        )}

        {/* Color-Coded Sides */}
        {/* Side b: A <-> C (Blue) */}
        <line
          x1={ptA.x}
          y1={ptA.y}
          x2={ptC.x}
          y2={ptC.y}
          stroke={colors.b}
          strokeWidth={activeField === 'b' ? 5 : 3.5}
          strokeLinecap="round"
          className="cursor-pointer transition-all"
          onClick={() => onSelectField && onSelectField('b')}
        />
        {/* Side a: B <-> C (Emerald) */}
        <line
          x1={ptB.x}
          y1={ptB.y}
          x2={ptC.x}
          y2={ptC.y}
          stroke={colors.a}
          strokeWidth={activeField === 'a' ? 5 : 3.5}
          strokeLinecap="round"
          className="cursor-pointer transition-all"
          onClick={() => onSelectField && onSelectField('a')}
        />
        {/* Side c: A <-> B (Amber) */}
        <line
          x1={ptA.x}
          y1={ptA.y}
          x2={ptB.x}
          y2={ptB.y}
          stroke={colors.c}
          strokeWidth={activeField === 'c' ? 5 : 3.5}
          strokeLinecap="round"
          className="cursor-pointer transition-all"
          onClick={() => onSelectField && onSelectField('c')}
        />

        {/* Vertex Nodes */}
        {[ptA, ptB, ptC].map((pt, i) => (
          <circle
            key={i}
            cx={pt.x}
            cy={pt.y}
            r="4.5"
            fill={colors.nodeBg}
            stroke={i === 2 ? colors.a : i === 1 ? colors.c : colors.b}
            strokeWidth="2.5"
          />
        ))}

        {/* Side Labels */}
        {renderPill(posSideA.x, posSideA.y, sideText('a'), colors.a, 'a')}
        {renderPill(posSideB.x, posSideB.y, sideText('b'), colors.b, 'b')}
        {renderPill(posSideC.x, posSideC.y, sideText('c'), colors.c, 'c')}

        {/* Angle Labels */}
        {renderPill(posAngA.x, posAngA.y, angleText('A'), colors.angle, 'A', false)}
        {renderPill(posAngB.x, posAngB.y, angleText('B'), colors.angle, 'B', false)}
        {renderPill(posAngC.x, posAngC.y, angleText('C'), isRightMode ? colors.a : colors.angle, 'C', false)}
      </svg>
    </div>
  )
}
