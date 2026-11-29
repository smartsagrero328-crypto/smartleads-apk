/* NOTA OneSignal (2026-11-29): OneSignalSDKWorker.js — el único worker registrado
   por index.html — importa este archivo con importScripts. Así la PWA, FCM y
   OneSignal viven en UN solo service worker. No registres sw.js por separado. */
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ self.clients.claim(); });
self.addEventListener('fetch', function(e){});
/* FCM: el manejador de mensajes en segundo plano vive en firebase-messaging-sw.js
   y se carga aquí dentro con importScripts: sigue habiendo UN solo service worker
   (la instalación de la PWA no cambia) y firebase-messaging-sw.js nunca se registra
   aparte. Si la red falla al cargar el SDK, el worker sigue funcionando sin FCM. */
try{
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
  importScripts('firebase-messaging-sw.js');
}catch(e){}
