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
    {
        'k': 'improve-v1', 'f': 'Prinsip', 'col': '',
        't': 'Self Improvement Plan',
        'x': """*1. Lazy / low commitment*
• Start with just 5 minutes. Tell yourself "only 5 minutes", because starting is the hardest part.
• Make only 1-3 commitments a day, written down, and finish them before taking on new ones.
• Before you say "yes" to something, ask yourself: "Will I really do this?" If not, say no from the start.

*2. Running from responsibility*
• When you mess up, say "my fault" first and don't make excuses.
• Don't ghost people. If you can't do something, tell them early: "Sorry, I can't, but I can do ___."
• Handle the thing you're most avoiding first thing in the morning, before you open games or social media.

*3. Harassing jokes / laughing at people's skin color*
• Don't laugh. Just stay flat-faced, because laughing tells people the joke is okay.
• Change the topic, or say it short: "Not funny, bro."
• Before joking, check: "Would I say this if that person, or their family, were standing right here?" If not, don't say it.
• Stop sharing or reposting memes like that.

*4. More empathy*
• When someone tells you about a problem, listen first and don't cut in with your own story.
• Ask "how are you doing?", then follow up: "and then what happened?"
• Before reacting, think for 3 seconds: "What does this feel like from their side?"

*Rule:* Don't try to fix all 4 at once. Pick one this week (#3 is the easiest to start with: just stop laughing), then add the next one.""",
    },
    {
        'k': 'gentleman-v1', 'f': 'Prinsip', 'col': '',
        't': 'How to Be a Gentleman',
        'x': """_A simple guide for Jupiter: strong in what you do, gentle in how you treat people._

*Golden rule: Be strong in what you do. Be gentle in how you treat people.*

*1. Respect: the core*
• Treat everyone the same, whether it's a friend, a teacher, a waiter, or someone you don't like.
• Don't rate girls by their looks or talk about them like objects, even as a joke with the boys.
• Respect "no" right away, without pushing or sulking.
• Keep secrets people trust you with. Never screenshot private chats to mock someone.

*2. Words & communication*
• Listen more than you talk. Ask follow-up questions and remember small details.
• Say "please", "thank you" and "sorry" and mean them.
• Don't interrupt, and put your phone down when someone is talking to you.
• Joke and tease without humiliating anyone. If someone gets hurt, apologize.
• Think before you text, especially when you're angry.

*3. Character & maturity*
• Do what you say you'll do. Being reliable matters more than looking cool.
• Admit your mistakes fast. "My bad, I was wrong" shows strength, not weakness.
• Stay calm under pressure. Don't rage at games, people, or small problems.
• Have your own goals, like school, the gym, saving money, or skills, and work on them quietly.
• Defend people who get bullied or left out. Don't join in.

*4. Kindness & care*
• Notice when someone seems off and ask, "You okay?"
• Help without being asked, like holding the door, carrying things, or sharing notes.
• Be generous with credit. Praise others in public and correct them in private.
• Be kind to your family, especially your mom. How you treat home shows who you are.

*5. Grooming & style*
• Keep clean skin and nails, and shower daily.
• Get a haircut regularly so it always looks fresh.
• Wear light, nice-smelling perfume or deodorant. One or two sprays is enough.
• Choose simple, well-fitted clothes like a plain tee, a clean jacket, and clean shoes. Clean beats flashy.
• Stand up straight and make eye contact.

*6. Manners in public*
• Be on time. If you'll be late, tell people early.
• Hold doors, let others go first, and give your seat to older people.
• Keep your voice down in public places, and don't litter.
• Pay back money and items you borrow, like Genta's novels, on time.

*7. Balance: the "male gaze + female gaze" mix*
*Keep:* confidence, discipline, fitness, your hobbies (cars, sim racing, games), and a protective attitude.
*Add:* softness, patience, emotional openness, good taste, and respect.
Being gentle doesn't mean being weak. The best gentlemen are strong and still kind.

*Daily checklist*
[] Was polite to everyone today (even when annoyed)
[] Listened properly to at least one person
[] Kept every promise I made
[] Clean, groomed, and dressed neatly
[] Did one kind thing without being asked
[] Worked on my own goals (study / gym / money)

_"Manners maketh man." Looks get attention, but character keeps respect._""",
    },
    {
        'k': 'tofix-v1', 'f': 'Prinsip', 'col': '',
        't': 'Things to Fix',
        'x': """_28 November 2026_

*The one thing you keep avoiding: subtraction*
Saying no and cutting things. Choosing one path in a way that closes others. You won't delete a file, shorten a note or drop a hobby, and you keep the backup university next to the dream one. Each of those choices is reasonable on its own. Together, they mean your time and attention never get concentrated anywhere.

*Note:* keeping UI as a backup is smart, so don't drop it. The real problem is where your time goes, not which options you keep on paper.

*What subtraction means in practice*
• *Each week, decide what you won't do,* not just what you will.
• *Give 80% of your free time to 2 things.* For example, studying and earning.
• *Cap or pause the rest.* Sim racing on weekends only, MLBB occasionally, and no new A1O redesigns for now.
• *Let small things go.* A note doesn't have to be perfect, and not every file needs sorting today.

*Everything to fix (ranked)*
• 1. *Cut things.* Pick 2 priorities and freeze or cap the rest.
• 2. *Make an earning plan.* You need about 3.3 jt a month. Choose one way to earn and start this month.
• 3. *Organize less, do more.* No new tracker or app redesigns until the studying and earning are happening.
• 4. *Drop perfectionism.* Good enough and done beats perfect and pending.
• 5. *Stop spreading thin.* Sim racing on weekends only, MLBB occasionally.
• 6. *Try before you check.* Attempt each problem first, then look at the worked solution.
• 7. *Fix the fitness focus.* Diet and daily movement first, then lifting.
• 8. *Build an MIT "spike."* Grades, IELTS/SAT, and one standout thing you're clearly great at.
• 9. *Test the sleep plan.* Try 19:30 sleep and morning study for 2 weeks.

*Start with #1 and #2 only this month.* This week: name 2 things to pause until Comifuro.""",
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
    data['noteSeed'] = {'key': 'notes-2026-12-17-v8', 'folders': FOLDERS, 'notes': NOTES,
                        'uncol': [{'k': 'improve-v1', 'was': 'green'},
                                  {'k': 'gentleman-v1', 'was': 'blue'},
                                  {'k': 'tofix-v1', 'was': 'red'}]}
    out = src[:src.index(pre)] + pre + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + src[i + end:]
    open(path, 'w', encoding='utf-8').write(out)
    print('%d notes in %d folders -> %s' % (len(NOTES), len(FOLDERS), path))


if __name__ == '__main__':
    main()
