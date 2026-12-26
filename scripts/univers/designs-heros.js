import { alea, poly, trace, f, s, cercle, rect, g, miroir, trame, vitesse, boite, vertical, codeBarres, usure, n1 } from "./outils.js";

/** Héroïne d'anime originale : buste de face, cheveux au vent, sabre dans le dos. */
export function heroine() {
  const N = "#1a181c", P = "#fbf4e4", R = "#e2322d", G = "#d9b48f", H = "#fffdf6", H2 = "#b9c3cf", T = "#0f9a97", J = "#ffc23a", a = alea(31);
  const t = `stroke="${N}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const oeil = (id) => `<clipPath id="${id}"><path d="M-50,8C-38,-16 -14,-27 12,-25C34,-22 47,-8 51,10C40,30 20,37 -2,36C-24,34 -42,24 -50,8Z"/></clipPath>
    <g clip-path="url(#${id})">${rect(-60, -40, 120, 90, f("#fff"))}<ellipse cx="3" cy="6" rx="25" ry="32" ${f(N)}/><ellipse cx="3" cy="8" rx="20" ry="27" ${f(T)}/><ellipse cx="3" cy="20" rx="14" ry="13" ${f("#7fe6d8")}/><ellipse cx="3" cy="4" rx="9" ry="14" ${f(N)}/>${rect(-60, -40, 120, 26, f(N))}<ellipse cx="-7" cy="-5" rx="7" ry="9" ${f("#fff")}/><ellipse cx="12" cy="20" rx="4" ry="5" ${f("#fff")}/></g>
    ${trace("M-60,14C-46,-20 -16,-38 16,-35C42,-32 56,-16 72,-20C64,-10 58,0 52,14C44,-8 30,-20 10,-22C-18,-24 -42,-10 -60,14Z", f(N))}${trace("M-30,36C-12,44 18,45 38,32", s(N, 4))}`;
  const arriere = "M-150,-60C-170,-190 -90,-290 20,-290C130,-290 190,-210 186,-90C200,-20 250,30 330,40C300,66 268,70 238,64C280,120 340,140 400,136C350,180 290,180 246,160C270,220 320,250 372,262C300,290 220,260 180,210C184,262 200,300 226,330C170,320 120,280 100,220H-110C-124,280 -160,320 -214,336C-190,300 -180,262 -178,226C-206,250 -240,262 -276,260C-236,226 -214,180 -206,130C-226,150 -250,160 -280,158C-220,110 -160,40 -150,-60Z";
  const frange = "M-136,20C-150,-70 -140,-200 -20,-236C90,-262 170,-190 160,-60C162,-20 158,10 146,40C140,0 130,-40 112,-74C110,-40 104,-14 88,12C86,-30 74,-66 52,-94C50,-56 40,-22 18,8C18,-36 10,-70 -8,-98C-20,-62 -36,-34 -62,-8C-58,-40 -58,-66 -64,-90C-92,-60 -120,-26 -136,20Z";
  const buste = `
    ${trace("M-60,150V250L-190,290C-270,310 -310,370 -330,470H330C310,370 270,310 190,290L60,250V150Z", `${f(N)}`)}
    ${trace("M-54,140V240C-30,270 30,270 54,240V140Z", `${f("#f3cfa8")} ${t}`)}${trace("M-54,140V214C-20,214 30,196 54,168V140Z", f(G))}
    ${trace("M-70,196C-104,214 -120,250 -112,300L-20,372L0,470L20,372L112,300C120,250 104,214 70,196C64,250 40,286 0,310C-40,286 -64,250 -70,196Z", `${f(T)} stroke="${N}" stroke-width="7" stroke-linejoin="round"`)}${trace("M-70,196C-64,250 -40,286 0,310C40,286 64,250 70,196C84,204 92,214 98,226C84,280 50,316 0,340C-50,316 -84,280 -98,226C-92,214 -84,204 -70,196Z", f("#0a5f63"))}${trace("M0,340V470", s(J, 9))}${rect(-11, 350, 22, 34, `${f(J)} stroke="${N}" stroke-width="5" rx="5"`)}
    ${trace("M-330,440C-300,390 -270,360 -220,340L-196,372C-250,396 -280,430 -296,470ZM330,440C300,390 270,360 220,340L196,372C250,396 280,430 296,470Z", f(R))}
    ${trace("M-230,330C-210,380 -200,420 -198,470M230,330C210,380 200,420 198,470M-128,300L-60,460M128,300L60,460", s(P, 4))}`;
  const visage = `${trace("M-122,-60C-126,40 -100,104 -56,142C-30,164 -14,176 0,178C14,176 30,164 56,142C100,104 126,40 122,-60Z", `${f("#f3cfa8")} ${t}`)}
    ${trace("M-122,-60C-122,-30 -120,0 -116,24C-90,-10 -60,-40 -50,-70C-20,-50 10,-40 30,-70C60,-40 100,-20 118,24C122,-10 122,-40 122,-60Z", f(G))}
    ${g("translate(-56,34) rotate(5) scale(-.86,.92)", oeil("oa"))}${g("translate(58,34) rotate(-5) scale(.86,.92)", oeil("ob"))}
    ${trace("M-104,-14C-84,-30 -56,-30 -28,-8M106,-14C86,-30 58,-30 30,-8", s(N, 8))}
    ${trace("M-2,84L6,94L-4,98", s(N, 4))}${trace("M-20,128C-6,134 12,132 24,124M-4,142H10", s(N, 5))}
    ${g("translate(78,96) rotate(-24)", `<rect x="-26" y="-11" width="52" height="22" rx="9" ${f("#fff")} stroke="${N}" stroke-width="4"/>` + rect(-8, -8, 16, 16, f(P)))}`;
  const sabre = g("translate(-128,236) rotate(-33)", rect(-15, -420, 30, 190, `${f(R)} ${t}`) + Array.from({ length: 6 }, (_, i) => poly([[0, -412 + i * 31], [13, -397 + i * 31], [0, -382 + i * 31], [-13, -397 + i * 31]], f(P))).join("") + `<rect x="-20" y="-436" width="40" height="22" rx="8" ${f(N)}/>` + `<ellipse cx="0" cy="-222" rx="46" ry="15" ${f(P)} ${t}/>` + rect(-17, -210, 34, 260, f(N)));
  return `<defs>${usure("us", 0.12, 0.06, 6)}<clipPath id="cad"><rect x="0" y="0" width="780" height="1010"/></clipPath></defs><g filter="url(#us)">
  <g clip-path="url(#cad)">${rect(0, 0, 780, 1010, f(R))}${vitesse(390, 440, 330, 980, 140, 3, f(N))}${cercle(390, 420, 330, f(J))}${trame(60, 90, 660, 660, 13, (x, y) => (Math.hypot(x - 390, y - 420) < 322 ? (y - 330) / 560 : 0), f(R))}
  ${Array.from({ length: 18 }, () => g(`translate(${n1(a() * 780)},${n1(a() * 960)}) rotate(${n1(a() * 360)})`, trace("M0,-15C12,-8 10,8 0,15C-8,8 -10,-8 0,-15Z", `${f(P)} stroke="${N}" stroke-width="3"`))).join("")}
  ${g("translate(370,480) scale(1.18)", sabre + trace(arriere, `${f(H)} stroke="${N}" stroke-width="9" stroke-linejoin="round"`) + trace("M186,-60C200,20 250,70 320,60M190,60C230,120 290,160 350,158M176,130C200,200 260,240 320,258M-160,60C-180,110 -220,150 -256,158M-150,120C-160,190 -200,236 -246,250", s(N, 4)) + trace("M-150,40C-160,120 -190,190 -240,240C-190,232 -160,200 -146,150L-120,220H-96L-120,40ZM170,20C176,100 196,170 250,220C220,230 190,220 172,196L160,232L120,214L130,40Z", f(H2)) + buste + visage + trace(frange, `${f(H)} stroke="${N}" stroke-width="7" stroke-linejoin="round"`) + trace("M-60,-206C-90,-170 -104,-120 -106,-70M10,-222C-4,-180 -8,-150 -6,-120M70,-214C62,-170 56,-140 54,-110M120,-180C122,-140 118,-110 112,-84", s(H2, 8)) + g("translate(96,-128) rotate(24)", `<rect x="-44" y="-9" width="88" height="17" rx="8" ${f(R)} stroke="${N}" stroke-width="5"/><rect x="-44" y="16" width="88" height="17" rx="8" ${f(J)} stroke="${N}" stroke-width="5"/>`) + trace("M-138,0C-150,60 -146,120 -122,180C-112,120 -116,60 -120,-10ZM146,10C160,70 150,130 126,186C116,130 122,70 124,10Z", `${f(H)} stroke="${N}" stroke-width="6" stroke-linejoin="round"`))}</g>
  ${rect(0, 0, 780, 1010, s(N, 12))}
  ${vertical("雷鳴の剣", 892, 196, 212, "Dela Gothic One", f(N), 1.0)}${rect(792, 880, 208, 130, f(R))}</g>
  ${boite("Vol. 1", "Anton", 812, 902, 168, 86, f(P), { etire: 1.4 })}
  <g filter="url(#us)">${boite("SARINDRA", "Anton", 0, 1040, 1000, 226, f(R), { etire: 2.1 })}</g>
  ${boite("LA LAME DU TONNERRE", "Space Mono", 0, 1292, 620, 34, f(N), { a: "gm", graisse: 700 })}${codeBarres(700, 1286, 300, 44, 9, f(N))}`;
}

/** Affiche de série de survie : capuche et masque à gaz, la ville dans les verres. */
export function survie() {
  const N = "#17191a", P = "#f0ead8", O = "#ff8c1a", V = "#3d5a50", V2 = "#6f8f7d", J = "#ffd23a", a = alea(13);
  const t = `stroke="${N}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
  let ville = ""; for (let x = -104; x < 104; ) { const w = 14 + a() * 20, h = 30 + a() * 84; ville += rect(x, 70 - h, w, h + 60, f(N)); if (a() > 0.4) ville += rect(x + w / 2 - 2, 52 - h, 3, 20, f(N)); for (let y = 80 - h; y < 66; y += 13) if (a() > 0.45) ville += rect(x + 4, y, 5, 6, f(J)); x += w + 2; }
  const demi = `
    ${trace("M0,-330C130,-330 236,-230 250,-70C262,60 250,170 226,250L330,300C420,340 470,430 490,560H0Z", `${f(V)} ${t}`)}
    ${trace("M196,-190C236,-120 246,-30 240,80C236,160 226,210 212,250L330,300C420,340 470,430 490,560H400C390,440 330,360 210,320C190,200 230,-40 196,-190Z", f("#2b423a"))}
    ${trace("M0,-268C110,-268 184,-190 194,-60C202,60 180,180 120,260H0Z", `${f(N)}`)}
    ${trace("M70,-290C140,-262 190,-200 208,-120M214,300C300,330 360,400 380,520", s(V2, 7))}
    ${trace("M0,-190C80,-196 150,-150 166,-70L176,30C168,120 120,190 70,220H0Z", `${f(V2)} ${t}`)}${trace("M130,-140C156,-110 164,-80 166,-50L176,30C168,120 120,190 70,220H40C110,150 150,40 130,-140Z", f(V))}
    ${trace("M150,-96L212,-126L218,-92L166,-62ZM172,16L224,24L220,58L168,50Z", `${f(O)} ${t}`)}
    ${trace("M0,-176H26V-96H0Z", f(P))}
    ${trace("M90,96C150,90 196,120 206,170C210,220 176,262 126,262C90,258 66,226 66,180C66,140 74,110 90,96Z", `${f(N)}`)}${cercle(140, 182, 62, `${f(P)} ${t}`)}${cercle(140, 182, 44, `${f(O)} stroke="${N}" stroke-width="7"`)}${[0, 45, 90, 135].map((r) => g(`rotate(${r} 140 182)`, rect(100, 178, 80, 8, f(N)))).join("")}${cercle(140, 182, 12, f(N))}
    ${trace("M0,86C40,86 60,110 60,150C60,196 40,224 0,226Z", `${f(P)} ${t}`)}${[118, 142, 166, 190].map((y) => trace(`M0,${y}H38`, s(N, 9))).join("")}
    ${trace("M60,320L120,300L150,560H70ZM0,300", `${f(N)}`)}${trace("M70,330L112,318M76,370L122,360M80,410L128,402M84,450L132,444", s(O, 8))}`;
  const verre = (x, id) => g(`translate(${x},-24) scale(.8)`, `<clipPath id="${id}"><circle r="88"/></clipPath>${cercle(0, 0, 112, `${f(P)} ${t}`)}${cercle(0, 0, 92, f(N))}<g clip-path="url(#${id})">${rect(-100, -100, 200, 200, f(O))}${cercle(24, -22, 40, f(J))}${ville}</g>${trace("M-66,-30C-58,-56 -36,-70 -14,-74", s("#fff", 12))}${[0, 60, 120, 180, 240, 300].map((r) => cercle(102 * Math.cos((r * Math.PI) / 180), 102 * Math.sin((r * Math.PI) / 180), 6, f(N))).join("")}`);
  let ruines = ""; for (let x = -10; x < 1000; ) { const w = 60 + a() * 70, h = 180 + a() * 330, y = 960 - h; ruines += poly([[x, 960], [x, y + a() * 60], [x + w * 0.3, y], [x + w * 0.45, y + 46], [x + w * 0.7, y + 14], [x + w, y + 80], [x + w, 960]], f("#c9540f")); x += w + 8; }
  return `<defs>${usure("us", 0.25, 0.06, 16)}<clipPath id="cad"><rect x="0" y="236" width="1000" height="724"/></clipPath></defs><g filter="url(#us)">
  ${boite("DERNIÈRE ZONE", "Anton", 0, 0, 1000, 206, f(P), { etire: 1.6 })}
  <g clip-path="url(#cad)">${rect(0, 236, 1000, 724, f(O))}${cercle(500, 520, 300, f(J))}${ruines}${trame(0, 236, 1000, 300, 13, (x, y) => 0.85 - (y - 236) / 260, f("#c9540f"))}
  ${[[150, 330, 1], [230, 380, 0.7], [820, 320, 0.9], [890, 390, 0.6]].map(([x, y, k]) => g(`translate(${x},${y}) scale(${k})`, trace("M-44,-10C-26,-26 -10,-18 0,0C10,-18 26,-26 44,-10C26,-12 12,-4 0,14C-12,-4 -26,-12 -44,-10Z", f(N)))).join("")}
  ${g("translate(500,590) scale(.98)", miroir(demi) + verre(-88, "v1") + verre(88, "v2"))}</g>
  ${rect(0, 236, 1000, 724, s(P, 10))}
  ${boite("FANOMEZANA", "Anton", 0, 990, 1000, 170, f(O), { etire: 2 })}</g>
  ${boite("SAISON 1 — 8 ÉPISODES — CHAQUE SOUFFLE COMPTE", "Oswald", 0, 1190, 1000, 40, f(P), { graisse: 600 })}`;
}
