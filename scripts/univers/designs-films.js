import { alea, poly, trace, f, s, cercle, rect, g, miroir, lisse, trame, boite, usure, rayons, ruban, n1 } from "./outils.js";

export function kaiju() {
  const N = "#17161b", R = "#e5301f", J = "#ffc21c", P = "#f7ecd4", T = "#0f7d86", a = alea(21);
  const tour = (x, w, y, c, fen, pas = 26) => rect(x, y, w, 1200 - y, f(c)) + Array.from({ length: Math.floor((1180 - y) / pas) }, (_, j) => Array.from({ length: Math.floor((w - 14) / 20) }, (_, i) => (a() > 0.42 ? rect(x + 10 + i * 20, y + 14 + j * pas, 11, pas * 0.52, f(fen)) : "")).join("")).join("");
  // Moitié droite de la tête du chat, axe à x = 0.
  const tete = `
    ${trace("M0,-210C70,-214 110,-204 146,-186C176,-250 226,-318 262,-344C288,-280 300,-180 288,-96C318,-40 328,20 314,84C292,176 190,244 0,250Z", f(N))}
    ${trace("M178,-178C200,-226 226,-262 246,-284C260,-236 264,-176 258,-130C232,-154 206,-168 178,-178Z", f(R))}
    ${trace("M0,-206L22,-204L10,-96L0,-70ZM46,-204L80,-200L48,-112Z", f(T))}
    ${trace("M306,-20L208,6L300,16ZM318,48L222,46L310,84Z", f(T))}
    ${trace("M58,-34C90,-92 170,-104 228,-74C216,-6 150,34 92,16C70,8 58,-10 58,-34Z", f(J))}
    ${trace("M146,-92C162,-60 160,-14 140,18C124,-12 126,-62 146,-92Z", f(N))}${cercle(176, -58, 10, f(P))}
    ${trace("M40,-60C90,-124 180,-130 250,-86C180,-106 100,-98 58,-36Z", f(R))}
    ${trace("M0,22H34C32,44 14,58 0,60Z", f(R))}
    ${trace("M0,70C40,92 90,84 126,56C150,120 120,214 0,222Z", f(R))}${trace("M0,150C40,150 74,166 88,186C60,212 30,220 0,222Z", f("#ff8f7a"))}
    ${trace("M34,84L88,80L70,146ZM16,88H30L24,110Z", f(P))}${trace("M44,214L62,164L84,196Z", f(P))}
    ${trace("M150,64L352,30M156,84L356,92M150,104L336,150", s(P, 6))}`;
  const patte = `${trace("M0,0C-10,-120 10,-230 60,-250C120,-262 170,-226 176,-160C186,-80 176,0 190,60H0Z", f(N))}${[[34, -200], [84, -222], [134, -200]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="19" ry="25" ${f(R)}/>`).join("")}<ellipse cx="88" cy="-142" rx="44" ry="34" ${f(R)}/>${[[30, -216], [84, -238], [140, -214]].map(([x, y]) => poly([[x - 12, y], [x + 12, y], [x + (x - 84) * 0.1, y - 46]], f(P))).join("")}`;
  const helico = `${trace("M-60,0C-60,-26 -20,-34 14,-30L120,-22V-12L20,6C0,22 -56,22 -60,0Z", f(N))}${trace("M-46,-4C-44,-18 -26,-22 -10,-22V0Z", f(J))}${trace("M-90,-46H70M-10,-46V-30M112,-40V4M-50,30H20M-34,16V30M0,14V30", s(N, 6))}`;
  return `<defs>${usure("us", 0.32, 0.03, 12)}<clipPath id="cad"><rect x="0" y="0" width="1000" height="1190"/></clipPath></defs><g filter="url(#us)"><g clip-path="url(#cad)">
  ${rect(0, 0, 1000, 1190, f(J))}${rayons(500, 520, 1100, 30, f(R), 0, 0.5, 0.25)}
  ${trame(0, 640, 1000, 550, 12, (x, y) => (y - 640) / 560, f(R))}
  ${trace("M170,1200C170,960 230,800 340,740H660C770,800 830,960 830,1200Z", f(N))}${trace("M400,790L500,850L600,790L560,900L500,930L440,900ZM300,870L380,900L290,930ZM700,870L620,900L710,930ZM270,970L370,990L262,1020ZM730,970L630,990L738,1020Z", f(T))}
  ${g("translate(500,560) scale(1.12)", miroir(tete))}
  ${g("translate(60,800) rotate(-10)", patte)}${g("translate(940,860) scale(-1,1) rotate(-4)", patte)}
  ${tour(-10, 120, 900, T, P)}${tour(890, 120, 930, T, P)}${tour(230, 110, 970, T, J)}${tour(650, 124, 950, T, J)}
  ${tour(80, 130, 1010, N, J)}${tour(330, 150, 1040, N, J)}${tour(470, 90, 990, N, P)}${tour(548, 130, 1056, N, J)}${tour(760, 150, 1016, N, J)}${trace("M515,990V930M500,950H530", s(N, 7))}
  ${trace("M270,970L262,930L300,940L306,900L330,934L350,916L340,970Z", f(R))}${trace("M284,970L286,950L304,954L312,932L324,970Z", f(J))}
  ${g("translate(180,150) rotate(8)", helico)}${g("translate(880,120) scale(-.66,.66) rotate(8)", helico)}</g>
  ${rect(0, 0, 1000, 1190, s(N, 14))}
  <g transform="translate(0,0)">${boite("MIRAY", "Dela Gothic One", 20, 1216, 960, 210, f(R), { etire: 1.9 })}</g>
  ${boite("CONTRE LE CHAT GÉANT", "Anton", 20, 1444, 690, 72, f(N), { a: "gm", etire: 1.6 })}${boite("巨大猫、襲来", "Dela Gothic One", 730, 1448, 250, 64, f(N), { a: "dm", etire: 1.6 })}</g>`;
}

export function kraken() {
  const E = "#16324a", P = "#f4ecd9", R = "#e2563a", V = "#1f8a86", V2 = "#0f5f63";
  const tentacule = (p, w0, w1 = 6, cote = 1) => {
    const r = ruban(p, (t) => w0 + (w1 - w0) * Math.pow(t, 0.8), 12), n = r.axe.length;
    const bande = lisse(r.axe.map(([x, y], i) => [x + r.N[i][0] * r.N[i][2] * 0.28 * cote, y + r.N[i][1] * r.N[i][2] * 0.28 * cote])) + "L" + lisse(r.axe.map(([x, y], i) => [x + r.N[i][0] * r.N[i][2] * cote, y + r.N[i][1] * r.N[i][2] * cote]).toReversed()).slice(1) + "Z";
    let v = "", o = "", d = 0;
    for (let i = 1; i < n - 1; i++) {
      const [nx, ny, w] = r.N[i], [x, y] = r.axe[i]; d += 12;
      if (d > w * 0.62 + 7) { d = 0; v += cercle(x + nx * w * 0.66 * cote, y + ny * w * 0.66 * cote, Math.max(2.5, w * 0.24), `${f(P)} stroke="${E}" stroke-width="3.5"`) + cercle(x + nx * w * 0.66 * cote, y + ny * w * 0.66 * cote, Math.max(1, w * 0.09), f(E)); }
      if (w > 9) o += `M${n1(x - nx * w * 0.95 * cote)},${n1(y - ny * w * 0.95 * cote)}L${n1(x - nx * w * 0.42 * cote)},${n1(y - ny * w * 0.42 * cote)}`;
    }
    const [fx, fy] = r.axe.at(-1);
    return cercle(fx, fy, w1 * 0.5 + 6, f(E)) + trace(r.d, `${f(V)} stroke="${E}" stroke-width="13" stroke-linejoin="round"`) + trace(r.d, f(V)) + cercle(fx, fy, w1 * 0.5, f(V)) + trace(bande, f("#f0b48e")) + trace(o, s(V2, 3.4)) + v;
  };
  const vague = (y, amp, pas, c) => { let d = `M-20,1200V${y}`; for (let x = -20; x < 1020; x += pas) d += `C${x + pas * 0.3},${y - amp} ${x + pas * 0.62},${y - amp * 1.3} ${x + pas * 0.9},${y - amp * 0.5}C${x + pas * 0.72},${y - amp * 0.7} ${x + pas * 0.66},${y - amp * 0.1} ${x + pas},${y}`; return trace(`${d}V1200Z`, `${f(c)} stroke="${E}" stroke-width="7" stroke-linejoin="round"`); };
  const navire = `${trace("M-190,0C-150,70 -90,92 0,92H70C130,88 170,50 196,-14L150,6H-140Z", `${f(R)} stroke="${E}" stroke-width="8" stroke-linejoin="round"`)}${trace("M-150,34C-60,52 80,52 168,28", s(P, 7))}${[-90, -40, 10, 60, 108].map((x) => cercle(x, 62, 8, f(E))).join("")}
    ${trace("M-90,0V-250M20,6V-320M116,0V-220M196,-14L262,-70", s(E, 10))}
    ${[[-90, -230, 74, 90], [-90, -126, 92, 100], [20, -300, 84, 110], [20, -176, 104, 140], [116, -204, 62, 84], [116, -108, 76, 86]].map(([x, y, w, h]) => trace(`M${x - w * 0.8},${y}H${x + w * 0.8}C${x + w * 1.16},${y + h * 0.4} ${x + w * 1.1},${y + h * 0.75} ${x + w * 0.9},${y + h}Q${x},${y + h * 0.78} ${x - w * 0.9},${y + h}C${x - w * 0.6},${y + h * 0.6} ${x - w * 0.6},${y + h * 0.3} ${x - w * 0.8},${y}Z`, `${f(P)} stroke="${E}" stroke-width="7" stroke-linejoin="round"`)).join("")}
    ${trace("M20,-320q36,-22 70,-4q-30,8 -34,26q-18,-14 -36,-6Z", f(R))}`;
  return `<defs>${usure("us", 0.25, 0.03, 9)}<clipPath id="rond"><path d="M60,1010V500A440,440 0 0,1 940,500V1010Z"/></clipPath><clipPath id="bas"><rect x="0" y="0" width="1000" height="1010"/></clipPath></defs><g filter="url(#us)">
  <g clip-path="url(#rond)">${rect(0, 0, 1000, 1100, f("#f3b63f"))}${rayons(500, 520, 900, 44, `${f("#f7cf72")}`, 200, 0.45)}${cercle(500, 470, 230, f(P))}
  ${vague(800, 40, 190, "#8fc7bd")}</g>
  <g clip-path="url(#bas)">${tentacule([[300, 1000], [190, 830], [120, 640], [150, 440], [260, 330], [350, 380], [330, 470], [262, 462]], 112, 12, 1)}
  ${tentacule([[700, 1000], [830, 850], [880, 640], [820, 430], [700, 350], [620, 420], [660, 500], [716, 474]], 112, 12, -1)}</g>
  ${g("translate(500,770) rotate(-9) scale(1.02)", navire)}
  <g clip-path="url(#bas)">${tentacule([[470, 1060], [330, 960], [330, 850], [470, 800], [620, 780], [690, 690], [630, 620], [570, 660]], 92, 10, -1)}</g>
  <g clip-path="url(#rond)">${vague(900, 54, 160, V2)}</g>
  <g clip-path="url(#bas)">${tentacule([[150, 1060], [70, 920], [62, 800], [112, 730], [150, 780], [116, 812]], 74, 10, 1)}${tentacule([[850, 1060], [935, 920], [940, 800], [890, 736], [852, 786], [888, 814]], 74, 10, -1)}</g>
  <g clip-path="url(#rond)">${vague(976, 48, 130, E)}</g>
  ${rect(0, 1010, 1000, 8, f(E))}
  ${boite("VINGT MILLE LIEUES", "Rye", 20, 1040, 960, 104, f(E), { etire: 1.5 })}${boite("SOUS LES MERS", "Rye", 170, 1160, 660, 70, f(R), { etire: 1.5 })}
  ${rect(0, 1256, 1000, 96, f(E))}${boite("CAPITAINE RIVO", "Rye", 60, 1276, 880, 56, f(P), { etire: 1.5 })}</g>`;
}
