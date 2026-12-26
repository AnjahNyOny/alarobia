import { alea, poly, trace, f, s, cercle, rect, g, miroir, lisse, trame, etoile, eclat, boite, txt, usure, rayons, n1 } from "./outils.js";

export function reveil() {
  const V = "#9be04a", V2 = "#5fa42a", O = "#ff7a1c", P = "#fbeecb", N = "#1d1d1f", R = "#f0322b";
  const tr = `stroke="${N}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
  const arbre = (x, h, sens, gr) => { const b = alea(gr); let o = ""; const pousse = (px, py, an, l, w) => { const qx = px + l * Math.cos(an), qy = py + l * Math.sin(an); o += `<path d="M${n1(px)},${n1(py)}Q${n1((px + qx) / 2 + (b() - 0.5) * l * 0.3)},${n1((py + qy) / 2)} ${n1(qx)},${n1(qy)}" ${s(N, n1(w))}/>`; if (w > 4) for (const d of [-0.5 - b() * 0.3, 0.35 + b() * 0.35]) pousse(qx, qy, an + d, l * (0.66 + b() * 0.14), w * 0.62); }; pousse(x, 860, -Math.PI / 2 + sens * 0.12, h, 34); return o; };
  const doigt = (y, l) => `${trace(`M${150},${y - 27}H${150 - l + 24}C${150 - l - 8},${y - 27} ${150 - l - 8},${y + 27} ${150 - l + 24},${y + 27}H150C166,${y + 22} 166,${y - 22} 150,${y - 27}`, `${f(V)} ${tr}`)}${trace(`M${150 - l + 2},${y - 15}C${150 - l - 44},${y - 14} ${150 - l - 44},${y + 12} ${150 - l + 4},${y + 14}C${150 - l + 26},${y + 10} ${150 - l + 26},${y - 12} ${150 - l + 2},${y - 15}Z`, `${f(P)} ${tr}`)}${trace(`M${150 - l * 0.45},${y - 16}q-9,16 0,32M${150 - l * 0.45 + 15},${y - 16}q-9,16 0,32`, s(V2, 5))}`;
  const main = `${trace("M84,120C84,200 60,270 52,350H226C214,280 236,190 226,100C222,0 204,-96 150,-116C128,-60 128,60 130,140Z", `${f(V)} ${tr}`)}${trace("M190,120C200,190 184,280 194,350H222C212,280 232,190 222,100C218,10 204,-80 160,-108C190,-40 184,50 190,120Z", f(V2))}${trace("M82,250l46,10M78,288l36,8", s(V2, 7))}
    ${trace("M-130,-150H116L100,130C98,150 84,160 66,160H-80C-98,160 -112,150 -114,130Z", `${f(P)} ${tr}`)}${trace("M-126,-110C-190,-120 -206,-20 -160,30C-146,46 -130,52 -114,50", s(N, 40))}${trace("M-126,-110C-190,-120 -206,-20 -160,30C-146,46 -130,52 -114,50", s(P, 22))}
    <ellipse cx="-7" cy="-150" rx="123" ry="26" ${f(O)} ${tr}/><ellipse cx="-7" cy="-146" rx="98" ry="15" ${f("#4a2412")}/>
    ${trace("M-90,-30C-60,-60 -40,-20 -10,-44", s("none", 0))}
    ${trace("M100,40H160V170H112Z", f(V2))}${trace("M196,-70C190,-130 150,-176 96,-186C66,-190 58,-160 84,-148C120,-134 134,-110 140,-70Z", `${f(V)} ${tr}`)}${trace("M92,-184C62,-190 48,-164 74,-150C92,-150 100,-168 92,-184Z", `${f(P)} ${tr}`)}${trace("M142,-140q-12,8 -14,20", s(V2, 5))}${doigt(-80, 158)}${doigt(-24, 192)}${doigt(34, 184)}${doigt(90, 146)}`;
  const vapeur = [-60, 0, 58].map((x, i) => trace(`M${x},-190c-34,-40 30,-66 0,-${108 + i * 12}`, s(P, 13))).join("");
  return `<defs>${usure("us", 0.25, 0.05, 11)}</defs><g filter="url(#us)">
  ${cercle(500, 560, 330, f(O))}${cercle(500, 560, 330, s("#ffb24a", 0))}${trame(170, 230, 660, 660, 13, (x, y) => (Math.hypot(x - 500, y - 560) < 326 ? (y - 460) / 520 : 0), f(R))}${cercle(420, 440, 44, f("#ff9a3f"))}${cercle(620, 700, 60, f("#e8600f"))}
  ${arbre(286, 128, 0.4, 4)}${arbre(748, 132, -0.6, 21)}
  ${[[370, 330, 0.9], [690, 372, 0.6], [560, 288, 0.5]].map(([x, y, k]) => g(`translate(${x},${y}) scale(${k})`, trace("M0,0C-10,-20 -24,-22 -30,-6C-54,-30 -84,-26 -104,6C-84,-4 -70,0 -62,14C-46,4 -34,8 -28,26C-18,16 -8,14 0,26C8,14 18,16 28,26C34,8 46,4 62,14C70,0 84,-4 104,6C84,-26 54,-30 30,-6C24,-22 10,-20 0,0Z", f(N)))).join("")}
  ${g("translate(500,560) scale(.98)", main + vapeur)}
  ${trace("M60,900C200,810 330,850 400,830C420,800 440,836 470,816C500,790 540,834 570,812C600,800 620,836 660,832C760,836 860,850 940,900Z", `${f(N)}`)}${trace("M60,900C200,810 330,850 400,830C420,800 440,836 470,816C500,790 540,834 570,812C600,800 620,836 660,832C760,836 860,850 940,900", s(V, 7))}
  ${boite("LE RÉVEIL DE", "Creepster", 150, 70, 700, 130, f(P), { etire: 1.5 })}</g>
  <g filter="url(#us)">${boite("HERY", "Creepster", 150, 838, 700, 150, `${f(R)} stroke="${N}" stroke-width="12" paint-order="stroke"`, { etire: 2.2 })}</g>`;
}

export function saison() {
  const T = "#0e7c7b", T2 = "#17a398", O = "#ff7b2e", J = "#ffc83d", C = "#fff3d9", N = "#25160f", B = "#9c4a1f", R = "#e63946";
  const tr = `stroke="${N}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"`;
  const barres = ["#f4f1e8", "#ffd23f", "#35c8d6", "#43b649", "#e0489b", "#e63946", "#2f55c8"];
  return `<defs><clipPath id="ec"><path d="M190,330C300,312 500,312 600,330C616,440 616,560 600,680C500,698 300,698 190,680C174,560 174,440 190,330Z"/></clipPath></defs>
  ${rect(0, 0, 1000, 959, f(O))}${rayons(470, 500, 900, 24, f(J), 0, 0.5)}${cercle(470, 500, 420, f(T))}${cercle(470, 500, 386, s(T2, 10))}
  ${trace("M400,262L250,96M470,262L640,80", s(N, 13))}${cercle(250, 96, 17, `${f(R)} ${tr}`)}${cercle(640, 80, 17, `${f(R)} ${tr}`)}${trace("M360,264C370,216 510,216 520,264Z", `${f(N)}`)}
  ${trace("M240,760L200,858M730,760L770,858", s(N, 26))}${trace("M240,760L200,858M730,760L770,858", s(B, 10))}
  <rect x="120" y="258" width="720" height="506" rx="54" ${f(B)} ${tr}/>${[300, 340, 380, 420, 470, 520, 570, 620, 670, 716].map((y, i) => trace(`M140,${y}q180,${i % 2 ? 12 : -10} 340,0t340,${i % 3 ? 6 : -6}`, s("#7f3813", 5))).join("")}
  <rect x="154" y="292" width="482" height="438" rx="50" ${f(C)} ${tr}/>
  <g clip-path="url(#ec)">${barres.map((c, i) => rect(174 + i * 63.5, 310, 65, 390, f(c))).join("")}${rect(170, 408, 450, 196, f(N))}${rect(170, 604, 450, 26, f(C))}${barres.map((c, i) => rect(174 + i * 63.5, 630, 65, 70, f(i % 2 ? N : barres[6 - i]))).join("")}
  ${boite("MIORA", "Bowlby One", 204, 430, 382, 98, f(C), { etire: 1.6 })}${boite("SAISON 30, ÉPISODE 1", "Bungee", 204, 550, 382, 34, f(J), { etire: 1.3 })}${Array.from({ length: 50 }, (_, i) => rect(170, 312 + i * 8, 450, 2, `fill="#000" opacity=".12"`)).join("")}${trace("M200,350C300,330 380,328 470,332C380,350 280,380 204,440Z", `fill="#fff" opacity=".28"`)}</g>
  ${trace("M190,330C300,312 500,312 600,330C616,440 616,560 600,680C500,698 300,698 190,680C174,560 174,440 190,330Z", s(N, 10))}
  <rect x="664" y="300" width="146" height="422" rx="26" ${f(C)} ${tr}/>${cercle(737, 372, 44, `${f(J)} ${tr}`)}${trace("M737,372L762,344", s(N, 10))}${cercle(737, 486, 44, `${f(R)} ${tr}`)}${trace("M737,486L712,460", s(N, 10))}${[560, 584, 608, 632, 656, 680].map((y) => trace(`M694,${y}H780`, s(N, 9))).join("")}
  ${g("translate(800,214) rotate(10) scale(.92)", etoile(0, 0, 134, 108, 16, `${f(R)} ${tr}`) + boite("NOUVEL", "Bungee", -78, -46, 156, 34, f(C)) + boite("ÉPISODE", "Bungee", -84, 0, 168, 36, f(J)))}`;
}

export function lunes() {
  const N = "#1d2450", C = "#fbeed2", O = "#ff7a3d", R = "#e8385f", J = "#ffc145", T = "#2fb6b0", a = alea(9);
  const bandes = [R, O, J, T];
  return `<defs>${usure("us", 0.26, 0.05, 14)}<clipPath id="c"><rect x="0" y="230" width="1000" height="870" rx="20"/></clipPath><clipPath id="pl"><circle cx="560" cy="650" r="270"/></clipPath></defs><g filter="url(#us)">
  <g clip-path="url(#c)">${rect(0, 230, 1000, 870, f("#141a40"))}${Array.from({ length: 170 }, () => cercle(a() * 1000, 230 + a() * 700, 1 + a() * 2.6, f(a() > 0.8 ? J : C))).join("")}${[[90, 760, 26], [930, 620, 22], [300, 300, 20]].map(([x, y, r]) => eclat(x, y, r, f(C))).join("")}
  ${bandes.map((c, i) => trace(`M-40,${1010 - i * 34}C220,${1000 - i * 34} 280,${600 - i * 30} 440,${520 - i * 32}S720,${420 - i * 26} 800,${412 - i * 22}`, s(c, 35))).join("")}
  ${g("translate(846,362) rotate(72) scale(.92)", trace("M0,-120C44,-76 52,-10 40,60H-40C-52,-10 -44,-76 0,-120Z", f(C)) + trace("M0,-120C44,-76 52,-10 40,60H8C22,-10 18,-70 0,-120Z", f("#d9c7a0")) + trace("M-40,10L-82,74L-38,60ZM40,10L82,74L38,60Z", f(R)) + trace("M0,-120C16,-104 28,-86 35,-66H-35C-28,-86 -16,-104 0,-120Z", f(R)) + cercle(0, -30, 18, `${f(T)} stroke="${N}" stroke-width="7"`) + trace("M-24,62H24L0,150Z", f(J)) + trace("M-12,62H12L0,110Z", f(C)))}
  ${trace("M176,700C250,560 840,470 950,560C930,520 800,500 560,560C330,620 180,700 176,740Z", f("none"))}
  <g transform="rotate(-18 560 650)"><path d="M120,650A440,104 0 0,1 1000,650" ${s(C, 26)}/><path d="M168,650A392,82 0 0,1 952,650" ${s(R, 12)}/></g>
  ${cercle(560, 650, 270, f(O))}<g clip-path="url(#pl)"><g transform="rotate(-18 560 650)">${rect(200, 380, 800, 74, f(J))}${rect(200, 486, 800, 30, f(R))}${rect(200, 560, 800, 60, f("#ff9b52"))}${rect(200, 660, 800, 44, f(R))}${rect(200, 744, 800, 26, f(J))}${rect(200, 800, 800, 130, f("#c92a55"))}</g>${trame(270, 370, 600, 580, 13, (x, y) => (Math.hypot(x - 470, y - 540) - 190) / 260, f("#141a40"))}</g>
  <g transform="rotate(-18 560 650)"><path d="M120,650A440,104 0 0,0 1000,650" ${s(C, 26)}/><path d="M168,650A392,82 0 0,0 952,650" ${s(R, 12)}/></g>
  ${trace("M-20,1010C140,940 280,980 420,960C600,930 760,1000 1020,930V1110H-20Z", f("#7a2350"))}${trace("M-20,1060C160,1000 330,1050 500,1010C700,970 860,1050 1020,1000V1110H-20Z", f("#3c1a4e"))}${trace("M500,1010C560,1000 610,998 660,1002C600,1040 560,1080 550,1110H420C430,1070 460,1034 500,1010Z", f("#7a2350"))}
  ${g("translate(250,1006) scale(.92)", trace("M-24,-172C-24,-206 24,-206 24,-172V-150H-24Z", f(C)) + cercle(4, -174, 15, f(T)) + trace("M-36,-146C-20,-156 20,-156 34,-146L40,-60H-40Z", f(C)) + rect(-54, -140, 22, 66, `${f(R)} rx="8"`) + trace("M-32,-60L-40,30H-12L0,-40L12,30H40L30,-60Z", f(C)) + trace("M34,-140L74,-90L64,-78L30,-104Z", f(C)) + trace("M70,-160V34", s(J, 7)) + trace("M70,-160q38,4 60,-6v44q-26,10 -60,4Z", f(R)))}</g>
  ${boite("KOLOINA", "Righteous", 0, 0, 1000, 200, f(C), { etire: 2 })}
  ${boite("ET LES NEUF LUNES", "Righteous", 0, 1130, 1000, 96, f(J), { etire: 1.6 })}
  ${Array.from({ length: 9 }, (_, i) => { const x = 60 + i * 110; return `<clipPath id="ph${i}"><circle cx="${x}" cy="1292" r="34.5"/></clipPath>` + cercle(x, 1292, 34, f(C)) + (i === 4 ? "" : `<ellipse clip-path="url(#ph${i})" cx="${x + Math.sign(4 - i) * (66 - Math.abs(4 - i) * 13)}" cy="1292" rx="${34}" ry="34" ${f(N)}/>`); }).join("")}</g>`;
}

export function dracula() {
  const O = "#e9c987", R = "#6d1022";
  const chauve = "M0,0C-10,-20 -24,-22 -30,-6C-54,-30 -84,-26 -104,6C-84,-4 -70,0 -62,14C-46,4 -34,8 -28,26C-18,16 -8,14 0,26C8,14 18,16 28,26C34,8 46,4 62,14C70,0 84,-4 104,6C84,-26 54,-30 30,-6C24,-22 10,-20 0,0Z";
  // Ronce d'un côté du cadre, avec ses roses.
  const rose = (x, y, r) => cercle(x, y, r, f(O)) + trace(`M${x - r * 0.5},${y - r * 0.1}a${r * 0.5},${r * 0.45} 0 1,1 ${r * 0.9},${r * 0.24}M${x - r * 0.76},${y + r * 0.1}a${r * 0.76},${r * 0.7} 0 0,0 ${r * 1.5},${r * 0.05}M${x - r * 0.16},${y}a${r * 0.2},${r * 0.2} 0 1,1 ${r * 0.34},${r * 0.1}`, s(R, r * 0.12));
  const pts = Array.from({ length: 19 }, (_, i) => [74 + (i % 2 ? 26 : -26), 1700 - i * 88]);
  const ronce = trace(lisse(pts), s(O, 11)) + pts.map(([x, y], i) => { const c = i % 2 ? 1 : -1; return trace(`M${x},${y}l${c * 30},-14l${-c * 20},22Z`, f(O)) + trace(`M${74},${y - 44}q${-c * 60},-10 ${-c * 74},-62q${c * 62},8 ${c * 74},62Z`, f(O)); }).join("") + rose(100, 1310, 46) + rose(46, 880, 40) + rose(48, 1690, 40) + rose(100, 430, 46);
  const tour = (x, w, y, h, c = 0.9) => rect(x, y, w, h, f(R)) + poly([[x - 9, y], [x + w / 2, y - w * 2.1 * c], [x + w + 9, y]], f(R)) + trace(`M${x + w / 2 - 6},${y + 58}v-22q6,-14 12,0v22Z`, f(O));
  return `<defs>${usure("us", 0.16, 0.05, 8)}<clipPath id="a"><path d="M190,1190V560A310,310 0 0,1 810,560V1190Z"/></clipPath></defs><g filter="url(#us)">
  ${rect(6, 6, 988, 1788, s(O, 10))}${rect(150, 60, 700, 1680, s(O, 5))}${miroir(ronce, 500)}
  ${boite("BRAM STOKER", "Cinzel Decorative", 260, 104, 480, 48, f(O), { graisse: 700 })}
  <g clip-path="url(#a)">${rect(190, 250, 620, 940, f(O))}${cercle(500, 560, 208, f(R))}${cercle(500, 560, 190, f(O))}${rayons(500, 560, 900, 60, f(R), 214, 0.28)}
  ${trace("M190,1190V1060L280,1010L330,930L392,900L420,850H600L640,910L690,940L730,1030L810,1090V1190Z", f(R))}
  ${tour(432, 40, 690, 200)}${tour(478, 58, 590, 300)}${tour(548, 38, 720, 200)}${tour(590, 30, 790, 140)}${tour(394, 30, 780, 150)}${rect(424, 780, 176, 110, f(R))}${[440, 470, 500, 530, 560].map((x) => trace(`M${x},850v-26q6,-12 12,0v26Z`, f(O))).join("")}
  ${trace("M500,890C540,950 440,980 480,1040C520,1090 430,1120 440,1190H520C520,1130 580,1090 530,1040C500,990 580,960 530,890Z", f(O))}
  ${[[330, 460, 0.85, -8], [690, 420, 0.7, 10], [610, 520, 0.5, -6], [310, 660, 0.45, 8]].map(([x, y, k, r]) => g(`translate(${x},${y}) rotate(${r}) scale(${k})`, trace(chauve, `${f(R)}`))).join("")}</g>
  ${trace("M190,1190V560A310,310 0 0,1 810,560V1190Z", s(O, 12))}
  ${boite("Dracula", "UnifrakturCook", 200, 1236, 600, 220, f(O), { graisse: 700, etire: 1.3 })}
  ${trace("M240,1500H440M560,1500H760", s(O, 5))}${eclat(500, 1500, 26, f(O))}${boite("Exemplaire de", "Cinzel Decorative", 330, 1536, 340, 34, f(O), { graisse: 700 })}${boite("FITIA", "Cinzel Decorative", 230, 1590, 540, 104, f(O), { graisse: 700, etire: 1.4 })}</g>`;
}

export function tournee() {
  const C = "#f1e9d8", R = "#e02a22", O = "#ff8a1e", J = "#ffd047", N = "#212023";
  const flamme = (k, c, dy) => g(`translate(500,${640 + dy}) scale(${k})`, trace("M0,300C-200,300 -330,210 -350,60C-364,-40 -330,-90 -390,-170C-320,-160 -280,-120 -262,-70C-262,-150 -300,-210 -270,-300C-230,-250 -190,-230 -170,-170C-160,-240 -190,-290 -130,-370C-110,-310 -60,-290 -46,-230C-40,-290 -30,-330 14,-390C30,-320 80,-300 84,-236C110,-290 110,-320 150,-360C170,-290 210,-250 200,-170C230,-200 250,-230 290,-270C290,-200 300,-140 276,-80C310,-110 340,-130 390,-150C350,-90 366,-30 350,60C330,210 200,300 0,300Z", f(c)));
  const crane = miroir(`
    ${trace("M0,-240C96,-244 184,-200 208,-110C224,-50 214,-6 196,36L212,74C204,104 178,116 156,122L140,166L128,252C90,284 40,290 0,290Z", `${f(C)} stroke="${N}" stroke-width="12" stroke-linejoin="round"`)}
    ${trace("M206,-100C190,-60 192,-20 176,30L196,72C190,92 172,102 150,108L134,152C150,120 140,90 160,60C140,20 180,-40 206,-100Z", f("#b9ab90"))}
    ${trace("M24,34C22,-10 40,-36 74,-50C112,-66 158,-66 178,-50C182,0 168,46 128,62C82,74 40,70 24,34Z", f(N))}${trace("M14,-26C50,-60 110,-96 190,-92C176,-72 172,-62 176,-46C120,-62 64,-44 30,-6Z", f(N))}${cercle(104, 10, 20, f(R))}${cercle(104, 10, 9, f(J))}
    ${trace("M0,52C14,66 34,98 32,122C22,134 10,126 0,114Z", f(N))}
    ${trace("M0,158C50,160 90,150 128,140L116,214C84,240 40,246 0,246Z", f(N))}${[2, 27, 51, 74, 95].map((x, i) => poly([[x, 150 - i * 2], [x + 22 - i, 150 - i * 3], [x + 20 - i, 192 - i * 4], [x + 2, 194 - i * 4]], f(C)) + poly([[x + 1, 200 - i * 4], [x + 21 - i, 198 - i * 4], [x + 19 - i, 240 - i * 7], [x + 3, 242 - i * 6]], f(C))).join("")}
    ${trace("M60,-200L88,-150L70,-124L104,-92M88,-150L120,-140M150,-170C176,-140 190,-110 190,-80M150,122L126,100M168,112L150,88M20,-200C30,-170 26,-150 14,-130", s(N, 6))}`);
  const dates = [["12.01", "TOKYO"], ["19.01", "SÉOUL"], ["02.02", "PARIS"], ["09.02", "LONDRES"], ["23.02", "NEW YORK"], ["01.03", "MEXICO"], ["08.03", "RIO"], ["26.06", "ANTANANARIVO"]];
  return `<defs>${usure("us", 0.5, 0.06, 10)}</defs><g filter="url(#us)">
  ${flamme(0.98, R, 0)}${flamme(0.84, O, 30)}${flamme(0.66, J, 60)}
  ${g("translate(500,618) scale(.98)", crane)}
  ${boite("MIORA", "Metal Mania", 0, 14, 1000, 262, f(C), { etire: 1.7 })}
  ${rect(0, 906, 1000, 92, f(R))}${boite("WORLD TOUR 2027", "Anton", 40, 922, 920, 60, f(C), { etire: 1.8 })}
  ${dates.map(([d, v], i) => { const x = i % 2 ? 520 : 0, y = 1026 + Math.floor(i / 2) * 62; return txt(d, x, y + 40, 46, "Oswald", `${f(O)} font-weight="600"`, "start") + txt(v, x + 132, y + 40, 46, "Oswald", `${f(C)} font-weight="600"`, "start"); }).join("")}</g>`;
}

export function ramen() {
  const C = "#f7ead0", R = "#e63b2e", N = "#1e2a46", J = "#f7b733";
  const vague = Array.from({ length: 7 }, (_, i) => g(`translate(${212 + i * 96},640)`, [44, 30, 16].map((r) => trace(`M${-r},0A${r},${r} 0 0,1 ${r},0`, s(C, 7))).join(""))).join("");
  return `<g>${cercle(500, 420, 392, f(R))}${cercle(500, 420, 362, s(C, 7))}
  ${[[-1, 0], [0, 1], [1, 0]].map(([x], i) => trace(`M${500 + x * 110},300c-60,-58 54,-92 0,-${160 + (i === 1 ? 26 : 0)}c44,34 44,64 22,92c-24,32 10,44 -22,${68 + (i === 1 ? 26 : 0)}Z`, f(C))).join("")}
  ${trace("M640,470L880,120L906,138L690,470ZM710,470L950,190L974,212L760,470Z", `${f(J)} stroke="${N}" stroke-width="9" stroke-linejoin="round"`)}
  <ellipse cx="500" cy="462" rx="350" ry="86" ${f(C)} stroke="${N}" stroke-width="12"/><ellipse cx="500" cy="462" rx="312" ry="64" ${f(J)}/>
  ${[0, 1, 2, 3, 4].map((i) => trace(`M${250 + i * 26},470c60,-50 120,40 190,-6s130,-30 ${150 - i * 10},10`, s("#c9861a", 15)) + trace(`M${250 + i * 26},470c60,-50 120,40 190,-6s130,-30 ${150 - i * 10},10`, s("#fff3cf", 8))).join("")}
  <ellipse cx="360" cy="446" rx="62" ry="30" ${f("#fff")} stroke="${N}" stroke-width="7"/><ellipse cx="360" cy="446" rx="28" ry="14" ${f("#ff9d1c")}/>
  ${g("translate(640,450) scale(1,.55)", etoile(0, 0, 60, 48, 9, `${f("#fff")} stroke="${N}" stroke-width="8"`) + trace("M-22,0a22,22 0 1,1 22,22a14,14 0 1,1 -10,-22", s("#ff5f8f", 10)))}${trace("M452,420l80,-60l44,20l-60,70Z", `${f("#1f5b3c")} stroke="${N}" stroke-width="7" stroke-linejoin="round"`)}
  ${trace("M150,470C160,640 280,770 400,790H600C720,770 840,640 850,470C780,570 220,570 150,470Z", `${f(N)} stroke="${C}" stroke-width="12" stroke-linejoin="round"`)}<clipPath id="bol"><path d="M150,500C170,650 280,770 400,784H600C720,770 830,650 850,500C780,580 220,580 150,500Z"/></clipPath><g clip-path="url(#bol)">${g("translate(0,52)", vague)}</g>
  ${boite("CHEZ NARY", "Bowlby One", 40, 850, 920, 170, `${f(C)}`, { etire: 1.7 })}
  ${boite("ラーメン", "Dela Gothic One", 40, 1048, 400, 76, f(R), { a: "gm", etire: 1.4 })}${boite("BOUILLON MAISON", "Oswald", 480, 1050, 480, 34, f(C), { a: "dm", graisse: 700 })}${boite("NOUILLES FRAÎCHES", "Oswald", 480, 1092, 480, 32, f(C), { a: "dm", graisse: 700 })}</g>`;
}

export function garage() {
  const C = "#f6ead2", R = "#d8352a", N = "#1b2b44", J = "#f3b230";
  return `<defs><path id="h1" d="M140,410A360,360 0 0,1 860,410"/><path id="b1" d="M88,430A412,412 0 0,0 912,430"/></defs>
  ${cercle(500, 430, 424, f(C))}${cercle(500, 430, 396, f(N))}${cercle(500, 430, 268, f(C))}${cercle(500, 430, 248, f(R))}
  <text font-family="Alfa Slab One" font-size="118" ${f(C)}><textPath href="#ah" startOffset="50%" text-anchor="middle" textLength="700" lengthAdjust="spacingAndGlyphs">GARAGE</textPath></text>
  <path id="ah" d="M208,430A292,292 0 0,1 792,430" fill="none"/><path id="ab" d="M132,430A368,368 0 0,0 868,430" fill="none"/>
  <text font-family="Alfa Slab One" font-size="86" ${f(J)}><textPath href="#ab" startOffset="50%" text-anchor="middle" textLength="560" lengthAdjust="spacingAndGlyphs">DEPUIS 1994</textPath></text>
  ${g("translate(500,430)", [45, -45].map((r) => g(`rotate(${r}) scale(1.02,1.0)`, trace("M-26,-120V150C-26,190 26,190 26,150V-120C70,-140 82,-200 50,-236V-176L0,-156L-50,-176V-236C-82,-200 -70,-140 -26,-120Z", `${f(C)} stroke="${N}" stroke-width="14" stroke-linejoin="round"`))).join(""))}
  ${poly([[10, 362], [990, 362], [944, 434], [990, 506], [10, 506], [56, 434]], `${f(J)} stroke="${N}" stroke-width="18" stroke-linejoin="round"`)}${boite("RIVO", "Alfa Slab One", 150, 386, 700, 96, f(N), { etire: 2.2 })}`;
}

export function societe() {
  const C = "#f4efe4", O = "#ff7a3d";
  return `${trace("M0,300V120L150,0V300Z", f(C))}${trace("M170,300V0L320,120V300H262V210A46,46 0 0,0 170,210Z", f(O))}
  ${boite("LOVA", "Archivo Black", 370, 34, 620, 156, f(C), { a: "gm", etire: 1.2 })}${boite("ARCHITECTES", "Archivo Black", 374, 226, 616, 66, f(O), { a: "gm", etire: 1.2 })}`;
}

export function chrome() {
  const N = "#2a1140";
  const orn = `${g("rotate(45)", eclat(0, 0, 270, "", 0.12))}${eclat(0, 0, 425, "", 0.16)}`;
  const anneau = (d) => `<path d="${d}" fill="none" stroke="${N}" stroke-width="42" stroke-linecap="butt"/><path d="${d}" fill="none" stroke="url(#an)" stroke-width="28"/><path d="${d}" fill="none" stroke="#fff" stroke-width="4" transform="translate(0,-7)"/>`;
  const boule = (x, y, r) => cercle(x, y, r, `fill="url(#bo)" stroke="${N}" stroke-width="6"`) + `<ellipse cx="${x - r * 0.3}" cy="${y - r * 0.42}" rx="${r * 0.34}" ry="${r * 0.2}" fill="#fff" transform="rotate(-28 ${x - r * 0.3} ${y - r * 0.42})"/>`;
  return `<defs><linearGradient id="ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".16" stop-color="#dfe8f4"/><stop offset=".34" stop-color="#8497b4"/><stop offset=".47" stop-color="#1c2438"/><stop offset=".5" stop-color="#0b0f1c"/><stop offset=".515" stop-color="#fff"/><stop offset=".66" stop-color="#eef4fb"/><stop offset=".84" stop-color="#93a6c4"/><stop offset="1" stop-color="#f4f8ff"/></linearGradient>
  <linearGradient id="ch2" gradientUnits="userSpaceOnUse" x1="-260" y1="-300" x2="260" y2="300"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#a9b9d2"/><stop offset=".47" stop-color="#1c2438"/><stop offset=".5" stop-color="#fff"/><stop offset=".72" stop-color="#cfdcec"/><stop offset="1" stop-color="#5e7090"/></linearGradient>
  <linearGradient id="an" gradientUnits="userSpaceOnUse" x1="-460" y1="0" x2="460" y2="0"><stop offset="0" stop-color="#26304a"/><stop offset=".12" stop-color="#fff"/><stop offset=".3" stop-color="#7f92b2"/><stop offset=".5" stop-color="#f2f6fc"/><stop offset=".68" stop-color="#26304a"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#5e7090"/></linearGradient>
  <radialGradient id="bo" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d4dfee"/><stop offset=".6" stop-color="#26304a"/><stop offset=".74" stop-color="#fff"/><stop offset="1" stop-color="#5e7090"/></radialGradient></defs>
  ${g("translate(500,450) rotate(-14)", anneau("M-440,0A440,150 0 0,1 440,0"))}
  ${g("translate(500,450)", `<g stroke="${N}" stroke-width="18" stroke-linejoin="round" fill="${N}">${orn}</g><g fill="url(#ch2)">${orn}</g>`)}
  ${g("translate(500,450) rotate(-14)", anneau("M-440,0A440,190 0 0,0 440,0"))}
  ${boite("ANDO", "Climate Crisis", 60, 330, 880, 236, `fill="${N}" stroke="${N}" stroke-width="22" stroke-linejoin="round"`, { etire: 1.6, plus: "letter-spacing:8px" })}${boite("ANDO", "Climate Crisis", 60, 330, 880, 236, `fill="url(#ch)"`, { etire: 1.6, plus: "letter-spacing:8px" })}
  ${boule(150, 200, 44)}${boule(850, 716, 52)}${boule(790, 150, 26)}${boule(216, 740, 30)}
  ${[[330, 170, 58], [690, 780, 64], [900, 330, 40], [110, 580, 38]].map(([x, y, r]) => eclat(x, y, r, `${f("#fff")} stroke="${N}" stroke-width="6" stroke-linejoin="round"`)).join("")}
  ${boite("SUPERSTAR INTERGALACTIQUE", "Unbounded", 190, 924, 620, 34, f(N), { graisse: 800 })}`;
}
