#!/usr/bin/env python3
"""Write the translated captions of the video tour (public/tour.html).

    python3 scripts/video/build_tour_captions.py [public/video]

Reads ``icoma-tour.i18n.json`` (cues with their times and the text in the seven interface
languages, the chapters and the strings of the page) and writes ``icoma-tour.<lang>.vtt`` for
every language but English. The English captions (``icoma-tour.en.vtt``) are the original ones,
timed with the narration, and are not rewritten. The script checks that the cues are in order,
do not overlap, end before the video does, and have a text in every language; it exits with 1
otherwise.
"""
import json
import os
import re
import sys

LANGS = ['en', 'ja', 'zh', 'ko', 'de', 'la', 'it']
VIDEO_SECONDS = 291.0  # 4 min 51 s


def secs(ts: str) -> float:
    m = re.fullmatch(r'(\d\d):(\d\d):(\d\d)\.(\d\d\d)', ts)
    if not m:
        raise ValueError(f'bad timestamp {ts!r}')
    h, mi, s, ms = (int(g) for g in m.groups())
    return h * 3600 + mi * 60 + s + ms / 1000


def main() -> int:
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.join('public', 'video')
    with open(os.path.join(folder, 'icoma-tour.i18n.json'), encoding='utf-8') as f:
        data = json.load(f)
    cues, chapters = data['cues'], data['chapters']
    problems = []
    prev_end = 0.0
    for i, c in enumerate(cues):
        a, b = secs(c['start']), secs(c['end'])
        if not (a < b):
            problems.append(f'cue {i + 1}: starts at or after its end')
        if a < prev_end:
            problems.append(f'cue {i + 1}: overlaps the cue before')
        if b > VIDEO_SECONDS:
            problems.append(f'cue {i + 1}: ends after the video')
        prev_end = b
        for lang in LANGS:
            if not (c.get(lang) or '').strip():
                problems.append(f'cue {i + 1}: no text in {lang}')
            if '\n' in (c.get(lang) or '') or '-->' in (c.get(lang) or ''):
                problems.append(f'cue {i + 1}: text in {lang} would break the WebVTT file')
    for i, ch in enumerate(chapters):
        if i and ch['t'] <= chapters[i - 1]['t']:
            problems.append(f'chapter {i + 1}: not after the chapter before')
        for lang in LANGS:
            if not (ch.get(lang) or '').strip():
                problems.append(f'chapter {i + 1}: no title in {lang}')
    for key, strings in data['ui'].items():
        for lang in LANGS:
            if not (strings.get(lang) or '').strip():
                problems.append(f'page string {key}: no text in {lang}')
    if problems:
        print('\n'.join(problems), file=sys.stderr)
        return 1
    for lang in LANGS[1:]:
        out = ['WEBVTT', '',
               f'NOTE ICoMa video tour, captions in {data["languages"][lang]}, translated from the English transcript.', '']
        for i, c in enumerate(cues):
            out += [str(i + 1), f'{c["start"]} --> {c["end"]}', c[lang].strip(), '']
        path = os.path.join(folder, f'icoma-tour.{lang}.vtt')
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write('\n'.join(out))
        print(f'{path}: {len(cues)} cues')
    return 0


if __name__ == '__main__':
    sys.exit(main())
