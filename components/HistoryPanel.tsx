import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HistorySession, HistoryEntry, listSessions, getSession, deleteSession, renameSession, clearAllSessions } from '../services/historyDB';
import { t, type Language } from '../services/i18n';
import { tx, fmtInt } from '../services/i18nExtra';
import { ownName, shownLabel, witnessName } from '../services/witnessName';

interface HistoryPanelProps {
  lang: Language;
  onLoadSession: (session: HistorySession) => void;
  isOpen: boolean;
  onClose: () => void;
}

const locale = (lang: Language) => (lang === 'la' ? 'en' : lang === 'zh' ? 'zh-CN' : lang === 'ko' ? 'ko-KR' : lang);

/**
 * The sessions of this browser (IndexedDB). The list holds what it shows of each session only
 * (historyDB: HistoryEntry); a session's texts and result are read when it is loaded.
 */
const HistoryPanel: React.FC<HistoryPanelProps> = ({ lang, onLoadSession, isOpen, onClose }) => {
  const [sessions, setSessions] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSessions(await listSessions());
    } catch (err) {
      console.error('Failed to load sessions:', err);
      setSessions([]);
      setError(tx(lang, 'hist.error'));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    if (!isOpen) {
      // the entries are small, but nothing of the history need stay in memory while it is closed
      setSessions([]);
      setConfirmDeleteId(null);
      setConfirmClearAll(false);
      setEditingId(null);
      return;
    }
    const before = document.activeElement as HTMLElement | null;
    void loadSessions();
    panelRef.current?.focus();
    return () => {
      // back to where the reader was (the History button, the palette's place)
      if (before && document.contains(before)) before.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || editingId !== null) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, editingId, onClose]);

  const handleLoadSession = async (entry: HistoryEntry) => {
    setOpeningId(entry.id);
    setError(null);
    try {
      const session = await getSession(entry.id);
      if (!session) throw new Error('missing');
      onLoadSession(session);
      onClose();
    } catch (err) {
      console.error('Failed to read session:', err);
      setError(tx(lang, 'hist.loadFailed'));
    } finally {
      setOpeningId(null);
    }
  };

  const handleRenameStart = (entry: HistoryEntry) => {
    setEditingId(entry.id);
    setEditValue(shownLabel(lang, entry.label));
  };

  const handleRenameSave = async (entry: HistoryEntry) => {
    const label = editValue.trim();
    setEditingId(null);
    setEditValue('');
    // unchanged (also the label of ICoMa ≤ 3.13.5 shown with today's default names): nothing is written
    if (!label || label === entry.label || label === shownLabel(lang, entry.label)) return;
    try {
      await renameSession(entry.id, label);
      setSessions(list => list.map(s => (s.id === entry.id ? { ...s, label } : s)));
    } catch (err) {
      console.error('Failed to rename session:', err);
      setError(tx(lang, 'hist.changeFailed'));
    }
  };

  const handleDeleteConfirm = async (id: number) => {
    try {
      await deleteSession(id);
      setSessions(list => list.filter(s => s.id !== id));
      setConfirmDeleteId(null);
    } catch (error) {
      console.error('Failed to delete session:', error);
      setError(tx(lang, 'hist.changeFailed'));
    }
  };

  const handleClearAllConfirm = async () => {
    try {
      await clearAllSessions();
      setSessions([]);
      setConfirmClearAll(false);
    } catch (error) {
      console.error('Failed to clear all sessions:', error);
      setError(tx(lang, 'hist.changeFailed'));
    }
  };

  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const loc = locale(lang);
    if (date.toDateString() === today.toDateString()) return date.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    if (date.toDateString() === yesterday.toDateString()) return tx(lang, 'hist.yesterday');
    return date.toLocaleDateString(loc, { month: 'short', day: 'numeric', year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 z-[210] bg-black/30 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      {/* Panel */}
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        data-testid="history-panel"
        className="fixed right-0 top-0 bottom-0 z-[220] flex flex-col focus:outline-none"
        style={{ width: 'min(384px, 100vw)', background: '#f8f7f4', boxShadow: '-4px 0 24px rgba(0,0,0,0.15)', borderLeft: '1px solid #e5e7eb' }}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 flex justify-between items-center gap-3" style={{ background: '#fff' }}>
          <div className="min-w-0">
            <h2 id="history-title" className="text-base font-bold" style={{ color: '#2563eb' }}>
              {t(lang, 'Session History')}
            </h2>
            <p className="text-[0.71875rem] text-gray-500 uppercase tracking-wider mt-0.5">{tx(lang, 'hist.sub')}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-red-500 transition-colors p-1 rounded shrink-0" aria-label={tx(lang, 'hist.close')} title={tx(lang, 'hist.close')} data-testid="history-close">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <p role="alert" data-testid="history-error" className="mx-5 mt-3 px-3 py-2 rounded border border-red-200 bg-red-50 text-[0.78125rem] leading-snug text-red-800">
            {error}
          </p>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
          {loading ? (
            <div className="flex items-center justify-center py-20" role="status">
              <div className="text-center">
                <div className="inline-block w-7 h-7 border-2 border-t-transparent rounded-full animate-spin mb-2" style={{ borderColor: '#2563eb', borderTopColor: 'transparent' }} aria-hidden="true" />
                <p className="text-xs text-gray-500">{tx(lang, 'hist.loading')}</p>
              </div>
            </div>
          ) : sessions.length === 0 ? (
            error ? null : (
              <div className="flex items-center justify-center py-20 px-6" data-testid="history-empty">
                <div className="text-center">
                  <svg className="h-10 w-10 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-sm font-medium text-gray-500 mb-1">{tx(lang, 'hist.empty')}</p>
                  <p className="text-xs text-gray-500">{tx(lang, 'hist.empty.hint')}</p>
                </div>
              </div>
            )
          ) : (
            <ul data-testid="history-list">
              {sessions.map(session => (
                <li key={session.id} className="px-5 py-4 border-b border-gray-100 hover:bg-white/80 transition-colors" data-testid="history-entry" data-stored={session.stored ? 'true' : 'false'} data-kept={session.kept ? 'true' : 'false'}>
                  {/* Session label + date */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0 overflow-hidden">
                      {editingId === session.id ? (
                        <input
                          autoFocus
                          type="text"
                          value={editValue}
                          aria-label={tx(lang, 'hist.renameField')}
                          onChange={e => setEditValue(e.target.value)}
                          onBlur={() => handleRenameSave(session)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleRenameSave(session);
                            if (e.key === 'Escape') {
                              e.stopPropagation();
                              setEditingId(null);
                              setEditValue('');
                            }
                          }}
                          className="w-full px-2 py-1 border rounded text-sm font-medium focus:outline-none focus:ring-2"
                          style={{ borderColor: '#2563eb', color: '#2563eb' }}
                        />
                      ) : (
                        <button onClick={() => handleRenameStart(session)} className="block w-full text-left text-sm font-medium truncate hover:underline" style={{ color: '#2563eb' }} title={shownLabel(lang, session.label)} data-testid="history-label">
                          {shownLabel(lang, session.label)}
                        </button>
                      )}
                    </div>
                    <span className="text-[0.71875rem] text-gray-500 font-mono shrink-0 pt-0.5">{formatDate(session.timestamp)}</span>
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] mb-3">
                    <span className="px-2 py-0.5 rounded text-white font-mono text-[0.71875rem]" style={{ background: '#2563eb' }}>
                      {session.algorithm}
                    </span>
                    <span className="text-gray-500">{tx(lang, 'hist.matches', { n: fmtInt(lang, session.matches) })}</span>
                    <span className="font-mono font-semibold" style={{ color: '#b45309' }}>
                      {session.meanSimilarity.toFixed(1)}%
                    </span>
                    {session.reviewed > 0 && <span className="text-emerald-800">{tx(lang, 'hist.reviewed', { n: fmtInt(lang, session.reviewed) })}</span>}
                    {session.kept && (
                      <span className="px-1.5 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-[0.71875rem]" title={tx(lang, 'hist.kept.title')}>
                        {tx(lang, 'hist.kept')}
                      </span>
                    )}
                    {!session.stored && (
                      <span className="text-slate-600 italic" title={tx(lang, 'hist.recollate.title')} data-testid="history-recollate">
                        {tx(lang, 'hist.recollate')}
                      </span>
                    )}
                  </div>

                  {/* Witness names preview */}
                  <div className="flex gap-2 mb-3 text-[0.71875rem] text-gray-500 min-w-0">
                    <span className="truncate" title={witnessName(lang, 'a', ownName('a', session.witnessAlphaName))}>
                      <strong style={{ color: '#2563eb' }}>{tx(lang, 'hist.alpha')}</strong> {witnessName(lang, 'a', ownName('a', session.witnessAlphaName))}
                    </span>
                    <span className="text-gray-300" aria-hidden="true">
                      |
                    </span>
                    <span className="truncate" title={witnessName(lang, 'b', ownName('b', session.witnessBetaName))}>
                      <strong style={{ color: '#b45309' }}>{tx(lang, 'hist.beta')}</strong> {witnessName(lang, 'b', ownName('b', session.witnessBetaName))}
                    </span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleLoadSession(session)}
                      disabled={openingId !== null}
                      aria-busy={openingId === session.id}
                      className="flex-1 px-3 py-1.5 text-white text-[0.75rem] font-medium rounded transition-colors disabled:opacity-70"
                      style={{ background: '#2563eb' }}
                      data-testid="history-load"
                    >
                      {tx(lang, 'hist.load')}
                    </button>
                    <button onClick={() => handleRenameStart(session)} className="px-2 py-1.5 border border-gray-300 text-gray-500 hover:bg-gray-50 text-[0.75rem] rounded transition-colors" title={tx(lang, 'hist.rename')} aria-label={tx(lang, 'hist.rename')}>
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>

                    {confirmDeleteId === session.id ? (
                      <div className="flex gap-1">
                        <button onClick={() => handleDeleteConfirm(session.id)} className="px-2 py-1.5 bg-red-600 text-white text-[0.75rem] font-medium rounded transition-colors" data-testid="history-delete-yes">
                          {tx(lang, 'hist.confirmDelete')}
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)} className="px-2 py-1.5 bg-gray-200 text-gray-700 text-[0.75rem] font-medium rounded transition-colors">
                          {tx(lang, 'hist.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(session.id)}
                        className="px-2 py-1.5 border border-red-200 text-red-600 hover:bg-red-50 text-[0.75rem] rounded transition-colors"
                        title={tx(lang, 'hist.delete')}
                        aria-label={tx(lang, 'hist.delete')}
                        data-testid="history-delete"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {sessions.length > 0 && (
          <div className="border-t border-gray-200 px-5 py-3 shrink-0" style={{ background: '#fff' }}>
            <p className="text-[0.71875rem] leading-snug text-gray-500 mb-2" data-testid="history-note">
              {tx(lang, 'hist.note')}
            </p>
            {confirmClearAll ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[0.75rem] text-gray-600 flex-1 min-w-[8rem]">{tx(lang, 'hist.clearAllQ', { n: fmtInt(lang, sessions.length) })}</span>
                <button onClick={handleClearAllConfirm} className="px-3 py-1.5 bg-red-600 text-white text-[0.75rem] font-medium rounded" data-testid="history-clear-yes">
                  {tx(lang, 'hist.clearAllYes')}
                </button>
                <button onClick={() => setConfirmClearAll(false)} className="px-3 py-1.5 bg-gray-200 text-gray-700 text-[0.75rem] font-medium rounded">
                  {tx(lang, 'hist.cancel')}
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirmClearAll(true)} className="w-full px-3 py-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 text-[0.75rem] font-medium rounded transition-colors" data-testid="history-clear">
                {tx(lang, 'hist.clearAll')}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default HistoryPanel;
