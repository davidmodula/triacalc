import React, { useState, useRef, useEffect } from 'react'
import { X, Copy, FlipHorizontal2, AlertCircle } from 'lucide-react'
import TriangleCanvas from './TriangleCanvas'
import {
  LENGTH_UNITS,
  DROP_UNITS,
  formatMeters,
  formatMetersToFeetInches,
  formatAngle,
  formatRatioFromTan,
  formatNumber,
  formatSig,
  formatArea,
  unitSuffix,
  angleSuffix,
} from '../utils/units'
import { solveRightTriangle, solveGeneralTriangle } from '../utils/geometry'
import {
  SIDE_KEYS,
  ANGLE_KEYS,
  SLOPE_KEYS,
  isSideKey,
  isAngleKey,
  isSlopeKey,
  parseField,
  formatField,
  tanToDeg,
  dropFactor,
} from '../utils/fields'
import { copyToClipboard } from '../utils/clipboard'

const SESSION_KEY = 'triacalc_session_v1'

const SIDE_META = {
  a: {
    hintRight: 'Haut.',
    colorText: 'text-emerald-600 dark:text-emerald-400',
    ringUser: 'border-emerald-500 ring-1 ring-emerald-500/30 bg-emerald-500/5',
  },
  b: {
    hintRight: 'Base',
    colorText: 'text-sky-600 dark:text-sky-400',
    ringUser: 'border-sky-500 ring-1 ring-sky-500/30 bg-sky-500/5',
  },
  c: {
    hintRight: 'Hyp.',
    colorText: 'text-amber-600 dark:text-amber-400',
    ringUser: 'border-amber-500 ring-1 ring-amber-500/30 bg-amber-500/5',
  },
}

const LABEL = 'text-slate-500 dark:text-slate-400'
const PLACEHOLDER = 'placeholder:text-slate-400 dark:placeholder:text-slate-600'

function keyLabel(k) {
  if (isSideKey(k)) return `Côté ${k}`
  if (isAngleKey(k)) return `Angle ${k}`
  return 'Pente'
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const s = JSON.parse(raw)
    if (!s || s.v !== 1 || !Array.isArray(s.userKeys) || typeof s.rawInputs !== 'object' || !s.rawInputs) return null
    return s
  } catch {
    return null
  }
}

function valueOf(key, rawInputs, pinned, ctx) {
  const raw = rawInputs[key]
  const p = pinned[key]
  if (p && p.text === raw && Number.isFinite(p.value)) return { value: p.value }
  return parseField(key, raw, ctx)
}

/**
 * Ré-exprime les saisies (keys) d'un contexte d'unités à un autre.
 * La valeur exacte est « épinglée » : le texte affiché est arrondi, mais le calcul utilise la valeur d'origine.
 */
function reexpress({ rawInputs, pinned, userKeys }, keys, oldCtx, newCtx) {
  const nextRaw = { ...rawInputs }
  const nextPinned = { ...pinned }
  for (const k of userKeys) {
    if (!keys.includes(k)) continue
    const raw = rawInputs[k]
    if (raw == null || String(raw).trim() === '') continue
    const { value } = valueOf(k, rawInputs, pinned, oldCtx)
    if (!Number.isFinite(value)) continue
    const text = formatField(k, value, newCtx)
    if (!text) continue
    nextRaw[k] = text
    nextPinned[k] = { text, value }
  }
  return { rawInputs: nextRaw, pinned: nextPinned }
}

function selectAllSoon(el) {
  if (!el) return
  // iOS ignore select() pendant le focus : on attend le prochain tour de boucle.
  setTimeout(() => {
    try {
      el.setSelectionRange(0, el.value.length)
    } catch {
      el.select?.()
    }
  }, 0)
}

export default function TriangleCalc({
  settings,
  onUpdateSettings,
  globalPreset,
  onSaveHistory,
  loadedItem,
  onConsumeLoaded,
  onToast,
  isDark,
  onSideUnitsChange,
}) {
  const [initial] = useState(loadSession)
  const [isRightMode, setIsRightMode] = useState(initial?.isRightMode ?? true)
  const [orientation, setOrientation] = useState(initial?.orientation ?? 0)
  const [sideUnits, setSideUnits] = useState(initial?.sideUnits ?? { a: 'm', b: 'm', c: 'm' })
  const [dropUnit, setDropUnit] = useState(initial?.dropUnit ?? 'mm/m')
  const [rawInputs, setRawInputs] = useState(initial?.rawInputs ?? {})
  const [userKeys, setUserKeys] = useState(initial?.userKeys ?? [])
  const [pinned, setPinned] = useState(initial?.pinned ?? {})
  const [solutions, setSolutions] = useState(Array.isArray(initial?.solutions) ? initial.solutions : [])
  const [solIndex, setSolIndex] = useState(
    Array.isArray(initial?.solutions) && initial.solIndex < initial.solutions.length ? initial.solIndex : 0
  )
  const [error, setError] = useState('')
  const [isStale, setIsStale] = useState(initial?.isStale ?? false)
  const [activeField, setActiveField] = useState(null)

  const inputRefs = useRef({})
  const unitsRef = useRef({
    angleUnit: initial?.angleUnit ?? settings.angleUnit,
    ratioMode: initial?.ratioMode ?? settings.ratioMode,
  })
  const convertingRef = useRef(false)

  const ctx = {
    sideUnits,
    angleUnit: settings.angleUnit,
    ratioMode: settings.ratioMode,
    dropUnit,
    fracDenom: settings.fracDenom,
    precision: settings.precision,
  }

  const toast = (msg) => onToast && onToast(msg)

  // ---------------------------------------------------------------
  // Changement d'unité d'angle ou de notation H:V / V:H (Réglages ou bouton)
  // -> on reconvertit les saisies au lieu de les réinterpréter.
  // ---------------------------------------------------------------
  useEffect(() => {
    const prev = unitsRef.current
    const keys = []
    if (prev.angleUnit !== settings.angleUnit) keys.push(...ANGLE_KEYS)
    if (prev.ratioMode !== settings.ratioMode) keys.push('slopeRatio')
    unitsRef.current = { angleUnit: settings.angleUnit, ratioMode: settings.ratioMode }
    if (keys.length && userKeys.some((k) => keys.includes(k))) {
      const oldCtx = { ...ctx, angleUnit: prev.angleUnit, ratioMode: prev.ratioMode }
      const r = reexpress({ rawInputs, pinned, userKeys }, keys, oldCtx, ctx)
      convertingRef.current = true
      setRawInputs(r.rawInputs)
      setPinned(r.pinned)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.angleUnit, settings.ratioMode])

  // Sauvegarde continue de la session (survit à la fermeture de l'app par l'OS)
  useEffect(() => {
    if (convertingRef.current) {
      convertingRef.current = false
      return
    }
    try {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          v: 1,
          isRightMode,
          orientation,
          sideUnits,
          dropUnit,
          rawInputs,
          userKeys,
          pinned,
          solutions,
          solIndex,
          isStale,
          angleUnit: settings.angleUnit,
          ratioMode: settings.ratioMode,
        })
      )
    } catch {
      // stockage plein ou indisponible : on ignore
    }
  }, [isRightMode, orientation, sideUnits, dropUnit, rawInputs, userKeys, pinned, solutions, solIndex, isStale, settings.angleUnit, settings.ratioMode])

  useEffect(() => {
    onSideUnitsChange && onSideUnitsChange(sideUnits)
  }, [sideUnits, onSideUnitsChange])

  const applySideUnits = (nextUnits) => {
    const changed = SIDE_KEYS.filter((k) => nextUnits[k] !== sideUnits[k])
    if (!changed.length) return
    const newCtx = { ...ctx, sideUnits: nextUnits }
    const r = reexpress({ rawInputs, pinned, userKeys }, changed, ctx, newCtx)
    setRawInputs(r.rawInputs)
    setPinned(r.pinned)
    setSideUnits(nextUnits)
  }

  const applyDropUnit = (nextDrop) => {
    const newCtx = { ...ctx, dropUnit: nextDrop }
    const r = reexpress({ rawInputs, pinned, userKeys }, ['slopeDrop'], ctx, newCtx)
    setRawInputs(r.rawInputs)
    setPinned(r.pinned)
    setDropUnit(nextDrop)
  }

  // Préréglage global m / pi / pi-po
  useEffect(() => {
    if (!globalPreset || globalPreset.seq === 0) return
    const u = globalPreset.unit
    applySideUnits({ a: u, b: u, c: u })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalPreset])

  // Rechargement depuis l'historique
  useEffect(() => {
    if (!loadedItem) return
    const it = loadedItem
    onConsumeLoaded && onConsumeLoaded()
    if (
      !Array.isArray(it.solutions) ||
      !Array.isArray(it.userKeys) ||
      !it.rawInputs ||
      typeof it.rawInputs !== 'object'
    ) {
      toast("Cette entrée d'historique est illisible.")
      return
    }
    const itemSideUnits = it.sideUnits || { a: 'm', b: 'm', c: 'm' }
    const itemDrop = it.dropUnit || 'mm/m'
    const itemCtx = {
      ...ctx,
      sideUnits: itemSideUnits,
      dropUnit: itemDrop,
      angleUnit: it.angleUnit || settings.angleUnit,
      ratioMode: it.ratioMode || settings.ratioMode,
    }
    const newCtx = { ...itemCtx, angleUnit: settings.angleUnit, ratioMode: settings.ratioMode }
    const keys = []
    if (itemCtx.angleUnit !== newCtx.angleUnit) keys.push(...ANGLE_KEYS)
    if (itemCtx.ratioMode !== newCtx.ratioMode) keys.push('slopeRatio')
    const base = { rawInputs: it.rawInputs, pinned: it.pinned || {}, userKeys: it.userKeys }
    const r = keys.length ? reexpress(base, keys, itemCtx, newCtx) : base

    setIsRightMode(!!it.isRightMode)
    setSideUnits(itemSideUnits)
    setDropUnit(itemDrop)
    setRawInputs(r.rawInputs)
    setPinned(r.pinned)
    setUserKeys(it.userKeys)
    setSolutions(it.solutions)
    setSolIndex(it.solIndex > 0 && it.solIndex < it.solutions.length ? it.solIndex : 0)
    setError('')
    setIsStale(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedItem])

  const currentSol = solutions[solIndex] || null
  const requiredCount = isRightMode ? 2 : 3

  const focusField = (key) => {
    if (isRightMode && key === 'C') return
    setActiveField(key)
    const el = inputRefs.current[key]
    if (el) {
      el.focus()
      selectAllSoon(el)
    }
  }

  const handleClearAll = () => {
    setRawInputs({})
    setPinned({})
    setUserKeys([])
    setSolutions([])
    setSolIndex(0)
    setError('')
    setIsStale(false)
    setActiveField(null)
  }

  const clearKeys = (keys) => {
    const nextRaw = { ...rawInputs }
    const nextPinned = { ...pinned }
    keys.forEach((k) => {
      delete nextRaw[k]
      delete nextPinned[k]
    })
    setRawInputs(nextRaw)
    setPinned(nextPinned)
    setUserKeys(userKeys.filter((k) => !keys.includes(k)))
    setError('')
    if (solutions.length > 0) setIsStale(true)
  }

  const handleInputChange = (key, value) => {
    setError('')
    if (value.trim() === '') {
      clearKeys([key])
      return
    }

    const nextRaw = { ...rawInputs, [key]: value }
    const nextPinned = { ...pinned }
    delete nextPinned[key]
    let keys = [...userKeys]
    const released = []

    const remove = (k) => {
      keys = keys.filter((x) => x !== k)
      delete nextRaw[k]
      delete nextPinned[k]
    }

    // Mode 90° : un seul angle ou une seule pente à la fois (remplacement direct)
    if (isRightMode && (isSlopeKey(key) || key === 'A' || key === 'B')) {
      keys.filter((k) => k !== key && (isSlopeKey(k) || k === 'A' || k === 'B')).forEach(remove)
    }

    if (!keys.includes(key)) {
      keys.push(key)
      // Trop de données : on libère la plus ancienne (en gardant au moins un côté en mode quelconque)
      while (keys.length > requiredCount) {
        const candidates = keys.filter((k) => k !== key)
        const victim =
          candidates.find((k) => isRightMode || keys.filter((x) => x !== k).some(isSideKey)) ?? candidates[0]
        remove(victim)
        released.push(victim)
      }
    }

    setRawInputs(nextRaw)
    setPinned(nextPinned)
    setUserKeys(keys)
    if (released.length) {
      toast(`${released.map(keyLabel).join(', ')} libéré automatiquement`)
    }
    if (solutions.length > 0) setIsStale(true)
  }

  const handleToggleMode = () => {
    const nextMode = !isRightMode
    const raw = { ...rawInputs }
    const pin = { ...pinned }
    let keys = [...userKeys]
    const notes = []
    const remove = (k) => {
      keys = keys.filter((x) => x !== k)
      delete raw[k]
      delete pin[k]
    }

    if (!nextMode) {
      // 90° -> quelconque : la pente devient l'angle A
      const slopeKey = keys.find(isSlopeKey)
      if (slopeKey) {
        const { value: tan } = valueOf(slopeKey, raw, pin, ctx)
        SLOPE_KEYS.forEach(remove)
        if (Number.isFinite(tan) && tan > 0 && !keys.includes('A')) {
          const deg = tanToDeg(tan)
          const text = formatField('A', deg, ctx)
          raw.A = text
          pin.A = { text, value: deg }
          keys.push('A')
          notes.push('Pente convertie en angle A')
        }
      }
    } else {
      // quelconque -> 90° : C est fixé, un seul angle aigu au maximum, 2 données au maximum
      remove('C')
      const angs = keys.filter((k) => k === 'A' || k === 'B')
      if (angs.length > 1) {
        angs.slice(0, -1).forEach((k) => {
          remove(k)
          notes.push(`${keyLabel(k)} retiré`)
        })
      }
      const ang = keys.find((k) => k === 'A' || k === 'B')
      if (ang) {
        const { value } = valueOf(ang, raw, pin, ctx)
        if (!(value > 0 && value < 90)) {
          remove(ang)
          notes.push(`${keyLabel(ang)} retiré (doit être entre 0° et 90°)`)
        }
      }
      while (keys.length > 2) {
        const victim = keys[0]
        remove(victim)
        notes.push(`${keyLabel(victim)} libéré`)
      }
    }

    setIsRightMode(nextMode)
    setRawInputs(raw)
    setPinned(pin)
    setUserKeys(keys)
    setSolutions([])
    setSolIndex(0)
    setError('')
    setIsStale(false)
    if (notes.length) toast(notes.join(' • '))
  }

  const handleCalculate = () => {
    setError('')
    const activeKeys = userKeys.filter((k) => (rawInputs[k] ?? '').trim() !== '')

    if (activeKeys.length === 0) {
      setError(
        isRightMode
          ? 'Entrez 2 valeurs (ou 1 angle/pente seul) puis appuyez sur =.'
          : 'Entrez 3 valeurs (dont au moins 1 côté) puis appuyez sur =.'
      )
      return
    }

    const parsed = { a: NaN, b: NaN, c: NaN, A: NaN, B: NaN, C: NaN }
    for (const k of activeKeys) {
      const r = valueOf(k, rawInputs, pinned, ctx)
      if (r.error || !Number.isFinite(r.value)) {
        setError(r.error || `Valeur invalide (${keyLabel(k)}).`)
        return
      }
      if (isSlopeKey(k)) parsed.A = tanToDeg(r.value)
      else parsed[k] = r.value
    }

    const res = isRightMode ? solveRightTriangle(parsed) : solveGeneralTriangle(parsed)
    if (res.error) {
      setError(res.error)
      return
    }
    setSolutions(res.solutions)
    setSolIndex(0)
    setIsStale(false)
    saveToHistory(isRightMode, activeKeys, res.solutions)
  }

  const saveToHistory = (rightMode, activeKeys, sols) => {
    if (!onSaveHistory || !sols?.length) return
    const sol = sols[0]
    const p = settings.precision
    let summary = ''
    if (sol.angleOnly) {
      summary = `A=${formatAngle(sol.A, settings.angleUnit, p)}${angleSuffix(settings.angleUnit)} → ${formatSig(sol.slopes.pct, p)} % (${formatSig(sol.slopes.pitch12, p)}/12)`
    } else {
      const part = (k) => `${k}=${formatMeters(sol[k], sideUnits[k], p, settings.fracDenom)}${unitSuffix(sideUnits[k])}`
      summary = SIDE_KEYS.map(part).join(' • ')
      if (rightMode && sol.slopes) summary += ` (${formatSig(sol.slopes.pct, p)} %)`
      if (sols.length === 2) summary += ' [Δ²]'
    }
    const keptPinned = {}
    activeKeys.forEach((k) => {
      if (pinned[k] && pinned[k].text === rawInputs[k]) keptPinned[k] = pinned[k]
    })
    onSaveHistory({
      v: 2,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      timestamp: Date.now(),
      label: '',
      isRightMode: rightMode,
      sideUnits: { ...sideUnits },
      dropUnit,
      angleUnit: settings.angleUnit,
      ratioMode: settings.ratioMode,
      rawInputs: Object.fromEntries(activeKeys.map((k) => [k, rawInputs[k]])),
      pinned: keptPinned,
      userKeys: [...activeKeys],
      solutions: sols,
      solIndex: 0,
      summary,
    })
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur()
      handleCalculate()
    }
  }

  const copyText = async (text, label) => {
    if (!text) return
    const ok = await copyToClipboard(text)
    toast(ok ? `${label} copié : ${text}` : 'Copie impossible sur cet appareil.')
  }

  // Valeur affichée dans un champ (saisie de l'utilisateur ou résultat calculé)
  const getDisplayValue = (key) => {
    if (userKeys.includes(key)) return rawInputs[key] ?? ''
    if (isRightMode && key === 'C') return formatAngle(90, settings.angleUnit, settings.precision)
    if (!currentSol) return ''
    const p = settings.precision

    if (isSideKey(key)) {
      if (currentSol.angleOnly) return ''
      return formatMeters(currentSol[key], sideUnits[key], p, settings.fracDenom)
    }
    if (isAngleKey(key)) return formatAngle(currentSol[key], settings.angleUnit, p)
    const s = currentSol.slopes
    if (s) {
      if (key === 'slopePct') return formatSig(s.pct, p)
      if (key === 'slopeRatio') return formatRatioFromTan(s.tan, settings.ratioMode, p)
      if (key === 'slopePitch') return formatSig(s.pitch12, p)
      if (key === 'slopeDrop') return formatSig(s.tan * dropFactor(dropUnit), p)
    }
    return ''
  }

  const isCalculated = (key) => {
    if (userKeys.includes(key)) return false
    if (isRightMode && key === 'C') return false
    if (!currentSol) return false
    if (isSideKey(key) && currentSol.angleOnly) return false
    return getDisplayValue(key) !== ''
  }

  // Aperçu d'interprétation des saisies pi-po (ex. « 14' 6 3/8" = 4,4291 m »)
  const piPoPreview = (key) => {
    if (sideUnits[key] !== 'pi-po' || !userKeys.includes(key)) return null
    if (activeField !== key) return null
    const raw = rawInputs[key]
    if (!raw || !raw.trim()) return null
    const { value } = valueOf(key, rawInputs, pinned, ctx)
    if (!Number.isFinite(value)) return { bad: true, text: 'Format non reconnu' }
    return {
      bad: false,
      text: `${formatMetersToFeetInches(value, settings.fracDenom)} = ${formatNumber(value, 4)} m`,
    }
  }

  const canAmbiguous = !isRightMode && solutions.length === 2
  const angleKeysUser = userKeys.filter((k) => !isSideKey(k))
  const dataReady = isRightMode
    ? userKeys.length === 2 || (userKeys.length === 1 && angleKeysUser.length === 1)
    : userKeys.length === 3 && userKeys.some(isSideKey)

  const stalePart = isStale && currentSol ? 'opacity-60' : ''
  const heightUnit = sideUnits.c

  // Champ du bloc pentes
  const SlopeBox = ({ k, label, ariaLabel, placeholder, inputMode = 'decimal', copySuffix, extra }) => {
    const isUser = userKeys.includes(k)
    const val = getDisplayValue(k)
    return (
      <div
        className={`flex items-center rounded-xl border px-2.5 transition-all ${
          isUser
            ? 'border-cyan-500 ring-1 ring-cyan-500/30 bg-cyan-500/5'
            : `border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] ${stalePart}`
        }`}
      >
        <div className="flex-1 min-w-0 py-1.5">
          {label}
          <input
            ref={(el) => (inputRefs.current[k] = el)}
            type="text"
            inputMode={inputMode}
            enterKeyHint="done"
            autoComplete="off"
            aria-label={ariaLabel}
            value={val}
            placeholder={placeholder}
            onFocus={(e) => {
              setActiveField(k)
              if (isCalculated(k)) selectAllSoon(e.target)
            }}
            onBlur={() => setActiveField((f) => (f === k ? null : f))}
            onChange={(e) => handleInputChange(k, e.target.value)}
            onKeyDown={handleKeyDown}
            className={`w-full bg-transparent text-base font-mono font-bold text-slate-900 dark:text-white focus:outline-none ${PLACEHOLDER}`}
          />
        </div>
        {isUser ? (
          <button
            type="button"
            onClick={() => clearKeys([k])}
            aria-label={`Effacer ${keyLabel(k).toLowerCase()}`}
            className="p-2 -mr-1 text-slate-500 dark:text-slate-400 hover:text-rose-500"
          >
            <X className="w-4 h-4" />
          </button>
        ) : copySuffix && val ? (
          <button
            type="button"
            onClick={() => copyText(`${val}${copySuffix}`, 'Pente')}
            aria-label="Copier la valeur"
            className="p-2 -mr-1 text-slate-500 dark:text-slate-400 hover:text-cyan-500"
          >
            <Copy className="w-4 h-4" />
          </button>
        ) : null}
        {extra}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 pb-28">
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

      {/* Statut */}
      <div className="flex items-center justify-between px-1 text-xs" aria-live="polite">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 font-medium ${LABEL}`}>
            <span className={`w-2 h-2 rounded-full ${dataReady ? 'bg-emerald-500' : 'bg-sky-500'}`} />
            {isRightMode ? `${userKeys.length}/2 données (ou 1 angle/pente)` : `${userKeys.length}/3 données`}
          </span>
          {isStale && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              Appuyez sur =
            </span>
          )}
        </div>
        {canAmbiguous && (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
            Solution {solIndex + 1} / 2 (Δ²)
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Grille principale : côtés & angles */}
      <div className="flex flex-col gap-3">
        {/* CÔTÉS : pleine largeur pour lire les valeurs pi-po complètes */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${LABEL}`}>Côtés</span>
            <span className={`text-[10px] ${LABEL}`}>Multi-unités</span>
          </div>

          {SIDE_KEYS.map((key) => {
            const meta = SIDE_META[key]
            const isUser = userKeys.includes(key)
            const isCalc = isCalculated(key)
            const val = getDisplayValue(key)
            const unit = sideUnits[key]
            const preview = piPoPreview(key)

            return (
              <div key={key} className="flex flex-col gap-0.5">
                <div
                  className={`relative flex items-center rounded-xl border transition-all bg-white dark:bg-[#111B2E] ${
                    isUser
                      ? meta.ringUser
                      : isCalc
                      ? `border-slate-200 dark:border-slate-700/80 ${isStale ? 'opacity-60' : ''}`
                      : 'border-slate-200 dark:border-slate-800 focus-within:border-sky-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => focusField(key)}
                    aria-label={`Aller au côté ${key}`}
                    className="flex flex-col items-center justify-center pl-2.5 pr-1.5 py-2 shrink-0 leading-none"
                  >
                    <span className={`text-sm font-extrabold ${meta.colorText}`}>{key}</span>
                    {isRightMode && <span className={`text-[10px] font-medium mt-0.5 ${LABEL}`}>{meta.hintRight}</span>}
                  </button>

                  <input
                    ref={(el) => (inputRefs.current[key] = el)}
                    type="text"
                    inputMode={unit === 'pi-po' ? 'text' : 'decimal'}
                    enterKeyHint="done"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label={`Côté ${key} (${unit})`}
                    value={val}
                    placeholder={unit === 'pi-po' ? `14' 6"` : '—'}
                    onFocus={(e) => {
                      setActiveField(key)
                      if (isCalc) selectAllSoon(e.target)
                    }}
                    onBlur={() => setActiveField((f) => (f === key ? null : f))}
                    onChange={(e) => handleInputChange(key, e.target.value)}
                    onKeyDown={handleKeyDown}
                    className={`w-full min-w-0 bg-transparent py-2.5 text-sm font-mono focus:outline-none ${
                      isUser ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-200'
                    } ${PLACEHOLDER}`}
                  />

                  {isUser ? (
                    <button
                      type="button"
                      onClick={() => clearKeys([key])}
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-500 transition-colors shrink-0"
                      aria-label={`Effacer le côté ${key}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : isCalc ? (
                    <button
                      type="button"
                      onClick={() => copyText(`${val}${unitSuffix(unit)}`, `Côté ${key}`)}
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-sky-500 transition-colors shrink-0"
                      aria-label={`Copier le côté ${key}`}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  ) : null}

                  <select
                    aria-label={`Unité du côté ${key}`}
                    value={unit}
                    onChange={(e) => applySideUnits({ ...sideUnits, [key]: e.target.value })}
                    className="mr-1.5 pl-1.5 pr-1 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 cursor-pointer shrink-0"
                  >
                    {LENGTH_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
                {preview && (
                  <span
                    className={`px-2 text-[11px] font-mono truncate ${
                      preview.bad ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {preview.text}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {/* ANGLES : cellules compactes (lettre au-dessus, valeur sur toute la largeur) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${LABEL}`}>
              Angles ({settings.angleUnit === 'deg' ? '°' : settings.angleUnit === 'dms' ? 'DMS' : settings.angleUnit})
            </span>
            <span className={`text-[10px] ${LABEL}`}>
              {isRightMode ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">C = 90° (fixe)</span>
              ) : (
                'Σ = 180°'
              )}
            </span>
          </div>

          <div className={`grid gap-2 ${isRightMode ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {(isRightMode ? ['A', 'B'] : ANGLE_KEYS).map((key) => {
              const isUser = userKeys.includes(key)
              const isCalc = isCalculated(key)
              const val = getDisplayValue(key)

              return (
                <div
                  key={key}
                  className={`relative flex flex-col rounded-xl border transition-all px-2.5 pt-1.5 ${
                    isUser
                      ? 'bg-violet-500/5 border-violet-500 ring-1 ring-violet-500/30'
                      : isCalc
                      ? `bg-white dark:bg-[#111B2E] border-slate-200 dark:border-slate-700/80 ${isStale ? 'opacity-60' : ''}`
                      : 'bg-white dark:bg-[#111B2E] border-slate-200 dark:border-slate-800 focus-within:border-violet-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 min-h-[22px]">
                    <button
                      type="button"
                      onClick={() => focusField(key)}
                      aria-label={`Aller à l'angle ${key}`}
                      className="flex items-baseline gap-1.5 leading-none"
                    >
                      <span className="text-sm font-extrabold text-violet-700 dark:text-violet-400">{key}</span>
                      {isRightMode && key === 'A' && <span className={`text-[10px] font-medium ${LABEL}`}>Pente</span>}
                    </button>
                    {isUser ? (
                      <button
                        type="button"
                        onClick={() => clearKeys([key])}
                        className="p-1 -mr-1 text-slate-500 dark:text-slate-400 hover:text-rose-500 transition-colors"
                        aria-label={`Effacer l'angle ${key}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    ) : isCalc ? (
                      <button
                        type="button"
                        onClick={() => copyText(`${val}${angleSuffix(settings.angleUnit)}`, `Angle ${key}`)}
                        className="p-1 -mr-1 text-slate-500 dark:text-slate-400 hover:text-violet-500 transition-colors"
                        aria-label={`Copier l'angle ${key}`}
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    ) : null}
                  </div>

                  <input
                    ref={(el) => (inputRefs.current[key] = el)}
                    type="text"
                    inputMode={settings.angleUnit === 'dms' ? 'text' : 'decimal'}
                    enterKeyHint="done"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label={`Angle ${key}`}
                    value={val}
                    placeholder={settings.angleUnit === 'dms' ? `6° 07' 12"` : '—'}
                    onFocus={(e) => {
                      setActiveField(key)
                      if (isCalc) selectAllSoon(e.target)
                    }}
                    onBlur={() => setActiveField((f) => (f === key ? null : f))}
                    onChange={(e) => handleInputChange(key, e.target.value)}
                    onKeyDown={handleKeyDown}
                    className={`w-full min-w-0 bg-transparent pb-2 pt-0.5 text-sm font-mono focus:outline-none ${
                      isUser ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-200'
                    } ${PLACEHOLDER}`}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bloc pentes bidirectionnel (mode 90°) */}
      {isRightMode && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              Pente & Conversion (Angle A)
            </span>
            <span className={`text-[10px] ${LABEL}`}>Saisissez ou lisez</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {SlopeBox({
              k: 'slopePct',
              ariaLabel: 'Pente (%)',
              label: <label className={`block text-[11px] font-semibold ${LABEL}`}>Pente (%)</label>,
              placeholder: 'ex. 10,72',
              copySuffix: ' %',
            })}
            {SlopeBox({
              k: 'slopeRatio',
              ariaLabel: 'Ratio talus',
              inputMode: 'text',
              label: (
                <div className="flex items-center justify-between gap-1">
                  <label className={`text-[11px] font-semibold ${LABEL}`}>Ratio talus</label>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ratioMode: settings.ratioMode === 'HV' ? 'VH' : 'HV' })}
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-cyan-800 dark:text-cyan-300"
                    aria-label="Basculer la notation H:V / V:H"
                  >
                    {settings.ratioMode === 'HV' ? 'H : V' : 'V : H'}
                  </button>
                </div>
              ),
              placeholder: settings.ratioMode === 'HV' ? 'ex. 2:1' : 'ex. 1:10',
              copySuffix: '',
            })}
            {SlopeBox({
              k: 'slopePitch',
              ariaLabel: 'Toiture (po/12)',
              label: <label className={`block text-[11px] font-semibold ${LABEL}`}>Toiture (po/12)</label>,
              placeholder: 'ex. 4',
              copySuffix: '/12',
            })}
            {SlopeBox({
              k: 'slopeDrop',
              ariaLabel: 'Chute',
              label: <label className={`block text-[11px] font-semibold ${LABEL}`}>Chute</label>,
              placeholder: 'ex. 20',
              copySuffix: ` ${dropUnit}`,
              extra: (
                <select
                  aria-label="Unité de chute"
                  value={dropUnit}
                  onChange={(e) => applyDropUnit(e.target.value)}
                  className="ml-1 px-1.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  {DROP_UNITS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              ),
            })}
          </div>

          {currentSol?.slopes && (
            <div
              className={`mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono text-slate-700 dark:text-slate-300 ${stalePart}`}
            >
              <span>
                <strong className="text-violet-600 dark:text-violet-400">A :</strong> {formatNumber(currentSol.A, settings.precision)}°
              </span>
              <span>{currentSol.slopes.dms}</span>
              <span>{formatNumber(currentSol.slopes.rad, 4)} rad</span>
              <span>{formatNumber(currentSol.slopes.grad, settings.precision)} grad</span>
            </div>
          )}
        </div>
      )}

      {/* Métriques bonus */}
      {currentSol && !currentSol.angleOnly && (
        <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 transition-opacity ${isStale ? 'opacity-60' : ''}`}>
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
            <div className={`text-[11px] font-semibold uppercase tracking-wide ${LABEL}`}>Aire</div>
            <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
              {formatArea(currentSol.area, 'm2', settings.precision)} m²
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {formatArea(currentSol.area, 'pi2', settings.precision)} pi²
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                `${formatMeters(currentSol.perimeter, sideUnits.b, settings.precision, settings.fracDenom)}${unitSuffix(sideUnits.b)}`,
                'Périmètre'
              )
            }
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-sky-500/50 transition-colors"
          >
            <div className={`text-[11px] font-semibold uppercase tracking-wide ${LABEL}`}>Périmètre</div>
            <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
              {formatMeters(currentSol.perimeter, sideUnits.b, settings.precision, settings.fracDenom)}
              {unitSuffix(sideUnits.b)}
            </div>
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {formatMeters(currentSol.perimeter, sideUnits.b === 'm' ? 'pi-po' : 'm', settings.precision, settings.fracDenom)}
              {sideUnits.b === 'm' ? '' : ' m'}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                `${formatMeters(isRightMode ? currentSol.heightToC : currentSol.height, heightUnit, settings.precision, settings.fracDenom)}${unitSuffix(heightUnit)}`,
                'Hauteur'
              )
            }
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-sky-500/50 transition-colors"
          >
            <div className={`text-[11px] font-semibold uppercase tracking-wide ${LABEL}`}>
              {isRightMode ? 'Hauteur (sur c)' : 'Hauteur (h)'}
            </div>
            <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
              {formatMeters(isRightMode ? currentSol.heightToC : currentSol.height, heightUnit, settings.precision, settings.fracDenom)}
              {unitSuffix(heightUnit)}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              {isRightMode ? 'Perp. à l’hypoténuse' : 'Perp. à la base c'}
            </div>
          </button>

          {isRightMode && currentSol.slopes ? (
            <button
              type="button"
              onClick={() => copyText(formatNumber(currentSol.slopes.slopeFactor, 4), 'Facteur de pente')}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2 hover:border-cyan-500/50 transition-colors"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-400">
                Facteur pente
              </div>
              <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {formatNumber(currentSol.slopes.slopeFactor, 4)}×
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">Long. inclinée / horiz.</div>
            </button>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2">
              <div className={`text-[11px] font-semibold uppercase tracking-wide ${LABEL}`}>Angle A (DMS)</div>
              <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {formatAngle(currentSol.A, 'dms', 0)}
              </div>
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                {formatAngle(currentSol.A, 'rad', 4)} rad
              </div>
            </div>
          )}
        </div>
      )}

      {/* Barre d'action fixe au pouce */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0B1221]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 pt-2.5 pb-safe">
        <div className="max-w-xl mx-auto grid grid-cols-5 gap-2">
          <button
            type="button"
            onClick={handleClearAll}
            className="h-12 rounded-xl font-extrabold text-base bg-orange-500 hover:bg-orange-600 active:scale-95 text-white shadow-sm shadow-orange-500/25 transition-all"
            aria-label="Tout effacer"
          >
            C
          </button>

          <button
            type="button"
            disabled={!canAmbiguous}
            onClick={() => canAmbiguous && setSolIndex((i) => (i === 0 ? 1 : 0))}
            className={`h-12 rounded-xl font-bold text-sm flex flex-col items-center justify-center leading-tight transition-all active:scale-95 ${
              canAmbiguous
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/30 ring-2 ring-indigo-400/50'
                : 'bg-slate-200/80 dark:bg-slate-800/70 text-slate-500 dark:text-slate-500 cursor-not-allowed'
            }`}
            aria-label="Basculer entre les 2 solutions possibles (cas ambigu)"
          >
            <span>Δ²</span>
            {canAmbiguous && <span className="text-[10px] font-semibold">{solIndex + 1}/2</span>}
          </button>

          <button
            type="button"
            onClick={handleToggleMode}
            aria-pressed={isRightMode}
            className={`h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-0.5 transition-all active:scale-95 border ${
              isRightMode
                ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-400'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
            aria-label={isRightMode ? 'Mode triangle rectangle actif — passer en quelconque' : 'Mode quelconque actif — passer en triangle rectangle'}
          >
            <span>90°∠</span>
          </button>

          <button
            type="button"
            disabled={!isRightMode}
            onClick={() => setOrientation((o) => (o + 1) % 4)}
            className={`h-12 rounded-xl flex items-center justify-center transition-all active:scale-95 border ${
              isRightMode
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-500'
                : 'bg-slate-100/50 dark:bg-slate-900/50 border-slate-200/50 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 cursor-not-allowed'
            }`}
            aria-label="Pivoter ou inverser le dessin du triangle"
          >
            <FlipHorizontal2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleCalculate}
            className={`h-12 rounded-xl font-black text-2xl bg-sky-500 hover:bg-sky-400 active:scale-95 text-white shadow-md shadow-sky-500/30 transition-all flex items-center justify-center ${
              isStale ? 'ring-2 ring-amber-400 animate-pulse' : ''
            }`}
            aria-label="Calculer"
          >
            =
          </button>
        </div>
      </div>
    </div>
  )
}
