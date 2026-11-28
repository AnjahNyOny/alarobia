// Carrousel de présentation d'Alarobia (Facebook et Instagram), 5 images en 1080 × 1350.
// Même ficelle de raphia d'une image à l'autre : elle entre et sort à la même hauteur, si bien qu'elle se
// poursuit quand on fait glisser. Chaque image y pend une étiquette, comme les prix d'un étal.
// Les tasses sont de vraies captures de la personnalisation 2D (docs/marque/presentation/captures).
//
//   node scripts/presentation-reseaux.mjs            → docs/marque/presentation/carrousel-1.png … 5
//   ONLY=3 node scripts/presentation-reseaux.mjs     → une seule image
//
// Rendu par Chromium (Playwright), polices Archivo de assets/fonts (licence OFL). Dessin de l'étiquette
// repris de scripts/marque-reseaux.mjs.

import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "docs/marque/presentation");
const W = 1080, H = 1350;

const C = { lat: "#b4401f", ind: "#1f2547", rap: "#ebc45a", pie: "#f3f2ee", w: "#ffffff", mut: "#585c75", photo: "#eaebe5" };

const b64 = async (p) => (await readFile(join(ROOT, p))).toString("base64");
const [fontD, fontT, ...mugs] = await Promise.all([
  b64("assets/fonts/Archivo-ExtraBold-Narrow.ttf"),
  b64("assets/fonts/Archivo-Medium.ttf"),
  ...["anjah", "miora", "hery", "fara"].map((n) => b64(`docs/marque/presentation/captures/${n}.png`)),
]);

const page = (n) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:D;src:url(data:font/ttf;base64,${fontD});font-weight:800}
@font-face{font-family:T;src:url(data:font/ttf;base64,${fontT});font-weight:500}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{position:relative;-webkit-font-smoothing:antialiased}
.d{font-family:D;font-weight:800;letter-spacing:-.01em;line-height:.92}
.t{font-family:T;font-weight:500;line-height:1.3;text-wrap:pretty}
.abs{position:absolute}
svg{display:block;overflow:visible}
</style></head><body><script>
const C=${JSON.stringify(C)},W=${W},H=${H},N=${n};
const MUG=${JSON.stringify(mugs.map((m) => "data:image/png;base64," + m))};
const NS="http://www.w3.org/2000/svg";
const el=(tag,attrs={},parent)=>{const e=tag.startsWith("svg:")?document.createElementNS(NS,tag.slice(4)):document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==="style")Object.assign(e.style,v);else if(k==="text")e.textContent=v;else if(k==="html")e.innerHTML=v;else e.setAttribute(k,v)}if(parent)parent.appendChild(e);return e};
const tagPath=w=>"M12.5 1h"+(w-15)+"a3.5 3.5 0 0 1 3.5 3.5v23a3.5 3.5 0 0 1-3.5 3.5h-"+(w-15)+"a3.5 3.5 0 0 1-2.6-1.16L1.4 18.34a3.5 3.5 0 0 1 0-4.68L9.9 2.16A3.5 3.5 0 0 1 12.5 1Z";
const AR=["M17.3 24 22.1 8h4.4l4.8 16h-3.7l-.9-3.3h-5l-.9 3.3Zm5.2-6.2h3.4l-1.7-6.3Z","M33.2 24V12.2h3.3v1.7c.7-1.3 1.9-2 3.5-2 .4 0 .8.05 1.1.15v3.25a5 5 0 0 0-1.4-.2c-1.9 0-3 1.1-3 3.1V24Z"];
function logo(h,{fill=C.lat,ink=C.w,hole=C.w}={}){const s=el("svg:svg",{viewBox:"0 0 52 32",width:h*52/32,height:h});
  el("svg:path",{d:tagPath(50),fill},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:hole},s);for(const d of AR)el("svg:path",{d,fill:ink},s);return s}
// Étiquette qui porte un texte ; sa longueur suit le texte.
function label(text,h,{fill,ink,hole,stroke,font=.5}){const box=el("div",{style:{position:"absolute",display:"inline-block",height:h+"px"}},B);
  const u=h/32,s=el("svg:svg",{height:h,style:{position:"absolute",left:0,top:0}},box);
  const span=el("span",{class:"d",text,style:{position:"relative",display:"flex",alignItems:"center",height:h+"px",fontSize:h*font+"px",color:ink,padding:"0 "+(5.5*u)+"px 0 "+(15.5*u)+"px",whiteSpace:"nowrap",lineHeight:"1"}},box);
  const tw=span.offsetWidth/u;s.setAttribute("width",span.offsetWidth);s.setAttribute("viewBox","0 0 "+tw+" 32");
  el("svg:path",{d:tagPath(tw-2),fill,...(stroke?{stroke,"stroke-width":1.4}:{})},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:hole,...(stroke?{stroke,"stroke-width":1.1}:{})},s);
  return box}
const B=document.body;
// La ficelle : mêmes hauteurs aux deux bords sur toutes les images, creux au milieu.
const Y0=112,SAG=46,rope=x=>Y0+SAG*4*(x/W)*(1-x/W);
const svg=el("svg:svg",{width:W,height:H,class:"abs",style:{left:0,top:0,zIndex:2}},B);
function cord(d,wd){el("svg:path",{d,fill:"none",stroke:"#c99a2e","stroke-width":wd,"stroke-linecap":"round"},svg);el("svg:path",{d,fill:"none",stroke:C.rap,"stroke-width":wd*.62,"stroke-linecap":"round",transform:"translate("+(-wd*.12)+","+(-wd*.12)+")"},svg)}
function drawRope(dark){const d="M-20 "+rope(-20)+" Q"+W/2+" "+(Y0+SAG*2)+" "+(W+20)+" "+rope(W+20);
  if(dark){el("svg:path",{d,fill:"none",stroke:"#9c7a22","stroke-width":13,"stroke-linecap":"round"},svg);el("svg:path",{d,fill:"none",stroke:C.rap,"stroke-width":8,"stroke-linecap":"round",transform:"translate(-1.5,-1.5)"},svg)}
  else cord(d,13)}
// Pend un nœud (étiquette) à la ficelle : son trou au point (x, rope(x) + drop), incliné de a degrés.
function hang(node,x,drop,a){node.style.zIndex=3;const h=node.offsetHeight,u=h/32,ex=10.2*u,ey=16*u,ry=rope(x),EY=ry+drop;
  node.style.position="absolute";node.style.left=(x-ex)+"px";node.style.top=(EY-ey)+"px";node.style.transformOrigin=ex+"px "+ey+"px";node.style.transform="rotate("+a+"deg)";
  el("svg:line",{x1:x,y1:ry,x2:x,y2:EY,stroke:"#c99a2e","stroke-width":4,"stroke-linecap":"round"},svg)}
const text=(cls,html,style,parent=B)=>el("div",{class:cls+" abs",html,style},parent);
const X=88; // marge gauche commune

const S={
  1(){B.style.background=C.ind;drawRope(true);
    const w=el("div",{},B);w.appendChild(logo(150,{fill:C.lat,hole:C.ind}));hang(w,250,70,14);
    text("d","Alarobia<br>veut dire<br>mercredi.",{left:X+"px",top:"430px",fontSize:"168px",color:C.w});
    text("t","Le jour du marché, celui où l’on revient chaque semaine chercher ce dont la maison a besoin. Notre boutique fait pareil, en ligne, du lundi au samedi.",{left:X+"px",top:"935px",width:(W-2*X)+"px",fontSize:"40px",color:"rgba(255,255,255,.86)"});
    text("t","Objets du quotidien, livrés partout à Madagascar.",{left:X+"px",bottom:"86px",width:(W-2*X)+"px",fontSize:"40px",color:C.rap,borderTop:"3px solid "+C.rap,paddingTop:"26px"});
  },
  2(){B.style.background=C.photo;
    el("img",{src:MUG[0],class:"abs",style:{width:"1150px",left:"-30px",top:"250px",maskImage:"linear-gradient(#0000,#000 14%)",webkitMaskImage:"linear-gradient(#0000,#000 14%)"}},B);
    drawRope(false);
    hang(label("12 000 Ar",112,{fill:C.lat,ink:C.w,hole:C.photo,font:.52}),700,150,9);
    text("d","La tasse Vato,<br>à votre prénom.",{left:X+"px",top:"205px",fontSize:"104px",color:C.ind,zIndex:1});
    text("t","Grès émaillé blanc mat, 30 cl.<br>Impression du prénom ou de votre image : 3 000 Ar.",{left:X+"px",bottom:"84px",fontSize:"38px",color:C.ind});
  },
  3(){B.style.background=C.w;drawRope(false);
    hang(label("Aa",96,{fill:C.w,ink:C.ind,hole:C.w,stroke:C.ind,font:.56}),860,60,-8);
    text("d","Vous la voyez<br>avant de la<br>commander.",{left:X+"px",top:"205px",fontSize:"104px",color:C.ind});
    const grid=el("div",{class:"abs",style:{left:X+"px",top:"540px",width:(W-2*X)+"px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"14px"}},B);
    MUG.forEach(src=>{const c=el("div",{style:{height:"236px",overflow:"hidden",background:C.photo,position:"relative"}},grid);
      el("img",{src,style:{position:"absolute",width:"480px",left:"-52px",top:"-140px"}},c)});
    const steps=["Écrivez le prénom sur la page de la tasse.","Choisissez l’écriture et la couleur du texte.","Ajoutez une image si vous voulez."];
    const list=el("div",{class:"abs",style:{left:X+"px",top:"1062px",width:(W-2*X)+"px",display:"flex",flexDirection:"column",gap:"22px"}},B);
    steps.forEach((s,i)=>{const r=el("div",{style:{display:"flex",alignItems:"baseline",gap:"22px"}},list);
      el("div",{class:"d",text:String(i+1),style:{fontSize:"46px",color:C.lat,width:"28px",flex:"none"}},r);
      el("div",{class:"t",text:s,style:{fontSize:"38px",color:C.ind}},r)});
  },
  4(){B.style.background=C.lat;drawRope(true);
    hang(label("6 jours sur 7",96,{fill:C.w,ink:C.lat,hole:C.lat,font:.5}),190,62,-6);
    text("d","Livré partout<br>à Madagascar.",{left:X+"px",top:"300px",fontSize:"118px",color:C.w});
    const rows=[["Antananarivo ville","1 à 2 jours ouvrés","3 000 Ar"],["Environs d’Antananarivo","2 à 3 jours ouvrés","5 000 Ar"],["Grandes villes de province","3 à 5 jours ouvrés","10 000 Ar"],["Autres localités","5 à 8 jours ouvrés","15 000 Ar"]];
    const t=el("div",{class:"abs",style:{left:X+"px",top:"590px",width:(W-2*X)+"px"}},B);
    rows.forEach(([z,d,p])=>{const r=el("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"24px 0",borderTop:"2px solid rgba(255,255,255,.35)"}},t);
      const l=el("div",{},r);el("div",{class:"t",text:z,style:{fontSize:"38px",color:C.w}},l);el("div",{class:"t",text:d,style:{fontSize:"30px",color:"rgba(255,255,255,.78)",marginTop:"4px"}},l);
      el("div",{class:"d",text:p,style:{fontSize:"58px",color:C.rap,whiteSpace:"nowrap"}},r)});
    text("t","Offerte dès 150 000 Ar d’achat.<br>Pas de livraison le dimanche.",{left:X+"px",bottom:"84px",width:(W-2*X)+"px",fontSize:"36px",color:C.w,borderTop:"2px solid rgba(255,255,255,.35)",paddingTop:"28px"});
  },
  5(){B.style.background=C.rap;drawRope(true);
    hang(label("Espèces",104,{fill:C.ind,ink:C.rap,hole:C.rap,font:.5}),640,70,10);
    text("d","Vous payez<br>à la livraison.",{left:X+"px",top:"420px",fontSize:"140px",color:C.ind});
    text("t","En espèces, quand le livreur vous remet le colis. Il vous appelle avant de passer.",{left:X+"px",top:"730px",width:"820px",fontSize:"42px",color:C.ind});
    const foot=el("div",{class:"abs",style:{left:X+"px",bottom:"92px",display:"flex",flexDirection:"column",gap:"26px"}},B);
    const row=el("div",{style:{display:"flex",alignItems:"center",gap:"26px"}},foot);row.appendChild(logo(104,{fill:C.lat,hole:C.rap}));
    el("div",{class:"d",text:"alarobia",style:{fontSize:"118px",color:C.ind,lineHeight:".8",paddingBottom:"8px"}},row);
    el("div",{class:"t",text:"alarobia-shop.netlify.app",style:{fontSize:"44px",color:C.ind}},foot);
  },
};
Promise.all([document.fonts.load("800 20px D"),document.fonts.load("500 20px T"),...[...document.images].map(i=>i.decode?.())]).then(async()=>{S[N]();await Promise.all([...document.images].map(i=>i.decode()));window.__done=true});
</script></body></html>`;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ deviceScaleFactor: 1, viewport: { width: W, height: H } });
const only = process.env.ONLY;
for (let n = 1; n <= 5; n++) {
  if (only && String(n) !== only) continue;
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("ERREUR", n, e.message));
  await p.setContent(page(n));
  await p.waitForFunction(() => window.__done === true);
  await writeFile(join(OUT, `carrousel-${n}.png`), await p.screenshot({ type: "png" }));
  await p.close();
  console.log(`carrousel-${n}.png`, `${W}×${H}`);
}
await browser.close();
