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
#    commentary sets (added in 3.11): α = Sahidic Mark, β quotes every third verse between sentences of Shenoute and Besa
python3 gen_commentary.py 11 syn-commentary && python3 gen_commentary.py 7 dev-commentary

# 6. run: node run.cjs <engine> <sets> <algorithms> <windows> <thresholds> [JSON options]
node run.cjs engine.cjs syn-medium,real-mark sia 4 0
node run.cjs engine.cjs syn-medium,real-mark levenshtein,coptic-aware 4,6 50,60,70
```

Each line of output is one run, giving recall, precision, F1, the number of passages and the time. For the synthetic and commentary sets `tR`, `tP` and `tF1` are the same measures counted in words: the share of the planted words that lie in a passage on their pair, and the share of the reported words that belong to a planted pair.

`results/`: `base_*.jsonl` are the existing measures (all windows and thresholds); `sia_final*.jsonl` are SIA as released (with and without learned correspondences and merge moves); `sia.jsonl` holds further ablations (E-value levels, nomina sacra, bigram null, one null replicate) run with the release candidate; `grid.jsonl` is the parameter search on the development sets; `summary.json` collects the table in `docs/SIA.md`. `sia_3.11.1.jsonl`: the nine test sets and the commentary set with the engine of 3.11.1, identical to `variant: full` of `sia_3.11.jsonl` in every figure but the time.

Version 3.11.0 (cuts, no overlap, second pass): `sia_3.11.jsonl` holds SIA and its ablations on the nine test sets and the commentary set (`variant`: full, no-second-pass, no-trimming, no-bridge-cut, no-trimming-no-bridge-cut, no-learning, no-merge, no-nomina-sacra, bigram-null, one-null, E0.1, E0.001); `sia_3.10_reference.jsonl` is version 3.10.0 on the commentary set and the two real pairs, for comparison. The ablations are run with the options of `run.cjs`, for example

```bash
node run.cjs engine.cjs real-mark,syn-commentary sia 4 0 '{"opts":{"sia":{"anchored":false}}}'   # without the second pass
node run.cjs engine.cjs real-mark,syn-commentary sia 4 0 '{"opts":{"sia":{"trim":0,"bridge":0}}}' # cuts as in 3.10
```

## Checking a change that should not alter the results (3.11.1)

`gen_local.py` writes four pairs in a made-up language (about 1,000 to 111,000 words a witness, with planted and changed quotations) that need no corpus; `compare.cjs` runs two builds of the engine on the examples of the app and on these pairs, with SIA's defaults, without the second pass and without learning, and says whether every result is identical (matches, scores, E-values, paths, engine statistics) and how long each build took.

```bash
python3 bench/sia/gen_local.py   # from the repository root, like the commands below
git stash && npx esbuild bench/sia/entry.ts --bundle --platform=node --format=cjs --outfile=bench/sia/engine_before.cjs && git stash pop
npx esbuild bench/sia/entry.ts --bundle --platform=node --format=cjs --outfile=bench/sia/engine.cjs
node bench/sia/compare.cjs bench/sia/engine_before.cjs bench/sia/engine.cjs z800,z3k,z20k,z100k --rounds 3
```

`results/speed_3.11.1.jsonl` holds the times of 3.11.0 and 3.11.1 on these pairs (three runs each). The pairs test identity and speed, not quality: SIA finds nearly every planted pair in them.

## Faster on one core, and on several cores (3.13.0)

3.13.0 changes how SIA works, not what it finds. `compare.cjs` (above) shows the results identical to 3.12.0's; `results/speed_3.13.0.jsonl` holds the times (median of three runs on one core, 3.12.0 → 3.13.0) on the complete texts of `public/examples` and two of the local pairs, and `results/sia_3.13.0.jsonl` the benchmark of the ten sets, the same as `sia_3.11.1.jsonl` in every figure but the time.

On four or more cores the app shares a long comparison among helper workers (`runSiaParallel` in `services/sia.ts`). `parallel.cjs` checks in one process that this gives the result of one worker: the helpers are simulated — each gets the context and every job as a structured clone, replies come back in a random order, and in one run in four the helpers refuse every third job, which the coordinating worker must then do itself. It runs the examples of the app, the complete texts and the local pairs, with SIA's defaults and four variants (no second pass, no learning, the bigram null, no merges).

```bash
npx esbuild bench/sia/parallel_entry.ts --bundle --platform=node --format=cjs --outfile=bench/sia/parallel.bundle.cjs
node bench/sia/parallel.cjs                 # 70 runs, identical in all
node bench/sia/parallel.cjs --estimate      # and the time on several cores, estimated
```

With `--estimate` it also runs every job of the complete texts on its own, times it, and shares the jobs out among 2, 3, 4 and 6 simulated helpers as the app hands them out (the coordinating worker's own time included). This is an estimate, not a measurement: it assumes a core per helper and leaves out what cores share. `results/parallel_3.13.0.jsonl` holds its output on the test machine of 3.13.0, which has two cores and so cannot show the gain itself.

