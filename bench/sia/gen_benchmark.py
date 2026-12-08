"""Benchmark for ICoMa's collation algorithms (used to evaluate SIA, v3.6.0).

Scenarios
  real-mark      Sahidic Mark (Wells' Sahidica) vs Bohairic Mark (Horner): gold = verse ids
  real-1cor      Sahidic vs Bohairic 1 Corinthians: gold = verse ids
  syn-<level>    Shenoute + Besa (alpha) and AP + Lives (beta) carriers with injected biblical
                 quotations (Sahidic Mark / 1 Cor): verbatim in alpha, perturbed in beta;
                 plus one-sided decoy quotations. Gold = injected span pairs.
  grc-<level>    Same design in Greek: carriers SBL Greek 1 Cor 1-8 / 9-16, quotations from
                 Greek Mark with Greek scribal perturbations.

Token indices follow ICoMa's tokenizer ([\\p{L}\\p{M}\\p{N}]+ on NFC text).
"""
import os, json, random, unicodedata, sys
import regex

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sets')
os.makedirs(OUT, exist_ok=True)
TOK = regex.compile(r'[\p{L}\p{M}\p{N}]+')
OVL = '̅'


def ntok(word):
    return len(TOK.findall(unicodedata.normalize('NFC', word)))


def load(n):
    return json.load(open(f'{D}/{n}.json', encoding='utf-8'))


class Builder:
    """Accumulates words; tracks token offsets."""

    def __init__(self):
        self.words = []
        self.pos = 0
        self.verse = []  # per token label

    def add(self, words, label=None):
        start = self.pos
        for w in words:
            k = ntok(w)
            if k == 0:
                continue
            self.words.append(w)
            self.pos += k
            self.verse.extend([label] * k)
        return start, self.pos

    def newline(self):
        self.words.append('\n')

    def text(self, newlines=True):
        s = ' '.join(self.words).replace(' \n ', '\n').replace('\n ', '\n')
        return s if newlines else s.replace('\n', ' ')


# ───────────────────────────────────────────── Coptic scribal perturbations ──
COPTIC_ORTH = [
    ('ⲉⲓ', 'ⲓ'), ('ⲓ', 'ⲉⲓ'), ('ⲟⲟ', 'ⲟ'), ('ⲁⲁ', 'ⲁ'), ('ⲉⲉ', 'ⲉ'), ('ⲟ', 'ⲟⲟ'),
    ('ϯ', 'ⲧⲓ'), ('ⲧⲓ', 'ϯ'), ('ⲛⲡ', 'ⲙⲡ'), ('ⲙⲡ', 'ⲛⲡ'), ('ⲛⲙ', 'ⲙⲙ'),
    ('ⲑ', 'ⲧϩ'), ('ⲫ', 'ⲡϩ'), ('ⲭ', 'ⲕϩ'), ('ⲅⲅ', 'ⲛⲅ'), ('ⲏ', 'ⲓ'), ('ⲓ', 'ⲏ'),
    ('ⲱ', 'ⲟ'), ('ⲟ', 'ⲱ'), ('ⲁⲩ', 'ⲁⲟⲩ'), ('ⲉⲩ', 'ⲉⲟⲩ'), ('ⲟⲩ', 'ⲩ'), ('ⲉ', 'ⲁⲓ'),
]
NOMINA = {
    'ⲓⲏⲥⲟⲩⲥ': 'ⲓ' + OVL + 'ⲥ' + OVL, 'ⲡⲉⲭⲣⲓⲥⲧⲟⲥ': 'ⲡⲉⲭ' + OVL + 'ⲥ' + OVL, 'ⲡⲛⲟⲩⲧⲉ': 'ⲡⲛ' + OVL + 'ⲧ' + OVL + 'ⲉ' + OVL,
    'ⲡϫⲟⲉⲓⲥ': 'ⲡϫ' + OVL + 'ⲥ' + OVL, 'ⲡⲛⲉⲩⲙⲁ': 'ⲡⲡ' + OVL + 'ⲛ' + OVL + 'ⲁ' + OVL, 'ⲓⲥⲣⲁⲏⲗ': 'ⲓ' + OVL + 'ⲥ' + OVL + 'ⲗ' + OVL,
    'ⲛⲓⲏⲥⲟⲩⲥ': 'ⲛⲓ' + OVL + 'ⲥ' + OVL, 'ⲙⲡⲛⲟⲩⲧⲉ': 'ⲙⲡⲛ' + OVL + 'ⲧ' + OVL + 'ⲉ' + OVL,
}


def coptic_orth(w, rnd):
    if w in NOMINA and rnd.random() < 0.7:
        return NOMINA[w]
    for _ in range(4):
        a, b = rnd.choice(COPTIC_ORTH)
        if a in w:
            i = [k for k in range(len(w)) if w.startswith(a, k)]
            k = rnd.choice(i)
            return w[:k] + b + w[k + len(a):]
    # supralinear stroke on a syllabic nasal (diplomatic transcription)
    if len(w) > 2 and w[0] in 'ⲛⲙ' and w[1] not in 'ⲁⲉⲏⲓⲟⲩⲱ':
        return w[0] + OVL + w[1:]
    return w


# ───────────────────────────────────────────── Greek scribal perturbations ──
GREEK_ORTH = [('ει', 'ι'), ('ι', 'ει'), ('η', 'ι'), ('αι', 'ε'), ('ε', 'αι'), ('ο', 'ω'), ('ω', 'ο'), ('οι', 'υ'), ('υ', 'οι'), ('ν', '')]


def strip_accents(w):
    return unicodedata.normalize('NFC', ''.join(c for c in unicodedata.normalize('NFD', w) if not unicodedata.combining(c)))


def greek_orth(w, rnd):
    r = rnd.random()
    if r < 0.4:
        return strip_accents(w)
    base = strip_accents(w)
    for _ in range(4):
        a, b = rnd.choice(GREEK_ORTH)
        if a == 'ν':
            if base.endswith('ν') and len(base) > 3:
                return base[:-1]
            continue
        if a in base:
            k = rnd.choice([k for k in range(len(base)) if base.startswith(a, k)])
            return base[:k] + b + base[k + len(a):]
    return base


LEVELS = {
    #          orth  sub   om    add   tr    seg
    'light': (0.10, 0.03, 0.03, 0.03, 0.02, 0.00),
    'medium': (0.25, 0.08, 0.07, 0.07, 0.05, 0.10),
    'heavy': (0.35, 0.15, 0.12, 0.12, 0.08, 0.25),
    'reseg': (0.10, 0.03, 0.03, 0.03, 0.02, 0.60),
}


def perturb(groups, level, rnd, vocab, orth_fn, can_seg=True):
    """groups: list of {'g', 'm'}; returns list of words."""
    p_or, p_sub, p_om, p_add, p_tr, p_seg = LEVELS[level]
    out = []
    i = 0
    gs = list(groups)
    # transpositions first (adjacent swaps)
    for k in range(len(gs) - 1):
        if rnd.random() < p_tr:
            gs[k], gs[k + 1] = gs[k + 1], gs[k]
    while i < len(gs):
        g = gs[i]
        i += 1
        if rnd.random() < p_om:
            continue
        if rnd.random() < p_add:
            out.append(rnd.choice(vocab))
        if rnd.random() < p_sub:
            out.append(rnd.choice(vocab))
            continue
        w = g['g']
        if rnd.random() < p_or:
            w = orth_fn(w, rnd)
        if can_seg and rnd.random() < p_seg:
            if len(g['m']) > 1 and rnd.random() < 0.6:
                ms = [orth_fn(m, rnd) if rnd.random() < p_or else m for m in g['m']]
                out.extend(ms)  # split the bound group into morphs (older editions)
                continue
            if i < len(gs):  # join with the next group
                w = w + gs[i]['g']
                i += 1
        out.append(w)
    return out


def sentences_to_words(sent):
    return [g['g'] for g in sent['groups']]


def carrier_filter(sents, banned):
    """Drop carrier sentences sharing a 4-gram of groups with the banned set (natural reuse)."""
    keep = []
    for s in sents:
        w = sentences_to_words(s)
        grams = {' '.join(w[k:k + 4]) for k in range(len(w) - 3)}
        if grams & banned:
            continue
        keep.append(s)
    return keep


def grams_of(sents, n=4):
    out = set()
    for s in sents:
        w = sentences_to_words(s)
        out |= {' '.join(w[k:k + n]) for k in range(len(w) - n + 1)}
    return out


def fold_simple(w):
    return strip_accents(w).lower()


def quotes_from(verses, rnd, k, minw=6, maxw=60):
    """k quotations of 1-4 consecutive verses (contiguous runs), no reuse of a verse, and no
    word trigram shared between two quotations (so the only parallels are the planted ones)."""
    used = set()
    grams = set()
    out = []
    tries = 0
    while len(out) < k and tries < 10000:
        tries += 1
        s = rnd.randrange(len(verses))
        n = rnd.choice([1, 1, 2, 2, 3, 4])
        vs = verses[s:s + n]
        if any(v['id'] in used for v in vs):
            continue
        groups = [g for v in vs for g in v['groups']]
        if len(groups) < minw:
            continue
        if len(groups) > maxw:
            cut = rnd.randrange(0, len(groups) - maxw + 1)
            groups = groups[cut:cut + maxw]
        ws = [fold_simple(g['g']) for g in groups]
        qg = {' '.join(ws[x:x + 3]) for x in range(len(ws) - 2)} | {' '.join(ws[x:x + 2]) for x in range(len(ws) - 1) if len(ws[x]) + len(ws[x + 1]) >= 12}
        if qg & grams:
            continue
        grams |= qg
        for v in vs:
            used.add(v['id'])
        out.append({'groups': groups, 'src': vs[0]['id']})
    return out


def synthetic(name, level, carrierA, carrierB, sources, orth_fn, vocab_from, seed, n_pairs=80, n_decoy=20, can_seg=True):
    rnd = random.Random(seed)
    quotes = quotes_from(sources, rnd, n_pairs + 2 * n_decoy)
    pairs, decA, decB = quotes[:n_pairs], quotes[n_pairs:n_pairs + n_decoy], quotes[n_pairs + n_decoy:]
    vocab = [g['g'] for s in vocab_from for g in s['groups']]
    # insertion points: sentence indices in each carrier
    def plan(carrier, items):
        slots = sorted(rnd.sample(range(1, len(carrier)), len(items)))
        return dict(zip(slots, items))
    order_b = list(range(len(pairs)))
    rnd.shuffle(order_b)  # beta quotes in a different order (re-use, not a copy)
    insA = plan(carrierA, [('pair', k) for k in range(len(pairs))] + [('decoy', q) for q in decA])
    insB = plan(carrierB, [('pair', k) for k in order_b] + [('decoy', q) for q in decB])
    # keep pairs' slot order random but decoys interleaved
    A, B = Builder(), Builder()
    spansA, spansB = {}, {}
    for idx, s in enumerate(carrierA):
        if idx in insA:
            kind, v = insA[idx]
            words = [g['g'] for g in (pairs[v]['groups'] if kind == 'pair' else v['groups'])]
            sp = A.add(words, label=('Q', v) if kind == 'pair' else None)
            if kind == 'pair':
                spansA[v] = sp
            A.newline()
        A.add(sentences_to_words(s))
        A.newline()
    for idx, s in enumerate(carrierB):
        if idx in insB:
            kind, v = insB[idx]
            groups = pairs[v]['groups'] if kind == 'pair' else v['groups']
            words = perturb(groups, level, rnd, vocab, orth_fn, can_seg)
            sp = B.add(words, label=('Q', v) if kind == 'pair' else None)
            if kind == 'pair':
                spansB[v] = sp
            B.newline()
        B.add(sentences_to_words(s))
        B.newline()
    gold = [{'a': list(spansA[k]), 'b': list(spansB[k]), 'src': pairs[k]['src']} for k in range(len(pairs)) if k in spansA and k in spansB]
    json.dump({'name': name, 'kind': 'synthetic', 'level': level, 'a': A.text(False), 'b': B.text(False), 'gold': gold, 'nA': A.pos, 'nB': B.pos}, open(f'{OUT}/{name}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(name, 'tokens', A.pos, B.pos, 'pairs', len(gold))


def real(name, va, vb):
    A, B = Builder(), Builder()
    idsB = {v['id'] for v in vb}
    idsA = {v['id'] for v in va}
    for v in va:
        A.add([g['g'] for g in v['groups']], label=v['id'] if v['id'] in idsB else None)
        A.newline()
    for v in vb:
        B.add([g['g'] for g in v['groups']], label=v['id'] if v['id'] in idsA else None)
        B.newline()
    json.dump({'name': name, 'kind': 'verses', 'a': A.text(), 'b': B.text(), 'verseA': A.verse, 'verseB': B.verse, 'nA': A.pos, 'nB': B.pos}, open(f'{OUT}/{name}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(name, 'tokens', A.pos, B.pos)


def greek_sents(verses):
    out = []
    for v in verses:
        g = regex.sub(r'[⸀-⸿]', '', v['greek'])
        ws = TOK.findall(unicodedata.normalize('NFC', g))
        if len(ws) >= 3 and not regex.match(r'^\d', ws[0]):
            out.append({'id': v['id'], 'groups': [{'g': w, 'm': [w]} for w in ws]})
    return out


if __name__ == '__main__':
    smk, bmk = load('sahidica.mark'), load('bohairic.mark')
    s1c, b1c = load('sahidica.1corinthians'), load('bohairic.1corinthians')
    real('real-mark', smk, bmk)
    real('real-1cor', s1c, b1c)
    sources = smk + s1c
    banned = grams_of(sources)
    shen = carrier_filter(load('shenoute'), banned)
    lives = carrier_filter(load('lives'), banned | grams_of(shen))
    # drop sentences with natural parallels (found by clean.cjs with two detectors)
    dc = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clean_cop_out.json')))
    shen = [s for k, s in enumerate(shen) if k not in set(dc['shen'])]
    lives = [s for k, s in enumerate(lives) if k not in set(dc['lives'])]
    sources = [s for k, s in enumerate(sources) if k not in set(dc['src'])]
    print('carriers', len(shen), len(lives), 'sources', len(sources))
    for i, lv in enumerate(['light', 'medium', 'heavy', 'reseg']):
        synthetic(f'syn-{lv}', lv, shen, lives, sources, coptic_orth, lives, seed=100 + i)
        synthetic(f'dev-{lv}', lv, shen, lives, sources, coptic_orth, lives, seed=900 + i)
    gm = greek_sents(smk)
    g1 = greek_sents(s1c)
    half = len(g1) // 2
    dg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clean_grc_out.json')))
    g1a = [s for k, s in enumerate(g1[:half]) if k not in set(dg['g1a'])]
    g1b = [s for k, s in enumerate(g1[half:]) if k not in set(dg['g1b'])]
    gm = [s for k, s in enumerate(gm) if k not in set(dg['gm'])]
    print('greek carriers', len(g1a), len(g1b), 'sources', len(gm))
    for i, lv in enumerate(['light', 'medium', 'heavy']):
        synthetic(f'grc-{lv}', lv, g1a, g1b, gm, greek_orth, g1, seed=200 + i, n_pairs=60, n_decoy=15, can_seg=False)
        synthetic(f'gdev-{lv}', lv, g1a, g1b, gm, greek_orth, g1, seed=950 + i, n_pairs=60, n_decoy=15, can_seg=False)
