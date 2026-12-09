import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Passage } from '../services/insights';
import type { Language } from '../services/i18n';
import type { AIProvider } from '../services/aiAnalysisService';
import { DEFAULT_MODELS } from '../services/aiAnalysisService';
import { PROVIDERS, keyStore, useKeyStore } from '../services/apiKeyStore';
import { AIError, streamChat, type StreamStatus } from '../services/ai/aiClient';
import { fmtInt, tx } from '../services/i18nExtra';
import { joinWords, type DiffUnit } from '../services/export/textDiff';
import { CAUSE_ABBR, formatEntry, type AppEntry } from '../services/export/apparatus';
import { providerLabel } from './ApiSetupScreen';

/**
 * AI commentary on one parallel passage: translations, the nature of the relation,
 * and an assessment of every apparatus entry (with the program's heuristic labels
 * given to the model to confirm or correct). Streamed, cancellable, cached per
 * passage + provider + model + language for the session.
 */

interface Props {
  passage: Passage;
  n: number;
  units: DiffUnit[];
  entries: AppEntry[];
  agree: number;
  witnessAlphaName: string;
  witnessBetaName: string;
  lang: Language;
  onSetupAI: () => void;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  ja: 'Japanese',
  zh: 'Simplified Chinese',
  ko: 'Korean',
  de: 'German',
  la: 'Latin',
  it: 'Italian',
};

const MAX_WORDS = 400;
const cache = new Map<string, { text: string; model: string; usage: { input?: number; output?: number }; truncated: boolean }>();

const SYSTEM = `You are a philologist specialising in textual criticism and intertextuality in ancient and medieval texts (Coptic, Greek, Latin, Syriac, Hebrew, Arabic, Ge'ez, Classical Chinese, Japanese and others). You comment on one pair of parallel passages that a collation program has aligned. Be precise and economical. Quote words exactly as given, in their original script. Never invent readings or sources; when the evidence is insufficient, say so.`;

function cut(words: string[]): string {
  return words.length > MAX_WORDS ? `${joinWords(words.slice(0, MAX_WORDS))} […]` : joinWords(words);
}

export function buildCommentaryPrompt(p: Props): string {
  const alpha = p.units.flatMap(u => u.alpha);
  const beta = p.units.flatMap(u => u.beta);
  const label = (e: AppEntry) =>
    [e.kind === 'variant' && e.type ? `program label: ${e.type}` : '', e.cause ? `possible cause: ${e.cause}` : ''].filter(Boolean).join('; ');
  const apparatus = p.entries.length
    ? p.entries
        .slice(0, 60)
        .map(e => `- ${formatEntry(e)}${label(e) ? `   [${label(e)}]` : ''}`)
        .join('\n') + (p.entries.length > 60 ? `\n- … ${p.entries.length - 60} more` : '')
    : '(none: the two passages agree word for word after normalisation)';
  const pa = p.passage;
  return `Witnesses: α = ${p.witnessAlphaName}; β = ${p.witnessBetaName}.
Passage §${p.n}: α words ${pa.sStart + 1}–${pa.sEnd}, β words ${pa.tStart + 1}–${pa.tEnd}. Word agreement ${(p.agree * 100).toFixed(0)} %${
    pa.bits !== undefined ? `; shared information ${Math.round(pa.bits)} bits over ${pa.shared} shared words` : ''
  }${pa.formulaic ? '; the program suspects a common formula (few, frequent shared words)' : ''}.

α:
${cut(alpha)}

β:
${cut(beta)}

Negative apparatus (base text α; numbers are α word positions; om. = omitted in β, add. = added in β, tr. = transposition, orth. = orthographic; ${Object.entries(CAUSE_ABBR)
    .map(([k, v]) => `${v} = ${k}`)
    .join(', ')}):
${apparatus}

Write in ${LANGUAGE_NAMES[p.lang] ?? 'English'} (keep quotations in the original script), using exactly these Markdown sections:
### Translation
**α** a literal translation of α
**β** a literal translation of β
### Relationship
Two to four sentences: the kind of relation (verbatim quotation, adapted quotation, paraphrase, shared formula or common source, translation …), any indication of direction, and how confident you are.
### Variants
One bullet per apparatus entry, in order, beginning with its number: agree with or correct the program's label; say whether the difference is orthographic, phonological, morphological, syntactic or lexical; and give the most likely cause (scribal slip, dialect, deliberate change, translation, …). Group trivial orthographic entries in one bullet.
### Notes
Only if needed: what an editor should check.`;
}

// ── a minimal, safe Markdown renderer (headings, bullets, bold, italics, code) ──
function inline(s: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g;
  let last = 0,
    m: RegExpExecArray | null,
    i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={`${key}-${i++}`}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={`${key}-${i++}`} className="px-1 rounded bg-slate-100 text-[0.92em]">{tok.slice(1, -1)}</code>);
    else out.push(<em key={`${key}-${i++}`}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export const MarkdownLite: React.FC<{ text: string }> = ({ text }) => {
  const blocks: React.ReactNode[] = [];
  let list: React.ReactNode[] = [];
  const flush = (k: number) => {
    if (list.length) blocks.push(<ul key={`ul${k}`} className="list-disc pl-5 space-y-1 my-1">{list}</ul>);
    list = [];
  };
  text.split(/\r?\n/).forEach((raw, k) => {
    const line = raw.trimEnd();
    const h = line.match(/^#{1,4}\s+(.*)$/);
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (h) {
      flush(k);
      blocks.push(
        <h4 key={k} className="mt-2.5 mb-1 text-[0.75rem] font-sans font-bold uppercase tracking-wider text-academic-blue">
          {inline(h[1], `h${k}`)}
        </h4>
      );
    } else if (li) list.push(<li key={k}>{inline(li[1], `l${k}`)}</li>);
    else if (line.trim()) {
      flush(k);
      blocks.push(
        <p key={k} className="my-1">
          {inline(line, `p${k}`)}
        </p>
      );
    } else flush(k);
  });
  flush(-1);
  return <>{blocks}</>;
};

const AICommentary: React.FC<Props> = props => {
  const { passage, lang, onSetupAI } = props;
  const store = useKeyStore();
  const ready = PROVIDERS.filter(p => store.enabled[p] && store.keys[p]?.trim());
  const [provider, setProvider] = useState<AIProvider | null>(() => keyStore.activeProvider());
  const prov = provider && ready.includes(provider) ? provider : (ready[0] ?? null);
  const model = prov ? store.preferredModel[prov] || DEFAULT_MODELS[prov] : '';
  const prompt = useMemo(() => buildCommentaryPrompt(props), [props]);
  const cacheKey = `${prov}|${model}|${lang}|${prompt}`;

  const [text, setText] = useState(() => cache.get(cacheKey)?.text ?? '');
  const [meta, setMeta] = useState(() => cache.get(cacheKey) ?? null);
  const [status, setStatus] = useState<StreamStatus | null>(null);
  const [error, setError] = useState<AIError | null>(null);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const pending = useRef('');
  const raf = useRef(0);

  const run = useCallback(
    async (force = false) => {
      if (!prov) return;
      const hit = !force && cache.get(cacheKey);
      if (hit) {
        setText(hit.text);
        setMeta(hit);
        return;
      }
      ctrl.current?.abort();
      const c = new AbortController();
      ctrl.current = c;
      setRunning(true);
      setError(null);
      setText('');
      setMeta(null);
      try {
        const r = await streamChat({
          provider: prov,
          apiKey: store.keys[prov],
          model,
          system: SYSTEM,
          messages: [{ role: 'user', content: prompt }],
          maxTokens: 2000,
          temperature: 0.2,
          signal: c.signal,
          onStatus: setStatus,
          onText: (_d, full) => {
            // paint at most once per frame
            pending.current = full;
            if (!raf.current)
              raf.current = requestAnimationFrame(() => {
                raf.current = 0;
                setText(pending.current);
              });
          },
        });
        cancelAnimationFrame(raf.current);
        raf.current = 0;
        const entry = { text: r.text, model: r.model, usage: r.usage, truncated: r.truncated };
        cache.set(cacheKey, entry);
        setText(r.text);
        setMeta(entry);
      } catch (e) {
        const err = e instanceof AIError ? e : new AIError(String((e as Error)?.message ?? e));
        if (err.kind !== 'cancelled') setError(err);
      } finally {
        if (ctrl.current === c) {
          setRunning(false);
          setStatus(null);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prov, model, cacheKey, prompt]
  );

  // start on open (served from the cache when this passage was commented before)
  useEffect(() => {
    if (prov) void run(false);
    return () => ctrl.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prov]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const btn = 'px-2 py-0.5 rounded border border-slate-200 bg-white text-[0.75rem] font-semibold text-slate-600 hover:border-academic-blue hover:text-academic-blue disabled:opacity-40';

  if (!prov)
    return (
      <div className="px-3 py-2.5 border-t border-dashed border-violet-200 bg-violet-50/40 text-[0.75rem] font-sans text-slate-600 flex flex-wrap items-center gap-2" data-testid="ai-commentary">
        <span>{tx(lang, 'aic.noKey')}</span>
        <button className={btn} onClick={onSetupAI} data-testid="aic-setup">
          {tx(lang, 'aic.setup')}
        </button>
      </div>
    );

  const statusText =
    status?.phase === 'retrying'
      ? tx(lang, 'aic.retrying', { s: Math.ceil(status.waitMs / 1000), n: status.attempt })
      : status?.phase === 'fallback'
        ? tx(lang, 'aic.fallback', { m: status.model })
        : status?.phase === 'connecting'
          ? tx(lang, 'aic.connecting')
          : running
            ? tx(lang, 'aic.writing')
            : '';

  return (
    <div className="border-t border-dashed border-violet-200 bg-violet-50/30" data-testid="ai-commentary">
      <div className="px-3 py-1.5 flex flex-wrap items-center gap-2 text-[0.75rem] font-sans text-slate-500">
        <span className="font-semibold text-violet-700">✦ {tx(lang, 'aic.title')}</span>
        {ready.length > 1 ? (
          <select
            value={prov}
            onChange={e => setProvider(e.target.value as AIProvider)}
            className="text-[0.75rem] border border-slate-200 rounded px-1 py-0.5 bg-white"
            aria-label="provider"
          >
            {ready.map(p => (
              <option key={p} value={p}>
                {providerLabel(p)}
              </option>
            ))}
          </select>
        ) : (
          <span>{providerLabel(prov)}</span>
        )}
        <span className="font-mono text-slate-500" data-testid="aic-model">
          {meta?.model ?? model}
        </span>
        {statusText && (
          <span className="inline-flex items-center gap-1 text-violet-700" data-testid="aic-status">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
            {statusText}
          </span>
        )}
        {meta && (meta.usage.input || meta.usage.output) ? (
          <span className="tabular-nums" title={tx(lang, 'aic.tokens.title')}>
            {tx(lang, 'aic.tokens', { i: fmtInt(lang, meta.usage.input ?? 0), o: fmtInt(lang, meta.usage.output ?? 0) })}
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-1.5">
          {running ? (
            <button className={btn} onClick={() => ctrl.current?.abort()} data-testid="aic-cancel">
              {tx(lang, 'aic.cancel')}
            </button>
          ) : (
            <button className={btn} onClick={() => run(true)} data-testid="aic-regenerate">
              {text ? tx(lang, 'aic.regenerate') : tx(lang, 'aic.generate')}
            </button>
          )}
          <button className={btn} onClick={copy} disabled={!text || running} data-testid="aic-copy">
            {copied ? '✓' : tx(lang, 'aic.copy')}
          </button>
        </span>
      </div>
      {error && (
        <div className="mx-3 mb-2 px-2.5 py-1.5 rounded border border-red-200 bg-red-50 text-[0.75rem] text-red-800 font-sans" role="alert" data-testid="aic-error">
          <b>{tx(lang, `aic.err.${error.kind}`)}</b> {error.status ? `(${error.status}) ` : ''}
          {error.message}
          {error.kind === 'auth' && (
            <button className="ml-2 underline font-semibold" onClick={onSetupAI}>
              {tx(lang, 'aic.setup')}
            </button>
          )}
        </div>
      )}
      {(text || running) && (
        <div
          className="px-3 pb-2.5 text-[0.875rem] leading-relaxed text-slate-800"
          style={{ fontFamily: "'ICoMa Coptic', 'EB Garamond', 'Noto Sans SC', 'Noto Sans Syriac', 'Noto Sans Devanagari', serif" }}
          data-testid="aic-text"
          aria-live="polite"
        >
          <MarkdownLite text={text} />
          {running && <span className="inline-block w-1.5 h-3.5 align-middle bg-violet-400 animate-pulse ml-0.5" />}
          {meta?.truncated && <p className="mt-1 text-[0.75rem] font-sans text-amber-700">{tx(lang, 'aic.truncated')}</p>}
          {!running && text && <p className="mt-1.5 text-[0.6875rem] font-sans text-slate-500">{tx(lang, 'aic.disclaimer')}</p>}
        </div>
      )}
    </div>
  );
};

export default AICommentary;
