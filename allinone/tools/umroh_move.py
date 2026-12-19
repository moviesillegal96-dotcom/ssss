#!/usr/bin/env python3
"""Moves the UMROH page out of All in 1 and into the Catatan note called "TO DO".

    python3 allinone/tools/umroh_move.py allinone/app/data.js

Jupiter asked for the Umroh page to live in his TO DO note instead, and for the All in 1 page to go.
The text that goes in the note is his own condensed list, kept beside this script in umroh_list.txt.
Nothing of his is removed: his "Catatan tambahan" for the section and anything he pasted there stay
exactly where they are, and so does every note and every pin in Catatan. The only thing deleted is the
All in 1 page itself.
"""
import json
import sys

SECTION = 'umroh/umroh'   # the section id his own notes and pasted notes are filed under
KEY = 'umroh-to-note-v3'   # v3: his condensed list on top, every original line kept under it
NOTE = 'TO DO'            # the note it all goes into, by title


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])

    # The All in 1 page goes, whether or not an earlier run already took it out.
    data['sheets'] = [s for s in data['sheets'] if s['id'] != 'umroh']

    # The text is Jupiter's own condensed list, in his words -- not the raw lines the page held.
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    text = open(os.path.join(here, 'umroh_list.txt'), encoding='utf-8').read().strip()
    lines = text.split('\n')

    # Under it, every line the page held, word for word, so that taking the page away loses nothing. His
    # condensed list stays on top; this is the full thing to fall back on.
    raw = open(os.path.join(here, 'umroh_asli.txt'), encoding='utf-8').read().strip().split('\n')
    keep = ['', '*UMROH \u2014 CATATAN ASLI (LENGKAP)*'] + ['\u2022 ' + r.strip() for r in raw if r.strip()]

    data['umrohMove'] = {'key': KEY, 'note': NOTE, 'sec': SECTION, 'lines': lines + keep}
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d shipped Umroh lines -> note "%s"; All in 1 pages left: %d' % (len(lines), NOTE, len(data['sheets'])))


if __name__ == '__main__':
    main()
