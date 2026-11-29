# OneSignal Web Push — Avisos banner de SmartLeads (2026-11-29)

Plan gratis de OneSignal, SIN tarjeta. Es el sistema de avisos que salen como
BANNER por encima de otras apps (el dueño lo aprobó: "dale"). Reemplaza al
servidor de alta prioridad sendPromo (bloqueado por Blaze) sin necesitar Blaze.

## Qué cambió

### `public/index.html` — MD5 final: `72273c6f9a6c34bb9c139c4bcbd4f91b`
- **Línea 27 (head):** script del SDK de la página (v16):
  `<script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>`
- **Línea 8342:** `var ONESIGNAL_APP_ID="PON_AQUI_TU_ONESIGNAL_APP_ID";` (mismo
  patrón que `MP_PUBLIC_KEY`). `osKeyReady()` dice si ya hay un App ID real.
  Mientras sea placeholder, los avisos muestran el mensaje honesto de que aún
  no están activados y nada se rompe.
- **Nuevo bloque de script (tras el bloque FCM):** init + opt-in de OneSignal.
  - `OneSignal.init({appId, notifyButton:{enable:false}, welcomeNotification:{disable:true}, autoResubscribe:true, serviceWorkerPath:"OneSignalSDKWorker.js", serviceWorkerParam:{scope:"/"}})`
    Solo se ejecuta si hay App ID real. La campana de OneSignal está apagada
    (la app ya tiene sus propios botones) y el welcome notification automático
    está apagado (la app ya tiene sus propios textos).
  - `osEnableNotifications(fromBtn)`: pide el permiso con
    `OneSignal.User.PushSubscription.optIn()` (si no hay token, muestra el
    prompt nativo del navegador), espera el evento `change` de la suscripción
    y actualiza la UI igual que antes (`alertsOn`, `fcmMarkGranted()`, texto
    "🔔 Avisos activados ✓", abre Extras cuando viene de "avisos"). Si el SDK
    no cargó en 6 s, muestra el mensaje honesto de intentarlo luego.
  - `osMarkGranted()`: marca los avisos como activos sin duplicar el conteo.
  - **Re-cableado:** los tres puntos de entrada ahora llaman a
    `osEnableNotifications`: botón "🔔 Sí, quiero los avisos" del modal tras el
    bono (`notifAskYes`), botón "🔔 Activar avisos de promos" del premio
    (`prizeNotifBtn`) y botón "Activar avisos" de Extras (`perkNotifBtn`).
  - `askNotifPrompt()`: la puerta del modal ahora se abre si OneSignal está
    configurado **O** FCM está listo (antes solo FCM). La segunda oportunidad
    tras la primera compra sigue igual (una sola vez por teléfono, `sl_notif_2nd`).
- **Línea 8421:** el registro del service worker cambió de `sw.js` a
  `OneSignalSDKWorker.js` (el worker combinado). Sigue habiendo UN solo worker.
- **FCM queda como RESPALDO (no se borró):** `fcmEnableNotifications()` ya no
  se usa en el opt-in, pero el código sigue ahí y los envíos MANUALES desde la
  consola de Firebase siguen llegando por `firebase-messaging-sw.js` (en la
  sombra, prioridad normal, como la prueba del 29-11). El token FCM ya no se
  pide al activar avisos.

### `public/OneSignalSDKWorker.js` (NUEVO)
El único service worker de la app. Combina (patrón oficial "Combining multiple
service workers" de OneSignal):
```js
importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
importScripts("sw.js");
```
`sw.js` aporta instalación/caché de la PWA y, dentro de él, el manejador FCM.
Cada import va en su propio try/catch: si el CDN de OneSignal no carga, el
worker sigue instalándose con PWA + FCM. **No hay `OneSignalSDKUpdaterWorker.js`:
ese archivo era del SDK viejo (v15); en v16 ya no se usa.**

### `public/sw.js`
Solo se le agregó un comentario: lo importa `OneSignalSDKWorker.js`; no se
registra por separado. Sin cambios de lógica.

### No se tocó
`functions/index.js`, nada de Mercado Pago, cobro con tarjeta, guardado
(localStorage/Firestore), Editar, figuras, diseño, colores, orden ni textos
fuera del flujo de avisos. Cero animaciones agregadas.

## Por qué sale el banner (documentación oficial OneSignal)
- OneSignal manda web push con prioridad **High (`10`, la recomendada y la
  que trae por defecto)**. La propia documentación (Push overview → Priority)
  dice: High = "Immediate, alert-based messages"; Normal (5) = para
  notificaciones de fondo. En el API REST el campo es `"priority": 10`
  ("Pass 10 for high priority... For Android 6.0+ devices setting priority to
  high will wake the device out of doze mode").
- En el panel, al crear el mensaje, el apartado **Platform Settings** trae la
  sección **Priority** (Normal / High). Hay que dejarla en **High**.
- En Android 8.0+ la prioridad la gobierna la importancia del canal de
  notificación; el aviso de OneSignal por Chrome con prioridad alta se muestra
  como heads-up (banner). Si el teléfono está en "No molestar" o las
  notificaciones del sitio están silenciadas, no sale el banner (eso no lo
  controla nadie desde la app).

## Paso a paso EXACTO para crear la cuenta gratis y copiar el App ID
Fuente: documentación oficial OneSignal (Web SDK setup / Web SDK reference).
No pide tarjeta en ningún paso del plan Free ($0, web push hasta 10,000
suscriptores por envío).

1. Entra a **https://onesignal.com** y toca **Get Started Free** (o Sign Up).
   Crea la cuenta con correo y contraseña. No hay campo de tarjeta.
2. Toca **New App** (o "Create App"). Nombre: **SmartLeads**.
3. Elige la plataforma **Web** (Web Push).
4. Tipo de integración: **Custom Code** (NO Typical Site, NO WordPress).
   Importante: los campos de ruta del worker del panel solo aplican a Typical
   Site; en Custom Code la ruta va en el código (ya está puesta).
5. Configura el sitio:
   - **Site Name:** SmartLeads
   - **Site URL:** `https://smartleads-urban-leads.web.app` (el origen exacto,
     sin diagonal al final)
   - **Auto Resubscribe:** prendido (recomendado por OneSignal)
   - **Default Icon URL:** `https://smartleads-urban-leads.web.app/icon-512.png`
   - NO toques "Customize service worker paths and filenames" (es de Typical Site).
6. Guarda. Ve a **Settings → Keys & IDs** y copia el **App ID** (es un código
   con guiones, tipo `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`). El App ID es
   PÚBLICO por diseño: va en el código de la página. Lo que NUNCA se copia a
   la app es la **REST API Key** (esa solo sirve para mandar desde fuera).
7. Pega el App ID en `public/index.html`, línea 8342, en lugar de
   `PON_AQUI_TU_ONESIGNAL_APP_ID` (Rayo lo hace cuando el dueño le pase el ID).
8. Publica (ver "Qué falta para publicar").

## Cómo mandar una promo / aviso como banner desde el panel
1. En OneSignal, entra a la app SmartLeads → **Messages** → **+ New Message**
   → **New Push**.
2. **Campaign Name:** nombre interno (ej. "Promo fin de semana").
3. **Audience:** "Send to Total Subscriptions" (todos los suscritos) o un
   segmento.
4. **Message:** título + texto (puede llevar imagen y URL de apertura).
5. Abre **Platform Settings** → sección **Priority** → deja **High**.
6. **Send** (o programa la hora). El aviso sale como banner por encima de lo
   que el cliente esté haciendo.
7. **Alternativa por API** (si algún día se quiere mandar sin abrir el panel):
   `POST https://api.onesignal.com/notifications` con header
   `Authorization: Key TU_REST_API_KEY` (secreta, nunca en la app) y cuerpo:
   `{"app_id":"TU_APP_ID","included_segments":["Subscribed Users"],"headings":{"en":"SmartLeads"},"contents":{"en":"Tu promo"},"priority":10}`.
   El `priority: 10` es lo que garantiza el banner.

## Qué falta para publicar (no hecho en esta tarea)
1. **Pegar el App ID real** de OneSignal en `index.html` línea 8342.
2. **Subir a GitHub** (repo `smartsagrero328-crypto/smartleads-apk`, rama main):
   `public/index.html`, `public/OneSignalSDKWorker.js`, `public/sw.js`
   (además de lo del guardado, que también está sin subir).
3. **Deploy de hosting por Cloud Shell** como smartsagrero328 (el CLI de aquí
   es urbanleads11 y no ve el proyecto smartleads-d9386). **NO necesita Blaze:**
   solo hosting. Comando en Cloud Shell, dentro del clon del repo:
   `firebase deploy --only hosting --project smartleads-d9386`
   (las reglas de Firestore del guardado se publican aparte con
   `firebase deploy --only firestore:rules`).
4. **Prueba en el Honor de Yeiiko** (ver abajo).

## Plan de prueba en su Honor
1. Abre la app ya publicada: https://smartleads-urban-leads.web.app
   (si no se actualiza el worker, desinstala la PWA instalada y vuelve a
   instalarla desde ese link).
2. Reclama el bono → toca **"🔔 Sí, quiero los avisos"** → **Permitir** en el
   prompt del teléfono. Debe salir el toast "🔔 Avisos activados: las promos
   te llegarán a tu teléfono" y el botón del premio debe decir
   "🔔 Avisos activados ✓".
3. En OneSignal (panel) manda una prueba: Messages → New Push → audiencia
   "Send to Total Subscriptions" (o "Test Users" con tu suscripción) →
   título "Prueba SmartLeads" → Priority **High** → Send.
4. Con el teléfono en otra app (por ejemplo WhatsApp), el aviso debe aparecer
   como **banner arriba de la pantalla**, con sonido/vibración. Tócalo: debe
   abrir (o traer al frente) la app.
5. Si llega solo en la sombra: revisa que Priority estaba en High, que el
   teléfono no esté en "No molestar" y que Chrome tenga permitidas las
   notificaciones de `smartleads-urban-leads.web.app` (Ajustes → Apps → Chrome
   → Notificaciones, o candado en la barra de Chrome → Permisos).

## Verificación local (todo con OneSignal simulado)
- `test-onesignal.js` (`/tmp/domtest/`): **24/24 PASS** — (a) con placeholder
  no hay crash, OneSignal no se inicializa y sale el mensaje honesto en el
  modal y en Extras; (b) con App ID simulado, `init` se llama con el App ID y
  `serviceWorkerPath: OneSignalSDKWorker.js` + scope `/`, campana apagada,
  welcome apagado, el botón del modal y el de Extras llaman a `optIn()` y
  `alertsOn` queda en true con los textos de "Avisos activados ✓".
- Regresiones re-corridas tras estos cambios: `test-card.js` **25/25 PASS**,
  `test-guardado.js` **27/27 PASS**.
- `node --check` OK en los 11 scripts inline y en `OneSignalSDKWorker.js`,
  `sw.js` y `firebase-messaging-sw.js`.
- Grep final: ningún secreto en texto plano. Solo quedan los dos placeholders
  (`PON_AQUI_TU_PUBLIC_KEY` y `PON_AQUI_TU_ONESIGNAL_APP_ID`) y un comentario
  que advierte que la REST API Key NUNCA va en la app.
