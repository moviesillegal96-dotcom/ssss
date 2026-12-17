#!/usr/bin/env python3
"""Writes the notes A1O ships with into app/data.js as `window.AIO_DATA.noteSeed`.

Nothing here is pinned or put on Hari ini: that is the user's own choice to make in the app.

    python3 allinone/tools/note_seed.py allinone/app/data.js

The wording is Jupiter's own, from the notes he sent; this only files each one under a folder and marks which lines
are tick-boxes. Every note carries a key, so a phone that already took it is not given it twice (see core.js).
"""
import json
import sys

FOLDERS = ['Harian', 'Sekolah', 'Uang', 'Prinsip', 'A1O']

NOTES = [
    {
        'k': 'pagi-v1', 'f': 'Harian', 'col': 'blue', 'day': 1,
        't': 'Pagi: siap-siap & berangkat',
        'x': """*Mandi & Siap-siap*
[] Cuci rambut, shave, sikat gigi + lidah
[] Deodorant (tunggu kering br pk baju) & parfum
[] Baju, celana, baju putih/hitam, kaos kaki

*Barang Bawaan*
[] *Tws (WAJIB)*
[] Powerbank, gimbal, speaker
[] Botol minum, tissue 10 lembar
[] Telor rebus 3
[] Laptop + charger

*Sebelum Berangkat*
[] Sholat subuh
[] Setel intercom & nyalain voice record
[] Doa sblm jln

*Di Jalan*
[] Enjoy, jangan ngebut (cm beda 3-5 menit; beberapa tempat blh)
[] *Creatine & vitamin*
[] *Catatan → minta claude organize & masukin planner*""",
    },
    {
        'k': 'disekolah-v1', 'f': 'Sekolah', 'col': 'yellow',
        't': 'Di sekolah',
        'x': """*NEVER TALK ABOUT UR SELF, TALK ABOUT THEM. LEARN HOW*

*2S: Salam & Senyum, siapapun dimanapun*

*Catet yang penting aja / copy punya temen*

*Force the word thank you out ur mouth*

*Catatan sklh langsung taro kalender/catatan, jangan nunggu balik*

*Link langsung kirim ke grup catatan*""",
        'px': """*2S: Salam & Senyum, siapapun dimanapun*

*NEVER TALK ABOUT UR SELF, TALK ABOUT THEM. LEARN HOW*

*Force the word thank you out ur mouth*

*Catet yang penting aja / copy punya temen*

*Catatan sklh langsung taro kalender/catatan, jangan nunggu balik*

*Link langsung kirim ke grup catatan*""",
    },
    {
        'k': 'ingat-v1', 'f': 'Prinsip', 'col': 'pink',
        't': 'Ingat',
        'x': """*Sering2 peluk mama&enih Jgn kesel2 sm mama.*

*belajar for you'r future.*

*focus on school and ur life.*

*NEVER TALK ABOUT UR SELF, TALK ABOUT THEM CONNECT AND ASK QUESTIONS FROM WHAT THEY TELL YOU.*

*dont post everything you got bro just be mysterious or smth like before cf*""",
        'px': """*Sering2 peluk mama & enih. Jgn kesel2 sm mama.*

*belajar for you'r future.*

*focus on school and ur life.*

*NEVER TALK ABOUT UR SELF, TALK ABOUT THEM CONNECT AND ASK QUESTIONS FROM WHAT THEY TELL YOU.*""",
    },
    {
        'k': 'today-v1', 'f': 'Harian', 'col': 'green',
        't': 'TODAY',
        'x': """[] Belajar sejarah dan kimia
[] backup foto, vid, audio d kamera dn hp
[] Baca buku
[] anime 2 episode
[] Tonton dan download timothy
[] sleep 8 hour is a must and actually pay attention in class.""",
    },
    {
        'k': 'besok-v1', 'f': 'Harian', 'col': 'orange',
        't': 'Besok & Rabu',
        'x': """[] Bsk bw mbl terus ajak aya athiya genta ahsan ke rumah ryu kalo dia blm masuk kalau udah masuk ya anterin aja balik ke rumahnya bareng dah yg mau bareng
[] rabu hrs bw mobil sekalian anter aja yg mau dianter jgn pake muka netral
[] Gym pull/push besok
*selesai gym beres2 mandi sholat makan nanti aja tidur 8 jam bangun sung makan abis tu belajar*
[] Jgn post ig & chat dia kecuali ga penting""",
        'px': """[] Bsk bw mbl terus ajak aya athiya genta ahsan ke rumah ryu kalo dia blm masuk kalau udah masuk ya anterin aja balik ke rumahnya bareng dah yg mau bareng
[] rabu hrs bw mobil sekalian anter aja yg mau dianter jgn pake muka netral
[] Gym pull/push besok
[] Jgn post ig & chat dia kecuali ga penting

*selesai gym beres2 mandi sholat makan nanti aja tidur 8 jam bangun sung makan abis tu belajar*""",
    },
    {
        'k': 'asas-v1', 'f': 'Sekolah', 'col': 'purple',
        't': 'ASAS',
        'x': """[] Selama ASAS foto sebanyak-banyaknya pake kamera untuk kenangan.
[] Foto2 d kamera pindahin dan hapus dari kamera yg private
[] Take a pic of them""",
    },
    {
        'k': 'monitor-v1', 'f': 'Uang', 'col': 'green',
        't': 'Monitor buat belajar',
        'x': """• 1310k/2.345k ini bisa dikit2
• 501/2500k
• Tiap bulan 500 buat bayar, dari affiliate pake buat bayar ini dulu
• dari papih pake buat nambah bayar ini mau jajan di sekolah 1x/week
• Jajan bulanan naik dlu ke 800 nanti kalo cicilan emas mama udh lunas baru 1 jt or mama sisain 500 buat ka luthfi kan nah ya itu pas dah 1 jt
• Affiliate masukin crypto semua jgn d ambil sepeser pun""",
    },
    {
        'k': 'hutang-v1', 'f': 'Uang', 'col': 'red',
        't': 'Hutang',
        'x': """Hutang dulu secepatnya 3 jt lagi tu POKOKNYA CEPETAN""",
    },
    {
        'k': 'a1o-v1', 'f': 'A1O', 'col': '',
        't': 'Ide A1O',
        'x': """[] Kurangin bgt buka wa, use the app instead
[x] Put all of these in the app just as a private section or smth
[x] Find referensi so when i open the app it will appear in dashboard as soon as i open the app
[x] what about pdf files etc? use a link from claude?

*Catatan ini ada di tab Catatan. Yang mau ditaro di Hari ini: buka catatannya → ⋮ → Tampilin di Hari ini.*
*File PDF: pencet 📎 di catatan (aplikasi Android), atau tempel link Drive / Claude di isinya.*
*Mau dikunci: pasang PIN di Lainnya › Keamanan, terus ⋮ → Kunci catatan.*""",
    },
]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    src = open(path, encoding='utf-8').read()
    pre = 'window.AIO_DATA = '
    i = src.index(pre) + len(pre)
    data, end = json.JSONDecoder().raw_decode(src[i:])
    data['noteSeed'] = {'key': 'notes-2026-12-17-v10', 'folders': FOLDERS, 'notes': NOTES,
                        'drop': ['improve-v1', 'gentleman-v1', 'tofix-v1'],
                        # Every note any earlier build shipped. A phone that already took one of those sets has
                        # been offered all of them, so the ones it no longer has were deleted on purpose.
                        'was': ['pagi-v1', 'disekolah-v1', 'ingat-v1', 'today-v1', 'besok-v1', 'asas-v1',
                                'monitor-v1', 'hutang-v1', 'a1o-v1',
                                'improve-v1', 'gentleman-v1', 'tofix-v1']}
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d notes in %d folders -> %s' % (len(NOTES), len(FOLDERS), path))


if __name__ == '__main__':
    main()
