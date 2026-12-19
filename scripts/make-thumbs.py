"""リール表紙（1080x1350）の表示用サムネイル 540px版を生成する。
一覧表示では原寸は過剰なため、srcset用に軽量版を用意する。原画像は変更しない。"""
import pathlib
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'reels'
for src in sorted(root.glob('*.jpg')):
    if src.stem.endswith('-540'):
        continue
    dst = root / f'{src.stem}-540.jpg'
    with Image.open(src) as im:
        if im.width <= 540:
            print(f'skip {src.name}: already {im.width}px')
            continue
        thumb = im.convert('RGB').resize((540, round(im.height * 540 / im.width)), Image.LANCZOS)
        thumb.save(dst, 'JPEG', quality=78, optimize=True, progressive=True)
    print(f'{src.name} {src.stat().st_size} -> {dst.name} {dst.stat().st_size}')
