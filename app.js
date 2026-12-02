// 遊戯王コレクション 所持チェック
// 元のカード一覧は cards.json(scripts/build.js で作成)。
// 持ってる/メモ/非表示/編集/追加/削除は、この端末(localStorage)に保存する。
'use strict';

const SERIES = [
  { id: 'blue-eyes', name: 'ブルーアイズ', en: 'BLUE-EYES', c: '#5aa9ff' },
  { id: 'dark-magician', name: 'ブラック・マジシャン', short: 'ブラマジ', en: 'DARK MAGICIAN', c: '#b07cff' },
  { id: 'red-eyes', name: 'レッドアイズ', en: 'RED-EYES', c: '#ff5252' },
  { id: 'gods', name: '神のカード', short: '神', en: 'DIVINE BEASTS', c: '#f2c14e' },
  { id: 'cyber', name: 'サイバー・ドラゴン', short: 'サイバー', en: 'CYBER DRAGON', c: '#7fd8f0' },
  { id: 'chaos-soldier', name: 'カオス・ソルジャー', short: 'カオス', en: 'BLACK LUSTER SOLDIER', c: '#58e0b5' },
];
const KINDS = ['通常', '効果', 'ペンデュラム', '儀式', '融合', 'シンクロ', 'エクシーズ', 'リンク', '魔法・罠'];
const MODE_NOTE = {
  own: '所持を登録:カードをタップすると「持ってる/なし」が切り替わります',
  hide: '非表示を選ぶ:タップしたカードを一覧から隠します(もう一度タップで戻ります)',
};
const KEY = 'ygo-collection-v1';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ser = (id) => SERIES.find((s) => s.id === id) || SERIES[0];

let base = [];
let covers = {};
let state = loadState();
const ui = { tab: 'blue-eyes', own: 'all', kind: '', q: '', mode: 'view', openId: null };

function emptyState() { return { owned: {}, memo: {}, hidden: {}, edits: {}, deleted: {}, custom: [] }; }
function loadState() {
  try { return Object.assign(emptyState(), JSON.parse(localStorage.getItem(KEY)) || {}); }
  catch { return emptyState(); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

// 表示用のカード一覧(元データ+編集+追加−削除)
function allCards() {
  const list = base.filter((c) => !state.deleted[c.id]).map((c) => Object.assign({}, c, state.edits[c.id] || {}));
  return list.concat(state.custom.map((c) => Object.assign({}, c, state.edits[c.id] || {})));
}
const isOwned = (id) => !!state.owned[id];
const isHidden = (id) => !!state.hidden[id];
const visible = (cards) => cards.filter((c) => !isHidden(c.id));

// 検索用に文字をそろえる(全角半角・カタカナ→ひらがな・記号や空白を無視)
function norm(s) {
  return String(s || '').normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・･\-－ー‐―—!！?？'’.,、。()（）「」☆＝=]/g, '');
}

// ================= 画面切り替え(#/テーマ名 で一覧、何もなしでトップ) =================
function route() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (h === 'search' || SERIES.some((s) => s.id === h)) {
    if (h !== 'search') { ui.tab = h; if (ui.q) setQ(''); }
    $('home').hidden = true; $('listView').hidden = false;
    renderList();
  } else {
    setQ(''); $('hq').value = '';
    $('listView').hidden = true; $('home').hidden = false;
    renderHome();
  }
  window.scrollTo(0, 0);
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
function setQ(v) { ui.q = v; $('q').value = v; $('clearQ').hidden = !v; }

// ================= トップ =================
function renderHome() {
  const cards = visible(allCards());
  const have = cards.filter((c) => isOwned(c.id)).length;
  $('totalNum').innerHTML = `所持 <b>${have}</b> / ${cards.length}種`;
  $('totalBar').style.width = (cards.length ? (have / cards.length) * 100 : 0) + '%';
  $('themes').innerHTML = SERIES.map((s) => {
    const list = cards.filter((c) => c.series === s.id);
    const h = list.filter((c) => isOwned(c.id)).length;
    const pct = list.length ? Math.round((h / list.length) * 100) : 0;
    return `<button class="theme${list.length && h === list.length ? ' done' : ''}" data-s="${s.id}" style="--c:${s.c}">
      <div class="bg" style="background-image:url('${esc(covers[s.id] || '')}')"></div>
      <div class="in">
        <span class="en">${s.en}</span>
        <span class="ja">${s.name}</span>
        <span class="st"><b>${h}</b> / ${list.length}種(${pct}%)</span>
        <div class="bar"><span style="width:${pct}%"></span></div>
      </div></button>`;
  }).join('');
}

// ================= 一覧 =================
function renderList() {
  const cards = allCards();
  const q = norm(ui.q);
  const searching = q.length > 0;
  const s = ser(ui.tab);
  const showHidden = ui.mode === 'hide';

  $('tabs').innerHTML = SERIES.map((x) =>
    `<button data-s="${x.id}" style="--c:${x.c}" class="${x.id === ui.tab ? 'on' : ''}">${x.short || x.name}</button>`).join('');
  $('tabs').classList.toggle('dim', searching);

  const scope = searching ? cards : cards.filter((c) => c.series === ui.tab);
  const vis = visible(scope);
  const have = vis.filter((c) => isOwned(c.id)).length;
  const hiddenN = scope.length - vis.length;
  $('count').style.setProperty('--c', searching ? 'var(--gold)' : s.c);
  $('count').innerHTML = `<span class="t">${searching ? '検索' : s.name}</span>` +
    `<span class="n">所持 ${have} / ${vis.length}種${hiddenN ? `(非表示 ${hiddenN})` : ''}</span>`;

  let list = showHidden ? scope : vis;
  if (searching) list = list.filter((c) => norm(c.ja).includes(q) || norm(c.yomi).includes(q) || norm(c.en).includes(q));
  if (ui.own === 'have') list = list.filter((c) => isOwned(c.id));
  if (ui.own === 'none') list = list.filter((c) => !isOwned(c.id));
  if (ui.kind) list = list.filter((c) => c.kind === ui.kind);

  // 見出しごとにまとめる(検索中はテーマ別、通常はグループ別)
  const sections = [];
  const push = (title, items) => { if (items.length) sections.push({ title, items }); };
  if (searching) {
    for (const x of SERIES) push(x.name, list.filter((c) => c.series === x.id));
  } else {
    const groups = [...new Set(list.map((c) => c.group || ''))];
    for (const g of groups) push(g, list.filter((c) => (c.group || '') === g));
  }

  if (!sections.length) {
    $('list').innerHTML = `<div class="empty">見つかりませんでした${searching
      ? `<br><button class="btn primary" id="addFromSearch">「${esc(ui.q.trim())}」を追加する</button>` : ''}</div>`;
    return;
  }
  $('list').innerHTML = sections.map((sec) => {
    const v = visible(sec.items);
    return (sec.title ? `<div class="sec">${esc(sec.title)} <small>${v.filter((c) => isOwned(c.id)).length} / ${v.length}</small></div>` : '') +
      `<div class="grid">${sec.items.map(tile).join('')}</div>`;
  }).join('');
}

function art(c, lazy = true) {
  return c.img ? `<img src="${esc(c.img)}" alt="${esc(c.ja)}"${lazy ? ' loading="lazy"' : ''}>` : `<div class="ph">${esc(c.ja)}</div>`;
}
function tile(c) {
  const h = isOwned(c.id);
  return `<button class="tile ${h ? 'have' : 'none'}${isHidden(c.id) ? ' hid' : ''}" data-id="${esc(c.id)}">
    <div class="art">${art(c)}<span class="badge">${h ? '持ってる' : 'なし'}</span></div>
    <div class="nm">${esc(c.ja)}</div></button>`;
}

// ================= 詳細 =================
function openDetail(id) {
  const c = allCards().find((x) => x.id === id);
  if (!c) return;
  ui.openId = id;
  $('dImg').innerHTML = art(c, false);
  $('dName').textContent = c.ja;
  $('dSub').textContent = [c.en !== c.ja ? c.en : '', c.kind, ser(c.series).name, c.group].filter(Boolean).join(' / ');
  $('dMemo').value = state.memo[id] || '';
  $('eJa').value = c.ja;
  $('eKind').value = c.kind;
  resetDel();
  paintDetail();
  $('detail').querySelector('details').open = false;
  show('detail');
}
function paintDetail() {
  const h = isOwned(ui.openId);
  $('dOwn').className = 'own-toggle' + (h ? ' have' : '');
  $('dOwn').textContent = h ? '✓ 持ってる(タップで「なし」に)' : '持ってない(タップで「持ってる」に)';
  $('dHide').textContent = isHidden(ui.openId) ? '非表示をやめて一覧に戻す' : '一覧から非表示にする';
}
function toggle(map, id) { if (state[map][id]) delete state[map][id]; else state[map][id] = 1; save(); }
function resetDel() { const b = $('eDel'); b.classList.remove('armed'); b.textContent = 'このカードを削除'; }
function refresh() { if ($('home').hidden) renderList(); else renderHome(); }

// ================= 共通 =================
function show(id) { $(id).hidden = false; document.body.style.overflow = 'hidden'; }
function hide(id) { $(id).hidden = true; if (!document.querySelector('.sheet:not([hidden])')) document.body.style.overflow = ''; }
let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2200);
}
function fillSelect(el, items, first) {
  el.innerHTML = (first ? `<option value="">${first}</option>` : '') + items.map((k) =>
    typeof k === 'string' ? `<option value="${k}">${k}</option>` : `<option value="${k.id}">${k.name}</option>`).join('');
}

// ================= 操作 =================
function bind() {
  window.addEventListener('hashchange', route);
  $('themes').addEventListener('click', (e) => { const b = e.target.closest('.theme'); if (b) go('#/' + b.dataset.s); });
  $('hq').addEventListener('input', (e) => {
    const v = e.target.value; if (!v.trim()) return;
    setQ(v); go('#/search');
    setTimeout(() => { const q = $('q'); q.focus(); q.setSelectionRange(v.length, v.length); }, 0);
  });
  $('backBtn').addEventListener('click', () => go('#/'));
  $('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    setQ(''); go('#/' + b.dataset.s);
  });
  $('q').addEventListener('input', (e) => { setQ(e.target.value); renderList(); });
  $('clearQ').addEventListener('click', () => { setQ(''); renderList(); $('q').focus(); });
  $('ownFilter').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    ui.own = b.dataset.v;
    [...$('ownFilter').children].forEach((x) => x.classList.toggle('on', x === b));
    renderList();
  });
  $('kindFilter').addEventListener('change', (e) => { ui.kind = e.target.value; renderList(); });
  $('modes').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    ui.mode = b.dataset.m;
    [...$('modes').children].forEach((x) => x.classList.toggle('on', x === b));
    $('modeNote').hidden = ui.mode === 'view'; $('modeNote').textContent = MODE_NOTE[ui.mode] || '';
    renderList();
  });

  $('list').addEventListener('click', (e) => {
    if (e.target.id === 'addFromSearch') { openAdd(ui.q.trim()); return; }
    const t = e.target.closest('.tile'); if (!t) return;
    const id = t.dataset.id;
    if (ui.mode === 'own') { toggle('owned', id); renderList(); }
    else if (ui.mode === 'hide') { toggle('hidden', id); renderList(); }
    else openDetail(id);
  });

  document.querySelectorAll('.sheet').forEach((s) => s.addEventListener('click', (e) => {
    if (e.target === s || e.target.closest('[data-close]')) hide(s.id);
  }));

  $('dOwn').addEventListener('click', () => { toggle('owned', ui.openId); paintDetail(); refresh(); });
  $('dHide').addEventListener('click', () => {
    toggle('hidden', ui.openId); refresh();
    if (isHidden(ui.openId)) { hide('detail'); toast('一覧から非表示にしました(「非表示を選ぶ」で戻せます)'); }
    else paintDetail();
  });
  $('dMemo').addEventListener('input', (e) => {
    if (e.target.value) state.memo[ui.openId] = e.target.value; else delete state.memo[ui.openId];
    save();
  });
  $('eSave').addEventListener('click', () => {
    const ja = $('eJa').value.trim(); if (!ja) { toast('名前を入れてください'); return; }
    state.edits[ui.openId] = { ja, kind: $('eKind').value };
    save(); refresh(); openDetail(ui.openId); toast('保存しました');
  });
  $('eDel').addEventListener('click', () => {
    const b = $('eDel');
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'もう一度押すと削除します'; return; }
    const id = ui.openId;
    if (state.custom.some((c) => c.id === id)) state.custom = state.custom.filter((c) => c.id !== id);
    else state.deleted[id] = 1;
    for (const m of ['owned', 'memo', 'edits', 'hidden']) delete state[m][id];
    save(); hide('detail'); refresh(); toast('削除しました');
  });

  const openMenu = () => {
    const n = Object.keys(state.deleted).length, h = Object.keys(state.hidden).length;
    $('mInfo').textContent = `追加したカード:${state.custom.length}枚 / 非表示:${h}枚` + (n ? ` / 削除:${n}枚` : '') +
      '。データはこの端末だけに保存されています。ときどきバックアップを保存してください。';
    show('menu');
  };
  $('menuBtn').addEventListener('click', openMenu);
  $('hMenu').addEventListener('click', openMenu);
  $('mAdd').addEventListener('click', () => { hide('menu'); openAdd(''); });
  $('mBackup').addEventListener('click', backup);
  $('mRestore').addEventListener('change', restore);
  $('aSave').addEventListener('click', addCard);
}

function openAdd(name) {
  $('aJa').value = name; $('aSeries').value = ui.tab; $('aKind').value = '効果'; $('aOwn').checked = false;
  show('add');
}
function addCard() {
  const ja = $('aJa').value.trim(); if (!ja) { toast('名前を入れてください'); return; }
  const series = $('aSeries').value;
  const c = { id: 'u' + Date.now(), series, group: null, ja, yomi: '', en: '', kind: $('aKind').value, img: null, custom: true };
  state.custom.push(c);
  if ($('aOwn').checked) state.owned[c.id] = 1;
  save(); hide('add'); setQ('');
  go('#/' + series); toast('追加しました');
}

function backup() {
  const data = JSON.stringify({ app: 'ygo-collection', version: 2, savedAt: new Date().toISOString(), state }, null, 1);
  const a = document.createElement('a');
  const d = new Date();
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = `遊戯王コレクション_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('バックアップを保存しました');
}
function restore(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const j = JSON.parse(r.result);
      if (j.app !== 'ygo-collection' || !j.state) throw new Error();
      state = Object.assign(emptyState(), j.state); save();
      hide('menu'); refresh(); toast('復元しました');
    } catch { toast('このファイルは読み込めませんでした'); }
    e.target.value = '';
  };
  r.readAsText(f);
}

async function init() {
  fillSelect($('kindFilter'), KINDS, '種類:すべて');
  fillSelect($('eKind'), KINDS);
  fillSelect($('aKind'), KINDS);
  fillSelect($('aSeries'), SERIES);
  bind();
  try {
    const j = await (await fetch('cards.json')).json();
    base = j.cards; covers = j.covers || {};
  } catch {
    $('totalNum').textContent = 'カード一覧を読み込めませんでした';
    return;
  }
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
