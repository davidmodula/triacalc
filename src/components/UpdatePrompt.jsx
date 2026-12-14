import React, { useEffect, useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { registerSW } from 'virtual:pwa-register'

let registered = false

/**
 * Enregistre le service worker et propose la mise à jour au lieu de recharger d'office
 * (règle : rien ne doit bouger pendant une saisie). Les saisies sont sauvegardées,
 * donc « Recharger » ne fait rien perdre.
 */
export default function UpdatePrompt({ onToast }) {
  const [needRefresh, setNeedRefresh] = useState(false)
  const updateRef = useRef(null)

  useEffect(() => {
    if (registered) return
    registered = true
    let intervalId = null
    let onVisible = null

    updateRef.current = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true)
      },
      onOfflineReady() {
        onToast && onToast('Triacalc est prête à fonctionner hors-ligne')
      },
      onRegisteredSW(_swUrl, reg) {
        if (!reg) return
        const check = async () => {
          if (reg.installing || !navigator.onLine) return
          try {
            await reg.update()
          } catch {
            // hors-ligne ou serveur injoignable : on réessaiera plus tard
          }
        }
        // iOS garde l'app en mémoire longtemps : on vérifie toutes les heures et au retour au premier plan
        intervalId = setInterval(check, 60 * 60 * 1000)
        onVisible = () => document.visibilityState === 'visible' && check()
        document.addEventListener('visibilitychange', onVisible)
      },
    })

    return () => {
      if (intervalId) clearInterval(intervalId)
      if (onVisible) document.removeEventListener('visibilitychange', onVisible)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="max-w-xl mx-auto px-3 pb-2"
    >
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-800 dark:text-sky-200 text-sm font-semibold">
        <RefreshCw className="w-4 h-4 shrink-0" />
        <span className="flex-1">Nouvelle version disponible</span>
        <button
          type="button"
          onClick={() => updateRef.current && updateRef.current(true)}
          className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold active:scale-95"
        >
          Recharger
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="p-1.5 rounded-lg text-sky-800 dark:text-sky-200"
          aria-label="Plus tard"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
