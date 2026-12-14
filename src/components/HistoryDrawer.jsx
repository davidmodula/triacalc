import React, { useState } from 'react'
import { X, Trash2, Clock, Tag, ArrowUpRight, Check } from 'lucide-react'
import useDialog from './useDialog'

export default function HistoryDrawer({ isOpen, onClose, history, onLoadItem, onDeleteItem, onClearAll, onUpdateLabel }) {
  const [editingId, setEditingId] = useState(null)
  const [labelDraft, setLabelDraft] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const dialogRef = useDialog(isOpen, onClose)

  if (!isOpen) return null

  const formatTime = (ts) => {
    try {
      return new Intl.DateTimeFormat('fr-CA', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts))
    } catch {
      return ''
    }
  }

  const commitLabel = (id) => {
    onUpdateLabel(id, labelDraft.trim())
    setEditingId(null)
  }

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
        aria-labelledby="history-title"
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[82vh] focus:outline-none"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-600 dark:text-sky-500" />
            <h2 id="history-title" className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Historique ({history.length})
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {history.length > 0 &&
              (confirmClear ? (
                <button
                  type="button"
                  onClick={() => {
                    onClearAll()
                    setConfirmClear(false)
                  }}
                  className="text-xs font-bold text-white bg-rose-600 rounded-lg px-2.5 py-1.5"
                >
                  Confirmer ?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline px-2 py-1.5"
                >
                  Tout vider
                </button>
              ))}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l'historique"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-3 overflow-y-auto flex-1 flex flex-col gap-2">
          {history.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
              Aucun calcul enregistré pour l'instant.
              <br />
              Vos calculs de triangles apparaîtront ici automatiquement.
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111B2E] p-3 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                        item.isRightMode
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-violet-500/15 text-violet-700 dark:text-violet-400'
                      }`}
                    >
                      {item.isRightMode ? '90°' : 'Quelc.'}
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">{formatTime(item.timestamp)}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id)
                        setLabelDraft(item.label || '')
                      }}
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-sky-500"
                      aria-label="Nommer ce calcul"
                    >
                      <Tag className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-500"
                      aria-label="Supprimer ce calcul"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {editingId === item.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      enterKeyHint="done"
                      aria-label="Nom du calcul"
                      value={labelDraft}
                      onChange={(e) => setLabelDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitLabel(item.id)
                      }}
                      placeholder="Ex. Pente garage, Talus nord..."
                      className="flex-1 px-2 py-1.5 rounded-lg text-sm bg-white dark:bg-slate-900 border border-sky-500 focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => commitLabel(item.id)}
                      className="p-2 rounded-lg bg-sky-600 text-white"
                      aria-label="Enregistrer le nom"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  item.label && <div className="text-sm font-bold text-sky-700 dark:text-sky-400">{item.label}</div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onLoadItem(item)
                    onClose()
                  }}
                  className="flex items-center justify-between gap-2 text-left group pt-0.5"
                  aria-label={`Recharger : ${item.label ? item.label + ', ' : ''}${item.summary}`}
                >
                  <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 break-words">
                    {item.summary}
                  </span>
                  <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-500 group-hover:text-sky-500" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
