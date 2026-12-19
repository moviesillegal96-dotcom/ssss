#!/usr/bin/env python3
"""Moves the UMROH page out of All in 1 and into the Catatan note called "TO DO".

    python3 allinone/tools/umroh_move.py allinone/app/data.js

Jupiter asked for the whole Umroh page to live in his TO DO note instead, and for the All in 1 page to
go. Three things make up that page and all three have to arrive in the note: the 25 lines shipped in
data.js (taken out by this script), his own "Catatan tambahan" for the section, and any note he pasted
into it. The last two live on his phone, so core.js does that part; this script hands it the shipped
lines and the key that makes it run once.
"""
import json
import sys

SECTION = 'umroh/umroh'   # the section id his own notes and pasted notes are filed under
KEY = 'umroh-to-note-v1'
NOTE = 'TO DO'            # the note it all goes into, by title


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])

    sheet = next((s for s in data['sheets'] if s['id'] == 'umroh'), None)
    if sheet is None:
        print('UMROH already moved out of All in 1')
        lines = data.get('umrohMove', {}).get('lines', [])
    else:
        lines = []
        for sec in sheet['sections']:
            for b in sec.get('blocks', []):
                if b.get('t') == 'h' and b.get('x'):
                    lines.append('*' + str(b['x']).strip() + '*')
                elif b.get('items'):
                    lines += [str(it['x']).strip() for it in b['items'] if str(it.get('x', '')).strip()]
                elif b.get('x'):
                    lines.append(str(b['x']).strip())
        data['sheets'] = [s for s in data['sheets'] if s['id'] != 'umroh']

    data['umrohMove'] = {'key': KEY, 'note': NOTE, 'head': '*UMROH*', 'sec': SECTION, 'lines': lines}
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d shipped Umroh lines -> note "%s"; All in 1 pages left: %d' % (len(lines), NOTE, len(data['sheets'])))


if __name__ == '__main__':
    main()
