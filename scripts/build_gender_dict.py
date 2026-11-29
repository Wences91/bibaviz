#!/usr/bin/env python3
"""Builds the compact name → gender dictionary Bib-a-Viz ships with, from the World
Gender-Name Dictionary 2.0 (WIPO), which is published under CC0 1.0:

    Raffo, J. (2021). WGND 2.0. Harvard Dataverse. https://doi.org/10.7910/DVN/MSEGSJ

Usage (the source file is ~116 MB; download it once from the Dataverse page):

    python3 scripts/build_gender_dict.py path/to/wgnd_2_0_name-gender-code.tab

Output: app/vendor/gender/<bucket>.dat (gzip) + index.json

Each bucket holds the names starting with one letter (everything else goes to "_"),
sorted and front-coded: every line is

    <p><suffix>\t<value>

where <p> is one character, chr(48 + n), n being the number of leading characters shared
with the previous name, and <value> is either

    F | M                      the name has that gender (weight ≥ 0.95) wherever it appears
    ESF99 ITM80 IN? -M90 …     per country: ISO code (or "-" when the source gives none),
                               gender and weight ×100; "?" marks a name that is ambiguous
                               in that country.

Names are lower-cased, stripped of accents and with hyphens turned into spaces, which is
also how the app normalises the names it looks up.
"""
import collections
import csv
import gzip
import json
import os
import re
import sys
import unicodedata
from datetime import date

JUNK = re.compile(r'[0-9"()\[\]{}<>@#$%&*+=/\\|_,;:!?]')


def fold(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r"[\s\-]+", ' ', s).strip()


def main(src):
    csv.field_size_limit(10 ** 9)
    agg = collections.defaultdict(dict)
    rows = 0
    with open(src, encoding='utf-8', newline='') as f:
        reader = csv.reader(f, delimiter='\t', quotechar='"')
        next(reader)
        for name, code, gender, wgt in reader:
            rows += 1
            k = fold(name)
            if not k or JUNK.search(k) or len(k) > 60:
                continue
            d = agg[k]
            if gender == '?':
                d.setdefault(code, ('?', 0.0))
                continue
            w = float(wgt)
            if code not in d or d[code][0] == '?' or w > d[code][1]:
                d[code] = (gender, w)

    buckets = collections.defaultdict(list)
    for k in sorted(agg):
        d = agg[k]
        genders = {g for g, _ in d.values() if g != '?'}
        if len(genders) == 1 and all(g != '?' and w >= 0.95 for g, w in d.values()):
            value = genders.pop()
        else:
            value = ' '.join(
                f"{c or '-'}?" if g == '?' else f"{c or '-'}{g}{min(99, round(w * 100)):02d}"
                for c, (g, w) in sorted(d.items()))
        b = k[0] if 'a' <= k[0] <= 'z' else '_'
        buckets[b].append((k, value))

    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'vendor', 'gender')
    os.makedirs(out, exist_ok=True)
    index = {'source': 'WGND 2.0 (WIPO), Harvard Dataverse, doi:10.7910/DVN/MSEGSJ', 'licence': 'CC0 1.0',
             'built': date.today().isoformat(), 'sourceRows': rows, 'names': len(agg), 'buckets': {}}
    total = 0
    for b, items in sorted(buckets.items()):
        lines = []
        prev = ''
        for k, value in items:
            p = 0
            m = min(len(prev), len(k), 70)
            while p < m and prev[p] == k[p]:
                p += 1
            lines.append(chr(48 + p) + k[p:] + '\t' + value)
            prev = k
        data = gzip.compress('\n'.join(lines).encode('utf-8'), 9, mtime=0)
        with open(os.path.join(out, b + '.dat'), 'wb') as fh:
            fh.write(data)
        index['buckets'][b] = len(items)
        total += len(data)
    with open(os.path.join(out, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, indent=1)
    print(f"{len(agg)} names in {len(buckets)} buckets, {total / 1e6:.1f} MB")


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
