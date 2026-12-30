/**
 * Prénom malgache ou français écrit en katakana, pour les designs japonais. Transcription lettre à lettre, comme dans les
 * maquettes validées (« Miora » : ミオラ). Ce que la règle ne sait pas lire sûrement rend `null` : la place reste vide
 * plutôt que fausse. À faire relire par quelqu'un qui lit le japonais.
 */

/** Consonne suivie de a, i, u, e, o. */
const RANGEES: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries({
    "": "ア イ ウ エ オ", b: "バ ビ ブ ベ ボ", d: "ダ ディ ドゥ デ ド", f: "ファ フィ フ フェ フォ", g: "ガ ギ グ ゲ ゴ", h: "ハ ヒ フ ヘ ホ", j: "ジャ ジ ジュ ジェ ジョ", k: "カ キ ク ケ コ",
    l: "ラ リ ル レ ロ", m: "マ ミ ム メ モ", n: "ナ ニ ヌ ネ ノ", p: "パ ピ プ ペ ポ", r: "ラ リ ル レ ロ", s: "サ シ ス セ ソ", t: "タ ティ トゥ テ ト", v: "ヴァ ヴィ ヴ ヴェ ヴォ", w: "ワ ウィ ウ ウェ ウォ",
    y: "ヤ イ ユ イェ ヨ", z: "ザ ジ ズ ゼ ゾ", ts: "ツァ ツィ ツ ツェ ツォ", ch: "シャ シ シュ シェ ショ",
  }).map(([consonne, kana]) => [consonne, kana.split(" ")]),
);
/** Consonne sans voyelle, au milieu d'un mot. */
const SEULES: Record<string, string> = { b: "ブ", d: "ド", f: "フ", g: "グ", j: "ジ", k: "ク", l: "ル", m: "ム", n: "ン", p: "プ", r: "ル", s: "ス", t: "ト", v: "ヴ", z: "ズ", ts: "ツ", ch: "シュ" };
/** Écritures d'un même son. */
const GRAPHIES: Record<string, string> = { sh: "ch", ph: "f", th: "t", qu: "k", dz: "z" };
const VOYELLES = "aiueo";

/** Prénoms français courants dont la fin ne se prononce pas comme elle s'écrit. */
const FRANCAIS: Record<string, string> = {
  alain: "アラン", alice: "アリス", antoine: "アントワーヌ", arthur: "アルチュール", benjamin: "バンジャマン", bernard: "ベルナール", charles: "シャルル", claire: "クレール", claude: "クロード", daniel: "ダニエル",
  david: "ダヴィド", denis: "ドニ", eric: "エリック", francois: "フランソワ", gabriel: "ガブリエル", guy: "ギー", helene: "エレーヌ", henri: "アンリ", hugo: "ユーゴ", jacques: "ジャック", jean: "ジャン", jeanne: "ジャンヌ",
  joseph: "ジョゼフ", justin: "ジュスタン", kevin: "ケヴィン", louis: "ルイ", louise: "ルイーズ", luc: "リュック", lucas: "リュカ", marc: "マルク", martin: "マルタン", michel: "ミシェル", nathalie: "ナタリー",
  nicolas: "ニコラ", olivier: "オリヴィエ", pascal: "パスカル", patrick: "パトリック", paul: "ポール", philippe: "フィリップ", pierre: "ピエール", robert: "ロベール", rose: "ローズ", simon: "シモン", sophie: "ソフィー",
  stephane: "ステファン", sylvie: "シルヴィー", thomas: "トマ", valerie: "ヴァレリー", vincent: "ヴァンサン",
};

function mot(ecrit: string): string | null {
  const s = ecrit.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (!/^[a-z]+$/.test(s)) return null;
  if (Object.hasOwn(FRANCAIS, s)) return FRANCAIS[s];
  // Consonne finale, « g » doux ou dur, « eu », « h » muet : la lecture dépend de la langue.
  if (/[^aeiouy]$|g[eiy]|eu|^hu|ee|q(?!u)/.test(s)) return null;
  // « e » final après une consonne : muet en français, prononcé en malgache (« Rabe », « Dede »).
  if (/[^aeiouyb]e$/.test(s) && !/[éè]$/.test(ecrit.normalize("NFC").toLowerCase()) && !/^(.{2})\1$/.test(s)) return null;

  let kana = "";
  for (let i = 0; i < s.length; ) {
    const voyelle = "aeiouy".includes(s[i]);
    const glisse = s[i] === "y" && VOYELLES.includes(s[i + 1] ?? " ") && (i === 0 || VOYELLES.includes(s[i - 1]));
    let consonne = "";
    if (!voyelle || glisse) {
      const deux = s.slice(i, i + 2);
      const lue = GRAPHIES[deux] ?? (RANGEES[deux] ? deux : null);
      i += lue ? 2 : 1;
      consonne = lue ?? deux[0];
      if (consonne === "c") consonne = "eiy".includes(s[i] ?? " ") ? "s" : "k";
      if (consonne === "x") [kana, consonne] = [`${kana}ク`, "s"];
      if (!"aeiouy".includes(s[i])) {
        // Consonne double : une seule se lit, sauf « nn ».
        if (consonne === s[i] && consonne !== "n") continue;
        const seule = consonne === "m" && "bp".includes(s[i]) && kana ? "ン" : SEULES[consonne];
        if (!seule) return null;
        kana += seule;
        continue;
      }
    }
    const reste = s.slice(i);
    const groupe = /^(eau|au|ou|ie$|[aeiouy])/.exec(reste)![0];
    const [son, longue] = groupe === "eau" || groupe === "au" ? ["o", "ー"] : groupe === "ou" ? ["u", ""] : groupe === "ie" ? ["i", "ー"] : [groupe === "y" ? "i" : groupe, ""];
    kana += RANGEES[consonne][VOYELLES.indexOf(son)] + longue;
    i += groupe.length;
  }
  return kana;
}

export function katakana(prenom: string): string | null {
  const mots = prenom.trim().split(/[\s\-‐‑]+/).filter(Boolean).map(mot);
  return mots.length > 0 && mots.every((m) => m !== null) ? mots.join("・") : null;
}
