import React from 'react'
import { X, Sun, Moon } from 'lucide-react'
import { ANGLE_UNITS } from '../utils/units'

export default function SettingsModal({ isOpen, onClose, settings, onUpdate }) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
            Réglages Triacalc
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 max-h-[75vh] overflow-y-auto">
          {/* Decimal Precision */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
              Précision décimale
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 3, 4].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onUpdate({ precision: p })}
                  className={`py-2 rounded-xl text-xs font-mono font-bold border transition-all ${
                    settings.precision === p
                      ? 'bg-sky-500 border-sky-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {p === 0 ? '0' : `0,${'0'.repeat(p)}`}
                </button>
              ))}
            </div>
          </div>

          {/* Angle Units */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
              Unité d'angle principale
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {ANGLE_UNITS.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onUpdate({ angleUnit: u.id })}
                  className={`px-3 py-2.5 rounded-xl text-left border transition-all ${
                    settings.angleUnit === u.id
                      ? 'bg-violet-500/15 border-violet-500 text-violet-700 dark:text-violet-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">{u.label}</div>
                  <div className="text-[10px] opacity-75">{u.name}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Imperial Fraction Precision */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
              Arrondi impérial (mode pi-po)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[8, 16, 32].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdate({ fracDenom: d })}
                  className={`py-2 rounded-xl text-xs font-mono font-bold border transition-all ${
                    settings.fracDenom === d
                      ? 'bg-sky-500 border-sky-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  1/{d}"
                </button>
              ))}
            </div>
          </div>

          {/* Slope Ratio Mode */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
              Notation du ratio de pente
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdate({ ratioMode: 'HV' })}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  settings.ratioMode === 'HV'
                    ? 'bg-cyan-500/15 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                H : V (ex. 2 : 1)
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ ratioMode: 'VH' })}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  settings.ratioMode === 'VH'
                    ? 'bg-cyan-500/15 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                V : H (ex. 1 : 10)
              </button>
            </div>
          </div>

          {/* Theme */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
              Apparence
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdate({ theme: 'dark' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  settings.theme === 'dark'
                    ? 'bg-slate-800 border-sky-500 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="w-4 h-4" />
                Sombre
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ theme: 'light' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  settings.theme === 'light'
                    ? 'bg-amber-50 border-amber-500 text-amber-900'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="w-4 h-4" />
                Clair (Plein soleil)
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}
