import { alea, poly, trace, f, s, cercle, rect, g, miroir, trame, vitesse, etoile, eclat, boite, vertical, codeBarres, usure, n1 } from "./outils.js";

/** Œil de manga, largeur 230 environ, centré sur l'origine. */
function oeil({ encre, papier, iris, ferme = 0, id, rouge }) {
  const h = 1 - ferme;
  const blanc = `M-106,${20 * h}C-78,${-24 * h} -28,${-46 * h} 26,${-41 * h}C64,${-37 * h} 94,${-14 * h} 106,22C84,46 40,58 0,56C-50,52 -88,38 -106,${20 * h}Z`;
  let rais = "";
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, r = 30 + (i % 3) * 5; rais += `M${n1(6 + r * 0.62 * Math.cos(a))},${n1(6 + r * 0.75 * Math.sin(a))}L${n1(6 + 41 * Math.cos(a))},${n1(6 + 50 * Math.sin(a))}`; }
  return `<clipPath id="${id}">${trace(blanc, "")}</clipPath>${trace(blanc, f(papier))}
  <g clip-path="url(#${id})">
    <ellipse cx="6" cy="6" rx="46" ry="55" ${f(encre)}/><ellipse cx="6" cy="8" rx="39" ry="47" ${f(iris)}/>
    ${trace(rais, s(encre, 2.2))}<ellipse cx="6" cy="4" rx="19" ry="25" ${f(encre)}/>
    ${trace("M-50,-60H62V-14C30,-26 -20,-26 -50,-10Z", f(encre))}
    ${rouge ? `<ellipse cx="6" cy="4" rx="29" ry="36" ${s(rouge, 4)}/>` : ""}
    <ellipse cx="-12" cy="-13" rx="11" ry="14" ${f(papier)}/><ellipse cx="24" cy="26" rx="6" ry="8" ${f(papier)}/>
  </g>
  ${trace(`M-122,34C-94,${-38 * h} -30,${-74 * h} 38,${-64 * h}C86,${-56 * h} 112,-26 142,-22C124,-12 118,2 110,28C96,${-6 * h} 64,${-30 * h} 26,${-34 * h}C-28,${-38 * h} -78,${-14 * h} -122,34Z`, f(encre))}
  ${trace("M112,-26C130,-40 140,-44 158,-46C144,-34 136,-24 128,-14Z", f(encre))}
  ${trace("M-66,48C-30,66 38,70 86,42C44,60 -20,62 -66,48Z", f(encre))}${trace("M60,54l14,12M44,60l8,13", s(encre, 3))}
  ${trace(`M-92,${-44 * h - 8}C-60,${-84 * h - 6} 10,${-100 * h - 6} 74,${-84 * h - 6}C20,${-92 * h - 6} -48,${-78 * h - 6} -92,${-44 * h - 8}Z`, f(encre))}`;
}
const sourcil = (e) => trace("M-134,-60C-84,-116 10,-140 140,-128C128,-118 60,-104 20,-98C-40,-90 -90,-78 -134,-60Z", f(e));

/** Mèches : lames noires qui tombent, avec un reflet. */
function meches(liste, encre, papier) {
  return liste.map(([x, w, h, d]) => trace(`M${x},-30L${x + w},-30C${x + w * 0.95 + d * 0.3},${h * 0.45} ${x + w * 0.7 + d * 0.7},${h * 0.8} ${x + w * 0.45 + d},${h}C${x + w * 0.2 + d * 0.5},${h * 0.7} ${x},${h * 0.35} ${x},-30Z`, `${f(encre)} stroke="${papier}" stroke-width="3.5"`) + trace(`M${x + w * 0.42},0C${x + w * 0.5 + d * 0.2},${h * 0.3} ${x + w * 0.46 + d * 0.5},${h * 0.5} ${x + w * 0.4 + d * 0.72},${h * 0.7}`, s(papier, 2.4))).join("");
}

export function regards() {
  const N = "#151517", P = "#f0e9da", R = "#e3262c", a = alea(4);
  const herbes = Array.from({ length: 150 }, () => { const x = a() * 1040 - 20, h = 26 + a() * 74, p = 18 + a() * 40; return `M${n1(x)},1010Q${n1(x + p * 0.2)},${n1(1000 - h * 0.6)} ${n1(x + p)},${n1(1000 - h)}Q${n1(x + p * 0.45)},${n1(1000 - h * 0.4)} ${n1(x + 9)},1010Z`; }).join("");
  const samourai = `
    ${trace("M-96,-158C-40,-176 -10,-196 6,-226C22,-196 56,-176 116,-160C60,-146 -40,-144 -96,-158Z", f(N))}${trace("M-22,-160H34L26,-138H-14Z", f(N))}
    ${trace("M-10,-158C-34,-150 -50,-140 -58,-112L-70,-52C-76,-20 -72,30 -84,70H86C76,20 66,-10 62,-50L56,-116C50,-142 34,-152 20,-158Z", f(N))}
    ${trace("M20,-150C80,-150 120,-120 214,-138C176,-104 210,-86 250,-74C190,-66 150,-60 120,-24C96,-40 60,-60 40,-60Z", f(N))}
    ${trace("M-44,-124C-82,-104 -92,-84 -100,-58L-86,-50C-78,-74 -64,-88 -40,-98Z", f(N))}
    ${trace("M-84,-62L-304,34L-312,34L-308,28L-92,-74Z", f(N))}${trace("M-104,-66l22,-6l4,12l-20,8Z", f(N))}`;
  return `<defs>${usure("us", 0.3, 0.03, 8)}${usure("us2", 0.55, 0.05, 2)}
  <clipPath id="pa"><polygon points="0,0 768,0 768,232 0,318"/></clipPath><clipPath id="pb"><polygon points="0,344 768,258 768,640 0,640"/></clipPath><clipPath id="pc"><rect x="0" y="666" width="1000" height="344"/></clipPath></defs>
  <g filter="url(#us)">
  <g clip-path="url(#pa)">${rect(0, 0, 768, 330, f(P))}
    ${trame(0, 0, 768, 330, 9, (x, y) => 0.95 - y / 170 + Math.abs(x - 384) / 1500, f(N))}
    ${trame(330, 120, 120, 200, 9, (x) => 0.55 - Math.abs(x - 398) / 90, f(N))}
    ${trace("M392,196C400,232 398,262 384,296C402,284 414,262 410,232Z", f(N))}
    ${g("translate(205,178) rotate(7) scale(-1.08,1.08)", sourcil(N) + oeil({ encre: N, papier: P, iris: "#b9b1a2", ferme: 0.34, id: "o1" }))}
    ${g("translate(574,168) rotate(-7) scale(1.08)", sourcil(N) + oeil({ encre: N, papier: P, iris: "#b9b1a2", ferme: 0.34, id: "o2" }))}
    ${meches([[-20, 90, 190, 40], [60, 80, 120, 70], [150, 95, 150, 88], [262, 80, 128, 74], [330, 96, 236, 26], [420, 70, 120, -46], [480, 92, 150, -70], [590, 90, 116, -64], [676, 120, 210, -20]], N, P)}</g>
  <g clip-path="url(#pb)">${rect(0, 250, 768, 400, f(P))}
    ${vitesse(400, 470, 270, 760, 150, 5, f(N))}
    ${trame(60, 380, 660, 260, 10, (x, y) => (Math.hypot((x - 400) / 1.5, y - 470) - 170) / 240, f(N))}
    ${g("translate(392,478) rotate(-3) scale(2.15)", oeil({ encre: N, papier: P, iris: R, id: "o3", rouge: P }))}
    ${meches([[30, 100, 560, 60], [128, 60, 420, 60], [650, 130, 600, -70]], N, P)}</g>
  <g clip-path="url(#pc)">${rect(0, 666, 1000, 344, f(P))}
    ${cercle(610, 850, 172, f(R))}
    ${[720, 744, 772, 930, 952].map((y, i) => trace(`M${-20 + i * 60},${y}q160,-14 330,0t420,0t400,0v${3 + (i % 3) * 3}q-160,14 -400,0t-420,0t-330,0Z`, f(i % 2 ? N : P))).join("")}
    ${trame(0, 666, 1000, 130, 9, (x, y) => 0.75 - (y - 666) / 120, f(N))}
    ${trace("M0,1010V960C200,930 330,950 520,938C700,928 860,950 1000,930V1010Z", f(N))}${trace(herbes, f(N))}
    ${g("translate(610,930) scale(1.02)", samourai)}
    ${Array.from({ length: 26 }, () => { const x = a() * 1000, y = 680 + a() * 260, r = 5 + a() * 9; return g(`translate(${n1(x)},${n1(y)}) rotate(${n1(a() * 360)})`, trace(`M0,${-r}Q${r},0 0,${r}Q${-r * 0.7},0 0,${-r}Z`, f(a() > 0.5 ? R : N))); }).join("")}</g>
  </g>
  <g filter="url(#us)">${vertical("ミオラ", 886, 196, 214, "Dela Gothic One", f(R), 0.98)}</g>
  <g filter="url(#us2)">${boite("MIORA", "Anton", 0, 1040, 1000, 236, f(P), { etire: 2.1 })}</g>
  ${rect(0, 1302, 1000, 5, f(P))}
  ${boite("第三話　決闘", "Dela Gothic One", 0, 1324, 300, 40, f(P), { a: "gm" })}
  ${boite("ÉPISODE 03 : LE DUEL", "Space Mono", 330, 1330, 380, 26, f(P), { a: "gm", graisse: 700 })}
  ${codeBarres(768, 1322, 232, 44, 9, f(R))}`;
}

export function mecha() {
  const O = "#ff5a1f", O2 = "#c93a0c", C = "#f2ead9", C2 = "#cfc4ae", C3 = "#988d7a", N = "#16171c", A = "#4ff0e0", G = "#3a3d47", G2 = "#5b606d";
  const tr = `stroke="${N}" stroke-width="5" stroke-linejoin="round"`;
  const p = (pts, c, t = tr) => poly(pts, `${f(c)} ${t}`);
  // Moitié droite de la tête, l'axe est à x = 0.
  const cote = `
    ${p([[190, 170], [330, 40], [470, -40], [486, -28], [380, 110], [270, 222]], C)}${p([[270, 222], [380, 110], [486, -28], [480, 14], [392, 146], [290, 250]], O)}
    ${p([[150, 690], [330, 640], [470, 720], [560, 900], [560, 1010], [120, 1010]], O)}${p([[330, 640], [470, 720], [560, 900], [560, 1010], [470, 1010], [430, 800]], O2)}
    ${p([[190, 730], [320, 690], [400, 760], [410, 800], [250, 830]], C)}${p([[250, 830], [410, 800], [414, 822], [256, 856]], C3)}
    ${[0, 1, 2].map((i) => p([[262 + i * 8, 880 + i * 34], [420 + i * 12, 846 + i * 34], [424 + i * 12, 866 + i * 34], [266 + i * 8, 902 + i * 34]], N, "")).join("")}
    ${p([[0, 600], [96, 590], [150, 640], [150, 760], [80, 830], [0, 830]], G)}${[0, 1, 2, 3].map((i) => p([[20, 664 + i * 38], [130, 652 + i * 34], [130, 668 + i * 34], [20, 684 + i * 38]], G2, "")).join("")}
    ${p([[200, 210], [276, 186], [318, 250], [312, 424], [262, 470], [214, 400]], G)}${p([[232, 238], [276, 222], [296, 262], [292, 396], [262, 424], [238, 386]], O)}${p([[262, 230], [276, 222], [296, 262], [292, 396], [262, 424]], O2)}
    ${cercle(262, 316, 26, `${f(N)}`)}${cercle(262, 316, 15, f(A))}
    ${p([[0, 40], [92, 60], [176, 124], [220, 226], [214, 330], [120, 300], [60, 262], [0, 256]], C)}
    ${p([[92, 60], [176, 124], [220, 226], [214, 330], [168, 314], [160, 200]], C2)}${p([[188, 214], [220, 226], [214, 330], [190, 322]], C3, "")}
    ${trace("M60,262L78,150L140,120", s(C3, 5))}${trace("M96,284L112,190L186,204", s(C3, 4))}
    ${p([[0, 250], [60, 258], [140, 300], [218, 322], [222, 380], [130, 410], [40, 386], [0, 392]], N, "")}
    ${poly([[0, 336], [60, 332], [204, 334], [196, 366], [96, 372], [34, 366], [0, 352]], f(A))}${poly([[0, 336], [60, 332], [204, 334], [200, 346], [60, 344], [0, 344]], f("#e6fffb"))}${[70, 104, 138].map((x) => poly([[x, 344], [x + 10, 344], [x + 2, 370], [x - 8, 370]], f("#1fa79b"))).join("")}
    ${p([[218, 326], [244, 352], [240, 494], [176, 604], [104, 640], [118, 530], [170, 450], [196, 380]], C)}${p([[244, 352], [240, 494], [176, 604], [104, 640], [110, 606], [200, 480], [222, 372]], C2)}
    ${p([[0, 394], [44, 384], [118, 414], [130, 500], [100, 604], [48, 668], [0, 676]], O)}${p([[118, 414], [130, 500], [100, 604], [48, 668], [40, 640], [84, 560], [92, 450]], O2)}
    ${[0, 1, 2].map((i) => p([[24, 470 + i * 38], [86 - i * 5, 484 + i * 34], [84 - i * 5, 500 + i * 34], [24, 490 + i * 38]], N, "")).join("")}
    ${p([[0, -56], [30, -10], [42, 130], [26, 262], [0, 280]], O)}${p([[16, -30], [30, -10], [42, 130], [26, 262], [14, 268]], O2, "")}`;
  const tete = miroir(cote) + poly([[-14, 60], [14, 60], [18, 150], [0, 176], [-18, 150]], `${f(A)} ${tr}`) + poly([[-14, 60], [0, 60], [0, 176], [-18, 150]], f("#c9fff9"));
  return `<defs>${usure("us", 0.22, 0.035, 5)}</defs><g filter="url(#us)">
  ${vertical("起動", 170, 330, 330, "Dela Gothic One", f(O), 0.98)}
  ${rect(620, 60, 377, 720, s(C, 5))}${trame(620, 60, 380, 720, 13, (x, y) => (y - 60) / 900, f(C2))}
  ${g("translate(500,212) scale(.86)", tete)}
  ${rect(0, 1066, 1000, 190, f(C))}${boite("TAHINA", "Anton", 28, 1090, 640, 142, f(N), { etire: 2.4 })}
  ${rect(700, 1066, 6, 190, f(N))}
</g>${boite("UNITÉ-R4 / MODE COMBAT", "Space Mono", 640, 16, 360, 30, f(C), { a: "dm", graisse: 700 })}${boite("PILOTE Nº 04", "Space Mono", 730, 1092, 244, 30, f(N), { a: "gm", graisse: 700 })}${boite("タヒナ専用機", "Dela Gothic One", 730, 1138, 244, 40, f(O2), { a: "gm" })}${codeBarres(730, 1196, 244, 36, 3, f(N))}`;
}

export function magique() {
  const V = "#5b2a86", R = "#ff6fae", R2 = "#ffb3d4", J = "#ffd75e", B = "#fff8fc", L = "#a58bff", C = "#8fe3ff";
  const tr = `stroke="${V}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"`;
  const plume = (a, l, w, c) => g(`rotate(${a})`, trace(`M0,${-w / 2}C${l * 0.4},${-w * 0.95} ${l * 0.92},${-w * 0.7} ${l},0C${l * 0.9},${w * 0.5} ${l * 0.4},${w * 0.6} 0,${w / 2}Z`, `${f(c)} ${tr}`));
  const aile = g("translate(120,560)", [[-52, 372, 96, B], [-34, 384, 92, B], [-16, 350, 88, B], [2, 300, 82, B], [20, 240, 74, B]].map(([a, l, w, c]) => plume(a, l, w, c)).join("") + [[-44, 226, 74, R2], [-22, 220, 70, R2], [0, 184, 64, R2]].map(([a, l, w, c]) => plume(a, l, w, c)).join(""));
  const boucle = `${trace("M10,0C60,-70 170,-120 214,-84C246,-50 236,40 206,66C160,96 60,50 10,0Z", `${f(R)} ${tr}`)}${trace("M40,-6C90,-40 150,-62 190,-56C160,-34 90,-10 40,-6Z", f("#d63f85"))}${trace("M14,14C60,60 110,130 116,240L172,200L214,232C200,120 120,50 40,10Z", `${f(R)} ${tr}`)}${trace("M60,60C100,110 128,160 136,212", s("#d63f85", 7))}`;
  const br = Array.from({ length: 10 }, (_, i) => { const w = ((-90 + i * 36) * Math.PI) / 180, k = i % 2 ? 112 : 236; return [k * Math.cos(w), k * Math.sin(w)]; });
  const tons = ["#ffd9ea", "#ff9cc8", R, "#e8498f", "#d63f85", "#e8498f", "#ff8fc0", "#ff9cc8", R2, "#ffe9f3"];
  const cristal = poly(br, `${f(J)} stroke="${V}" stroke-width="44" stroke-linejoin="round"`) + poly(br, `${f(J)} stroke="${J}" stroke-width="26" stroke-linejoin="round"`) + br.map((p, i) => poly([[0, 0], p, br[(i + 1) % 10]], f(tons[i]))).join("") + poly(br, `fill="none" ${tr}`) + poly(br.map(([x, y]) => [x * 0.42, y * 0.42]), `${f(B)} opacity=".85"`) + trace("M-26,-150L0,-206", s(B, 14));
  const queue = [[R, 0], [J, 1], [C, 2], [L, 3]].map(([c, i]) => trace(`M${500 - i * 6},${500 + i * 4}C${600 - i * 34},${250 + i * 10} ${720 - i * 26},${130 + i * 30} ${950 - i * 6},${40 + i * 52}L${956 - i * 4},${92 + i * 52}C${760 - i * 26},${180 + i * 34} ${650 - i * 30},${300 + i * 20} ${560 - i * 6},${520}Z`, `${f(c)} ${tr}`)).join("");
  return `${queue}${miroir(g("translate(500,0)", aile), 500)}
  ${g("translate(500,500) rotate(-6) scale(1.02)", cristal)}
  ${g("translate(500,770) scale(1.05)", miroir(boucle) + cercle(0, 4, 46, `${f(J)} ${tr}`) + etoile(0, 6, 28, 13, 5, f(B)))}
  ${[[90, 150, 62, C], [320, 230, 50, R], [60, 800, 40, R], [930, 800, 54, C], [930, 420, 34, J], [250, 60, 26, B]].map(([x, y, r, c]) => eclat(x, y, r, `${f(c)} stroke="${V}" stroke-width="6" stroke-linejoin="round"`, 0.2)).join("")}
  ${boite("Soa", "Chango", 110, 1010, 780, 260, `${f(V)} stroke="${V}" stroke-width="22" stroke-linejoin="round"`, { etire: 1.4 })}${boite("Soa", "Chango", 110, 1000, 780, 260, `${f(B)} stroke="${V}" stroke-width="7" paint-order="stroke"`, { etire: 1.4 })}
  ${boite("PILOTE DE COMÈTES", "Mochiy Pop One", 170, 1318, 660, 48, f(V), {})}`;
}
