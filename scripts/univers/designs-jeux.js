import { alea, poly, trace, f, s, cercle, rect, g, miroir, trame, etoile, boite, txt, vitesse } from "./outils.js";

/** Grille de pixels : on y peint par cellules, elle sort en rectangles. */
function grille(l, h, c) {
  const t = Array.from({ length: h }, () => Array(l).fill(null));
  const px = (x, y, k) => { x = Math.round(x); y = Math.round(y); if (k && x >= 0 && y >= 0 && x < l && y < h) t[y][x] = k; };
  const bloc = (x, y, w, hh, k) => { for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) px(x + i, y + j, k); };
  const disque = (cx, cy, r, k) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) px(cx + x, cy + y, k); };
  const lutin = (lignes, x, y, pal, inv = false) => lignes.forEach((li, j) => [...li].forEach((ch, i) => pal[ch] && px(x + (inv ? li.length - 1 - i : i), y + j, pal[ch])));
  const svg = () => t.map((li, y) => { let o = ""; for (let x = 0; x < l; ) { const k = li[x]; let n = 1; while (x + n < l && li[x + n] === k) n++; if (k) o += `<rect x="${x * c}" y="${y * c}" width="${n * c + 0.3}" height="${c + 0.3}" fill="${k}"/>`; x += n; } return o; }).join("");
  return { px, bloc, disque, lutin, svg };
}

export function rpg() {
  const c = 6.25, G = grille(160, 152, c), a = alea(3);
  ["#1b1147", "#2a1a63", "#472478", "#74308a", "#a83f8c", "#dc5a7e", "#f98a68", "#ffbd62"].forEach((k, i) => { const y = [0, 16, 30, 42, 52, 61, 69, 76][i]; G.bloc(0, y, 160, 90 - y, k); if (i) for (let x = i % 2; x < 160; x += 2) G.px(x, y - 1, k); });
  for (let i = 0; i < 60; i++) G.px(a() * 160, a() * 44, a() > 0.6 ? "#ffffff" : "#b79cf0");
  G.disque(34, 26, 11, "#ffe9a8"); G.disque(38, 23, 9, "#1b1147"); for (let y = 16; y < 34; y++) for (let x = 28; x < 50; x++) if ((x - 38) ** 2 + (y - 23) ** 2 <= 86) G.px(x, y, y < 16 ? "#1b1147" : y < 30 ? "#2a1a63" : "#472478");
  const crete = (base, amp, k, clair, gr) => { const b = alea(gr); let h = base; for (let x = 0; x < 160; x++) { h += Math.sin(x / 9 + gr) * amp * 0.16 + (b() - 0.5) * 2; h = Math.max(base - amp, Math.min(base + amp, h)); for (let y = Math.round(h); y < 110; y++) G.px(x, y, y - h < 3 && Math.sin(x / 9 + gr) < 0 ? clair : k); } };
  crete(70, 10, "#5b2a7d", "#8a3f97", 2);
  // Château.
  const K = "#2a1450", F = "#ffd45e"; G.bloc(112, 52, 34, 40, K); G.bloc(106, 44, 9, 50, K); G.bloc(143, 46, 9, 50, K); G.bloc(124, 32, 11, 40, K);
  [[106, 9, 44], [143, 9, 46], [124, 11, 32]].forEach(([x, w, y]) => { for (let j = 0; j < 12; j++) G.bloc(x - 1 + Math.floor(j / 2.1), y - 1 - j, w + 2 - 2 * Math.floor(j / 2.1), 1, "#e0436c"); G.bloc(x + Math.floor(w / 2) - 1, y + 6, 2, 4, F); });
  G.bloc(129, 14, 1, 8, K); G.bloc(130, 14, 6, 4, F); for (let x = 112; x < 146; x += 4) G.bloc(x, 49, 2, 3, K); [[118, 62], [128, 58], [138, 62], [128, 74]].forEach(([x, y]) => G.bloc(x, y, 3, 5, F));
  crete(88, 5, "#2f1c5c", "#4a2a7c", 7);
  for (let x = -3; x < 162; x += 9) { const h = 15 + Math.floor(a() * 10), yb = 104; for (let j = 0; j < h; j++) { const w = Math.floor((j % 6) / 1.4 + j / 5) + 1; G.bloc(x + 5 - w, yb - h + j, 2 * w, 1, "#1c3a4a"); G.bloc(x + 5 - w, yb - h + j, Math.max(1, w - 2), 1, "#2b6a63"); } }
  G.bloc(0, 102, 160, 50, "#3f9a4e"); G.bloc(0, 102, 160, 2, "#8fdc62"); for (let i = 0; i < 130; i++) { const x = a() * 160, y = 106 + a() * 14; G.bloc(x, y, 1, 2, a() > 0.5 ? "#8fdc62" : "#2a7340"); }
  [[14, 110, "#ff6d8f"], [30, 114, "#fff"], [126, 111, "#ffd45e"], [146, 115, "#ff6d8f"], [108, 114, "#fff"]].forEach(([x, y, k]) => { G.px(x, y, k); G.px(x + 2, y, k); G.px(x + 1, y - 1, k); G.px(x + 1, y + 1, k); G.px(x + 1, y, "#ffb02e"); });
  // Rayons derrière la tasse légendaire.
  for (let r = 16; r < 30; r++) for (let k = 0; k < 12; k++) { const t = (k / 12) * 6.283 + 0.26; if (r % 4 < 3) G.px(78 + r * Math.cos(t) * 1.25, 55 + r * Math.sin(t), r < 21 ? "#fff3b0" : "#ffd45e"); }
  // Héros : bras levés, la tasse au-dessus de la tête (cellules doublées).
  const heros = [
    "...oo..........oo...", "..osso........osso..", "..osso.oooooo.osso..", "..ogg.ohhhhhho.ggo..", "..ogghhHHhhhhhhggo..", "..ogghhhhhhhhhhggo..", "...oghrrrrrrrrhgo...", "...oghhsssssshhgo...", "....ohsessseshho....",
    "....ohsessseshho....", "....oosspsspssoo....", "...occossmmssocco...", "..ocCcgossssogcCco..", "..ocCcggwwwwggcCco..", "..ocCcgggwwgggcCco..", "..ocCcbbbyybbbcCco..", "..ocCcggggggggcCco..", "..occogggooggggocco.", "...oo.oppo.oppo.oo..", "......oppo.oppo.....", ".....okkko.okkko....", ".....ooooo.ooooo...."];
  const pal = { o: "#1a1030", h: "#7a3a1e", H: "#b8622e", s: "#e0a06a", e: "#1a1030", p: "#7b4bd6", m: "#7a3022", r: "#ffcf3f", g: "#22a6b8", w: "#f4f0e6", c: "#d92f55", C: "#ff5e7a", b: "#5a3418", y: "#ffcf3f", k: "#5a3418" };
  heros.forEach((li, j) => [...li].forEach((ch, i) => pal[ch] && G.bloc(58 + i * 2, 62 + j * 2, 2, 2, pal[ch])));
  const tasse = ["..v..v..v...", ".v..v..v....", "..v..v..v...", "oooooooooo..", "owwwwwwwwooo", "oWWWWWWWWo.o", "oWWrWWrWWo.o", "oWWrrrrWWo.o", "oWWWrrWWWooo", "oWWWWWWWWo..", ".oggggggo...", "..oooooo...."];
  tasse.forEach((li, j) => [...li].forEach((ch, i) => { const k = { v: "#ffffff", o: "#1a1030", w: "#5a2c12", W: "#ffd94a", r: "#e0325a", g: "#e09a1c" }[ch]; if (k) G.bloc(67 + i * 2, 44 + j * 2, 2, 2, k); }));
  // Chat compagnon.
  ["o.......o..", "oo.....oo..", "owoooooewo.".replace("e", ""), "owwwwwwwo..", "owewwwewo..", "owwwpwwwo.o", "oowwwwwoo.o", ".owwwwwo.oo", ".owwwwwooo.", ".owowowoo..", ".ooooooo..."].forEach((li, j) => [...li].forEach((ch, i) => { const k = { o: "#1a1030", w: "#ffb45a", e: "#1a1030", p: "#fff" }[ch]; if (k) G.bloc(112 + i * 2, 86 + j * 2, 2, 2, k); }));
  // Barre d'état et boîte de dialogue.
  const coeur = [".rr.rr.", "rwrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."]; for (let i = 0; i < 5; i++) G.lutin(coeur, 112 + i * 9, 5, i < 4 ? { r: "#ff3d5e", w: "#fff" } : { r: "#4b2b66", w: "#4b2b66" });
  G.bloc(4, 122, 152, 27, "#ffffff"); G.bloc(5, 123, 150, 25, "#141034"); G.bloc(7, 125, 146, 21, "#ffffff"); G.bloc(8, 126, 144, 19, "#1d2a7a");
  [[4, 122], [155, 122], [4, 148], [155, 148]].forEach(([x, y]) => G.px(x, y, "#141034"));
  const t = (m, x, y, k, w, a = "gm") => boite(m, "Press Start 2P", x, y, w, 30, f(k), { a, etire: 1 });
  const l = (m, x, y, k, c) => txt(m, x, y, c, "Press Start 2P", f(k), "start");
  return `<g shape-rendering="crispEdges">${G.svg()}</g>${l("RIVO", 96, 846, "#ffd94a", 54)}${l("a trouvé le café sacré !", 96, 894, "#fff", 32)}${poly([[892, 870], [924, 870], [908, 888]], f("#ffd94a"))}${t("NIV. 32", 34, 30, "#fff", 190)}`;
}

export function versus() {
  const N = "#16121f", P = "#fbf3e2", R = "#e8262d", B = "#1c49d8", B2 = "#5fd0ff", J = "#ffd02e", O = "#ff7a1a";
  const tr = `stroke="${N}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
  const kitsune = miroir(`
    ${trace("M0,-128C40,-132 74,-128 100,-138C120,-220 170,-296 212,-326C238,-250 236,-150 212,-70C206,30 130,96 74,170C50,206 26,228 0,230Z", `${f(P)} ${tr}`)}
    ${trace("M122,-146C142,-206 172,-254 200,-282C212,-226 208,-160 192,-112C172,-134 148,-146 122,-146Z", f(R))}${trace("M150,-146C162,-190 178,-222 194,-244", s(N, 6))}
    ${trace("M34,-6C64,-56 130,-84 184,-80C168,-34 104,8 34,-6Z", `${f(N)}`)}${trace("M70,-16C94,-44 130,-60 160,-62C146,-34 108,-14 70,-16Z", f(J))}${trace("M112,-52C122,-40 122,-30 114,-20C104,-28 104,-42 112,-52Z", f(N))}
    ${trace("M40,-46C74,-92 132,-118 186,-112", s(R, 15))}
    ${trace("M196,-20C160,0 130,24 116,60C146,46 176,18 196,-20ZM180,34C150,46 118,74 104,106C134,94 164,68 180,34Z", f(R))}
    ${trace("M0,-128C16,-100 22,-74 0,-34Z", f(R))}${trace("M26,-122C40,-104 40,-86 28,-66", s(R, 9))}
    ${trace("M0,144H34C30,166 14,178 0,180Z", f(N))}${trace("M0,180V196C20,196 44,184 56,166", s(N, 7))}
    ${trace("M58,130L150,112M58,146L140,148", s(N, 4))}`)
    + g("translate(-196,-30) rotate(12)", trace("M0,0C-30,50 -10,90 -34,140M0,0C10,60 26,96 10,150", s(R, 12)) + cercle(0, 0, 20, `${f(J)} ${tr}`));
  const oni = miroir(`
    ${trace("M70,-190C90,-250 150,-280 176,-372C230,-300 230,-206 158,-150Z", `${f(P)} ${tr}`)}${trace("M96,-206L170,-176M118,-240L196,-216M146,-272L208,-258", s(N, 6))}
    ${trace("M0,-206C90,-214 180,-180 214,-100C250,-60 246,0 226,40C226,130 160,226 0,240Z", `${f(R)} ${tr}`)}
    ${trace("M0,-206C60,-210 130,-196 176,-156C120,-170 40,-160 0,-120Z", f("#ff5a4a"))}
    ${trace("M20,-60C40,-120 130,-150 206,-104C190,-84 170,-74 150,-66C100,-84 60,-60 20,-40Z", f(N))}
    ${trace("M44,-34C70,-72 130,-76 168,-48C150,-6 80,2 44,-34Z", `${f(J)} ${tr}`)}${cercle(104, -38, 13, f(N))}${trace("M56,-10C90,14 140,8 168,-22", s(N, 7))}
    ${trace("M0,-54C16,-40 20,0 42,14C66,24 62,52 36,52H0Z", `${f("#c4161f")} ${tr}`)}<ellipse cx="26" cy="38" rx="11" ry="7" ${f(N)}/>
    ${trace("M0,84C60,76 130,70 180,96C176,166 110,204 0,206Z", `${f(N)}`)}${trace("M0,168C50,150 100,160 124,176C90,194 40,198 0,198Z", f("#ff6a5c"))}
    ${trace("M0,84H30L28,112H0ZM34,82H64L60,110H36ZM68,80L98,79L92,108H68Z", f(P))}${trace("M102,80C118,78 136,80 148,84C142,110 134,130 122,144C108,126 102,104 102,80Z", `${f(P)} ${tr}`)}${trace("M138,182C126,166 122,140 126,116C146,130 158,146 162,162Z", `${f(P)} ${tr}`)}
    ${trace("M196,20C176,30 170,54 180,76M60,-150C80,-160 110,-160 130,-150", s("#9d0f17", 8))}`);
  return `<defs><clipPath id="t"><rect width="1000" height="835"/></clipPath><clipPath id="cg"><polygon points="0,0 590,0 410,836 0,836"/></clipPath><clipPath id="cd"><polygon points="590,0 1000,0 1000,836 410,836"/></clipPath></defs><g clip-path="url(#t)">
  <g clip-path="url(#cg)">${rect(0, 0, 1000, 836, f(B))}${vitesse(262, 440, 210, 900, 130, 4, f(B2))}${trame(0, 430, 600, 400, 13, (x, y) => (y - 450) / 420, f(N))}</g>
  <g clip-path="url(#cd)">${rect(0, 0, 1000, 836, f(J))}${vitesse(742, 440, 220, 900, 130, 9, f(O))}${trame(400, 430, 600, 400, 13, (x, y) => (y - 450) / 420, f(N))}</g>
  ${g("translate(262,474) scale(.94)", kitsune)}${g("translate(768,474) scale(.86)", trace("M-30,-207H30", s(N, 9)) + oni)}
  ${poly([[582, -10], [610, -10], [428, 840], [400, 840]], f(P))}
  ${g("translate(0,0)", [[40, 1], [560, 0]].map(([x, gauche]) => rect(x, 42, 400, 40, `${f(N)} stroke="${P}" stroke-width="6"`) + rect(gauche ? x + 26 : x + 5, 47, gauche ? 369 : 250, 30, f(gauche ? "#46e06a" : J)) + rect(gauche ? x + 26 : x + 5, 47, gauche ? 369 : 250, 9, f("rgba(255,255,255,.55)")) + (gauche ? rect(x + 5, 47, 21, 30, f(R)) : rect(x + 255, 47, 140, 30, f(R)))).join(""))}
  ${cercle(500, 62, 48, `${f(N)} stroke="${P}" stroke-width="7"`)}${boite("99", "Bungee", 470, 42, 60, 40, f(J))}
  ${boite("HERY", "Bungee", 40, 690, 330, 92, `${f(P)} stroke="${N}" stroke-width="16" paint-order="stroke" stroke-linejoin="round"`, { a: "gm", etire: 1.3 })}${boite("LUNDI", "Bungee", 640, 690, 320, 92, `${f(P)} stroke="${N}" stroke-width="16" paint-order="stroke" stroke-linejoin="round"`, { a: "dm", etire: 1.3 })}
  ${g("translate(503,706) rotate(-8) scale(.74)", etoile(0, 0, 170, 106, 11, `${f(R)} stroke="${N}" stroke-width="10" stroke-linejoin="round"`) + boite("VS", "Bungee", -96, -64, 192, 128, `${f(P)} stroke="${N}" stroke-width="18" paint-order="stroke" stroke-linejoin="round"`))}
  </g>`;
}
