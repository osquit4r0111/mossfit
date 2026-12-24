// Forma en V: series semanales de pecho y dorsales frente a tu plan, y tus medidas. Sin puntuaciones: solo lo apuntado.
import { leerAjuste, guardarAjuste } from './datos.js';
import { num, leerNumero, diaLocal, fechaDeDia, sumarDias, aviso, abrirHoja } from './util.js';
import { previstasPorZona, seriesPorZona } from './volumen.js';
import { ZONAS } from './cuerpo.js';
import { PAPELERA } from './pantallas/historial.js';

const V = ['dorsal', 'pecho'];
const MEDIDAS = { hombros: 'Hombros', pecho: 'Pecho', cintura: 'Cintura' };
const diaMes = (dia) => fechaDeDia(dia).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const signo = (n, unidad = '') => (n ? `${n > 0 ? '+' : '−'}${num(Math.abs(n))}${unidad}` : 'igual');

// Cada semana con la meta de su plan, reducida en la rampa.
function semanasV(semanas, rutina, plan, sesiones) {
  return semanas.map((s) => {
    const meta = s.actual ? previstasPorZona(rutina, plan, sesiones) : previstasPorZona(rutina, s.plan ?? plan, sesiones, s.rampa ? 1 : 3);
    const zonas = Object.fromEntries(V.map((z) => [z, { hechas: s.zonas[z]?.series ?? 0, meta: meta[z] }]));
    const suma = (campo) => V.reduce((n, z) => n + zonas[z][campo], 0);
    return { ...s, zonas, parte: Math.round((suma('hechas') / suma('meta')) * 100) };
  });
}

function tendencia(lista) {
  const [antes, ultima] = lista.filter((s) => !s.actual).slice(-2);
  if (!ultima) {
    const n = antes ? 1 : 0;
    return ['Aún sin tendencia', `Hacen falta 2 semanas terminadas para compararlas y ${n ? 'llevas 1' : 'aún no hay ninguna'}.`];
  }
  const cambio = ultima.parte - antes.parte;
  const texto = Math.abs(cambio) <= 5 ? 'Se mantiene' : cambio > 0 ? 'Va a más' : 'Va a menos';
  return [texto, `La última semana terminada hiciste el ${ultima.parte} % de las series de pecho y dorsales de tu plan. La anterior, el ${antes.parte} %.`];
}

// La V en piedra. Dorsales: anchura y punta. Pecho: profundidad del corte central. Cintura: tu medida, si la hay.
// Cada vértice va de tosco a tallado; la mitad derecha es el espejo de la izquierda.
const DIAS_V = 28;
const limitar = (n) => Math.max(0, Math.min(1, n));
const V_PUNTOS = { // [tosco, tallado, quién lo talla]
  cuello: [[100, 26], [100, 30], 'pecho'], trapecio: [[66, 24], [62, 12], 'dorsal'], hombro: [[44, 42], [8, 34], 'dorsal'],
  axila: [[38, 84], [28, 78], 'dorsal'], cintura: [[44, 134], [72, 130], 'cintura'], punta: [[64, 160], [96, 170], 'dorsal'],
  clavicula: [[72, 50], [50, 42], 'pecho'], pectoral: [[70, 74], [48, 86], 'pecho'], esternon: [[100, 58], [100, 96], 'pecho'],
};
const GOLPES = { trapecio: [5, 7], hombro: [9, -6], axila: [-8, 9], cintura: [7, 6], punta: [-9, -5], clavicula: [4, -5], pectoral: [-5, 6] };

function verticesV(partes, talla) {
  const lado = (derecha) => Object.fromEntries(Object.entries(V_PUNTOS).map(([k, [a, b, quien]]) => {
    const p = partes[quien];
    const golpe = derecha ? GOLPES[k] ?? [0, 0] : [0, 0]; // sin trabajar, los dos lados no son iguales
    const fin = k === 'cintura' && talla != null ? [48 + 30 * talla, b[1]] : b;
    const x = a[0] + (fin[0] - a[0]) * p + golpe[0] * (1 - p);
    const y = a[1] + (fin[1] - a[1]) * p + golpe[1] * (1 - p);
    return [k, [Math.round((derecha ? 200 - x : x) * 10) / 10, Math.round(y * 10) / 10]];
  }));
  return [lado(false), lado(true)];
}

function escultura(sesiones, rutina, plan, medidas) {
  const desde = sumarDias(diaLocal(), 1 - DIAS_V);
  const hechas = seriesPorZona(sesiones.filter((s) => diaLocal(s.inicio) >= desde));
  const semana = previstasPorZona(rutina, plan, sesiones, 3);
  const zonas = V.map((z) => [z, hechas[z] ?? 0, semana[z] * (DIAS_V / 7)]);
  const [dorsal, pecho] = zonas.map(([, n, meta]) => limitar(n / meta));
  const m = medidas.filter((x) => x.hombros && x.cintura).at(-1);
  const talla = m ? limitar((m.hombros / m.cintura - 1.1) / 0.5) : null;
  const linea = (puntos) => puntos.map((p) => p.join()).join(' ');
  const borde = ([i, d]) => [i.cuello, i.trapecio, i.hombro, i.axila, i.cintura, i.punta, d.punta, d.cintura, d.axila, d.hombro, d.trapecio];
  const lados = verticesV({ dorsal, pecho, cintura: talla == null ? dorsal : 1 }, talla);
  const caras = ([v, tonos]) => [
    [v.cuello, v.trapecio, v.clavicula], [v.trapecio, v.hombro, v.clavicula], [v.hombro, v.axila, v.pectoral, v.clavicula],
    [v.cuello, v.clavicula, v.pectoral, v.esternon], [v.axila, v.cintura, v.pectoral],
    [v.pectoral, v.cintura, v.punta, [100, v.punta[1]], v.esternon],
  ].map((c, n) => `<polygon class="cara-${tonos[n]}" points="${linea(c)}"/>`).join('');
  const filo = (hecho, puntos) => (hecho ? `<polyline class="filo" points="${linea(puntos)}"/>` : '');
  const [i, d] = lados;
  const texto = zonas.map(([z, n, meta]) => `${ZONAS[z]}, ${num(n)} de ${num(meta)} series`).join('; ');
  return `
    <figure class="escultura">
      <svg viewBox="0 0 200 180" role="img" aria-label="Tu V tallada en piedra con los últimos ${DIAS_V} días. ${texto}">
        <polygon class="plano" points="${linea(borde(verticesV({ dorsal: 1, pecho: 1, cintura: 1 }, talla)))}"/>
        ${[[i, [3, 3, 2, 3, 1, 2]], [d, [2, 1, 1, 2, 0, 1]]].map(caras).join('')}
        ${filo(dorsal === 1, [i.hombro, i.axila, i.cintura, i.punta, d.punta, d.cintura, d.axila, d.hombro])}
        ${filo(pecho === 1, [i.clavicula, i.pectoral, i.esternon, d.pectoral, d.clavicula])}
      </svg>
      <figcaption>
        <dl class="cifras">${zonas.map(([z, n, meta]) => `<div><dt>${ZONAS[z]}</dt><dd>${num(n)}<small> de ${num(meta)} series</small></dd></div>`).join('')}</dl>
        <p class="suave">Últimos ${DIAS_V} días frente a 4 semanas completas de tu plan. Los dorsales abren y afilan la V; el pecho talla el centro.${m ? ` La cintura sigue tu medida del ${diaMes(m.dia)}.` : ''} El trazo discontinuo es la V terminada.</p>
      </figcaption>
    </figure>`;
}

const TOPE = 1.25; // una semana por encima de la meta asoma sobre la línea
const vistaBarras = (lista, zona) => {
  const ahora = lista.at(-1).zonas[zona];
  return `
    <div class="v-zona">
      <div class="fila"><h3>${ZONAS[zona]}</h3><span><b>${num(ahora.hechas)}</b> de ${num(ahora.meta)} series esta semana</span></div>
      <div class="v-barras" aria-hidden="true">${lista.map((s) => {
    const { hechas, meta } = s.zonas[zona];
    return `<i class="${hechas >= meta ? 'cumplida' : ''}" style="height:${(Math.min(TOPE, hechas / meta) / TOPE) * 100}%"></i>`;
  }).join('')}</div>
    </div>`;
};

function vistaMedidas(medidas) {
  const campos = Object.keys(MEDIDAS).filter((c) => medidas.some((m) => m[c]));
  if (!campos.length) {
    return '<p class="suave">Mide hombros, pecho y cintura con una cinta cada 3 o 4 semanas. Con dos medidas verás cómo cambian.</p>';
  }
  const serie = (c) => medidas.filter((m) => m[c]);
  const proporcion = medidas.filter((m) => m.hombros && m.cintura);
  const ratio = (m) => Math.round((m.hombros / m.cintura) * 100) / 100;
  return `
    <dl class="cifras">${campos.map((c) => {
    const s = serie(c);
    return `<div><dt>${s.length > 1 ? `${signo(Math.round((s.at(-1)[c] - s[0][c]) * 10) / 10, ' cm')} desde ${diaMes(s[0].dia)}` : diaMes(s[0].dia)}</dt>
      <dd>${num(s.at(-1)[c])}<small> cm</small></dd><dt>${MEDIDAS[c]}</dt></div>`;
  }).join('')}</dl>
    ${campos.filter((c) => serie(c).length > 1).map((c) => linea(serie(c), c)).join('')}
    ${proporcion.length ? `<p>Hombros entre cintura: <b>${num(ratio(proporcion.at(-1)))}</b>${proporcion.length > 1 ? `. El ${diaMes(proporcion[0].dia)} era ${num(ratio(proporcion[0]))}` : ''}. Cuanto más alto, más V.</p>` : ''}`;
}

function linea(serie, campo) {
  const valores = serie.map((m) => m[campo]);
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  const t = serie.map((m) => fechaDeDia(m.dia).getTime());
  const puntos = valores.map((v, i) => `${((t[i] - t[0]) / (t.at(-1) - t[0])) * 100},${max === min ? 16 : 29 - ((v - min) / (max - min)) * 26}`).join(' ');
  return `<div class="v-linea"><span>${MEDIDAS[campo]}</span><svg viewBox="0 0 100 32" preserveAspectRatio="none" role="img"
    aria-label="${MEDIDAS[campo]}: ${serie.map((m) => `${diaMes(m.dia)}, ${num(m[campo])} cm`).join('; ')}"><polyline points="${puntos}"/></svg></div>`;
}

export async function ponerFormaV(caja, { rutina, plan, sesiones, semanas }) {
  const medidas = (await leerAjuste('medidas')) ?? [];
  const lista = semanasV(semanas, rutina, plan, sesiones);
  const [titulo, detalle] = tendencia(lista);
  caja.innerHTML = `
    <div><p class="suave">Tu forma en V</p><h2 class="titular">${titulo}</h2></div>
    ${escultura(sesiones, rutina, plan, medidas)}
    <p>${detalle}</p>
    ${V.map((z) => vistaBarras(lista, z)).join('')}
    <p class="suave">Una barra por semana, la última es esta. La línea es lo que pide tu plan.</p>
    <details><summary>Ver los números</summary>
      <table class="semanas"><thead><tr><th>Semana del</th>${V.map((z) => `<th>${ZONAS[z]}</th>`).join('')}</tr></thead>
        <tbody>${[...lista].reverse().map((s) => `<tr><td>${diaMes(s.lunes)}${s.actual ? ', en curso' : s.rampa ? ', rampa' : ''}</td>
          ${V.map((z) => `<td>${num(s.zonas[z].hechas)} de ${num(s.zonas[z].meta)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>
    <h3>Medidas</h3>
    ${vistaMedidas(medidas)}
    <button class="secundario" data-medidas>Apuntar medidas</button>`;
  caja.querySelector('[data-medidas]').addEventListener('click', () => abrirMedidas(medidas, () => ponerFormaV(caja, { rutina, plan, sesiones, semanas })));
}

function abrirMedidas(medidas, alCambiar) {
  const hoy = diaLocal();
  const deHoy = medidas.find((m) => m.dia === hoy) ?? {};
  const hoja = abrirHoja(`
    <h2>Medidas de hoy</h2>
    <p class="suave">En centímetros y todas opcionales. Hombros por lo más ancho, con los brazos caídos. Cintura a la altura del ombligo, sin meter tripa.</p>
    <form novalidate>
      <div class="trio">${Object.entries(MEDIDAS).map(([c, nombre]) => `<label>${nombre}<input name="${c}" inputmode="decimal" autocomplete="off" value="${num(deHoy[c])}"></label>`).join('')}</div>
      <button class="principal">Guardar medidas</button>
    </form>
    ${medidas.length ? `<h3>Apuntadas</h3><ul class="lista">${[...medidas].reverse().map((m) => `<li><span>${fechaDeDia(m.dia).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}<br>
      <span class="suave">${Object.keys(MEDIDAS).filter((c) => m[c]).map((c) => `${MEDIDAS[c]} ${num(m[c])}`).join(', ')}</span></span>
      <button class="icono" data-borrar="${m.dia}" aria-label="Borrar las medidas del ${diaMes(m.dia)}">${PAPELERA}</button></li>`).join('')}</ul>` : ''}
    <button class="secundario" data-cerrar>Cerrar</button>`);
  const guardar = async (lista, texto) => {
    try { await guardarAjuste('medidas', lista); } catch { return aviso('No se han podido guardar las medidas'); }
    hoja.close();
    aviso(texto, true);
    alCambiar();
  };
  hoja.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nueva = { dia: hoy };
    for (const c of Object.keys(MEDIDAS)) {
      const texto = e.target[c].value.trim();
      const cm = leerNumero(texto);
      if (texto && !(cm >= 30 && cm <= 250)) return aviso(`Revisa ${MEDIDAS[c].toLowerCase()}: escribe los centímetros, por ejemplo 80,5`);
      if (texto) nueva[c] = cm;
    }
    if (Object.keys(nueva).length === 1) return aviso('Escribe al menos una medida');
    guardar([...medidas.filter((m) => m.dia !== hoy), nueva].sort((a, b) => (a.dia < b.dia ? -1 : 1)), 'Medidas guardadas');
  });
  hoja.querySelector('.lista')?.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-borrar]');
    if (!boton) return;
    if (!boton.dataset.seguro) { boton.dataset.seguro = '1'; boton.classList.add('peligro'); return aviso('Toca otra vez para borrar esas medidas'); }
    guardar(medidas.filter((m) => m.dia !== boton.dataset.borrar), 'Medidas borradas');
  });
}
