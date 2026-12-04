#!/usr/bin/env python3
"""Adds to-dos to app/data.js as `window.AIO_DATA.addTodos`.

    python3 allinone/tools/add_todos.py allinone/app/data.js

Each entry carries a key, so a phone takes it once and an update never repeats it or touches the to-dos already
there (see core.js). The wording is Jupiter's own, one line per message he sent.
"""
import json
import sys

TODOS = [
    # Jumat 4 Des, sore/malam
    ('d1204-1', '2026-12-04', 'malam', 'Passport jan lupa ambil ntr'),
    ('d1204-2', '2026-12-04', 'malam', 'Beresin list ditodo'),
    ('d1204-3', '2026-12-04', 'malam', 'Beli roscik 1 naik mtr aja bw tas selempang'),
    ('d1204-4', '2026-12-04', 'malam', 'Sholat'),
    # Sabtu 5 Des, pagi
    ('d1205-1', '2026-12-05', 'pagi', 'Bsk pagi berangkat jam 6 an bawa laptop baju ganti charger dompet deo parfum ditas sikat gigi shaver'),
    ('d1205-2', '2026-12-05', 'pagi', 'Ga usah shave sikat gigi aja'),
    ('d1205-3', '2026-12-05', 'pagi', 'Tws pb jg'),
    ('d1205-4', '2026-12-05', 'pagi', 'Bawa mouse jg'),
    ('d1205-5', '2026-12-05', 'pagi', 'belajar dah disono buat remed bawa buku tulis sama pulpen'),
    ('d1205-6', '2026-12-05', 'pagi', 'Disana belajsr buat remed dan buat komunikasi'),
    ('d1205-7', '2026-12-05', 'pagi', 'nanti foto2 aja disana up ig gitu ya kan'),
    # Senin 7 Des
    ('d1207-1', '2026-12-07', 'pagi', 'Bawa baju ganti'),
    ('d1207-2', '2026-12-07', 'pagi', 'Halau lawan arah ikut maliq videoin seru seruan pake baju tired/pink'),
    ('d1207-3', '2026-12-07', 'pagi', 'Ajak yg lain kali yak'),
    ('d1207-4', '2026-12-07', 'pagi', 'Pake helm jitsu aja dan masker yg lucu itu'),
]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    have = {t['key'] for t in data.get('addTodos', [])}
    add = [{'key': k, 'date': d, 'slot': s, 'x': x} for k, d, s, x in TODOS if k not in have]
    data['addTodos'] = data.get('addTodos', []) + add
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d new to-dos (%d already there) -> %s' % (len(add), len(TODOS) - len(add), path))


if __name__ == '__main__':
    main()
