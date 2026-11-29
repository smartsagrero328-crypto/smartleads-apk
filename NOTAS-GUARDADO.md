# SmartLeads: guardado real (catálogo, contraseña, huella) — NOTAS

Fecha: 2026-11-29. Estado: construido y verificado en local. NO desplegado.

## Qué cambió

### `public/index.html` (MD5 nuevo al final)
- **Contraseña del panel (Nivel 1, localStorage):** ya no vive solo en la memoria
  de la página. Se guarda solo su hash SHA-256 con sal (`sl_owner_hash` +
  `sl_owner_salt`). Al abrir el panel se compara el hash, nunca el texto.
  Sin hash guardado, pide crearla como hoy. La clave de recuperación de 10
  caracteres también se guarda hasheada (`sl_reckey_hash` + `sl_reckey_salt`).
  La opción "¿Olvidaste tu contraseña?" aparece siempre que haya un hash guardado.
  La vía por WhatsApp de memoria sigue igual.
- **Huella (Nivel 1, localStorage):** al guardar la huella se guarda su id
  (`sl_bio_id`). Al entrar, si hay huella guardada se ofrece "Entrar con mi
  huella". Si el navegador no tiene huella, el botón no se ofrece y nada se rompe.
  OJO: quien guardó la huella ANTES de esta versión tiene que volverla a guardar
  una vez desde el panel (antes vivía solo en la memoria de la sesión).
- **Al reinstalar la app se borra todo** (así es localStorage) y vuelve a pedir
  crear contraseña. El texto del panel ya lo dice.
- **Productos en Firestore (Nivel 2, colección `products`):** el panel
  (Añadir/Editar/Quitar/importación) escribe ahí; el catálogo lee de ahí.
  Si la colección está vacía o no hay conexión, usa los productos de ejemplo
  actuales como respaldo (el catálogo nunca queda vacío). La primera vez que el
  dueño guarda un producto en la nube, se sube también el catálogo que ya ve
  (migración de una sola vez). Los productos nuevos NO son exclusivos por
  defecto (`excl=false`); el interruptor de exclusivo sigue mandando.
  Las fotos subidas desde el teléfono (blob:) NO se guardan en la nube: solo
  los enlaces pegados. Las fotos del teléfono siguen viviendo solo en la sesión.
- **Clientes en Firebase Auth (Nivel 2):** al crear cuenta en el checkout o en
  la Fase 2 se intenta crearla también en Auth (email/password) y guardar
  nombre/teléfono/código de referido en `customers/{uid}`. Al entrar, el login
  prueba primero Auth y la sesión queda guardada (persistencia local). Si Auth
  no está disponible, la compra sigue funcionando con la cuenta local, sin romperse.
- **Pedidos en Firestore (Nivel 2, colección `orders`):** cada pedido confirmado
  se guarda también ahí (folio, total, pago, items, fecha). Si falla el guardado,
  el pedido local y el ticket siguen funcionando igual.
- No se tocó el flujo de pago con tarjeta ni `sendPromo`. Sin cambios de diseño,
  colores, orden ni animaciones.

### `firestore-rules-smartleads-d9386.rules`
- `products`: lectura pública; escritura solo usuarios autenticados.
- `orders`: solo crear para autenticados; nadie lee desde la app.
- `customers/{uid}`: solo su propio dueño.
- `fcmTokens`: como antes (solo crear).

## Qué falta para publicar (en orden)

1. **Reglas de Firestore:** publicar el archivo de reglas en el proyecto
   smartleads-d9386 (consola de Firebase > Firestore > Reglas, o CLI con la
   sesión de smartsagrero328). Sin esto, el catálogo seguirá usando los
   productos de ejemplo y nada se guardará en la nube.
2. **Hosting:** desplegar `public/index.html` (misma ruta Cloud Shell que lo
   demás). Sin esto, el teléfono sigue con la versión vieja.
3. **Auth anónimo (para que el DUEÑO pueda escribir productos):** en la consola
   de Firebase > Authentication > Sign-in method > Anonymous > Habilitar.
   Sin esto, los productos del dueño se guardan solo en su teléfono (con aviso).
   Los pedidos de clientes SÍ se guardan (ellos tienen cuenta con correo).
   Alternativa: crearle al dueño su cuenta de Auth con correo y contraseña.
4. **Lo que ya estaba pendiente (no cambia):** Blaze con una tarjeta que Google
   acepte (2026-11-29: Google rechazó las dos tarjetas del dueño, Visa 2701 y
   4122; hace falta una tarjeta con saldo para la verificación), secreto
   MP_ACCESS_TOKEN, Public Key de Mercado Pago en MP_PUBLIC_KEY.
   Las funciones (sendPromo, createPayment) siguen esperando Blaze.

## Limitaciones conocidas (honestas)
- Cualquier usuario autenticado (incluido anónimo) puede escribir en `products`
  con las reglas actuales. El candado "solo el dueño escribe" llega con la fase
  Firebase completa (función de servidor o custom claims).
- La contraseña del panel y la huella se borran al reinstalar la app
  (localStorage). El guardado permanente del panel llega con la fase completa.
- La contraseña del cliente vive solo en la memoria de la sesión cuando la
  cuenta es local (como antes); en la nube solo la guarda Firebase Auth.
  Nunca se escribe en localStorage ni en Firestore.

## Verificación local (2026-11-29 ~12:20, antes de publicar)
- `node --check` OK en los 10 scripts inline.
- Prueba jsdom `/tmp/domtest/test-guardado.js` (Firestore, Auth, WebAuthn y Mercado Pago simulados): **27/27 PASS** — (a) Editar y figuras (pickEmoji) funcionan; (b) crear contraseña → simular recarga (limpiar variables en memoria, NO localStorage) → volver a entrar con la misma contraseña abre el panel; la incorrecta no abre; hash en localStorage, nunca el texto; clave de recuperación hasheada y verificable; (c) huella guardada se ofrece al entrar y abre el panel; (d) el catálogo carga el producto de la nube, las semillas salen cuando hay nube, los combos 901–903 siguen; producto nuevo del panel aparece, NO es exclusivo y queda en Firestore; (e) compra con Efectivo crea el pedido, queda en Firestore (orders + customers) y el ticket dice EFECTIVO.
- Prueba jsdom del cobro con tarjeta `/tmp/domtest/test-card.js` re-corridida tras estos cambios: **25/25 PASS** (cobro aprobado/rechazado, Efectivo, Editar sin duplicar).
- Grep: ninguna contraseña/clave en texto plano en el código (solo los nombres de las llaves de localStorage: `sl_owner_hash`, `sl_owner_salt`, `sl_reckey_hash`, `sl_reckey_salt`, `sl_bio_id`).
- MD5 actual del `index.html`: **a92bc1e48f2c8783a33d551074af8c96** (era 02063397f27537aa82095f83b586eac5 antes de las dos correcciones de abajo).

### Correcciones tras la primera corrida de pruebas (21/27, luego 27/27)
1. **Las semillas no se marcaban**: `var seedProductIds={}` estaba en el bloque de nube, que se ejecuta DESPUÉS de la llamada a `markSeedProducts()` (y el `var` hoisteado quedaba `undefined` al marcar, luego el `={}` borraba las marcas). Fix: `var seedProductIds={};` ahora va justo antes de `var products=[` (línea 3286) y se quitó del bloque de nube.
2. **El catálogo no cargaba de la nube al arrancar**: Firebase se inicializa en un script POSTERIOR al principal, así que al arrancar `firebase.apps` aún estaba vacío y `getDb()` devolvía null. Fix: `initCloudPersistence()` ahora llama a `waitForFirebase()` (reintenta cada 200 ms hasta 10 s) y solo entonces registra Auth (persistencia LOCAL + onAuthStateChanged) y carga el catálogo.
