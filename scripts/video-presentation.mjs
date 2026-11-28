// Vidéo de présentation (Reel Instagram, TikTok), 1080 × 1920, environ 17 s, sans son (la musique s'ajoute
// dans l'appli du réseau). Image par image : chaque tasse est une capture de la personnalisation 2D du site,
// prise dans un serveur qui tourne (BASE, par défaut http://localhost:3001), puis mise en page ici et montée
// par ffmpeg.
//
//   BASE=http://localhost:3001 node scripts/video-presentation.mjs   → docs/marque/presentation/video-presentation.mp4
//
// Zones sûres des Reels et de TikTok : rien d'important dans les 220 px du haut, les 420 px du bas ni les
// 140 px de droite (boutons et légende de l'appli).

import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { chromium } from "playwright";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "docs/marque/presentation/video-presentation.mp4");
const BASE = process.env.BASE ?? "http://localhost:3001";
const WORK = join(tmpdir(), "alarobia-video");
const W = 1080, H = 1920;
const C = { lat: "#b4401f", ind: "#1f2547", rap: "#ebc45a", w: "#ffffff", photo: "#eaebe5" };

await rm(WORK, { recursive: true, force: true });
await mkdir(WORK, { recursive: true });
const browser = await chromium.launch();

// 1. Captures de la tasse dans la personnalisation 2D.
const shots = {};
{
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto(`${BASE}/fr/products/tasse-en-gres-vato`, { waitUntil: "networkidle" });
  await p.getByText("Personnaliser", { exact: true }).first().click();
  const canvas = p.locator('canvas[aria-label^="Aperçu"]');
  const box = p.getByPlaceholder(/Un prénom/);
  const shoot = async (key, text, font = "enseigne", ink = "indigo") => {
    await box.fill(text);
    if (text) {
      await p.locator(`input[name=police][value=${font}]`).check({ force: true });
      await p.locator(`input[name=encre][value=${ink}]`).check({ force: true });
      await p.locator("input[type=range]").first().fill("85");
    }
    await p.waitForTimeout(700);
    shots[key] = "data:image/png;base64," + (await canvas.screenshot()).toString("base64");
  };
  await shoot("vide", "");
  for (let i = 1; i <= 5; i++) await shoot("t" + i, "Anjah".slice(0, i));
  for (const f of ["ronde", "classique", "manuscrite"]) await shoot(f, "Anjah", f);
  for (const k of ["laterite", "lagon", "foret"]) await shoot(k, "Anjah", "enseigne", k);
  await p.close();
}

// 2. Images de la vidéo, chacune avec sa durée en secondes.
const [fontD, fontT] = await Promise.all(["Archivo-ExtraBold-Narrow.ttf", "Archivo-Medium.ttf"].map(async (f) => (await readFile(join(ROOT, "assets/fonts", f))).toString("base64")));
const frames = [
  { kind: "titre", dur: 2.2 },
  { kind: "tasse", mug: "vide", cap: "Écrivez le prénom.", field: "", dur: 0.8 },
  ...[1, 2, 3, 4].map((i) => ({ kind: "tasse", mug: "t" + i, cap: "Écrivez le prénom.", field: "Anjah".slice(0, i), dur: 0.22 })),
  { kind: "tasse", mug: "t5", cap: "Écrivez le prénom.", field: "Anjah", dur: 1.2 },
  ...["ronde", "classique", "manuscrite", "t5"].map((m) => ({ kind: "tasse", mug: m, cap: "Choisissez l’écriture.", dur: 0.75 })),
  ...["laterite", "lagon", "foret", "t5"].map((m) => ({ kind: "tasse", mug: m, cap: "Et la couleur du texte.", dur: 0.6 })),
  { kind: "prix", mug: "t5", dur: 2.6 },
  { kind: "livraison", dur: 2.8 },
  { kind: "fin", dur: 2.6 },
];

const page = (f) => `<!doctype html><html><head><meta charset="utf-8"><style>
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
const C=${JSON.stringify(C)},W=${W},H=${H},F=${JSON.stringify(f)},MUG=${JSON.stringify(f.mug ? shots[f.mug] : null)};
const NS="http://www.w3.org/2000/svg",B=document.body;
const el=(tag,attrs={},parent)=>{const e=tag.startsWith("svg:")?document.createElementNS(NS,tag.slice(4)):document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==="style")Object.assign(e.style,v);else if(k==="text")e.textContent=v;else if(k==="html")e.innerHTML=v;else e.setAttribute(k,v)}if(parent)parent.appendChild(e);return e};
const tagPath=w=>"M12.5 1h"+(w-15)+"a3.5 3.5 0 0 1 3.5 3.5v23a3.5 3.5 0 0 1-3.5 3.5h-"+(w-15)+"a3.5 3.5 0 0 1-2.6-1.16L1.4 18.34a3.5 3.5 0 0 1 0-4.68L9.9 2.16A3.5 3.5 0 0 1 12.5 1Z";
const AR=["M17.3 24 22.1 8h4.4l4.8 16h-3.7l-.9-3.3h-5l-.9 3.3Zm5.2-6.2h3.4l-1.7-6.3Z","M33.2 24V12.2h3.3v1.7c.7-1.3 1.9-2 3.5-2 .4 0 .8.05 1.1.15v3.25a5 5 0 0 0-1.4-.2c-1.9 0-3 1.1-3 3.1V24Z"];
function logo(h,{fill=C.lat,ink=C.w,hole=C.w}={}){const s=el("svg:svg",{viewBox:"0 0 52 32",width:h*52/32,height:h});el("svg:path",{d:tagPath(50),fill},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:hole},s);for(const d of AR)el("svg:path",{d,fill:ink},s);return s}
function label(text,h,{fill,ink,hole,font=.5}){const box=el("div",{style:{position:"absolute",display:"inline-block",height:h+"px"}},B);
  const u=h/32,s=el("svg:svg",{height:h,style:{position:"absolute",left:0,top:0}},box);
  const span=el("span",{class:"d",text,style:{position:"relative",display:"flex",alignItems:"center",height:h+"px",fontSize:h*font+"px",color:ink,padding:"0 "+(5.5*u)+"px 0 "+(15.5*u)+"px",whiteSpace:"nowrap",lineHeight:"1"}},box);
  const tw=span.offsetWidth/u;s.setAttribute("width",span.offsetWidth);s.setAttribute("viewBox","0 0 "+tw+" 32");
  el("svg:path",{d:tagPath(tw-2),fill},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:hole},s);return box}
const svg=el("svg:svg",{width:W,height:H,class:"abs",style:{left:0,top:0,zIndex:2}},B);
const Y0=250,SAG=60,rope=x=>Y0+SAG*4*(x/W)*(1-x/W);
function drawRope(){const d="M-20 "+rope(-20)+" Q"+W/2+" "+(Y0+SAG*2)+" "+(W+20)+" "+rope(W+20);
  el("svg:path",{d,fill:"none",stroke:"#9c7a22","stroke-width":14,"stroke-linecap":"round"},svg);el("svg:path",{d,fill:"none",stroke:C.rap,"stroke-width":9,"stroke-linecap":"round",transform:"translate(-1.5,-1.5)"},svg)}
function hang(node,x,drop,a){node.style.zIndex=3;const h=node.offsetHeight,u=h/32,ex=10.2*u,ey=16*u,ry=rope(x),EY=ry+drop;
  node.style.position="absolute";node.style.left=(x-ex)+"px";node.style.top=(EY-ey)+"px";node.style.transformOrigin=ex+"px "+ey+"px";node.style.transform="rotate("+a+"deg)";
  el("svg:line",{x1:x,y1:ry,x2:x,y2:EY,stroke:"#c99a2e","stroke-width":4.5,"stroke-linecap":"round"},svg)}
const text=(cls,html,style)=>el("div",{class:cls+" abs",html,style},B);
const X=90;
function mug(top){el("img",{src:MUG,class:"abs",style:{width:"1180px",left:"-60px",top:top+"px",maskImage:"linear-gradient(#0000,#000 12%,#000 88%,#0000)",webkitMaskImage:"linear-gradient(#0000,#000 12%,#000 88%,#0000)"}},B)}
const K={
  titre(){B.style.background=C.ind;drawRope();const w=el("div",{},B);w.appendChild(logo(170,{fill:C.lat,hole:C.ind}));hang(w,300,90,14);
    text("d","Votre prénom<br>sur une tasse.",{left:X+"px",top:"720px",fontSize:"150px",color:C.w});
    text("t","Alarobia, objets du quotidien livrés partout à Madagascar.",{left:X+"px",top:"1050px",width:"820px",fontSize:"44px",color:C.rap})},
  tasse(){B.style.background=C.photo;mug(420);
    text("d",F.cap,{left:X+"px",top:"300px",fontSize:"100px",color:C.ind,width:"860px"});
    if(F.field!==undefined){const f=el("div",{class:"abs",style:{left:X+"px",top:"1460px",width:"780px",height:"120px",background:C.w,border:"4px solid "+C.ind,display:"flex",alignItems:"center",padding:"0 34px"}},B);
      el("span",{class:"d",text:F.field||"Un prénom, un mot…",style:{fontSize:"60px",color:F.field?C.ind:"#8a8da0"}},f);el("span",{style:{width:"5px",height:"68px",background:C.lat,marginLeft:"6px"}},f)}},
  prix(){B.style.background=C.photo;mug(420);drawRope();
    hang(label("12 000 Ar",150,{fill:C.lat,ink:C.w,hole:C.photo,font:.52}),560,120,8);
    text("t","+ 3 000 Ar pour l’impression.",{left:X+"px",top:"1460px",fontSize:"50px",color:C.ind})},
  livraison(){B.style.background=C.lat;drawRope();hang(label("6 jours sur 7",120,{fill:C.w,ink:C.lat,hole:C.lat}),260,80,-6);
    text("d","Livré partout<br>à Madagascar.",{left:X+"px",top:"640px",fontSize:"136px",color:C.w});
    text("t","Vous payez en espèces, à la livraison. Le livreur vous appelle avant de passer.",{left:X+"px",top:"960px",width:"820px",fontSize:"48px",color:C.w})},
  fin(){B.style.background=C.rap;drawRope();
    const row=el("div",{class:"abs",style:{left:X+"px",top:"760px",display:"flex",alignItems:"center",gap:"30px"}},B);row.appendChild(logo(130,{fill:C.lat,hole:C.rap}));
    el("div",{class:"d",text:"alarobia",style:{fontSize:"150px",color:C.ind,lineHeight:".8",paddingBottom:"10px"}},row);
    text("t","alarobia-shop.netlify.app",{left:X+"px",top:"960px",fontSize:"54px",color:C.ind});
    text("t","Écrivez votre prénom sur le site, la tasse arrive chez vous.",{left:X+"px",top:"1060px",width:"820px",fontSize:"44px",color:C.ind})},
};
Promise.all([document.fonts.load("800 20px D"),document.fonts.load("500 20px T")]).then(async()=>{K[F.kind]();await Promise.all([...document.images].map(i=>i.decode()));window.__done=true});
</script></body></html>`;

const ctx = await browser.newContext({ deviceScaleFactor: 1, viewport: { width: W, height: H } });
const list = [];
for (const [i, f] of frames.entries()) {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("ERREUR", i, e.message));
  await p.setContent(page(f));
  await p.waitForFunction(() => window.__done === true);
  const file = join(WORK, `f${String(i).padStart(2, "0")}.png`);
  await writeFile(file, await p.screenshot({ type: "png" }));
  await p.close();
  list.push(`file '${file}'\nduration ${f.dur}`);
}
await browser.close();
// ffmpeg concat : la dernière image doit être répétée pour que sa durée compte.
await writeFile(join(WORK, "liste.txt"), list.join("\n") + `\nfile '${join(WORK, `f${String(frames.length - 1).padStart(2, "0")}.png`)}'\n`);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(WORK, "liste.txt"), "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", OUT], { stdio: "inherit" });
console.log(OUT, `${frames.reduce((s, f) => s + f.dur, 0).toFixed(1)} s`);
