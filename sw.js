/* KAPALI service worker — eski önbellek sorunları nedeniyle kayıt kaldırıldı.
   Bu dosya yalnızca eski kayıtları temizlemek için var: kendini siler. */
self.addEventListener("install",function(){self.skipWaiting();});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x);}));}).then(function(){return self.registration.unregister();}).then(function(){return self.clients.claim();}));});
