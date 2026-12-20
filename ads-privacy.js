// Google CMP owns advertising consent; this does not grant analytics consent.
(() => {
  const link = document.querySelector('[data-ad-privacy]');
  if (!link) return;
  window.googlefc = window.googlefc || {};
  window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
  window.googlefc.callbackQueue.push({CONSENT_API_READY: () => {
    if (typeof window.googlefc.showRevocationMessage !== 'function') return;
    link.hidden = false;
    link.addEventListener('click', event => {
      event.preventDefault();
      window.googlefc.callbackQueue.push({CONSENT_API_READY: () => window.googlefc.showRevocationMessage()});
    });
  }});
})();
