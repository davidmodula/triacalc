import { useEffect, useRef } from 'react'

/**
 * Comportement commun des fenêtres modales : Échap pour fermer,
 * focus initial dans la fenêtre et retour du focus à la fermeture.
 */
export default function useDialog(isOpen, onClose) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!isOpen) return
    const previous = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current && closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => ref.current?.focus(), 0)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      if (previous && typeof previous.focus === 'function') previous.focus()
    }
  }, [isOpen])
  return ref
}
