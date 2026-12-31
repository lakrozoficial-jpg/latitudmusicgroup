# Seguridad · Latitud Music Group

## Lo que ya trae la web

- **Sin contraseñas ni claves secretas en el código.** Solo la clave *anon* de Supabase, que es pública por diseño.
- **Reglas de la base de datos (Row Level Security) probadas:**
  - El público solo puede **enviar** una solicitud (no puede leer, cambiar ni borrar nada).
  - Una solicitud siempre entra como *pendiente*: nadie de afuera puede aprobarse solo.
  - Solo los correos de la tabla `equipo` ven nombres, teléfonos y mensajes, y pueden aprobar.
    Una cuenta que no esté en esa tabla no ve nada, aunque inicie sesión.
  - La web pública solo puede consultar **qué horarios están ocupados**, sin datos personales.
  - Nunca se pueden aprobar dos pautas en el mismo día y hora.
- **Anti-spam:** máximo 3 solicitudes por teléfono cada 24 h y 30 por hora en total, más una trampa para robots en el formulario.
- **Content-Security-Policy** en todas las páginas: el navegador solo ejecuta los scripts de la propia web
  (la librería de Supabase está copiada dentro del repositorio, no se carga de otro sitio).
- El panel no aparece en Google (`noindex`) y `robots.txt` lo excluye.
- Todo lo que viene de la base de datos se muestra como texto, nunca como código (protección contra inyección).

## Lista para hacer una vez (5 minutos)

**GitHub (cuenta latitudmusicgroup)**
1. Activa la verificación en dos pasos: *Settings → Password and authentication → Two-factor authentication*.
2. No agregues colaboradores que no necesites (*repositorio → Settings → Collaborators*).
3. Protege la rama principal: *repositorio → Settings → Rules → Rulesets → New branch ruleset*,
   apunta a `main` y marca **Restrict deletions** y **Block force pushes**.
4. Activa *Settings → Code security*: **Secret scanning** y **Push protection** (gratis en repos públicos).
   Si alguna vez subes una clave por error, GitHub la bloquea.
5. En *Settings → Pages* deja marcado **Enforce HTTPS**.

**Supabase**
1. Deja **apagado** "Allow new users to sign up" (Authentication → Providers → Email).
2. Usa contraseñas largas y distintas para cada persona del equipo.
3. Activa *Authentication → Attack Protection → Prevent use of leaked passwords*, si tu plan lo ofrece.
4. Nunca compartas la clave **service_role** ni la contraseña de la base de datos.
5. Cuando alguien deje el equipo: bórralo en *Authentication → Users* y quítalo de la tabla `equipo`.

## Si sospechas un problema

- Cambia las contraseñas del equipo en Supabase y cierra sesiones (*Authentication → Users*).
- Si una clave se filtró, genera claves nuevas en *Project Settings → API* y actualiza `config.js`.
