// ===== Service worker de Mis Finanzas =====
// Guarda los archivos de la app para que funcione sin conexión.

const VERSION = 'v4';
const CACHE = `mis-finanzas-${VERSION}`;

// Archivos que se guardan nada más instalar la app
const ARCHIVOS_APP = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'manifest.json',
  'iconos/icono-180.png',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
  'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'
];

// 1. INSTALAR: guardamos todos los archivos en la caché
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ARCHIVOS_APP))
  );
  self.skipWaiting(); // activarse sin esperar a que se cierre la app
});

// 2. ACTIVAR: borramos cachés de versiones antiguas
self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const nombres = await caches.keys();
    const antiguas = nombres.filter((nombre) => nombre.startsWith('mis-finanzas-') && nombre !== CACHE);
    await Promise.all(antiguas.map((nombre) => caches.delete(nombre)));
    await self.clients.claim(); // controlar ya la app abierta
  })());
});

// 3. PETICIONES: decidimos de dónde sale cada archivo
self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') {
    return; // solo nos ocupamos de descargas normales
  }

  const url = new URL(peticion.url);
  if (url.origin === self.location.origin) {
    evento.respondWith(redPrimero(peticion));    // archivos de la app
  } else if (url.hostname === 'cdn.jsdelivr.net') {
    evento.respondWith(cachePrimero(peticion));  // librería de lectura de capturas
  }
});

// "Red primero": intenta descargar la versión nueva; si no hay conexión, usa la guardada
async function redPrimero(peticion) {
  const cache = await caches.open(CACHE);
  try {
        // 'no-cache' = pregunta siempre al servidor si hay versión nueva
    const respuesta = await fetch(peticion, { cache: 'no-cache' });
    if (respuesta.ok) {
      cache.put(peticion, respuesta.clone()); // actualizamos la copia
    }
    return respuesta;
  } catch (error) {
    const guardada = await cache.match(peticion, { ignoreSearch: true });
    if (guardada) {
      return guardada;
    }
    if (peticion.mode === 'navigate') {
      return cache.match('index.html'); // si piden una página, damos la principal
    }
    throw error;
  }
}

// "Caché primero": si ya lo tenemos guardado, no lo volvemos a descargar
async function cachePrimero(peticion) {
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(peticion);
  if (guardada) {
    return guardada;
  }
  const respuesta = await fetch(peticion);
  if (respuesta.ok) {
    cache.put(peticion, respuesta.clone());
  }
  return respuesta;
}