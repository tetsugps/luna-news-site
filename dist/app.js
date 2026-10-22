const input = document.querySelector('#search');
const cards = [...document.querySelectorAll('.card[data-search]')];
const filters = [...document.querySelectorAll('[data-filter]')];
let active = 'すべて';
function filter(){let count=0;const q=(input?.value||'').trim().normalize('NFKC').toLocaleLowerCase('ja');for(const card of cards){const match=(active==='すべて'||card.dataset.category===active)&&card.dataset.search.normalize('NFKC').toLocaleLowerCase('ja').includes(q);card.hidden=!match;if(match)count++;}document.querySelector('#empty').hidden=count>0;document.querySelector('#results').textContent=`${count}件の記事`}
if(input){input.addEventListener('input',filter);for(const button of filters)button.addEventListener('click',()=>{active=button.dataset.filter;for(const b of filters)b.setAttribute('aria-pressed',String(b===button));filter();});filter();}
for(const button of document.querySelectorAll('[data-copy-link]'))button.addEventListener('click',async()=>{const status=button.parentElement.querySelector('.copy-status');try{await navigator.clipboard.writeText(document.querySelector('link[rel=canonical]').href);status.textContent='コピーしました';}catch{status.textContent='ブラウザーのアドレス欄からURLをコピーしてください';}});
