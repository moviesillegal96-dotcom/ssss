#!/usr/bin/env python3
"""Adds lines to the to-do groups already in app/data.js, without disturbing the rest.

    python3 allinone/tools/add_to_group.py allinone/app/data.js "*TO-DO*=pelajari semua ..." ...

Only the groups named are rewritten, so every other one stays byte for byte what the phone already has and is
never handed back through Baru dihapus. The list's key is bumped so the change reaches a phone once.
"""
import json
import re
import sys


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    path, adds = sys.argv[1], sys.argv[2:]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    lst = data['todoList']
    todos = lst['todos']

    wanted = {}
    for a in adds:
        head, line = a.split('=', 1)
        wanted.setdefault(head, []).append(line)

    # The list this builds on stays the first tidied one, and the added lines pile up, so a phone that skipped a
    # version in between still gets every line it is missing and still keeps whatever it has changed.
    base = lst.get('base') or lst['key']
    touched = []
    for head, lines in wanted.items():
        hit = next((t for t in todos if t['x'].split('\n')[0].strip() == head), None)
        if hit is None:
            sys.exit('no such group: ' + head)
        body, added = hit['x'].rstrip('\n'), list(hit.get('add') or [])
        for line in lines:
            mark = '• ' + line if not re.match(r'^https?://', line) else line
            if mark in body:
                continue
            body += '\n' + mark
            added.append(mark)
        if added != list(hit.get('add') or []):
            hit['add'] = added            # a phone that has the list already is only given these lines
            hit['x'] = body
            touched.append(head)

    n = re.search(r'-v(\d+)$', lst['key'])
    lst['key'] = (lst['key'][:n.start()] if n else lst['key']) + '-v%d' % ((int(n.group(1)) if n else 1) + 1)
    lst['base'] = base               # a phone that has this one is merged into, not replaced
    open(path, 'w', encoding='utf-8').write(
        src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:])
    print('key -> %s | changed: %s | untouched: %d' % (lst['key'], ', '.join(touched) or 'none', len(todos) - len(touched)))


if __name__ == '__main__':
    main()
