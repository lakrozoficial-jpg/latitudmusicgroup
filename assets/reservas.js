{
const C = window.LATITUD, HORAS = C.HORAS;
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const DIAS = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
const $ = id => document.getElementById(id);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const largo = s => { const d = parse(s); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const sb = (C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase) ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {auth: {persistSession: false}}) : null;

const hoy = new Date(); hoy.setHours(0,0,0,0);
let mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1), sel = null, hora = null, ocupados = new Set();
const ocupado = (f, h) => ocupados.has(f + "_*") || ocupados.has(f + "_" + h);

async function cargarOcupados() {
  if (!sb) return;
  const desde = ymd(new Date(mes.getFullYear(), mes.getMonth(), 1));
  const hasta = ymd(new Date(mes.getFullYear(), mes.getMonth() + 1, 0));
  const { data, error } = await sb.rpc("horarios_ocupados", { desde, hasta });
  if (!error && data) { ocupados = new Set(data.map(r => r.fecha + "_" + r.hora)); render(); }
}

function render() {
  $("mes").textContent = `${MESES[mes.getMonth()]} ${mes.getFullYear()}`;
  $("prev").disabled = mes <= new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const first = (mes.getDay() + 6) % 7, dias = new Date(mes.getFullYear(), mes.getMonth()+1, 0).getDate();
  let h = "";
  for (let i = 0; i < first; i++) h += "<span></span>";
  for (let d = 1; d <= dias; d++) {
    const dt = new Date(mes.getFullYear(), mes.getMonth(), d), s = ymd(dt);
    const lleno = HORAS.every(x => ocupado(s, x)), pasado = dt <= hoy;
    h += `<button type="button" data-d="${s}" class="${s===sel?"on":""}" ${pasado||lleno?"disabled":""} aria-label="${largo(s)}${lleno?", sin cupos":""}">${d}</button>`;
  }
  $("dias").innerHTML = h;
  $("slots").innerHTML = !sel ? `<p class="hint">Elige un día para ver los horarios.</p>` : HORAS.map(x => {
    const oc = ocupado(sel, x);
    return `<button type="button" data-h="${x}" class="${x===hora?"on":""}" ${oc?"disabled":""}>${x}<small>${oc?"Ocupado":"2 horas"}</small></button>`;
  }).join("");
  resumen();
}
function resumen() {
  const r = $("resumen"); r.textContent = "";
  if (!sel) { r.textContent = "Aún no eliges fecha"; return; }
  const b = document.createElement("b"); b.textContent = largo(sel).replace(/^./, c => c.toUpperCase());
  r.append(b, hora ? ` · ${hora}` : " · elige la hora");
}

$("dias").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (!b) return; sel = b.dataset.d; hora = null; render(); });
$("slots").addEventListener("click", e => { const b = e.target.closest("[data-h]"); if (!b) return; hora = b.dataset.h; render(); });
$("prev").addEventListener("click", () => { mes = new Date(mes.getFullYear(), mes.getMonth()-1, 1); render(); cargarOcupados(); });
$("next").addEventListener("click", () => { mes = new Date(mes.getFullYear(), mes.getMonth()+1, 1); render(); cargarOcupados(); });

const map = {completa:"Producción completa por Lakrozo", emergente:"Promo Emergente por Alezio", bratt:"Promo Emergente por Chris Bratt", adicional:"Asesoría / Otros"};
if (map[location.hash.slice(1)]) $("svc").value = map[location.hash.slice(1)];

const val = id => $(id).value.trim();
function mensajeWA() {
  return ["*SOLICITUD DE PAUTA* (pendiente de aprobación)", "",
    "• Nombre: " + (val("nom") || "—"), "• Nombre artístico: " + (val("art") || "—"),
    "• Teléfono: " + (val("tel") || "—"), "• Servicio: " + $("svc").value,
    "• Fecha: " + (sel ? largo(sel) : "—"), "• Hora: " + (hora || "—"),
    "• Ciudad / país: " + (val("ciu") || "—"), "• Proyecto: " + (val("msg") || "—")].join("\n");
}
function setWA() { $("wa").href = "https://wa.me/" + C.WHATSAPP + "?text=" + encodeURIComponent(mensajeWA()); }
$("fp").addEventListener("input", setWA);

$("fp").addEventListener("submit", async e => {
  e.preventDefault();
  const falta = !sel ? "Elige una fecha." : !hora ? "Elige una hora." : val("nom").length < 2 ? "Escribe tu nombre." : !/^[0-9 +()-]{7,25}$/.test(val("tel")) ? "Escribe un teléfono válido, con código de país." : "";
  $("falta").textContent = falta; if (falta) return;
  if ($("sitio").value) return; // trampa para robots
  setWA();
  if (!sb) { window.open($("wa").href, "_blank", "noopener"); return; }
  $("enviar").disabled = true; $("enviar").textContent = "Enviando…";
  const { error } = await sb.from("solicitudes").insert({
    nombre: val("nom"), artista: val("art") || null, telefono: val("tel"), servicio: $("svc").value,
    ciudad: val("ciu") || null, mensaje: val("msg") || null, fecha: sel, hora
  });
  $("enviar").disabled = false; $("enviar").textContent = "Enviar solicitud";
  if (error) { $("falta").textContent = (error.message && /Demasiadas|Muchas|Ese horario/.test(error.message)) ? error.message : "No se pudo enviar. Prueba de nuevo o escríbenos por WhatsApp."; if (/Ese horario/.test(error.message || "")) { hora = null; cargarOcupados(); } return; }
  $("fp").hidden = true; $("estado").hidden = false;
  $("estado-txt").textContent = `${largo(sel).replace(/^./, c => c.toUpperCase())} a las ${hora}. El equipo de Latitud la revisará y te escribirá por WhatsApp para decirte si fue aprobada o no. Para confirmarla se pide el 50% por adelantado.`;
});
$("otra").addEventListener("click", () => { $("fp").reset(); sel = hora = null; $("fp").hidden = false; $("estado").hidden = true; render(); cargarOcupados(); });

setWA(); render(); cargarOcupados();
}
