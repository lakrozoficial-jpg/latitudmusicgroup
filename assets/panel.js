cfg: {
const C = window.LATITUD, HORAS = C.HORAS;
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const DIAS = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const largo = s => { const d = parse(s); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const tel = s => String(s || "").replace(/\D/g, "");
const show = v => { for (const id of ["v-config","v-login","v-no","v-app"]) $(id).hidden = id !== v; };

if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !window.supabase) { show("v-config"); break cfg; }
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);

// productor de cada servicio (todos comparten el mismo estudio)
const PROD = {lak:"Lakrozo", ale:"Alezio", bra:"Chris Bratt", otr:"Asesoría / Otros"};
const prod = s => /Lakrozo/.test(s) ? "lak" : /Chris Bratt/.test(s) ? "bra" : /Alezio|^Promo Emergente$/.test(s) ? "ale" : "otr";
const mas = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const lunes = s => mas(s, -((parse(s).getDay() + 6) % 7));
// qué hay en una hora del estudio: pauta aprobada, bloqueo o null si está libre
const enHora = (f, h, menos) => { const p = pautas.find(x => x.id !== menos && x.estado === "aprobada" && x.fecha === f && x.hora === h); if (p) return {p};
  const b = bloqueos.find(x => x.fecha === f && (!x.hora || x.hora === h)); return b ? {b} : null; };
const opciones = (f, menos, sel) => HORAS.map(h => { const o = enHora(f, h, menos); return `<option value="${h}" ${o ? "disabled" : ""} ${h === sel && !o ? "selected" : ""}>${h}${o ? (o.p ? " · ocupado: " + esc(PROD[prod(o.p.servicio)]) : " · bloqueado") : ""}</option>`; }).join("");
let dia = ymd(new Date()), filtro = "";

let pautas = [], bloqueos = [], tab = "pendiente", mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

// ---------- sesión ----------
$("login").addEventListener("submit", async e => {
  e.preventDefault(); $("lmsg").textContent = "";
  if (!$("lpass").value) { $("lmsg").textContent = "Escribe tu contraseña o usa el enlace al correo."; return; }
  $("lbtn").disabled = true;
  const { error } = await sb.auth.signInWithPassword({ email: $("lemail").value.trim().toLowerCase(), password: $("lpass").value });
  $("lbtn").disabled = false; $("lpass").value = "";
  if (error) { $("lmsg").textContent = "Correo o contraseña incorrectos."; return; }
  entrar();
});
$("lmagic").addEventListener("click", async () => {
  const email = $("lemail").value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $("lmsg").textContent = "Escribe tu correo del equipo."; return; }
  $("lmagic").disabled = true;
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
  $("lmagic").disabled = false;
  $("lmsg").textContent = error ? "No se pudo enviar el enlace. Revisa el correo o espera un minuto." : "Listo: revisa tu correo y abre el enlace para entrar.";
});
for (const b of document.querySelectorAll("[data-salir]")) b.addEventListener("click", async () => { await sb.auth.signOut(); show("v-login"); });

async function entrar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { show("v-login"); return; }
  const { data: ok } = await sb.rpc("es_equipo");
  if (!ok) { show("v-no"); $("nomail").textContent = session.user.email; return; }
  $("quien").textContent = session.user.email;
  show("v-app"); cargar();
}

// ---------- datos ----------
async function cargar() {
  const [a, b] = await Promise.all([
    sb.from("solicitudes").select("*").order("fecha").order("hora"),
    sb.from("bloqueos").select("*").order("fecha")
  ]);
  if (a.error || b.error) { aviso("No se pudieron cargar los datos. Revisa tu conexión."); return; }
  pautas = a.data; bloqueos = b.data; render();
}
setInterval(() => { if (!$("v-app").hidden && document.visibilityState === "visible") cargar(); }, 60000);
$("recargar").addEventListener("click", cargar);
function aviso(t) { const el = $("aviso"); el.textContent = t; el.classList.add("on"); clearTimeout(aviso.t); aviso.t = setTimeout(() => el.classList.remove("on"), 5000); }

// ---------- vista ----------
function render() {
  const hoyS = ymd(new Date());
  const vis = pautas.filter(p => !filtro || prod(p.servicio) === filtro);
  $("prods").innerHTML = [["", "Todos"], ...Object.entries(PROD)].map(([k, t]) => `<button type="button" data-p="${k}" aria-pressed="${k === filtro}" class="${k ? "p-" + k : ""}">${t}</button>`).join("");
  const c = {pendiente:0, aprobada:0, rechazada:0}; vis.forEach(p => c[p.estado]++);
  for (const b of document.querySelectorAll("[data-tab]")) { b.classList.toggle("on", b.dataset.tab === tab); b.querySelector("i").textContent = c[b.dataset.tab]; }
  $("k-pend").textContent = pautas.filter(p => p.estado === "pendiente").length;
  $("k-prox").textContent = pautas.filter(p => p.estado === "aprobada" && p.fecha >= hoyS).length;
  $("k-mes").textContent = pautas.filter(p => p.estado === "aprobada" && p.fecha.slice(0,7) === hoyS.slice(0,7)).length;

  const list = vis.filter(p => p.estado === tab);
  $("lista").innerHTML = list.length ? list.map(p => {
    const oc = p.estado === "rechazada" ? null : enHora(p.fecha, p.hora, p.id), k = prod(p.servicio);
    const otras = p.estado === "pendiente" && !oc ? pautas.filter(o => o.id !== p.id && o.estado === "pendiente" && o.fecha === p.fecha && o.hora === p.hora) : [];
    return `<article class="row" data-id="${esc(p.id)}">
      <div class="when"><b>${esc(parse(p.fecha).getDate())}</b><span>${esc(MESES[parse(p.fecha).getMonth()].slice(0,3))}</span><em>${esc(p.hora)}</em></div>
      <div class="who"><h3>${esc(p.nombre)}${p.artista ? ` <small>· ${esc(p.artista)}</small>` : ""}</h3>
        <p><span class="pt p-${k}">${PROD[k]}</span></p>
        <p>${esc(p.servicio)} · ${esc(largo(p.fecha))}${p.ciudad ? ` · ${esc(p.ciudad)}` : ""}</p>
        <p>📞 ${esc(p.telefono)}</p>
        ${p.mensaje ? `<p class="n">${esc(p.mensaje)}</p>` : ""}
        ${p.nota ? `<p class="nota">Nota: ${esc(p.nota)}</p>` : ""}
        ${oc ? `<p class="warn">${oc.p ? `Choca con ${esc(oc.p.nombre)} (${esc(PROD[prod(oc.p.servicio)])}): el estudio ya está ocupado a las ${esc(p.hora)}. Muévela a otra hora.` : "El estudio está bloqueado a esa hora. Muévela a otra hora."}</p>` : ""}
        ${otras.length ? `<p class="ojo">También piden esta hora: ${otras.map(o => `${esc(o.nombre)} (${esc(PROD[prod(o.servicio)])})`).join(", ")}. Solo se puede aprobar una.</p>` : ""}</div>
      <div class="acts">
        ${p.estado === "pendiente"
          ? `<button class="btn sm" data-a="aprobada" ${oc ? "disabled" : ""}>Aprobar</button><button class="btn sm ghost" data-a="rechazada">Rechazar</button>`
          : `<button class="btn sm ghost" data-a="pendiente">Volver a pendiente</button>`}
        ${p.estado !== "pendiente" && tel(p.telefono) ? `<a class="btn sm" target="_blank" rel="noopener" href="${aviso_wa(p)}">Avisar por WhatsApp</a>` : ""}
        ${p.estado !== "rechazada" ? `<button class="${oc ? "btn sm" : "link"}" data-a="mover">Mover horario</button>` : ""}
        <button class="link" data-a="nota">Nota</button>
        <button class="link danger" data-a="borrar">Borrar</button>
      </div></article>`;
  }).join("") : `<p class="empty">No hay pautas ${tab === "pendiente" ? "pendientes" : tab === "aprobada" ? "aprobadas" : "rechazadas"}.</p>`;
  calendario(); listaBloqueos(); agenda(); horasNueva();
}

// ---------- agenda del estudio ----------
function agenda() {
  const ini = lunes(dia), fin = mas(ini, 6), hoyS = ymd(new Date()), a = parse(ini), z = parse(fin);
  $("srango").textContent = `${a.getDate()} ${MESES[a.getMonth()].slice(0,3)} – ${z.getDate()} ${MESES[z.getMonth()].slice(0,3)}`;
  $("sem").innerHTML = [0,1,2,3,4,5,6].map(n => { const f = mas(ini, n), d = parse(f);
    const marcas = HORAS.map(h => { const o = enHora(f, h); return `<i class="${o ? (o.p ? "p-" + prod(o.p.servicio) : "blq") : ""}"></i>`; }).join("");
    const pe = pautas.filter(p => p.fecha === f && p.estado === "pendiente").length;
    return `<button type="button" data-f="${f}" aria-pressed="${f === dia}" class="${f === hoyS ? "hoy" : ""}" aria-label="${esc(largo(f))}${pe ? `, ${pe} pendientes` : ""}"><small>${DIAS[d.getDay()].slice(0,3)}</small><b>${d.getDate()}</b><span class="mk">${marcas}</span>${pe ? `<em>${pe}</em>` : ""}</button>`; }).join("");
  $("dtit").textContent = largo(dia).replace(/^./, c => c.toUpperCase());
  $("dia").innerHTML = HORAS.map(h => { const o = enHora(dia, h), pe = pautas.filter(p => p.fecha === dia && p.hora === h && p.estado === "pendiente");
    const pen = pe.length ? `<small class="ojo">${pe.length === 1 ? "1 pendiente" : pe.length + " pendientes"}: ${pe.map(p => esc(p.nombre) + " (" + esc(PROD[prod(p.servicio)]) + ")").join(", ")}</small>` : "";
    return o && o.p ? `<div class="hr p-${prod(o.p.servicio)}"><b>${h}</b><span><strong>${esc(PROD[prod(o.p.servicio)])}</strong>${esc(o.p.nombre)}${o.p.artista ? " · " + esc(o.p.artista) : ""}${pen}</span></div>`
      : o ? `<div class="hr blq"><b>${h}</b><span><strong>Bloqueado</strong>${esc(o.b.motivo || "")}${pen}</span></div>`
      : `<div class="hr libre"><b>${h}</b><span><strong>Libre</strong>${pen}</span></div>`; }).join("");
}
$("sem").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { dia = b.dataset.f; agenda(); } });
$("sprev").addEventListener("click", () => { dia = mas(dia, -7); agenda(); });
$("snext").addEventListener("click", () => { dia = mas(dia, 7); agenda(); });
$("prods").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b) { filtro = b.dataset.p; render(); } });
$("cdias").addEventListener("click", e => { const c = e.target.closest("[data-f]"); if (c) { dia = c.dataset.f; agenda(); document.querySelector(".agenda").scrollIntoView({block: "start"}); } });
function horasNueva() { const s = $("nh").value; $("nh").innerHTML = opciones($("nf").value || ymd(new Date()), null, s); }
$("nf").addEventListener("change", horasNueva);

function aviso_wa(p) {
  const base = `Hola ${p.nombre}, te escribimos de Latitud Music Group sobre tu pauta de ${p.servicio} el ${largo(p.fecha)} a las ${p.hora}.`;
  const m = p.estado === "aprobada"
    ? `${base}\n\n✅ Tu pauta fue *APROBADA*. Para confirmarla se requiere el 50% del pago por adelantado. ¡Te esperamos!`
    : `${base}\n\n❌ Esta vez tu pauta *no fue aprobada*.${p.nota ? " " + p.nota : ""} Escríbenos y buscamos otra fecha.`;
  return `https://wa.me/${tel(p.telefono)}?text=${encodeURIComponent(m)}`;
}

for (const b of document.querySelectorAll("[data-tab]")) b.addEventListener("click", () => { tab = b.dataset.tab; render(); });

$("lista").addEventListener("click", async e => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const id = b.closest("[data-id]").dataset.id, p = pautas.find(x => x.id === id), a = b.dataset.a;
  if (a === "borrar") {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "¿Borrar de verdad?"; return; }
    const { error } = await sb.from("solicitudes").delete().eq("id", id);
    if (error) return aviso("No se pudo borrar."); return cargar();
  }
  if (a === "nota") {
    const box = b.closest(".row").querySelector(".notabox");
    if (box) return box.remove();
    const f = document.createElement("form"); f.className = "notabox";
    f.innerHTML = `<input maxlength="500" placeholder="Nota interna o motivo (se incluye en el aviso de no aprobada)"><button class="btn sm">Guardar nota</button>`;
    f.querySelector("input").value = p.nota || "";
    f.addEventListener("submit", async ev => { ev.preventDefault();
      const { error } = await sb.from("solicitudes").update({ nota: f.querySelector("input").value.trim() || null, actualizado: new Date().toISOString() }).eq("id", id);
      if (error) return aviso("No se pudo guardar la nota."); cargar(); });
    b.closest(".row").querySelector(".who").append(f); f.querySelector("input").focus(); return;
  }
  if (a === "mover") {
    const box = b.closest(".row").querySelector(".mover");
    if (box) return box.remove();
    const f = document.createElement("form"); f.className = "mover";
    f.innerHTML = `<label>Nueva fecha<input type="date" required></label><label>Hora libre<select required></select></label><button class="btn sm">Guardar horario</button>`;
    const d = f.querySelector("input"), h = f.querySelector("select"), put = () => { h.innerHTML = opciones(d.value, p.id, p.hora); const libre = [...h.options].some(o => !o.disabled); f.querySelector("button").disabled = !libre; if (!libre) h.innerHTML = "<option>Día lleno</option>"; };
    d.value = p.fecha; d.min = ymd(new Date()); put(); d.addEventListener("change", put);
    f.addEventListener("submit", async ev => { ev.preventDefault();
      const { error } = await sb.from("solicitudes").update({ fecha: d.value, hora: h.value, actualizado: new Date().toISOString() }).eq("id", id);
      if (error) return aviso(error.code === "23505" ? "Ese horario ya está ocupado en el estudio." : /Ese horario/.test(error.message || "") ? error.message : "No se pudo mover.");
      dia = d.value; aviso("Horario cambiado. Avísale al cliente por WhatsApp."); cargar(); });
    b.closest(".row").querySelector(".who").append(f); d.focus(); return;
  }
  b.disabled = true;
  const { error } = await sb.from("solicitudes").update({ estado: a, actualizado: new Date().toISOString() }).eq("id", id);
  if (error) { b.disabled = false; return aviso(error.code === "23505" ? "Ese horario ya tiene una pauta aprobada." : /Ese horario/.test(error.message || "") ? error.message : "No se pudo guardar."); }
  if (a !== "pendiente") tab = a;
  aviso(a === "aprobada" ? "Pauta aprobada. Avísale al cliente por WhatsApp." : a === "rechazada" ? "Pauta no aprobada. Avísale al cliente por WhatsApp." : "Volvió a pendientes.");
  cargar();
});

// ---------- calendario del mes ----------
function calendario() {
  $("cmes").textContent = `${MESES[mes.getMonth()]} ${mes.getFullYear()}`;
  const first = (mes.getDay() + 6) % 7, dias = new Date(mes.getFullYear(), mes.getMonth()+1, 0).getDate(), hoyS = ymd(new Date());
  let h = "";
  for (let i = 0; i < first; i++) h += "<span></span>";
  for (let d = 1; d <= dias; d++) {
    const s = ymd(new Date(mes.getFullYear(), mes.getMonth(), d));
    const ap = pautas.filter(p => p.fecha === s && p.estado === "aprobada").length;
    const pe = pautas.filter(p => p.fecha === s && p.estado === "pendiente").length;
    const bl = bloqueos.some(b => b.fecha === s && !b.hora);
    h += `<div data-f="${s}" class="cd ${s === hoyS ? "today" : ""} ${bl ? "bl" : ""}" title="${esc(largo(s))}"><b>${d}</b>${ap ? `<i class="ap">${ap}</i>` : ""}${pe ? `<i class="pe">${pe}</i>` : ""}</div>`;
  }
  $("cdias").innerHTML = h;
}
$("cprev").addEventListener("click", () => { mes = new Date(mes.getFullYear(), mes.getMonth()-1, 1); calendario(); });
$("cnext").addEventListener("click", () => { mes = new Date(mes.getFullYear(), mes.getMonth()+1, 1); calendario(); });

// ---------- bloqueos ----------
$("bh").innerHTML = `<option value="">Todo el día</option>` + HORAS.map(h => `<option>${h}</option>`).join("");
$("bf").value = ymd(new Date());
$("bloquear").addEventListener("submit", async e => {
  e.preventDefault();
  const ya = pautas.filter(p => p.estado === "aprobada" && p.fecha === $("bf").value && (!$("bh").value || p.hora === $("bh").value));
  if (ya.length) return aviso(`No se puede bloquear: ${ya.map(p => `${p.nombre} (${PROD[prod(p.servicio)]}) a las ${p.hora}`).join(", ")}. Mueve esa pauta primero.`);
  const { error } = await sb.from("bloqueos").insert({ fecha: $("bf").value, hora: $("bh").value || null, motivo: $("bm").value.trim() || null });
  if (error) return aviso("No se pudo bloquear."); $("bm").value = ""; aviso("Horario bloqueado: ya no aparece disponible en la web."); cargar();
});
function listaBloqueos() {
  const hoyS = ymd(new Date()), fut = bloqueos.filter(b => b.fecha >= hoyS);
  $("blista").innerHTML = fut.length ? fut.map(b => `<li data-b="${esc(b.id)}"><span>${esc(largo(b.fecha))} · ${b.hora ? esc(b.hora) : "todo el día"}${b.motivo ? ` · ${esc(b.motivo)}` : ""}</span><button class="link danger">Quitar</button></li>`).join("") : `<li class="empty">Sin bloqueos.</li>`;
}
$("blista").addEventListener("click", async e => {
  const li = e.target.closest("[data-b]"); if (!li || !e.target.closest("button")) return;
  const { error } = await sb.from("bloqueos").delete().eq("id", li.dataset.b);
  if (error) return aviso("No se pudo quitar."); cargar();
});

// ---------- nueva pauta manual ----------
$("nf").value = ymd(new Date());
$("nueva").addEventListener("submit", async e => {
  e.preventDefault();
  const { error } = await sb.from("solicitudes").insert({
    nombre: $("nn").value.trim(), artista: $("na").value.trim() || null, telefono: $("nt").value.trim(),
    servicio: $("ns").value, fecha: $("nf").value, hora: $("nh").value, mensaje: $("nm").value.trim() || null
  });
  if (error) return aviso(/Ese horario/.test(error.message || "") ? error.message : "Revisa los datos: nombre, teléfono con código de país y una fecha desde hoy.");
  e.target.reset(); $("nf").value = ymd(new Date()); tab = "pendiente"; aviso("Pauta agregada como pendiente."); cargar();
});

sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") show("v-login"); if (ev === "SIGNED_IN" && $("v-app").hidden) entrar(); });
entrar();
}
