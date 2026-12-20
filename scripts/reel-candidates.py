"""Read-only: reconcile local publication records with the Luna Instagram API.

No publishing, source edits, token output or content generation occurs here.
"""
import argparse
import importlib.util
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
sys.stdout.reconfigure(encoding='utf-8')

SITE = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--workspace', type=Path, default=SITE.parent.parent)
parser.add_argument('--days', type=int, default=0, help='0 keeps every unresolved Reel since the start date')
parser.add_argument('--since', default='2026-10-24', help='First date of newly authorized automatic article coverage')
args = parser.parse_args()
root = args.workspace.resolve()
try:
    spec = importlib.util.spec_from_file_location('luna_readonly_api', root / 'scripts/collect-instagram-insights.py')
    api = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(api)
    token_data = json.loads((root / 'credentials/instagram-token.json').read_text(encoding='utf-8'))
    token, user_id = api.verified_credentials(token_data)
    known = json.loads((SITE / 'dist/reels-manifest.json').read_text(encoding='utf-8'))
    known_ids = {r['contentId'] for r in known}
    records = {}
    cutoff = datetime.now(timezone.utc) - timedelta(days=max(1, min(args.days, 90)))
    malformed = 0
    for file in sorted((root / 'logs/social-publishing').glob('*.jsonl')):
        # Publication log filenames are UTC; an early-morning JST Reel is in yesterday's file.
        first_file = (datetime.fromisoformat(args.since) - timedelta(days=1)).strftime('%Y-%m-%d')
        if file.stem < (max(cutoff.strftime('%Y-%m-%d'), first_file) if args.days > 0 else first_file):
            continue
        for line in file.read_text(encoding='utf-8-sig').splitlines():
            try:
                row = json.loads(line)
            except ValueError:
                malformed += 1
                continue
            if row.get('platform') != 'instagram' or row.get('status') != 'published' or row.get('mediaType') != 'REELS':
                continue
            at = datetime.fromisoformat(row['at'].replace('Z','+00:00'))
            if at.astimezone(timezone(timedelta(hours=9))).strftime('%Y-%m-%d') < args.since:
                continue
            media_id = str(row.get('mediaId') or '')
            if media_id:
                records[media_id] = row
    candidates, skipped = [], []
    for media_id, record in records.items():
        video = Path(record['videoPath'])
        if not video.is_absolute():
            video = root / video
        video = video.resolve()
        if not video.is_relative_to(root / 'pipelines/ai-influencer/output/ready_to_post'):
            skipped.append({'mediaId':media_id,'reason':'outside_ready_to_post'})
            continue
        meta_file = video.with_suffix('.json')
        if not meta_file.exists():
            skipped.append({'mediaId':media_id,'reason':'metadata_missing'})
            continue
        meta = json.loads(meta_file.read_text(encoding='utf-8'))
        if meta.get('content_id') in known_ids:
            continue
        if meta.get('character_id') != 'luna-vale':
            skipped.append({'mediaId':media_id,'reason':'local_account_mismatch'})
            continue
        live = api.api(media_id, token, {'fields':'id,username,media_product_type,timestamp,permalink'}, stage='reel_readback')
        if live.get('username','').lower() != 'luna.news.jp' or live.get('media_product_type') != 'REELS' or str(live.get('id')) != media_id:
            skipped.append({'mediaId':media_id,'reason':'public_identity_mismatch'})
            continue
        cover = video.with_name(video.stem + '-instagram-cover.jpg')
        quality = meta.get('quality',{})
        reasons = []
        if not cover.exists(): reasons.append('cover_missing')
        if not quality.get('basic',{}).get('passed'): reasons.append('basic_quality_unconfirmed')
        if not quality.get('extended',{}).get('passed'): reasons.append('extended_quality_unconfirmed')
        if not meta.get('source_articles'): reasons.append('sources_missing')
        candidates.append({'contentId':meta['content_id'],'mediaId':media_id,'title':meta.get('episode_title'),
            'publishedAt':live.get('timestamp'),'permalink':live.get('permalink'),
            'metadata':str(meta_file),'cover':str(cover),'holdReasons':reasons,
            'stage':'requires_source_and_editorial_review' if not reasons else 'hold'})
    print(json.dumps({'account':'luna.news.jp','checkedAt':datetime.now(timezone.utc).isoformat(),
        'lookbackDays':args.days,'localPublishedRecords':len(records),'mappedReels':len(known),
        'malformedLogLines':malformed,'candidates':candidates,'skipped':skipped},ensure_ascii=False,indent=2))
except Exception as exc:
    # RuntimeError from shared API contains controlled status codes only.
    reason = str(exc) if isinstance(exc, RuntimeError) else type(exc).__name__
    print(json.dumps({'status':'unconfirmed','reason':reason},ensure_ascii=False))
    sys.exit(1)
