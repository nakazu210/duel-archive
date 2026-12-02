// テーマの決め方(もれなく・ダブりなく)
// ・上から順に判定し、最初に当てはまったテーマ・グループに1枚だけ入れる(ダブり防止)
// ・判定は「データベースのテーマ分類(archetype)」+「カード名」の両方で行う(もれ防止)
// ・英語版が出ていない日本だけのカードは、日本語名(ja)で拾う
// 新しいテーマを足すときは、ここに1ブロック追加して node scripts/build.js を実行する

// どのテーマにも入れないカード(名前が似ているだけで無関係なもの)
const EXCLUDE = /^(Breaker the Dark Magical Warrior|Cybernetic Magician|Cybernetic Cyclopean|Fallen of the White Dragon)$/;

const THEMES = [
  // ---------------- 神 ----------------
  { series: 'gods', group: '三幻神',
    arch: ['Egyptian God', 'Ra'],
    en: /Slifer the Sky Dragon|Obelisk the Tormentor|Winged Dragon of Ra|Holactie|Sun God/,
    ja: /オシリスの天空竜|オベリスクの巨神兵|ラーの翼神竜|ホルアクティ/ },
  { series: 'gods', group: '三幻魔',
    arch: ['Sacred Beast', 'Phantasm', 'Chaos Phantom'],
    en: /Uria, Lord|Hamon, Lord|Raviel, Lord|Armityle|Sacred Beasts?\b/,
    ja: /幻魔|神炎皇|降雷皇|アーミタイル/ },
  { series: 'gods', group: '三邪神',
    arch: ['Wicked God'],
    en: /^The Wicked (Avatar|Dreadroot|Eraser)/,
    ja: /^邪神(アバター|ドレッド・ルート|イレイザー)/ },
  { series: 'gods', group: '三極神',
    arch: ['Aesir'],
    en: /, (Lord|Father) of the Aesir/,
    ja: /^極神/ },
  { series: 'gods', group: '地縛神',
    arch: ['Earthbound'],
    en: /Earthbound Immortal/,
    ja: /^地縛/ },

  // ---------------- カオス・ソルジャー ----------------
  { series: 'chaos-soldier', group: null,
    arch: ['Black Luster Soldier'],
    en: /Black Luster Soldier|Chaos Emperor Dragon|Chaos Emperor, the|^Beginning Knight|^Evening Twilight Knight|^Envoy of Chaos|Super Soldier/,
    ja: /カオス・ソルジャー|開闢の使者|終焉の使者|宵闇の使者|超戦士|開闢の騎士|宵闇の騎士/ },

  // ---------------- サイバー ----------------
  { series: 'cyber', group: 'サイバー・ダーク',
    arch: ['Cyberdark'],
    en: /Cyberdark/,
    ja: /サイバー・ダーク|サイバーダーク/ },
  { series: 'cyber', group: 'サイバー・ドラゴン',
    arch: ['Cyber Dragon'],
    en: /Cyber Dragon|Cyber Twin Dragon|Cyber End Dragon|Cyber Eternity Dragon|Cyber Barrier Dragon|Cyber Laser Dragon|Chimeratech|Proto-Cyber|^Power Bond$|Cybern$|^Cyber (Alnair|Alsafi|Jormungardr|Struve|Thuban|Eternal)$|Cybernetic|Cyber Network|Cyber Repair|Cyber Revsystem|Cyber Emergency/,
    ja: /サイバー・ドラゴン|サイバー・エンド|サイバー・ツイン|キメラテック|サイバー・エタニティ|サイバー・バリア|サイバー・レーザー|パワー・ボンド|サイバネティック|サイバー・リペア|サイバー・エマージェンシー/ },

  // ---------------- レッドアイズ ----------------
  { series: 'red-eyes', group: null,
    arch: ['Red-Eyes'],
    en: /Red-Eyes|Black Skull Dragon|Black Dragon's Chick|Black Stone of Legend|Meteor Black|Black Metal Dragon|Darkness Metal, the Dragon|Inferno Fire Blast|Cards of the Red Stone/,
    ja: /真紅眼|レッドアイズ|ブラック・デーモンズ・ドラゴン|メテオ・ブラック|黒竜の雛|伝説の黒石/ },

  // ---------------- ブラマジ ----------------
  { series: 'dark-magician', group: 'マジシャン・ガール系',
    arch: ['Magician Girl'],
    en: /Magician Girl|Magician Gal|Gagaga Girl|Gagagaga Girl|Palladium Oracle Mana/,
    ja: /マジシャン・ガール|マジシャンガール|マジシャンギャル|ガガガガール|ガガガガガール|守護神官マナ/ },
  { series: 'dark-magician', group: '伝説の騎士',
    arch: ['Legendary Knight', 'Timaeus'],
    en: /Timaeus|Critias|Hermos|Legendary Knight/,
    ja: /ティマイオス|クリティウス|ヘルモス|伝説の騎士/ },
  { series: 'dark-magician', group: 'ブラック・マジシャン',
    arch: ['Dark Magician'],
    en: /Dark Magician|Magician of Black Chaos|Magician of Dark Chaos|Magician of Dark Illusion|Dark Magic|Dark Burning|Magician's Robe|Magician's Rod|Magicians' Souls|Dark Paladin|Dark Cavalry|Amulet Dragon|Palladium Oracle Mahad|Ebon Illusion Magician|Sorcerer of Dark Magic|Dark Magical Circle|Dark Illusion$|Dark Eradicator Warlock|Thousand Knives|Bond Between Teacher and Student|Eternal Soul/,
    ja: /ブラック・マジシャン|ブラックカオス|ブラックイリュージョン|黒・魔・導|黒・爆・裂・破|マジシャンズ・|ブラック・パラディン|ブラック・キャバルリー|呪符竜|黒魔導|黒の魔導|黒魔術|千本ナイフ|師弟の絆|永遠の魂|ブラック・イリュージョン/ },

  // ---------------- ブルーアイズ ----------------
  { series: 'blue-eyes', group: null,
    arch: ['Blue-Eyes', 'with Eyes of Blue'],
    en: /Blue-Eyes|Eyes of Blue|White Stone of|Kaibaman|Deep-Eyes|Azure-Eyes|Dragon Spirit of White|Maiden of White|Mausoleum of White|Silver's Cry|Melody of Awakening Dragon|Majesty of the White Dragons|White Dragon Ritual|Paladin of White Dragon|Dragon Master Knight|Burst Stream of Destruction|Return of the Dragon Lords/,
    ja: /青眼龍轟臨|青眼|ブルーアイズ|青き眼|白石|カイバーマン|ディープアイズ|蒼眼の銀龍|白き霊龍|白き乙女|光の霊堂|滅びの爆裂疾風弾/ },
];

module.exports = { THEMES, EXCLUDE };
