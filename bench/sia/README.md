# Benchmark for ICoMa's collation algorithms

These scripts produce the evaluation reported in `docs/SIA.md`. The corpus texts are not included. They come from Coptic SCRIPTORIUM (https://github.com/CopticScriptorium/corpora) under their own licences; note that the Sahidica New Testament text (J. Warren Wells) is licensed for academic use only. `results/` holds the scores only.

## Steps

```bash
# 1. corpora (sparse checkout)
git clone --depth 1 --filter=blob:none --sparse https://github.com/CopticScriptorium/corpora cs
cd cs && git sparse-checkout set sahidica.mark/sahidica.mark_TT bohairic.mark/bohairic.mark_TT \
  sahidica.1corinthians/sahidica.1corinthians_TT bohairic.1corinthians/bohairic.1corinthians_TT \
  AP/apophthegmata.patrum_CONLLU shenoute-fox shenoute-a22 shenoute-eagerness shenoute-house besa-letters \
  life-onnophrius life-phib life-cyrus life-paul-tamma life-longinus-lucius life-john-kalybites martyrdom-victor && cd ..

# 2. extract (verses / sentences as bound groups with their morphs)
mkdir -p data
for x in sahidica.mark bohairic.mark sahidica.1corinthians bohairic.1corinthians; do
  python3 extract_tt.py cs/$x/${x}_TT data/$x.json; done
python3 extract_conllu.py data/shenoute.json 'cs/shenoute-*/*_CONLLU/*.conllu' 'cs/besa-letters/*_CONLLU/*.conllu'
python3 extract_conllu.py data/lives.json 'cs/AP/apophthegmata.patrum_CONLLU/*.conllu' 'cs/life-*/*_CONLLU/*.conllu' 'cs/martyrdom-victor/*_CONLLU/*.conllu'

# 3. engine bundle (from the repository root)
npx esbuild bench/sia/entry.ts --bundle --platform=node --format=cjs --outfile=bench/sia/engine.cjs

# 4. (optional) remove natural parallels from the carriers; clean_*_out.json are already included
python3 prepare_clean.py && node clean.cjs clean_cop_in.json clean_cop_out.json && node clean.cjs clean_grc_in.json clean_grc_out.json

# 5. sets (test: syn-*, grc-*, real-*; development: dev-*, gdev-*)
pip install regex && python3 gen_benchmark.py

# 6. run: node run.cjs <engine> <sets> <algorithms> <windows> <thresholds> [JSON options]
node run.cjs engine.cjs syn-medium,real-mark sia 4 0
node run.cjs engine.cjs syn-medium,real-mark levenshtein,coptic-aware 4,6 50,60,70
```

Each line of output is one run, giving recall, precision, F1, the number of passages and the time.

`results/`: `base_*.jsonl` are the existing measures (all windows and thresholds); `sia_final*.jsonl` are SIA as released (with and without learned correspondences and merge moves); `sia.jsonl` holds further ablations (E-value levels, nomina sacra, bigram null, one null replicate) run with the release candidate; `grid.jsonl` is the parameter search on the development sets; `summary.json` collects the table in `docs/SIA.md`.
