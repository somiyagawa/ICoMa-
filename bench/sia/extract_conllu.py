"""Sentences from CoNLL-U as bound groups with their morphs (same JSON shape as extract_tt)."""
import re, sys, json, glob
out = []
for path in sys.argv[2:]:
    for f in sorted(glob.glob(path)):
        doc = re.sub(r'\.conllu$', '', f.split('/')[-1]); sent = None; span_end = -1; group = None; k = 0
        for line in open(f, encoding='utf-8'):
            line = line.rstrip('\n')
            if line.startswith('# sent_id'):
                k += 1; sent = {'id': f'{doc}:{k}', 'groups': []}; out.append(sent); continue
            if not line or line.startswith('#') or sent is None: continue
            cols = line.split('\t')
            if '-' in cols[0]:
                a, b = map(int, cols[0].split('-')); span_end = b
                group = {'g': cols[1], 'm': []}; sent['groups'].append(group); continue
            if '.' in cols[0]: continue
            i = int(cols[0])
            if group is not None and i <= span_end: group['m'].append(cols[1])
            else:
                group = {'g': cols[1], 'm': [cols[1]]}; sent['groups'].append(group); span_end = i
for s in out:
    s['groups'] = [g for g in s['groups'] if re.search(r'[Ⲁ-⳿Ϣ-ϯ]', g['g'])]
out = [s for s in out if s['groups']]
json.dump(out, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False)
print(sys.argv[1], len(out), 'sentences', sum(len(s['groups']) for s in out), 'groups')
