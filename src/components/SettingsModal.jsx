import React from 'react'
import { X, Sun, Moon } from 'lucide-react'
import { ANGLE_UNITS } from '../utils/units'
import useDialog from './useDialog'

const LABEL = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2'
const IDLE = 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'

export default function SettingsModal({ isOpen, onClose, settings, onUpdate }) {
  const dialogRef = useDialog(isOpen, onClose)
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden focus:outline-none"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 id="settings-title" className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
            Réglages Triacalc
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les réglages"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 max-h-[75vh] overflow-y-auto">
          <div role="group" aria-labelledby="set-precision">
            <span id="set-precision" className={LABEL}>
              Précision décimale
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 3, 4].map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={settings.precision === p}
                  onClick={() => onUpdate({ precision: p })}
                  className={`py-2.5 rounded-xl text-xs font-mono font-bold border transition-all ${
                    settings.precision === p ? 'bg-sky-500 border-sky-500 text-white' : IDLE
                  }`}
                >
                  {p === 0 ? '0' : `0,${'0'.repeat(p)}`}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
              Les pentes et ratios gardent au moins 3 chiffres significatifs (ex. 0,0175 : 1).
            </p>
          </div>

          <div role="group" aria-labelledby="set-angle">
            <span id="set-angle" className={LABEL}>
              Unité d'angle principale
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {ANGLE_UNITS.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  aria-pressed={settings.angleUnit === u.id}
                  onClick={() => onUpdate({ angleUnit: u.id })}
                  className={`px-3 py-2.5 rounded-xl text-left border transition-all ${
                    settings.angleUnit === u.id
                      ? 'bg-violet-500/15 border-violet-500 text-violet-800 dark:text-violet-300'
                      : IDLE
                  }`}
                >
                  <div className="text-xs font-bold">{u.label}</div>
                  <div className="text-[11px] opacity-80">{u.name}</div>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
              Les angles déjà saisis sont convertis automatiquement.
            </p>
          </div>

          <div role="group" aria-labelledby="set-frac">
            <span id="set-frac" className={LABEL}>
              Arrondi impérial (mode pi-po)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[8, 16, 32].map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={settings.fracDenom === d}
                  onClick={() => onUpdate({ fracDenom: d })}
                  className={`py-2.5 rounded-xl text-xs font-mono font-bold border transition-all ${
                    settings.fracDenom === d ? 'bg-sky-500 border-sky-500 text-white' : IDLE
                  }`}
                >
                  1/{d}"
                </button>
              ))}
            </div>
          </div>

          <div role="group" aria-labelledby="set-ratio">
            <span id="set-ratio" className={LABEL}>
              Notation du ratio de pente
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'HV', label: 'H : V (ex. 2 : 1)' },
                { id: 'VH', label: 'V : H (ex. 1 : 10)' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={settings.ratioMode === r.id}
                  onClick={() => onUpdate({ ratioMode: r.id })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    settings.ratioMode === r.id ? 'bg-cyan-500/15 border-cyan-500 text-cyan-800 dark:text-cyan-300' : IDLE
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div role="group" aria-labelledby="set-theme">
            <span id="set-theme" className={LABEL}>
              Apparence
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={settings.theme === 'dark'}
                onClick={() => onUpdate({ theme: 'dark' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  settings.theme === 'dark' ? 'bg-slate-800 border-sky-500 text-white' : IDLE
                }`}
              >
                <Moon className="w-4 h-4" />
                Sombre
              </button>
              <button
                type="button"
                aria-pressed={settings.theme === 'light'}
                onClick={() => onUpdate({ theme: 'light' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  settings.theme === 'light' ? 'bg-amber-50 border-amber-500 text-amber-900' : IDLE
                }`}
              >
                <Sun className="w-4 h-4" />
                Clair (plein soleil)
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}
