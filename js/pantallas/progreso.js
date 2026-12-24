import { exportar, importar, esCopiaValida, leerAjuste, guardarAjuste, leerSesiones } from '../datos.js';
import { aviso, abrirHoja, fecha, num, leerNumero, leerEntero, miles, cuando, horaExacta, diaLocal, fechaDeDia } from '../util.js';
import { filaSesion, plural } from './historial.js';
import { pintarMapa } from '../mapa.js';
import { ZONAS } from '../cuerpo.js';
import { abrirAjustes, BOTON_AJUSTES } from '../ajustes.js';
import { ponerAnalisis } from '../consejos.js';
import { ponerFormaV } from '../formav.js';
import { conActiva, porSemana, veredicto, zonasPrincipales, PESO_CUERPO } from '../volumen.js';

export async function mostrar(caja) {
  const [objetivos, sesiones, ultimaCopia, rutina, plan, activa] = await Promise.all([
    leerAjuste('objetivos'), leerSesiones(), leerAjuste('ultimaCopia'),
    leerAjuste('rutina'), leerAjuste('plan'), leerAjuste('activa'),
  ]);
  const semanas = porSemana(conActiva(sesiones, activa), diaLocal());
  caja.innerHTML = `
    <h1>Progreso</h1>
    <section class="tarjeta destacada" data-v></section>
    <section class="tarjeta" data-mapa></section>
    <section class="tarjeta" data-analisis></section>
    ${vistaZonas(semanas, zonasPrincipales(rutina, plan))}
    <section class="bloque">
      <h3>Historial de entrenos</h3>
      ${sesiones.length ? `
        <div class="tarjeta filas">${sesiones.slice(-3).reverse().map(filaSesion).join('')}
          <a class="ver-todo" href="#historial">Ver todo el historial (${sesiones.length})</a></div>`
    : '<div class="tarjeta"><p class="suave">Aquí aparecerá cada entreno en cuanto lo guardes, con sus series, pesos y duración.</p></div>'}
    </section>
    <section class="tarjeta">
      <h2>Copia de seguridad</h2>
      <p class="suave">Un archivo JSON con tu rutina, tus objetivos, todo el historial, el entreno que tengas a medias, tus comidas con sus fotos, tus pasos, tus medidas, el chat y los análisis de la IA. Tu clave de Gemini no va. Guárdalo fuera del móvil.</p>
      <p data-ultima>${textoCopia(ultimaCopia)}</p>
      <p class="exportada" data-exportada role="status" hidden></p>
      <button class="principal" data-exportar>Exportar copia</button>
      <label class="secundario boton-archivo">Importar copia<input type="file" accept=".json,application/json"></label>
      <p class="suave">Importar sustituye lo que haya en este dispositivo. Antes te pide confirmación.</p>
    </section>
    <section class="tarjeta">
      <h2>Objetivos diarios</h2>
      <form>
        <label>Calorías (kcal)<input name="kcal" inputmode="numeric" autocomplete="off" value="${num(objetivos.kcal ?? objetivos.kcalMin)}"></label>
        <label>Proteína (g)<input name="proteina" inputmode="numeric" autocomplete="off" value="${num(objetivos.proteina)}"></label>
        <button class="secundario">Guardar objetivos</button>
      </form>
    </section>
    ${BOTON_AJUSTES}
    <p class="suave">El peso, las fotos de progreso y los rangos llegan más adelante.</p>`;
  pintarMapa(caja.querySelector('[data-mapa]'), { rutina, plan, sesiones, activa }, { vista: 'semana', completo: true });
  ponerFormaV(caja.querySelector('[data-v]'), { rutina, plan, sesiones, semanas });
  ponerAnalisis(caja.querySelector('[data-analisis]'));
  for (const boton of caja.querySelectorAll('[data-zona-detalle]')) {
    boton.addEventListener('click', () => abrirZona(boton.dataset.zonaDetalle, semanas));
  }
  caja.querySelector('[data-ajustes]').addEventListener('click', () => abrirAjustes());
  caja.querySelector('[data-exportar]').addEventListener('click', async () => {
    const confirmacion = caja.querySelector('[data-exportada]');
    confirmacion.hidden = true;
    const hecho = await descargar();
    if (!hecho) return;
    caja.querySelector('[data-ultima]').textContent = textoCopia(hecho.fecha);
    confirmacion.textContent = hecho.texto;
    confirmacion.hidden = false;
    aviso('Copia exportada');
  });
  caja.querySelector('[type="file"]').addEventListener('change', leer);
  caja.querySelector('form').addEventListener('submit', guardarObjetivos);
}

/* ---------- Progreso por zona ---------- */

const diaMes = (dia) => fechaDeDia(dia).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const kgDe = (semana, zona) => semana.zonas[zona]?.kg ?? 0;

function barrasZona(semanas, zona) {
  const maximo = Math.max(1, ...semanas.map((s) => kgDe(s, zona)));
  return `<span class="barras-zona" aria-hidden="true">${semanas.map((s) =>
    `<i class="${s.actual ? 'en-curso' : ''}" style="height:${(kgDe(s, zona) / maximo) * 100}%"></i>`).join('')}</span>`;
}

function vistaZonas(semanas, principales) {
  const conDatos = Object.keys(ZONAS).filter((z) => semanas.some((s) => s.zonas[z]?.series));
  const tarjeta = (zona) => {
    const v = veredicto(semanas, zona);
    return `<button data-zona-detalle="${zona}"><strong>${ZONAS[zona]}</strong>${barrasZona(semanas, zona)}
      <span class="${v.baja ? 'baja' : ''}">${v.texto}</span><small>${miles(Math.round(kgDe(semanas.at(-1), zona)))} kg esta semana</small></button>`;
  };
  const apoyo = conDatos.filter((z) => !principales.has(z));
  return `<section class="bloque"><h3>Progreso por zona</h3>
    ${conDatos.length ? `
      <p class="suave">Kilos por repeticiones de cada semana, hasta 8. La barra clara es la semana en curso. Toca una zona para ver sus números.</p>
      <div class="zonas">${conDatos.filter((z) => principales.has(z)).map(tarjeta).join('')}</div>
      ${apoyo.length ? `<details><summary>Zonas que solo trabajan de apoyo (${apoyo.length})</summary><div class="zonas">${apoyo.map(tarjeta).join('')}</div></details>` : ''}`
    : '<div class="tarjeta"><p class="suave">Aquí verás el volumen semanal de cada zona en cuanto marques tu primera serie.</p></div>'}
  </section>`;
}

function abrirZona(zona, semanas) {
  const v = veredicto(semanas, zona);
  const sinPeso = semanas.reduce((n, s) => n + (s.zonas[zona]?.sinPeso ?? 0), 0);
  abrirHoja(`
    <h2>${ZONAS[zona]}: ${v.texto.replace(/^\S /, '').toLowerCase()}</h2>
    <p>${v.detalle}</p>
    <div class="grafica-zona">${barrasZona(semanas, zona)}</div>
    <table class="semanas"><thead><tr><th>Semana del</th><th>Series</th><th>Volumen</th></tr></thead>
      <tbody>${[...semanas].reverse().map((s) => `<tr><td>${diaMes(s.lunes)}${s.actual ? ', en curso' : s.rampa ? ', rampa' : ''}</td>
        <td>${num(s.zonas[zona]?.series ?? 0)}</td><td>${miles(Math.round(kgDe(s, zona)))} kg</td></tr>`).join('')}</tbody></table>
    ${sinPeso ? `<p>${plural(sinPeso, 'serie hecha sin peso apuntado', 'series hechas sin peso apuntado')}: cuentan como series, pero no suman kilos.</p>` : ''}
    <p class="suave">Volumen es peso por repeticiones. Las mancuernas y los ejercicios a un brazo cuentan los dos lados. Si la zona es secundaria, suma la mitad. En dominadas y fondos se usa tu peso, ${num(PESO_CUERPO)} kg, menos la ayuda o más el lastre; en el crunch inverso, un 35 % aproximado de tu peso.</p>
    <button class="secundario" data-cerrar>Cerrar</button>`);
}

const contenidoCopia = ({ sesiones, comidas = [] }) => `${plural(sesiones.length, 'entreno', 'entrenos')} y ${plural(comidas.length, 'comida', 'comidas')}`;
const textoCopia = (iso) => (iso ? `Última exportación: ${cuando(iso, horaExacta)}.` : 'Todavía no has exportado ninguna copia.');

async function guardarObjetivos(e) {
  e.preventDefault();
  const kcal = leerEntero(e.target.kcal.value);
  const proteina = leerNumero(e.target.proteina.value);
  if (!(kcal > 0 && proteina > 0)) return aviso('Escribe un número mayor que cero en los dos');
  await guardarAjuste('objetivos', { ...(await leerAjuste('objetivos')), kcal, proteina });
  aviso('Objetivos guardados');
}

// Devuelve la hora y el texto de confirmación, o null si no se ha exportado.
async function descargar() {
  const ahora = new Date();
  const copia = await exportar();
  const nombre = `mossfit-${ahora.toLocaleString('sv-SE').replace(' ', '-').replaceAll(':', '')}.json`;
  const archivo = new File([JSON.stringify(copia, null, 1)], nombre, { type: 'application/json' });
  const contenido = `${nombre}, con ${contenidoCopia(copia)}`;
  const hecho = async (texto) => {
    const fecha = ahora.toISOString();
    await guardarAjuste('ultimaCopia', fecha);
    return { fecha, texto };
  };
  // En el móvil se abre Compartir, para guardarlo en Archivos o enviarlo. En Windows se descarga siempre.
  const movil = matchMedia('(pointer: coarse)').matches && !navigator.platform.startsWith('Win');
  if (movil && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo] });
      return hecho(`Copia guardada o enviada: ${contenido}.`);
    } catch (error) {
      if (error.name === 'AbortError') {
        aviso('No se ha exportado: has cerrado la ventana de Compartir');
        return null;
      }
      // Si Compartir falla, se descarga como en el ordenador.
    }
  }
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
  return hecho(`Copia descargada en tu carpeta de descargas: ${contenido}.`);
}

export async function leer(e) {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  let copia;
  try { copia = JSON.parse(await archivo.text()); } catch { /* se avisa abajo */ }
  if (!esCopiaValida(copia)) return aviso('Ese archivo no es una copia de MossFit');

  const hoja = abrirHoja(`
    <h2>¿Sustituir tus datos?</h2>
    <p>La copia es del ${fecha(copia.fecha)} y tiene ${contenidoCopia(copia)}. Se borrará lo que haya ahora en este dispositivo.</p>
    <button class="principal" data-si>Importar y sustituir</button>
    <button class="secundario" data-cerrar>Cancelar</button>`);
  hoja.querySelector('[data-si]').addEventListener('click', async () => {
    try {
      await importar(copia);
      location.reload();
    } catch {
      aviso('No se ha podido importar. Tus datos siguen como estaban.');
    }
  });
}
