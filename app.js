/* 検索用正規化: 全角/半角・カタカナ/ひらがな・空白の違いを吸収 */
const norm = t => String(t).normalize('NFKC').toLocaleLowerCase('ja')
  .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
  .replace(/[・ー\-‐-―、。？！「」『』（）()：:／/]/g, '')
  .replace(/\s+/g, ' ').trim();
const termsOf = v => norm(v).split(' ').filter(Boolean);

const input = document.querySelector('#search');
const cards = [...document.querySelectorAll('.card[data-search]')];
const filters = [...document.querySelectorAll('[data-filter]')];
let active = 'すべて';
const PAGE = 24; /* 初期表示件数。全カードはHTMLに残るため検索・SEOには影響しない */
let shown = PAGE;
let moreBtn = null;
if (input && cards.length > PAGE) {
  moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'more-button';
  document.querySelector('.cards')?.after(moreBtn);
  moreBtn.addEventListener('click', () => { shown += PAGE; filter(); });
}
function syncUrl() {
  const q = new URLSearchParams(location.search);
  const term = input?.value.trim();
  if (term) q.set('q', term); else q.delete('q');
  if (active !== 'すべて') q.set('cat', active); else q.delete('cat');
  history.replaceState(null, '', q.toString() ? `?${q}` : location.pathname);
}
function filter() {
  const terms = termsOf(input?.value || '');
  const filtering = terms.length > 0 || active !== 'すべて';
  let count = 0, visible = 0;
  for (const card of cards) {
    const text = norm(card.dataset.search);
    const match = (active === 'すべて' || card.dataset.category === active) &&
      terms.every(t => text.includes(t));
    if (match) {
      count++;
      const show = filtering || count <= shown;
      card.hidden = !show;
      if (show) visible++;
    } else card.hidden = true;
  }
  const empty = document.querySelector('#empty');
  if (empty) empty.hidden = count > 0;
  const results = document.querySelector('#results');
  if (results) results.textContent = filtering
    ? `${count}件の記事が見つかりました`
    : `${count}件の記事 / ${visible}件を表示`;
  if (moreBtn) {
    moreBtn.hidden = filtering || visible >= count;
    moreBtn.textContent = `記事をもっと見る（残り${count - visible}件）`;
    moreBtn.setAttribute('aria-label', `記事をもっと見る。残り${count - visible}件`);
  }
  syncUrl();
}
if (input) {
  /* URL共有・再訪時の復元（?q=…&cat=…） */
  const q = new URLSearchParams(location.search);
  if (q.get('q')) input.value = q.get('q');
  const cat = q.get('cat');
  if (cat && filters.some(b => b.dataset.filter === cat)) {
    active = cat;
    for (const b of filters) b.setAttribute('aria-pressed', String(b.dataset.filter === cat));
  }
  let composing = false;
  input.addEventListener('compositionstart', () => composing = true);
  input.addEventListener('compositionend', () => { composing = false; filter(); });
  input.addEventListener('input', () => { if (!composing) filter(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape' && input.value) { input.value = ''; filter(); }
  });
  for (const button of filters) button.addEventListener('click', () => {
    active = button.dataset.filter;
    for (const b of filters) b.setAttribute('aria-pressed', String(b === button));
    filter();
  });
  filter();
}
/* 「/」キーで記事検索へ（入力中は除く） */
document.addEventListener('keydown', e => {
  if (e.key !== '/' || !input || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t instanceof HTMLElement && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))) return;
  e.preventDefault();
  input.focus();
});
for (const button of document.querySelectorAll('[data-copy-link]')) button.addEventListener('click', async () => {
  const status = button.parentElement.querySelector('.copy-status');
  try { await navigator.clipboard.writeText(document.querySelector('link[rel=canonical]').href); status.textContent = 'コピーしました'; }
  catch { status.textContent = 'ブラウザーのアドレス欄からURLをコピーしてください'; }
});
const reelSearch = document.querySelector('#reel-search');
if (reelSearch) {
  const tiles = [...document.querySelectorAll('[data-reel-search]')];
  const more = document.querySelector('[data-reel-more]');
  let expanded = false;
  function updateReels() {
    const terms = termsOf(reelSearch.value);
    let found = 0;
    for (const [i, tile] of tiles.entries()) {
      const text = norm(tile.dataset.reelSearch);
      const match = terms.every(term => text.includes(term));
      if (match) found++;
      tile.hidden = !match || (!terms.length && !expanded && i >= 8);
    }
    document.querySelector('#reel-results').textContent = terms.length
      ? `${found}本が見つかりました`
      : `${tiles.length}本の解説 / ${expanded ? tiles.length : Math.min(8, tiles.length)}本を表示`;
    document.querySelector('#reel-empty').hidden = found > 0;
    if (more) {
      more.hidden = terms.length > 0;
      more.setAttribute('aria-expanded', String(expanded));
      more.textContent = expanded ? '最新8本に戻す' : 'すべてのリールを表示';
    }
  }
  let reelComposing = false;
  reelSearch.addEventListener('compositionstart', () => reelComposing = true);
  reelSearch.addEventListener('compositionend', () => { reelComposing = false; updateReels(); });
  reelSearch.addEventListener('input', () => { if (!reelComposing) updateReels(); });
  more?.addEventListener('click', () => { expanded = !expanded; updateReels(); });
  updateReels();
}
for (const shell of document.querySelectorAll('.instagram-shell')) {
  const label = document.querySelector('#reel-watch-title')?.textContent || 'Instagramのリール';
  const labelFrame = () => {
    const frame = shell.querySelector('iframe');
    if (frame) { frame.title = `Instagram動画：${label}`; return true; }
    return false;
  };
  if (!labelFrame()) {
    const observer = new MutationObserver(() => { if (labelFrame()) observer.disconnect(); });
    observer.observe(shell, { childList: true });
  }
}
