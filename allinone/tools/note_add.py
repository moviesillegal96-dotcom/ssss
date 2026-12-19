#!/usr/bin/env python3
"""Adds lines to a note in Catatan, by its title, without touching anything else.

    python3 allinone/tools/note_add.py allinone/app/data.js

Each entry carries a key, so a phone takes it once; a line already in the note is not added a second
time, and nothing in the note is ever rewritten or removed.
"""
import json
import sys

ADD = [
    # key, note title, lines to add at the end
    ('list-rec34-v1', 'List', ['nonton rec 3 dan 4']),
    ('list-vacuum-v1', 'List', ['bersihin vacuum']),
]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    data['noteAdd'] = [{'key': k, 'note': n, 'lines': ls} for k, n, ls in ADD]
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d note additions -> %s' % (len(ADD), path))


if __name__ == '__main__':
    main()
