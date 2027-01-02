/**
 * Unit checks of the services behind the reader's search, the references, the index locorum,
 * the link to a comparison, and the aligned path of SIA's matches. No browser needed:
 *
 *   npx esbuild e2e/unit_services.ts --bundle --format=esm --platform=node --outfile=/tmp/icoma-unit.mjs && node /tmp/icoma-unit.mjs
 *
 * Prints a JSON object; FAILS is empty when every check passed (exit code 1 otherwise).
 */
import { deflateSync } from 'fflate';
import { countKinds, matchPath, pathLinks, pathMaps } from '../services/alignPath';
import { collate, collateParallel, edgeParagraphMarks, paragraphMarkMask, tokenize } from '../services/collationEngine';
import { classifyRunError } from '../services/collationClient';
import { LONG_EXAMPLES, isLongExampleId } from '../services/longExamples';
import { collatedForms, findOccurrences, isRtl, kwic, parseQuery } from '../services/concordance';
import type { NormalizeOptions } from '../services/normalize';
import { ownName, shownLabel, witnessName } from '../services/witnessName';
import { clipWitness } from '../components/chartTheme';
import { buildPassages, type Passage } from '../services/insights';
import { apparatusText, entryCiter, formatEntry, passageHeading, superscript, type AppEntry } from '../services/export/apparatus';
import { diffTokenRanges, type DiffUnit } from '../services/export/textDiff';
import { buildIndexLocorum, citeSites, citeSpan, indexRows, indexTSV, parallelsText } from '../services/locorum';
import { buildRefIndex, dropLabelTokens, labelTokenMask, placeOfMatch, scanLines } from '../services/refs';
import { placeScale, placeTicks, widestPlace } from '../services/placeTicks';
import { buildMatchFilter, looksLikePlace } from '../services/matchFilter';
import { carryReviews, remapReviews, reviewStoreKey, unionMask, type Reviews } from '../services/review';
import { decodeShare, encodeShare, readShareParam, shareUrl } from '../services/shareLink';
import { execSiaJob, orderByStartDiagonal, siaContext, siaContextData, siaContextFrom, type SiaContext, type SiaJob, type SiaJobResult, type SiaPool } from '../services/sia';
import type { AnalysisConfig, Match } from '../types';
import { withoutResult, type HistorySession } from '../services/historyDB';

const ok: Record<string, unknown> = {};
const eq = (name: string, got: unknown, want: unknown) => {
  ok[name] = JSON.stringify(got) === JSON.stringify(want) ? true : { got, want };
};

// ── search: whole words, phrases, wildcards; case and diacritics ignored ──
const lat = tokenize('In principio erat Verbum, et verbum erat apud Deum. Principium omnium; in fine erat nihil.');
eq('word', Array.from(findOccurrences(lat, 'verbum').starts), [3, 5]);
eq('phrase', Array.from(findOccurrences(lat, 'verbum erat').starts), [5]);
eq('prefix', Array.from(findOccurrences(lat, 'princip*').starts), [1, 9]);
eq('suffix', Array.from(findOccurrences(lat, '*um').starts), [3, 5, 8, 9, 10]);
eq('any-word', Array.from(findOccurrences(lat, 'in * erat').starts), [0, 11]);
eq('punctuation-only', findOccurrences(lat, '…,;').starts.length, 0);
eq('wildcards-only', findOccurrences(lat, '* *').starts.length, 0);
eq('empty', parseQuery('   ', false), null);
eq('kwic', kwic(lat, 5, 1, 2), { left: 'Verbum et', keyword: 'verbum', right: 'erat apud' });

const grk = tokenize('Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν, καὶ θεὸς ἦν ὁ λόγος.');
eq('greek-accents', Array.from(findOccurrences(grk, 'λογος').starts), [4, 7, 16]);
eq('greek-grave-acute', findOccurrences(grk, 'θεος').starts.length, 1);
eq('greek-wildcard', findOccurrences(grk, 'θεο*').starts.length, 2);
eq('greek-iota-subscript', findOccurrences(grk, 'αρχη').starts.length, 1);

const cop = tokenize('ϩⲛ̄ ⲧⲉϩⲟⲩⲉⲓⲧⲉ ⲛⲉϥϣⲟⲟⲡ ⲛ̄ϭⲓⲡϣⲁϫⲉ ⲁⲩⲱ ⲡϣⲁϫⲉ ⲛⲉϥϣⲟⲟⲡ ⲛ̄ⲛⲁϩⲣⲙ̄ ⲡⲛⲟⲩⲧⲉ');
eq('coptic-supralinear', Array.from(findOccurrences(cop, 'ϩⲛ').starts), [0]);
eq('coptic-word', Array.from(findOccurrences(cop, 'ⲡϣⲁϫⲉ').starts), [5]);
eq('coptic-wildcard', findOccurrences(cop, '*ϣⲁϫⲉ').starts.length, 2);

// texts without spaces are tokenised by character, and so is the query
const zh = tokenize('道可道，非常道。名可名，非常名。無名天地之始；有名萬物之母。');
eq('cjk-phrase', Array.from(findOccurrences(zh, '非常').starts), [3, 9]);
eq('cjk-punctuation-in-query', Array.from(findOccurrences(zh, '道，非').starts), [2]);
eq('cjk-kwic', kwic(zh, 3, 2, 3), { left: '道可道', keyword: '非常', right: '道名可' });
// 3.14.0: Japanese written mostly in kana is tokenised by character; no punctuation mark is a token
eq('kana-by-character', tokenize('アハブが死んだ後、モアブはイスラエルにそむいた。').map(t => t.text).join('|'), 'ア|ハ|ブ|が|死|ん|だ|後|モ|ア|ブ|は|イ|ス|ラ|エ|ル|に|そ|む|い|た');
eq('cjk-no-punctuation', tokenize('彼等問曰：「何也？」耶穌曰、《經》云！').map(t => t.text).join(''), '彼等問曰何也耶穌曰經云');
eq('latin-not-cjk', tokenize('Amen dico vobis 阿們').map(t => t.text), ['Amen', 'dico', 'vobis', '阿們']);
// paragraph marks ○ at the edges of lines are punctuation (3.14.12, the author's answer of 2027-01-01); a ○
// inside a line, or right beside a numeral at its edge (a zero), is a character
{
  const chars = (t: string) => tokenize(t).map(x => x.text).join('');
  eq('para-mark-edges', [
    chars('我洗爾以水、彼將洗爾以聖神焉、○\n自天有聲云、爾乃我之愛子○'),
    chars('○上帝子耶穌\n1:3 ○ 有呼於野者、○'),
    chars('於二○○八年立碑\n其數一九○○\n其數一九○○、○'),
    chars('上帝○子\n○八年事'),
    chars('○\n上帝子 ○ \r\n耶穌○'),
  ], ['我洗爾以水彼將洗爾以聖神焉自天有聲云爾乃我之愛子', '上帝子耶穌13有呼於野者', '於二○○八年立碑其數一九○○其數一九○○', '上帝○子○八年事', '上帝子耶穌']);
  const st = { marks: 0 };
  const kept = tokenize('上帝子耶穌、○\n於二○○八年', 'auto', null, { stats: st });
  const old = tokenize('上帝子耶穌、○\n於二○○八年', 'auto', null, { keepMarks: true });
  eq('para-mark-count', [st.marks, kept.length, old.length, kept.map(t => t.index).join(','), kept[5].start], [1, 11, 12, '0,1,2,3,4,5,6,7,8,9,10', 8]);
  eq('para-mark-mask', Array.from(paragraphMarkMask('上帝子耶穌、○\n於二○○八年', old) ?? []).join(''), '000001000000');
  // not in texts of letters (○ was never a word there) and none without marks
  eq('para-mark-latin', [tokenize('In principio ○ erat verbum ○').length, edgeParagraphMarks('上帝子耶穌'), paragraphMarkMask('In ○', tokenize('In ○'))], [4, null, null]);
}

const ar = tokenize('اعلم أن فن التاريخ فن عزيز المذهب جم الفوائد');
eq('arabic', Array.from(findOccurrences(ar, 'فن').starts), [2, 4]);
eq('rtl', [isRtl('فن'), isRtl('verbum'), isRtl('שלום')], [true, false, true]);

const many = findOccurrences(tokenize(Array.from({ length: 7000 }, () => 'et').join(' ')), 'et');
eq('cap', [many.starts.length, many.capped], [5000, true]);

// exact form: case and diacritics count; forms compared in NFC
const ex = (t: typeof lat, q: string) => Array.from(findOccurrences(t, q, 5000, true).starts);
eq('exact-case', [ex(lat, 'Verbum'), ex(lat, 'verbum'), ex(lat, 'VERBUM')], [[3], [5], []]);
eq('exact-phrase', ex(lat, 'verbum erat'), [5]);
eq('exact-wildcard', [ex(lat, 'Princip*'), ex(lat, 'princip*')], [[9], [1]]);
eq('exact-greek', [ex(grk, 'λόγος'), ex(grk, 'λογος'), ex(grk, 'θεὸς'), ex(grk, 'θεός')], [[4, 7, 16], [], [13], []]);
eq('exact-greek-nfd-query', ex(grk, 'θεο\u0300ς'), [13]);
eq('exact-coptic', [ex(cop, 'ϩⲛ̄'), ex(cop, 'ϩⲛ'), ex(cop, 'ⲡϣⲁϫⲉ')], [[0], [], [5]]);
eq('exact-cjk', ex(zh, '非常'), [3, 9]);
eq('exact-folded-unchanged', Array.from(findOccurrences(grk, 'θεός').starts), [13]);

// normalised as collated: case ignored, the collation's profiles applied to the text and the query
const co = (t: typeof lat, q: string, norm: NormalizeOptions | null) => Array.from(findOccurrences(t, q, 5000, 'collated', norm).starts);
eq('collated-none-greek', [co(grk, 'λογος', null), co(grk, 'λόγος', null), co(grk, 'ΘΕῸΣ', null), co(grk, 'θεός', null)], [[], [4, 7, 16], [13], []]);
eq('collated-none-case', [co(lat, 'VERBUM', null), co(lat, 'Princip*', null)], [[3, 5], [1, 9]]);
eq('collated-marks', [co(grk, 'λογος', { marks: true }), co(grk, 'θεος', { marks: true }), co(cop, 'ϩⲛ', { marks: true })], [[4, 7, 16], [13], [0]]);
eq('collated-none-coptic-stroke', co(cop, 'ϩⲛ', null), []);
const cop2 = tokenize('ϯⲛⲟⲩ ⲧⲓⲛⲟⲩ ⲁⲩⲱ ⲡⲉⲓⲣⲱⲙⲉ ⲡⲓⲣⲱⲙⲉ ⲑⲉ ⲧϩⲉ');
eq('collated-coptic', [co(cop2, 'ϯⲛⲟⲩ', { coptic: true }), co(cop2, 'ⲧⲓⲛⲟⲩ', { coptic: true }), co(cop2, 'ⲡⲓⲣⲱⲙⲉ', { coptic: true }), co(cop2, 'ⲑⲉ', { coptic: true })], [[0, 1], [0, 1], [3, 4], [5, 6]]);
eq('collated-coptic-wildcard', co(cop2, 'ϯ*', { coptic: true }), [0, 1]);
eq('folded-coptic-unchanged', Array.from(findOccurrences(cop2, 'ϯⲛⲟⲩ').starts), [0]);
const lat2 = tokenize('Iesus et iustus vivit; Jesus et justus uiuit');
eq('collated-latin', [co(lat2, 'iesus', { latin: true }), co(lat2, 'vivit', { latin: true }), co(lat2, 'justus vivit', { latin: true })], [[0, 4], [3, 7], [2, 6]]);
eq('collated-latin-off', co(lat2, 'iesus', null), [0]);
const heb = tokenize('שלום עולם שלומ עולמ');
eq('collated-semitic', [co(heb, 'שלום', { semitic: true }), co(heb, 'שלום', null)], [[0, 2], [0]]);
// the forms searched are the collation's own keys (tokenised with the same profiles)
const keysAgree = (text: string, norm: NormalizeOptions) => {
  const t = tokenize(text, 'auto', norm);
  const f = collatedForms(t, norm);
  return t.every((tok, i) => tok.normalized === f[i]);
};
eq('collated-equals-collation-keys', [
  keysAgree('Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν', { marks: true }),
  keysAgree('ϯⲛⲟⲩ ⲧⲓⲛⲟⲩ ⲡⲉⲓⲣⲱⲙⲉ ϩⲛ̄ ⲧⲉϩⲟⲩⲉⲓⲧⲉ', { marks: true, coptic: true }),
  keysAgree('Iesus et iustus vivit; Jesus et justus uiuit', { latin: true }),
  keysAgree('שלום עולם שלומ עולמ', { semitic: true, marks: true }),
], [true, true, true, true]);
eq('collated-signature-cache', [co(cop2, 'ϯⲛⲟⲩ', { coptic: true }), co(cop2, 'ϯⲛⲟⲩ', null), co(cop2, 'ϯⲛⲟⲩ', { coptic: true })], [[0, 1], [0], [0, 1]]);

// ── witness names: none of their own → “Witness α / β” in the language asked for ──
eq('wit-default', [witnessName('en', 'a', ''), witnessName('ja', 'b', '  '), witnessName('de', 'a', undefined), witnessName('la', 'b', null)], ['Witness α', '証拠文本 β', 'Textzeuge α', 'Testis β']);
eq('wit-own', [witnessName('ja', 'a', 'Psalms (Sahidic)'), witnessName('en', 'b', ' Mark ')], ['Psalms (Sahidic)', 'Mark']);
eq('wit-old-default', [ownName('a', 'Source Text'), ownName('b', 'Target Text'), ownName('a', 'Target Text'), ownName('b', 'Mark'), ownName('a', undefined)], ['', '', 'Target Text', 'Mark', '']);
// History labels of ICoMa ≤ 3.13.5: the old default names shown as today's (3.13.7, the author's answer of 2026-12-19)
eq('wit-old-label', [
  shownLabel('ja', 'Source Text ↔ Target Text — 2026/12/1 10:00:00'),
  shownLabel('de', 'Psalms ↔ Target Text — 1.12.2026'),
  shownLabel('en', 'Source Text ↔ Mark — 12/1/2026'),
  shownLabel('en', 'Target Text ↔ Source Text — 12/1/2026'),
  shownLabel('en', 'My reading of the Psalter'),
  shownLabel('it', 'Witness α ↔ Witness β — 1/12/2026'),
], [
  '証拠文本 α ↔ 証拠文本 β — 2026/12/1 10:00:00',
  'Psalms ↔ Textzeuge β — 1.12.2026',
  'Witness α ↔ Mark — 12/1/2026',
  'Target Text ↔ Source Text — 12/1/2026',
  'My reading of the Psalter',
  'Witness α ↔ Witness β — 1/12/2026',
]);
// a name clipped in a figure keeps its siglum
const cw = [clipWitness('Witness α', 56), clipWitness('Textzeuge β', 50), clipWitness('Witness α', 400), clipWitness('Psalms, Sahidic version', 56)];
eq('wit-clip-siglum', [cw[0].endsWith('… α') && cw[0].startsWith('Wit'), cw[1].endsWith('… β'), cw[2], cw[3].endsWith('…') && !cw[3].includes('α')], [true, true, 'Witness α', true]);

// ── references: a label repeated on another line is another place ──
const textA = '1 In principio erat verbum\n2 et verbum erat apud deum\n\n1 omnia per ipsum facta sunt\n2 et sine ipso factum est nihil';
const tokA = tokenize(textA);
const refA = buildRefIndex(textA, tokA)!;
eq('ref-kind', refA.kind, 'label');
eq('ref-of', [refA.of(1), refA.of(6), refA.of(12), refA.of(18)], ['1', '2', '1', '2']);
eq('ref-anchor', [refA.anchor(1), refA.anchor(6), refA.anchor(12), refA.anchor(18)], [0, 1, 3, 4]);
// the place of a match: a witness without references is cited by its siglum and word number (from 1)
{
  const para = 'In principio erat verbum et verbum erat apud deum et omnia per ipsum facta sunt';
  const refP = buildRefIndex(para, tokenize(para)); // one line: nothing to cite by
  const lines = 'In principio erat verbum\net verbum erat apud deum\net omnia per ipsum';
  const refL = buildRefIndex(lines, tokenize(lines))!;
  const m = { sourcePosition: 1, targetPosition: 30, length: 3, targetLength: 3 } as unknown as Match;
  const r = { sourcePosition: 30, targetPosition: 6, length: 2, targetLength: 2 } as unknown as Match;
  eq('place-of-match', [refP, placeOfMatch(m, refA, refP), placeOfMatch(m, refL, null), placeOfMatch(r, null, refA), placeOfMatch(m, null, undefined)], [
    null,
    '1 ↔ β 31',
    'l. 1 ↔ β 31',
    'α 31 ↔ 2',
    'α 2 ↔ β 31',
  ]);
}
// a label is carried forward to continuation lines, and so is its anchor
const textC = 'Ps 26.1 dominus illuminatio mea\net salus mea quem timebo\nPs 26.2 dominus protector vitae meae';
const refC = buildRefIndex(textC, tokenize(textC))!;
eq('ref-carried', [refC.kind, refC.of(8), refC.anchor(8), refC.anchor(12)], ['label', 'Ps 26.1', 0, 2]);

// ── places as the index, the Findings and the reports cite them (3.14.3) ──
{
  const lines = 'In principio erat verbum\net verbum erat apud deum\net omnia per ipsum';
  const refL = buildRefIndex(lines, tokenize(lines))!;
  eq('cite-span', [citeSpan(refA, 1, 4), citeSpan(refA, 1, 9), citeSpan(refL, 0, 4), citeSpan(refL, 2, 9), citeSpan(null, 11, 20), citeSpan(undefined, 4, 5), citeSpan(refC, 8, 9)], [
    '1',
    '1–2',
    'l. 1',
    'll. 1–2',
    '12–20',
    '5',
    'Ps 26.1',
  ]);
  // one place once; the same label at another place (verse 1 of the next chapter) kept apart; at most max, then …
  eq('cite-sites', [citeSites(refA, [1, 3, 6, 12], 4), citeSites(refA, [1, 6, 12, 18], 2), citeSites(null, [0, 9, 30], 2), citeSites(null, [4], 3), citeSites(refL, [], 3), citeSites(refL, [0, 2, 9], 3)], [
    '1, 2, 1',
    '1, 2…',
    '1, 10…',
    '5',
    '',
    'l. 1, l. 3',
  ]);
}

// ── index locorum ──
const textB = 'Dicit: in principio erat verbum.\nEt iterum: in principio erat verbum.\nOmnia per ipsum facta sunt, ait.';
const tokB = tokenize(textB);
const refB = buildRefIndex(textB, tokB)!;
const m = (sp: number, tp: number, len: number, sim: number): Match => ({ sourceIndex: 0, targetIndex: 0, sourcePhrase: '', targetPhrase: '', similarity: sim, sourcePosition: sp, targetPosition: tp, length: len });
// α verse "1" (first) ↔ β l. 1 and l. 2; α verse "1" (second) ↔ β l. 3
const passages = buildPassages([m(1, 1, 4, 100), m(1, 7, 4, 96), m(12, 11, 5, 100)]);
const idx = buildIndexLocorum(passages, tokA, tokB, refA, refB, 'alpha');
eq('index-by-alpha', idx.map(e => [e.ref, e.pos, e.parallels.map(p => p.ref), e.maxSim]), [
  ['1', 1, ['l. 1', 'l. 2'], 100],
  ['1', 12, ['l. 3'], 100],
]);
eq('index-text', idx[0].text, 'In principio erat verbum');
eq('index-parallels', parallelsText(idx[0]), 'l. 1 (100 %); l. 2 (96 %)');
eq('index-by-beta', buildIndexLocorum(passages, tokA, tokB, refA, refB, 'beta').map(e => [e.ref, e.parallels.map(p => p.ref)]), [
  ['l. 1', ['1']],
  ['l. 2', ['1']],
  ['l. 3', ['1']],
]);
eq('index-without-lines', buildIndexLocorum(passages, tokA, tokB, null, null, 'alpha').map(e => [e.ref, e.parallels.map(p => p.ref)]), [
  ['2–5', ['2–5', '8–11']],
  ['13–17', ['12–16']],
]);
eq('index-rows', indexRows(idx)[0], ['1', 'l. 1 (100 %); l. 2 (96 %)', '100.0', 'In principio erat verbum']);
eq('index-tsv', indexTSV(['a', 'b', 's', 't'], idx).split('\n').length, 3);
// two passages at one place of the other witness: one parallel, the closer kept
const twice = buildIndexLocorum(buildPassages([m(1, 0, 2, 80), m(3, 3, 2, 100)]), tokA, tokB, refA, refB, 'alpha');
eq('index-same-place-once', twice.map(e => [e.ref, e.parallels.length, e.maxSim]), [['1', 1, 100]]);

// ── a comparison in a link ──
const st = {
  a: textA,
  b: textB,
  an: 'Vulgata',
  bn: 'Commentarius "α"',
  c: { algorithm: 'levenshtein' as const, windowSize: 4, threshold: 60 },
  r: { '1+4:1+4': { v: 'yes' as const, note: 'certa — ⲡϣⲁϫⲉ', t: 5 }, 'not a key': { v: 'yes' as const, t: 1 }, '2+2:2+2': { v: 'zzz' as never, t: 1 } },
};
const enc = encodeShare(st);
eq('link-charset', /^[A-Za-z0-9_-]+$/.test(enc), true);
const dec = decodeShare(enc)!;
eq('link-roundtrip', [dec.a, dec.b, dec.an, dec.bn, dec.c], [st.a, st.b, st.an, st.bn, st.c]);
eq('link-reviews-cleaned', dec.r, { '1+4:1+4': { t: 5, v: 'yes', note: 'certa — ⲡϣⲁϫⲉ' } });
eq('link-param', readShareParam('#' + shareUrl(st, 'https://example.org/').split('#')[1]), enc);
eq('link-param-none', [readShareParam(''), readShareParam('#foo=1'), readShareParam('#x=1&c=abc')], [null, null, 'abc']);
eq('link-damaged', [decodeShare(enc.slice(0, 30)), decodeShare('!!!'), decodeShare(''), decodeShare('AAAA')], [null, null, null, null]);
eq('link-empty-texts', decodeShare(encodeShare({ a: '', b: '', an: '', bn: '' })), null);
// a witness without a name of its own travels without one; the English defaults of ≤ 3.13.5 count as none
const nm = (an: string, bn: string) => {
  const d = decodeShare(encodeShare({ a: 'x', b: 'y', an, bn }))!;
  return [d.an, d.bn];
};
eq('link-names', [nm('', ''), nm('Source Text', 'Target Text'), nm('Mark', 'Matthew'), nm('Target Text', 'Source Text')], [['', ''], ['', ''], ['Mark', 'Matthew'], ['Target Text', 'Source Text']]);
const long = { a: 'ⲡϣⲁϫⲉ ⲛⲉϥϣⲟⲟⲡ '.repeat(20000), b: '道可道非常道'.repeat(20000), an: 'A', bn: 'B' };
const back = decodeShare(encodeShare(long))!;
eq('link-large-unicode', [back.a.length, back.b.length, back.a === long.a], [long.a.length, long.b.length, true]);
// 20 MB of zeros deflate to a few kilobytes: refused, not inflated
const bomb = deflateSync(new Uint8Array(20 * 1024 * 1024));
let bin = '';
for (let i = 0; i < bomb.length; i += 0x8000) bin += String.fromCharCode(...bomb.subarray(i, i + 0x8000));
eq('link-inflate-limit', decodeShare(btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')), null);

// ── reference labels are citations, not text ──
// which tokens belong to a line-initial label
eq('labels-mask', Array.from(labelTokenMask(textA, tokenize(textA))!).join(''), '100001000001000001000000');
eq('labels-mask-none', [labelTokenMask(textB, tokB), labelTokenMask('', [])], [null, null]);
const freeA = dropLabelTokens(textA, tokenize(textA));
eq('labels-dropped', [freeA.dropped, freeA.tokens.length, freeA.tokens[0].text, freeA.tokens.map(t => t.index).join(',') === Array.from({ length: 20 }, (_, i) => i).join(',')], [4, 20, 'In', true]);
// a witness that is nothing but labels keeps them
const onlyLabels = '1\n2\n3';
eq('labels-only-kept', dropLabelTokens(onlyLabels, tokenize(onlyLabels)).dropped, 0);
// the labels open their lines in the reader, and can be looked up
const refFree = buildRefIndex(textA, freeA.tokens)!;
eq('labels-openings', [refFree.kind, [...refFree.openings.entries()]], ['label', [[0, '1'], [4, '2'], [9, '1'], [14, '2']]]);
eq('labels-of', [refFree.of(0), refFree.of(8), refFree.of(9), refFree.span(2, 4)], ['1', '2', '1', '1–2']);
eq('labels-locate', [refFree.locate('2'), refFree.locate(' 1 '), refFree.locate('7')], [[4, 14], [0, 9], []]);
// with the labels as words (results of earlier versions) nothing opens a line
eq('labels-as-tokens-no-openings', [refA.openings.size, refA.locate('1')], [0, []]);
// a label alone on its line opens the next line of text; one without any text opens nothing
const textD = '1\n2\nIn principio\n3 erat verbum\n4\napud deum';
const freeD = dropLabelTokens(textD, tokenize(textD));
const refD = buildRefIndex(textD, freeD.tokens)!;
eq('labels-alone', [freeD.dropped, [...refD.openings.entries()], refD.of(1), refD.of(5)], [4, [[0, '2'], [2, '3'], [4, '4']], '2', '4']);
// "§ 5", "[3]", "Ps 26.4" and decomposed input (offsets are those of the NFC text)
const textE = '§ 1 Evangelista de aeternitate\n§ 2 Deinde de creatione\n[3] Postea Ioha\u0301nnes';
const freeE = dropLabelTokens(textE.normalize('NFC'), tokenize(textE));
eq('labels-forms', [freeE.dropped, [...buildRefIndex(textE, freeE.tokens)!.openings.values()], dropLabelTokens(textC, tokenize(textC)).dropped], [3, ['§ 1', '§ 2', '3'], 6]);

// the engine leaves the labels out, unless they are to be collated as text
const gospel = '1:1 In principio erat Verbum et Verbum erat apud Deum\n1:2 Hoc erat in principio apud Deum\n1:3 Omnia per ipsum facta sunt et sine ipso factum est nihil';
const comm = '§ 1 Evangelista incipit In principio erat Verbum et Verbum erat apud Deum\n§ 2 Deinde subiungit Omnia per ipsum facta sunt et sine ipso factum est nihil';
const cfg: AnalysisConfig = { windowSize: 4, threshold: 80, algorithm: 'levenshtein', scriptMode: 'auto' };
const cited = collate(gospel, comm, cfg);
eq('engine-labels-out', [cited.stats.engine?.labels, cited.tokensA.length, cited.tokensB.length, cited.matches.length > 0, cited.matches.some(mt => /\d/.test(mt.sourcePhrase + mt.targetPhrase))], [{ a: 6, b: 2 }, 26, 24, true, false]);
const asText = collate(gospel, comm, { ...cfg, labelsAsText: true });
eq('engine-labels-as-text', [asText.stats.engine?.labels, asText.tokensA.length, asText.tokensB.length], [undefined, 32, 26]);
eq('engine-no-labels', collate(textB, textB, cfg).stats.engine?.labels, undefined);
for (const algorithm of ['sia', 'word-ngram', 'smith-waterman'] as const) {
  const r = collate(gospel, comm, { ...cfg, algorithm, significance: 0.01 });
  eq(`engine-labels-out-${algorithm}`, [r.stats.engine?.labels, r.tokensA.length, r.matches.some(mt => /\d/.test(mt.sourcePhrase + mt.targetPhrase))], [{ a: 6, b: 2 }, 26, false]);
}

// ── index locorum, verse by verse ──
// A passage that runs through several verses of the key witness is entered under each.
const verses = [
  '1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum',
  '1:2 hoc erat in principio apud deum',
  '1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est',
  '1:4 in ipso vita erat et vita erat lux hominum',
  '1:5 et lux in tenebris lucet et tenebrae eam non comprehenderunt',
].join('\n');
const commentary = [
  'Commentarius in Iohannem.',
  'Evangelista dicit quod in principio erat verbum et verbum erat apud deum,',
  'et addit: omnia per ipsum facta sunt et sine ipso factum est nihil.',
  'De vita: in ipso vita erat et vita erat lux hominum.',
  'Verbum igitur lux est, et lux in tenebris lucet.',
].join('\n');
const version = verses.replace(/verbum/g, 'uerbum').replace('nihil', 'nichil').replace(/vita/g, 'uita').replace('tenebrae', 'tenebre');
const indexOf = (a: string, b: string, c: AnalysisConfig, by: 'alpha' | 'beta', withMatches = true) => {
  const r = collate(a, b, c);
  const ps = buildPassages(r.matches);
  return { r, ps, idx: buildIndexLocorum(ps, r.tokensA, r.tokensB, buildRefIndex(a, r.tokensA), buildRefIndex(b, r.tokensB), by, 14, withMatches ? r.matches : undefined) };
};
const lev: AnalysisConfig = { windowSize: 4, threshold: 60, algorithm: 'levenshtein', scriptMode: 'auto' };
const gc = indexOf(verses, commentary, lev, 'alpha');
eq('index-verses-windows', [gc.ps.length, gc.idx.map(e => [e.ref, e.parallels.map(x => x.ref).join('; '), Math.round(e.maxSim)])], [
  2,
  [
    ['1:1', 'l. 2', 100],
    ['1:2', 'l. 2', 67],
    ['1:3', 'l. 3', 100],
    ['1:4', 'l. 4', 100],
    ['1:5', 'l. 5', 100],
  ],
]);
// each entry selects a match of its own verse
const third = gc.idx[2].parallels[0];
eq('index-verses-own-match', [third.part, /omnia|ipsum|facta|sine|nihil/.test(third.match.sourcePhrase), gc.idx[2].text.startsWith('omnia per ipsum')], [true, true, true]);
// without the matches (or by a witness that has plain lines) the passage stays whole
eq('index-verses-whole', indexOf(verses, commentary, lev, 'alpha', false).idx.map(e => [e.ref, e.parallels.map(x => x.ref).join('; ')]), [
  ['1:1–5', 'll. 2–5'],
  ['1:5', 'l. 5'],
]);
eq('index-lines-whole', indexOf(verses, commentary, lev, 'beta').idx.map(e => [e.ref, e.parallels.map(x => x.ref).join('; ')]), [
  ['ll. 2–5', '1:1–5'],
  ['l. 5', '1:5'],
]);
// two versions of one text: every verse against its own, also where a phrase recurs in the next
// verse ("in principio", "apud deum") and where one alignment covers the whole text
for (const algorithm of ['levenshtein', 'smith-waterman', 'sia'] as const) {
  for (const by of ['alpha', 'beta'] as const) {
    const vv = indexOf(verses, version, { ...lev, algorithm, significance: 0.01 }, by);
    // (the closest parallel of each entry: a looser one elsewhere may stand beside it)
    const closest = vv.idx.map(e => `${e.ref}→${[...e.parallels].sort((x, y) => y.sim - x.sim)[0].ref}`);
    eq(`index-verses-versions-${algorithm}-${by}`, closest, ['1:1→1:1', '1:2→1:2', '1:3→1:3', '1:4→1:4', '1:5→1:5']);
  }
}

// reviews: positions that count the labels ↔ positions without them
const maskG = labelTokenMask(gospel, tokenize(gospel))!; // labels at 0,1 · 11,12 · 19,20
const maskK = labelTokenMask(comm, tokenize(comm))!; // labels at 0 · 13
const rv: Reviews = {
  '2+4:3+4': { v: 'yes', t: 1 }, // In principio erat Verbum
  '9+6:10+2': { v: 'maybe', note: 'crosses a label', t: 2 }, // apud Deum [1 2] Hoc erat
  '11+2:13+1': { v: 'no', t: 3 }, // labels only: nowhere to go
  '99+2:1+1': { v: 'no', t: 4 }, // outside the text
  'x': { v: 'no', t: 5 },
};
const moved = remapReviews(rv, maskG, maskK, 'drop');
eq('reviews-drop', moved, { '0+4:2+4': { v: 'yes', t: 1 }, '7+4:9+2': { v: 'maybe', note: 'crosses a label', t: 2 } });
eq('reviews-restore', remapReviews(moved, maskG, maskK, 'restore'), { '2+4:3+4': { v: 'yes', t: 1 }, '9+6:10+2': { v: 'maybe', note: 'crosses a label', t: 2 } });
eq('reviews-no-labels', remapReviews({ '1+2:3+4': { v: 'yes', t: 1 } }, null, null, 'drop'), { '1+2:3+4': { v: 'yes', t: 1 } });
// two spans that become one: the later verdict stays
eq('reviews-collision', remapReviews({ '0+6:3+4': { v: 'no', t: 1 }, '2+4:3+4': { v: 'yes', t: 9 } }, maskG, maskK, 'drop'), { '0+4:2+4': { v: 'yes', t: 9 } });
eq('reviews-store-key', [reviewStoreKey('a', 'b', true) === reviewStoreKey('a', 'b', false) + '~L', reviewStoreKey('a', 'b', false) === reviewStoreKey('a', 'c', false)], [true, false]);
// 3.14.12: results without the paragraph marks ○ at line edges keep their reviews under their own key; reviews
// made while the marks were words are carried over (restore the way they counted, drop the present one's)
eq('reviews-store-key-marks', [reviewStoreKey('a', 'b', true, true) === reviewStoreKey('a', 'b', true) + '~O', reviewStoreKey('a', 'b', false, false) === reviewStoreKey('a', 'b', false)], [true, true]);
{
  // α "1:1 上帝、○\n1:2 耶穌、○\n1:3 ○ 施洗" counted in full: 1 1 上 帝 ○ 1 2 耶 穌 ○ 1 3 ○ 施 洗
  const lab = Uint8Array.from([1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0]);
  const mk = Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0]);
  // a review made without labels, with marks (≤ 3.14.11): 耶穌○○施洗 = positions 3..8 of 上帝○耶穌○○施洗; a review
  // of a mark alone (○ = position 2) is left behind
  const old: Reviews = { '3+6:0+2': { v: 'yes', t: 1 }, '2+1:0+1': { v: 'no', t: 2 } };
  eq('reviews-carry-marks', carryReviews(old, lab, null, unionMask(lab, mk), null), { '2+4:0+2': { v: 'yes', t: 1 } });
  // a review that counted labels and marks alike (collate labels as text, ≤ 3.14.11)
  eq('reviews-carry-both', carryReviews({ '5+4:0+2': { v: 'maybe', t: 3 } }, null, null, unionMask(lab, mk), null), { '2+2:0+2': { v: 'maybe', t: 3 } });
  eq('reviews-union-mask', [Array.from(unionMask(lab, mk)!).join(''), unionMask(null, mk) === mk, unionMask(null, null)], ['110011100111100', true, null]);
}
// the link says which way its review counts
eq('link-label-free', [decodeShare(encodeShare({ ...st, x: 1 }))!.x, decodeShare(enc)!.x, decodeShare(encodeShare({ ...st, x: 2 as never }))!.x], [1, undefined, undefined]);

// ── the aligned path of a match (SIA) ──
// one character per step: = same, ~ similar, x different, a/b a word one witness has alone,
// 2 two words of α against one of β, B one word of α against two of β
const pm = { ops: '=~xab2B', sourcePosition: 10, targetPosition: 20, length: 7, targetLength: 7 };
const pathSteps = matchPath(pm)!;
eq('path-steps', pathSteps.map(st => `${st.kind}:${st.a0}-${st.a1}/${st.b0}-${st.b1}`), [
  'same:10-10/20-20',
  'similar:11-11/21-21',
  'different:12-12/22-22',
  'alphaOnly:13-13/23-22',
  'betaOnly:14-13/23-23',
  'division:14-15/24-24',
  'division:16-16/25-26',
]);
eq('path-kinds', countKinds(pathSteps), { same: 1, similar: 1, different: 1, alphaOnly: 1, betaOnly: 1, division: 2 });
// words that merely stand opposite each other are not linked unless asked for
eq('path-links', pathLinks(pathSteps).map(l => `${l.a}-${l.b}`), ['10-20', '11-21', '14-24', '15-24', '16-25', '16-26']);
eq('path-links-with-different', pathLinks(pathSteps, true).map(l => `${l.a}-${l.b}`).includes('12-22'), true);
// every word has a place in the other witness; a word alone takes the place of its neighbour
eq('path-maps', [Array.from(pathMaps(pm, pathSteps).aToB), Array.from(pathMaps(pm, pathSteps).bToA)], [
  [20, 21, 22, 22, 24, 24, 25],
  [10, 11, 12, 12, 14, 16, 16],
]);
const lead = { ops: 'a=', sourcePosition: 0, targetPosition: 5, length: 2, targetLength: 1 };
eq('path-maps-leading-word', Array.from(pathMaps(lead, matchPath(lead)!).aToB), [5, 5]);
// a path that does not end where the match ends, or that cannot be read, is no path
eq('path-misfit', [matchPath({ ...pm, length: 8 }), matchPath({ ...pm, targetLength: 6 }), matchPath({ ...pm, ops: '=?=' }), matchPath({ ...pm, ops: undefined })], [null, null, null, null]);

// what every SIA result must satisfy
const overlapping = (ms: Match[]) => {
  let n = 0;
  for (let i = 0; i < ms.length; i++)
    for (let j = i + 1; j < ms.length; j++) {
      const x = ms[i];
      const y = ms[j];
      const a = x.sourcePosition < y.sourcePosition + y.length && y.sourcePosition < x.sourcePosition + x.length;
      const b = x.targetPosition < y.targetPosition + (y.targetLength ?? y.length) && y.targetPosition < x.targetPosition + (x.targetLength ?? x.length);
      if (a && b) n++;
    }
  return n;
};
const sound = (ms: Match[]) => ({
  matches: ms.length > 0,
  // the path of every match fits its spans
  paths: ms.every(mt => matchPath(mt) !== null),
  // a match begins and ends with words that correspond
  ends: ms.every(mt => !/^[ab]|[ab]$/.test(mt.ops ?? '')),
  // no two matches share words on both sides
  overlapping: overlapping(ms),
  // no stretch of ten or more steps without a correspondence inside a match
  bridges: ms.filter(mt => /[xab]{10,}/.test(mt.ops ?? '')).length,
});
const SOUND = { matches: true, paths: true, ends: true, overlapping: 0, bridges: 0 };
const sia: AnalysisConfig = { windowSize: 4, threshold: 60, algorithm: 'sia', scriptMode: 'auto', significance: 0.01 };
const quoted = collate(verses, commentary, sia);
eq('sia-sound-quotations', sound(quoted.matches), SOUND);
eq('sia-sound-versions', sound(collate(verses, version, sia).matches), SOUND);
// a quotation ends where the quotation ends: the commentator's own words around it are not in the match
// ("et" after "deum" stands in both; "quod factum est" against "De vita" is a variant inside one parallel)
eq(
  'sia-quotations-clean',
  quoted.matches.map(mt => `${mt.sourcePhrase} | ${mt.targetPhrase}`.toLowerCase()).sort(),
  [
    'et lux in tenebris lucet | et lux in tenebris lucet',
    'in principio erat verbum et verbum erat apud deum et | in principio erat verbum et verbum erat apud deum et',
    'omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est in ipso vita erat et vita erat lux hominum | omnia per ipsum facta sunt et sine ipso factum est nihil de vita in ipso vita erat et vita erat lux hominum',
  ]
);
// the other algorithms record no path
eq('path-only-sia', collate(verses, commentary, lev).matches.some(mt => mt.ops !== undefined), false);

// pseudo-text for the engine: verses of twelve words, repeatable
const pseudo = (seed: number) => {
  let st = seed >>> 0;
  const rnd = () => (st = (Math.imul(st, 1664525) + 1013904223) >>> 0) / 4294967296;
  const syl = ['ka', 'to', 'mi', 'ne', 'su', 'ra', 'po', 'li', 've', 'du', 'gho', 'shi', 'ban', 'tor', 'mel', 'quin', 'zar', 'ost', 'ith', 'ump'];
  const word = () => syl[Math.floor(rnd() * 20)] + syl[Math.floor(rnd() * 20)] + (rnd() < 0.5 ? syl[Math.floor(rnd() * 20)] : '');
  const vocab = Array.from({ length: 300 }, word);
  const pick = () => vocab[Math.min(299, Math.floor(Math.pow(rnd(), 2.2) * 300))];
  return { rnd, word, pick };
};
// (1) unrelated text between two parallels belongs to neither: six sentences, fourteen other words between them
{
  const g = pseudo(5);
  const sentences = Array.from({ length: 6 }, () => Array.from({ length: 12 }, g.pick));
  const side = () => sentences.map(snt => [...snt, ...Array.from({ length: 14 }, g.word)].join(' ')).join('\n');
  const a = side();
  const b = side();
  const r = collate(a, b, sia);
  const lineA = buildRefIndex(a, r.tokensA)!;
  const lineB = buildRefIndex(b, r.tokensB)!;
  eq('sia-bridge-sound', sound(r.matches), SOUND);
  eq(
    'sia-bridge-cut',
    r.matches.map(mt => [lineA.span(mt.sourcePosition, mt.length), lineB.span(mt.targetPosition, mt.targetLength ?? mt.length), mt.length, mt.similarity]).sort(),
    Array.from({ length: 6 }, (_, k) => [`l. ${k + 1}`, `l. ${k + 1}`, 12, 100]).sort()
  );
}
// (2) the second pass: verses of which every third is heavily reworded in β
{
  const g = pseudo(7);
  const A: string[] = [];
  const B: string[] = [];
  for (let v = 0; v < 60; v++) {
    const verse = Array.from({ length: 12 }, g.pick);
    const share = v % 3 === 2 ? 0.55 : 0.06;
    A.push(verse.join(' '));
    B.push(verse.map(w => (g.rnd() < share ? g.pick() : w)).join(' '));
  }
  const a = A.join('\n');
  const b = B.join('\n');
  const both = collate(a, b, sia);
  const first = collate(a, b, { ...sia, anchored: false });
  const second = both.matches.filter(mt => mt.anchored);
  const stats = both.stats.engine!.sia!.anchored!;
  const verseOf = (pos: number) => Math.floor(pos / 12);
  eq('sia-second-pass-sound', sound(both.matches), SOUND);
  eq(
    'sia-second-pass',
    [second.length > 0, second.length === stats.reported, stats.regions > 0, second.every(mt => verseOf(mt.sourcePosition) === verseOf(mt.targetPosition))],
    [true, true, true, true]
  );
  // switched off: nothing is marked, nothing is counted, and the first pass is what it was
  const key = (mt: Match) => `${mt.sourcePosition}+${mt.length}:${mt.targetPosition}+${mt.targetLength ?? mt.length}`;
  eq(
    'sia-second-pass-off',
    [first.matches.some(mt => mt.anchored), first.stats.engine!.sia!.anchored, first.matches.map(key).sort().join(' ') === both.matches.filter(mt => !mt.anchored).map(key).sort().join(' ')],
    [false, undefined, true]
  );
}

// the index reads the places from the path: words that β has alone are not counted to a verse of α
{
  const a = '1:1 alpha beta gamma delta\n1:2 epsilon zeta eta theta';
  const b = 'alpha beta gamma delta\nunus duo tres quattuor\nepsilon zeta eta theta';
  const ta = dropLabelTokens(a, tokenize(a)).tokens;
  const tb = tokenize(b);
  const mk = (ops?: string): Match => ({
    sourceIndex: 0,
    targetIndex: 0,
    sourcePhrase: ta.map(t => t.text).join(' '),
    targetPhrase: tb.map(t => t.text).join(' '),
    sourcePosition: 0,
    targetPosition: 0,
    similarity: 80,
    length: 8,
    targetLength: 12,
    ...(ops ? { ops } : {}),
  });
  const entries = (mt: Match) =>
    buildIndexLocorum(buildPassages([mt]), ta, tb, buildRefIndex(a, ta), buildRefIndex(b, tb), 'alpha', 14, [mt]).map(e => [e.ref, e.parallels.map(x => x.ref).join('; ')]);
  eq('index-places-from-path', entries(mk('====bbbb====')), [
    ['1:1', 'l. 1'],
    ['1:2', 'l. 3'],
  ]);
  // without a path the places are estimated along the diagonal, and take in the lines between
  eq('index-places-estimated', entries(mk()).map(e => e[1] !== 'l. 1' && e[1] !== 'l. 3'), [true, true]);
}

// ── SIA: the order of the ungapped pieces for chaining (typed-array sort, 3.11.1) ──
{
  // the stable comparator sort it replaces: by α start, then diagonal, ties in index order
  const byComparator = (i0: number[], d: number[]) => Array.from({ length: i0.length }, (_, g) => g).sort((a, b) => i0[a] - i0[b] || d[a] - d[b]);
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const same: boolean[] = [];
  for (const [G, spanI, spanD, offD] of [[0, 1, 1, 0], [1, 5, 5, 0], [500, 40, 9, -4], [5000, 3000, 600, -300], [2000, 7, 3, 0]] as const) {
    const i0 = Array.from({ length: G }, () => Math.floor(rnd() * spanI));
    const d = Array.from({ length: G }, () => Math.floor(rnd() * spanD) + offD);
    same.push(JSON.stringify(Array.from(orderByStartDiagonal(i0, d))) === JSON.stringify(byComparator(i0, d)));
  }
  eq('sia-chain-order-packed', same, [true, true, true, true, true]);
  // keys too large to pack below 2^53: the comparator is used, with the same result
  const big0 = Array.from({ length: 300 }, () => Math.floor(rnd() * 1e9));
  const bigD = Array.from({ length: 300 }, () => Math.floor(rnd() * 2e9) - 1e9);
  big0[5] = big0[9];
  bigD[5] = bigD[9];
  eq('sia-chain-order-fallback', Array.from(orderByStartDiagonal(big0, bigD)), byComparator(big0, bigD));
}

// ── long examples (complete texts in public/examples) ──
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const LINE = /^\d+:\d+ \S/;
  const words = (text: string) => text.split('\n').reduce((n, l) => n + l.split(/\s+/).filter(Boolean).length - 1, 0);
  // texts in Chinese characters and kana: characters after the reference, without spaces and punctuation
  // (ICoMa's own tokens, so that the menu's figures are what a collation counts: since 3.14.12 the paragraph
  // marks ○ at the edges of verses are not among them)
  const chars = (text: string) => dropLabelTokens(text.normalize('NFC'), tokenize(text)).tokens.length;
  const report: Record<string, unknown> = {};
  for (const ex of LONG_EXAMPLES) {
    const file = path.join(process.cwd(), 'public', 'examples', `${ex.id}.json`);
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const la = d.a.split('\n');
    const lb = d.b.split('\n');
    report[ex.id] = {
      file: d.v === 1 && d.id === ex.id,
      names: d.alphaName === ex.alphaName && d.betaName === ex.betaName,
      words: (ex.unit === 'chars' ? chars(d.a) === ex.words[0] && chars(d.b) === ex.words[1] && d.unit === 'chars' : words(d.a) === ex.words[0] && words(d.b) === ex.words[1])
        && d.words[0] === ex.words[0] && d.words[1] === ex.words[1],
      verses: la.length === ex.verses[0] && lb.length === ex.verses[1],
      // every line opens with its reference, so the witnesses cite by verse and the references are not collated
      labelled: la.every((l: string) => LINE.test(l)) && lb.every((l: string) => LINE.test(l)) && scanLines(d.a).useLabels && scanLines(d.b).useLabels,
      licence: d.license === ex.license && !!d.source?.alpha && !!d.source?.beta,
    };
  }
  const all = { file: true, names: true, words: true, verses: true, labelled: true, licence: true };
  eq('long-examples', report, Object.fromEntries(LONG_EXAMPLES.map(ex => [ex.id, all])));
  eq('long-example-ids', [isLongExampleId('coptic_psalter'), isLongExampleId('nope'), isLongExampleId(undefined)], [true, false, false]);
  // a link to a long example names it and carries no text
  const link = decodeShare(encodeShare({ e: 'greek_gospels', a: '', b: '', an: 'Mark (Nestle 1904)', bn: 'Matthew (Nestle 1904)' }));
  eq('share-example', link && [link.e, link.a, link.b, link.an], ['greek_gospels', '', '', 'Mark (Nestle 1904)']);
  // 3.14.12: a link says whether its review counts the paragraph marks ○ at line edges (o: 1) — as a package's
  // review.json (marks: excluded) and a History session (reviewsMarkFree) do
  const withMarks = decodeShare(encodeShare({ a: '上帝、○', b: '神的', an: '', bn: '', r: { '0+2:0+2': { v: 'yes', t: 1 } }, x: 1, o: 1 }));
  const without = decodeShare(encodeShare({ a: '上帝、○', b: '神的', an: '', bn: '', r: { '0+2:0+2': { v: 'yes', t: 1 } }, x: 1 }));
  const engineOf = (marks?: { a: number; b: number }) => ({ mode: 'exhaustive' as const, totalFound: 1, kept: 1, truncated: false, maxMatches: 1, elapsedMs: 1, tokensA: 2, tokensB: 2, ...(marks ? { marks } : {}) });
  const sessionOf = (marks?: { a: number; b: number }) =>
    withoutResult({
      timestamp: 1, label: '', witnessAlphaName: '', witnessBetaName: '', sourceText: '上帝、○', targetText: '神的',
      config: { windowSize: 4, threshold: 60, algorithm: 'sia', scriptMode: 'auto' } as AnalysisConfig,
      result: { tokensA: [], tokensB: [], matches: [], alignments: [], stats: { meanSimilarity: 0, engine: engineOf(marks) } } as unknown as NonNullable<HistorySession['result']>,
      reviews: { '0+2:0+2': { v: 'yes', t: 1 } },
    });
  eq('marks-flag-link-history', [withMarks?.o, withMarks?.x, without?.o, sessionOf({ a: 1, b: 0 }).reviewsMarkFree, sessionOf().reviewsMarkFree], [1, 1, undefined, true, undefined]);
  // texts sent along with an example name are ignored; an example this version does not know spoils the link
  eq('share-example-texts-ignored', decodeShare(encodeShare({ e: 'coptic_gospels', a: 'x', b: 'y', an: 'a', bn: 'b' }))?.a, '');
  eq('share-example-unknown', decodeShare(encodeShare({ e: 'no_such_example', a: '', b: '', an: 'a', bn: 'b' })), null);
}

// ── SIA shared among helper workers (simulated): the same result as in one worker ──
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const d = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'examples', 'greek_gospels.json'), 'utf8'));
  const a = d.a.split('\n').slice(0, 260).join('\n');
  const b = d.b.split('\n').slice(0, 420).join('\n');
  const cfg = { windowSize: 4, threshold: 0, algorithm: 'sia', scriptMode: 'auto' } as const;
  const key = (r: { matches: unknown; alignments: unknown; stats: { engine?: { sia?: unknown } } }) => JSON.stringify([r.matches, r.alignments, r.stats.engine?.sia]);
  /** Helpers that get the context and every job as clones; with `refuse`, they refuse every job. */
  const pool = (helpers: number, refuse: boolean): SiaPool => {
    let ctxs: SiaContext[] = [];
    let n = 0;
    return {
      size: helpers,
      init: data => {
        ctxs = Array.from({ length: helpers }, () => siaContextFrom(structuredClone(data)));
      },
      run: (job: SiaJob) =>
        new Promise<SiaJobResult>((resolve, reject) => {
          const k = n++;
          setTimeout(() => (refuse ? reject(new Error('lost')) : resolve(structuredClone(execSiaJob(ctxs[k % helpers], structuredClone(job))))), (k * 7) % 3);
        }),
    };
  };
  const want = collate(a, b, cfg);
  eq('sia-parallel-same', key(await collateParallel(a, b, cfg, {}, pool(3, false))) === key(want) && want.matches.length > 20, true);
  eq('sia-parallel-refused', key(await collateParallel(a, b, cfg, {}, pool(2, true))) === key(want), true);
  // the context sent to a helper as data is the same context
  const ctx = siaContext(tokenize(a, 'auto'), tokenize(b, 'auto'));
  const back = siaContextFrom(structuredClone(siaContextData(ctx)));
  eq('sia-context-data', [back.cls.lex.str.length === ctx.cls.lex.str.length && back.cls.lex.str.every((x, k) => x === ctx.cls.lex.str[k]), Array.from(back.A.mm).join() === Array.from(ctx.A.mm).join(), Array.from(back.B.catF).join() === Array.from(ctx.B.catF).join()], [true, true, true]);
  // the neighbour lookup (hash table behind a filter) gives what reading each class's list gives
  const { start, ys, ss } = ctx.nb.toArrays();
  const scan = (x: number, y: number) => {
    if (x === y) return 1;
    for (let k = start[x]; k < start[x + 1]; k++) if (ys[k] === y) return ss[k];
    return 0;
  };
  let same = 0, total = 0;
  const C = ctx.cls.C;
  for (let x = 0; x < C; x++) {
    for (let k = start[x]; k < start[x + 1]; k++, total++) if (ctx.nb.sim(x, ys[k]) === scan(x, ys[k]) && back.nb.sim(x, ys[k]) === scan(x, ys[k])) same++;
    for (let t = 0; t < 5; t++, total++) {
      const y = (x * 7919 + t * 104729) % C;
      if (ctx.nb.sim(x, y) === scan(x, y)) same++;
    }
  }
  eq('sia-neighbour-lookup', [same, total > 1000], [total, true]);
}

// ── the filter of the matches: places and wording (3.14.2) ──
{
  const psA = '1:1 beatus vir qui non abiit\n1:2 sed in lege domini voluntas eius\n1:3 et erit tamquam lignum\n2:1 quare fremuerunt gentes\n2:2 astiterunt reges terrae\n2:3 dirumpamus vincula eorum\n12 verbum\n12a et alterum\n12b et tertium';
  const { tokens: tA } = dropLabelTokens(psA.normalize('NFC'), tokenize(psA));
  const rA = buildRefIndex(psA, tA)!;
  const words = (rs: [number, number][]) => rs.map(([a, b]) => tA.slice(a, b).map(t => t.text).join(' '));
  eq('place-label', words(rA.ranges('1:2')), ['sed in lege domini voluntas eius']);
  eq('place-chapter', [rA.ranges('2'), rA.span(rA.ranges('2')[0][0], rA.ranges('2')[0][1] - rA.ranges('2')[0][0])], [[[15, 24]], '2:1–3']);
  eq('place-span', [words(rA.ranges('1:2–3')), words(rA.ranges('1:3-2:1')), words(rA.ranges('1–2')).length], [['sed in lege domini voluntas eius et erit tamquam lignum'], ['et erit tamquam lignum quare fremuerunt gentes'], 1]);
  eq('place-verse-parts', words(rA.ranges('12')), ['verbum et alterum et tertium']);
  eq('place-none', [rA.ranges('3'), rA.ranges('ⲛⲟⲩⲧⲉ'), rA.ranges(''), rA.ranges('1:2–1:1')], [[], [], [], []]);
  const lines = 'In principio erat verbum\net verbum erat apud deum\n\net omnia per ipsum facta sunt';
  const tL = tokenize(lines);
  const rL = buildRefIndex(lines, tL)!;
  eq('place-lines', [rL.kind, rL.ranges('l. 2'), rL.ranges('2'), rL.ranges('ll. 1–2'), rL.ranges('l. 3'), rL.ranges('l. 4'), rL.ranges('9')], ['line', [[4, 9]], [[4, 9]], [[0, 9]], [], [[9, 15]], []]);
  const mm = (sp: number, len: number, tp: number, tl: number, a: string, b: string) => ({ sourceIndex: 0, targetIndex: 0, sourcePhrase: a, targetPhrase: b, similarity: 90, sourcePosition: sp, targetPosition: tp, length: len, targetLength: tl }) as Match;
  const ms = [mm(6, 3, 0, 3, 'sed in lege', 'In principio erat'), mm(15, 3, 9, 3, 'quare fremuerunt gentes', 'et omnia per'), mm(26, 1, 30, 2, 'Θεὸς', 'ϩⲛ̄ ⲧⲉϩⲟⲩⲉⲓⲧⲉ')];
  const pass = (q: string) => {
    const f = buildMatchFilter(q, rA, rL, tA.length, tL.length);
    return f ? ms.map((m, i) => (f.test(m) ? i : -1)).filter(i => i >= 0) : null;
  };
  eq('filter-words-folded', [pass('LEGE'), pass('θεος'), pass('ϩⲛ ⲧⲉϩ'), pass('  in   lege '), pass('nothing')], [[0], [2], [2], [0], []]);
  eq('filter-place', [pass('1:2'), pass('2'), pass('α 2'), pass('β 2'), pass('β l. 3'), pass('β l. 4'), pass('12'), pass('1:1–1:2')], [[0], [1], [1], [], [], [1], [2], [0]]);
  eq('filter-empty', pass('   '), null);
  {
    const zh = [mm(0, 4, 0, 4, '基 督 福 音', '基督福音的'), mm(4, 2, 4, 2, 'in principio', 'in  principio')];
    const f = buildMatchFilter('督福', null, null, 9, 9)!;
    const g = buildMatchFilter('督 福', null, null, 9, 9)!;
    const h = buildMatchFilter('inprincipio', null, null, 9, 9)!;
    eq('filter-cjk-spaces', [zh.map(m => f.test(m)), zh.map(m => g.test(m)), zh.map(m => h.test(m))], [[true, false], [true, false], [false, false]]);
  }
  {
    const f = buildMatchFilter('2', rA, rL, tA.length, tL.length)!;
    eq('filter-places-shown', [f.words, f.places.map(p => [p.side, p.label])], ['2', [['A', '2:1–3'], ['B', 'l. 2']]]);
    const g = buildMatchFilter('α 1:2', rA, rL, tA.length, tL.length)!;
    eq('filter-siglum-place-only', [g.words, g.places.map(p => [p.side, p.label])], ['', [['A', '1:2']]]);
  }
  // a witness without lines is cited by word numbers with its siglum, as on the cards
  const para = 'in principio erat verbum et verbum erat apud deum';
  const tP = tokenize(para);
  const wp = (q: string) => {
    const f = buildMatchFilter(q, null, buildRefIndex(para, tP), 3, tP.length)!;
    return [f.places.map(p => [p.side, p.label, p.ranges]), f.test(mm(0, 1, 2, 2, 'x', 'y'))];
  };
  eq('filter-word-numbers', [wp('β 3'), wp('β 4–5'), wp('β 40'), wp('3')], [[[['B', '3', [[2, 3]]]], true], [[['B', '4–5', [[3, 5]]]], true], [[], false], [[], false]]);
  // a Greek word that begins with α or β is a word, not a siglum
  eq('filter-greek-not-siglum', buildMatchFilter('αρχη', rA, rL, 9, 9)!.places.length + (buildMatchFilter('αρχη', rA, rL, 9, 9)!.words === 'αρχη' ? 0 : 1), 0);
  eq('looks-like-place', ['1:3', '3', '1:3–5', 'l. 12', 'β 31', 'Ps 26.4', '§ 5', 'verbum', 'αρχη', 'in principio'].map(looksLikePlace), [true, true, true, true, true, true, true, false, false, false]);
}

// ── the apparatus cited by α's places, with the occurrence of a repeated lemma raised (3.14.9) ──
{
  const textA =
    '1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum\n1:2 hoc erat in principio apud deum\n1:3 Et omnia per ipsum facta sunt et sine ipso factum est nihil';
  const tokA = dropLabelTokens(textA.normalize('NFC'), tokenize(textA)).tokens;
  const refA = buildRefIndex(textA, tokA)!;
  const e = (kind: AppEntry['kind'], pos: number, len: number, lemma: string, reading = '', anchor?: 'post' | 'ante'): AppEntry => ({ kind, pos, len, lemma, reading, anchor });
  const cite = entryCiter(tokA, refA);
  const entries = [
    e('variant', 5, 1, 'verbum', 'sermo'), // the second verbum of 1:1
    e('omission', 9, 2, 'et deus'), // once in 1:1
    e('variant', 14, 1, 'erat', 'est'), // erat once in 1:2 (three times in 1:1)
    e('addition', 12, 1, 'verbum', 'dei', 'post'), // the third verbum of 1:1
    e('omission', 12, 2, 'verbum hoc'), // runs on into 1:2: no occurrence
    e('variant', 25, 1, 'et', 'ac'), // 1:3 “Et … et”: case does not make another word
    e('variant', 3, 1, 'verbum', 'sermo'), // the first
  ];
  eq('app-cite-places', entries.map(x => cite(x)), [
    { ref: '1:1', occ: 2 },
    { ref: '1:1', occ: 0 },
    { ref: '1:2', occ: 0 },
    { ref: '1:1', occ: 3 },
    { ref: '1:1–2', occ: 0 },
    { ref: '1:3', occ: 2 },
    { ref: '1:1', occ: 1 },
  ]);
  eq('app-format-places', entries.slice(0, 4).map(x => formatEntry(x, 'β', cite(x))), [
    '1:1 verbum² ] sermo β',
    '1:1 et deus ] om. β',
    '1:2 erat ] est β',
    '1:1 post verbum³ add. dei β',
  ]);
  // without references: word numbers, as before (and formatEntry without a place, for the AI's evidence)
  const byNumber = entryCiter(tokA, null);
  eq('app-format-numbers', [formatEntry(entries[0], 'β', byNumber(entries[0])), formatEntry(entries[1]), formatEntry(entries[3], 'β', byNumber(entries[3]))], [
    '6 verbum ] sermo β',
    '10–11 et deus ] om. β',
    '13 post verbum add. dei β',
  ]);
  // a witness cited by lines
  const textL = 'In principio erat verbum et verbum\nerat apud deum';
  const tokL = tokenize(textL);
  const citeL = entryCiter(tokL, buildRefIndex(textL, tokL));
  eq('app-cite-lines', [citeL(e('variant', 5, 1, 'verbum', 'sermo')), citeL(e('variant', 6, 1, 'erat', 'est'))], [{ ref: 'l. 1', occ: 2 }, { ref: 'l. 2', occ: 0 }]);
  eq('app-superscript', [superscript(1), superscript(2), superscript(12), superscript(30)], ['¹', '²', '¹²', '³⁰']);
  // the plain text: passages headed by their places, entries by α's place
  const textB = 'In principio erat sermo et sermo erat apud deum et deus erat verbum\nhoc erat in principio apud deum';
  const tokB = tokenize(textB);
  const refB = buildRefIndex(textB, tokB);
  const p = { id: 0, sStart: 0, sEnd: 19, tStart: 0, tEnd: tokB.length } as unknown as Passage;
  eq('app-heading', [passageHeading(1, p, refA, refB), passageHeading(2, p, refA, null), passageHeading(3, p)], [
    '§1  α 1:1–2 | β ll. 1–2',
    `§2  α 1:1–2 | β 1–${tokB.length}`,
    `§3  α 1–19 | β 1–${tokB.length}`,
  ]);
  const diffs = new Map<number, DiffUnit[]>([[0, diffTokenRanges(tokA, 0, 19, tokB, 0, tokB.length)]]);
  const byPlace = apparatusText({ passages: [p], diffs, header: ['H'], tokensA: tokA, refA, refB }).split('\n');
  const byWord = apparatusText({ passages: [p], diffs, header: ['H'] }).split('\n');
  eq('app-text-places', [byPlace.includes('§1  α 1:1–2 | β ll. 1–2'), byPlace.includes('  1:1 verbum¹ ] sermo β'), byPlace.includes('  1:1 verbum² ] sermo β')], [true, true, true]);
  eq('app-text-numbers', [byWord.includes(`§1  α 1–19 | β 1–${tokB.length}`), byWord.includes('  4 verbum ] sermo β'), byWord.includes('  6 verbum ] sermo β')], [true, true, true]);
}

// ── the figures' axes in the witnesses' places (3.14.10) ──
{
  const refOf = (text: string) => {
    const toks = dropLabelTokens(text.normalize('NFC'), tokenize(text)).tokens;
    return { ref: buildRefIndex(text, toks), n: toks.length };
  };
  const ticks = (t: { ticks: { pos: number; text: string }[]; level: string }) => [t.level, t.ticks.map(k => `${k.text}@${k.pos}`).join(' ')];
  const wide = () => 40; // every pair of marks needs 40 px
  // three chapters: chapter level over the whole; zoomed into two chapters, the verses
  const v = refOf('1:1 a b\n1:2 c\n2:1 d e\n2:2 f\n3:1 g h\n3:2 i');
  const sv = placeScale(v.ref, v.n)!;
  eq('ticks-scale', [sv.kind, sv.chapters!.map(c => `${c.text}@${c.pos}`), sv.places.length], ['label', ['1@0', '2@3', '3@6'], 6]);
  eq('ticks-chapters', ticks(placeTicks(sv, 0, v.n, 1000, wide)), ['chapter', '1@0 2@3 3@6']);
  eq('ticks-zoomed-verses', ticks(placeTicks(sv, 0, 5, 1000, wide)), ['label', '1:1@0 1:2@2 2:1@3 2:2@5']);
  // thirty chapters of ten words in 600 px: every fifth (and chapter 1) where every second collides
  const many = Array.from({ length: 30 }, (_, c) => `${c + 1}:1 ${'w '.repeat(10).trim()}`).join('\n');
  const m = refOf(many);
  const sm = placeScale(m.ref, m.n)!;
  eq('ticks-round-step', ticks(placeTicks(sm, 0, m.n, 600, () => 50)), ['chapter', '1@0 5@40 10@90 15@140 20@190 25@240 30@290']);
  // every second chapter fits; chapter 1 would collide with chapter 2 and is left out
  eq('ticks-every-second', ticks(placeTicks(sm, 0, m.n, 600, () => 35)), ['chapter', '2@10 4@30 6@50 8@70 10@90 12@110 14@130 16@150 18@170 20@190 22@210 24@230 26@250 28@270 30@290']);
  // lines: a witness cited by lines is marked by its line numbers (empty lines have no mark)
  const l = refOf('alpha beta\ngamma\n\ndelta epsilon zeta');
  const sl = placeScale(l.ref, l.n)!;
  eq('ticks-lines', [sl.kind, sl.chapters, ticks(placeTicks(sl, 0, l.n, 1000, wide))], ['line', null, ['line', '1@0 2@2 4@3']]);
  // labels without chapters; labels with a book (Ps 26.4 → Ps 26); no lines → no places
  const f = refOf('§ 1 a b c\n§ 2 d e\n§ 3 f');
  eq('ticks-flat-labels', [placeScale(f.ref, f.n)!.chapters, ticks(placeTicks(placeScale(f.ref, f.n)!, 0, f.n, 1000, wide))], [null, ['label', '§ 1@0 § 2@3 § 3@5']]);
  const ps = refOf('Ps 26.1 a b\nPs 26.2 c\nPs 27.1 d\nPs 28.1 e f');
  eq('ticks-book-chapters', placeScale(ps.ref, ps.n)!.chapters!.map(c => c.text), ['Ps 26', 'Ps 27', 'Ps 28']);
  const one = refOf('one line only, no places to cite');
  eq('ticks-no-places', [one.ref, placeScale(one.ref, one.n)], [null, null]);
  eq('ticks-widest', widestPlace(sv, s2 => s2.length), 3);
}

// ── why a collation failed: what the reader is told to do (3.13.2) ──
eq(
  'run-error-kinds',
  [
    'Array buffer allocation failed', // Chrome, very long texts
    'RangeError: Invalid array length',
    'Invalid string length',
    'out of memory', // Firefox
    'Maximum call stack size exceeded',
    'Collation worker failed', // the worker script did not load (after an update, offline)
    'Failed to fetch dynamically imported module: https://i-co-ma.vercel.app/assets/collation.worker-x.js',
    'Importing a module script failed.', // Safari
    'Failed to fetch', // the ONNX model
    'NetworkError when attempting to fetch resource.',
    'HTTP 503 while loading the model',
    'Cannot read properties of undefined (reading \'length\')',
    '',
  ].map(classifyRunError),
  ['memory', 'memory', 'memory', 'memory', 'memory', 'load', 'load', 'load', 'network', 'network', 'network', 'generic', 'generic']
);

const fails = Object.entries(ok).filter(([, v]) => v !== true);
console.log(JSON.stringify({ checks: Object.keys(ok).length, FAILS: fails }, null, 1));
if (fails.length) process.exit(1);
