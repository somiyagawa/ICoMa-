"""A commentary set: α is the Sahidic Gospel of Mark, one verse a line; β quotes every third
verse or so in order (lightly varied), with sentences of Shenoute and Besa between the
quotations. Gold: the quoted verse in α against its quotation in β (token spans)."""
import json, random, re, sys
seed = int(sys.argv[1]) if len(sys.argv) > 1 else 7
out = sys.argv[2] if len(sys.argv) > 2 else 'commentary'
rnd = random.Random(seed)
mark = json.load(open('data/sahidica.mark.json'))
carrier = [s for s in json.load(open('data/shenoute.json')) if 5 <= len(s['groups']) <= 16]
rnd.shuffle(carrier)
tok = lambda s: re.findall(r'[^\W_]+', s, re.U)
VOWEL = {'ⲉ': 'ⲏ', 'ⲏ': 'ⲉ', 'ⲟ': 'ⲱ', 'ⲱ': 'ⲟ', 'ⲓ': 'ⲉⲓ'}
def vary(word):
    # light orthographic variation of one word in six
    if rnd.random() < 1 / 6:
        idx = [i for i, ch in enumerate(word) if ch in VOWEL]
        if idx:
            i = rnd.choice(idx)
            return word[:i] + VOWEL[word[i]] + word[i + 1:]
    return word
a_lines, b_lines, gold = [], [], []
na = nb = 0
ci = 0
for k, v in enumerate(mark):
    words = [g['g'] for g in v['groups']]
    a_lines.append(' '.join(words))
    quoted = len(words) >= 6 and k % 3 == 0
    if quoted:
        # one to two sentences of commentary, then the quotation (sometimes only its first or second half)
        for _ in range(rnd.choice([1, 1, 2])):
            c = [g['g'] for g in carrier[ci % len(carrier)]['groups']]; ci += 1
            b_lines.append(' '.join(c)); nb += len(tok(' '.join(c)))
        lo, hi = 0, len(words)
        r = rnd.random()
        if len(words) >= 12 and r < 0.2: hi = len(words) // 2 + 1
        elif len(words) >= 12 and r < 0.4: lo = len(words) // 2 - 1
        q = [vary(w) for w in words[lo:hi]]
        ta = sum(len(tok(w)) for w in words[:lo]); la = sum(len(tok(w)) for w in words[lo:hi])
        lb = len(tok(' '.join(q)))
        gold.append({'a': [na + ta, na + ta + la], 'b': [nb, nb + lb], 'src': v['id']})
        b_lines.append(' '.join(q)); nb += lb
    na += len(tok(' '.join(words)))
S = {'name': out, 'kind': 'synthetic', 'level': 'commentary', 'a': '\n'.join(a_lines), 'b': '\n'.join(b_lines), 'gold': gold, 'nA': na, 'nB': nb}
json.dump(S, open(f'sets/{out}.json', 'w'), ensure_ascii=False)
print(out, 'verses', len(mark), 'quoted', len(gold), 'nA', na, 'nB', nb)
