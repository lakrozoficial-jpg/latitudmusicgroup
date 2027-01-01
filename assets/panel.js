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
  const c = {pendiente:0, aprobada:0, rechazada:0}; pautas.forEach(p => c[p.estado]++);
  for (const b of document.querySelectorAll("[data-tab]")) { b.classList.toggle("on", b.dataset.tab === tab); b.querySelector("i").textContent = c[b.dataset.tab]; }
  $("k-pend").textContent = c.pendiente;
  $("k-prox").textContent = pautas.filter(p => p.estado === "aprobada" && p.fecha >= hoyS).length;
  $("k-mes").textContent = pautas.filter(p => p.estado === "aprobada" && p.fecha.slice(0,7) === hoyS.slice(0,7)).length;

  const list = pautas.filter(p => p.estado === tab);
  $("lista").innerHTML = list.length ? list.map(p => {
    const choque = p.estado === "pendiente" && pautas.some(o => o.id !== p.id && o.estado === "aprobada" && o.fecha === p.fecha && o.hora === p.hora);
    const bloq = bloqueos.some(b => b.fecha === p.fecha && (!b.hora || b.hora === p.hora));
    return `<article class="row" data-id="${esc(p.id)}">
      <div class="when"><b>${esc(parse(p.fecha).getDate())}</b><span>${esc(MESES[parse(p.fecha).getMonth()].slice(0,3))}</span><em>${esc(p.hora)}</em></div>
      <div class="who"><h3>${esc(p.nombre)}${p.artista ? ` <small>· ${esc(p.artista)}</small>` : ""}</h3>
        <p>${esc(p.servicio)} · ${esc(largo(p.fecha))}${p.ciudad ? ` · ${esc(p.ciudad)}` : ""}</p>
        <p>📞 ${esc(p.telefono)}</p>
        ${p.mensaje ? `<p class="n">${esc(p.mensaje)}</p>` : ""}
        ${p.nota ? `<p class="nota">Nota: ${esc(p.nota)}</p>` : ""}
        ${choque ? `<p class="warn">Ya hay una pauta aprobada a esta hora.</p>` : ""}
        ${bloq ? `<p class="warn">Ese horario está bloqueado.</p>` : ""}</div>
      <div class="acts">
        ${p.estado === "pendiente"
          ? `<button class="btn sm" data-a="aprobada">Aprobar</button><button class="btn sm ghost" data-a="rechazada">Rechazar</button>`
          : `<button class="btn sm ghost" data-a="pendiente">Volver a pendiente</button>`}
        ${p.estado !== "pendiente" && tel(p.telefono) ? `<a class="btn sm" target="_blank" rel="noopener" href="${aviso_wa(p)}">Avisar por WhatsApp</a>` : ""}
        <button class="link" data-a="nota">Nota</button>
        <button class="link danger" data-a="borrar">Borrar</button>
      </div></article>`;
  }).join("") : `<p class="empty">No hay pautas ${tab === "pendiente" ? "pendientes" : tab === "aprobada" ? "aprobadas" : "rechazadas"}.</p>`;
  calendario(); listaBloqueos();
}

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
  b.disabled = true;
  const { error } = await sb.from("solicitudes").update({ estado: a, actualizado: new Date().toISOString() }).eq("id", id);
  if (error) { b.disabled = false; return aviso(error.code === "23505" ? "Ese horario ya tiene una pauta aprobada." : "No se pudo guardar."); }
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
    h += `<div class="cd ${s === hoyS ? "today" : ""} ${bl ? "bl" : ""}" title="${esc(largo(s))}"><b>${d}</b>${ap ? `<i class="ap">${ap}</i>` : ""}${pe ? `<i class="pe">${pe}</i>` : ""}</div>`;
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
$("nh").innerHTML = HORAS.map(h => `<option>${h}</option>`).join("");
$("nf").value = ymd(new Date());
$("nueva").addEventListener("submit", async e => {
  e.preventDefault();
  const { error } = await sb.from("solicitudes").insert({
    nombre: $("nn").value.trim(), artista: $("na").value.trim() || null, telefono: $("nt").value.trim(),
    servicio: $("ns").value, fecha: $("nf").value, hora: $("nh").value, mensaje: $("nm").value.trim() || null
  });
  if (error) return aviso("Revisa los datos: nombre, teléfono con código de país y una fecha desde hoy.");
  e.target.reset(); $("nf").value = ymd(new Date()); tab = "pendiente"; aviso("Pauta agregada como pendiente."); cargar();
});

sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") show("v-login"); if (ev === "SIGNED_IN" && $("v-app").hidden) entrar(); });
entrar();
}
