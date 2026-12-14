import React, { useState, useEffect } from 'react'
import { Copy, TrendingUp, TrendingDown, AlertCircle, Compass, Ruler, Mountain } from 'lucide-react'
import {
  LENGTH_UNITS,
  AREA_UNITS,
  parseLengthToMeters,
  formatMeters,
  parseAreaToSqM,
  formatArea,
  parseAngleToDeg,
  formatDegToDMS,
  parseRatioToTan,
  formatRatioFromTan,
  formatNumber,
  formatSig,
  angleToSlopes,
  parseSimpleOrFraction,
  unitSuffix,
} from '../utils/units'
import { solveElevationTarget, solveElevationSlope } from '../utils/geometry'
import { copyToClipboard } from '../utils/clipboard'

const STORE_KEY = 'triacalc_converter_v1'
const LABEL = 'text-slate-500 dark:text-slate-400'
const PLACEHOLDER = 'placeholder:text-slate-400 dark:placeholder:text-slate-600'

function loadStore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null')
    return s && s.v === 1 ? s : {}
  } catch {
    return {}
  }
}

function StaleBadge() {
  return (
    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
      Appuyez sur =
    </span>
  )
}

function ErrorLine({ children }) {
  return (
    <div role="alert" className="flex items-center gap-2 text-sm text-rose-700 dark:text-rose-400 font-medium">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

/** Ajoute ou retire le signe moins (le clavier décimal d'iOS n'en a pas). */
function toggleSign(str) {
  const s = String(str ?? '').trim()
  if (!s) return '-'
  return s.startsWith('-') ? s.slice(1) : `-${s.replace(/^\+/, '')}`
}

export default function QuickConverter({ settings, onToast, isDark }) {
  const [store] = useState(loadStore)
  const [subTab, setSubTab] = useState(store.subTab ?? 'slope')

  const ratioLabel = settings.ratioMode === 'HV' ? 'H:V' : 'V:H'

  // ========================================================
  // 1. CONVERTISSEUR PENTES / ANGLES
  // ========================================================
  const [slopeSource, setSlopeSource] = useState(store.slopeSource ?? 'deg')
  const [slopeRaw, setSlopeRaw] = useState(store.slopeRaw ?? '')
  const [slopeResult, setSlopeResult] = useState(null)
  const [slopeStale, setSlopeStale] = useState(false)
  const [slopeError, setSlopeError] = useState('')

  const SLOPE_FIELDS = [
    { id: 'deg', label: 'Degrés (°)', placeholder: 'ex. 6,12' },
    { id: 'pct', label: 'Pente (%)', placeholder: 'ex. 10,72' },
    { id: 'pitch', label: 'Toiture (/12)', placeholder: 'ex. 4' },
    { id: 'ratio', label: `Ratio (${ratioLabel})`, placeholder: settings.ratioMode === 'HV' ? 'ex. 2:1' : 'ex. 1:10' },
    { id: 'mmm', label: 'Chute (mm/m)', placeholder: 'ex. 20' },
    { id: 'cmm', label: 'Chute (cm/m)', placeholder: 'ex. 2' },
    { id: 'inft', label: 'Chute (po/pi)', placeholder: 'ex. 1/4' },
    { id: 'dms', label: `DMS (° ' ")`, placeholder: `6° 07' 12"` },
    { id: 'rad', label: 'Radians (rad)', placeholder: 'ex. 0,1068' },
    { id: 'grad', label: 'Grades (grad)', placeholder: 'ex. 6,8' },
  ]

  const runSlopeConvert = () => {
    setSlopeError('')
    const raw = slopeRaw.trim()
    if (!raw) {
      setSlopeError('Entrez une valeur puis appuyez sur =.')
      return
    }
    let deg = NaN
    const v = parseSimpleOrFraction(raw)
    const fromTan = (t) => (Number.isFinite(t) && t > 0 ? (Math.atan(t) * 180) / Math.PI : NaN)
    if (['deg', 'dms', 'rad', 'grad'].includes(slopeSource)) deg = parseAngleToDeg(raw, slopeSource)
    else if (slopeSource === 'pct' || slopeSource === 'cmm') deg = fromTan(v / 100)
    else if (slopeSource === 'pitch' || slopeSource === 'inft') deg = fromTan(v / 12)
    else if (slopeSource === 'mmm') deg = fromTan(v / 1000)
    else if (slopeSource === 'ratio') deg = fromTan(parseRatioToTan(raw, settings.ratioMode))

    if (!Number.isFinite(deg) || deg <= 0 || deg >= 90) {
      setSlopeError(
        slopeSource === 'dms'
          ? "Valeur invalide : format 6° 07' 12\", angle entre 0° et 90°, minutes et secondes < 60."
          : 'Entrez une valeur valide correspondant à un angle entre 0° et 90°.'
      )
      return
    }
    setSlopeResult(angleToSlopes(deg))
    setSlopeStale(false)
  }

  // ========================================================
  // 2. CONVERTISSEUR LONGUEURS / SURFACES
  // ========================================================
  const [measureMode, setMeasureMode] = useState(store.measureMode ?? 'length')
  const [measureUnit, setMeasureUnit] = useState(store.measureUnit ?? 'm')
  const [measureRaw, setMeasureRaw] = useState(store.measureRaw ?? '')
  const [measureMeters, setMeasureMeters] = useState(null)
  const [measureSourceUnit, setMeasureSourceUnit] = useState(null)
  const [measureStale, setMeasureStale] = useState(false)
  const [measureError, setMeasureError] = useState('')

  const runMeasureConvert = () => {
    setMeasureError('')
    const raw = measureRaw.trim()
    if (!raw) {
      setMeasureError('Entrez une mesure puis appuyez sur =.')
      return
    }
    const val = measureMode === 'length' ? parseLengthToMeters(raw, measureUnit) : parseAreaToSqM(raw, measureUnit)
    if (!Number.isFinite(val) || val < 0) {
      setMeasureError(
        measureMode === 'length'
          ? measureUnit === 'pi-po'
            ? `Mesure invalide (ex. 14' 6 3/8", 14 6 3/8 ou 3/4").`
            : 'Mesure de longueur invalide.'
          : 'Mesure de surface invalide.'
      )
      return
    }
    setMeasureMeters(val)
    setMeasureSourceUnit(measureUnit)
    setMeasureStale(false)
  }

  // ========================================================
  // 3. CALCULATEUR D'ÉLÉVATION
  // ========================================================
  const [elevMode, setElevMode] = useState(store.elevMode ?? 'target')
  const [elevUnit, setElevUnit] = useState(store.elevUnit ?? 'm')
  const [distUnit, setDistUnit] = useState(store.distUnit ?? 'm')
  const [startElevRaw, setStartElevRaw] = useState(store.startElevRaw ?? '100')
  const [endElevRaw, setEndElevRaw] = useState(store.endElevRaw ?? '')
  const [distRaw, setDistRaw] = useState(store.distRaw ?? '')
  const [elevSlopeRaw, setElevSlopeRaw] = useState(store.elevSlopeRaw ?? '')
  const [elevSlopeUnit, setElevSlopeUnit] = useState(store.elevSlopeUnit ?? 'pct')
  const [elevDirection, setElevDirection] = useState(store.elevDirection ?? 1)
  const [elevResult, setElevResult] = useState(null)
  const [elevResultUnits, setElevResultUnits] = useState({ elev: 'm', dist: 'm' })
  const [elevStale, setElevStale] = useState(false)
  const [elevError, setElevError] = useState('')

  const ELEV_SLOPE_UNITS = [
    { id: 'pct', label: '%' },
    { id: 'deg', label: '°' },
    { id: 'ratio', label: ratioLabel },
    { id: 'pitch', label: '/12' },
    { id: 'mmm', label: 'mm/m' },
  ]

  // Sauvegarde des saisies (pas des résultats : ils se recalculent avec =)
  useEffect(() => {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          v: 1,
          subTab,
          slopeSource,
          slopeRaw,
          measureMode,
          measureUnit,
          measureRaw,
          elevMode,
          elevUnit,
          distUnit,
          startElevRaw,
          endElevRaw,
          distRaw,
          elevSlopeRaw,
          elevSlopeUnit,
          elevDirection,
        })
      )
    } catch {
      // ignore
    }
  }, [subTab, slopeSource, slopeRaw, measureMode, measureUnit, measureRaw, elevMode, elevUnit, distUnit, startElevRaw, endElevRaw, distRaw, elevSlopeRaw, elevSlopeUnit, elevDirection])

  const markElevStale = () => elevResult && setElevStale(true)

  const runElevationCalc = () => {
    setElevError('')
    const startM = parseLengthToMeters(startElevRaw, elevUnit)
    const distM = parseLengthToMeters(distRaw, distUnit)
    if (!Number.isFinite(startM)) {
      setElevError("Élévation de départ invalide.")
      return
    }
    if (!Number.isFinite(distM)) {
      setElevError('Distance horizontale invalide.')
      return
    }

    let res
    if (elevMode === 'target') {
      const rawS = elevSlopeRaw.trim()
      if (!rawS) {
        setElevError('Entrez la pente souhaitée.')
        return
      }
      let tanVal = NaN
      if (elevSlopeUnit === 'pct') tanVal = parseSimpleOrFraction(rawS) / 100
      else if (elevSlopeUnit === 'deg') {
        const d = parseAngleToDeg(rawS, 'deg')
        if (Number.isFinite(d) && d >= 0 && d < 90) tanVal = Math.tan((d * Math.PI) / 180)
      } else if (elevSlopeUnit === 'ratio') tanVal = parseRatioToTan(rawS, settings.ratioMode)
      else if (elevSlopeUnit === 'pitch') tanVal = parseSimpleOrFraction(rawS) / 12
      else if (elevSlopeUnit === 'mmm') tanVal = parseSimpleOrFraction(rawS) / 1000

      res = solveElevationTarget({ startElevM: startM, distM, tanSlope: tanVal, direction: elevDirection })
    } else {
      const endM = parseLengthToMeters(endElevRaw, elevUnit)
      if (!Number.isFinite(endM)) {
        setElevError("Élévation d'arrivée invalide.")
        return
      }
      res = solveElevationSlope({ startElevM: startM, endElevM: endM, distM })
    }
    if (res.error) {
      setElevError(res.error)
      return
    }
    setElevResult(res)
    setElevResultUnits({ elev: elevUnit, dist: distUnit })
    setElevStale(false)
  }

  const copyVal = async (text, label) => {
    if (!text) return
    const ok = await copyToClipboard(text)
    onToast && onToast(ok ? `${label} copié : ${text}` : 'Copie impossible sur cet appareil.')
  }

  const p = settings.precision
  const elevPrec = Math.max(p, 3)
  const eu = elevResultUnits.elev
  const du = elevResultUnits.dist

  const inputCls = `w-full bg-transparent text-base font-mono font-bold text-slate-900 dark:text-white focus:outline-none ${PLACEHOLDER}`
  const unitSelectCls =
    'px-2 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'

  const SignButton = ({ value, onChange, label }) => (
    <button
      type="button"
      onClick={() => {
        onChange(toggleSign(value))
        markElevStale()
      }}
      className="w-9 h-9 shrink-0 rounded-lg font-black text-base bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:scale-95"
      aria-label={`Changer le signe de ${label}`}
    >
      ±
    </button>
  )

  return (
    <div className="flex flex-col gap-3 pb-10">
      {/* Sous-onglets */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800" role="tablist">
        {[
          { id: 'slope', label: 'Pentes', icon: Compass },
          { id: 'length', label: 'Unités', icon: Ruler },
          { id: 'elevation', label: 'Élévation', icon: Mountain },
        ].map((tab) => {
          const Icon = tab.icon
          const active = subTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all ${
                active
                  ? 'bg-white dark:bg-[#162238] text-sky-700 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* ================= PENTES & ANGLES ================= */}
      {subTab === 'slope' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                Convertisseur d'angle & pente
              </h2>
              {slopeStale && slopeResult && <StaleBadge />}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                aria-label="Type de valeur saisie"
                value={slopeSource}
                onChange={(e) => {
                  setSlopeSource(e.target.value)
                  setSlopeError('')
                  if (slopeResult) setSlopeStale(true)
                }}
                className="sm:w-44 px-3 py-2.5 rounded-xl text-sm font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              >
                {SLOPE_FIELDS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>

              <div className="flex flex-1 gap-2">
                <input
                  type="text"
                  inputMode={slopeSource === 'dms' || slopeSource === 'ratio' ? 'text' : 'decimal'}
                  enterKeyHint="done"
                  autoComplete="off"
                  aria-label="Valeur à convertir"
                  value={slopeRaw}
                  onChange={(e) => {
                    setSlopeRaw(e.target.value)
                    setSlopeError('')
                    if (slopeResult) setSlopeStale(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur()
                      runSlopeConvert()
                    }
                  }}
                  placeholder={SLOPE_FIELDS.find((f) => f.id === slopeSource)?.placeholder}
                  className={`flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 font-mono font-bold text-base text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 ${PLACEHOLDER}`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSlopeRaw('')
                    setSlopeResult(null)
                    setSlopeError('')
                    setSlopeStale(false)
                  }}
                  className="px-3.5 rounded-xl font-extrabold text-sm bg-orange-500 hover:bg-orange-600 text-white active:scale-95 transition-all"
                  aria-label="Effacer"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={runSlopeConvert}
                  className="px-4 rounded-xl font-black text-xl bg-sky-500 hover:bg-sky-400 text-white active:scale-95 transition-all shadow-sm shadow-sky-500/30"
                  aria-label="Convertir"
                >
                  =
                </button>
              </div>
            </div>

            {slopeError && <ErrorLine>{slopeError}</ErrorLine>}
          </div>

          {slopeResult && (
            <div className={`grid grid-cols-2 gap-2 transition-opacity ${slopeStale ? 'opacity-60' : ''}`}>
              {[
                { label: 'Pente (%)', val: `${formatSig(slopeResult.pct, p)} %`, accent: 'text-cyan-700 dark:text-cyan-400' },
                { label: 'Degrés (°)', val: `${formatNumber(slopeResult.deg, p)}°`, accent: 'text-violet-700 dark:text-violet-400' },
                { label: 'Toiture (/12)', val: `${formatSig(slopeResult.pitch12, p)} / 12`, accent: 'text-amber-700 dark:text-amber-400' },
                { label: `Ratio (${ratioLabel})`, val: formatRatioFromTan(slopeResult.tan, settings.ratioMode, p), accent: 'text-emerald-700 dark:text-emerald-400' },
                { label: 'Chute (mm/m)', val: `${formatSig(slopeResult.dropMMM, p)} mm/m` },
                { label: 'Chute (cm/m)', val: `${formatSig(slopeResult.dropCMM, p)} cm/m` },
                { label: 'Chute (po/pi)', val: `${formatSig(slopeResult.dropInFt, p)} po/pi` },
                { label: 'DMS', val: formatDegToDMS(slopeResult.deg, p >= 3 ? 1 : 0) },
                { label: 'Radians', val: `${formatNumber(slopeResult.rad, Math.max(p, 4))} rad` },
                { label: 'Grades', val: `${formatNumber(slopeResult.grad, p)} grad` },
                { label: 'Angle complém. (90°−A)', val: `${formatNumber(90 - slopeResult.deg, p)}°` },
                { label: 'Facteur de pente', val: `${formatNumber(slopeResult.slopeFactor, 4)}×` },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => copyVal(item.val, item.label)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2.5 hover:border-sky-500/60 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-semibold uppercase tracking-wide ${LABEL}`}>{item.label}</span>
                    <Copy className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-sky-500" />
                  </div>
                  <div className={`text-sm font-mono font-bold mt-0.5 ${item.accent || 'text-slate-900 dark:text-white'}`}>
                    {item.val}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= LONGUEURS & SURFACES ================= */}
      {subTab === 'length' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">Métrique ↔ Impérial</h2>
              {measureStale && measureMeters !== null && <StaleBadge />}
              <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                {[
                  { id: 'length', label: 'Longueurs', unit: 'm' },
                  { id: 'area', label: 'Surfaces', unit: 'm2' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={measureMode === m.id}
                    onClick={() => {
                      setMeasureMode(m.id)
                      setMeasureUnit(m.unit)
                      setMeasureMeters(null)
                      setMeasureError('')
                      setMeasureStale(false)
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                      measureMode === m.id ? 'bg-sky-500 text-white' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                aria-label="Unité de la mesure saisie"
                value={measureUnit}
                onChange={(e) => {
                  setMeasureUnit(e.target.value)
                  setMeasureError('')
                  if (measureMeters !== null) setMeasureStale(true)
                }}
                className="sm:w-44 px-3 py-2.5 rounded-xl text-sm font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              >
                {(measureMode === 'length' ? LENGTH_UNITS : AREA_UNITS).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.label})
                  </option>
                ))}
              </select>

              <div className="flex flex-1 gap-2">
                <input
                  type="text"
                  inputMode={measureUnit === 'pi-po' ? 'text' : 'decimal'}
                  enterKeyHint="done"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Mesure à convertir"
                  value={measureRaw}
                  onChange={(e) => {
                    setMeasureRaw(e.target.value)
                    setMeasureError('')
                    if (measureMeters !== null) setMeasureStale(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur()
                      runMeasureConvert()
                    }
                  }}
                  placeholder={measureUnit === 'pi-po' ? `ex. 14' 6 3/8"` : 'ex. 12,5'}
                  className={`flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 font-mono font-bold text-base text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 ${PLACEHOLDER}`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setMeasureRaw('')
                    setMeasureMeters(null)
                    setMeasureError('')
                    setMeasureStale(false)
                  }}
                  className="px-3.5 rounded-xl font-extrabold text-sm bg-orange-500 hover:bg-orange-600 text-white active:scale-95 transition-all"
                  aria-label="Effacer"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={runMeasureConvert}
                  className="px-4 rounded-xl font-black text-xl bg-sky-500 hover:bg-sky-400 text-white active:scale-95 transition-all shadow-sm shadow-sky-500/30"
                  aria-label="Convertir"
                >
                  =
                </button>
              </div>
            </div>

            {measureError && <ErrorLine>{measureError}</ErrorLine>}
          </div>

          {measureMeters !== null && (
            <div className={`grid grid-cols-2 gap-2 transition-opacity ${measureStale ? 'opacity-60' : ''}`}>
              {(measureMode === 'length' ? LENGTH_UNITS : AREA_UNITS).map((u) => {
                const formatted =
                  measureMode === 'length'
                    ? formatMeters(measureMeters, u.id, p, settings.fracDenom)
                    : formatArea(measureMeters, u.id, p)
                const display = u.id === 'pi-po' ? formatted : `${formatted} ${u.label}`
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => copyVal(display, u.name)}
                    className={`group text-left rounded-xl border px-3 py-2.5 transition-all ${
                      u.id === measureSourceUnit
                        ? 'border-sky-500/50 bg-sky-500/5 dark:bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-sky-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[11px] font-semibold uppercase tracking-wide ${LABEL}`}>{u.name}</span>
                      <Copy className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-sky-500" />
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">{display}</div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= ÉLÉVATION ================= */}
      {subTab === 'elevation' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {[
                { id: 'target', label: 'Trouver élévation finale' },
                { id: 'slope', label: 'Pente entre 2 élévations' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={elevMode === m.id}
                  onClick={() => {
                    setElevMode(m.id)
                    setElevResult(null)
                    setElevError('')
                    setElevStale(false)
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                    elevMode === m.id ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Élévation départ */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                <SignButton value={startElevRaw} onChange={setStartElevRaw} label="l'élévation de départ" />
                <div className="flex-1 min-w-0">
                  <label htmlFor="elev-start" className="block text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                    Élévation départ (A)
                  </label>
                  <input
                    id="elev-start"
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="done"
                    autoComplete="off"
                    value={startElevRaw}
                    onChange={(e) => {
                      setStartElevRaw(e.target.value)
                      markElevStale()
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                    placeholder="ex. 100,000"
                    className={inputCls}
                  />
                </div>
                <select
                  aria-label="Unité des élévations"
                  value={elevUnit}
                  onChange={(e) => {
                    setElevUnit(e.target.value)
                    markElevStale()
                  }}
                  className={unitSelectCls}
                >
                  {LENGTH_UNITS.filter((u) => u.id !== 'pi-po').map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Élévation arrivée */}
              {elevMode === 'slope' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                  <SignButton value={endElevRaw} onChange={setEndElevRaw} label="l'élévation d'arrivée" />
                  <div className="flex-1 min-w-0">
                    <label htmlFor="elev-end" className="block text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-400">
                      Élévation arrivée (B)
                    </label>
                    <input
                      id="elev-end"
                      type="text"
                      inputMode="decimal"
                      enterKeyHint="done"
                      autoComplete="off"
                      value={endElevRaw}
                      onChange={(e) => {
                        setEndElevRaw(e.target.value)
                        markElevStale()
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                      placeholder="ex. 98,450"
                      className={inputCls}
                    />
                  </div>
                  <span className={`text-xs font-bold px-1 ${LABEL}`}>{elevUnit}</span>
                </div>
              )}

              {/* Distance horizontale */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <label htmlFor="elev-dist" className="block text-[11px] font-semibold uppercase text-sky-700 dark:text-sky-400">
                    Distance horizontale
                  </label>
                  <input
                    id="elev-dist"
                    type="text"
                    inputMode={distUnit === 'pi-po' ? 'text' : 'decimal'}
                    enterKeyHint="done"
                    autoComplete="off"
                    value={distRaw}
                    onChange={(e) => {
                      setDistRaw(e.target.value)
                      markElevStale()
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                    placeholder={distUnit === 'pi-po' ? `ex. 82' 0"` : 'ex. 25'}
                    className={inputCls}
                  />
                </div>
                <select
                  aria-label="Unité de distance"
                  value={distUnit}
                  onChange={(e) => {
                    setDistUnit(e.target.value)
                    markElevStale()
                  }}
                  className={unitSelectCls}
                >
                  {LENGTH_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Pente + direction */}
              {elevMode === 'target' && (
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <label htmlFor="elev-slope" className="block text-[11px] font-semibold uppercase text-cyan-700 dark:text-cyan-400">
                        Pente souhaitée
                      </label>
                      <input
                        id="elev-slope"
                        type="text"
                        inputMode={elevSlopeUnit === 'ratio' || elevSlopeUnit === 'deg' ? 'text' : 'decimal'}
                        enterKeyHint="done"
                        autoComplete="off"
                        value={elevSlopeRaw}
                        onChange={(e) => {
                          setElevSlopeRaw(e.target.value)
                          markElevStale()
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                        placeholder={elevSlopeUnit === 'ratio' ? (settings.ratioMode === 'HV' ? 'ex. 2:1' : 'ex. 1:50') : 'ex. 2'}
                        className={inputCls}
                      />
                    </div>
                    <select
                      aria-label="Unité de pente"
                      value={elevSlopeUnit}
                      onChange={(e) => {
                        setElevSlopeUnit(e.target.value)
                        markElevStale()
                      }}
                      className={unitSelectCls}
                    >
                      {ELEV_SLOPE_UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Sens de la pente">
                    <button
                      type="button"
                      aria-pressed={elevDirection === 1}
                      onClick={() => {
                        setElevDirection(1)
                        markElevStale()
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border text-xs font-bold py-2.5 transition-all ${
                        elevDirection === 1
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <TrendingUp className="w-4 h-4" />
                      Montée (+)
                    </button>
                    <button
                      type="button"
                      aria-pressed={elevDirection === -1}
                      onClick={() => {
                        setElevDirection(-1)
                        markElevStale()
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border text-xs font-bold py-2.5 transition-all ${
                        elevDirection === -1
                          ? 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <TrendingDown className="w-4 h-4" />
                      Descente (−)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {elevError && <ErrorLine>{elevError}</ErrorLine>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setStartElevRaw('100')
                  setEndElevRaw('')
                  setDistRaw('')
                  setElevSlopeRaw('')
                  setElevResult(null)
                  setElevError('')
                  setElevStale(false)
                }}
                className="px-5 py-2.5 rounded-xl font-extrabold text-sm bg-orange-500 hover:bg-orange-600 text-white active:scale-95 transition-all"
                aria-label="Effacer"
              >
                C
              </button>
              <button
                type="button"
                onClick={runElevationCalc}
                className={`flex-1 py-2.5 rounded-xl font-black text-lg bg-sky-500 hover:bg-sky-400 text-white active:scale-95 transition-all shadow-sm shadow-sky-500/30 ${
                  elevStale ? 'ring-2 ring-amber-400 animate-pulse' : ''
                }`}
              >
                Calculer (=)
              </button>
            </div>
          </div>

          {elevResult && (
            <div
              className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 flex flex-col gap-3 transition-opacity ${
                elevStale ? 'opacity-60' : ''
              }`}
            >
              {elevStale && (
                <div className="flex justify-end">
                  <StaleBadge />
                </div>
              )}
              <svg
                viewBox="0 0 360 100"
                className="w-full h-24 rounded-xl bg-slate-50 dark:bg-[#0B1221] border border-slate-200 dark:border-slate-800"
                role="img"
                aria-label="Profil de la pente"
              >
                {(() => {
                  const isFlat = Math.abs(elevResult.deltaH) < 1e-9
                  const goingUp = elevResult.deltaH >= 0
                  const y1 = isFlat ? 54 : goingUp ? 72 : 28
                  const y2 = isFlat ? 54 : goingUp ? 28 : 72
                  const baseColor = isDark ? '#38BDF8' : '#0369A1'
                  const lineColor = isFlat ? baseColor : goingUp ? (isDark ? '#34D399' : '#047857') : isDark ? '#FB7185' : '#BE123C'
                  const slopeColor = isDark ? '#F59E0B' : '#B45309'
                  const nodeFill = isDark ? '#0B1221' : '#FFFFFF'
                  const textColor = isDark ? '#E2E8F0' : '#1E293B'
                  // ΔH placé dans le triangle, à l'écart de la ligne de pente
                  const dX = isFlat ? 180 : 300
                  const dY = isFlat ? 44 : goingUp ? 64 : 47
                  const dAnchor = isFlat ? 'middle' : 'end'
                  return (
                    <g fontFamily="system-ui, -apple-system, sans-serif">
                      <line x1="48" y1={y1} x2="312" y2={y1} stroke={baseColor} strokeWidth="2" strokeDasharray="4 4" />
                      <line x1="312" y1={y1} x2="312" y2={y2} stroke={lineColor} strokeWidth="2.5" />
                      <line x1="48" y1={y1} x2="312" y2={y2} stroke={slopeColor} strokeWidth="3.5" strokeLinecap="round" />
                      <circle cx="48" cy={y1} r="5" fill={nodeFill} stroke={baseColor} strokeWidth="2.5" />
                      <circle cx="312" cy={y2} r="5" fill={nodeFill} stroke={slopeColor} strokeWidth="2.5" />

                      <text x="48" y={goingUp ? 90 : 18} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={textColor}>
                        A : {formatMeters(elevResult.startElevM, eu, elevPrec, settings.fracDenom, { fixed: true })} {eu}
                      </text>
                      <text x="306" y={goingUp ? 18 : 90} textAnchor="end" fontSize="10.5" fontWeight="700" fill={slopeColor}>
                        B : {formatMeters(elevResult.endElevM, eu, elevPrec, settings.fracDenom, { fixed: true })} {eu}
                      </text>
                      <text x="180" y={goingUp ? 90 : 18} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={baseColor}>
                        Dist. : {formatMeters(elevResult.distM, du, p, settings.fracDenom)}
                        {unitSuffix(du)}
                      </text>
                      <text x={dX} y={dY} textAnchor={dAnchor} fontSize="11" fontWeight="800" fill={lineColor}>
                        {elevResult.deltaH >= 0 ? '+' : ''}
                        {formatMeters(elevResult.deltaH, eu, elevPrec, settings.fracDenom)} {eu}
                        {elevResult.slopes ? ` (${formatSig(elevResult.slopes.pct, p)} %)` : ' (0 %)'}
                      </text>
                    </g>
                  )
                })()}
              </svg>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyVal(
                      `${formatMeters(elevResult.endElevM, eu, elevPrec, settings.fracDenom, { fixed: true })} ${eu}`,
                      'Élévation finale'
                    )
                  }
                  className="text-left rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2"
                >
                  <div className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">Élévation finale (B)</div>
                  <div className="text-base font-mono font-extrabold text-slate-900 dark:text-white">
                    {formatMeters(elevResult.endElevM, eu, elevPrec, settings.fracDenom, { fixed: true })} {eu}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    copyVal(
                      `${elevResult.deltaH >= 0 ? '+' : ''}${formatMeters(elevResult.deltaH, eu, elevPrec, settings.fracDenom)} ${eu}`,
                      'Dénivelé ΔH'
                    )
                  }
                  className="text-left rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 px-3 py-2"
                >
                  <div className={`text-[11px] font-bold uppercase ${LABEL}`}>Dénivelé (ΔH)</div>
                  <div
                    className={`text-base font-mono font-extrabold ${
                      elevResult.deltaH >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {elevResult.deltaH >= 0 ? '+' : ''}
                    {formatMeters(elevResult.deltaH, eu, elevPrec, settings.fracDenom)} {eu}
                  </div>
                </button>

                <div className="rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 px-3 py-2">
                  <div className={`text-[11px] font-bold uppercase ${LABEL}`}>Pente & Angle</div>
                  <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    {elevResult.slopes
                      ? `${formatSig(elevResult.slopes.pct, p)} % • ${formatNumber(elevResult.angleDeg, p)}°`
                      : '0 % • 0° (plat)'}
                  </div>
                  {elevResult.slopes && (
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                      {formatRatioFromTan(elevResult.slopes.tan, settings.ratioMode, p)} • {formatSig(elevResult.slopes.dropMMM, 1)} mm/m
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 px-3 py-2">
                  <div className={`text-[11px] font-bold uppercase ${LABEL}`}>Distance inclinée</div>
                  <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatMeters(elevResult.inclinedM, du, p, settings.fracDenom)}
                    {unitSuffix(du)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                    {formatMeters(elevResult.inclinedM, du === 'm' ? 'pi-po' : 'm', p, settings.fracDenom)}
                    {du === 'm' ? '' : ' m'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
