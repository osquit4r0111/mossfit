// Mapa del cuerpo: el calor de cada zona según los días sin entrenarla, o las series de hoy o de la semana. Lo usan Hoy y Progreso.
import { num, diaLocal, crecer } from './util.js';
import { cuerpo, ZONAS } from './cuerpo.js';
import { conActiva, lunesDe, seriesPorZona, previstasPorZona, zonasPrincipales, calorPorZona } from './volumen.js';

// Series a partir de las que empieza cada nivel de color.
const ESCALAS = { hoy: [0.5, 3, 5, 7], semana: [0.5, 4, 8, 12] };
const LEYENDAS = { hoy: ['1-2', '3-4', '5-6', '7+'], semana: ['1-3', '4-7', '8-11', '12+'] };
// El calor se va con los días: recién entrenada, 1-2, 3-4 y 5-7 días. Desde 8, o si nunca la has entrenado, fría.
const ENFRIA = [0, 2, 4, 7];
const LEYENDA_CALOR = [['4', 'Hoy'], ['3', '1-2'], ['2', '3-4'], ['1', '5-7'], ['f', '8+ días']];
const nivelCalor = (c) => { const i = c ? ENFRIA.findIndex((dias) => c.hace <= dias) : -1; return i < 0 ? 'f' : 4 - i; };
const VISTAS = { calor: 'Calor', hoy: 'Hoy', semana: 'Semana' };
const haceTexto = (hace) => (hace === 0 ? 'hoy' : hace === 1 ? 'ayer' : `hace ${hace} días`);
const cuantas = (n) => `${num(n)} ${n === 1 ? 'serie' : 'series'}`;

// Series por zona -> nivel de color de cada una.
export const nivelesDe = (series, vista) =>
  Object.fromEntries(Object.entries(series).map(([z, n]) => [z, ESCALAS[vista].filter((minimo) => n >= minimo).length]));

// Pecho y dorsales de la semana frente a tu plan.
export const medidoresV = (hechas, previstas) => `<div class="medidores-v">${['pecho', 'dorsal'].map((z) => `
  <div><div class="fila"><h3>${ZONAS[z]}</h3><span><b>${num(hechas[z] ?? 0)}</b> de ${num(previstas[z])}</span></div>
    <span class="medidor-barra"><i style="${crecer(`zona ${z}`, Math.min(100, ((hechas[z] ?? 0) / previstas[z]) * 100))}"></i></span></div>`).join('')}</div>`;

// lateral: función con lo que va al lado del cuerpo en Hoy (el anillo).
export function pintarMapa(caja, { rutina, plan, sesiones, activa }, { vista = 'calor', completo = false, lateral } = {}) {
  const hoy = diaLocal();
  const desde = vista === 'hoy' ? hoy : lunesDe(hoy);
  const todas = conActiva(sesiones, activa);
  const enRango = (lunesOHoy) => todas.filter((s) => diaLocal(s.inicio) >= lunesOHoy && diaLocal(s.inicio) <= hoy);
  const series = seriesPorZona(enRango(desde));
  const semana = seriesPorZona(enRango(lunesDe(hoy)));
  const previstas = previstasPorZona(rutina, plan, sesiones);
  const hechas = Object.entries(series).sort((a, b) => b[1] - a[1]);
  const enCalor = vista === 'calor';
  const calor = calorPorZona(todas, hoy);
  const niveles = enCalor ? Object.fromEntries(Object.keys(ZONAS).map((z) => [z, nivelCalor(calor[z])])) : nivelesDe(series, vista);
  const cuando = vista === 'hoy' ? 'hoy' : 'esta semana';
  const resumen = enCalor ? `${Object.keys(ZONAS).map((z) => `${ZONAS[z]}: ${calor[z] ? haceTexto(calor[z].hace) : 'sin entrenar'}`).join('. ')}.` : hechas.length ? `${hechas.map(([z, n]) => `${ZONAS[z]}: ${cuantas(n)}`).join('. ')}.` : `Sin series ${cuando}.`;

  // De menos a más completa según tu plan.
  const balance = [...zonasPrincipales(rutina, plan)]
    .map((z) => ({ z, hecho: semana[z] ?? 0, plan: previstas[z] }))
    .sort((a, b) => a.hecho / a.plan - b.hecho / b.plan || b.plan - a.plan);
  const flojas = balance.filter((b) => b.hecho < b.plan).slice(0, 3);

  caja.innerHTML = `
    ${completo ? '<h2>Zonas trabajadas</h2>' : ''}
    <div class="segmentos" role="group" aria-label="Zonas trabajadas">
      ${Object.entries(VISTAS).map(([v, nombre]) => `<button data-vista="${v}" aria-pressed="${vista === v}">${nombre}</button>`).join('')}
    </div>
    ${lateral ? `<div class="cabina">${lateral()}${cuerpo(niveles, resumen)}</div>${medidoresV(semana, previstas)}<p class="suave">Series de esta semana frente a tu plan.</p>` : cuerpo(niveles, resumen)}
    <div class="leyenda" aria-hidden="true">${enCalor ? LEYENDA_CALOR.map(([n, t]) => `<span><i class="n${n}"></i>${t}</span>`).join('') : `<span>Series</span>${LEYENDAS[vista].map((t, i) => `<span><i class="n${i + 1}"></i>${t}</span>`).join('')}`}</div>
    <p data-zona-tocada role="status">${enCalor ? textoCalor(calor, zonasPrincipales(rutina, plan)) : hechas.length ? `Lo más cargado ${cuando}: ${hechas.slice(0, 3).map(([z, n]) => `${ZONAS[z]} (${num(n)})`).join(', ')}.` : `Aún no hay series ${cuando}. El cuerpo se ilumina según las marques.`}</p>
    ${completo ? `
      <h3>Esta semana frente a tu plan de ${plan} días</h3>
      <ul class="balance">${balance.map(({ z, hecho, plan: p }) => `
        <li><span>${ZONAS[z]}</span><b>${num(hecho)} de ${num(p)}</b>
          <span class="medidor-barra"><i style="width:${Math.min(100, (hecho / p) * 100)}%"></i></span></li>`).join('')}</ul>
      <p class="suave">Arriba, lo que queda más flojo. Una serie cuenta 1 para el músculo principal y 0,5 para los secundarios.</p>`
    : enCalor ? '' : `<p class="suave">${flojas.length ? `Lo más flojo de la semana según tu plan: ${flojas.map(({ z, hecho, plan: p }) => `${ZONAS[z]} ${num(hecho)} de ${num(p)}`).join(', ')}.` : 'Semana completa: todas las zonas han llegado a lo que pide tu plan.'}</p>`}`;

  caja.querySelector('.segmentos').addEventListener('click', (e) => {
    const nueva = e.target.dataset.vista;
    if (!nueva || nueva === vista) return;
    pintarMapa(caja, { rutina, plan, sesiones, activa }, { vista: nueva, completo, lateral });
    caja.querySelector(`[data-vista="${nueva}"]`).focus({ preventScroll: true });
  });
  caja.querySelector('.cuerpo').addEventListener('click', (e) => {
    const zona = e.target.dataset.zona;
    if (!zona) return;
    const c = calor[zona];
    caja.querySelector('[data-zona-tocada]').textContent = enCalor
      ? `${ZONAS[zona]}: ${c ? `${cuantas(c.series)} ${haceTexto(c.hace)}` : 'aún sin entrenar'}.`
      : `${ZONAS[zona]}: ${series[zona] ? cuantas(series[zona]) : 'ninguna serie'} ${cuando}.`;
  });
}

// Qué sigue caliente y qué se enfría, solo con las zonas que tu plan trabaja.
function textoCalor(calor, zonas) {
  if (!Object.keys(calor).length) return 'Todo en frío. El cuerpo se enciende con tu primer entreno.';
  const conDias = [...zonas].map((z) => [z, calor[z]?.hace ?? Infinity]).sort((a, b) => a[1] - b[1]);
  const lista = (l) => l.map(([z, d]) => `${ZONAS[z]} (${d === Infinity ? 'sin entrenar' : haceTexto(d)})`).join(', ');
  const calientes = conDias.filter(([, d]) => d <= 2).slice(0, 2);
  const frias = conDias.filter(([, d]) => d >= 5).slice(-3).reverse();
  return `${calientes.length ? `Caliente: ${lista(calientes)}. ` : ''}${frias.length ? `Se enfría: ${lista(frias)}.` : 'Nada de tu plan se está quedando frío.'}`;
}
