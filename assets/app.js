{
const WA = (window.LATITUD && window.LATITUD.WHATSAPP) || "584246883262"; // WhatsApp en formato internacional, sin + ni espacios
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// header + menú
const hd = document.querySelector("header");
const onScroll = () => hd.classList.toggle("solid", scrollY > 30);
addEventListener("scroll", onScroll, {passive:true}); onScroll();
const nav = document.querySelector("nav"), bg = document.querySelector(".burger");
bg?.addEventListener("click", () => { const o = nav.classList.toggle("open"); bg.setAttribute("aria-expanded", o); bg.textContent = o ? "✕" : "☰"; });
const here = location.pathname.split("/").pop() || "index.html";
document.querySelectorAll("nav a").forEach(a => { if (a.getAttribute("href") === here) a.classList.add("on"); });

// transición entre páginas
document.querySelectorAll('a[href*=".html"]').forEach(a => a.addEventListener("click", e => {
  if (e.metaKey || e.ctrlKey || reduce) return;
  e.preventDefault(); document.body.classList.add("leaving");
  setTimeout(() => location.href = a.getAttribute("href"), 320);
}));
addEventListener("pageshow", () => document.body.classList.remove("leaving"));

// aparición al hacer scroll
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), {threshold:.15});
document.querySelectorAll(".rv").forEach(el => io.observe(el));

// contadores
const fmt = n => {
  n = Math.floor(n);
  if (n >= 1e6) return "+" + (Math.floor(n / 1e5) / 10).toLocaleString("es-VE") + " M";
  if (n >= 1e3) return "+" + Math.floor(n / 1e3) + " mil";
  return String(n);
};
const co = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; co.unobserve(e.target);
  const end = +e.target.dataset.count, t0 = performance.now(), dur = 1600;
  if (reduce) { e.target.textContent = fmt(end); return; }
  const step = t => { const k = Math.min(1, (t - t0) / dur); e.target.textContent = fmt(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), {threshold:.6});
document.querySelectorAll("[data-count]").forEach(el => co.observe(el));

// parallax suave
const par = [...document.querySelectorAll("[data-par]")];
if (par.length && !reduce) {
  const pp = () => par.forEach(el => { const r = el.getBoundingClientRect(); const k = +el.dataset.par; el.style.transform = `translateY(${(r.top + r.height/2 - innerHeight/2) * k}px)`; });
  addEventListener("scroll", () => requestAnimationFrame(pp), {passive:true}); pp();
}

// inclinación 3D de las tarjetas
if (!reduce && matchMedia("(hover:hover)").matches) document.querySelectorAll(".tilt").forEach(c => {
  c.addEventListener("pointermove", e => { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `perspective(900px) rotateY(${x*8}deg) rotateX(${-y*8}deg)`; c.style.setProperty("--mx", (x+.5)*100+"%"); c.style.setProperty("--my", (y+.5)*100+"%"); });
  c.addEventListener("pointerleave", () => c.style.transform = "");
});

// ondas doradas del inicio
const cv = document.getElementById("waves");
if (cv) {
  const ctx = cv.getContext("2d"); let w, h, t = 0;
  const size = () => { const d = devicePixelRatio || 1; w = cv.clientWidth; h = cv.clientHeight; cv.width = w*d; cv.height = h*d; ctx.setTransform(d,0,0,d,0,0); };
  const ro = new ResizeObserver(size); ro.observe(cv);
  const draw = () => {
    ctx.clearRect(0,0,w,h);
    for (let i = 0; i < 9; i++) {
      const g = ctx.createLinearGradient(0,0,w,0);
      g.addColorStop(0,"rgba(138,100,32,0)"); g.addColorStop(.35,`rgba(246,220,143,${.12+i*.05})`); g.addColorStop(.7,`rgba(185,136,44,${.1+i*.04})`); g.addColorStop(1,"rgba(138,100,32,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 1 + i*.25; ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = h*.55 + Math.sin(x*.004 + t + i*.35) * (h*.12) + Math.sin(x*.011 - t*1.3 + i) * 14 - i*10;
        x ? ctx.lineTo(x,y) : ctx.moveTo(x,y);
      }
      ctx.stroke();
    }
    t += .008; if (!reduce) requestAnimationFrame(draw);
  };
  size(); draw();
}

// formulario de WhatsApp
const f = document.getElementById("f");
if (f) {
  const $ = id => document.getElementById(id);
  const map = {completa:"Producción completa por Lakrozo", emergente:"Promo Emergente por Alezio", adicional:"Servicio adicional por Alezio"};
  const q = map[location.hash.slice(1)];
  if (q) $("svc").value = q;
  const build = () => {
    const t = ["¡Hola Latitud Music Group! Quiero solicitar un servicio.", "",
      "• Nombre: " + ($("nom").value || "—"),
      "• Nombre artístico: " + ($("art").value || "—"),
      "• Servicio: " + $("svc").value,
      "• Ciudad / país: " + ($("ciu").value || "—"),
      "• Fecha deseada: " + ($("fec").value || "Por definir"),
      "• Proyecto: " + ($("msg").value || "—"), "",
      "¿Me pueden dar precio y disponibilidad?"].join("\n");
    $("pv").textContent = t;
    $("wa").href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(t);
  };
  f.addEventListener("input", build); f.addEventListener("change", build);
  f.addEventListener("submit", e => e.preventDefault());
  build();
}
document.querySelectorAll("[data-wa]").forEach(a => a.href = "https://wa.me/" + WA);
}
