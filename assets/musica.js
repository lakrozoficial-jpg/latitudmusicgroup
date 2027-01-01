{
// Reproductor de Spotify: se carga al acercarse a la sección y cambia con la lista
const box = document.getElementById("player"), full = document.getElementById("full"), trs = [...document.querySelectorAll(".tr")];
let blocked = false, started = false, cur = trs[0];
const note = () => { const p = document.createElement("p"); p.textContent = "El reproductor no se puede mostrar aquí. Ábrela con el botón de abajo."; return p; };
const load = () => {
  started = true;
  const img = box.querySelector("img"); img.src = cur.querySelector("img").getAttribute("src");
  box.querySelectorAll("iframe,p").forEach(n => n.remove());
  if (blocked) { box.append(note()); return; }
  const f = document.createElement("iframe");
  f.title = "Reproductor de Spotify: " + cur.dataset.t; f.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"; f.src = cur.dataset.embed;
  box.append(f);
};
trs.forEach(b => b.addEventListener("click", () => {
  cur = b; trs.forEach(x => x.setAttribute("aria-pressed", x === b));
  full.href = b.dataset.url; load();
  const r = box.getBoundingClientRect(); // en el teléfono, sube hasta el reproductor
  if (r.top < 80 || r.bottom > innerHeight) box.scrollIntoView({block: "center"});
}));
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); if (!started) load(); } }, {rootMargin: "300px"}).observe(box);

// Reels de Instagram: la portada se cambia por el Reel al tocarla (uno a la vez)
let open = null;
const close = () => { if (!open) return; open.emb.replaceWith(open.btn); open = null; };
const showReel = btn => {
  close();
  const w = btn.offsetWidth, h = btn.offsetHeight, emb = document.createElement("div");
  emb.className = "emb"; emb.style.height = Math.max(h, Math.round(w * 1.25) + 190) + "px";
  const url = "https://www.instagram.com/reel/" + btn.dataset.code + "/";
  open = {btn, emb, url}; btn.replaceWith(emb);
  if (blocked) return noReel();
  const f = document.createElement("iframe");
  f.title = btn.getAttribute("aria-label"); f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"; f.allowFullscreen = true; f.src = url + "embed/";
  emb.append(f); open.frame = f;
};
const noReel = () => {
  if (!open) return; const {emb, btn, url} = open;
  emb.style.height = ""; emb.style.aspectRatio = "500/756"; emb.className = "emb no"; emb.textContent = "";
  const p = document.createElement("p"); p.textContent = "El Reel no se puede mostrar aquí.";
  const a = document.createElement("a"); a.className = "btn sm"; a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Verlo en Instagram";
  emb.append(p, a);
};
document.querySelectorAll(".reel>button").forEach(b => b.addEventListener("click", () => showReel(b)));
// Instagram avisa la altura real del Reel
addEventListener("message", e => {
  if (e.origin !== "https://www.instagram.com" || !open || !open.frame || e.source !== open.frame.contentWindow) return;
  try { const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data, h = d && d.type === "MEASURE" && d.details && +d.details.height; if (h > 200 && h < 1400) open.emb.style.height = Math.ceil(h) + "px"; } catch {}
});
// si el sitio donde se abre la página no permite reproductores, deja los enlaces
document.addEventListener("securitypolicyviolation", e => {
  if (!/frame|child/.test(e.effectiveDirective) || blocked) return;
  blocked = true; if (started) load(); if (open) noReel();
});
// "Ver adelanto": baja al Reel y lo abre
document.querySelectorAll("[data-reel]").forEach(a => a.addEventListener("click", e => {
  const card = document.getElementById("reel-" + a.dataset.reel); if (!card) return; e.preventDefault();
  card.scrollIntoView({block: "center", inline: "center"}); const b = card.querySelector(":scope>button"); if (b) showReel(b);
}));

// cuenta regresiva (solo cuando el estreno tiene fecha)
document.querySelectorAll(".cd[data-fecha]").forEach(c => {
  const end = Date.parse(c.dataset.fecha), parts = ["días", "horas", "min", "seg"].map(t => { const d = document.createElement("div"), b = document.createElement("b"), s = document.createElement("small"); s.textContent = t; d.append(b, s); c.append(d); return b; });
  const tick = () => { const s = Math.max(0, Math.floor((end - Date.now()) / 1000)); if (!s) { c.textContent = "Ya disponible"; clearInterval(id); return; }
    [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((n, i) => parts[i].textContent = i ? String(n).padStart(2, "0") : n); };
  const id = setInterval(tick, 1000); tick();
});
}
