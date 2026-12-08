"""Extract verse-segmented Coptic text from Coptic SCRIPTORIUM TT (SGML) files.
Output JSON: list of verses {id, groups:[{g: norm_group, m:[norm morphs]}], greek}."""
import re, sys, json, os, glob
def parse(path, book_ch):
    verses = []; cur = None; group = None; greek = ''
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        m = re.match(r'<verse_n verse_n="([^"]+)">', line)
        if m:
            vn = re.search(r'(\d+)\s*$', m.group(1))
            cur = {'id': f'{book_ch}:{vn.group(1) if vn else m.group(1)}', 'groups': [], 'greek': ''}
            verses.append(cur); continue
        if line.startswith('<sbl_greek sbl_greek="'):
            buf = line[len('<sbl_greek sbl_greek="'):]
            gi = acc = None
            greekbuf = [buf]
            if '">' in buf:
                if cur is not None: cur['greek'] = buf.split('">')[0]
            else:
                pending = True
                cur and cur.__setitem__('greek', buf)
                cur and cur.__setitem__('_open', True)
            continue
        if cur is not None and cur.get('_open'):
            if '">' in line:
                cur['greek'] += ' ' + line.split('">')[0]; cur.pop('_open')
            else:
                cur['greek'] += ' ' + line
            continue
        m = re.match(r'<norm_group norm_group="([^"]+)">', line)
        if m and cur is not None:
            group = {'g': m.group(1), 'm': []}; cur['groups'].append(group); continue
        m = re.match(r'<norm [^>]*norm="([^"]+)"', line)
        if m and group is not None: group['m'].append(m.group(1))
        if line.startswith('</norm_group>'): group = None
    return verses
out = []
for f in sorted(glob.glob(sys.argv[1] + '/*.tt'), key=lambda p: int(re.findall(r'(\d+)\.tt$', p)[0])):
    ch = int(re.findall(r'(\d+)\.tt$', f)[0])
    out += parse(f, ch)
# drop punctuation-only groups
for v in out:
    v['groups'] = [g for g in v['groups'] if re.search(r'[Ⲁ-⳿Ϣ-ϯ]', g['g'])]
for v in out: v.pop('_open', None)
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
print(sys.argv[2], len(out), 'verses', sum(len(v['groups']) for v in out), 'groups')
