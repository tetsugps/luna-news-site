#!/usr/bin/env python3
"""リール表紙のサムネイル（幅540px）を assets/reels-thumb/ に生成する。

一覧・カード表示は原寸1080x1350（平均約230KB）では重いため、表示用に
縮小版を使う。新しい表紙を追加したら再実行すること（既存分は上書き）。
依存: Pillow（pip install Pillow）。記事ページの表紙は原寸のまま。
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "reels"
DST = ROOT / "assets" / "reels-thumb"
WIDTH = 540

def main() -> None:
    DST.mkdir(parents=True, exist_ok=True)
    total_src = total_dst = count = 0
    for src in sorted(SRC.glob("*.jpg")):
        dst = DST / src.name
        with Image.open(src) as im:
            im = im.convert("RGB")
            if im.width > WIDTH:
                im = im.resize((WIDTH, round(im.height * WIDTH / im.width)),
                               Image.LANCZOS)
            im.save(dst, "JPEG", quality=78, optimize=True, progressive=True)
        total_src += src.stat().st_size
        total_dst += dst.stat().st_size
        count += 1
    print(f"{count} thumbs: {total_src/1e6:.1f}MB -> {total_dst/1e6:.1f}MB "
          f"({100*(1-total_dst/max(total_src,1)):.0f}% smaller)")

if __name__ == "__main__":
    main()
