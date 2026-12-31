# Latitud Music Group · Web oficial

Sitio del sello y productora Latitud Music Group: inicio, artistas, producción,
agenda de pautas y un **panel privado** para que el equipo apruebe o rechace pautas.

- Web pública: `index.html`, `artistas.html`, `produccion.html`, `contacto.html`
- Panel privado del equipo: `panel.html` (pide correo y contraseña)
- Configuración: `config.js`
- Base de datos: `supabase/configuracion.sql`

La web se publica gratis con **GitHub Pages**. Las pautas se guardan en **Supabase**
(base de datos con inicio de sesión, gratis). GitHub solo guarda páginas; Supabase guarda los datos.

---

## Paso 1 · Crear la base de datos (Supabase, 10 minutos)

1. Entra a <https://supabase.com>, crea una cuenta gratis y un proyecto nuevo
   (nombre: `latitud`, región: la más cercana, por ejemplo *East US*). Guarda la contraseña de la base de datos en un lugar seguro.
2. En el proyecto ve a **SQL Editor → New query**, pega todo el archivo `supabase/configuracion.sql` y pulsa **Run**.
3. Ve a **Authentication → Sign In / Providers → Email** y **apaga "Allow new users to sign up"**.
   Así nadie puede crearse una cuenta por su cuenta.
4. Ve a **Authentication → Users → Add user → Create new user** y crea la cuenta de cada persona del equipo
   (correo + contraseña larga). Marca *Auto Confirm User*.
5. Vuelve al **SQL Editor** y agrega esos correos a la lista del equipo (en minúsculas):

   ```sql
   insert into public.equipo (email) values ('latitudmg@gmail.com') on conflict do nothing;
   ```

   Solo los correos de esta lista pueden ver y aprobar pautas, aunque alguien tenga una cuenta.
6. Ve a **Project Settings → API** y copia:
   - **Project URL** (algo como `https://abcd1234.supabase.co`)
   - **anon public key** (empieza por `eyJ...`)

   ⚠️ **Nunca copies la clave `service_role`** a la web ni a GitHub.

## Paso 2 · Configurar la web

Abre `config.js` y pega los dos datos:

```js
SUPABASE_URL: "https://abcd1234.supabase.co",
SUPABASE_ANON_KEY: "eyJ...",
WHATSAPP: "58XXXXXXXXXX",   // tu número completo con código de país
```

La clave *anon* es pública por diseño: lo que protege los datos son las reglas de la base de datos
(el público solo puede **enviar** solicitudes y ver qué horarios están ocupados; no puede leer nombres ni teléfonos).

## Paso 3 · Publicar en GitHub Pages

1. Entra a <https://github.com/new> con la cuenta **latitudmusicgroup**.
   - Nombre del repositorio: `latitudmusicgroup.github.io` (así la web queda en `https://latitudmusicgroup.github.io`)
   - Público · sin README.
2. Pulsa **uploading an existing file**, arrastra **todo el contenido** de esta carpeta (no la carpeta en sí) y pulsa **Commit changes**.
3. Ve a **Settings → Pages**: *Source* = **Deploy from a branch**, *Branch* = **main / (root)** → **Save**.
4. En la misma página marca **Enforce HTTPS**.
5. En Supabase ve a **Authentication → URL Configuration** y pon como *Site URL* la dirección de tu web.

En 1–2 minutos la web estará en línea en **https://latitudmg.com** (dominio comprado en Porkbun; el archivo `CNAME` lo conecta). El panel queda en `https://latitudmg.com/panel.html`.

DNS en Porkbun: `ALIAS` en la raíz → `lakrozoficial-jpg.github.io`, `CNAME` en `www` → `lakrozoficial-jpg.github.io` y el `TXT` de verificación de GitHub. No borres el TXT `_github-pages-challenge-…`: impide que otra cuenta use el dominio.

Antes de compartir la web, sigue la lista de **SEGURIDAD.md**.

---

## Cómo se usa el panel

- **Pendientes:** cada solicitud nueva de la web. Pulsa **Aprobar** o **Rechazar**.
- Al aprobar, ese horario queda **ocupado** en el calendario de la web y nadie más puede pedirlo.
  La base de datos no deja aprobar dos pautas a la misma hora.
- **Avisar por WhatsApp** abre un mensaje listo para el cliente (aprobada o no aprobada).
- **Nota:** nota interna o motivo; si la pauta no se aprueba, el motivo va en el aviso.
- **Bloquear horario:** cierra un día completo o una hora (viajes, feriados…).
- **Agregar pauta:** para solicitudes que llegan por otro lado.

Horarios de pauta: se cambian en `config.js` (`HORAS`) **y** en `supabase/configuracion.sql`
(las dos listas deben ser iguales; vuelve a ejecutar el SQL después de cambiarlo).
