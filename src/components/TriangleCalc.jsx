import React, { useState, useRef, useEffect } from 'react'
import { X, Copy, FlipHorizontal2, AlertCircle } from 'lucide-react'
import TriangleCanvas from './TriangleCanvas'
import {
  LENGTH_UNITS,
  DROP_UNITS,
  parseLengthToMeters,
  formatMeters,
  parseAngleToDeg,
  formatAngle,
  parseRatioToTan,
  formatRatioFromTan,
  formatNumber,
  formatArea,
  parseSimpleOrFraction,
} from '../utils/units'
import { solveRightTriangle, solveGeneralTriangle } from '../utils/geometry'

const SIDE_META = {
  a: {
    label: 'a',
    hintRight: 'Haut.',
    colorText: 'text-emerald-600 dark:text-emerald-400',
    ringUser: 'border-emerald-500 ring-1 ring-emerald-500/30 bg-emerald-500/5',
    badgeUser: 'bg-emerald-500',
  },
  b: {
    label: 'b',
    hintRight: 'Base',
    colorText: 'text-sky-600 dark:text-sky-400',
    ringUser: 'border-sky-500 ring-1 ring-sky-500/30 bg-sky-500/5',
    badgeUser: 'bg-sky-500',
  },
  c: {
    label: 'c',
    hintRight: 'Hyp.',
    colorText: 'text-amber-600 dark:text-amber-400',
    ringUser: 'border-amber-500 ring-1 ring-amber-500/30 bg-amber-500/5',
    badgeUser: 'bg-amber-500',
  },
}

const ANGLE_KEYS = ['A', 'B', 'C']
const SLOPE_KEYS = ['slopePct', 'slopeRatio', 'slopePitch', 'slopeDrop']

export default function TriangleCalc({
  settings,
  onUpdateSettings,
  globalPreset,
  onSaveHistory,
  loadedItem,
  onConsumeLoaded,
  onToast,
  isDark,
}) {
  const [isRightMode, setIsRightMode] = useState(true)
  const [orientation, setOrientation] = useState(0) // 0..3
  const [sideUnits, setSideUnits] = useState({ a: 'm', b: 'm', c: 'm' })
  const [dropUnit, setDropUnit] = useState('mm/m')

  // Raw text values entered by user for locked keys
  const [rawInputs, setRawInputs] = useState({})
  // Ordered list of keys currently entered/locked by user
  const [userKeys, setUserKeys] = useState([])

  // Solved state
  const [solutions, setSolutions] = useState([])
  const [solIndex, setSolIndex] = useState(0)
  const [error, setError] = useState('')
  const [isStale, setIsStale] = useState(false)
  const [activeField, setActiveField] = useState(null)

  const inputRefs = useRef({})

  // Sync global unit preset whenever user clicks m / pi / pi-po in header
  useEffect(() => {
    if (!globalPreset || globalPreset.seq === 0) return
    const u = globalPreset.unit
    setSideUnits({ a: u, b: u, c: u })
  }, [globalPreset])

  // Reload an item from History drawer
  useEffect(() => {
    if (!loadedItem) return
    setIsRightMode(loadedItem.isRightMode)
    if (loadedItem.sideUnits) setSideUnits(loadedItem.sideUnits)
    if (loadedItem.dropUnit) setDropUnit(loadedItem.dropUnit)
    setRawInputs(loadedItem.rawInputs || {})
    setUserKeys(loadedItem.userKeys || [])
    setSolutions(loadedItem.solutions || [])
    setSolIndex(0)
    setError('')
    setIsStale(false)
    onConsumeLoaded && onConsumeLoaded()
  }, [loadedItem, onConsumeLoaded])

  const currentSol = solutions[solIndex] || null
  const requiredCount = isRightMode ? 2 : 3

  const focusField = (key) => {
    if (isRightMode && key === 'C') return
    setActiveField(key)
    const el = inputRefs.current[key]
    if (el) {
      el.focus()
      el.select?.()
    }
  }

  const handleClearAll = () => {
    setRawInputs({})
    setUserKeys([])
    setSolutions([])
    setSolIndex(0)
    setError('')
    setIsStale(false)
    setActiveField(null)
  }

  const handleClearSingle = (key) => {
    setRawInputs((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
    setUserKeys((prev) => prev.filter((k) => k !== key))
    setError('')
    if (solutions.length > 0) setIsStale(true)
  }

  const handleInputChange = (key, value) => {
    setError('')
    const trimmed = value.trim()

    if (trimmed === '') {
      handleClearSingle(key)
      return
    }

    setRawInputs((prev) => {
      const next = { ...prev, [key]: value }
      // In right triangle mode, entering a slope or angle automatically replaces
      // any other locked slope/angle field to avoid conflicting angle constraints.
      if (isRightMode && (SLOPE_KEYS.includes(key) || key === 'A' || key === 'B')) {
        const conflictKeys = [...SLOPE_KEYS, 'A', 'B'].filter((k) => k !== key)
        for (const ck of conflictKeys) {
          delete next[ck]
        }
      }
      return next
    })

    setUserKeys((prev) => {
      let filtered = prev
      if (isRightMode && (SLOPE_KEYS.includes(key) || key === 'A' || key === 'B')) {
        filtered = prev.filter((k) => !SLOPE_KEYS.includes(k) && k !== 'A' && k !== 'B')
      }
      if (filtered.includes(key)) return filtered
      return [...filtered, key]
    })

    if (solutions.length > 0) {
      setIsStale(true)
    }
  }

  const handleToggleMode = () => {
    const nextMode = !isRightMode
    setIsRightMode(nextMode)
    // Remove slope keys or C when switching modes
    setRawInputs((prev) => {
      const next = { ...prev }
      if (!nextMode) {
        SLOPE_KEYS.forEach((k) => delete next[k])
      } else {
        delete next.C
      }
      return next
    })
    setUserKeys((prev) =>
      prev.filter((k) => (nextMode ? k !== 'C' : !SLOPE_KEYS.includes(k)))
    )
    setSolutions([])
    setSolIndex(0)
    setError('')
    setIsStale(false)
  }

  const handleCalculate = () => {
    setError('')

    if (isRightMode) {
      const parsed = { a: NaN, b: NaN, c: NaN, A: NaN, B: NaN }
      const activeKeys = userKeys.filter((k) => (rawInputs[k] ?? '').trim() !== '')

      if (activeKeys.length === 0) {
        setError('Entrez 2 valeurs (ou 1 angle/pente seul) puis appuyez sur =.')
        return
      }

      for (const k of activeKeys) {
        const raw = rawInputs[k]
        if (k === 'a' || k === 'b' || k === 'c') {
          const m = parseLengthToMeters(raw, sideUnits[k])
          if (!Number.isFinite(m)) {
            setError(`Valeur invalide pour le côté ${k}.`)
            return
          }
          parsed[k] = m
        } else if (k === 'A' || k === 'B') {
          const deg = parseAngleToDeg(raw, settings.angleUnit)
          if (!Number.isFinite(deg)) {
            setError(`Valeur invalide pour l'angle ${k}.`)
            return
          }
          parsed[k] = deg
        } else if (k === 'slopePct') {
          const pct = parseSimpleOrFraction(raw)
          if (!Number.isFinite(pct) || pct <= 0) {
            setError('Entrez une pente (%) supérieure à 0.')
            return
          }
          parsed.A = (Math.atan(pct / 100) * 180) / Math.PI
        } else if (k === 'slopeRatio') {
          const tanVal = parseRatioToTan(raw, settings.ratioMode)
          if (!Number.isFinite(tanVal) || tanVal <= 0) {
            setError('Ratio invalide (ex. 2:1 ou 9,33).')
            return
          }
          parsed.A = (Math.atan(tanVal) * 180) / Math.PI
        } else if (k === 'slopePitch') {
          const pitch = parseSimpleOrFraction(raw)
          if (!Number.isFinite(pitch) || pitch <= 0) {
            setError('Pente de toit invalide (ex. 4 pour 4/12).')
            return
          }
          parsed.A = (Math.atan(pitch / 12) * 180) / Math.PI
        } else if (k === 'slopeDrop') {
          const drop = parseSimpleOrFraction(raw)
          if (!Number.isFinite(drop) || drop <= 0) {
            setError('Chute invalide (doit être supérieure à 0).')
            return
          }
          const def = DROP_UNITS.find((d) => d.id === dropUnit) || DROP_UNITS[0]
          parsed.A = (Math.atan(drop / def.factor) * 180) / Math.PI
        }
      }

      const res = solveRightTriangle(parsed)
      if (res.error) {
        setError(res.error)
        return
      }
      setSolutions(res.solutions)
      setSolIndex(0)
      setIsStale(false)
      saveToHistory(true, activeKeys, res.solutions)
    } else {
      const parsed = { a: NaN, b: NaN, c: NaN, A: NaN, B: NaN, C: NaN }
      const activeKeys = userKeys.filter((k) => (rawInputs[k] ?? '').trim() !== '')

      if (activeKeys.length === 0) {
        setError('Entrez 3 valeurs (dont au moins 1 côté) puis appuyez sur =.')
        return
      }

      for (const k of activeKeys) {
        const raw = rawInputs[k]
        if (k === 'a' || k === 'b' || k === 'c') {
          const m = parseLengthToMeters(raw, sideUnits[k])
          if (!Number.isFinite(m)) {
            setError(`Valeur invalide pour le côté ${k}.`)
            return
          }
          parsed[k] = m
        } else if (ANGLE_KEYS.includes(k)) {
          const deg = parseAngleToDeg(raw, settings.angleUnit)
          if (!Number.isFinite(deg)) {
            setError(`Valeur invalide pour l'angle ${k}.`)
            return
          }
          parsed[k] = deg
        }
      }

      const res = solveGeneralTriangle(parsed)
      if (res.error) {
        setError(res.error)
        return
      }
      setSolutions(res.solutions)
      setSolIndex(0)
      setIsStale(false)
      saveToHistory(false, activeKeys, res.solutions)
    }
  }

  const saveToHistory = (rightMode, activeKeys, sols) => {
    if (!onSaveHistory || !sols?.length) return
    const sol = sols[0]
    let summary = ''
    if (sol.angleOnly) {
      summary = `A=${formatNumber(sol.A, 2)}° → ${formatNumber(sol.slopes.pct, 2)}% (${formatNumber(sol.slopes.pitch12, 2)}/12)`
    } else {
      const aStr = formatMeters(sol.a, sideUnits.a, settings.precision, settings.fracDenom)
      const bStr = formatMeters(sol.b, sideUnits.b, settings.precision, settings.fracDenom)
      const cStr = formatMeters(sol.c, sideUnits.c, settings.precision, settings.fracDenom)
      const uA = sideUnits.a === 'pi-po' ? '' : sideUnits.a
      const uB = sideUnits.b === 'pi-po' ? '' : sideUnits.b
      const uC = sideUnits.c === 'pi-po' ? '' : sideUnits.c
      summary = `a=${aStr}${uA} • b=${bStr}${uB} • c=${cStr}${uC}`
      if (rightMode && sol.slopes) {
        summary += ` (${formatNumber(sol.slopes.pct, 2)}%)`
      }
    }
    onSaveHistory({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      timestamp: Date.now(),
      label: '',
      isRightMode: rightMode,
      sideUnits: { ...sideUnits },
      dropUnit,
      rawInputs: { ...rawInputs },
      userKeys: [...activeKeys],
      solutions: sols,
      summary,
    })
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleCalculate()
    }
  }

  const copyText = (text, label) => {
    if (!text) return
    navigator.clipboard?.writeText(text)
    onToast && onToast(`${label} copié : ${text}`)
  }

  // Compute displayed value for any field
  const getDisplayValue = (key) => {
    if (userKeys.includes(key)) {
      return rawInputs[key] ?? ''
    }
    if (isRightMode && key === 'C') {
      return formatAngle(90, settings.angleUnit, settings.precision)
    }
    if (!currentSol) return ''

    if (key === 'a' || key === 'b' || key === 'c') {
      if (currentSol.angleOnly) return ''
      return formatMeters(currentSol[key], sideUnits[key], settings.precision, settings.fracDenom)
    }
    if (ANGLE_KEYS.includes(key)) {
      return formatAngle(currentSol[key], settings.angleUnit, settings.precision)
    }
    if (currentSol.slopes) {
      if (key === 'slopePct') return formatNumber(currentSol.slopes.pct, settings.precision)
      if (key === 'slopeRatio')
        return formatRatioFromTan(currentSol.slopes.tan, settings.ratioMode, settings.precision)
      if (key === 'slopePitch') return formatNumber(currentSol.slopes.pitch12, settings.precision)
      if (key === 'slopeDrop') {
        const def = DROP_UNITS.find((d) => d.id === dropUnit) || DROP_UNITS[0]
        return formatNumber(currentSol.slopes.tan * def.factor, settings.precision)
      }
    }
    return ''
  }

  const isCalculated = (key) => {
    if (userKeys.includes(key)) return false
    if (isRightMode && key === 'C') return false
    if (!currentSol) return false
    if ((key === 'a' || key === 'b' || key === 'c') && currentSol.angleOnly) return false
    return getDisplayValue(key) !== ''
  }

  const angleHeaderSuffix =
    settings.angleUnit === 'deg'
      ? '(°)'
      : settings.angleUnit === 'dms'
      ? '(DMS)'
      : settings.angleUnit === 'rad'
      ? '(rad)'
      : '(grad)'

  const canAmbiguous = !isRightMode && solutions.length === 2

  return (
    <div className="flex flex-col gap-3 pb-24">
      {/* Interactive SVG Visualizer */}
      <TriangleCanvas
        isRightMode={isRightMode}
        solution={currentSol}
        sideUnits={sideUnits}
        settings={settings}
        orientation={orientation}
        activeField={activeField}
        onSelectField={focusField}
        isDark={isDark}
      />

      {/* Status & Guidance Pill */}
      <div className="flex items-center justify-between px-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
            <span
              className={`w-2 h-2 rounded-full ${
                userKeys.length >= requiredCount || (isRightMode && userKeys.length === 1 && !['a', 'b', 'c'].includes(userKeys[0]))
                  ? 'bg-emerald-500'
                  : 'bg-sky-500'
              }`}
            />
            {isRightMode
              ? `${userKeys.length}/2 données (ou 1 angle/pente)`
              : `${userKeys.length}/3 données`}
          </span>
          {isStale && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
              Appuyez sur =
            </span>
          )}
        </div>
        {canAmbiguous && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">
            Solution {solIndex + 1} / 2 (Δ²)
          </span>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 2-Column Main Input Grid: Côtés & Angles */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* LEFT COLUMN: CÔTÉS */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Côtés
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">Multi-unités</span>
          </div>

          {(['a', 'b', 'c']).map((key) => {
            const meta = SIDE_META[key]
            const isUser = userKeys.includes(key)
            const isCalc = isCalculated(key)
            const val = getDisplayValue(key)
            const unit = sideUnits[key]

            return (
              <div
                key={key}
                className={`relative flex items-center rounded-xl border transition-all bg-white dark:bg-[#111B2E] ${
                  isUser
                    ? meta.ringUser
                    : isCalc
                    ? `border-slate-200 dark:border-slate-700/80 ${isStale ? 'opacity-60' : ''}`
                    : 'border-slate-200 dark:border-slate-800 focus-within:border-sky-500'
                }`}
              >
                {/* Side Letter + Hint */}
                <button
                  type="button"
                  onClick={() => focusField(key)}
                  className="flex flex-col items-center justify-center pl-2.5 pr-1.5 py-2 shrink-0 leading-none"
                >
                  <span className={`text-sm font-extrabold ${meta.colorText}`}>{meta.label}</span>
                  {isRightMode && (
                    <span className="text-[9px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
                      {meta.hintRight}
                    </span>
                  )}
                </button>

                {/* Input */}
                <input
                  ref={(el) => (inputRefs.current[key] = el)}
                  type="text"
                  inputMode={unit === 'pi-po' ? 'text' : 'decimal'}
                  value={val}
                  placeholder={unit === 'pi-po' ? "14' 6\"" : '—'}
                  onFocus={(e) => { setActiveField(key); if (isCalc) e.target.select() }}
                  onChange={(e) => handleInputChange(key, e.target.value)}
                  onKeyDown={handleKeyDown}
                  className={`w-full min-w-0 bg-transparent py-2.5 text-sm font-mono focus:outline-none ${
                    isUser
                      ? 'font-bold text-slate-900 dark:text-white'
                      : 'font-semibold text-slate-700 dark:text-slate-200'
                  } placeholder:text-slate-300 dark:placeholder:text-slate-600`}
                />

                {/* Clear or Copy icon */}
                {isUser ? (
                  <button
                    type="button"
                    onClick={() => handleClearSingle(key)}
                    className="p-1 text-slate-400 hover:text-rose-500 transition-colors shrink-0"
                    title={`Effacer ${key}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : isCalc ? (
                  <button
                    type="button"
                    onClick={() => copyText(`${val}${unit === 'pi-po' ? '' : ' ' + unit}`, `Côté ${key}`)}
                    className="p-1 text-slate-400 hover:text-sky-500 transition-colors shrink-0"
                    title={`Copier ${key}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                ) : null}

                {/* Individual Unit Dropdown Pill */}
                <select
                  aria-label={`Unité du côté ${key}`}
                  value={unit}
                  onChange={(e) =>
                    setSideUnits((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="mr-1.5 pl-1.5 pr-1 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 cursor-pointer shrink-0"
                >
                  {LENGTH_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            )
          })}
        </div>

        {/* RIGHT COLUMN: ANGLES */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Angles {angleHeaderSuffix}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              {isRightMode ? 'C = 90°' : 'Σ = 180°'}
            </span>
          </div>

          {ANGLE_KEYS.map((key) => {
            const isLockedRight = isRightMode && key === 'C'
            const isUser = userKeys.includes(key)
            const isCalc = isCalculated(key)
            const val = getDisplayValue(key)

            return (
              <div
                key={key}
                className={`relative flex items-center rounded-xl border transition-all ${
                  isLockedRight
                    ? 'bg-slate-100/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800/80 opacity-80'
                    : isUser
                    ? 'bg-violet-500/5 border-violet-500 ring-1 ring-violet-500/30'
                    : isCalc
                    ? `bg-white dark:bg-[#111B2E] border-slate-200 dark:border-slate-700/80 ${isStale ? 'opacity-60' : ''}`
                    : 'bg-white dark:bg-[#111B2E] border-slate-200 dark:border-slate-800 focus-within:border-violet-500'
                }`}
              >
                <button
                  type="button"
                  disabled={isLockedRight}
                  onClick={() => focusField(key)}
                  className="flex flex-col items-center justify-center pl-2.5 pr-2 py-2 shrink-0 leading-none"
                >
                  <span
                    className={`text-sm font-extrabold ${
                      isLockedRight
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-violet-600 dark:text-violet-400'
                    }`}
                  >
                    {key}
                  </span>
                  {isRightMode && key === 'A' && (
                    <span className="text-[9px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
                      Pente
                    </span>
                  )}
                  {isLockedRight && (
                    <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      Fixe
                    </span>
                  )}
                </button>

                <input
                  ref={(el) => (inputRefs.current[key] = el)}
                  type="text"
                  inputMode={settings.angleUnit === 'dms' ? 'text' : 'decimal'}
                  disabled={isLockedRight}
                  value={val}
                  placeholder={settings.angleUnit === 'dms' ? `6° 07' 12"` : '—'}
                  onFocus={(e) => { setActiveField(key); if (isCalc) e.target.select() }}
                  onChange={(e) => handleInputChange(key, e.target.value)}
                  onKeyDown={handleKeyDown}
                  className={`w-full min-w-0 bg-transparent py-2.5 pr-1 text-sm font-mono focus:outline-none ${
                    isLockedRight
                      ? 'font-bold text-slate-500 dark:text-slate-400 cursor-not-allowed'
                      : isUser
                      ? 'font-bold text-slate-900 dark:text-white'
                      : 'font-semibold text-slate-700 dark:text-slate-200'
                  } placeholder:text-slate-300 dark:placeholder:text-slate-600`}
                />

                {!isLockedRight && isUser ? (
                  <button
                    type="button"
                    onClick={() => handleClearSingle(key)}
                    className="p-1.5 mr-1 text-slate-400 hover:text-rose-500 transition-colors shrink-0"
                    title={`Effacer angle ${key}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : !isLockedRight && isCalc ? (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `${val}${settings.angleUnit === 'deg' ? '°' : ''}`,
                        `Angle ${key}`
                      )
                    }
                    className="p-1.5 mr-1 text-slate-400 hover:text-violet-500 transition-colors shrink-0"
                    title={`Copier angle ${key}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* Bidirectional Slope Block (Right Triangle Mode) */}
      {isRightMode && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Pente & Conversion (Angle A)
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              Bidirectionnel — saisissez ou lisez
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* Pente % */}
            <div
              className={`flex items-center rounded-xl border px-2.5 transition-all ${
                userKeys.includes('slopePct')
                  ? 'border-cyan-500 ring-1 ring-cyan-500/30 bg-cyan-500/5'
                  : `border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] ${isStale && currentSol ? 'opacity-60' : ''}`
              }`}
            >
              <div className="flex-1 min-w-0 py-1.5">
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  Pente (%)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={getDisplayValue('slopePct')}
                  placeholder="ex. 10,72"
                  onFocus={(e) => { setActiveField('slopePct'); if (isCalculated('slopePct')) e.target.select() }}
                  onChange={(e) => handleInputChange('slopePct', e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                />
              </div>
              {userKeys.includes('slopePct') ? (
                <button type="button" onClick={() => handleClearSingle('slopePct')} className="p-1 text-slate-400 hover:text-rose-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => copyText(`${getDisplayValue('slopePct')} %`, 'Pente')}
                  className="text-xs font-bold text-cyan-600 dark:text-cyan-400 pl-1"
                  title="Copier la pente en %"
                >
                  %
                </button>
              )}
            </div>

            {/* Ratio H:V or V:H */}
            <div
              className={`flex items-center rounded-xl border px-2.5 transition-all ${
                userKeys.includes('slopeRatio')
                  ? 'border-cyan-500 ring-1 ring-cyan-500/30 bg-cyan-500/5'
                  : `border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] ${isStale && currentSol ? 'opacity-60' : ''}`
              }`}
            >
              <div className="flex-1 min-w-0 py-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Ratio talus
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ratioMode: settings.ratioMode === 'HV' ? 'VH' : 'HV',
                      })
                    }
                    className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300"
                    title="Basculer H:V / V:H"
                  >
                    {settings.ratioMode === 'HV' ? 'H : V' : 'V : H'}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="text"
                  value={getDisplayValue('slopeRatio')}
                  placeholder={settings.ratioMode === 'HV' ? 'ex. 2:1' : 'ex. 1:10'}
                  onFocus={(e) => { setActiveField('slopeRatio'); if (isCalculated('slopeRatio')) e.target.select() }}
                  onChange={(e) => handleInputChange('slopeRatio', e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                />
              </div>
              {userKeys.includes('slopeRatio') && (
                <button type="button" onClick={() => handleClearSingle('slopeRatio')} className="p-1 text-slate-400 hover:text-rose-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Toiture X/12 */}
            <div
              className={`flex items-center rounded-xl border px-2.5 transition-all ${
                userKeys.includes('slopePitch')
                  ? 'border-cyan-500 ring-1 ring-cyan-500/30 bg-cyan-500/5'
                  : `border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] ${isStale && currentSol ? 'opacity-60' : ''}`
              }`}
            >
              <div className="flex-1 min-w-0 py-1.5">
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  Toiture (po/12)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={getDisplayValue('slopePitch')}
                  placeholder="ex. 4"
                  onFocus={(e) => { setActiveField('slopePitch'); if (isCalculated('slopePitch')) e.target.select() }}
                  onChange={(e) => handleInputChange('slopePitch', e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                />
              </div>
              {userKeys.includes('slopePitch') ? (
                <button type="button" onClick={() => handleClearSingle('slopePitch')} className="p-1 text-slate-400 hover:text-rose-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => copyText(`${getDisplayValue('slopePitch')}/12`, 'Toiture')}
                  className="text-xs font-bold text-cyan-600 dark:text-cyan-400 pl-1"
                >
                  /12
                </button>
              )}
            </div>

            {/* Chute (mm/m, cm/m, po/pi) */}
            <div
              className={`flex items-center rounded-xl border px-2.5 transition-all ${
                userKeys.includes('slopeDrop')
                  ? 'border-cyan-500 ring-1 ring-cyan-500/30 bg-cyan-500/5'
                  : `border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] ${isStale && currentSol ? 'opacity-60' : ''}`
              }`}
            >
              <div className="flex-1 min-w-0 py-1.5">
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  Chute
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={getDisplayValue('slopeDrop')}
                  placeholder="ex. 20"
                  onFocus={(e) => { setActiveField('slopeDrop'); if (isCalculated('slopeDrop')) e.target.select() }}
                  onChange={(e) => handleInputChange('slopeDrop', e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                />
              </div>
              {userKeys.includes('slopeDrop') && (
                <button type="button" onClick={() => handleClearSingle('slopeDrop')} className="p-1 text-slate-400 hover:text-rose-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <select
                aria-label="Unité de chute"
                value={dropUnit}
                onChange={(e) => setDropUnit(e.target.value)}
                className="ml-1 px-1.5 py-1 rounded-lg text-[10px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {DROP_UNITS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Angle Equivalents Strip */}
          {currentSol?.slopes && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-slate-600 dark:text-slate-300">
              <span>
                <strong className="text-violet-500">A:</strong> {formatNumber(currentSol.A, settings.precision)}°
              </span>
              <span>{currentSol.slopes.dms}</span>
              <span>{formatNumber(currentSol.slopes.rad, 4)} rad</span>
              <span>{formatNumber(currentSol.slopes.grad, settings.precision)} grad</span>
            </div>
          )}
        </div>
      )}

      {/* Bonus Metrics Strip (Aire, Périmètre, Hauteur, Facteur de pente) */}
      {currentSol && !currentSol.angleOnly && (
        <div
          className={`grid grid-cols-2 sm:grid-cols-4 gap-2 transition-opacity ${
            isStale ? 'opacity-60' : ''
          }`}
        >
          <button
            type="button"
            onClick={() =>
              copyText(
                `${formatArea(currentSol.area, 'm2', settings.precision)} m² (${formatArea(currentSol.area, 'pi2', settings.precision)} pi²)`,
                'Aire'
              )
            }
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-sky-500/50 transition-colors"
          >
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Aire</div>
            <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
              {formatArea(currentSol.area, 'm2', settings.precision)} m²
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {formatArea(currentSol.area, 'pi2', settings.precision)} pi²
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                `${formatMeters(currentSol.perimeter, sideUnits.b, settings.precision, settings.fracDenom)}${sideUnits.b === 'pi-po' ? '' : ' ' + sideUnits.b}`,
                'Périmètre'
              )
            }
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-sky-500/50 transition-colors"
          >
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Périmètre</div>
            <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
              {formatMeters(currentSol.perimeter, sideUnits.b, settings.precision, settings.fracDenom)}
              {sideUnits.b === 'pi-po' ? '' : ` ${sideUnits.b}`}
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {formatMeters(currentSol.perimeter, sideUnits.b === 'm' ? 'pi-po' : 'm', settings.precision, settings.fracDenom)}
              {sideUnits.b === 'm' ? '' : ' m'}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                `${formatMeters(currentSol.height, sideUnits.a, settings.precision, settings.fracDenom)}${sideUnits.a === 'pi-po' ? '' : ' ' + sideUnits.a}`,
                'Hauteur'
              )
            }
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-sky-500/50 transition-colors"
          >
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {isRightMode ? 'Hauteur (sur c)' : 'Hauteur (h)'}
            </div>
            <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
              {formatMeters(
                isRightMode ? currentSol.heightToC : currentSol.height,
                sideUnits.a,
                settings.precision,
                settings.fracDenom
              )}
              {sideUnits.a === 'pi-po' ? '' : ` ${sideUnits.a}`}
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {isRightMode ? 'Perp. hypoténuse' : 'Perp. base c'}
            </div>
          </button>

          {isRightMode && currentSol.slopes ? (
            <button
              type="button"
              onClick={() => copyText(formatNumber(currentSol.slopes.slopeFactor, 4), 'Facteur de pente')}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-cyan-500/50 transition-colors"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wide text-cyan-600 dark:text-cyan-400">
                Facteur pente
              </div>
              <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {formatNumber(currentSol.slopes.slopeFactor, 4)}×
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Surface inclinée / sol
              </div>
            </button>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Angle A (DMS)
              </div>
              <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {formatAngle(currentSol.A, 'dms', 0)}
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {formatAngle(currentSol.A, 'rad', 4)} rad
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fixed Bottom Thumb Action Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0B1221]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 pt-2.5 pb-safe">
        <div className="max-w-xl mx-auto grid grid-cols-5 gap-2">
          {/* C: Clear */}
          <button
            type="button"
            onClick={handleClearAll}
            className="h-12 rounded-xl font-extrabold text-base bg-orange-500 hover:bg-orange-600 active:scale-95 text-white shadow-sm shadow-orange-500/25 transition-all"
            title="Tout effacer"
          >
            C
          </button>

          {/* Δ²: Ambiguous 2nd Solution */}
          <button
            type="button"
            disabled={!canAmbiguous}
            onClick={() => canAmbiguous && setSolIndex((i) => (i === 0 ? 1 : 0))}
            className={`h-12 rounded-xl font-bold text-sm flex flex-col items-center justify-center leading-tight transition-all active:scale-95 ${
              canAmbiguous
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/30 ring-2 ring-indigo-400/50'
                : 'bg-slate-200/80 dark:bg-slate-800/70 text-slate-400 dark:text-slate-600 cursor-not-allowed'
            }`}
            title="Basculer entre les 2 solutions possibles (cas ambigu)"
          >
            <span>Δ²</span>
            {canAmbiguous && <span className="text-[9px] font-semibold">{solIndex + 1}/2</span>}
          </button>

          {/* 90°∠: Right / General Toggle */}
          <button
            type="button"
            onClick={handleToggleMode}
            className={`h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-0.5 transition-all active:scale-95 border ${
              isRightMode
                ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
            title="Basculer Triangle Rectangle (90°) / Quelconque"
          >
            <span>90°∠</span>
          </button>

          {/* ⇄: Orientation Flip */}
          <button
            type="button"
            disabled={!isRightMode}
            onClick={() => setOrientation((o) => (o + 1) % 4)}
            className={`h-12 rounded-xl flex items-center justify-center transition-all active:scale-95 border ${
              isRightMode
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-500'
                : 'bg-slate-100/50 dark:bg-slate-900/50 border-slate-200/50 dark:border-slate-800/50 text-slate-300 dark:text-slate-600 cursor-not-allowed'
            }`}
            title="Pivoter / inverser le dessin du triangle"
          >
            <FlipHorizontal2 className="w-5 h-5" />
          </button>

          {/* = : Calculate */}
          <button
            type="button"
            onClick={handleCalculate}
            className={`h-12 rounded-xl font-black text-2xl bg-sky-500 hover:bg-sky-400 active:scale-95 text-white shadow-md shadow-sky-500/30 transition-all flex items-center justify-center ${
              isStale ? 'ring-2 ring-amber-400 animate-pulse' : ''
            }`}
            title="Calculer (=)"
          >
            =
          </button>
        </div>
      </div>
    </div>
  )
}
