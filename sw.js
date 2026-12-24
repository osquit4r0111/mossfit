// Uso sin conexión: intenta la red y, si no responde en 1,5 s, usa la copia guardada.
const CACHE = 'mossfit-13';
const ARCHIVOS = [
  './', 'estilos.css', 'manifest.json',
  'iconos/icono-32.png', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png',
  'js/app.js', 'js/datos.js', 'js/descanso.js', 'js/progresion.js', 'js/util.js',
  'js/pantallas/hoy.js', 'js/pantallas/entreno.js', 'js/pantallas/comidas.js', 'js/pantallas/progreso.js',
  'js/pantallas/historial.js',
  'js/cuerpo.js', 'js/fichas.js', 'js/ficha.js', 'js/volumen.js', 'js/mapa.js',
  'js/ajustes.js', 'js/estimar.js',
  'js/gemini.js', 'js/contexto.js', 'js/consejos.js', 'js/pantallas/chat.js', 'js/instalar.js',
  'js/semana.js', 'js/avisos.js', 'js/formav.js', 'js/musgo.js',
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nombre of await caches.keys()) {
      if (nombre.startsWith('mossfit-') && nombre !== CACHE) await caches.delete(nombre);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  // GIF de los ejercicios: primero la copia del dispositivo (la guarda js/ficha.js).
  if (new URL(e.request.url).host === 'static.exercisedb.dev') {
    e.respondWith(caches.match(e.request.url, { ignoreVary: true }).then((r) => r ?? fetch(e.request)));
    return;
  }
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const red = fetch(e.request, { cache: 'no-cache' }).then(async (respuesta) => {
    if (respuesta.ok) await (await caches.open(CACHE)).put(e.request, respuesta.clone());
    return respuesta;
  });
  e.waitUntil(red.catch(() => {}));
  e.respondWith((async () => {
    const espera = new Promise((ok) => setTimeout(ok, 1500));
    const rapida = await Promise.race([red.catch(() => null), espera]);
    if (rapida) return rapida;
    return (await caches.match(e.request, { ignoreSearch: true })) ?? red;
  })());
});
