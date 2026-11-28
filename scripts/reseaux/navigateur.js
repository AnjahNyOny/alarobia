// Dessin d'une image de post, exécuté dans Chromium par fabriquer.mjs.
// Entrée : window.SPEC = { format, W, H, modele, d (données de l'image), img (images en data URL), sousTitre }.
// Sortie : window.__done = true quand tout est dessiné.
// Un modèle = une fonction de M ci-dessous. Les deux formats (carrousel 1080 × 1350, video 1080 × 1920)
// partagent les modèles ; L donne les mesures propres à chaque format.

(() => {
  const S = window.SPEC, { W, H } = S, d = S.d, IMG = S.img;
  const C = { indigo: "#1f2547", laterite: "#b4401f", raphia: "#ebc45a", blanc: "#ffffff", photo: "#eaebe5", gris: "#585c75" };
  const col = (k) => C[k] ?? k;
  // Encre lisible sur chaque fond, et teinte d'accent.
  const ENCRE = { indigo: C.blanc, laterite: C.blanc, raphia: C.indigo, blanc: C.indigo, photo: C.indigo };
  const ACCENT = { indigo: C.raphia, laterite: C.raphia, raphia: C.laterite, blanc: C.laterite, photo: C.laterite };
  const SOMBRE = { indigo: true, laterite: true, raphia: true };

  const V = S.format === "video";
  // Mesures par format. Vidéo : zones sûres des Reels et de TikTok (220 px en haut, 420 en bas, 140 à droite).
  const L = V
    ? { X: 90, Y0: 250, SAG: 60, haut: 300, titre: 136, titreGrand: 150, texte: 48, petit: 40, pied: 1480, photoTop: 470, photoW: 1080, photoL: 0, tag: 150 }
    : { X: 88, Y0: 112, SAG: 46, haut: 205, titre: 104, titreGrand: 168, texte: 40, petit: 36, pied: 1266, photoTop: 250, photoW: 1150, photoL: -30, tag: 112 };
  const larg = W - 2 * L.X - (V ? 60 : 0);

  const NS = "http://www.w3.org/2000/svg", B = document.body;
  const el = (tag, attrs = {}, parent) => {
    const e = tag.startsWith("svg:") ? document.createElementNS(NS, tag.slice(4)) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "style") Object.assign(e.style, v);
      else if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  };
  // Les textes du fichier de post sont du texte brut : on échappe, puis \n devient un saut de ligne.
  const html = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");

  // L'étiquette du logo (scripts/marque-reseaux.mjs, src/components/logo.tsx).
  const tagPath = (w) => "M12.5 1h" + (w - 15) + "a3.5 3.5 0 0 1 3.5 3.5v23a3.5 3.5 0 0 1-3.5 3.5h-" + (w - 15) + "a3.5 3.5 0 0 1-2.6-1.16L1.4 18.34a3.5 3.5 0 0 1 0-4.68L9.9 2.16A3.5 3.5 0 0 1 12.5 1Z";
  const AR = ["M17.3 24 22.1 8h4.4l4.8 16h-3.7l-.9-3.3h-5l-.9 3.3Zm5.2-6.2h3.4l-1.7-6.3Z", "M33.2 24V12.2h3.3v1.7c.7-1.3 1.9-2 3.5-2 .4 0 .8.05 1.1.15v3.25a5 5 0 0 0-1.4-.2c-1.9 0-3 1.1-3 3.1V24Z"];
  function logo(h, { fill = C.laterite, ink = C.blanc, hole = C.blanc } = {}) {
    const s = el("svg:svg", { viewBox: "0 0 52 32", width: (h * 52) / 32, height: h });
    el("svg:path", { d: tagPath(50), fill }, s);
    el("svg:circle", { cx: 10.2, cy: 16, r: 2.7, fill: hole }, s);
    for (const p of AR) el("svg:path", { d: p, fill: ink }, s);
    const w = el("div", { style: { position: "absolute" } }, B);
    w.appendChild(s);
    return w;
  }
  function label(text, h, { fill, ink, hole, stroke, font = 0.5 }) {
    const box = el("div", { style: { position: "absolute", display: "inline-block", height: h + "px" } }, B);
    const u = h / 32, s = el("svg:svg", { height: h, style: { position: "absolute", left: 0, top: 0 } }, box);
    const span = el("span", { class: "d", text, style: { position: "relative", display: "flex", alignItems: "center", height: h + "px", fontSize: h * font + "px", color: ink, padding: "0 " + 5.5 * u + "px 0 " + 15.5 * u + "px", whiteSpace: "nowrap", lineHeight: "1" } }, box);
    const tw = span.offsetWidth / u;
    s.setAttribute("width", span.offsetWidth);
    s.setAttribute("viewBox", "0 0 " + tw + " 32");
    el("svg:path", { d: tagPath(tw - 2), fill, ...(stroke ? { stroke, "stroke-width": 1.4 } : {}) }, s);
    el("svg:circle", { cx: 10.2, cy: 16, r: 2.7, fill: hole, ...(stroke ? { stroke, "stroke-width": 1.1 } : {}) }, s);
    return box;
  }

  // La ficelle : même hauteur aux deux bords sur toutes les images d'un format, si bien qu'elle se poursuit
  // d'une image à l'autre dans un carrousel.
  const svg = el("svg:svg", { width: W, height: H, class: "abs", style: { left: 0, top: 0, zIndex: 2 } }, B);
  const rope = (x) => L.Y0 + L.SAG * 4 * (x / W) * (1 - x / W);
  function ficelle(fond) {
    const p = "M-20 " + rope(-20) + " Q" + W / 2 + " " + (L.Y0 + L.SAG * 2) + " " + (W + 20) + " " + rope(W + 20);
    const sombre = SOMBRE[fond];
    el("svg:path", { d: p, fill: "none", stroke: sombre ? "#9c7a22" : "#c99a2e", "stroke-width": V ? 14 : 13, "stroke-linecap": "round" }, svg);
    el("svg:path", { d: p, fill: "none", stroke: C.raphia, "stroke-width": V ? 9 : 8, "stroke-linecap": "round", transform: "translate(-1.5,-1.5)" }, svg);
  }
  function pendre(node, x, drop, a) {
    node.style.zIndex = 3;
    const h = node.offsetHeight, u = h / 32, ex = 10.2 * u, ey = 16 * u, ry = rope(x), EY = ry + drop;
    Object.assign(node.style, { position: "absolute", left: x - ex + "px", top: EY - ey + "px", transformOrigin: ex + "px " + ey + "px", transform: "rotate(" + a + "deg)" });
    el("svg:line", { x1: x, y1: ry, x2: x, y2: EY, stroke: "#c99a2e", "stroke-width": V ? 4.5 : 4, "stroke-linecap": "round" }, svg);
  }
  // Étiquette décrite dans le post : { texte, couleur, x, chute, angle } ; texte « logo » pour l'étiquette Ar.
  function etiquette(e, fond) {
    if (!e) return;
    const f = col(e.couleur ?? "laterite"), trou = col(fond);
    const h = e.taille ?? (e.texte === "logo" ? L.tag * 1.4 : L.tag);
    const n = e.texte === "logo"
      ? logo(h, { fill: f, ink: f === C.blanc ? C.laterite : C.blanc, hole: trou })
      : label(e.texte, h, { fill: f, ink: e.encre ? col(e.encre) : f === C.blanc ? col(fond === "blanc" ? "indigo" : fond) : f === C.raphia ? C.indigo : f === C.indigo ? C.raphia : C.blanc, hole: trou, stroke: f === C.blanc && (fond === "blanc" || fond === "photo") ? C.indigo : undefined });
    pendre(n, e.x ?? 700, e.chute ?? (V ? 110 : 120), e.angle ?? 9);
  }
  const texte = (cls, t, style) => el("div", { class: cls + " abs", html: html(t), style }, B);
  function photo(src, top = L.photoTop) {
    el("img", { src, class: "abs", style: { width: L.photoW + "px", left: L.photoL + "px", top: top + "px", maskImage: "linear-gradient(#0000,#000 12%,#000 88%,#0000)", webkitMaskImage: "linear-gradient(#0000,#000 12%,#000 88%,#0000)" } }, B);
  }
  function fond(k) {
    B.style.background = col(k);
    return { encre: ENCRE[k] ?? C.indigo, accent: ACCENT[k] ?? C.laterite };
  }

  const M = {
    // Grand titre sur fond de couleur, texte, ligne de pied facultative.
    titre() {
      const f = d.fond ?? "indigo", { encre, accent } = fond(f);
      ficelle(f);
      etiquette(d.etiquette ?? { texte: "logo", x: V ? 300 : 250, chute: V ? 90 : 70, angle: 14 }, f);
      const t = texte("d", d.titre, { left: L.X + "px", top: (d.y ?? (V ? 640 : 430)) + "px", width: larg + "px", fontSize: (d.taille ?? (V ? L.titre : L.titreGrand)) + "px", color: encre });
      let bas = t.offsetTop + t.offsetHeight;
      if (d.texte) {
        const x = texte("t", d.texte, { left: L.X + "px", top: bas + (V ? 60 : 70) + "px", width: larg + "px", fontSize: L.texte + "px", color: SOMBRE[f] && f !== "raphia" ? "rgba(255,255,255,.88)" : encre });
        bas = x.offsetTop + x.offsetHeight;
      }
      if (d.pied) texte("t", d.pied, { left: L.X + "px", ...(V ? { top: bas + 60 + "px" } : { bottom: "86px" }), width: larg + "px", fontSize: L.texte + "px", color: accent, borderTop: "3px solid " + accent, paddingTop: "26px" });
    },
    // Photo du produit en grand (capture de la personnalisation ou photo du catalogue), titre et prix.
    produit() {
      fond("photo");
      photo(IMG[d.image]);
      ficelle("photo");
      etiquette(d.etiquette, "photo");
      if (d.titre) texte("d", d.titre, { left: L.X + "px", top: L.haut + "px", width: (V ? larg : 620) + "px", fontSize: (V ? 100 : L.titre) + "px", color: C.indigo, zIndex: 1 });
      if (d.texte) texte("t", d.texte, { left: L.X + "px", ...(V ? { top: (d.titre ? 560 : 600) + "px" } : { bottom: "84px" }), width: larg + "px", fontSize: (V ? 50 : 38) + "px", color: C.indigo });
    },
    // Titre, grille de 2 × 2 images, puis étapes numérotées (une vraie séquence) ou un texte.
    grille() {
      const f = d.fond ?? "blanc", { encre, accent } = fond(f);
      ficelle(f);
      etiquette(d.etiquette, f);
      const t = texte("d", d.titre, { left: L.X + "px", top: L.haut + "px", width: larg + "px", fontSize: L.titre + "px", color: encre });
      const g = el("div", { class: "abs", style: { left: L.X + "px", top: t.offsetTop + t.offsetHeight + 40 + "px", width: W - 2 * L.X + "px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" } }, B);
      for (const k of d.images) {
        const c = el("div", { style: { height: "236px", overflow: "hidden", background: C.photo, position: "relative" } }, g);
        el("img", { src: IMG[k], style: { position: "absolute", width: "480px", left: "-52px", top: "-140px" } }, c);
      }
      const bas = el("div", { class: "abs", style: { left: L.X + "px", top: g.offsetTop + g.offsetHeight + 46 + "px", width: larg + "px", display: "flex", flexDirection: "column", gap: "22px" } }, B);
      (d.etapes ?? []).forEach((s, i) => {
        const r = el("div", { style: { display: "flex", alignItems: "baseline", gap: "22px" } }, bas);
        el("div", { class: "d", text: String(i + 1), style: { fontSize: "46px", color: accent, width: "28px", flex: "none" } }, r);
        el("div", { class: "t", text: s, style: { fontSize: "38px", color: encre } }, r);
      });
      if (d.texte) el("div", { class: "t", html: html(d.texte), style: { fontSize: "38px", color: encre } }, bas);
    },
    // Tableau de lignes [libellé, détail, valeur] : tarifs, horaires, contenances.
    tableau() {
      const f = d.fond ?? "laterite", { encre, accent } = fond(f);
      ficelle(f);
      etiquette(d.etiquette, f);
      const t = texte("d", d.titre, { left: L.X + "px", top: (V ? 520 : 300) + "px", width: larg + "px", fontSize: (V ? 120 : 118) + "px", color: encre });
      const trait = "2px solid " + (SOMBRE[f] && f !== "raphia" ? "rgba(255,255,255,.35)" : "rgba(31,37,71,.25)");
      const tb = el("div", { class: "abs", style: { left: L.X + "px", top: t.offsetTop + t.offsetHeight + 60 + "px", width: W - 2 * L.X - (V ? 60 : 0) + "px" } }, B);
      for (const [a, b, c] of d.lignes) {
        const r = el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "24px", padding: "24px 0", borderTop: trait } }, tb);
        const l = el("div", {}, r);
        el("div", { class: "t", text: a, style: { fontSize: "38px", color: encre } }, l);
        if (b) el("div", { class: "t", text: b, style: { fontSize: "30px", color: encre, opacity: ".8", marginTop: "4px" } }, l);
        el("div", { class: "d", text: c, style: { fontSize: "58px", color: accent, whiteSpace: "nowrap" } }, r);
      }
      if (d.pied) texte("t", d.pied, { left: L.X + "px", ...(V ? { top: tb.offsetTop + tb.offsetHeight + "px" } : { bottom: "84px" }), width: larg + "px", fontSize: L.petit + "px", color: encre, borderTop: trait, paddingTop: "28px" });
    },
    // Fin : logo, adresse du site, phrase.
    fin() {
      const f = d.fond ?? "raphia", { encre } = fond(f);
      ficelle(f);
      etiquette(d.etiquette, f);
      if (d.titre) texte("d", d.titre, { left: L.X + "px", top: (V ? 520 : 420) + "px", width: larg + "px", fontSize: (V ? 120 : 140) + "px", color: encre });
      if (d.texte) texte("t", d.texte, { left: L.X + "px", top: (V ? 820 : 730) + "px", width: (V ? larg : 820) + "px", fontSize: (V ? 46 : 42) + "px", color: encre });
      const pied = el("div", { class: "abs", style: { left: L.X + "px", ...(V ? { top: "1100px" } : { bottom: "92px" }), display: "flex", flexDirection: "column", gap: "26px" } }, B);
      const r = el("div", { style: { display: "flex", alignItems: "center", gap: "26px" } }, pied);
      const lg = logo(V ? 120 : 104, { fill: C.laterite, hole: col(f) });
      lg.style.position = "static";
      r.appendChild(lg);
      el("div", { class: "d", text: "alarobia", style: { fontSize: (V ? 136 : 118) + "px", color: encre, lineHeight: ".8", paddingBottom: "8px" } }, r);
      el("div", { class: "t", text: d.site ?? "alarobia-shop.netlify.app", style: { fontSize: (V ? 52 : 44) + "px", color: encre } }, pied);
    },
    // Vidéo : la tasse (ou l'objet) avec une consigne en haut, et le champ où l'on tape le prénom.
    objet() {
      fond("photo");
      photo(IMG[d.image]);
      if (d.legende) texte("d", d.legende, { left: L.X + "px", top: L.haut + "px", width: larg + "px", fontSize: "100px", color: C.indigo });
      if (d.champ !== undefined) {
        const f = el("div", { class: "abs", style: { left: L.X + "px", top: (d.legende ? 430 : 330) + "px", width: "780px", height: "120px", background: C.blanc, border: "4px solid " + C.indigo, display: "flex", alignItems: "center", padding: "0 34px" } }, B);
        el("span", { class: "d", text: d.champ || d.vide || "Un prénom, un mot…", style: { fontSize: "60px", color: d.champ ? C.indigo : "#8a8da0" } }, f);
        el("span", { style: { width: "5px", height: "68px", background: C.laterite, marginLeft: "6px" } }, f);
      }
    },
  };

  // Sous-titres incrustés (vidéo) : au-dessus de la zone de légende de l'appli, sur un bandeau lisible.
  function sousTitre(t) {
    if (!t) return;
    const b = el("div", { class: "t abs", text: t, style: { left: L.X - 20 + "px", width: W - 2 * L.X - 100 + "px", bottom: "440px", zIndex: 5, fontSize: "46px", lineHeight: "1.25", color: C.blanc, background: "rgba(31,37,71,.92)", padding: "18px 26px", textWrap: "balance" } }, B);
    return b;
  }

  Promise.all([document.fonts.load("800 20px D"), document.fonts.load("500 20px T")]).then(async () => {
    M[S.modele]();
    sousTitre(S.sousTitre);
    await Promise.all([...document.images].map((i) => i.decode()));
    window.__done = true;
  });
})();
