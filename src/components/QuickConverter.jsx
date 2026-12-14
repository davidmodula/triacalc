import React, { useState } from 'react'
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
  angleToSlopes,
  parseSimpleOrFraction,
} from '../utils/units'
import { solveElevationTarget, solveElevationSlope } from '../utils/geometry'

const ELEV_SLOPE_UNITS = [
  { id: 'pct', label: '%' },
  { id: 'deg', label: '°' },
  { id: 'ratio', label: 'H:V' },
  { id: 'pitch', label: '/12' },
  { id: 'mmm', label: 'mm/m' },
]

export default function QuickConverter({ settings, onToast, isDark }) {
  const [subTab, setSubTab] = useState('slope') // 'slope' | 'length' | 'elevation'

  // ========================================================
  // 1. SLOPE & ANGLE CONVERTER STATE
  // ========================================================
  const [slopeSource, setSlopeSource] = useState('deg')
  const [slopeRaw, setSlopeRaw] = useState('')
  const [slopeResult, setSlopeResult] = useState(null)
  const [slopeError, setSlopeError] = useState('')

  const SLOPE_FIELDS = [
    { id: 'deg', label: 'Degrés (°)', placeholder: 'ex. 6,12' },
    { id: 'pct', label: 'Pente (%)', placeholder: 'ex. 10,72' },
    { id: 'pitch', label: 'Toiture (/12)', placeholder: 'ex. 4' },
    { id: 'ratio', label: `Ratio (${settings.ratioMode === 'HV' ? 'H:V' : 'V:H'})`, placeholder: settings.ratioMode === 'HV' ? 'ex. 2:1' : 'ex. 1:10' },
    { id: 'mmm', label: 'Chute (mm/m)', placeholder: 'ex. 20' },
    { id: 'cmm', label: 'Chute (cm/m)', placeholder: 'ex. 2' },
    { id: 'inft', label: 'Chute (po/pi)', placeholder: 'ex. 0,25' },
    { id: 'dms', label: 'DMS (° \' ")', placeholder: `6° 07' 12"` },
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
    if (slopeSource === 'deg') {
      deg = parseAngleToDeg(raw, 'deg')
    } else if (slopeSource === 'dms') {
      deg = parseAngleToDeg(raw, 'dms')
    } else if (slopeSource === 'rad') {
      deg = parseAngleToDeg(raw, 'rad')
    } else if (slopeSource === 'grad') {
      deg = parseAngleToDeg(raw, 'grad')
    } else if (slopeSource === 'pct') {
      const v = parseSimpleOrFraction(raw)
      if (Number.isFinite(v) && v > 0) deg = (Math.atan(v / 100) * 180) / Math.PI
    } else if (slopeSource === 'pitch' || slopeSource === 'inft') {
      const v = parseSimpleOrFraction(raw)
      if (Number.isFinite(v) && v > 0) deg = (Math.atan(v / 12) * 180) / Math.PI
    } else if (slopeSource === 'mmm') {
      const v = parseSimpleOrFraction(raw)
      if (Number.isFinite(v) && v > 0) deg = (Math.atan(v / 1000) * 180) / Math.PI
    } else if (slopeSource === 'cmm') {
      const v = parseSimpleOrFraction(raw)
      if (Number.isFinite(v) && v > 0) deg = (Math.atan(v / 100) * 180) / Math.PI
    } else if (slopeSource === 'ratio') {
      const t = parseRatioToTan(raw, settings.ratioMode)
      if (Number.isFinite(t) && t > 0) deg = (Math.atan(t) * 180) / Math.PI
    }

    if (!Number.isFinite(deg) || deg <= 0 || deg >= 90) {
      setSlopeError('Entrez une valeur valide correspondant à un angle entre 0° et 90°.')
      return
    }
    setSlopeResult(angleToSlopes(deg))
  }

  // ========================================================
  // 2. LENGTH & AREA CONVERTER STATE
  // ========================================================
  const [measureMode, setMeasureMode] = useState('length') // 'length' | 'area'
  const [measureUnit, setMeasureUnit] = useState('m')
  const [measureRaw, setMeasureRaw] = useState('')
  const [measureMeters, setMeasureMeters] = useState(null) // meters or sqMeters
  const [measureError, setMeasureError] = useState('')

  const runMeasureConvert = () => {
    setMeasureError('')
    const raw = measureRaw.trim()
    if (!raw) {
      setMeasureError('Entrez une mesure puis appuyez sur =.')
      return
    }
    if (measureMode === 'length') {
      const m = parseLengthToMeters(raw, measureUnit)
      if (!Number.isFinite(m) || m < 0) {
        setMeasureError('Mesure de longueur invalide.')
        return
      }
      setMeasureMeters(m)
    } else {
      const sqm = parseAreaToSqM(raw, measureUnit)
      if (!Number.isFinite(sqm) || sqm < 0) {
        setMeasureError('Mesure de surface invalide.')
        return
      }
      setMeasureMeters(sqm)
    }
  }

  // ========================================================
  // 3. ELEVATION / LEVEL CALCULATOR STATE
  // ========================================================
  const [elevMode, setElevMode] = useState('target') // 'target' | 'slope'
  const [elevUnit, setElevUnit] = useState('m')
  const [distUnit, setDistUnit] = useState('m')
  const [startElevRaw, setStartElevRaw] = useState('100')
  const [endElevRaw, setEndElevRaw] = useState('')
  const [distRaw, setDistRaw] = useState('')
  const [elevSlopeRaw, setElevSlopeRaw] = useState('')
  const [elevSlopeUnit, setElevSlopeUnit] = useState('pct')
  const [elevDirection, setElevDirection] = useState(1) // 1 = montée, -1 = descente
  const [elevResult, setElevResult] = useState(null)
  const [elevError, setElevError] = useState('')

  const runElevationCalc = () => {
    setElevError('')
    const startM = parseLengthToMeters(startElevRaw, elevUnit)
    const distM = parseLengthToMeters(distRaw, distUnit)

    if (elevMode === 'target') {
      let tanVal = NaN
      const rawS = elevSlopeRaw.trim()
      if (elevSlopeUnit === 'pct') {
        const v = parseSimpleOrFraction(rawS)
        if (Number.isFinite(v)) tanVal = v / 100
      } else if (elevSlopeUnit === 'deg') {
        const d = parseAngleToDeg(rawS, 'deg')
        if (Number.isFinite(d) && d >= 0 && d < 90) tanVal = Math.tan((d * Math.PI) / 180)
      } else if (elevSlopeUnit === 'ratio') {
        tanVal = parseRatioToTan(rawS, settings.ratioMode)
      } else if (elevSlopeUnit === 'pitch') {
        const v = parseSimpleOrFraction(rawS)
        if (Number.isFinite(v)) tanVal = v / 12
      } else if (elevSlopeUnit === 'mmm') {
        const v = parseSimpleOrFraction(rawS)
        if (Number.isFinite(v)) tanVal = v / 1000
      }

      const res = solveElevationTarget({
        startElevM: startM,
        distM,
        tanSlope: tanVal,
        direction: elevDirection,
      })
      if (res.error) {
        setElevError(res.error)
        return
      }
      setElevResult(res)
    } else {
      const endM = parseLengthToMeters(endElevRaw, elevUnit)
      const res = solveElevationSlope({ startElevM: startM, endElevM: endM, distM })
      if (res.error) {
        setElevError(res.error)
        return
      }
      setElevResult(res)
    }
  }

  const copyVal = (text, label) => {
    if (!text) return
    navigator.clipboard?.writeText(text)
    onToast && onToast(`${label} copié : ${text}`)
  }

  const p = settings.precision
  const elevPrec = Math.max(p, 3)

  return (
    <div className="flex flex-col gap-3 pb-10">
      {/* Sub-navigation tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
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
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                active
                  ? 'bg-white dark:bg-[#162238] text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* ======================================================== */}
      {/* TAB 2A: SLOPE & ANGLE CONVERTER */}
      {/* ======================================================== */}
      {subTab === 'slope' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 mb-2.5">
              Convertisseur rapide d'angle & pente
            </h2>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={slopeSource}
                onChange={(e) => {
                  setSlopeSource(e.target.value)
                  setSlopeError('')
                }}
                className="sm:w-44 px-3 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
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
                  value={slopeRaw}
                  onChange={(e) => {
                    setSlopeRaw(e.target.value)
                    setSlopeError('')
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && runSlopeConvert()}
                  placeholder={SLOPE_FIELDS.find((f) => f.id === slopeSource)?.placeholder}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSlopeRaw('')
                    setSlopeResult(null)
                    setSlopeError('')
                  }}
                  className="px-3.5 rounded-xl font-extrabold text-sm bg-orange-500 hover:bg-orange-600 text-white active:scale-95 transition-all"
                  title="Effacer"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={runSlopeConvert}
                  className="px-4 rounded-xl font-black text-xl bg-sky-500 hover:bg-sky-400 text-white active:scale-95 transition-all shadow-sm shadow-sky-500/30"
                  title="Convertir (=)"
                >
                  =
                </button>
              </div>
            </div>

            {slopeError && (
              <div className="mt-2.5 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{slopeError}</span>
              </div>
            )}
          </div>

          {slopeResult && (
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Pente (%)', val: `${formatNumber(slopeResult.pct, p)} %`, accent: 'text-cyan-600 dark:text-cyan-400' },
                { label: 'Degrés (°)', val: `${formatNumber(slopeResult.deg, p)}°`, accent: 'text-violet-600 dark:text-violet-400' },
                { label: 'Toiture (/12)', val: `${formatNumber(slopeResult.pitch12, p)} / 12`, accent: 'text-amber-600 dark:text-amber-400' },
                { label: `Ratio (${settings.ratioMode === 'HV' ? 'H:V' : 'V:H'})`, val: formatRatioFromTan(slopeResult.tan, settings.ratioMode, p), accent: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Chute (mm/m)', val: `${formatNumber(slopeResult.dropMMM, p)} mm/m` },
                { label: 'Chute (cm/m)', val: `${formatNumber(slopeResult.dropCMM, p)} cm/m` },
                { label: 'Chute (po/pi)', val: `${formatNumber(slopeResult.dropInFt, p)} po/pi` },
                { label: 'DMS', val: formatDegToDMS(slopeResult.deg, p >= 3 ? 1 : 0) },
                { label: 'Radians', val: `${formatNumber(slopeResult.rad, Math.max(p, 4))} rad` },
                { label: 'Grades', val: `${formatNumber(slopeResult.grad, p)} grad` },
                { label: 'Angle complém. (90°-A)', val: `${formatNumber(90 - slopeResult.deg, p)}°` },
                { label: 'Facteur de pente', val: `${formatNumber(slopeResult.slopeFactor, 4)}×` },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => copyVal(item.val, item.label)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-2.5 hover:border-sky-500/60 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {item.label}
                    </span>
                    <Copy className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-sky-500" />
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

      {/* ======================================================== */}
      {/* TAB 2B: LENGTH & AREA CONVERTER */}
      {/* ======================================================== */}
      {subTab === 'length' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Métrique ↔ Impérial
              </h2>
              <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setMeasureMode('length')
                    setMeasureUnit('m')
                    setMeasureMeters(null)
                    setMeasureError('')
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                    measureMode === 'length'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Longueurs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMeasureMode('area')
                    setMeasureUnit('m2')
                    setMeasureMeters(null)
                    setMeasureError('')
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                    measureMode === 'area'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Surfaces
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={measureUnit}
                onChange={(e) => {
                  setMeasureUnit(e.target.value)
                  setMeasureError('')
                }}
                className="sm:w-44 px-3 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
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
                  value={measureRaw}
                  onChange={(e) => {
                    setMeasureRaw(e.target.value)
                    setMeasureError('')
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && runMeasureConvert()}
                  placeholder={measureUnit === 'pi-po' ? `ex. 14' 6 3/8"` : 'ex. 12,5'}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    setMeasureRaw('')
                    setMeasureMeters(null)
                    setMeasureError('')
                  }}
                  className="px-3.5 rounded-xl font-extrabold text-sm bg-orange-500 hover:bg-orange-600 text-white active:scale-95 transition-all"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={runMeasureConvert}
                  className="px-4 rounded-xl font-black text-xl bg-sky-500 hover:bg-sky-400 text-white active:scale-95 transition-all shadow-sm shadow-sky-500/30"
                >
                  =
                </button>
              </div>
            </div>

            {measureError && (
              <div className="mt-2.5 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{measureError}</span>
              </div>
            )}
          </div>

          {measureMeters !== null && (
            <div className="grid grid-cols-2 gap-2">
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
                      u.id === measureUnit
                        ? 'border-sky-500/50 bg-sky-500/5 dark:bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-sky-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {u.name}
                      </span>
                      <Copy className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-sky-500" />
                    </div>
                    <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {display}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2C: ELEVATION / LEVEL CALCULATOR */}
      {/* ======================================================== */}
      {subTab === 'elevation' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 flex flex-col gap-3">
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setElevMode('target')
                  setElevResult(null)
                  setElevError('')
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all ${
                  elevMode === 'target'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Trouver élévation finale
              </button>
              <button
                type="button"
                onClick={() => {
                  setElevMode('slope')
                  setElevResult(null)
                  setElevError('')
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-bold transition-all ${
                  elevMode === 'slope'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Pente entre 2 élévations
              </button>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Start Elevation */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <label className="block text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                    Élévation départ (A)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={startElevRaw}
                    onChange={(e) => setStartElevRaw(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                    placeholder="ex. 100,000"
                    className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <select
                  value={elevUnit}
                  onChange={(e) => setElevUnit(e.target.value)}
                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {LENGTH_UNITS.filter((u) => u.id !== 'pi-po').map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* End Elevation (only in 'slope' mode) */}
              {elevMode === 'slope' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                      Élévation arrivée (B)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={endElevRaw}
                      onChange={(e) => setEndElevRaw(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                      placeholder="ex. 98,450"
                      className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-400 px-1">{elevUnit}</span>
                </div>
              )}

              {/* Horizontal Distance */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <label className="block text-[10px] font-semibold uppercase text-sky-600 dark:text-sky-400">
                    Distance horizontale
                  </label>
                  <input
                    type="text"
                    inputMode={distUnit === 'pi-po' ? 'text' : 'decimal'}
                    value={distRaw}
                    onChange={(e) => setDistRaw(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                    placeholder="ex. 25"
                    className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <select
                  value={distUnit}
                  onChange={(e) => setDistUnit(e.target.value)}
                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {LENGTH_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Slope Input + Direction (only in 'target' mode) */}
              {elevMode === 'target' && (
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] px-3 py-2 flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <label className="block text-[10px] font-semibold uppercase text-cyan-600 dark:text-cyan-400">
                        Pente souhaitée
                      </label>
                      <input
                        type="text"
                        inputMode={elevSlopeUnit === 'ratio' ? 'text' : 'decimal'}
                        value={elevSlopeRaw}
                        onChange={(e) => setElevSlopeRaw(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && runElevationCalc()}
                        placeholder="ex. 2"
                        className="w-full bg-transparent text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <select
                      value={elevSlopeUnit}
                      onChange={(e) => setElevSlopeUnit(e.target.value)}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      {ELEV_SLOPE_UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Direction: Montée / Descente */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setElevDirection(1)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border text-xs font-bold py-2.5 transition-all ${
                        elevDirection === 1
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <TrendingUp className="w-4 h-4" />
                      Montée (+)
                    </button>
                    <button
                      type="button"
                      onClick={() => setElevDirection(-1)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border text-xs font-bold py-2.5 transition-all ${
                        elevDirection === -1
                          ? 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <TrendingDown className="w-4 h-4" />
                      Descente (-)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {elevError && (
              <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{elevError}</span>
              </div>
            )}

            {/* Action buttons */}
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
                }}
                className="px-5 py-2.5 rounded-xl font-extrabold text-sm bg-orange-500 hover:bg-orange-600 text-white active:scale-95 transition-all"
              >
                C
              </button>
              <button
                type="button"
                onClick={runElevationCalc}
                className="flex-1 py-2.5 rounded-xl font-black text-lg bg-sky-500 hover:bg-sky-400 text-white active:scale-95 transition-all shadow-sm shadow-sky-500/30"
              >
                Calculer (=)
              </button>
            </div>
          </div>

          {/* Elevation Result Card + Mini Profile SVG */}
          {elevResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 flex flex-col gap-3">
              {/* Mini Profile SVG */}
              <svg viewBox="0 0 360 100" className="w-full h-24 rounded-xl bg-slate-50 dark:bg-[#0B1221] border border-slate-200 dark:border-slate-800">
                {(() => {
                  const isFlat = Math.abs(elevResult.deltaH) < 1e-9
                  const goingUp = elevResult.deltaH >= 0
                  const y1 = isFlat ? 54 : goingUp ? 72 : 28
                  const y2 = isFlat ? 54 : goingUp ? 28 : 72
                  const baseColor = isDark ? '#38BDF8' : '#0284C7'
                  const lineColor = goingUp ? '#10B981' : '#F43F5E'
                  return (
                    <g>
                      {/* Horizontal reference line */}
                      <line x1="48" y1={y1} x2="312" y2={y1} stroke={baseColor} strokeWidth="2" strokeDasharray="4 4" />
                      {/* Vertical delta H */}
                      <line x1="312" y1={y1} x2="312" y2={y2} stroke={lineColor} strokeWidth="2.5" />
                      {/* Slope line */}
                      <line x1="48" y1={y1} x2="312" y2={y2} stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
                      <circle cx="48" cy={y1} r="5" fill="#0B1221" stroke="#38BDF8" strokeWidth="2.5" />
                      <circle cx="312" cy={y2} r="5" fill="#0B1221" stroke="#F59E0B" strokeWidth="2.5" />

                      <text x="48" y={goingUp ? 90 : 18} textAnchor="middle" fontSize="10" fontWeight="700" fill={isDark ? '#E2E8F0' : '#1E293B'}>
                        A: {formatMeters(elevResult.startElevM, elevUnit, elevPrec, settings.fracDenom, { fixed: true })} {elevUnit}
                      </text>
                      <text x="306" y={goingUp ? 18 : 90} textAnchor="end" fontSize="10" fontWeight="700" fill="#F59E0B">
                        B: {formatMeters(elevResult.endElevM, elevUnit, elevPrec, settings.fracDenom, { fixed: true })} {elevUnit}
                      </text>
                      <text x="180" y={goingUp ? 87 : 22} textAnchor="middle" fontSize="10" fontWeight="600" fill={baseColor}>
                        Dist: {formatMeters(elevResult.distM, distUnit, p, settings.fracDenom)}{distUnit === 'pi-po' ? '' : ` ${distUnit}`}
                      </text>
                      <text x="180" y="53" textAnchor="middle" fontSize="11" fontWeight="800" fill={lineColor}>
                        {elevResult.deltaH >= 0 ? '+' : ''}
                        {formatMeters(elevResult.deltaH, elevUnit, elevPrec, settings.fracDenom)} {elevUnit}
                        {elevResult.slopes ? ` (${formatNumber(elevResult.slopes.pct, p)}%)` : ' (0%)'}
                      </text>
                    </g>
                  )
                })()}
              </svg>

              {/* Result metrics grid */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyVal(
                      `${formatMeters(elevResult.endElevM, elevUnit, elevPrec, settings.fracDenom, { fixed: true })} ${elevUnit}`,
                      'Élévation finale'
                    )
                  }
                  className="text-left rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2"
                >
                  <div className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                    Élévation finale (B)
                  </div>
                  <div className="text-base font-mono font-extrabold text-slate-900 dark:text-white">
                    {formatMeters(elevResult.endElevM, elevUnit, elevPrec, settings.fracDenom, { fixed: true })} {elevUnit}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    copyVal(
                      `${elevResult.deltaH >= 0 ? '+' : ''}${formatMeters(elevResult.deltaH, elevUnit, elevPrec, settings.fracDenom)} ${elevUnit}`,
                      'Dénivelé ΔH'
                    )
                  }
                  className="text-left rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 px-3 py-2"
                >
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Dénivelé (ΔH)
                  </div>
                  <div className={`text-base font-mono font-extrabold ${elevResult.deltaH >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {elevResult.deltaH >= 0 ? '+' : ''}
                    {formatMeters(elevResult.deltaH, elevUnit, elevPrec, settings.fracDenom)} {elevUnit}
                  </div>
                </button>

                <div className="rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Pente & Angle</div>
                  <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    {elevResult.slopes ? `${formatNumber(elevResult.slopes.pct, p)} % • ${formatNumber(elevResult.angleDeg, p)}°` : '0 % • 0° (Plat)'}
                  </div>
                  {elevResult.slopes && (
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {formatRatioFromTan(elevResult.slopes.tan, settings.ratioMode, p)} • {formatNumber(elevResult.slopes.dropMMM, 1)} mm/m
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-[#111B2E] border border-slate-200 dark:border-slate-800 px-3 py-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Distance inclinée</div>
                  <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatMeters(elevResult.inclinedM, distUnit, p, settings.fracDenom)}
                    {distUnit === 'pi-po' ? '' : ` ${distUnit}`}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    {formatMeters(elevResult.inclinedM, distUnit === 'm' ? 'pi-po' : 'm', p, settings.fracDenom)}
                    {distUnit === 'm' ? '' : ' m'}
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
