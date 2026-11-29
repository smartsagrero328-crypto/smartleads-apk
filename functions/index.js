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
const {defineString, defineSecret} = require("firebase-functions/params");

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

/* createPayment: cobra una tarjeta con Mercado Pago (API de pagos).
   Recibe SOLO el token de la tarjeta (lo genera el SDK de Mercado Pago en el
   navegador del cliente). El número, vencimiento y CVV jamás tocan este
   servidor, no se guardan y no se escriben en logs: solo se devuelven el
   estado y el id del pago. El Access Token de producción se lee del secreto
   MP_ACCESS_TOKEN (firebase functions:secrets:set MP_ACCESS_TOKEN) y nunca
   va en el código ni en el repo.
   Requiere sesión de Firebase Auth (cualquier usuario autenticado): la app la
   cablea cuando las cuentas de clientes pasen a Auth; hoy se prueba desde
   terminal con un ID token (ver README). */
const MP_ACCESS_TOKEN = defineSecret("MP_ACCESS_TOKEN");
const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";
const MP_MAX_AMOUNT = 50000;

exports.createPayment = onCall(
  {secrets: [MP_ACCESS_TOKEN]},
  async (request) => {
    if (!request.auth || !request.auth.token || !request.auth.token.email) {
      throw new HttpsError(
        "unauthenticated",
        "Inicia sesión para pagar con tarjeta."
      );
    }
    const data = request.data || {};
    const cardToken =
      typeof data.cardToken === "string" ? data.cardToken.trim() : "";
    const amount = data.amount;
    const description =
      typeof data.description === "string"
        ? data.description.trim().slice(0, 200)
        : "Compra SmartLeads";
    const payerEmail =
      typeof data.payerEmail === "string" ? data.payerEmail.trim() : "";
    const folio =
      typeof data.folio === "string" ? data.folio.trim().slice(0, 40) : "";
    if (
      !cardToken ||
      !Number.isInteger(amount) ||
      amount < 1 ||
      amount > MP_MAX_AMOUNT ||
      !payerEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail) ||
      !folio
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Datos de pago incompletos o inválidos."
      );
    }
    const accessToken = MP_ACCESS_TOKEN.value();
    if (!accessToken) {
      throw new HttpsError(
        "failed-precondition",
        "El cobro con tarjeta no está configurado."
      );
    }
    let res;
    try {
      res = await fetch(MP_PAYMENTS_URL, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
          "X-Idempotency-Key": folio,
        },
        body: JSON.stringify({
          transaction_amount: amount,
          token: cardToken,
          description: description,
          installments: 1,
          payer: {email: payerEmail},
        }),
      });
    } catch (e) {
      throw new HttpsError(
        "unavailable",
        "No se pudo contactar a Mercado Pago. Intenta de nuevo."
      );
    }
    let body = {};
    try {
      body = await res.json();
    } catch (e) {
      body = {};
    }
    if (!res.ok) {
      // No se registra el token ni el detalle: solo se avisa que no se aceptó.
      throw new HttpsError(
        "internal",
        "Mercado Pago no aceptó el cobro. Revisa los datos de la tarjeta."
      );
    }
    const status = typeof body.status === "string" ? body.status : "unknown";
    const paymentId = body.id ? String(body.id) : "";
    if (status === "approved") {
      return {status: "approved", paymentId: paymentId};
    }
    if (status === "in_process" || status === "pending") {
      return {status: "pending", paymentId: paymentId};
    }
    return {
      status: "rejected",
      paymentId: paymentId,
      detail: typeof body.status_detail === "string" ? body.status_detail : "",
    };
  }
);
