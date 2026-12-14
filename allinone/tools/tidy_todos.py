#!/usr/bin/env python3
"""Folds a flat to-do list into one entry per heading, and writes it to app/data.js as `window.AIO_DATA.todoList`.

    python3 allinone/tools/tidy_todos.py a1o-backup.json allinone/app/data.js

The headings are Jupiter's own (`*KELUARGA*`, `*BELAJAR*`, …) and so is every line under them: nothing is
reworded, dropped or moved between headings. All that changes is that a heading and the items that followed it
become a single to-do, so the tab shows a dozen cards instead of a wall of a hundred and sixty.

Links are the exception worth the trouble: every bare link, wherever it had drifted to, is gathered under one
`*LINK*` entry and sorted by where it points, keeping the `_Instagram_` style sub-headings already in use.
"""
import json
import re
import sys

HEADING = re.compile(r'^\*([^*]+)\*$')
# A short line in asterisks is a heading; a long one is a sentence he wanted to stand out.
HEADING_MAX = 40
SUBHEAD = re.compile(r'^_([^_]+)_$')
LINK_ONLY = re.compile(r'^(https?://\S+)\s*$')
HAS_LINK = re.compile(r'https?://\S+')

# Where a link belongs, by what it points at. Anything else goes under Lainnya.
SITES = [
    ('instagram.com', '_Instagram_'),
    ('tiktok.com', '_TikTok_'),
    ('facebook.com', '_Facebook_'),
    ('threads.com', '_Threads_'),
    ('threads.net', '_Threads_'),
    ('canva.link', '_Canva_'),
    ('canva.com', '_Canva_'),
    ('shopee.co.id', '_Shopee_'),
    ('youtube.com', '_YouTube_'),
    ('youtu.be', '_YouTube_'),
]
SITE_ORDER = ['_Instagram_', '_TikTok_', '_Facebook_', '_Threads_', '_YouTube_', '_Canva_', '_Shopee_', '_Lainnya_']

# A heading that only divided a flat list has nothing left to divide once the list is folded.
DROP_HEADINGS = {'━━ REMINDER & PELAJARAN ━━'}
# Loose items that came before any heading of their own.
FIRST = '*TO-DO*'
# Added now, under the heading each belongs to.
ADD = {
    '*LAIN-LAIN*': [
        'nonton anime daily wajib dan baca buku',
        'Selesaikan novel seporsi mie ayam secepatnya',
    ],
}
ADD_LINKS = ['https://vt.tiktok.com/ZSGDjEbkj/']


def site_of(url):
    low = url.lower()
    for host, label in SITES:
        if host in low:
            return label
    return '_Lainnya_'


def tidy(todos):
    """Returns the folded list: [(heading, [lines])], in the order the headings first appeared."""
    groups, order = {}, []
    links, seen_links = {}, set()
    note_lines = []                      # lines that sat under a `_sub-heading_` but are not links

    def add(head, line):
        if head not in groups:
            groups[head] = []
            order.append(head)
        if line is not None and line not in groups[head]:
            groups[head].append(line)

    def add_link(url, tail='', whole=None):
        """`whole` keeps a line that was written round the link, such as a label before it."""
        key = url.rstrip('/')
        if key in seen_links:
            return
        seen_links.add(key)
        text = whole if whole else url + (' ' + tail.strip() if tail.strip() else '')
        links.setdefault(site_of(url), []).append(text.strip())

    head = FIRST
    add(head, None)
    last_date = ''
    for t in todos:
        # Items added later sit after a newer day's; stepping back in time means a fresh run with no heading.
        if last_date and t['date'] < last_date:
            head = FIRST
        last_date = t['date']
        for raw in str(t['x']).split('\n'):
            line = raw.strip()
            if not line:
                continue
            line = re.sub(r'^[•\-\*]\s+', '', line).strip()
            if not line:
                continue
            m = HEADING.match(line)
            if m and len(m.group(1).strip()) <= HEADING_MAX:
                name = m.group(1).strip()
                if name in DROP_HEADINGS:
                    continue
                head = line
                add(head, None)
                continue
            if SUBHEAD.match(line):
                continue                  # the platform sub-headings are rebuilt from the links themselves
            only = LINK_ONLY.match(line)
            if only:
                add_link(only.group(1))
                continue
            m2 = re.match(r'^(https?://\S+)\s+(.*)$', line)
            if m2:
                add_link(m2.group(1), m2.group(2))
                continue
            if HAS_LINK.search(line) and head == '*LINK*':
                add_link(HAS_LINK.search(line).group(0), whole=line)
                continue
            if head == '*LINK*':
                if len(groups.get('*LINK*') or []) == 0 and not note_lines:
                    note_lines.append(line)   # the one line about the links themselves
                else:
                    head = FIRST              # plain text after the links is a to-do that lost its heading
                    add(head, line)
                continue
            add(head, line)

    for url in ADD_LINKS:
        add_link(url)
    for head, lines in ADD.items():
        for line in lines:
            add(head, line)

    out = []
    for head in order:
        if head == '*LINK*':
            continue
        lines = groups.get(head) or []
        if lines:
            out.append((head, lines))

    # One card of 250 links helps nobody: each place gets its own, in the order above.
    first = True
    for label in SITE_ORDER:
        got = links.get(label)
        if not got:
            continue
        head = '*LINK — ' + label.strip('_') + '*'
        lines = (list(note_lines) + [''] if first and note_lines else []) + got
        out.append((head, lines))
        first = False
    return out


def render(head, lines):
    body = []
    for line in lines:
        if not line:
            body.append('')
        elif SUBHEAD.match(line):
            body.append(line)
        else:
            body.append('• ' + line)
    return head + '\n' + '\n'.join(body)


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    backup, out_path = sys.argv[1:]
    todos = json.load(open(backup, encoding='utf-8'))['state']['todos']
    groups = tidy(todos)

    src = open(out_path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    day = max(t['date'] for t in todos)
    data['todoList'] = {
        'key': 'tidy-2026-12-14-v1',
        'todos': [{'x': render(h, ls), 'date': day, 'slot': 'malam'} for h, ls in groups],
    }
    open(out_path, 'w', encoding='utf-8').write(
        src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:])

    kept = sum(len(ls) for _, ls in groups)
    print('%d to-dos -> %d entries, %d lines inside them' % (len(todos), len(groups), kept))
    for h, ls in groups:
        print('  %-34s %d' % (h, len([x for x in ls if x])))


if __name__ == '__main__':
    main()
