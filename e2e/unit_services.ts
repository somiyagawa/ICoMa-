/**
 * Unit checks of the services behind the reader's search, the references, the index locorum
 * and the link to a comparison. No browser needed:
 *
 *   npx esbuild e2e/unit_services.ts --bundle --format=esm --platform=node --outfile=/tmp/icoma-unit.mjs && node /tmp/icoma-unit.mjs
 *
 * Prints a JSON object; FAILS is empty when every check passed (exit code 1 otherwise).
 */
import { deflateSync } from 'fflate';
import { collate, tokenize } from '../services/collationEngine';
import { findOccurrences, isRtl, kwic, parseQuery } from '../services/concordance';
import { buildPassages } from '../services/insights';
import { buildIndexLocorum, indexRows, indexTSV, parallelsText } from '../services/locorum';
import { buildRefIndex, dropLabelTokens, labelTokenMask } from '../services/refs';
import { remapReviews, reviewStoreKey, type Reviews } from '../services/review';
import { decodeShare, encodeShare, readShareParam, shareUrl } from '../services/shareLink';
import type { AnalysisConfig, Match } from '../types';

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

const ar = tokenize('اعلم أن فن التاريخ فن عزيز المذهب جم الفوائد');
eq('arabic', Array.from(findOccurrences(ar, 'فن').starts), [2, 4]);
eq('rtl', [isRtl('فن'), isRtl('verbum'), isRtl('שלום')], [true, false, true]);

const many = findOccurrences(tokenize(Array.from({ length: 7000 }, () => 'et').join(' ')), 'et');
eq('cap', [many.starts.length, many.capped], [5000, true]);

// ── references: a label repeated on another line is another place ──
const textA = '1 In principio erat verbum\n2 et verbum erat apud deum\n\n1 omnia per ipsum facta sunt\n2 et sine ipso factum est nihil';
const tokA = tokenize(textA);
const refA = buildRefIndex(textA, tokA)!;
eq('ref-kind', refA.kind, 'label');
eq('ref-of', [refA.of(1), refA.of(6), refA.of(12), refA.of(18)], ['1', '2', '1', '2']);
eq('ref-anchor', [refA.anchor(1), refA.anchor(6), refA.anchor(12), refA.anchor(18)], [0, 1, 3, 4]);
// a label is carried forward to continuation lines, and so is its anchor
const textC = 'Ps 26.1 dominus illuminatio mea\net salus mea quem timebo\nPs 26.2 dominus protector vitae meae';
const refC = buildRefIndex(textC, tokenize(textC))!;
eq('ref-carried', [refC.kind, refC.of(8), refC.anchor(8), refC.anchor(12)], ['label', 'Ps 26.1', 0, 2]);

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
// the link says which way its review counts
eq('link-label-free', [decodeShare(encodeShare({ ...st, x: 1 }))!.x, decodeShare(enc)!.x, decodeShare(encodeShare({ ...st, x: 2 as never }))!.x], [1, undefined, undefined]);

const fails = Object.entries(ok).filter(([, v]) => v !== true);
console.log(JSON.stringify({ checks: Object.keys(ok).length, FAILS: fails }, null, 1));
if (fails.length) process.exit(1);
