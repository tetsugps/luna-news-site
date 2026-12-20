// Load the Google tag only after the visitor chooses analytics. Never send search input.
(() => {
  const id = document.querySelector('meta[name="ga4-measurement-id"]')?.content;
  if (!/^G-[A-Z0-9]+$/.test(id || '')) return;
  const key = 'luna-analytics-consent-v1';
  const read = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = v => { try { localStorage.setItem(key, v); } catch {} };
  const status = document.querySelector('[data-analytics-status]');
  const banner = document.querySelector('#analytics-choice');
  let enabled = false;
  let started = false;
  let readArticle = false;
  let testing = new URLSearchParams(location.search).get('luna_test') === '1';
  try {
    if (testing) sessionStorage.setItem('luna-analytics-test', '1');
    else testing = sessionStorage.getItem('luna-analytics-test') === '1';
  } catch {}
  const safeLocation = () => {
    const u = new URL(location.origin + location.pathname);
    const query = new URLSearchParams(location.search);
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const v = query.get(k);
      if (v && /^[a-z0-9_-]{1,60}$/i.test(v)) u.searchParams.set(k, v);
    }
    return u.href;
  };
  function start() {
    enabled = true;
    window['ga-disable-' + id] = false;
    if (started) {
      window.gtag('consent', 'update', {analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      return;
    }
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    window.gtag('js', new Date());
    window.gtag('config', id, {allow_google_signals:false,allow_ad_personalization_signals:false,cookie_domain:'none',cookie_expires:5184000,page_location:safeLocation(),page_referrer:document.referrer ? new URL(document.referrer).origin + '/' : '',...(testing ? {debug_mode:true} : {})});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }
  function choose(value) {
    write(value);
    if (value === 'granted') start();
    else {
      enabled = false;
      window['ga-disable-' + id] = true;
      if (started) window.gtag('consent', 'update', {analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      for (const part of document.cookie.split(';')) {
        const name = part.trim().split('=')[0];
        if (!/^_ga(?:_|$)/.test(name)) continue;
        document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax';
        document.cookie = name + '=; Max-Age=0; path=/; domain=' + location.hostname + '; SameSite=Lax';
      }
    }
    if (banner) banner.hidden = true;
    if (status) status.textContent = value === 'granted' ? 'アクセス解析：許可しています' : 'アクセス解析：許可していません';
  }
  const stored = read();
  if (stored === 'granted') start();
  if (banner) banner.hidden = stored === 'granted' || stored === 'denied';
  if (status) status.textContent = stored === 'granted' ? 'アクセス解析：許可しています' : 'アクセス解析：許可していません';
  for (const b of document.querySelectorAll('[data-analytics-choice]')) b.addEventListener('click', () => choose(b.dataset.analyticsChoice));
  const event = (name, params) => { if (enabled) window.gtag('event', name, {...params,page_location:safeLocation()}); };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const u = new URL(a.href);
    if (a.matches('.reel-tile-link')) event('reel_article_open', {article_slug:u.pathname.split('/')[2]});
    else if (a.closest('#sources') && u.origin !== location.origin) event('source_open', {source_host:u.hostname});
  });
  const end = document.querySelector('.article-body .caveat');
  if (end && 'IntersectionObserver' in window) new IntersectionObserver(entries => {
    if (!readArticle && enabled && entries.some(e => e.isIntersecting)) {readArticle=true;event('article_read', {article_slug:location.pathname.split('/')[2]});}
  }, {threshold:0.5}).observe(end);
})();
