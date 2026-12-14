import React, { useState, useEffect, useCallback } from 'react'
import { Settings, Clock, Sun, Moon, Triangle, ArrowLeftRight } from 'lucide-react'
import TriangleCalc from './components/TriangleCalc'
import QuickConverter from './components/QuickConverter'
import SettingsModal from './components/SettingsModal'
import HistoryDrawer from './components/HistoryDrawer'

const SETTINGS_KEY = 'triacalc_settings_v1'
const HISTORY_KEY = 'triacalc_history_v1'

const DEFAULT_SETTINGS = {
  precision: 2,
  angleUnit: 'deg', // 'deg' | 'dms' | 'rad' | 'grad'
  fracDenom: 16,    // 8 | 16 | 32
  ratioMode: 'HV',  // 'HV' | 'VH'
  theme: 'dark',    // 'dark' | 'light'
}

export default function App() {
  const [activeTab, setActiveTab] = useState('triangle') // 'triangle' | 'converter'
  const [globalPreset, setGlobalPreset] = useState({ unit: 'm', seq: 0 })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [loadedItem, setLoadedItem] = useState(null)
  const [toast, setToast] = useState('')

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
      const saved = localStorage.getItem(HISTORY_KEY)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const isDark = settings.theme === 'dark'

  useEffect(() => {
    const root = document.documentElement
    if (isDark) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0b1221' : '#f1f5f9')
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // ignore storage quota
    }
  }, [settings, isDark])

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch {
      // ignore storage quota
    }
  }, [history])

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const showToast = useCallback((msg) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2000)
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

  const handleLoadHistoryItem = (item) => {
    setActiveTab('triangle')
    setLoadedItem(item)
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0B1221] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top App Header */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0B1221]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 pt-safe">
        <div className="max-w-xl mx-auto px-3 py-2 flex items-center justify-between gap-2">
          {/* Brand Logo + Name */}
          <div className="flex items-center gap-2 shrink-0">
            <img
              src="/icon.svg"
              alt="Logo Triacalc"
              className="w-8 h-8 rounded-lg shadow-sm"
            />
            <span className="text-base font-black tracking-tight text-slate-900 dark:text-white">
              Tria<span className="text-sky-500">calc</span>
            </span>
          </div>

          {/* Main Tab Switcher */}
          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('triangle')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'triangle'
                  ? 'bg-white dark:bg-[#17253D] text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Triangle className="w-3.5 h-3.5" />
              <span>Triangle</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('converter')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'converter'
                  ? 'bg-white dark:bg-[#17253D] text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Convert.</span>
            </button>
          </div>

          {/* Quick Utility Icons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={isDark ? 'Passer en mode clair (plein soleil)' : 'Passer en mode sombre'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="relative p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Historique des calculs"
            >
              <Clock className="w-4 h-4" />
              {history.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-sky-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Réglages"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Quick Unit Preset Bar (visible on Triangle tab) */}
        {activeTab === 'triangle' && (
          <div className="max-w-xl mx-auto px-3 pb-2 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Unités rapides :
            </span>
            <div className="flex items-center gap-1">
              {[
                { id: 'm', label: 'Mètres (m)' },
                { id: 'pi', label: 'Pieds (pi)' },
                { id: 'pi-po', label: 'pi-po (1/16")' },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setGlobalPreset((prev) => ({ unit: preset.id, seq: prev.seq + 1 }))
                    showToast(`Tous les côtés en ${preset.label}`)
                  }}
                  className={`px-2 py-0.5 rounded-md font-bold border transition-all ${
                    globalPreset.unit === preset.id
                      ? 'bg-sky-500/15 border-sky-500/50 text-sky-600 dark:text-sky-400'
                      : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container (both tabs kept mounted to preserve work) */}
      <main className="max-w-xl mx-auto px-3 pt-3">
        <div className={activeTab === 'triangle' ? 'block' : 'hidden'}>
          <TriangleCalc
            settings={settings}
            onUpdateSettings={updateSettings}
            globalPreset={globalPreset}
            onSaveHistory={handleSaveHistory}
            loadedItem={loadedItem}
            onConsumeLoaded={() => setLoadedItem(null)}
            onToast={showToast}
            isDark={isDark}
          />
        </div>
        <div className={activeTab === 'converter' ? 'block' : 'hidden'}>
          <QuickConverter
            settings={settings}
            onToast={showToast}
            isDark={isDark}
          />
        </div>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 dark:bg-sky-500 text-white text-xs font-bold shadow-lg pointer-events-none">
          {toast}
        </div>
      )}

      {/* Modals */}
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
        onUpdateLabel={(id, label) =>
          setHistory((prev) => prev.map((x) => (x.id === id ? { ...x, label } : x)))
        }
      />
    </div>
  )
}
