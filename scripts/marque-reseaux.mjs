// Images de la marque pour les réseaux sociaux : photos de profil, couvertures, couvertures de « stories à la une ».
// Toutes partent de l'étiquette « Ar » du site (src/components/logo.tsx) et des couleurs de globals.css.
//
//   node scripts/marque-reseaux.mjs            → docs/marque/reseaux/*.png (tailles réelles)
//   node scripts/marque-reseaux.mjs <dossier>  → écrit aussi des aperçus légers (.webp) dans <dossier>
//
// Rendu par Chromium (Playwright), polices Archivo de assets/fonts (licence OFL).

import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "docs/marque/reseaux");
const PREVIEW = process.argv[2];

const C = { lat: "#b4401f", ind: "#1f2547", rap: "#ebc45a", pie: "#f3f2ee", w: "#ffffff", mut: "#585c75", photo: "#e6e4df" };

// Formats. `safe` : la zone vue sur tous les appareils. `avoid` : le coin que recouvre la photo de profil.
const COVERS = {
  facebook: { W: 1640, H: 856, safe: { x: 59, y: 116, w: 1522, h: 624 }, avoid: { x: 0, y: 600, w: 440, h: 256 } },
  x: { W: 1500, H: 500, safe: { x: 40, y: 50, w: 1420, h: 400 }, avoid: { x: 0, y: 330, w: 400, h: 170 } },
  youtube: { W: 2560, H: 1440, safe: { x: 507, y: 508, w: 1546, h: 423 } },
  linkedin: { W: 1128, H: 191, safe: { x: 24, y: 14, w: 1080, h: 163 }, avoid: { x: 0, y: 0, w: 250, h: 191 } },
};

const jobs = [];
for (const d of ["blanc", "laterite", "indigo", "raphia", "ficelle"]) jobs.push({ name: `profil-${d}`, kind: "profile", design: d, W: 1080, H: 1080 });
for (const [d, label] of [["semaine", "A"], ["enseigne", "B"], ["tasse", "C"], ["ficelle", "D"]])
  for (const [f, spec] of Object.entries(COVERS)) jobs.push({ name: `couverture-${label}-${d}-${f}`, kind: "cover", design: d, ...spec });
for (const theme of ["laterite", "blanc"])
  for (const [topic, glyph] of [["livraison", "6j/7"], ["paiement", "Ar"], ["personnaliser", "Aa"], ["nouveautes", "+"], ["questions", "?"]])
    jobs.push({ name: `une-${theme}-${topic}`, kind: "highlight", design: theme, glyph, W: 1080, H: 1080 });

const b64 = async (p) => (await readFile(join(ROOT, p))).toString("base64");
const [fontD, fontT, mug] = await Promise.all([b64("assets/fonts/Archivo-ExtraBold-Narrow.ttf"), b64("assets/fonts/Archivo-Medium.ttf"), b64("public/home/tasse-anjah.jpg")]);

const page = (job) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:D;src:url(data:font/ttf;base64,${fontD});font-weight:800}
@font-face{font-family:T;src:url(data:font/ttf;base64,${fontT});font-weight:500}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${job.W}px;height:${job.H}px;overflow:hidden}
body{position:relative;-webkit-font-smoothing:antialiased}
.d{font-family:D;font-weight:800;letter-spacing:-.01em;line-height:.9}
.t{font-family:T;font-weight:500;line-height:1.25}
.abs{position:absolute}
svg{display:block;overflow:visible}
</style></head><body><script>
const C=${JSON.stringify(C)}, job=${JSON.stringify(job)}, MUG="data:image/jpeg;base64,${mug}";
const NS="http://www.w3.org/2000/svg";
const el=(tag,attrs={},parent)=>{const e=tag.startsWith("svg:")?document.createElementNS(NS,tag.slice(4)):document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==="style")Object.assign(e.style,v);else if(k==="text")e.textContent=v;else e.setAttribute(k,v)}if(parent)parent.appendChild(e);return e};
// Contour de l'étiquette du logo, corps de largeur W (50 dans le logo), hauteur 30, dans une boîte (W+2) × 32.
const tagPath=W=>"M12.5 1h"+(W-15)+"a3.5 3.5 0 0 1 3.5 3.5v23a3.5 3.5 0 0 1-3.5 3.5h-"+(W-15)+"a3.5 3.5 0 0 1-2.6-1.16L1.4 18.34a3.5 3.5 0 0 1 0-4.68L9.9 2.16A3.5 3.5 0 0 1 12.5 1Z";
const AR=["M17.3 24 22.1 8h4.4l4.8 16h-3.7l-.9-3.3h-5l-.9 3.3Zm5.2-6.2h3.4l-1.7-6.3Z","M33.2 24V12.2h3.3v1.7c.7-1.3 1.9-2 3.5-2 .4 0 .8.05 1.1.15v3.25a5 5 0 0 0-1.4-.2c-1.9 0-3 1.1-3 3.1V24Z"];
// Le logo : étiquette « Ar » de hauteur h px.
function logo(h,{fill=C.lat,ink=C.w,hole=C.w,stroke}={}){const s=el("svg:svg",{viewBox:"0 0 52 32",width:h*52/32,height:h});
  el("svg:path",{d:tagPath(50),fill,...(stroke?{stroke,"stroke-width":1.6}:{})},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:hole,...(stroke?{stroke,"stroke-width":1.2}:{})},s);
  for(const d of AR)el("svg:path",{d,fill:ink},s);return s}
// Étiquette qui porte un texte : sa longueur suit le texte.
function label(text,h,{fill,ink,hole,stroke,font=.46}){const box=el("div",{style:{position:"relative",display:"inline-block",height:h+"px"}});
  const u=h/32,s=el("svg:svg",{height:h,style:{position:"absolute",left:0,top:0}},box);
  const span=el("span",{class:"d",style:{position:"relative",display:"flex",alignItems:"center",height:h+"px",fontSize:h*font+"px",color:ink,padding:"0 "+(5.2*u)+"px 0 "+(15.5*u)+"px",whiteSpace:"nowrap",lineHeight:"1.02"}},box);
  span.innerHTML=text.split("\\n").join("<br>");
  box._finish=()=>{const tw=span.offsetWidth/u;s.setAttribute("width",span.offsetWidth);s.setAttribute("viewBox","0 0 "+tw+" 32");
    el("svg:path",{d:tagPath(tw-2),fill,...(stroke?{stroke,"stroke-width":1.4}:{})},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:hole,...(stroke?{stroke,"stroke-width":1.1}:{})},s)};
  return box}
const B=document.body;
const bg=c=>B.style.background=c;
const finishAll=root=>root.querySelectorAll("*").forEach(n=>n._finish&&n._finish());
// Mise à l'échelle d'un bloc pour qu'il tienne dans un rectangle, aligné selon ax, ay (0 début, .5 centre, 1 fin).
function fit(node,r,{ax=.5,ay=.5,max=1}={}){node.style.position="absolute";node.style.left="0";node.style.top="0";node.style.transformOrigin="0 0";B.appendChild(node);finishAll(node);
  const w=node.offsetWidth,h=node.offsetHeight,k=Math.min(r.w/w,r.h/h)*max;node.style.transform="translate("+(r.x+(r.w-w*k)*ax)+"px,"+(r.y+(r.h-h*k)*ay)+"px) scale("+k+")";return k}
const inset=(r,p)=>({x:r.x+r.w*p,y:r.y+r.h*p,w:r.w*(1-2*p),h:r.h*(1-2*p)});
// Une ficelle de raphia : un trait, un second plus sombre décalé pour la torsion.
function cord(svg,d,wd){el("svg:path",{d,fill:"none",stroke:"#c99a2e","stroke-width":wd,"stroke-linecap":"round"},svg);el("svg:path",{d,fill:"none",stroke:C.rap,"stroke-width":wd*.62,"stroke-linecap":"round",transform:"translate("+(-wd*.12)+","+(-wd*.12)+")"},svg)}

const WD="Alatsinainy Talata Alarobia Alakamisy Zoma Sabotsy Alahady".split(" "),FR="lundi mardi mercredi jeudi vendredi samedi dimanche".split(" ");
const TAG="Objets du quotidien, livrés partout à Madagascar.",URL="alarobia-shop.netlify.app";

function lockup(f,{tag={},word=C.ind}={}){const row=el("div",{style:{display:"flex",alignItems:"center",gap:f*.22+"px"}});row.appendChild(logo(f*.92,tag));el("div",{class:"d",text:"alarobia",style:{fontSize:f+"px",color:word,lineHeight:".8",paddingBottom:f*.08+"px"}},row);return row}

const P={
  profile(){const W=job.W,d=job.design;
    const cfg={blanc:[C.w,{fill:C.lat,hole:C.w}],laterite:[C.lat,{fill:C.w,ink:C.lat,hole:C.lat}],indigo:[C.ind,{fill:C.lat,hole:C.ind}],raphia:[C.rap,{fill:C.lat,hole:C.rap}],ficelle:[C.w,{fill:C.lat,hole:C.w}]}[d];
    bg(cfg[0]);
    if(d!=="ficelle"){const s=logo(W*.72*32/52,cfg[1]);const wrap=el("div",{},B);wrap.appendChild(s);wrap.className="abs";wrap.style.left=(W-W*.72)/2+W*.012+"px";wrap.style.top=(W-W*.72*32/52)/2+"px";return}
    // Étiquette pendue à sa ficelle, inclinée comme sur un étal.
    const h=W*.6*32/52,u=h/32,ex=10.2*u,ey=16*u,a=22,EX=W*.36,EY=W*.4;
    const svg=el("svg:svg",{width:W,height:W,class:"abs",style:{left:0,top:0}},B);
    const g=el("svg:g",{transform:"translate("+(EX-ex)+","+(EY-ey)+") rotate("+a+" "+ex+" "+ey+")"},svg);
    const t=logo(h);g.appendChild(t);
    cord(svg,"M"+(EX-W*.13)+" -20 Q"+(EX-W*.05)+" "+(EY*.45)+" "+EX+" "+EY,W*.022);
  },
  highlight(){const W=job.W,dark=job.design==="laterite";bg(dark?C.lat:C.w);
    const h=W*.62*32/52,u=h/32,s=el("svg:svg",{viewBox:"0 0 52 32",width:W*.62,height:h,class:"abs",style:{left:(W-W*.62)/2+W*.01+"px",top:(W-h)/2+"px"}},B);
    el("svg:path",{d:tagPath(50),fill:dark?C.w:C.lat},s);el("svg:circle",{cx:10.2,cy:16,r:2.7,fill:dark?C.lat:C.w},s);
    const n=job.glyph.length,fs=n<=1?22:n<=2?17:12.5;
    if(job.glyph==="Ar"){for(const d of AR)el("svg:path",{d,fill:dark?C.lat:C.w},s);return}
    el("svg:text",{x:32.5,y:16,"text-anchor":"middle","dominant-baseline":"central","font-family":"D","font-weight":800,"font-size":fs,fill:dark?C.lat:C.w,text:job.glyph},s);
  },
  cover(){let {W,H,safe,avoid}=job;const d=job.design;
    if(avoid&&avoid.y===0)safe={x:avoid.w,y:safe.y,w:safe.x+safe.w-avoid.w,h:safe.h};
    if(d==="semaine"){bg(C.w);
      const box=el("div",{style:{display:"inline-flex",flexDirection:"column",gap:"46px"}});
      const row=el("div",{style:{display:"flex",alignItems:"flex-end",gap:"52px"}},box);
      WD.forEach((n,i)=>{const col=el("div",{style:{display:"flex",flexDirection:"column",gap:"14px"}},row);
        if(i===2)col.appendChild(label(n,230,{fill:C.lat,ink:C.w,hole:C.w,font:.6}));
        else el("div",{class:"d",text:n,style:{fontSize:"84px",color:i===6?"#a3a5b3":C.ind,lineHeight:"1"}},col);
        el("div",{class:"t",text:FR[i],style:{fontSize:"32px",color:i===6?"#a3a5b3":C.mut,paddingLeft:i===2?(230/32*15.5)+"px":"0"}},col)});
      const foot=el("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:"40px",borderTop:"3px solid "+C.ind,paddingTop:"26px"}},box);
      el("div",{class:"t",text:URL,style:{fontSize:"36px",color:C.mut,whiteSpace:"nowrap"}},foot);
      el("div",{class:"t",text:TAG,style:{fontSize:"44px",color:C.ind,whiteSpace:"nowrap"}},foot);
      fit(box,inset(safe,.03),{ay:avoid&&avoid.y>0?.35:.5})}
    if(d==="enseigne"){bg(C.lat);
      const box=el("div",{style:{display:"inline-flex",flexDirection:"column",gap:"34px"}});
      box.appendChild(lockup(220,{tag:{fill:C.w,ink:C.lat,hole:C.lat},word:C.w}));
      el("div",{class:"t",text:TAG,style:{fontSize:"44px",color:C.w,whiteSpace:"nowrap",paddingLeft:(220*.92*52/32+220*.22)+"px"}},box);
      fit(box,inset(safe,.06),{ay:avoid?.42:.5,max:job.W/job.H>5?1:.9})}
    if(d==="tasse"){bg(C.photo);
      const ph=Math.min(H*1.1,safe.h*1.6),img=el("img",{src:MUG,class:"abs",style:{height:ph+"px",width:ph+"px",top:(safe.y+safe.h/2-ph*.54)+"px",left:(safe.x+safe.w-ph*.83)+"px",maskImage:"radial-gradient(closest-side at 54% 54%,#000 30%,transparent 100%)",webkitMaskImage:"radial-gradient(closest-side at 54% 54%,#000 30%,transparent 100%)"}},B);
      const mugLeft=safe.x+safe.w-ph*.83+ph*.3,left=avoid&&avoid.y===0?avoid.w:safe.x+safe.w*.03;
      const box=el("div",{style:{display:"inline-flex",flexDirection:"column",gap:"30px"}});
      box.appendChild(lockup(70,{tag:{hole:C.photo}}));
      el("div",{class:"d",html:"",style:{fontSize:"150px",color:C.ind,lineHeight:".92"}},box).innerHTML="Votre prénom<br>sur une tasse.";
      el("div",{class:"t",text:"Écrivez-le sur le site, elle arrive chez vous.",style:{fontSize:"40px",color:C.ind}},box);
      const top=safe.y+safe.h*.08,bottom=avoid&&avoid.y>0&&avoid.y<safe.y+safe.h?avoid.y:safe.y+safe.h*.92;
      fit(box,{x:left,y:top,w:mugLeft-left-safe.w*.04,h:bottom-top},{ax:0,ay:.5})}
    if(d==="ficelle"){bg(C.w);
      // Étiquettes pendues à une ficelle tendue d'un bord à l'autre. Tailles relatives à f = hauteur d'une étiquette.
      const two=safe.w/safe.h<3,br=two?"\\n":" ";
      const items=[{logo:1},{t:"Partout à"+br+"Madagascar",fill:C.ind,ink:C.w,a:-5},{t:"Payé à la"+br+"livraison",fill:C.rap,ink:C.ind,a:7},{t:"Votre prénom"+br+"sur la tasse",fill:C.w,ink:C.ind,stroke:C.ind,a:-3}];
      const svg=el("svg:svg",{width:W,height:H,class:"abs",style:{left:0,top:0}},B);
      const layer=el("div",{class:"abs",style:{left:0,top:0,width:W+"px",height:H+"px"}},B);
      const build=f=>{layer.innerHTML="";const nodes=items.map(it=>{const n=it.logo?(()=>{const w=el("div",{style:{position:"absolute"}});w.appendChild(logo(f*(two?1.25:1.9)));return w})():label(it.t,f,{fill:it.fill,ink:it.ink,hole:C.w,stroke:it.stroke,font:two?.3:.44});n.style.position="absolute";layer.appendChild(n);n._finish&&n._finish();return n});return nodes};
      const gap=.45,avail=safe.w*.95;let f=100,nodes=build(f),tot=nodes.reduce((s,n)=>s+n.offsetWidth,0)+gap*f*3;
      f=Math.min(f*avail/tot,safe.h/(two?2.3:3.1));nodes=build(f);
      const widths=nodes.map(n=>n.offsetWidth);tot=widths.reduce((a,b)=>a+b,0)+gap*f*3;
      const sag=Math.min(H*.06,f*.5),y0=safe.y+f*.15,rope=x=>y0+sag*4*(x/W)*(1-x/W);
      cord(svg,"M-10 "+rope(-10)+" Q"+W/2+" "+(y0+sag*2)+" "+(W+10)+" "+rope(W+10),Math.max(4,f*.08));
      let x=safe.x+(safe.w-tot)/2;const drops=two?[.3,.9,.35,1.15]:[.35,.55,.25,.7];
      nodes.forEach((n,i)=>{const h=n.offsetHeight,u=h/32,ex=10.2*u,ey=16*u,EX=x+ex,ry=rope(EX),EY=ry+f*drops[i]+(i===0?f*.1:0),a=i===0?(two?12:16):items[i].a+10;
        n.style.left=(EX-ex)+"px";n.style.top=(EY-ey)+"px";n.style.transformOrigin=ex+"px "+ey+"px";n.style.transform="rotate("+a+"deg)";
        el("svg:line",{x1:EX,y1:ry,x2:EX,y2:EY,stroke:"#c99a2e","stroke-width":Math.max(2.5,f*.045),"stroke-linecap":"round"},svg);
        x+=widths[i]+gap*f});
      svg.style.zIndex=0;layer.style.zIndex=1;
      // Le nom, en bas à droite, hors du coin de la photo de profil.
      const name=el("div",{class:"d",text:"alarobia",style:{fontSize:f*.9+"px",color:C.ind}},B);name.className="d abs";
      name.style.right=(W-safe.x-safe.w+safe.w*.025)+"px";name.style.bottom=(H-safe.y-safe.h+safe.h*.02)+"px";
    }
  }
};
Promise.all([document.fonts.load("800 20px D"),document.fonts.load("500 20px T")]).then(()=>{P[job.kind]();window.__done=true});
</script></body></html>`;

await mkdir(OUT, { recursive: true });
if (PREVIEW) await mkdir(PREVIEW, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
const only = process.env.ONLY;
for (const job of jobs) {
  if (only && !job.name.includes(only)) continue;
  // Une page neuve par image : setContent garde l'objet window de la précédente.
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("ERREUR", job.name, e.message));
  await p.setViewportSize({ width: job.W, height: job.H });
  await p.setContent(page(job));
  await p.waitForFunction(() => window.__done === true);
  const buf = await p.screenshot({ type: "png" });
  await writeFile(join(OUT, job.name + ".png"), buf);
  if (PREVIEW) await sharp(buf).resize({ width: job.kind === "cover" ? 1280 : 540 }).webp({ quality: 86 }).toFile(join(PREVIEW, job.name + ".webp"));
  await p.close();
  console.log(job.name, job.W + "×" + job.H);
}
await browser.close();
