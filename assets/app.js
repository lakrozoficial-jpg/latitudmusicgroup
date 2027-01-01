{
const WA = (window.LATITUD && window.LATITUD.WHATSAPP) || "584246883262"; // WhatsApp en formato internacional, sin + ni espacios
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// cabecera sólida al hacer scroll
const hd = document.querySelector(".hd");
const onScroll = () => hd && hd.classList.toggle("solid", scrollY > 24);
addEventListener("scroll", onScroll, {passive:true}); onScroll();

// menú del teléfono
const nav = document.getElementById("nav"), burger = document.querySelector(".burger");
const setMenu = open => { nav.classList.toggle("open", open); burger.setAttribute("aria-expanded", open); burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú"); };
burger?.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
addEventListener("keydown", e => { if (e.key === "Escape" && nav?.classList.contains("open")) { setMenu(false); burger.focus(); } });
nav?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));

// página actual en el menú
const here = location.pathname.split("/").pop() || "index.html";
document.querySelectorAll(".nav a").forEach(a => { if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page"); });

// enlaces de WhatsApp
document.querySelectorAll("[data-wa]").forEach(a => a.href = "https://wa.me/" + WA);

// nombre de cada artista letra por letra
if (!reduce) document.querySelectorAll(".slide .cap h2").forEach(h => {
  const t = h.textContent; let i = 0; h.textContent = ""; h.setAttribute("aria-label", t); h.classList.add("split");
  t.split(" ").forEach((w, k) => { if (k) h.append(" "); const ws = document.createElement("span"); ws.className = "w"; ws.setAttribute("aria-hidden", "true");
    for (const ch of w) { const c = document.createElement("span"); c.className = "c"; c.style.setProperty("--i", i++); c.textContent = ch; ws.append(c); } h.append(ws); });
});

// aparición al hacer scroll: solo lo que aún no se ve, y una sola vez
if (!reduce && "IntersectionObserver" in window && Element.prototype.animate) {
  const E = "cubic-bezier(0.23,1,0.32,1)";
  const WIPE = ".ra .im,.feat>img,.artist .ph,.est,.reel>button";
  const UP = ".shead,.intro h2,.intro .big,.areas>div,.ra h3,.ra p,.feat h3,.figs,.rlist li,.goldband h2,.goldband p,.gsv li,.steps>div,.contact h2,.card,.xhead,.xlist li,.policy,.artist h2,.nums,.bio,.soc,.plat,.rels li,.flow>div,.now,.trs li,.cap2,.ft .grid>div";
  // números que suben hasta su valor
  const count = b => {
    const m = b.textContent.match(/^(\D*)(\d+(?:,\d+)?)(.*)$/); if (!m) return;
    const end = parseFloat(m[2].replace(",", ".")), dec = m[2].includes(",") ? 1 : 0, t0 = performance.now();
    const f = t => { const k = Math.min(1, (t - t0) / 1100), v = end * (1 - Math.pow(1 - k, 4)); b.textContent = m[1] + v.toFixed(dec).replace(".", ",") + m[3]; if (k < 1) requestAnimationFrame(f); else b.textContent = m[0]; };
    requestAnimationFrame(f);
  };
  const io = new IntersectionObserver(es => {
    let n = 0;
    es.forEach(e => {
      if (!e.isIntersecting) return; const el = e.target, delay = Math.min(n++ * 65, 330); io.unobserve(el); el.classList.remove("pre");
      if (el.matches(WIPE)) el.animate([{clipPath: "inset(100% 0 0 0 round 12px)"}, {clipPath: "inset(0 0 0 0 round 12px)"}], {duration: 900, delay, easing: E, fill: "backwards"});
      else el.animate([{opacity: 0, translate: "0 30px"}, {opacity: 1, translate: "0 0"}], {duration: 750, delay, easing: E, fill: "backwards"});
      if (el.matches(".figs,.nums")) el.querySelectorAll("b").forEach(count);
    });
  }, {threshold: .08});
  document.querySelectorAll(WIPE + "," + UP).forEach(el => { if (el.getBoundingClientRect().top > innerHeight * .92) { el.classList.add("pre"); io.observe(el); } });
}

// carrusel de artistas del inicio
const hero = document.querySelector(".hero");
if (hero) {
  const slides = [...hero.querySelectorAll(".slide")], tabs = [...hero.querySelectorAll(".htab")];
  let i = 0;
  const go = n => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => { const on = k === i; s.classList.toggle("on", on); s.setAttribute("aria-hidden", !on); s.inert = !on; });
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === i); t.classList.remove("run"); });
    if (!reduce) { void tabs[i].offsetWidth; tabs[i].classList.add("run"); }
  };
  tabs.forEach((t, k) => t.addEventListener("click", () => go(k)));
  // la barra de progreso marca el tiempo: al terminar, pasa al siguiente
  tabs.forEach(t => t.querySelector("i").addEventListener("animationend", () => go(i + 1)));
  // pausa mientras el cursor o el foco están en el carrusel
  const pause = p => hero.classList.toggle("paused", p);
  hero.addEventListener("pointerenter", e => e.pointerType === "mouse" && pause(true));
  hero.addEventListener("pointerleave", () => pause(false));
  hero.addEventListener("focusin", () => pause(true));
  hero.addEventListener("focusout", e => { if (!hero.contains(e.relatedTarget)) pause(false); });
  document.addEventListener("visibilitychange", () => pause(document.hidden));
  hero.addEventListener("keydown", e => { if (e.target.closest(".htabs") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { go(i + (e.key === "ArrowRight" ? 1 : -1)); tabs[i].focus(); } });
  go(0);
}
}
