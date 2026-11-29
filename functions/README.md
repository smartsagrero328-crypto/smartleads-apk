# Funciones de SmartLeads — proyecto smartleads-d9386

## Qué hace

`sendPromo` (callable) manda un aviso push a todos los teléfonos registrados
en Firestore (colección `fcmTokens`) con urgencia alta:

- `webpush.headers.Urgency: "high"` y `android.priority: "high"`, para que el
  aviso salga como ventana emergente arriba y no solo callado en las
  notificaciones.
- Solo la puede llamar el dueño, con su sesión de Firebase Auth
  (`smartsagrero328@gmail.com`). Sin sesión, o con otro correo, se rechaza.
- Entrada: `{title: "1-100 caracteres", body: "1-240 caracteres"}`.
- Salida: `{sent, failed, cleaned}` (conteos; nunca devuelve ni registra
  tokens). Los tokens inválidos o dados de baja se borran solos de `fcmTokens`.
- No hay claves, server keys ni JSON de cuenta de servicio en esta carpeta:
  el Admin SDK usa las credenciales del propio entorno de Cloud Functions.

## Desplegar (una sola vez)

El despliegue va al proyecto **smartleads-d9386** y tiene que hacerse con la
cuenta **smartsagrero328@gmail.com**. El CLI de esta máquina está con
urbanleads11 (proyecto urban-leads-a0673): NO desplegar desde esa sesión.

En una terminal con Firebase CLI, con Yeiiko presente para autorizar:

```text
firebase login:add smartsagrero328@gmail.com
```

Se abre el navegador para autorizar con esa cuenta (si la terminal no abre el
navegador sola, el CLI muestra un enlace y un código para pegar). Esto agrega
la cuenta sin quitar la de urbanleads11. Luego, desde esta carpeta:

```text
npm install
firebase deploy --only functions --project smartleads-d9386 --account smartsagrero328@gmail.com
```

O con el script incluido (hace lo mismo):

```text
npm run deploy
```

La primera vez Firebase puede pedir habilitar la API de Cloud Functions y
facturación (plan Blaze) para el proyecto: las funciones de 2ª generación
corren sobre Cloud Run y exigen proyecto con facturación habilitada, aunque
el uso bajo entra en la cuota gratuita. Si lo pide, Yeiiko lo habilita desde
la consola con su tarjeta; sin eso no se puede desplegar la función.

## Llamarla

Desde la app, una vez que la creación de cuenta esté cableada a Firebase Auth
(hoy las cuentas se crean solo en el teléfono), con el SDK:

```js
const sendPromo = firebase.functions().httpsCallable("sendPromo");
const res = await sendPromo({title: "🔥 Promo de hoy", body: "2x1 hasta las 9 pm"});
// res.data = {sent, failed, cleaned}
```

Para probarla antes de cablear la app, desde una terminal con la sesión del
dueño: obtener un ID token de Firebase Auth (REST: signInWithPassword con
smartsagrero328@gmail.com) y llamar al endpoint de la función con
`Authorization: Bearer <ID token>` y el cuerpo
`{"data": {"title": "...", "body": "..."}}`.

## Archivos

- `index.js`: la función `sendPromo`.
- `package.json`: dependencias (`firebase-admin`, `firebase-functions`) y el
  script `deploy` (siempre con `--project smartleads-d9386` y
  `--account smartsagrero328@gmail.com`).
- Esta carpeta NO está referenciada en `../firebase.json` a propósito: un
  `firebase deploy` desde la carpeta padre no debe tocar las funciones ni las
  reglas de ningún proyecto.
