import {plush,zooKinds} from '../content/prizes/plush/catalog.js';

const current = new Set(zooKinds);
const entries = [...zooKinds,...Object.keys(plush).filter(kind=>!current.has(kind))];
const speciesNames = {teddy:'곰돌이',bunny:'토끼',kitten:'고양이'};
const storagePrefix = 'crane-station.album.v1/';

export function createAlbum() {
  const dialog = document.querySelector('#album');
  const list = document.querySelector('#album-list');
  const filters = [...dialog.querySelectorAll('[data-filter]')];
  const note = document.querySelector('#album-note');
  // Each open game writes its own counters, so simultaneous wins in different tabs survive.
  const session = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+Math.random().toString(36).slice(2);
  const sessionCounts = new Map();
  let filter = 'all';
  let readable = true;

  function readCounts() {
    const totals = new Map(sessionCounts);
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(storagePrefix)) continue;
        const [owner,kind,variant] = key.slice(storagePrefix.length).split('/');
        if (owner === session || !Object.hasOwn(plush,kind) || !plush[kind].colors[variant]) continue;
        const n = Number(localStorage.getItem(key));
        if (!Number.isSafeInteger(n) || n < 1) continue;
        const id = kind+'/'+variant;
        totals.set(id,(totals.get(id) ?? 0)+n);
      }
    } catch { readable = false; }
    return totals;
  }

  function render() {
    if (!dialog.open) return;
    const counts = readCounts();
    const cards = document.createDocumentFragment();
    let collected = 0, total = 0;
    for (const kind of entries) {
      const design=plush[kind];
      const amounts = design.colors.map((_,i)=>counts.get(kind+'/'+i) ?? 0);
      const caught = amounts.reduce((sum,n)=>sum+n,0);
      if (caught && current.has(kind)) collected++;
      total += caught;
      if (!current.has(kind) && !caught) continue;
      if ((filter==='owned' && !caught) || (filter==='special' && !design.special)) continue;
      const card = document.createElement('li');
      card.className = caught ? 'caught' : 'unseen';
      const portrait = document.createElement('img');
      const variant = caught ? amounts.findIndex(n=>n>0) : 0;
      portrait.src = import.meta.env.BASE_URL+'album/'+kind+'-'+variant+'.webp';
      portrait.width = portrait.height = 112;
      portrait.alt = '';
      portrait.loading = 'lazy';
      const name = document.createElement('strong');
      name.textContent = speciesNames[kind] ?? design.names[0];
      const state = document.createElement('span');
      state.className = 'album-state';
      state.textContent = (current.has(kind) ? '' : '이전 컬렉션 · ')+(design.special ? '스페셜 · ' : '')+
        (caught ? caught+'개 획득' : '미획득');
      card.append(portrait,name,state);
      if (caught) {
        const variants = document.createElement('div');
        variants.className = 'album-variants';
        amounts.forEach((n,i)=>{
          if (!n) return;
          const row = document.createElement('span');
          const swatch = document.createElement('i');
          swatch.style.backgroundColor = '#'+design.colors[i].fur.toString(16).padStart(6,'0');
          const label = design.names[i] ?? ('색상 '+(i+1));
          row.append(swatch,document.createTextNode(label+' × '+n));
          variants.append(row);
        });
        card.append(variants);
      }
      cards.append(card);
    }
    document.querySelector('#album-progress').textContent = collected+' / '+zooKinds.length+'종  ·  누적 '+total+'개 획득';
    document.querySelector('#album-empty').hidden = cards.childElementCount>0;
    if (!readable) note.textContent = '브라우저 저장 공간에 접근할 수 없어 새 획득 기록은 이 화면을 닫을 때까지만 보관될 수 있어요.';
    list.replaceChildren(cards);
  }

  for (const button of filters) button.addEventListener('click',()=>{
    filter = button.dataset.filter;
    for (const item of filters) item.setAttribute('aria-pressed',String(item===button));
    render();
  });
  document.querySelector('#album-button').addEventListener('click',()=>{
    dialog.showModal();
    render();
  });
  window.addEventListener('storage',event=>{
    if (!event.key || event.key.startsWith(storagePrefix)) render();
  });
  return {
    get open(){return dialog.open;},
    record(kind,variant) {
      const id = kind+'/'+variant;
      const count = (sessionCounts.get(id) ?? 0)+1;
      sessionCounts.set(id,count);
      try { localStorage.setItem(storagePrefix+session+'/'+id,String(count)); }
      catch { readable = false; }
      render();
    }
  };
}
