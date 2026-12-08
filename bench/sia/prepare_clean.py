"""Writes the inputs for clean.cjs: carrier and source sentences as word lists."""
import json, os, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('gen', os.path.join(HERE, 'gen_benchmark.py'))
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)
smk, s1c = g.load('sahidica.mark'), g.load('sahidica.1corinthians')
sources = smk + s1c
banned = g.grams_of(sources)
shen = g.carrier_filter(g.load('shenoute'), banned)
lives = g.carrier_filter(g.load('lives'), banned | g.grams_of(shen))
gm, g1 = g.greek_sents(smk), g.greek_sents(s1c)
half = len(g1) // 2
W = lambda L: [[x['g'] for x in s['groups']] for s in L]
json.dump({'lists': {'shen': W(shen), 'lives': W(lives), 'src': W(sources)}, 'pairs': [['shen', 'lives'], ['src', 'shen'], ['src', 'lives']]},
          open(os.path.join(HERE, 'clean_cop_in.json'), 'w'), ensure_ascii=False)
json.dump({'lists': {'g1a': W(g1[:half]), 'g1b': W(g1[half:]), 'gm': W(gm)}, 'pairs': [['g1a', 'g1b'], ['gm', 'g1a'], ['gm', 'g1b']]},
          open(os.path.join(HERE, 'clean_grc_in.json'), 'w'), ensure_ascii=False)
print('written clean_cop_in.json, clean_grc_in.json')
