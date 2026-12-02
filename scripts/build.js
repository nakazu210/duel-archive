// テーマ定義(themes.js)に沿ってカードをデータベースから全部集め、cards.json と画像を作る。
// 使い方: node scripts/build.js        (データベースを取り直すときは scripts/cache を消してから)
//
// 使うデータ
//  ・YGOPRODeck(英語名・種類・画像)        https://db.ygoprodeck.com/api/v7/cardinfo.php
//  ・YGOResources(公式の日本語名・読みがな) https://db.ygoresources.com/
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { THEMES, EXCLUDE } = require('./themes');

const ROOT = path.join(__dirname, '..');
const CACHE = path.join(__dirname, 'cache');
const IMG = 'https://images.ygoprodeck.com/images/cards_small/';
const ART = 'https://images.ygoprodeck.com/images/cards_cropped/';

// トップ画面の背景に使うカード(テーマの顔)
const COVER = {
  'blue-eyes': 89631139, 'dark-magician': 46986414, 'red-eyes': 74677422,
  gods: 10000000, cyber: 1546123, 'chaos-soldier': 72989439,
};
const SERIES_ORDER = ['blue-eyes', 'dark-magician', 'red-eyes', 'gods', 'cyber', 'chaos-soldier'];
const KIND_ORDER = ['通常', '効果', 'ペンデュラム', '儀式', '融合', 'シンクロ', 'エクシーズ', 'リンク', '魔法・罠'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cached(file, url) {
  const p = path.join(CACHE, file);
  if (!fs.existsSync(p)) {
    fs.mkdirSync(CACHE, { recursive: true });
    console.log('取得中: ' + url);
    const res = await fetch(url);
    if (!res.ok) throw new Error('取得失敗 ' + res.status + ' ' + url);
    fs.writeFileSync(p, await res.text());
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function kindOf(type) {
  if (/Spell|Trap/.test(type)) return '魔法・罠';
  if (/Pendulum/.test(type)) return 'ペンデュラム';
  if (/Link/.test(type)) return 'リンク';
  if (/XYZ/.test(type)) return 'エクシーズ';
  if (/Synchro/.test(type)) return 'シンクロ';
  if (/Fusion/.test(type)) return '融合';
  if (/Ritual/.test(type)) return '儀式';
  if (/Normal Monster/.test(type)) return '通常';
  return '効果';
}

const hasKanji = (s) => /[一-鿿々]/.test(s);
const hasKata = (s) => /[ァ-ヺ]/.test(s);
const isReading = (s) => /^[ぁ-ゟ゠-ヿー・－＝☆！？ 　]+$/.test(s);

async function main() {
  const db = (await cached('all.json', 'https://db.ygoprodeck.com/api/v7/cardinfo.php')).data;
  const nameEn = await cached('name-en.json', 'https://db.ygoresources.com/data/idx/card/name/en');
  const nameJa = await cached('name-ja.json', 'https://db.ygoresources.com/data/idx/card/name/ja');
  const extraFile = path.join(CACHE, 'extra-ja.json');
  const extra = fs.existsSync(extraFile) ? JSON.parse(fs.readFileSync(extraFile, 'utf8')) : {};

  // 英語名 → 公式ID、公式ID → 日本語名の候補
  const enToKid = {};
  for (const [k, v] of Object.entries(nameEn)) enToKid[k.toLowerCase()] = v[0];
  const jaKeys = {};
  for (const [k, v] of Object.entries(nameJa)) for (const id of v) (jaKeys[id] = jaKeys[id] || []).push(k);
  const jaOf = (kid) => {
    const ks = jaKeys[kid] || [];
    const name = ks.find(hasKanji) || ks.find(hasKata) || ks[0] || null;
    const yomi = ks.find((k) => k !== name && isReading(k)) || null;
    return { name, yomi };
  };

  const cards = [];
  const seen = new Set();
  const missing = [];
  for (const c of db) {
    if (/Skill|Token/.test(c.type) || EXCLUDE.test(c.name)) continue;
    const t = THEMES.find((t) => t.arch.includes(c.archetype) || t.en.test(c.name));
    if (!t) continue;
    const id = 'c' + c.id;
    if (seen.has(id)) continue;
    seen.add(id);
    let kid = enToKid[c.name.toLowerCase()] || null;
    let { name, yomi } = kid ? jaOf(kid) : { name: null, yomi: null };
    if (!name && extra[c.id]) ({ kid, name, yomi } = extra[c.id]);
    if (!name) missing.push(c);
    cards.push({ id, pass: c.id, kid, series: t.series, group: t.group, ja: name, yomi, en: c.name, kind: kindOf(c.type), img: null });
  }

  // 日本語名が対応表にない新しいカードは、1枚ずつ公式IDを調べて日本語名を取る
  for (const c of missing) {
    try {
      const r = await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes&id=' + c.id)).json();
      const kid = r.data?.[0]?.misc_info?.[0]?.konami_id;
      let name = null;
      if (kid) {
        const j = await (await fetch('https://db.ygoresources.com/data/card/' + kid)).json();
        name = j.cardData?.ja?.name || null;
      }
      extra[c.id] = { kid: kid || null, name, yomi: null };
      const card = cards.find((x) => x.pass === c.id);
      Object.assign(card, { kid: kid || null, ja: name });
      console.log((name ? '日本語名を取得: ' + name : '日本語名なし(英語名で表示): ') + ' / ' + c.name);
    } catch (e) { console.log('取得失敗: ' + c.name); }
    await sleep(200);
  }
  fs.writeFileSync(extraFile, JSON.stringify(extra, null, 1));
  for (const c of cards) if (!c.ja) c.ja = c.en;

  // 画像(なければダウンロード)
  fs.mkdirSync(path.join(ROOT, 'images'), { recursive: true });
  for (const c of cards) {
    const file = `images/${c.pass}.jpg`;
    const dest = path.join(ROOT, file);
    if (!fs.existsSync(dest)) {
      const res = await fetch(IMG + c.pass + '.jpg');
      if (res.ok) { fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer())); console.log('画像保存: ' + c.ja); }
      else console.log('画像なし: ' + c.ja);
      await sleep(120);
    }
    if (fs.existsSync(dest)) c.img = file;
  }

  // トップ画面用のイラスト(正方形に切り抜かれた絵を小さくして保存)
  fs.mkdirSync(path.join(ROOT, 'images/art'), { recursive: true });
  for (const pass of Object.values(COVER)) {
    const dest = path.join(ROOT, `images/art/${pass}.jpg`);
    if (fs.existsSync(dest)) continue;
    const res = await fetch(ART + pass + '.jpg');
    if (!res.ok) continue;
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    try { execFileSync('sips', ['-Z', '480', dest], { stdio: 'ignore' }); } catch {}
    await sleep(120);
  }

  // 並び順:シリーズ → グループ(themes.js の順) → 種類 → 古いカードから
  const groupOrder = (c) => THEMES.findIndex((t) => t.series === c.series && t.group === c.group);
  const gOrder = { '三幻神': 0, '三幻魔': 1, '三邪神': 2, '三極神': 3, '地縛神': 4,
    'ブラック・マジシャン': 0, 'マジシャン・ガール系': 1, '伝説の騎士': 2, 'サイバー・ドラゴン': 0, 'サイバー・ダーク': 1 };
  cards.sort((a, b) =>
    SERIES_ORDER.indexOf(a.series) - SERIES_ORDER.indexOf(b.series) ||
    (gOrder[a.group] ?? groupOrder(a)) - (gOrder[b.group] ?? groupOrder(b)) ||
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
    (a.kid || 1e9) - (b.kid || 1e9));

  const out = cards.map(({ pass, kid, ...rest }) => rest);
  fs.writeFileSync(path.join(ROOT, 'cards.json'), JSON.stringify({ covers: Object.fromEntries(Object.entries(COVER).map(([k, v]) => [k, `images/art/${v}.jpg`])), cards: out }));

  const count = {};
  for (const c of cards) { const k = c.series + (c.group ? '/' + c.group : ''); count[k] = (count[k] || 0) + 1; }
  console.log('\ncards.json を作成: ' + cards.length + '枚');
  for (const [k, n] of Object.entries(count)) console.log('  ' + k + ': ' + n);
  console.log('画像なし: ' + cards.filter((c) => !c.img).map((c) => c.ja).join('、'));
}

main().catch((e) => { console.error(e); process.exit(1); });
