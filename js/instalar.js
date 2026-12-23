// Instalarla en el iPhone: el aviso si se abre en el navegador y la bienvenida cuando aún no hay datos.
import { EN_PC } from './datos.js';
import { abrirHoja } from './util.js';
import { leer } from './pantallas/progreso.js';

const instalada = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);

const PASOS = `<ol class="pasos">
  <li>${esIphone ? 'Con esta página abierta en Safari,' : 'Abre esta misma dirección en Safari, en tu iPhone, y'} pulsa Compartir, el cuadrado con la flecha hacia arriba. Si no lo ves, está en el botón de los tres puntos.</li>
  <li>Elige «Añadir a pantalla de inicio». Puede estar más abajo en la lista.</li>
  <li>Si aparece «Abrir como app web», déjalo activado. Pulsa Añadir.</li>
  <li>Abre MossFit desde su icono.</li>
</ol>`;

// Una vez cada vez que se abre en el navegador. En el PC de casa no hace falta.
export function avisarNavegador() {
  if (EN_PC || instalada() || sessionStorage.getItem('avisoInstalar')) return;
  sessionStorage.setItem('avisoInstalar', '1');
  abrirHoja(`
    <h2>Estás en el navegador</h2>
    <p>Instala MossFit para usarla a pantalla completa. La app instalada guarda sus datos aparte: exporta antes una copia si has apuntado algo aquí.</p>
    ${PASOS}
    <button class="secundario" data-cerrar>Seguir en el navegador</button>`);
}

export function bienvenida(pantalla) {
  document.body.classList.add('sin-datos');
  const caja = document.createElement('div');
  const importar = (clase) => `<label class="${clase} boton-archivo">Importar copia<input type="file" accept=".json,application/json"></label>`;
  caja.innerHTML = `
    <img class="logo" src="iconos/icono-192.png" alt="" width="88" height="88">
    ${instalada() ? `
      <h1>Trae tus datos</h1>
      <section class="tarjeta">
        <p>MossFit está vacía. Tu rutina, tus objetivos y tu historial llegan con tu copia de seguridad.</p>
        <ol class="pasos">
          <li>En el PC, abre MossFit y entra en Progreso. Pulsa «Exportar copia».</li>
          <li>Pasa ese archivo a tu iPhone y guárdalo en Archivos.</li>
          <li>Pulsa aquí «Importar copia» y elígelo.</li>
        </ol>
        ${importar('principal')}
      </section>
      <p class="suave">La clave de Gemini no va en la copia. Después de importar, ponla en Progreso, en Ajustes.</p>` : `
      <h1>Instala MossFit</h1>
      <section class="tarjeta">
        ${PASOS}
      </section>
      <section class="tarjeta">
        <p class="suave">Importa tu copia desde la app instalada, no desde aquí: el navegador guarda los datos aparte.</p>
        ${importar('secundario')}
      </section>`}`;
  caja.querySelector('[type="file"]').addEventListener('change', leer);
  pantalla.replaceChildren(caja);
}
