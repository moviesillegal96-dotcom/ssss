#!/usr/bin/env python3
"""Download real 4-hour candles from Binance's public archive into data/<COIN>.js.

Usage: python3 fetch_data.py        (standard library only; re-run to refresh)
"""
import csv, datetime, hashlib, io, pathlib, urllib.error, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor

BASE = "https://s3-ap-northeast-1.amazonaws.com/data.binance.vision/data/spot/monthly/klines"
COINS = ["BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "LINK"]
START = (2021, 1)
STEP = 4 * 3600


def months():
    y, m = START
    today = datetime.datetime.now(datetime.timezone.utc)
    while (y, m) < (today.year, today.month):
        yield f"{y}-{m:02d}"
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)


def get(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if attempt == 3:
                raise
        except OSError:
            if attempt == 3:
                raise


def month_rows(job):
    coin, month = job
    url = f"{BASE}/{coin}USDT/4h/{coin}USDT-4h-{month}.zip"
    blob = get(url)
    if blob is None:
        print("missing", coin, month)
        return []
    want = get(url + ".CHECKSUM")
    if want and hashlib.sha256(blob).hexdigest() != want.decode().split()[0]:
        raise SystemExit(f"checksum mismatch: {coin} {month}")
    archive = zipfile.ZipFile(io.BytesIO(blob))
    rows = []
    for r in csv.reader(io.TextIOWrapper(archive.open(archive.namelist()[0]))):
        if not r[0].isdigit():
            continue
        t = int(r[0])
        t //= 1_000_000 if t > 10**14 else 1000  # files switched to microseconds in 2025
        rows.append([t] + [float(x) for x in r[1:5]] + [round(float(r[7]) / 1e6, 2)])
    return rows


def fetch_coin(coin):
    with ThreadPoolExecutor(8) as pool:
        rows = sorted(r for part in pool.map(month_rows, [(coin, m) for m in months()]) for r in part)
    # The game assumes evenly spaced candles, so refuse data with holes or impossible prices.
    for a, b in zip(rows, rows[1:]):
        if b[0] - a[0] != STEP:
            raise SystemExit(f"{coin}: gap or duplicate after {a[0]}")
    for t, o, h, l, c, v in rows:
        if not 0 < l <= min(o, c) <= max(o, c) <= h:
            raise SystemExit(f"{coin}: impossible candle at {t}")
    # Row: open, high, low, close, volume (million USDT). Row i opens at start + i * 4h.
    body = ",\n".join("[" + ",".join(f"{x:.7g}" for x in r[1:]) + "]" for r in rows)
    path = pathlib.Path(__file__).with_name("data") / f"{coin}.js"
    path.parent.mkdir(exist_ok=True)
    path.write_text(f"(globalThis.CANDLES ??= {{}}).{coin} = {{start: {rows[0][0]}, rows: [\n{body}\n]}};\n")
    print(coin, len(rows), "candles,", round(path.stat().st_size / 1e6, 2), "MB")


def main():
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch_coin, COINS))


if __name__ == "__main__":
    main()
