import { alea, poly, trace, f, s, cercle, rect, g, miroir, boite, vertical, usure, rayons, n1 } from "./outils.js";

export function tokyo() {
  const a = alea(17), fuite = [520, 1130], roses = ["#ff3f8e", "#34e3ff", "#ffd34d", "#9b6bff", "#ff6a3c", "#5dffb0"];
  // Un point d'un mur (cote -1 ou 1), à la profondeur t (0 devant, 1 au fond) et à la hauteur y (au premier plan).
  const P = (cote, t, y) => { const k = 1 - t; return [fuite[0] + cote * 560 * k + (cote > 0 ? 0 : 0), fuite[1] + (y - fuite[1]) * k]; };
  let murs = "", ens = "", halos = "";
  for (const cote of [-1, 1]) {
    const bornes = [0, 0.2, 0.38, 0.53, 0.66, 0.77, 0.86], hauts = cote < 0 ? [-300, 60, -500, -100, -900, -400] : [200, -400, 0, -700, -300, -1200];
    for (let b = 5; b >= 0; b--) {
      const [t0, t1] = [bornes[b], bornes[b + 1]], c = ["#241047", "#2d1459", "#371a6b", "#43207d", "#54298f", "#6a35a0"][b], h = hauts[b];
      murs += poly([P(cote, t0, h), P(cote, t1, h), P(cote, t1, 1700), P(cote, t0, 1700)], f(c));
      for (let y = h + 60; y < 1420; y += 104) for (let i = 0; i < 4; i++) { const u = t0 + ((t1 - t0) * (i + 0.18)) / 4, v = t0 + ((t1 - t0) * (i + 0.78)) / 4; const q = a(); if (q > 0.36) murs += poly([P(cote, u, y), P(cote, v, y), P(cote, v, y + 58), P(cote, u, y + 58)], `${f(q > 0.8 ? "#ffcf6b" : q > 0.66 ? "#ff7fb0" : "#1a0b36")} opacity="${b > 3 ? 0.7 : 0.95}"`); }
      const q = [P(cote, t0, 1490), P(cote, t1, 1490), P(cote, t1, 1690), P(cote, t0, 1690)], k = roses[(b * 2 + (cote > 0 ? 1 : 0)) % 6]; const e = t1 - t0, v = (x0, x1, y0, y1, c) => poly([P(cote, t0 + e * x0, y0), P(cote, t0 + e * x1, y0), P(cote, t0 + e * x1, y1), P(cote, t0 + e * x0, y1)], f(c));
      murs += poly(q, f("#1a0b36")) + v(0.06, 0.94, 1520, 1662, "#ffe2a0") + v(0.06, 0.94, 1600, 1662, "#ffb45e") + [0.24, 0.42, 0.6, 0.78].map((x) => v(x, x + 0.03, 1520, 1690, "#1a0b36")).join("") + [0.08, 0.26, 0.44, 0.62, 0.8].map((x) => v(x, x + 0.13, 1512, 1562, k)).join("") + poly([P(cote, t0, 1440), P(cote, t1, 1440), P(cote, t1, 1512), P(cote, t0, 1512)], f(k));
    }
  }
  // Enseignes en drapeau, face au passant.
  const enseigne = (x, y, w, mot, c, plein, police = "Dela Gothic One") => { const n = [...mot].length, h = n * w * 0.92 + w * 0.3; const fond = rect(x, y, w, h, `${f(plein ? c : "#150830")} stroke="${c}" stroke-width="${w * 0.06}" rx="${w * 0.08}"`); halos += rect(x, y, w, h, f(c)); ens += fond + rect(x + w * 0.09, y + w * 0.09, w * 0.82, h - w * 0.18, s(plein ? "#fff" : c, w * 0.018, `opacity=".7"`)) + vertical(mot, x + w / 2, y + w * 0.86, w * 0.72, police, f(plein ? "#180a33" : "#fff"), 1.27); };
  enseigne(590, 740, 66, "寿司", roses[2], true); enseigne(352, 720, 78, "酒場", roses[1], false); enseigne(672, 560, 96, "カラオケ", roses[0], false); enseigne(236, 560, 116, "喫茶", roses[4], true); enseigne(742, 70, 178, "RIVO", roses[1], true, "Bowlby One"); enseigne(50, 700, 160, "拉麺", roses[0], true); enseigne(800, 800, 134, "ゲーム", roses[5], false);
  const sol = `${poly([[-700, 2026], [fuite[0] - 112, 1196], [fuite[0] + 112, 1196], [1740, 2026]], f("#3a1a6e"))}${trace("M-110,2026L436,1214M1150,2026L604,1214", s("#ff9ad0", 5))}${poly([[-60, 2026], [fuite[0] - 80, 1214], [fuite[0] + 80, 1214], [1100, 2026]], "fill=\"url(#so)\"")}`;
  let reflets = ""; for (let i = 0; i < 210; i++) { const y = 1230 + Math.pow(a(), 1.4) * 800, k = (y - 1130) / 896, x = fuite[0] + (a() * 2 - 1) * 540 * k; reflets += `<rect x="${n1(x - 50 * k)}" y="${n1(y)}" width="${n1((40 + a() * 130) * k)}" height="${n1(3 + 9 * k)}" rx="4" fill="${roses[Math.floor(a() * 6)]}" opacity="${n1(0.3 + a() * 0.6)}"/>`; }
  const lanternes = (x0, y0, x1, y1, n, r) => { let o = trace(`M${x0},${y0}Q${(x0 + x1) / 2},${Math.max(y0, y1) + 90} ${x1},${y1}`, s("#0c0420", 5)); for (let i = 1; i < n; i++) { const t = i / n, x = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * ((x0 + x1) / 2) + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (Math.max(y0, y1) + 90) + t * t * y1; halos += cercle(x, y + r * 1.2, r * 1.3, f("#ff5a3c")); o += rect(x - r * 0.42, y + r * 0.05, r * 0.84, r * 0.26, f("#0c0420")) + `<ellipse cx="${n1(x)}" cy="${n1(y + r * 1.2)}" rx="${r * 0.86}" ry="${r}" fill="#ff5a3c"/><ellipse cx="${n1(x)}" cy="${n1(y + r * 1.2)}" rx="${r * 0.4}" ry="${r}" fill="#ffb056"/>` + rect(x - r * 0.4, y + r * 2.1, r * 0.8, r * 0.24, f("#0c0420")); } return o; };
  const guirlandes = lanternes(150, 560, 900, 590, 6, 34) + lanternes(330, 900, 720, 900, 6, 18);
  const passant = `${trace("M-150,-250C-140,-350 -60,-396 0,-396C60,-396 140,-350 150,-250C120,-272 96,-272 76,-250C54,-274 24,-274 0,-250C-24,-274 -54,-274 -76,-250C-96,-272 -120,-272 -150,-250Z", f("#ff3f8e"))}${trace("M0,-396C-30,-360 -70,-310 -76,-250C-96,-272 -120,-272 -150,-250C-140,-350 -60,-396 0,-396Z", f("#c81f69"))}${trace("M0,-396V-412M4,-250V-120", s("#0c0420", 7))}
    ${cercle(-6, -196, 34, f("#0c0420"))}${trace("M-52,-150C-40,-172 30,-172 44,-148L58,10H-66Z", f("#0c0420"))}${trace("M-46,0L-40,130H-10L-4,20L6,130H36L42,0Z", f("#0c0420"))}${trace("M44,-140L52,10", s("#34e3ff", 5))}${trace("M36,-138C52,-120 40,-104 8,-128", s("#0c0420", 22))}${trace("M42,-136C52,-120 44,-108 16,-120", s("#34e3ff", 4))}${trace("M-52,-140L-64,6", s("#ff3f8e", 5))}`;
  return `<defs><filter id="h" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="34"/></filter><linearGradient id="so" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4508f"/><stop offset=".22" stop-color="#5a2280"/><stop offset=".7" stop-color="#2a1252"/><stop offset="1" stop-color="#160a30"/></linearGradient><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#150833"/><stop offset=".45" stop-color="#5b1f8a"/><stop offset=".62" stop-color="#ff5b93"/><stop offset=".7" stop-color="#ffb267"/></linearGradient>
  <mask id="cam"><rect width="1000" height="2026" fill="#fff"/><rect x="36" y="26" width="462" height="488" rx="140" fill="#000"/></mask></defs><g mask="url(#cam)">
  ${rect(0, 0, 1000, 2026, "fill=\"url(#c)\"")}${cercle(520, 860, 150, f("#ffe3a1"))}${murs}${sol}<g filter="url(#h)" opacity=".75">${halos}</g>${reflets}${trace("M0,300C300,420 700,330 1000,250M0,380C340,470 640,420 1000,330M0,1000Q500,1080 1000,960", s("#0c0420", 5))}${guirlandes}${ens}
  ${g("translate(520,1700) scale(1.06)", `<ellipse cx="0" cy="130" rx="120" ry="16" fill="#0c0420" opacity=".7"/>` + passant)}
  ${g("translate(520,1974) scale(1.06,-.6)", `<g opacity=".25">${passant}</g>`)}</g>`;
}

export function brooklyn() {
  const C = "#f3e8cf", R = "#ef6a3a", F = "#1f4a3d", a = alea(12);
  let ville = "", x = 40; while (x < 960) { const w = 34 + a() * 50, h = 90 + a() * 210 - Math.abs(x - 500) * 0.12, y = 830 - h; ville += rect(x, y, w, h, f(R)); if (a() > 0.55) ville += poly([[x + w * 0.2, y], [x + w * 0.5, y - 46], [x + w * 0.8, y]], f(R)) + rect(x + w / 2 - 2, y - 80, 4, 40, f(R)); for (let j = y + 14; j < 815; j += 20) for (let i = x + 8; i < x + w - 10; i += 14) if (a() > 0.4) ville += rect(i, j, 6, 9, f(F)); x += w + 3; }
  const arche = (ax) => trace(`M${ax - 42},830V500C${ax - 42},440 ${ax - 18},404 ${ax},380C${ax + 18},404 ${ax + 42},440 ${ax + 42},500V830Z`, f(F));
  let cables = ""; for (let i = 1; i <= 15; i++) { const X = 640 + i * 23, t = (X - 640) / 360; cables += `M${X},${n1(286 + 480 * Math.pow(t, 0.82))}V836`; cables += `M640,292L${660 + i * 21},836`; }
  const cote = trace("M632,270C720,460 840,690 1000,770L1000,784C830,706 712,480 632,300Z", f(C)) + trace(cables, s(C, 3.4));
  const briques = Array.from({ length: 26 }, (_, j) => `M364,${300 + j * 21}H636`).join("") ;
  return `<defs>${usure("us", 0.3, 0.05, 6)}<path id="arc" d="M60,290Q500,50 940,290"/><clipPath id="cp"><rect x="0" y="0" width="1000" height="980"/></clipPath></defs><g filter="url(#us)">
  <text font-family="Alfa Slab One" font-size="170" ${f(C)}><textPath href="#arc" startOffset="50%" text-anchor="middle" textLength="930" lengthAdjust="spacingAndGlyphs">BROOKLYN</textPath></text>
  <g clip-path="url(#cp)" transform="translate(0,60)">${ville}${miroir(cote, 500)}
  ${poly([[350, 850], [364, 290], [636, 290], [650, 850]], f(C))}${rect(344, 262, 312, 34, f(C))}${rect(356, 240, 288, 16, f(C))}${trace(briques, s(F, 2.6, `opacity=".55"`))}${rect(486, 300, 28, 550, f(C))}${arche(428)}${arche(572)}${trace("M428,380V830M572,380V830", s(R, 0))}
  ${rect(0, 830, 1000, 26, f(C))}${rect(0, 864, 1000, 8, f(R))}${Array.from({ length: 40 }, (_, i) => rect(6 + i * 25, 836, 14, 14, f(F))).join("")}
  ${[0, 1, 2].map((j) => trace(Array.from({ length: 9 }, (_, i) => `M${-40 + i * 125 + j * 40},${902 + j * 26}q31,-16 62,0t62,0`).join(""), s(j === 1 ? R : C, 7))).join("")}</g>
  ${boite("Lova", "Yellowtail", 90, 980, 640, 290, `${f(R)} stroke="${F}" stroke-width="12" paint-order="stroke"`, { a: "gm", etire: 1.25 })}${boite("98", "Alfa Slab One", 760, 1060, 200, 170, f(C), { etire: 1.4 })}
  ${rect(90, 1290, 870, 8, f(C))}${boite("NEW YORK CITY — EST. 1998", "Oswald", 90, 1312, 870, 50, f(C), { graisse: 600 })}</g>`;
}

export function lucha() {
  const N = "#17121c", P = "#fff6e0", R = "#e4202c", T = "#00a79a", J = "#ffd21f";
  const tr = `stroke="${N}" stroke-width="12" stroke-linejoin="round"`;
  const masque = miroir(`
    ${trace("M70,250L250,330C330,360 390,420 420,520H0V300Z", `${f("#a8623a")} ${tr}`)}${trace("M110,300C170,350 260,370 340,420", s("#7c4124", 9))}
    ${trace("M0,-300C130,-300 216,-210 220,-70C222,20 204,120 160,200C120,264 60,296 0,298Z", `${f(R)} ${tr}`)}
    ${trace("M0,-296C40,-296 78,-286 108,-270C80,-210 60,-170 56,-120C40,-96 20,-90 0,-96Z", f(J))}${trace("M0,-296L18,-296L14,-150L0,-120Z", f(R))}
    ${trace("M196,-190C214,-150 222,-110 220,-60C190,-80 150,-150 120,-250C152,-240 180,-216 196,-190Z", f(T))}
    ${trace("M22,-40C40,-120 150,-150 206,-112C214,-40 190,30 120,40C70,42 30,14 22,-40Z", `${f(P)} ${tr}`)}${trace("M48,-34C70,-84 130,-98 174,-74C170,-26 130,8 92,6C70,2 54,-12 48,-34Z", f(N))}
    ${trace("M66,-34C88,-64 128,-68 154,-54C144,-26 96,-12 66,-34Z", f(P))}${cercle(112, -42, 15, f(N))}${trace("M60,-52C90,-78 130,-82 160,-62", s(N, 12))}
    ${trace("M0,16L26,50C36,74 24,86 0,86Z", f(N))}
    ${trace("M0,112C50,100 110,112 130,150C118,196 60,220 0,220Z", `${f(P)} ${tr}`)}${trace("M0,140C40,132 80,138 100,154C84,184 40,196 0,196Z", f("#a8623a"))}${trace("M0,160C40,156 70,156 92,158", s(N, 9))}
    ${trace("M206,30C190,40 170,60 160,90C176,100 188,100 198,96ZM184,130C170,130 156,140 150,160L166,184Z", f(J))}`);
  return `<defs><linearGradient id="fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3f7f"/><stop offset=".45" stop-color="#ff8a2b"/><stop offset="1" stop-color="#ffdf3a"/></linearGradient>${usure("us", 0.3, 0.06, 4)}</defs>
  ${rect(0, 0, 1000, 1366, "fill=\"url(#fond)\"")}<g filter="url(#us)">
  ${rayons(500, 640, 1000, 40, `${f(P)} opacity=".35"`, 250, 0.5)}
  ${boite("¡LUCHA LIBRE!", "Bowlby One", 40, 40, 920, 150, f(N), { etire: 2 })}
  ${rect(40, 206, 920, 52, f(N))}${boite("MÁSCARA CONTRA MÁSCARA ★ SIN LÍMITE DE TIEMPO", "Oswald", 60, 218, 880, 28, f(J), { graisse: 700 })}
  <clipPath id="b"><rect x="0" y="258" width="1000" height="672"/></clipPath><g clip-path="url(#b)">${g("translate(500,590) scale(1.02)", masque)}</g>
  ${g("translate(120,410) rotate(-12)", rayons(0, 0, 96, 18, f(N), 0, 0.5) + cercle(0, 0, 78, f(N)) + boite("8", "Bowlby One", -40, -58, 80, 74, f(J)) + boite("DE LA NOCHE", "Oswald", -56, 26, 112, 22, f(P), { graisse: 700 }))}
  ${g("translate(884,410) rotate(12)", rayons(0, 0, 96, 18, f(N), 0, 0.5) + cercle(0, 0, 78, f(N)) + boite("3", "Bowlby One", -40, -58, 80, 74, f(J)) + boite("CAÍDAS", "Oswald", -52, 26, 104, 24, f(P), { graisse: 700 }))}
  ${rect(0, 916, 1000, 226, f(N))}${boite("EL HERY", "Bowlby One", 40, 940, 920, 178, f(P), { etire: 2 })}
  ${boite("contra", "Yellowtail", 60, 1156, 210, 60, f(N), { a: "gm" })}${boite("LA MONTAÑA ROJA", "Bowlby One", 300, 1156, 660, 66, f(R), { etire: 1.7, a: "dm" })}
  ${rect(40, 1238, 920, 6, f(N))}${boite("ARENA CENTRAL — CIUDAD DE MÉXICO — DOMINGO", "Oswald", 40, 1262, 920, 44, f(N), { graisse: 700 })}</g>`;
}

export function rio() {
  const N = "#1c1a22", P = "#fffaf0", J = "#ffc91f", R = "#ff4f7b", V = "#0b8f6a", V2 = "#0a6a55", B = "#19b3d6";
  // Promenade : larges bandes ondulées, pleines et creuses de même épaisseur.
  let vagues = ""; for (let j = 0; j < 6; j++) { const y = 1740 + j * 176, o = (dx) => Array.from({ length: 5 }, () => `c${dx * 62},${dx * -150} ${dx * 188},${dx * 150} ${dx * 250},0`).join(""); vagues += trace(`M-125,${y}${o(1)}v88${o(-1)}Z`, f(N)); }
  return `${rect(0, 0, 1000, 2600, f(R))}${[0, 1, 2, 3].map((i) => cercle(500, 900, 640 - i * 90, f(["#ff6d72", "#ff8a63", "#ffa94f", J][i]))).join("")}
  ${trace("M-20,1330C60,1250 120,1230 190,1240C230,960 330,820 420,820C520,820 560,1010 600,1220C660,1170 760,1110 850,1130C920,1140 980,1190 1020,1230V1500H-20Z", f(V2))}
  ${trace("M420,820C520,820 560,1010 600,1220L560,1500H470C500,1200 480,960 420,820Z", f(V))}${trace("M850,1130C920,1140 980,1190 1020,1230V1500H900C920,1340 900,1200 850,1130Z", f(V))}
  ${trace("M420,822L1010,1010", s(N, 6))}${g("translate(700,914) rotate(17)", rect(-46, 10, 92, 52, `${f(P)} rx="16"`) + rect(-34, 20, 68, 20, f(N)) + trace("M0,10V-4", s(N, 6)))}
  ${[[170, 520], [290, 600], [740, 560], [850, 640]].map(([x, y]) => trace(`M${x - 60},${y}Q${x - 30},${y - 40} ${x},${y}Q${x + 30},${y - 40} ${x + 60},${y}Q${x + 28},${y - 18} ${x},${y + 14}Q${x - 28},${y - 18} ${x - 60},${y}Z`, f(N))).join("")}
  ${rect(0, 1400, 1000, 260, f(B))}${[1430, 1476, 1524, 1580].map((y, i) => trace(Array.from({ length: 7 }, (_, k) => `M${k * 160 - 60 + i * 50},${y}h${70 + i * 10}`).join(""), s(P, 9))).join("")}
  ${rect(0, 1630, 1000, 980, f(P))}${vagues}
  ${boite("RIO", "Bowlby One", 250, 110, 500, 220, f(P), { etire: 1.7 })}${boite("ANDO", "Bowlby One", 110, 1900, 780, 380, `${f(P)} stroke="${P}" stroke-width="54" stroke-linejoin="round"`, { etire: 1.6 })}${boite("ANDO", "Bowlby One", 110, 1900, 780, 380, `${f(J)} stroke="${N}" stroke-width="26" paint-order="stroke" stroke-linejoin="round"`, { etire: 1.6 })}`;
}
