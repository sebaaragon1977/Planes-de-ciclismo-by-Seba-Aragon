# Pendientes

## Strava — HECHO (falta configurarlo)

El enlace por usuario está programado: `strava.js`, `supabase/functions/strava/index.ts`
y `supabase/migraciones/2026-12-03_strava.sql`. Para que funcione hay que, una sola vez:

1. Crear la app en https://www.strava.com/settings/api. En **Authorization Callback
   Domain** poner sólo el dominio del proyecto de Supabase (`<ref>.supabase.co`), sin
   `https://` y sin ruta.
2. Guardar `STRAVA_CLIENT_ID` y `STRAVA_CLIENT_SECRET` como secretos de Supabase.
   El secret no va nunca al repo ni a la página.
3. Correr la migración y desplegar la function **con `--no-verify-jwt`**: el callback
   de Strava llega sin JWT. La function igual valida el JWT en todas las acciones POST.

Lo que falta todavía: la imagen con el logo (ver abajo) y Garmin.

## Compartir la rodada: la imagen y Garmin Connect

**Qué se quiere.** Que cada usuario conecte su cuenta y publique lo que hizo en
el rodillo, con una imagen del recorrido que lleve el nombre RutaViva y el logo.

**Lo que ya está hecho y sirve de base.**

- La app exporta la rodada en TCX (`application/vnd.garmin.tcx+xml`, en `index.html`).
  Es el formato que aceptan los dos servicios, así que el archivo no hay que inventarlo.
- `destacadas.js` ya dibuja el trazado de una ruta en canvas desde su GPX. Esa misma
  función, con el logo y el nombre encima, es la imagen que se quiere compartir.
- Hay `supabase/functions`, que es donde tiene que vivir el intercambio de OAuth:
  el `client_secret` no puede estar en una página estática de GitHub Pages.

### Strava

La subida de la actividad es viable. Es OAuth 2.0 con scope `activity:write` y un
`POST /api/v3/uploads` con el TCX; devuelve un id de subida que hay que ir consultando
hasta que termine de procesar (unos 8 segundos de promedio).

Dos detalles a tener en cuenta:

- En TCX, Strava sólo mapea cinco tipos de actividad (entre ellos `biking`). Para que
  la rodada quede como virtual y no como salida real, hay que corregir el tipo después,
  con un `PUT /activities/{id}`.
- **La imagen es el problema.** Subir una foto a una actividad no está en la API pública:
  es algo reservado a los partners (Zwift, Rouvy y similares). Hay preguntas sin
  respuesta en el foro de Strava desde 2018 hasta abril de 2026.
  Queda una pista por probar: la respuesta de `/uploads` puede traer un URI prefirmado
  para la foto (aparece documentado en la librería `stravalib`). Hay que verificarlo con
  credenciales propias antes de contar con eso.
- Si no se puede adjuntar la imagen: generarla igual, que el usuario la baje o la
  comparta a mano, y poner "Hecho en RutaViva" más el link en la descripción de la
  actividad, que sí se puede escribir por API.

### Garmin Connect

**Hoy está bloqueado, y no por un tema técnico.** Subir actividades a la cuenta de un
usuario requiere el Garmin Connect Developer Program, y Garmin pausó la aprobación de
nuevos pedidos de acceso mientras rehace el programa. No hay fecha de reapertura
anunciada. Su respuesta oficial en el foro habla de una pausa durante la transición.

Mientras siga así:

- Dejar el botón de bajar el TCX bien a mano y explicar la importación manual en Garmin
  Connect. Eso ya funciona y no depende de nadie.
- Existe un nivel "Personal" con clave propia, pero sirve para los datos de la cuenta
  propia, no para los usuarios de la app.
- Si se consigue el acceso, el programa sí contempla que las aplicaciones suban datos
  del usuario final a su cuenta de Garmin Connect.

### Orden sugerido

1. La imagen compartible (trazado + logo + nombre + km y desnivel). No depende de nadie
   y sirve igual para las dos integraciones y para redes.
2. Strava: registrar la app, Edge Function para el OAuth, tabla de tokens en Supabase,
   subida del TCX y corrección del tipo de actividad.
3. Probar si el URI prefirmado de foto funciona con las credenciales propias.
4. Garmin: pedir el acceso y esperar. Hasta entonces, importación manual del TCX.

### Para decidir

- ¿La imagen se genera en el navegador (como las tarjetas) o del lado del servidor?
- ¿Subida automática al terminar la rodada, o con un botón de confirmación?
- ¿Guardar los tokens de Strava por usuario en Supabase, con refresh?
