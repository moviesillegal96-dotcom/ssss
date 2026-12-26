# Crypto training grounds

A practice arena that teaches an AI to analyse crypto charts. It trades nothing real.

1. **Training:** the AI gets 10 real but anonymous charts and calls long, short or skip, with a stop, target and confidence.
   It is graded on what happened next, then rewrites its own **playbook** of up to 12 rules.
2. **Exam:** 20 charts from 2025 onward that training never touches. The AI takes them with and without the playbook, next to
   three simple strategies, with a range showing how much could be luck.
3. **Live charts:** copy the trained prompt (playbook plus exam evidence) into any AI chat.

"Training" here means improving the AI's written rules. It does not change the model's weights.

## Run it
Open `index.html` in a browser and use any chatbot by copy and paste. Asking Claude directly from the page only works
when the page is published as a claude.ai artifact with the `sample` and `db` capabilities.

## Files
- `engine.js`: dealing charts, prompts, grading, statistics (no page code)
- `index.html`: the page
- `data/`: 4h Binance spot candles, 8 USDT pairs, January 2021 to November 2026
- `fetch_data.py`: refreshes `data/` from Binance's public archive. New candles move the exam charts, so finish open exams first.
- `test.js`: `node test.js` checks grading by hand-worked examples, look-ahead, and that training and exams never overlap

## Limits
Entry is at the next candle's open, 0.15% cost per side, 7 days at most, 1% risk, no leverage. If a candle touches both stop
and target, the stop counts. Shorts ignore funding and borrowing fees. The 8 coins are ones that survived, which flatters
buying. Taking many exams and keeping the best one is also a way to be fooled by luck.
