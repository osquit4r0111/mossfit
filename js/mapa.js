// Mapa del cuerpo con lo entrenado hoy o esta semana. Lo usan Hoy y Progreso.
import { num, diaLocal, crecer } from './util.js';
import { cuerpo, ZONAS } from './cuerpo.js';
import { conActiva, lunesDe, seriesPorZona, previstasPorZona, zonasPrincipales } from './volumen.js';

// Series a partir de las que empieza cada nivel de color.
const ESCALAS = { hoy: [0.5, 3, 5, 7], semana: [0.5, 4, 8, 12] };
const LEYENDAS = { hoy: ['1-2', '3-4', '5-6', '7+'], semana: ['1-3', '4-7', '8-11', '12+'] };
const cuantas = (n) => `${num(n)} ${n === 1 ? 'serie' : 'series'}`;

// Series por zona -> nivel de color de cada una.
export const nivelesDe = (series, vista) =>
  Object.fromEntries(Object.entries(series).map(([z, n]) => [z, ESCALAS[vista].filter((minimo) => n >= minimo).length]));

// Pecho y dorsales de la semana frente a tu plan.
export const medidoresV = (hechas, previstas) => `<div class="medidores-v">${['pecho', 'dorsal'].map((z) => `
  <div><div class="fila"><h3>${ZONAS[z]}</h3><span><b>${num(hechas[z] ?? 0)}</b> de ${num(previstas[z])}</span></div>
    <span class="medidor-barra"><i style="${crecer(`zona ${z}`, Math.min(100, ((hechas[z] ?? 0) / previstas[z]) * 100))}"></i></span></div>`).join('')}</div>`;

// lateral: función con lo que va al lado del cuerpo en Hoy (el anillo).
export function pintarMapa(caja, { rutina, plan, sesiones, activa }, { vista = 'hoy', completo = false, lateral } = {}) {
  const hoy = diaLocal();
  const desde = vista === 'hoy' ? hoy : lunesDe(hoy);
  const todas = conActiva(sesiones, activa);
  const enRango = (lunesOHoy) => todas.filter((s) => diaLocal(s.inicio) >= lunesOHoy && diaLocal(s.inicio) <= hoy);
  const series = seriesPorZona(enRango(desde));
  const semana = seriesPorZona(enRango(lunesDe(hoy)));
  const previstas = previstasPorZona(rutina, plan, sesiones);
  const hechas = Object.entries(series).sort((a, b) => b[1] - a[1]);
  const niveles = nivelesDe(series, vista);
  const cuando = vista === 'hoy' ? 'hoy' : 'esta semana';
  const resumen = hechas.length ? `${hechas.map(([z, n]) => `${ZONAS[z]}: ${cuantas(n)}`).join('. ')}.` : `Sin series ${cuando}.`;

  // De menos a más completa según tu plan.
  const balance = [...zonasPrincipales(rutina, plan)]
    .map((z) => ({ z, hecho: semana[z] ?? 0, plan: previstas[z] }))
    .sort((a, b) => a.hecho / a.plan - b.hecho / b.plan || b.plan - a.plan);
  const flojas = balance.filter((b) => b.hecho < b.plan).slice(0, 3);

  caja.innerHTML = `
    ${completo ? '<h2>Zonas trabajadas</h2>' : ''}
    <div class="segmentos" role="group" aria-label="Zonas trabajadas">
      <button data-vista="hoy" aria-pressed="${vista === 'hoy'}">Hoy</button>
      <button data-vista="semana" aria-pressed="${vista === 'semana'}">Esta semana</button>
    </div>
    ${lateral ? `<div class="cabina">${lateral()}${cuerpo(niveles, resumen)}</div>${medidoresV(semana, previstas)}<p class="suave">Series de esta semana frente a tu plan.</p>` : cuerpo(niveles, resumen)}
    <div class="leyenda" aria-hidden="true"><span>Series</span>${LEYENDAS[vista].map((t, i) => `<span><i class="n${i + 1}"></i>${t}</span>`).join('')}</div>
    <p data-zona-tocada role="status">${hechas.length ? `Lo más cargado ${cuando}: ${hechas.slice(0, 3).map(([z, n]) => `${ZONAS[z]} (${num(n)})`).join(', ')}.` : `Aún no hay series ${cuando}. El cuerpo se ilumina según las marques.`}</p>
    ${completo ? `
      <h3>Esta semana frente a tu plan de ${plan} días</h3>
      <ul class="balance">${balance.map(({ z, hecho, plan: p }) => `
        <li><span>${ZONAS[z]}</span><b>${num(hecho)} de ${num(p)}</b>
          <span class="medidor-barra"><i style="width:${Math.min(100, (hecho / p) * 100)}%"></i></span></li>`).join('')}</ul>
      <p class="suave">Arriba, lo que queda más flojo. Una serie cuenta 1 para el músculo principal y 0,5 para los secundarios.</p>`
    : `<p class="suave">${flojas.length ? `Lo más flojo de la semana según tu plan: ${flojas.map(({ z, hecho, plan: p }) => `${ZONAS[z]} ${num(hecho)} de ${num(p)}`).join(', ')}.` : 'Semana completa: todas las zonas han llegado a lo que pide tu plan.'}</p>`}`;

  caja.querySelector('.segmentos').addEventListener('click', (e) => {
    const nueva = e.target.dataset.vista;
    if (!nueva || nueva === vista) return;
    pintarMapa(caja, { rutina, plan, sesiones, activa }, { vista: nueva, completo, lateral });
    caja.querySelector(`[data-vista="${nueva}"]`).focus({ preventScroll: true });
  });
  caja.querySelector('.cuerpo').addEventListener('click', (e) => {
    const zona = e.target.dataset.zona;
    if (zona) caja.querySelector('[data-zona-tocada]').textContent = `${ZONAS[zona]}: ${series[zona] ? cuantas(series[zona]) : 'ninguna serie'} ${cuando}.`;
  });
}
