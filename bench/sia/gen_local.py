"""Local pairs for checking SIA without the corpora (added in 3.11.1).

The test sets of `docs/SIA.md` are made from Coptic SCRIPTORIUM, which has to be fetched
first. These pairs need nothing but this script: a made-up language with a Zipfian vocabulary
of 20,000 words, sentences of 6–22 words, and quotations planted in both witnesses — verbatim
in α, changed in β (omissions and additions 7 % each, substitutions 8 %, a changed letter in a
quarter of the longer words, neighbouring words swapped 5 %).

They are no test of quality (SIA finds nearly every planted pair: real texts are harder) but
serve two purposes: to show that a change meant to make SIA faster leaves its results exactly
as they were (`compare.cjs`), and to time it on witnesses of about 1,000 to 111,000 words
(carriers of 800 to 100,000 words and the quotations planted in them).

    python3 gen_local.py            # writes sets/z800.json, z3k, z20k, z100k (same seeds, same files)
"""
import bisect
import itertools
import json
import os
import random

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sets')
SYL = ['ka', 'to', 'ne', 'ri', 'mo', 'su', 'la', 'pe', 'di', 'ho', 've', 'zu', 'ga', 'bi', 'fo', 'ty', 'ar', 'el', 'on', 'um']


def make(seed, n_a, n_b, n_q, name):
    rnd = random.Random(seed)
    V = 20000
    seen, vocab = set(), []
    while len(vocab) < V:
        x = ''.join(rnd.choice(SYL) for _ in range(rnd.choice([1, 2, 2, 3, 3, 4, 4, 5]))) + rnd.choice(['', 's', 'n', 'r', ''])
        if x not in seen:
            seen.add(x)
            vocab.append(x)
    cum = list(itertools.accumulate(1 / (r + 1) for r in range(V)))
    tot = cum[-1]

    def word():
        return vocab[bisect.bisect(cum, rnd.random() * tot)]

    def sentence():
        return [word() for _ in range(rnd.randint(6, 22))]

    def carrier(n):
        ws = []
        while len(ws) < n:
            ws += sentence() + ['\n'] if rnd.random() < 0.3 else sentence()
        return ws[:n]

    def perturb(q):
        r, i = [], 0
        while i < len(q):
            x = q[i]
            p = rnd.random()
            if p < 0.07:  # omission
                i += 1
                continue
            if p < 0.14:  # addition
                r.append(word())
            if rnd.random() < 0.08:  # substitution
                x = word()
            elif rnd.random() < 0.25 and len(x) > 3:  # a changed letter
                k = rnd.randrange(len(x))
                x = x[:k] + rnd.choice('aeiou') + x[k + 1:]
            if rnd.random() < 0.05 and i + 1 < len(q):  # two words swapped
                r += [q[i + 1], x]
                i += 2
                continue
            r.append(x)
            i += 1
        return r

    A, B = carrier(n_a), carrier(n_b)
    pos_a = sorted(rnd.sample(range(0, n_a, 40), n_q))
    pos_b = sorted(rnd.sample(range(0, n_b, 40), n_q))
    rnd.shuffle(pos_b)
    ins_a, ins_b = {}, {}
    for pa, pb in zip(pos_a, pos_b):
        q = [word() for _ in range(rnd.randint(8, 60))]
        ins_a[pa] = q
        ins_b[pb] = perturb(q)

    def build(base, ins):
        ws, spans, count = [], {}, 0
        for i, x in enumerate(base):
            if i in ins:
                spans[i] = (count, count + len(ins[i]))
                ws += ins[i]
                count += len(ins[i])
            ws.append(x)
            if x != '\n':
                count += 1
        return ws, spans

    wa, sa = build(A, ins_a)
    wb, sb = build(B, ins_b)
    gold = [{'a': sa[pa], 'b': sb[pb]} for pa, pb in zip(pos_a, pos_b)]
    text = lambda ws: ' '.join(ws).replace(' \n ', '\n')
    n_tok = lambda ws: sum(1 for y in ws if y != '\n')
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f'{name}.json'), 'w', encoding='utf-8') as f:
        json.dump({'kind': 'synthetic', 'a': text(wa), 'b': text(wb), 'gold': gold, 'nA': n_tok(wa), 'nB': n_tok(wb)}, f)


if __name__ == '__main__':
    for seed, n_a, n_b, n_q, name in [(4, 800, 600, 6, 'z800'), (1, 3000, 3000, 20, 'z3k'), (2, 20000, 20000, 120, 'z20k'), (3, 100000, 100000, 400, 'z100k')]:
        make(seed, n_a, n_b, n_q, name)
    print('sets/z800.json z3k.json z20k.json z100k.json')
