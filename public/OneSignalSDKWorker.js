/* OneSignal Web Push (SDK v16) — worker COMBINADO de SmartLeads.
   Este es EL ÚNICO service worker de la app (lo registra index.html). Importa:
   1) el worker de OneSignal (SDK v16, User Model): recibe y muestra los avisos
      banner, con prioridad alta, aunque la app esté cerrada;
   2) sw.js de la PWA: instalación, caché y, dentro de él, el manejador FCM en
      segundo plano (firebase-messaging-sw.js, respaldo para envíos manuales
      desde la consola de Firebase).
   Cada import va en su propio try/catch: si el CDN de OneSignal no carga, el
   worker sigue instalándose con la PWA y FCM; los avisos de OneSignal solo
   fallan con el mensaje honesto en la página. No hay OneSignalSDKUpdaterWorker.js:
   ese archivo era del SDK viejo (v15); en v16 ya no se usa. Documentación:
   onesignal.com/docs — "OneSignal service worker" (Combining multiple service
   workers) y "Web SDK setup". */
try{importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");}catch(e){}
try{importScripts("sw.js");}catch(e){}
