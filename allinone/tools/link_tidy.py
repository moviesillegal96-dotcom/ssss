#!/usr/bin/env python3
"""Folds loose link to-dos into the "*LINK - <site>*" cards, and adds the links Jupiter sent.

    python3 allinone/tools/link_tidy.py allinone/app/data.js

The To-Do tab had 8 tidy link cards, one per site, and 23 loose cards holding one or two links each.
This only records the key and the new links; core.js does the folding on the phone, because which cards
are loose there is his own doing and not something a build can know.
"""
import json
import sys

KEY = 'link-tidy-v2'   # v2: a phone that already took v1 must still get the links added since
NEW = [
    'https://www.threads.com/share/EFqyUQikd',
    'https://www.instagram.com/p/DgsDL6XkUIz/?img_index=3&fqnt=MXhwNWdiOHZ5NWw4NQ==',
    'https://vt.tiktok.com/ZSGVksKUo/',
    'https://vt.tiktok.com/ZSGVfQa2Y/',
    'https://vt.tiktok.com/ZSGVP2cdR/',
    'https://www.instagram.com/p/DhEuqMUlKNl/?img_index=2&gwpx=cHVtOXprbnF5MTgz',
]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    data['linkTidy'] = {'key': KEY, 'add': NEW}
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('link tidy %s, %d new links -> %s' % (KEY, len(NEW), path))


if __name__ == '__main__':
    main()
