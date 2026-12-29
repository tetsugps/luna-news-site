#!/usr/bin/env python3
"""LUNA NEWS: deterministic article generator for posted reels (no AI / no LLM).

Builds a reel-article entry ONLY from text the reel pipeline already recorded in the
reel's metadata JSON (title, narration, fact_reference, source_articles) and copies the
Instagram cover. It never invents facts and never calls an AI service.

Normal mode:  python scripts/auto-article.py --workspace <video repo>
  -> runs scripts/reel-candidates.py (read-only Instagram check), appends new entries to
     reel-articles.mjs, copies covers to assets/reels/ and thumbs to assets/reels-thumb/.
Test mode:    --content-id <cid>=<shortcode> [...]  (skips the API; publishedAt from logs)
Dry run:      --out-dir <dir>  writes entries + images there and leaves the repo untouched.
Prints one JSON summary line at the end: {"added":[...],"skipped":[...]}.
"""
import argparse, json, re, shutil, subprocess, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')
JST = timezone(timedelta(hours=9))
SITE_DEFAULT = Path(__file__).resolve().parents[1]
WS_DEFAULT = Path(r'C:\Users\imaga\Documents\Codex\動画生成+SNS投稿\comfyui-video-sns-automation-news')
CATEGORIES = ['国際情勢', 'スポーツ', '経済', '環境・科学', 'テクノロジー', '教育']
SLOT_JA = {'morning': '朝', 'midday': '昼', 'evening': '夕方', 'night': '夜'}
# Reels posted before this JST date were left to editors on purpose (many were held as unverified).
AUTO_SINCE = '2026-12-29'
FFMPEG_CANDIDATES = [r'C:\Users\imaga\scoop\shims\ffmpeg.exe', 'ffmpeg']

def log(msg):
    print(f'[auto-article] {msg}', file=sys.stderr)

def jst(iso):
    return datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(JST)

def ja_date(d):
    return f'{d.year}年{d.month}月{d.day}日'

def sentence(s):
    s = re.sub(r'\s+', ' ', (s or '').strip()).replace('%', '％')
    if not s:
        return ''
    return s if re.search(r'[。！？」]$', s) else s + '。'

def slugify(text, suffix):
    t = (text or '').lower().replace('’', '').replace("'", '')
    words = [w for w in re.split(r'[^a-z0-9]+', t) if w]
    if len(words) < 3:
        return None
    return '-'.join(words[:9]) + '-' + suffix

def existing(site):
    text = ''
    for f in ('reel-articles.mjs', 'content.mjs'):
        p = site / f
        if p.exists():
            text += p.read_text(encoding='utf-8')
    return (set(re.findall(r'"slug":\s*"([^"]+)"', text)),
            set(re.findall(r'"contentId":\s*"([^"]+)"', text)),
            set(re.findall(r'"id":\s*"([A-Za-z0-9_-]{6,})"', text)))

def find_meta(ws, cid):
    hits = sorted((ws / 'pipelines/ai-influencer/output/ready_to_post').glob(f'*/*{cid}.json'))
    return hits[-1] if hits else None

def find_published_at(ws, cid):
    for f in sorted((ws / 'logs/social-publishing').glob('*.jsonl'), reverse=True):
        for line in f.read_text(encoding='utf-8-sig').splitlines():
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if (row.get('platform') == 'instagram' and row.get('status') == 'published'
                    and row.get('mediaType') == 'REELS' and cid in str(row.get('videoPath', ''))):
                return row['at']
    return None

def make_cover(meta_file, meta, out):
    cover = meta_file.with_name(meta_file.stem + '-instagram-cover.jpg')
    if cover.exists():
        shutil.copyfile(cover, out)
        return 'instagram-cover'
    video = meta_file.with_name(meta.get('media_file') or (meta_file.stem + '.mp4'))
    if not video.exists():
        return None
    for ff in FFMPEG_CANDIDATES:
        try:
            r = subprocess.run([ff, '-y', '-loglevel', 'error', '-ss', '1', '-i', str(video), '-frames:v', '1',
                                '-vf', 'scale=1080:1350:force_original_aspect_ratio=increase,crop=1080:1350',
                                '-q:v', '3', str(out)], capture_output=True, timeout=120)
            if r.returncode == 0 and out.exists():
                return 'ffmpeg-frame'
        except (OSError, subprocess.SubprocessError):
            continue
    return None

def make_thumb(src, dst):
    from PIL import Image  # same parameters as scripts/make-thumbs.py
    with Image.open(src) as im:
        im = im.convert('RGB')
        if im.width > 540:
            im = im.resize((540, round(im.height * 540 / im.width)), Image.LANCZOS)
        im.save(dst, 'JPEG', quality=78, optimize=True, progressive=True)

def build_entry(meta, shortcode, published_at, slugs, today):
    pub = jst(published_at)
    reel_date = pub.strftime('%Y-%m-%d')
    sched = (meta.get('scheduled_publication') or {}).get('slot')
    slot = SLOT_JA.get(sched) or ('朝' if pub.hour < 11 else '昼' if pub.hour < 15 else '夕方' if pub.hour < 19 else '夜')
    title = (meta.get('episode_title') or (meta.get('platform_posts', {}).get('youtube_shorts', {}) or {}).get('title') or '').strip()
    narr = meta.get('narration') or {}
    lines = [s.get('text', '') for s in (narr.get('segments') or [])] or (narr.get('text') or '').splitlines()
    lines = [sentence(x) for x in lines if x and x.strip()]
    fr = meta.get('fact_reference') or {}
    fact = sentence(fr.get('fact'))
    if not title or not (lines or fact):
        return None, 'no_text'
    src_articles = list(meta.get('source_articles') or [])
    for j in ((meta.get('japanese_coverage') or {}).get('articles') or []):
        if isinstance(j, dict) and j.get('url'):
            src_articles.append(j)
    sources, src_desc, seen = [], [], set()
    for s in src_articles:
        url = (s.get('url') or '').strip()
        if not re.match(r'^https://[\x21-\x7e]+$', url) or url in seen:
            continue
        seen.add(url)
        pubr = (s.get('publisher') or s.get('domain') or '報道').strip()
        head = (s.get('headline') or s.get('title') or '').strip()
        when = ''
        if s.get('published_at'):
            try:
                t = jst(s['published_at'])
                when = ja_date(t)
                src_desc.append(f'{pubr}「{head}」（{ja_date(t)}{t.hour}時{t.minute}分・日本時間）' if head else f'{pubr}（{when}）')
            except ValueError:
                src_desc.append(f'{pubr}「{head}」' if head else pubr)
        else:
            src_desc.append(f'{pubr}「{head}」' if head else pubr)
        sources.append({'name': f'{pubr}｜{head}' + (f'（{when}）' if when else '') if head else pubr + (f'（{when}）' if when else ''), 'url': url})
    if not sources:
        m = re.search(r'https://[\x21-\x7e]+', str(fr.get('source') or meta.get('source_url') or ''))
        if m:
            sources.append({'name': (str(fr.get('source')).split(':')[0].strip() or '報道') + '（リール制作時の記録）', 'url': m.group(0)})
    no_sources = not sources
    if no_sources:
        sources.append({'name': 'LUNA NEWSのリール（Instagram・出典の記録なし）', 'url': f'https://www.instagram.com/reel/{shortcode}/'})
    # points: narration sentences, then fact, then source headlines
    points = list(dict.fromkeys(lines + ([fact] if fact else [])))
    for d in src_desc:
        if len(points) >= 3:
            break
        points.append(sentence(f'参照した報道：{d}'))
    if len(points) < 3:
        return None, 'too_little_text'
    points = points[:4]
    m, d = pub.month, pub.day
    narr_text = ''.join(lines) if lines else fact
    sections = [
        ['動画で伝えた内容', f'{m}月{d}日{slot}のリール「{title}」では、次のように伝えました。{narr_text}'],
        ['制作時に記録した要点', f'リールの制作時には、報道の要点を次のように記録しています。{fact}' if fact
            else 'リールの制作時に、報道の要点の記録はありませんでした。動画の内容は上の項目のとおりです。'],
        ['参照した報道', (f'このリールは、次の報道をもとに作られました。{"、".join(src_desc)}。' if src_desc
            else ('このリールの制作時に記録された出典は、下の出典欄のとおりです。' if not no_sources
                  else 'このリールには出典の記録がありません。内容は公式発表や報道で確認してください。'))
            + '出典欄のリンクは、制作時に記録したGoogleニュース経由のURLです。'],
        ['この記事について', 'この記事は、リールの制作時に記録された台本と出典情報をもとに、自動でまとめたものです。'
            '編集部による一次資料の読み直しや追加の取材は行っていません。日時、人名、数字などの詳しい内容は、出典の元記事で確認してください。'],
    ]
    if not any('news.google.com' in s['url'] for s in sources):
        sections[2][1] = sections[2][1].replace('出典欄のリンクは、制作時に記録したGoogleニュース経由のURLです。', '')
    prefix = f'{m}月{d}日{slot}のリールから。'
    desc = prefix + (fact or lines[0])
    if len(desc) > 160:
        desc = prefix + lines[0] if lines and len(prefix + lines[0]) <= 160 else prefix + '動画の内容と、制作時に参照した報道をまとめました。'
    if len(desc) < 30:
        desc += '動画の内容と、制作時に参照した報道をまとめました。'
    category = meta.get('theme') if meta.get('theme') in CATEGORIES else '国際情勢'
    en_head = next((s.get('headline') for s in src_articles if re.search(r'[A-Za-z]{3}', s.get('headline') or '')), '')
    slug = slugify(en_head, reel_date) or f'luna-reel-{reel_date}-{sched or "slot"}-{meta["content_id"][:8]}'
    base, n = slug, 2
    while slug in slugs:
        slug = f'{base}-{n}'; n += 1
    dates = sorted({jst(s['published_at']).date() for s in src_articles if s.get('published_at')})
    source_date = ('出典の報道：' + ja_date(dates[0]) + ('' if len(dates) == 1 else f'〜{dates[-1].month}月{dates[-1].day}日')) if dates else f'リール公開：{ja_date(pub)}'
    body = ''.join(s[1] for s in sections) + ''.join(points)
    entry = {
        'type': 'リールの詳しい解説', 'motif': 'world', 'published': today,
        'read': '1分' if len(body) < 600 else '2分',
        'slug': slug, 'category': category, 'title': title.replace('%', '％'), 'description': desc,
        'sourceDate': source_date,
        'reel': {'id': shortcode, 'title': title, 'date': reel_date, 'slot': slot, 'contentId': meta['content_id']},
        'points': points, 'sections': sections,
        'caveat': f'自動作成：{ja_date(datetime.now(JST))}。リールの制作時に記録された台本と出典情報だけで構成しています（AIによる文章生成や追加取材はしていません）。',
        'sources': sources,
        'autoGenerated': True,
    }
    return pct(entry), None

def pct(o):
    # site rule: no half-width % after a digit anywhere in article text
    if isinstance(o, str):
        return o if o.startswith('https://') else o.replace('%', '％')
    if isinstance(o, list):
        return [pct(x) for x in o]
    if isinstance(o, dict):
        return {k: pct(v) for k, v in o.items()}
    return o

def append_entries(site, entries):
    p = site / 'reel-articles.mjs'
    text = p.read_text(encoding='utf-8')
    k = text.rstrip().rfind('];')
    if k < 0:
        raise RuntimeError('reel-articles.mjs: closing ]; not found')
    head, tail = text[:k].rstrip(), text[k:]
    add = ''.join(',\n' + json.dumps(e, ensure_ascii=False, indent=2) for e in entries)
    p.write_text(head + add + '\n' + tail, encoding='utf-8')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', type=Path, default=SITE_DEFAULT)
    ap.add_argument('--workspace', type=Path, default=WS_DEFAULT)
    ap.add_argument('--content-id', action='append', default=[], help='test mode: <contentId>=<shortcode>')
    ap.add_argument('--out-dir', type=Path, help='dry run: write here, do not touch the repo')
    ap.add_argument('--force', action='store_true', help='allow contentIds already on the site (test only)')
    ap.add_argument('--since', default=AUTO_SINCE, help='only reels posted on/after this JST date (older backlog is left for editorial review)')
    ap.add_argument('--max', type=int, default=4, help='max articles per run (flood guard)')
    a = ap.parse_args()
    site, ws = a.site.resolve(), a.workspace.resolve()
    today = datetime.now(JST).strftime('%Y-%m-%d')
    slugs, known_cids, known_ids = existing(site)
    todo, skipped, added = [], [], []
    if a.content_id:
        for spec in a.content_id:
            cid, _, sc = spec.partition('=')
            todo.append({'contentId': cid, 'shortcode': sc, 'metadata': find_meta(ws, cid), 'publishedAt': find_published_at(ws, cid)})
    else:
        r = subprocess.run([sys.executable, str(site / 'scripts/reel-candidates.py'), '--workspace', str(ws), '--since', a.since],
                           capture_output=True, text=True, encoding='utf-8', timeout=600)
        try:
            res = json.loads(r.stdout)
        except ValueError:
            log(f'reel-candidates output not JSON (rc={r.returncode}): {r.stdout[:300]} {r.stderr[:300]}')
            sys.exit(3)
        if r.returncode != 0 or res.get('status') == 'unconfirmed':
            log(f'reel-candidates failed: {res}')
            sys.exit(3)
        for s in res.get('skipped', []):
            skipped.append({**s, 'stage': 'reel-candidates'})
        for c in res.get('candidates', []):
            m = re.search(r'/(?:reel|p)/([A-Za-z0-9_-]+)', c.get('permalink') or '')
            if c.get('holdReasons'):
                log(f"{c['contentId']}: candidate hold reasons {c['holdReasons']} (handled here: cover via ffmpeg, sources optional)")
            todo.append({'contentId': c['contentId'], 'shortcode': m.group(1) if m else '',
                         'metadata': Path(c['metadata']), 'publishedAt': c.get('publishedAt')})
    out_root = a.out_dir.resolve() if a.out_dir else site
    (out_root / 'assets/reels').mkdir(parents=True, exist_ok=True)
    (out_root / 'assets/reels-thumb').mkdir(parents=True, exist_ok=True)
    entries = []
    for t in todo:
        cid, sc = t['contentId'], t['shortcode']
        if not a.content_id and t['publishedAt'] and jst(t['publishedAt']).strftime('%Y-%m-%d') < a.since:
            skipped.append({'contentId': cid, 'reason': 'before_auto_since'}); continue
        if len(entries) >= a.max:
            skipped.append({'contentId': cid, 'reason': 'over_run_limit_next_run'}); continue
        if not a.force and (cid in known_cids or sc in known_ids):
            skipped.append({'contentId': cid, 'reason': 'already_on_site'}); continue
        if not re.match(r'^[A-Za-z0-9_-]+$', sc or ''):
            skipped.append({'contentId': cid, 'reason': 'shortcode_missing'}); continue
        if not t['metadata'] or not Path(t['metadata']).exists():
            skipped.append({'contentId': cid, 'reason': 'metadata_missing'}); continue
        if not t['publishedAt']:
            skipped.append({'contentId': cid, 'reason': 'published_at_missing'}); continue
        meta_file = Path(t['metadata'])
        meta = json.loads(meta_file.read_text(encoding='utf-8'))
        if meta.get('content_id') != cid:
            skipped.append({'contentId': cid, 'reason': 'metadata_content_id_mismatch'}); continue
        entry, why = build_entry(meta, sc, t['publishedAt'], slugs, today)
        if not entry:
            skipped.append({'contentId': cid, 'reason': why}); log(f'{cid}: skipped ({why})'); continue
        cover = out_root / 'assets/reels' / f'{sc}.jpg'
        how = make_cover(meta_file, meta, cover)
        if not how:
            skipped.append({'contentId': cid, 'reason': 'cover_missing'}); continue
        make_thumb(cover, out_root / 'assets/reels-thumb' / f'{sc}.jpg')
        slugs.add(entry['slug'])
        entries.append(entry)
        added.append({'contentId': cid, 'slug': entry['slug'], 'shortcode': sc, 'cover': how, 'title': entry['title']})
    if entries:
        if a.out_dir:
            (out_root / 'entries.json').write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding='utf-8')
        else:
            append_entries(site, entries)
    print(json.dumps({'added': added, 'skipped': skipped, 'dryRun': bool(a.out_dir)}, ensure_ascii=False))

if __name__ == '__main__':
    main()
