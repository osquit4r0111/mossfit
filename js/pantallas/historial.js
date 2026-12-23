// Historial: lista de entrenos guardados (#historial) y detalle de uno (#historial/<id>).
import { leerSesiones, leerAjuste, borrarSesion } from '../datos.js';
import { abrirFicha } from '../ficha.js';
import { siguienteDia } from '../progresion.js';
import { esc, cuando, fechaLarga, hora, duracion, serieTexto, seriesTexto, barra, aviso, abrirHoja } from '../util.js';

const enlaceSesion = (s) => `#historial/${encodeURIComponent(s.id)}`;
const contarSeries = (s) => s.ejercicios.reduce((n, ex) => n + ex.series.length, 0);
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const barraSesion = (s, clase) => barra(s.ejercicios.map((ex) => ex.series.map(() => true)), { clase });

const resumenEjercicio = ({ nombre, tipo, series }) => (series.length ? `${nombre}: ${seriesTexto(tipo, series)}` : nombre);

export function filaSesion(s) {
  const dia = new Date(s.inicio);
  return `
    <a class="sesion" href="${enlaceSesion(s)}">
      <span class="sesion-dia"><b>${dia.getDate()}</b>${dia.toLocaleDateString('es-ES', { month: 'short' })}</span>
      <span class="sesion-texto">
        <strong>${esc(s.nombre)}</strong>
        <span>${cuando(s.inicio)}, ${duracion(s)}, ${plural(contarSeries(s), 'serie', 'series')}</span>
        <small>${s.ejercicios.map((ex) => esc(resumenEjercicio(ex))).join('; ')}</small>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
    </a>`;
}

export function cifras(s) {
  return `
    <dl class="cifras">
      <div><dt>Duración</dt><dd>${duracion(s)}</dd></div>
      <div><dt>Series</dt><dd>${contarSeries(s)}</dd></div>
      <div><dt>Ejercicios</dt><dd>${s.ejercicios.length}</dd></div>
    </dl>`;
}

export async function mostrar(caja, id) {
  const sesiones = await leerSesiones();
  caja.innerHTML = id ? vistaDetalle(sesiones.find((s) => s.id === id)) : vistaLista(sesiones.reverse());
  for (const boton of caja.querySelectorAll('[data-ficha]')) {
    boton.addEventListener('click', () => abrirFicha(boton.dataset.ficha, boton.textContent));
  }
  for (const boton of caja.querySelectorAll('[data-borrar]')) {
    boton.addEventListener('click', () => {
      confirmarBorrado(sesiones.find((s) => s.id === boton.dataset.borrar), () => {
        if (id) location.replace('#historial');
        else mostrar(caja);
      });
    });
  }
}

function confirmarBorrado(s, alBorrar) {
  const hoja = abrirHoja(`
    <h2>¿Borrar ${esc(s.nombre)}?</h2>
    <p>Entreno del ${fechaLarga(s.inicio).toLowerCase()}, a las ${hora(s.inicio)}, con ${plural(contarSeries(s), 'serie', 'series')}. No se puede deshacer, salvo que lo tengas en una copia exportada.</p>
    <button class="peligro" data-si>Borrar entreno</button>
    <button class="secundario" data-cerrar>Cancelar</button>`);
  hoja.querySelector('[data-si]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      await borrarSesion(s.id);
    } catch {
      e.target.disabled = false;
      return aviso('No se ha podido borrar. El entreno sigue en tu historial.');
    }
    hoja.close();
    alBorrar();
    // El día que toca siempre se calcula con los entrenos que quedan.
    const [rutina, plan, quedan] = await Promise.all([leerAjuste('rutina'), leerAjuste('plan'), leerSesiones()]);
    const dias = rutina.planes[plan];
    aviso(`Entreno borrado. Ahora toca ${dias[siguienteDia(dias, quedan, plan)].nombre}`);
  });
}

export const PAPELERA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>';
const filaBorrable = (s) => `
  <div class="sesion-fila">${filaSesion(s)}
    <button data-borrar="${esc(s.id)}" aria-label="Borrar ${esc(s.nombre)}, ${cuando(s.inicio)}">${PAPELERA}</button></div>`;

export const volver = (destino, texto) => `
  <a class="volver" href="${destino}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${texto}</a>`;

function vistaLista(sesiones) {
  if (!sesiones.length) {
    return `${volver('#progreso', 'Progreso')}<h1>Historial</h1>
      <div class="vacio"><strong>Todavía no hay entrenos</strong>
        Cuando termines uno y toques «Guardar entreno», aparecerá aquí con sus series, pesos y duración.
        <a href="#entreno">Ir a Entreno</a></div>`;
  }
  const meses = new Map();
  for (const s of sesiones) meses.set(mes(s), [...(meses.get(mes(s)) ?? []), s]);
  return `${volver('#progreso', 'Progreso')}
    <header><h1>Historial</h1>
      <p class="suave">${plural(sesiones.length, 'entreno guardado', 'entrenos guardados')} en este dispositivo.</p></header>
    ${[...meses].map(([nombre, lista]) => `
      <section class="bloque"><h3>${nombre}</h3>
        <div class="tarjeta filas">${lista.map(filaBorrable).join('')}</div></section>`).join('')}`;
}

const mes = (s) => {
  const texto = new Date(s.inicio).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return texto[0].toUpperCase() + texto.slice(1);
};

function vistaDetalle(s) {
  if (!s) {
    return `${volver('#historial', 'Historial')}
      <div class="vacio"><strong>Este entreno no está en este dispositivo</strong>Puede que hayas importado otra copia.</div>`;
  }
  return `${volver('#historial', 'Historial')}
    <header>
      <h1>${esc(s.nombre)}</h1>
      <p class="suave">${fechaLarga(s.inicio)}, de ${hora(s.inicio)} a ${hora(s.fin)}</p>
      <p class="suave">Semana ${s.semana}${s.rampa ? ', rampa' : ''}. Plan de ${s.plan} días.</p>
    </header>
    ${barraSesion(s)}
    ${cifras(s)}
    ${s.nota ? `<section class="tarjeta"><h3>Notas del entreno</h3><p class="nota">${esc(s.nota)}</p></section>` : ''}
    ${s.ejercicios.map((ex) => `
      <section class="tarjeta detalle">
        <h2><button class="ver-ficha" data-ficha="${esc(ex.id)}">${esc(ex.nombre)}</button></h2>
        ${ex.series.length ? `<ol>${ex.series.map((x, n) => `
          <li><span class="suave">Serie ${n + 1}</span><b>${serieTexto(ex.tipo, x)}</b></li>`).join('')}</ol>`
        : '<p class="suave">Sin series hechas.</p>'}
        ${ex.dolor != null ? `<p class="suave">Dolor de hombro: ${ex.dolor}/10</p>` : ''}
        ${ex.nota ? `<p class="nota">${esc(ex.nota)}</p>` : ''}
      </section>`).join('')}
    <button class="peligro" data-borrar="${esc(s.id)}">Borrar este entreno</button>`;
}
