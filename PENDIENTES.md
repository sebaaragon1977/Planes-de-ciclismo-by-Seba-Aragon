# Pendientes

## Strava — FRENADO: la API es paga (decidido no pagar, 3 dic 2026)

El código está terminado y la infraestructura desplegada. Lo único que falta es la
app de Strava, y ahí está el freno.

**Por qué frenó.** Strava paywalleó su API: desde el 1 de junio de 2026 (30 de junio
para los que ya existían) hace falta una suscripción paga de Strava para el Standard
Tier. Con cuenta gratuita el formulario de `strava.com/settings/api` aparece
deshabilitado (`pointer-events: none` y el select de categoría en `disabled`).

**Lo que costaría.** 11,99 USD por mes. Es la suscripción normal de Strava, no un
cargo aparte: quien ya está suscripto no paga extra por la API. La paga el dueño de
la app, no cada usuario.

**Lo que pesó más que el precio.** Aun pagando, una app nueva arranca con acceso para
UN atleta, se autoamplía a DIEZ sin revisión, y para más de diez hace falta aprobación
de Strava (Extended Access, que no pide suscripción pero sí revisión formal). O sea
que "cada usuario conecta su Strava" funciona hasta diez personas. Por eso se decidió
no pagar.

**Ya desplegado y funcionando en Supabase (proyecto `aaabcjynoimkhrisyyhd`):**

- Tablas `strava_cuentas` y `strava_estados`, con RLS y permisos por columna.
- Edge function `strava`, con "Verify JWT" apagado.
- La function devuelve 503 mientras falten `STRAVA_CLIENT_ID` y `STRAVA_CLIENT_SECRET`,
  y `strava.js` no muestra ningún botón hasta que la function responda bien. Así que
  esto no molesta a nadie mientras siga frenado.

**Para retomarlo**, si algún día cambia la decisión o las reglas de Strava: suscribirse,
crear la app con el callback domain `aaabcjynoimkhrisyyhd.supabase.co` (sin `https://`
ni barra final), y cargar los dos secretos. Nada más: el resto ya está.

**Alternativas sin pagar**, por si conviene más:

- El botón de exportar TCX ya funciona y sirve para los dos lados: el usuario lo sube
  a mano en Strava y lo importa en Garmin Connect. Cero costo y sin límite de usuarios.
- Ride with GPS tiene API gratuita; hay desarrolladores que se mudaron ahí por esto.
- La imagen compartible con el logo no depende de ninguna API y sigue valiendo la pena.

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
