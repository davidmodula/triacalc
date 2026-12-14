import React, { useState, useEffect, useCallback } from 'react'
import { Settings, Clock, Sun, Moon, Triangle, ArrowLeftRight } from 'lucide-react'
import TriangleCalc from './components/TriangleCalc'
import QuickConverter from './components/QuickConverter'
import SettingsModal from './components/SettingsModal'
import HistoryDrawer from './components/HistoryDrawer'
import UpdatePrompt from './components/UpdatePrompt'

const SETTINGS_KEY = 'triacalc_settings_v1'
const HISTORY_KEY = 'triacalc_history_v1'

const DEFAULT_SETTINGS = {
  precision: 2,
  angleUnit: 'deg', // 'deg' | 'dms' | 'rad' | 'grad'
  fracDenom: 16, // 8 | 16 | 32
  ratioMode: 'HV', // 'HV' | 'VH'
  theme: 'dark', // 'dark' | 'light'
}

const PRESETS = [
  { id: 'm', label: 'Mètres (m)' },
  { id: 'pi', label: 'Pieds (pi)' },
  { id: 'pi-po', label: 'pi-po' },
]

function isValidHistoryItem(x) {
  return (
    x &&
    typeof x === 'object' &&
    typeof x.id === 'string' &&
    Array.isArray(x.solutions) &&
    x.solutions.length > 0 &&
    Array.isArray(x.userKeys) &&
    x.rawInputs &&
    typeof x.rawInputs === 'object'
  )
}

export default function App() {
  const [activeTab, setActiveTab] = useState('triangle') // 'triangle' | 'converter'
  const [globalPreset, setGlobalPreset] = useState({ unit: 'm', seq: 0 })
  const [uniformUnit, setUniformUnit] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [loadedItem, setLoadedItem] = useState(null)
  const [toast, setToast] = useState({ msg: '', id: 0 })

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY)
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS
    } catch {
      return DEFAULT_SETTINGS
    }
  })

  const [history, setHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
      return Array.isArray(saved) ? saved.filter(isValidHistoryItem).slice(0, 25) : []
    } catch {
      return []
    }
  })

  const isDark = settings.theme === 'dark'

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    root.style.colorScheme = isDark ? 'dark' : 'light'
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#0b1221' : '#f1f5f9')
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // stockage plein : on ignore
    }
  }, [settings, isDark])

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch {
      // stockage plein : on ignore
    }
  }, [history])

  // Demande au navigateur de ne pas effacer les données locales (historique, saisies)
  useEffect(() => {
    try {
      navigator.storage?.persist?.()
    } catch {
      // non pris en charge
    }
  }, [])

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const showToast = useCallback((msg) => {
    setToast((t) => ({ msg, id: t.id + 1 }))
  }, [])

  useEffect(() => {
    if (!toast.msg) return
    const t = setTimeout(() => setToast((cur) => (cur.id === toast.id ? { ...cur, msg: '' } : cur)), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const handleSaveHistory = useCallback((entry) => {
    setHistory((prev) => {
      if (prev.length > 0 && prev[0].summary === entry.summary && prev[0].isRightMode === entry.isRightMode) {
        return prev
      }
      return [entry, ...prev].slice(0, 25)
    })
  }, [])

  const handleSideUnitsChange = useCallback((units) => {
    const u = units?.a
    setUniformUnit(u && units.b === u && units.c === u ? u : null)
  }, [])

  const handleConsumeLoaded = useCallback(() => setLoadedItem(null), [])

  const handleLoadHistoryItem = (item) => {
    setActiveTab('triangle')
    setLoadedItem(item)
  }

  const iconBtn =
    'p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors'

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0B1221] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Bande sombre sous la barre d'état iOS (texte blanc) : lisible aussi en mode clair */}
      <div className="fixed top-0 inset-x-0 z-40 bg-[#0B1221] pointer-events-none" style={{ height: 'env(safe-area-inset-top)' }} />

      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0B1221]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 pt-safe">
        <div className="max-w-xl mx-auto px-3 py-2 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 shrink-0" aria-label="Triacalc">
            <img src="/pwa-192x192.png" alt="" width="32" height="32" className="w-8 h-8 rounded-lg shadow-sm" />
            <span className="hidden min-[420px]:inline text-base font-black tracking-tight text-slate-900 dark:text-white">
              Tria<span className="text-sky-600 dark:text-sky-500">calc</span>
            </span>
          </div>

          <div
            className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            role="tablist"
            aria-label="Écran"
          >
            {[
              { id: 'triangle', label: 'Triangle', icon: Triangle },
              { id: 'converter', label: 'Convert.', icon: ArrowLeftRight },
            ].map((t) => {
              const Icon = t.icon
              const active = activeTab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-white dark:bg-[#17253D] text-sky-700 dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="hidden min-[400px]:block w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
              className={iconBtn}
              aria-label={isDark ? 'Passer en mode clair (plein soleil)' : 'Passer en mode sombre'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className={`relative ${iconBtn}`}
              aria-label={`Historique des calculs (${history.length})`}
            >
              <Clock className="w-4 h-4" />
              {history.length > 0 && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-sky-500" />}
            </button>
            <button type="button" onClick={() => setSettingsOpen(true)} className={iconBtn} aria-label="Réglages">
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {activeTab === 'triangle' && (
          <div className="max-w-xl mx-auto px-3 pb-2 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400 font-medium">Unités rapides :</span>
            <div className="flex items-center gap-1">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={uniformUnit === preset.id}
                  onClick={() => {
                    setGlobalPreset((prev) => ({ unit: preset.id, seq: prev.seq + 1 }))
                    showToast(`Côtés en ${preset.label} (valeurs converties)`)
                  }}
                  className={`px-2 py-1 rounded-md font-bold border transition-all ${
                    uniformUnit === preset.id
                      ? 'bg-sky-500/15 border-sky-500/50 text-sky-700 dark:text-sky-400'
                      : 'border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <UpdatePrompt onToast={showToast} />
      </header>

      {/* Les deux onglets restent montés pour conserver les saisies */}
      <main className="max-w-xl mx-auto px-3 pt-3">
        <div className={activeTab === 'triangle' ? 'block' : 'hidden'}>
          <TriangleCalc
            settings={settings}
            onUpdateSettings={updateSettings}
            globalPreset={globalPreset}
            onSaveHistory={handleSaveHistory}
            loadedItem={loadedItem}
            onConsumeLoaded={handleConsumeLoaded}
            onToast={showToast}
            isDark={isDark}
            onSideUnitsChange={handleSideUnitsChange}
          />
        </div>
        <div className={activeTab === 'converter' ? 'block' : 'hidden'}>
          <QuickConverter settings={settings} onToast={showToast} isDark={isDark} />
        </div>
      </main>

      <div aria-live="polite" className="fixed bottom-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
        {toast.msg && (
          <div className="max-w-sm px-4 py-2 rounded-2xl bg-slate-900 dark:bg-sky-500 text-white text-sm font-bold shadow-lg text-center">
            {toast.msg}
          </div>
        )}
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSettings}
      />
      <HistoryDrawer
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={history}
        onLoadItem={handleLoadHistoryItem}
        onDeleteItem={(id) => setHistory((prev) => prev.filter((x) => x.id !== id))}
        onClearAll={() => setHistory([])}
        onUpdateLabel={(id, label) => setHistory((prev) => prev.map((x) => (x.id === id ? { ...x, label } : x)))}
      />
    </div>
  )
}
