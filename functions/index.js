/* Cloud Functions de SmartLeads — proyecto smartleads-d9386.
   sendPromo: callable que manda un aviso push a todos los teléfonos registrados
   en Firestore (colección fcmTokens) con urgencia alta, para que el aviso salga
   como ventana emergente arriba y no solo callado en las notificaciones.
   SEGURIDAD: solo la puede llamar el dueño, con su sesión de Firebase Auth
   (correo smartsagrero328@gmail.com). Sin sesión, o con otro correo, se rechaza.
   No hay claves, server keys ni archivos JSON de cuenta de servicio en este
   archivo ni en esta carpeta: el Admin SDK usa las credenciales que el propio
   entorno de Cloud Functions le da al desplegarse. Los tokens nunca se escriben
   en logs: solo se reportan conteos (enviados, fallidos, limpiados). */

const {onCall, HttpsError} = require("firebase-functions/v2/https");
const {initializeApp} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");
const {getMessaging} = require("firebase-admin/messaging");
const {defineString} = require("firebase-functions/params");

initializeApp();

const OWNER_EMAIL = defineString("OWNER_EMAIL", {
  default: "smartsagrero328@gmail.com",
  description: "Correo del dueño de SmartLeads: solo su sesión puede mandar avisos.",
});
const MAX_TOKENS_PER_CALL = 500;

exports.sendPromo = onCall(async (request) => {
  const email =
    request.auth && request.auth.token ? request.auth.token.email : "";
  if (!email || email.toLowerCase() !== OWNER_EMAIL.value().toLowerCase()) {
    throw new HttpsError(
      "permission-denied",
      "Solo el dueño puede mandar avisos."
    );
  }

  const data = request.data || {};
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const body = typeof data.body === "string" ? data.body.trim() : "";
  if (!title || title.length > 100 || !body || body.length > 240) {
    throw new HttpsError(
      "invalid-argument",
      "Título (1-100 caracteres) y texto (1-240 caracteres) obligatorios."
    );
  }

  const db = getFirestore();
  const snap = await db
    .collection("fcmTokens")
    .limit(MAX_TOKENS_PER_CALL)
    .get();
  if (snap.empty) {
    return {sent: 0, failed: 0, cleaned: 0, note: "Sin teléfonos registrados."};
  }
  const tokens = snap.docs.map((d) => d.id);

  const message = {
    notification: {title, body},
    android: {priority: "high"},
    webpush: {
      headers: {Urgency: "high"},
      notification: {title, body, icon: "/icon-192.png"},
    },
  };

  const messaging = getMessaging();
  let sent = 0;
  let failed = 0;
  let cleaned = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const res = await messaging.sendEachForMulticast({
      tokens: batch,
      ...message,
    });
    sent += res.successCount;
    failed += res.failureCount;
    const removals = [];
    res.responses.forEach((r, idx) => {
      if (
        !r.success &&
        r.error &&
        (r.error.code === "messaging/invalid-registration-token" ||
          r.error.code === "messaging/registration-token-not-registered")
      ) {
        removals.push(db.collection("fcmTokens").doc(batch[idx]).delete());
      }
    });
    if (removals.length) {
      await Promise.all(removals);
      cleaned += removals.length;
    }
  }
  return {sent, failed, cleaned};
});
