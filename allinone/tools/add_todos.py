#!/usr/bin/env python3
"""Adds to-dos to app/data.js as `window.AIO_DATA.addTodos`.

    python3 allinone/tools/add_todos.py allinone/app/data.js

Each entry carries a key, so a phone takes it once and an update never repeats it or touches the to-dos already
there (see core.js). The wording is Jupiter's own, one line per message he sent.
"""
import json
import sys

TODOS = [
    # Jumat 4 Des, sore/malam — four errands that have nothing to do with each other, so four to-dos
    ('d1204-1', '2026-12-04', 'malam', 'Passport jan lupa ambil ntr'),
    ('d1204-2', '2026-12-04', 'malam', 'Beresin list ditodo'),
    ('d1204-3', '2026-12-04', 'malam', 'Beli roscik 1 naik mtr aja bw tas selempang'),
    ('d1204-4', '2026-12-04', 'malam', 'Sholat'),
    # Sabtu 5 Des — one agenda, so one to-do with its own lines
    ('d1205-all', '2026-12-05', 'pagi', """*Berangkat jam 6 an*
• bawa laptop baju ganti charger dompet deo parfum ditas sikat gigi shaver
• Ga usah shave sikat gigi aja
• Tws pb jg
• Bawa mouse jg
• belajar dah disono buat remed bawa buku tulis sama pulpen
• Disana belajsr buat remed dan buat komunikasi
• nanti foto2 aja disana up ig gitu ya kan"""),
    # Senin 7 Des — the other agenda
    ('d1207-all', '2026-12-07', 'pagi', """*Halau lawan arah ikut maliq*
• videoin seru seruan pake baju tired/pink
• Bawa baju ganti
• Ajak yg lain kali yak
• Pake helm jitsu aja dan masker yg lucu itu"""),
    # Rabu 17 Des -- dua link yang dikirim Jupiter. Semua barisnya link, jadi masuk kategori Link sendiri.
    ('d1217-link', '2026-12-17', 'malam', """https://www.facebook.com/share/r/1D3Lna6eeM/
https://www.instagram.com/p/DhAa4VREp8h/?img_index=5&hvrq=Y25uNDh4a2loZ2l6"""),
]

# The single to-dos 2.2.5 shipped for those two agendas: they step aside for the grouped ones above.
DROP_KEY = 'drop-2026-12-04-v1'
DROP = [
    ('2026-12-05', 'pagi', 'Bsk pagi berangkat jam 6 an bawa laptop baju ganti charger dompet deo parfum ditas sikat gigi shaver'),
    ('2026-12-05', 'pagi', 'Ga usah shave sikat gigi aja'),
    ('2026-12-05', 'pagi', 'Tws pb jg'),
    ('2026-12-05', 'pagi', 'Bawa mouse jg'),
    ('2026-12-05', 'pagi', 'belajar dah disono buat remed bawa buku tulis sama pulpen'),
    ('2026-12-05', 'pagi', 'Disana belajsr buat remed dan buat komunikasi'),
    ('2026-12-05', 'pagi', 'nanti foto2 aja disana up ig gitu ya kan'),
    ('2026-12-07', 'pagi', 'Bawa baju ganti'),
    ('2026-12-07', 'pagi', 'Halau lawan arah ikut maliq videoin seru seruan pake baju tired/pink'),
    ('2026-12-07', 'pagi', 'Ajak yg lain kali yak'),
    ('2026-12-07', 'pagi', 'Pake helm jitsu aja dan masker yg lucu itu'),
]



def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    # The per-message to-dos of the first round are dropped from the file; a phone that took them is told
    # to let them go through dropTodos, so the grouped ones are not a second copy.
    gone = {k for k, _, _ in [(x[0], x[1], x[2]) for x in DROP]}
    old = [t for t in data.get('addTodos', []) if not any(t['date'] == d and t['slot'] == sl and t['x'] == x for d, sl, x in DROP)]
    have = {t['key'] for t in old}
    add = [{'key': k, 'date': d, 'slot': s, 'x': x} for k, d, s, x in TODOS if k not in have]
    data['addTodos'] = old + add
    data['dropTodos'] = {'key': DROP_KEY, 'todos': [{'date': d, 'slot': s, 'x': x} for d, s, x in DROP]}
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d new to-dos (%d already there) -> %s' % (len(add), len(TODOS) - len(add), path))


if __name__ == '__main__':
    main()
