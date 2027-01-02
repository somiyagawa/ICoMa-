/**
 * Witness import: turn the files scholars actually have into collatable text.
 *
 *   TXT / MD / CSV  — encoding detected (BOM, UTF-8, UTF-16, Shift_JIS, Windows-1252)
 *   TEI / XML       — editorial choices resolved (expan/corr/reg/lem by default, or
 *                     abbr/sic/orig for a diplomatic reading), notes, deletions and
 *                     forme work left out, <lb break="no"/> joined
 *   DOCX / ODT      — paragraphs, tracked deletions dropped, footnotes left out
 *   HTML            — visible text only
 *   ICoMa package   — the ZIP or settings.json from the export centre: both
 *                     witnesses, names and settings are restored
 */
import { strFromU8, unzipSync } from 'fflate';
import type { AnalysisConfig } from '../../types';
import type { Reviews } from '../review';
import { ownName } from '../witnessName';

export type TeiReading = 'normalised' | 'diplomatic';

export interface ImportNote {
  key: string; // i18n key in i18nExtra ('imp.*')
  n?: number;
  v?: string; // a value to show, e.g. the detected encoding
}

export interface ImportedText {
  kind: 'text';
  text: string;
  name: string;
  format: string; // TXT, TEI, XML, DOCX, ODT, HTML …
  encoding?: string;
  notes: ImportNote[];
}

export interface ImportedSession {
  kind: 'session';
  witnessA: { name: string; text: string };
  witnessB: { name: string; text: string };
  config?: Partial<AnalysisConfig>;
  version?: string;
  /** The scholar's review of the matches, when the package carries one (review.json). */
  reviews?: Reviews;
  /** The review counts tokens without the reference labels of the witnesses (packages since 3.10). */
  reviewsLabelFree?: boolean;
  /** … and without the paragraph marks ○ at the start or end of lines (packages since 3.14.12). */
  reviewsMarkFree?: boolean;
}

export type ImportResult = ImportedText | ImportedSession;

export class ImportError extends Error {
  constructor(public key: string, message?: string) {
    super(message ?? key);
  }
}

const stem = (file: string) => file.replace(/\.[^/.]+$/, '').replace(/[_]+/g, ' ').trim() || file;

// ──────────────────────────────────────────────────────────── encodings ──

export function decodeBytes(bytes: Uint8Array): { text: string; encoding: string } {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'UTF-8' };
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'UTF-16LE' };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'UTF-16BE' };
  // UTF-16 without BOM: many zero bytes in alternating positions
  let zEven = 0,
    zOdd = 0;
  const probe = Math.min(bytes.length, 4000);
  for (let i = 0; i < probe; i++) if (bytes[i] === 0) i % 2 ? zOdd++ : zEven++;
  if (probe > 20 && zOdd > probe * 0.3) return { text: new TextDecoder('utf-16le').decode(bytes), encoding: 'UTF-16LE' };
  if (probe > 20 && zEven > probe * 0.3) return { text: new TextDecoder('utf-16be').decode(bytes), encoding: 'UTF-16BE' };
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
  } catch {
    /* not UTF-8 */
  }
  // Shift_JIS if its lead/trail byte pattern fits, else Windows-1252
  let sj = 0,
    bad = 0;
  for (let i = 0; i < Math.min(bytes.length, 20000); i++) {
    const b = bytes[i];
    if ((b >= 0x81 && b <= 0x9f) || (b >= 0xe0 && b <= 0xfc)) {
      const t = bytes[i + 1];
      if (t !== undefined && t >= 0x40 && t <= 0xfc && t !== 0x7f) {
        sj++;
        i++;
      } else bad++;
    }
  }
  if (sj > 0 && bad <= sj * 0.05) {
    try {
      return { text: new TextDecoder('shift_jis').decode(bytes), encoding: 'Shift_JIS' };
    } catch {
      /* decoder unavailable */
    }
  }
  return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'Windows-1252' };
}

/** Tidy whitespace while keeping paragraph breaks. */
export function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\u00a0\u2000-\u200a\u202f\u3000]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ──────────────────────────────────────────────────────────────── TEI ──

const BLOCK = new Set(['p', 'ab', 'l', 'lg', 'div', 'head', 'sp', 'item', 'list', 'body', 'front', 'back', 'text', 'group', 'table', 'row', 'cell', 'line', 'zone', 'surface']);
const SKIP_ALWAYS = new Set(['teiHeader', 'note', 'fw', 'figDesc', 'facsimile', 'standOff', 'interpGrp', 'linkGrp', 'witDetail', 'listWit', 'certainty', 'respons', 'metamark']);

interface TeiStats {
  expan: number;
  corr: number;
  reg: number;
  lem: number;
  notes: number;
  deletions: number;
  supplied: number;
  words: number;
}

function teiText(root: Element, reading: TeiReading, stats: TeiStats): string {
  const out: string[] = [];
  const push = (s: string) => out.push(s);
  const local = (n: Element) => n.localName;

  const pick = (choice: Element): Element | null => {
    const kids = Array.from(choice.children);
    const order = reading === 'normalised' ? ['expan', 'corr', 'reg', 'abbr', 'sic', 'orig', 'seg'] : ['abbr', 'sic', 'orig', 'expan', 'corr', 'reg', 'seg'];
    for (const name of order) {
      const k = kids.find(c => local(c) === name);
      if (k) {
        if (name === 'expan' && reading === 'normalised') stats.expan++;
        if (name === 'corr' && reading === 'normalised') stats.corr++;
        if (name === 'reg' && reading === 'normalised') stats.reg++;
        return k;
      }
    }
    return kids[0] ?? null;
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      push((node.nodeValue ?? '').replace(/\s+/g, ' '));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const name = local(el);
    if (SKIP_ALWAYS.has(name)) {
      if (name === 'note') stats.notes++;
      return;
    }
    switch (name) {
      case 'lb':
      case 'cb':
      case 'pb':
        // break="no": the word continues across the line
        push(el.getAttribute('break') === 'no' ? '\u0000' : ' ');
        if (name === 'pb' && el.getAttribute('break') !== 'no') push('\n');
        return;
      case 'choice': {
        const k = pick(el);
        if (k) walk(k);
        return;
      }
      case 'app': {
        const lem = Array.from(el.children).find(c => local(c) === 'lem') ?? Array.from(el.children).find(c => local(c) === 'rdg');
        if (lem) {
          stats.lem++;
          walk(lem);
        }
        return;
      }
      case 'del':
        if (reading === 'normalised') {
          stats.deletions++;
          return;
        }
        break;
      case 'surplus':
        if (reading === 'normalised') return;
        break;
      case 'supplied':
        if (reading === 'diplomatic') return;
        stats.supplied++;
        break;
      case 'ex': // expansion of an abbreviation inside <expan>
        if (reading === 'diplomatic') return;
        break;
      case 'am': // abbreviation marker
        if (reading === 'normalised') return;
        break;
      case 'gap':
        push(' … ');
        return;
      case 'space':
        push(' ');
        return;
      case 'g': {
        // a glyph: its content, or nothing if empty
        break;
      }
      case 'w':
        stats.words++;
        push(' ');
        el.childNodes.forEach(walk);
        push(' ');
        return;
    }
    const block = BLOCK.has(name);
    if (block) push('\n');
    el.childNodes.forEach(walk);
    if (block) push('\n');
  };
  walk(root);
  return tidy(out.join('').replace(/\s*\u0000\s*/g, ''));
}

export function parseXml(source: string, reading: TeiReading = 'normalised'): { text: string; format: string; notes: ImportNote[] } {
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  const err = doc.getElementsByTagName('parsererror')[0];
  if (err) throw new ImportError('imp.err.xml', err.textContent?.slice(0, 200) ?? 'XML error');
  const root = doc.documentElement;
  const isTEI = root.localName === 'TEI' || root.localName === 'teiCorpus' || root.namespaceURI === 'http://www.tei-c.org/ns/1.0';
  if (!isTEI) {
    const text = tidy(teiText(root, reading, { expan: 0, corr: 0, reg: 0, lem: 0, notes: 0, deletions: 0, supplied: 0, words: 0 }));
    return { text, format: 'XML', notes: [] };
  }
  const stats: TeiStats = { expan: 0, corr: 0, reg: 0, lem: 0, notes: 0, deletions: 0, supplied: 0, words: 0 };
  // the transcribed text: every <text> (a corpus may hold several), never the header
  const texts = Array.from(doc.getElementsByTagNameNS('*', 'text')).filter(t => !t.parentElement || t.parentElement.localName !== 'text');
  const parts = (texts.length ? texts : [root]).map(t => teiText(t, reading, stats));
  const notes: ImportNote[] = [{ key: reading === 'normalised' ? 'imp.tei.normalised' : 'imp.tei.diplomatic' }];
  if (stats.expan) notes.push({ key: 'imp.tei.expan', n: stats.expan });
  if (stats.corr) notes.push({ key: 'imp.tei.corr', n: stats.corr });
  if (stats.reg) notes.push({ key: 'imp.tei.reg', n: stats.reg });
  if (stats.lem) notes.push({ key: 'imp.tei.lem', n: stats.lem });
  if (stats.supplied) notes.push({ key: 'imp.tei.supplied', n: stats.supplied });
  if (stats.notes) notes.push({ key: 'imp.tei.notes', n: stats.notes });
  if (stats.deletions) notes.push({ key: 'imp.tei.del', n: stats.deletions });
  return { text: tidy(parts.join('\n\n')), format: 'TEI', notes };
}

function teiTitle(source: string): string | null {
  const m = source.match(/<titleStmt[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/);
  return m ? m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() || null : null;
}

// ───────────────────────────────────────────────────────── DOCX / ODT ──

function docxText(zip: Record<string, Uint8Array>): { text: string; notes: ImportNote[] } {
  const xml = zip['word/document.xml'];
  if (!xml) throw new ImportError('imp.err.docx');
  const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const out: string[] = [];
  let deleted = 0;
  const walk = (n: Node) => {
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as Element;
    if (el.localName === 'Fallback') return; // mc:AlternateContent duplicates
    if (el.namespaceURI === W) {
      switch (el.localName) {
        case 'noBreakHyphen':
          out.push('-');
          return;
        case 'softHyphen':
          return;
        case 'del':
          deleted++;
          return; // tracked deletion
        case 'delText':
        case 'instrText':
        case 'footnoteReference':
        case 'endnoteReference':
          return;
        case 't':
          out.push(el.textContent ?? '');
          return;
        case 'tab':
          out.push('\t');
          return;
        case 'br':
        case 'cr':
          out.push('\n');
          return;
        case 'p':
          el.childNodes.forEach(walk);
          out.push('\n');
          return;
      }
    }
    el.childNodes.forEach(walk);
  };
  const body = doc.getElementsByTagNameNS(W, 'body')[0] ?? doc.documentElement;
  walk(body);
  const notes: ImportNote[] = [];
  if (deleted) notes.push({ key: 'imp.docx.del', n: deleted });
  if (zip['word/footnotes.xml']) notes.push({ key: 'imp.docx.notes' });
  return { text: tidy(out.join('')), notes };
}

function odtText(zip: Record<string, Uint8Array>): string {
  const xml = zip['content.xml'];
  if (!xml) throw new ImportError('imp.err.odt');
  const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
  const out: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) return void out.push(n.nodeValue ?? '');
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as Element;
    const name = el.localName;
    if (name === 'note' || name === 'tracked-changes') return;
    if (name === 's') return void out.push(' '.repeat(Number(el.getAttribute('text:c') || 1)));
    if (name === 'tab') return void out.push('\t');
    if (name === 'line-break') return void out.push('\n');
    el.childNodes.forEach(walk);
    if (name === 'p' || name === 'h') out.push('\n');
  };
  walk(doc.documentElement);
  return tidy(out.join(''));
}

// ───────────────────────────────────────────────────── ICoMa package ──

function sessionFromSettings(settings: Record<string, unknown>, files: Record<string, string>, base = ''): ImportedSession {
  const w = (settings.witnesses ?? {}) as Record<string, { name?: string; file?: string; unnamed?: boolean }>;
  const a = w.alpha ?? {},
    b = w.beta ?? {};
  const textA = files[base + (a.file ?? 'texts/alpha.txt')];
  const textB = files[base + (b.file ?? 'texts/beta.txt')];
  if (textA === undefined || textB === undefined) throw new ImportError('imp.err.package');
  return {
    kind: 'session',
    // no name (or the default name of a witness the reader did not name, and the English defaults
    // “Source Text” / “Target Text” of packages made by ICoMa ≤ 3.13.5): “Witness α / β” in the interface language
    witnessA: { name: a.unnamed === true || typeof a.name !== 'string' ? '' : ownName('a', a.name), text: textA },
    witnessB: { name: b.unnamed === true || typeof b.name !== 'string' ? '' : ownName('b', b.name), text: textB },
    config: (settings.config as Partial<AnalysisConfig>) ?? undefined,
    version: typeof settings.icoma === 'string' ? settings.icoma : undefined,
  };
}

function packageFromZip(zip: Record<string, Uint8Array>): ImportedSession | null {
  const settingsPath = Object.keys(zip).find(k => /(^|\/)settings\.json$/.test(k));
  if (!settingsPath) return null;
  const base = settingsPath.slice(0, settingsPath.length - 'settings.json'.length);
  const settings = JSON.parse(strFromU8(zip[settingsPath]));
  const files: Record<string, string> = {};
  for (const k of Object.keys(zip)) if (k.startsWith(base + 'texts/')) files[k] = decodeBytes(zip[k]).text;
  const session = sessionFromSettings(settings, files, base);
  const rv = zip[base + 'review.json'];
  if (rv) {
    try {
      const j = JSON.parse(strFromU8(rv));
      if (j && typeof j.reviews === 'object') {
        session.reviews = j.reviews as Reviews;
        if (j.labels === 'excluded') session.reviewsLabelFree = true;
        if (j.marks === 'excluded') session.reviewsMarkFree = true;
      }
    } catch {
      /* a damaged review file does not stop the package from opening */
    }
  }
  return session;
}

// ──────────────────────────────────────────────────────────── entry ──

export async function importFile(file: File, opts: { teiReading?: TeiReading } = {}): Promise<ImportResult> {
  const ext = (file.name.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const name = stem(file.name);
  const reading = opts.teiReading ?? 'normalised';

  if (ext === 'zip' || ext === 'docx' || ext === 'odt' || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    let zip: Record<string, Uint8Array>;
    try {
      zip = unzipSync(bytes);
    } catch {
      throw new ImportError('imp.err.zip');
    }
    if (zip['word/document.xml']) {
      const { text, notes } = docxText(zip);
      return { kind: 'text', text, name, format: 'DOCX', notes };
    }
    if (zip['content.xml'] && zip['mimetype'] && strFromU8(zip['mimetype']).includes('opendocument.text')) return { kind: 'text', text: odtText(zip), name, format: 'ODT', notes: [] };
    const session = packageFromZip(zip);
    if (session) return session;
    throw new ImportError('imp.err.zipContent');
  }

  if (ext === 'pdf' || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) throw new ImportError('imp.err.pdf');

  const { text: raw, encoding } = decodeBytes(bytes);
  const enc = encoding === 'UTF-8' ? undefined : encoding;
  const encNote: ImportNote[] = enc ? [{ key: 'imp.encoding', v: enc }] : [];

  if (ext === 'json') {
    try {
      const j = JSON.parse(raw);
      if (j && typeof j === 'object' && j.witnesses && j.config) {
        // settings.json on its own carries names and settings but not the texts
        throw new ImportError('imp.err.settingsAlone');
      }
    } catch (e) {
      if (e instanceof ImportError) throw e;
    }
    return { kind: 'text', text: tidy(raw), name, format: 'JSON', encoding: enc, notes: encNote };
  }

  const looksXml = /^\s*(<\?xml|<TEI\b|<teiCorpus\b|<!DOCTYPE TEI)/.test(raw) || ext === 'xml' || ext === 'tei';
  if (looksXml && !/^\s*<!DOCTYPE html/i.test(raw) && !/^\s*<html/i.test(raw)) {
    const r = parseXml(raw, reading);
    const title = r.format === 'TEI' ? teiTitle(raw) : null;
    return { kind: 'text', text: r.text, name: title && title.length <= 80 ? title : name, format: r.format, encoding: enc, notes: [...encNote, ...r.notes] };
  }

  if (ext === 'html' || ext === 'htm' || /^\s*(<!DOCTYPE html|<html)/i.test(raw)) {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc.querySelectorAll('script,style,noscript,template,nav,header,footer').forEach(n => n.remove());
    doc.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
    doc.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6,tr,blockquote,section,article').forEach(n => n.append('\n'));
    const title = doc.querySelector('title')?.textContent?.trim();
    return { kind: 'text', text: tidy(doc.body?.textContent ?? ''), name: title && title.length <= 80 ? title : name, format: 'HTML', encoding: enc, notes: encNote };
  }

  if (ext === 'md' || ext === 'markdown') {
    const text = raw
      .replace(/^---\n[\s\S]*?\n---\n/, '') // front matter
      .replace(/```[\s\S]*?```/g, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s{0,3}(?:[-*+]|\d+[.)])\s+/gm, '') // list markers
      .replace(/^\s{0,3}>\s?/gm, '') // block quotes
      .replace(/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, '$2') // strong
      .replace(/(^|[\s([{])([*_])(?=\S)([^*_\n]*?\S)\2(?=[\s)\]}.,;:!?]|$)/gm, '$1$3') // emphasis; lone * and _ stay
      .replace(/`([^`\n]*)`/g, '$1');
    return { kind: 'text', text: tidy(text), name, format: 'Markdown', encoding: enc, notes: encNote };
  }

  return { kind: 'text', text: tidy(raw), name, format: ext ? ext.toUpperCase() : 'TXT', encoding: enc, notes: encNote };
}
