// Navegación. Un apartado nuevo = un archivo en pantallas/, una línea aquí,
// un enlace en index.html y su ruta en sw.js.
import { precargarGifs } from './ficha.js';
import { prepararDatos, leerAjuste } from './datos.js';
import { aviso, diaLocal } from './util.js';
import { ponerPeso } from './volumen.js';
import { avisarNavegador, bienvenida } from './instalar.js';
import * as hoy from './pantallas/hoy.js';
import * as entreno from './pantallas/entreno.js';
import * as comidas from './pantallas/comidas.js';
import * as progreso from './pantallas/progreso.js';
import * as historial from './pantallas/historial.js';
import * as chat from './pantallas/chat.js';

const pantallas = { hoy, entreno, comidas, progreso, historial, chat };
const orden = Object.keys(pantallas);
let anterior;
let origen = '#hoy'; // desde dónde se abrió el chat, para volver ahí
let dia; // el día que se está viendo como «hoy»

async function navegar() {
  document.body.classList.remove('en-cabina');
  // #historial/<id>: lo que va tras la barra se le pasa a la pantalla.
  const [ruta, detalle] = location.hash.slice(1).split('/');
  const nombre = orden.includes(ruta) ? ruta : 'hoy';
  dia = diaLocal();
  // Historial y chat no tienen pestaña: se queda marcada aquella desde la que se llega.
  const visible = nombre === 'chat' ? origen.slice(1).split('/')[0] : nombre;
  const pestana = visible === 'historial' ? 'progreso' : visible;
  document.getElementById('ir-chat').hidden = nombre === 'chat';
  const caja = document.createElement('div');
  // Entra por el lado de la pestaña que has tocado.
  const posicion = orden.indexOf(nombre) + (detalle ? 1 : 0);
  if (anterior != null && anterior !== posicion) caja.className = posicion > anterior ? 'desde-derecha' : 'desde-izquierda';
  anterior = posicion;
  document.querySelector('nav').style.setProperty('--pestana', orden.indexOf(pestana));
  document.getElementById('pantalla').replaceChildren(caja);
  for (const enlace of document.querySelectorAll('nav a')) {
    if (enlace.hash === `#${pestana}`) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  await pantallas[nombre].mostrar(caja, detalle && decodeURIComponent(detalle), origen);
}

window.addEventListener('unhandledrejection', () => aviso('Algo ha fallado al leer o guardar los datos'));
// Si dejas la app abierta y vuelves otro día, Hoy y Comidas pasan al día nuevo.
document.addEventListener('visibilitychange', () => {
  const enEntreno = location.hash.startsWith('#entreno');
  if (!document.hidden && dia && dia !== diaLocal() && !enEntreno) navegar();
});

if (await prepararDatos()) {
  ponerPeso(await leerAjuste('pesoCuerpo'));
  // Con un entreno a medias, la app siempre vuelve a él.
  if (await leerAjuste('activa')) history.replaceState(null, '', '#entreno');
  window.addEventListener('hashchange', (e) => {
    const antes = new URL(e.oldURL).hash;
    if (location.hash.startsWith('#chat') && !antes.startsWith('#chat')) origen = antes || '#hoy';
    navegar();
  });
  await navegar();
  await entreno.reanudar();
  avisarNavegador();
} else {
  bienvenida(document.getElementById('pantalla'));
}

// Si no se puede (por ejemplo, sin https), la app funciona igual, pero necesita conexión para abrirse.
navigator.serviceWorker?.register('sw.js').catch((error) => console.warn('Sin modo sin conexión:', error.message));

// Con la app ya abierta, va guardando los GIF que falten.
setTimeout(precargarGifs, 4000);
