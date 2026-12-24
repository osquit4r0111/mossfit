import * as datos from '../datos.js';
import { esc, num, leerNumero, aviso, abrirHoja, cuando, diaLocal, barra, UNIDAD, pesoTexto, seriesTexto, HECHO, MAS, MENOS } from '../util.js';
import { abrirFicha } from '../ficha.js';
import { cuerpo, ZONAS } from '../cuerpo.js';
import { nivelesDe, medidoresV } from '../mapa.js';
import { conActiva, lunesDe, zonasDe, seriesPorZona, previstasPorZona } from '../volumen.js';
import { avisoEntreno, avisoProteina, textoSubida } from '../avisos.js';
import { vistaSemana, resumenSemana } from '../semana.js';
import { piedra, voz } from '../musgo.js';
import { vistaProteina } from './comidas.js';
import { filaSesion, cifras } from './historial.js';
import {
  empezarDescanso, mostrarDescanso, pararDescanso, moverDescanso, alCambiarDescanso, alCorrerDescanso, reloj, pantallaEncendida,
} from '../descanso.js';
import {
  semanaActual, esRampa, siguienteDia, prepararEjercicio, ultimaVez, preguntaRir, mereceSubir,
  dolorAlto, segundosPendientes, LIMITE_SESION,
} from '../progresion.js';

let caja;      // contenedor de la pantalla
let rutina;
let plan;
let sesiones;
let activa;    // entreno en curso, o null
let elegido;   // día que se está viendo antes de empezar
let recien;    // entreno que se acaba de guardar, mientras se ve su resumen
let lista = false; // durante el entreno: la lista completa en vez del modo cabina
let alDia;     // comidas y objetivos, para el resumen al terminar
let nuevo;     // "ejercicio-serie" recién marcada, para animarla una sola vez
let marcadaA = 0;  // cuándo se marcó la última serie, para ignorar un doble toque
let fallo = false; // el último guardado automático no se ha podido escribir

// `orden` es 'empezar' cuando se llega desde el botón de Hoy.
export async function mostrar(contenedor, orden) {
  [rutina, plan, sesiones, activa] = await Promise.all([
    datos.leerAjuste('rutina'), datos.leerAjuste('plan'), datos.leerSesiones(), datos.leerAjuste('activa'),
  ]);
  caja = contenedor;
  recien = null;
  if (activa?.descanso?.fin <= Date.now()) activa.descanso = null;
  elegido = siguienteDia(rutina.planes[plan], sesiones, plan);
  caja.addEventListener('click', alPulsar);
  caja.addEventListener('input', alEscribir);
  if (orden === 'empezar') {
    history.replaceState(null, '', '#entreno');
    if (!activa) {
      acciones.empezar();
      await guardar();
    }
  }
  pintar();
}

// Al abrir la app: recupera el descanso y la pantalla encendida de un entreno a medias.
export async function reanudar() {
  const guardada = await datos.leerAjuste('activa');
  if (!guardada) return;
  mostrarDescanso(guardada.descanso);
  pantallaEncendida(true);
  document.body.classList.add('entrenando');
  document.querySelector('.abierto')?.scrollIntoView({ block: 'start' });
  const hechas = guardada.ejercicios.flatMap((ex) => ex.series).filter((s) => s.hecha).length;
  aviso(`Sigues donde estabas: ${hechas} ${hechas === 1 ? 'serie guardada' : 'series guardadas'}`);
}

alCambiarDescanso((descanso) => {
  if (!activa) return;
  activa.descanso = descanso;
  guardar();
  // En cabina, el fin del descanso deja paso a la serie. Si estás corrigiendo otra, no se te quita de las manos.
  if (!descanso && enCabina() && activa.editando == null) pintar();
});

const enCabina = () => activa && !lista && caja?.isConnected;

alCorrerDescanso((quedan, total) => {
  if (!enCabina()) return;
  if (!quedan) {
    marcadaA = Date.now();
    return pararDescanso();
  }
  const dial = caja.querySelector('.dial');
  if (!dial) return;
  dial.querySelector('strong').textContent = reloj(quedan);
  const quedanMarcas = marcasPuestas(quedan, total);
  dial.querySelectorAll('line').forEach((l, n) => l.classList.toggle('puesta', n < quedanMarcas));
});

// Guarda el entreno a medias después de cada toque y de cada tecla. Si falla, lo dice y lo reintenta.
async function guardar() {
  if (!activa) return;
  try {
    await datos.guardarAjuste('activa', activa);
    fallo = false;
  } catch {
    if (!fallo) aviso('No se está guardando. Lo sigo intentando: no cierres la app.');
    fallo = true;
    setTimeout(guardar, 2000);
  }
  const estado = document.getElementById('guardado');
  if (estado) estado.outerHTML = vistaEstado();
}

const vistaEstado = () => `<span id="guardado" class="${fallo ? 'mal' : ''}">${fallo ? 'Sin guardar, reintentando' : 'Guardado'}</span>`;

function pintar() {
  const foco = caja.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  caja.innerHTML = activa ? (lista ? vistaActiva() : vistaCabina()) : vistaPrevia();
  nuevo = null;
  document.body.classList.toggle('entrenando', !!activa);
  document.body.classList.toggle('en-cabina', !!activa && !lista);
  if (foco?.a) {
    const igual = [...caja.querySelectorAll(`[data-a="${foco.a}"]`)]
      .find((el) => el.dataset.i === foco.i && el.dataset.v === foco.v);
    igual?.focus({ preventScroll: true });
  }
}

/* ---------- Antes de empezar ---------- */

function textoSemana(semana) {
  if (esRampa(semana)) return `Semana ${semana} de rampa: menos series, 10 % menos de peso y RIR 3.`;
  if (semana >= 5 && semana <= 7) return `Semana ${semana}: última serie de aislamiento a RIR 0-1, menos en laterales.`;
  if (semana === 8) return 'Semana 8: si arrastras cansancio, haz descarga con la mitad de series, 10 % menos de peso y RIR 3-4.';
  return `Semana ${semana}: todas las series con el RIR de la tabla.`;
}

function prepararDia(dia, semana) {
  return dia.ejercicios.map(([id, series]) => prepararEjercicio(id, rutina.ejercicios[id], series, semana, sesiones));
}

function vistaPrevia() {
  if (recien) return vistaGuardado(recien);
  const dias = rutina.planes[plan];
  const toca = siguienteDia(dias, sesiones, plan);
  const semana = semanaActual(sesiones);
  const dia = dias[elegido];
  const ejercicios = prepararDia(dia, semana);
  const minutos = Math.round(segundosPendientes(ejercicios) / 60);
  const ultima = sesiones.at(-1);

  return `
    <header><h1>Entreno</h1><p class="suave">${textoSemana(semana)}</p></header>
    <section class="tarjeta destacada">
      <div><p>${elegido === toca ? 'Ahora toca' : 'Has elegido'}</p><h2 class="titular">${esc(dia.nombre)}</h2></div>
      ${barra(ejercicios.map((ex) => ex.series.map(() => false)))}
      <p>${ejercicios.length} ejercicios, ${ejercicios.flatMap((ex) => ex.series).length} series, unos ${minutos} min</p>
      ${voz(avisoEntreno(ejercicios, sesiones), sesiones)}
      <button class="principal" data-a="empezar">Empezar ${esc(dia.nombre)}</button>
      ${elegido === toca ? '' : `
        <p>Si haces este, el orden sigue desde aquí: después tocará ${esc(dias[(elegido + 1) % dias.length].nombre)}.</p>
        <button class="secundario" data-a="dia" data-v="${toca}">Volver a ${esc(dias[toca].nombre)}, el que toca</button>`}
    </section>
    <section class="bloque">
      <h3>Último entreno guardado</h3>
      <div class="tarjeta filas">${ultima ? `${filaSesion(ultima)}<a class="ver-todo" href="#historial">Ver todo el historial (${sesiones.length})</a>`
    : '<p class="suave">Ninguno todavía. Al terminar uno lo verás aquí y en Progreso.</p>'}</div>
    </section>
    <section class="bloque">
      <h3>Tu orden</h3>
      <ol class="orden">${dias.map((d, i) => vistaDia(d, i, toca)).join('')}</ol>
      <p class="suave">No depende del día de la semana. Si faltas, el que toca te espera. Pulsa un día para ver sus ejercicios.</p>
    </section>
    <section class="bloque">
      <h3>¿Cuántos días entrenas por semana?</h3>
      <div class="planes">
        ${vistaPlan(4, 'Empujes y tirones en días separados.')}
        ${vistaPlan(3, 'Pecho, espalda, hombro y brazos en cada día.')}
      </div>
      <p class="suave">Al cambiar, cambian los días de tu orden. No se borra nada y cada plan recuerda por dónde ibas.</p>
    </section>
    <section class="tarjeta">
      <h2>Ejercicios de ${esc(dia.nombre)}</h2>
      <p class="suave">Toca un ejercicio para ver cómo se hace y qué músculos trabaja.</p>
      <ol class="lista">
        ${ejercicios.map((ex) => `<li>
          <button class="ver-ficha" data-a="ficha" data-v="${ex.id}">${esc(ex.nombre)}${ex.subirA != null ? `<em>${textoSubida(ex)}</em>` : ''}</button>
          <span><b>${ex.series.length}×${ex.reps.join('-')}</b><br><span class="suave">${pesoTexto(ex.tipo, ex.series[0].kg)}</span></span>
        </li>`).join('')}
      </ol>
    </section>`;
}

function vistaDia(d, i, toca) {
  const anterior = sesiones.findLast((s) => s.plan === plan && s.diaId === d.id);
  const esUltimo = anterior && anterior === sesiones.findLast((s) => s.plan === plan);
  const hecho = anterior ? `Hecho ${cuando(anterior.inicio)}` : 'Aún sin hacer';
  const texto = i === toca ? 'Toca ahora' : esUltimo ? `Es el último que hiciste, ${cuando(anterior.inicio)}` : hecho;
  return `<li class="${i === toca ? 'toca' : anterior ? 'hecho' : ''}">
    <button data-a="dia" data-v="${i}" aria-pressed="${i === elegido}">
      <span class="paso">${i !== toca && anterior ? HECHO : i + 1}</span>
      <span><strong>${esc(d.nombre)}</strong><small>${texto}</small></span></button></li>`;
}

const vistaPlan = (n, texto) => `
  <button data-a="plan" data-v="${n}" aria-pressed="${n === plan}">
    <strong>${n} días</strong><span>${texto}</span><small>${rutina.planes[n].map((d) => esc(d.nombre)).join(', ')}</small></button>`;

// Lo primero que se ve al terminar: qué has hecho, dónde está y qué toca ahora.
function vistaGuardado(s) {
  const dias = rutina.planes[plan];
  const series = seriesPorZona([s]);
  const zonas = Object.entries(series).sort((a, b) => b[1] - a[1]);
  const semana = seriesPorZona(sesiones.filter((x) => diaLocal(x.inicio) >= lunesDe(diaLocal())));
  const deHoy = alDia.comidas.filter((c) => c.dia === diaLocal());
  const toca = dias[siguienteDia(dias, sesiones, plan)];
  return `
    <header class="guardado"><p class="suave">Entreno guardado</p><h1>${esc(s.nombre)}</h1></header>
    <section class="tarjeta destacada">
      ${cuerpo(nivelesDe(series, 'hoy'), `Zonas trabajadas: ${zonas.map(([z, n]) => `${ZONAS[z]} ${num(n)}`).join(', ')}`, { clase: 'encender' })}
      ${zonas.length ? `<p>Lo más cargado: ${zonas.slice(0, 3).map(([z, n]) => `${ZONAS[z]} (${num(n)})`).join(', ')}.</p>` : ''}
      ${cifras(s)}
      <p>Ya está en tu historial, en este dispositivo.</p>
      <a class="boton secundario" href="#historial/${encodeURIComponent(s.id)}">Ver lo que has hecho</a>
    </section>
    ${vistaSemana(sesiones, plan, { nuevo: true, arriba: piedra(resumenSemana(sesiones).hechos, { nuevo: true }) })}
    <section class="tarjeta">
      <h2>Tu día y tu semana</h2>
      <div class="previa">${vistaProteina(deHoy, alDia.objetivos)}${voz(avisoProteina(alDia.comidas, alDia.objetivos), sesiones)}</div>
      ${medidoresV(semana, previstasPorZona(rutina, plan, sesiones))}
      <p class="suave">Series de esta semana frente a tu plan.</p>
    </section>
    <section class="tarjeta">
      <div><p class="suave">Ahora toca</p><h2 class="titular">${esc(toca.nombre)}</h2></div>
      <p class="suave">El próximo día que entrenes, sea cuando sea. El orden te espera.</p>
      <button class="principal" data-a="listo">Listo</button>
    </section>`;
}

/* ---------- Entreno en curso ---------- */

function vistaActiva() {
  const todas = activa.ejercicios.flatMap((ex) => ex.series);
  const hechas = todas.filter((s) => s.hecha).length;
  return `
    <header class="fila">
      <div><h1>${esc(activa.nombre)}</h1>
        <p class="suave">Semana ${activa.semana}${activa.rampa ? ', rampa' : ''}. <span id="minutos">${minutosActiva()}</span> min. ${vistaEstado()}</p></div>
      <strong class="cuenta grande">${hechas}<small>/${todas.length}</small></strong>
    </header>
    ${barra(activa.ejercicios.map((ex) => ex.series.map((s) => s.hecha)), { nuevo })}
    <button class="secundario" data-a="lista">Volver a la cabina</button>
    ${vistaSuperseries()}
    ${activa.ejercicios.map(vistaEjercicio).join('')}
    <button class="secundario" data-a="anadir">Añadir ejercicio</button>
    <button class="${hechas === todas.length ? 'principal' : 'secundario'}" data-a="terminar">Terminar entreno</button>`;
}

/* ---------- Modo cabina: solo la serie de ahora o el descanso ---------- */

function vistaCabina() {
  const { descanso, editando } = activa;
  if (descanso && editando == null) return vistaDescanso(descanso);
  const pendiente = (ex) => ex?.series.some((s) => !s.hecha);
  const i = editando != null || pendiente(activa.ejercicios[activa.abierto]) ? activa.abierto : siguientePendiente(activa.abierto ?? -1);
  if (i < 0) return vistaFinal();
  activa.abierto = i;
  const ex = activa.ejercicios[i];
  const n = serieActual(ex);
  const s = ex.series[n];
  return `
    <section class="instrumento">
      ${mandos(`<button data-a="ficha" data-i="${i}" data-v="${ex.id}">Técnica</button>`)}
      <div class="lectura">
        <h1>${esc(ex.nombre)}</h1>
        <p><b>Serie ${n + 1} de ${ex.series.length}</b><span>${ex.reps.join('-')} reps, RIR ${esc(ex.rir)}${ex.ultimaAlLimite ? ', última 0-1' : ''}</span></p>
      </div>
      ${mereceAviso(ex) && !s.hecha ? `<button class="subida" data-a="subir" data-i="${i}">${textoSubida(ex)}<small>Toca para aplicarlo</small></button>` : ''}
      ${dolorAlto(ex) ? `<div class="avisos">${vistaAvisos(ex, i)}</div>` : ''}
      <div class="palancas">
        ${control(ex, i, 'kg', s.kg)}
        ${control(ex, i, 'reps', s.reps)}
      </div>
      ${s.hecha ? `
        <div class="pie">
          <button class="principal" data-a="cerrar-edicion" data-i="${i}">Listo</button>
          <button class="secundario" data-a="hecha" data-i="${i}" data-v="${n}">Desmarcar serie</button>
        </div>`
    : `<button class="principal enorme" data-a="hecha" data-i="${i}" data-v="${n}">Serie hecha</button>`}
    </section>`;
}

function mandos(extra = '') {
  const grupos = activa.ejercicios.map((ex) => ex.series.map((s) => s.hecha));
  const todas = grupos.flat();
  return `
    <div class="mandos">
      <button data-a="lista">Ver lista</button>${extra}
      <strong class="cuenta">${todas.filter(Boolean).length}<small>/${todas.length}</small></strong>
    </div>
    ${barra(grupos, { nuevo })}`;
}

const mereceAviso = (ex) => ex.subirA != null && ultimaVez(sesiones, ex.id)?.ejercicio.subir;
const MARCAS = 60;
const marcasPuestas = (quedan, total) => Math.ceil(MARCAS * Math.min(1, quedan / total));

function vistaDescanso({ fin, total }) {
  const quedan = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  const i = activa.abierto;
  const ex = activa.ejercicios[i];
  const ultima = ex?.series.findLastIndex((s) => s.hecha) ?? -1;
  const otro = ex?.series.some((s) => !s.hecha) ? ex : activa.ejercicios[siguientePendiente(i ?? -1)];
  const n = otro?.series.findIndex((s) => !s.hecha);
  return `
    <section class="instrumento descansando">
      ${mandos(ultima >= 0 ? `<button data-a="editar" data-i="${i}" data-v="${ultima}">Corregir</button>` : '')}
      <div class="dial" role="timer" aria-label="Descanso">
        <svg viewBox="-100 -100 200 200" aria-hidden="true">${Array.from({ length: MARCAS }, (_, m) =>
    `<line y1="-97" y2="${m % 5 ? -86 : -80}" transform="rotate(${m * 6})" class="${m < marcasPuestas(quedan, total) ? 'puesta' : ''}"/>`).join('')}</svg>
        <div><span>Descansa</span><strong>${reloj(quedan)}</strong></div>
      </div>
      ${otro ? `<div class="lectura"><p><span>Después</span></p><h2>${esc(otro.nombre)}</h2>
        <p><b>Serie ${n + 1} de ${otro.series.length}</b><span>${pesoTexto(otro.tipo, otro.series[n].kg)} × ${num(otro.series[n].reps)}</span></p></div>` : ''}
      ${ex ? preguntasCabina(ex, i) : ''}
      <div class="tiempos">
        <button data-a="descanso" data-v="-15" aria-label="Quitar 15 segundos">−15</button>
        <button data-a="descanso" data-v="15" aria-label="Añadir 15 segundos">+15</button>
        <button data-a="descanso" data-v="0">Saltar</button>
      </div>
    </section>`;
}

const preguntasCabina = (ex, i) => {
  const avisos = vistaAvisos(ex, i);
  return `${avisos ? `<div class="avisos">${avisos}</div>` : ''}${ex.hombro ? vistaDolor(ex, i) : ''}`;
};

function vistaFinal() {
  const ultimo = activa.abierto;
  return `
    <section class="instrumento final">
      ${mandos()}
      <div class="lectura"><h1>Todo hecho</h1><p><span>${esc(activa.nombre)}, ${minutosActiva()} min</span></p></div>
      <div class="repaso">${activa.ejercicios.map((ex, i) => {
    const preguntas = i === ultimo ? preguntasCabina(ex, i) : preguntaRir(ex, activa.rampa) ? vistaAvisos(ex, i) : '';
    return preguntas && `<h3>${esc(ex.nombre)}</h3>${preguntas}`;
  }).join('')}</div>
      <div class="pie">
        <button class="principal enorme" data-a="terminar">Terminar entreno</button>
        <button class="secundario" data-a="anadir">Añadir ejercicio</button>
      </div>
    </section>`;
}

const minutosActiva = () => Math.floor((Date.now() - new Date(activa.inicio)) / 60000);

setInterval(() => {
  const minutos = document.getElementById('minutos');
  if (minutos && activa) minutos.textContent = minutosActiva();
}, 10000);

function vistaSuperseries() {
  const previsto = (Date.now() - new Date(activa.inicio)) / 1000 + segundosPendientes(activa.ejercicios);
  if (previsto <= LIMITE_SESION) return '';
  const pendiente = (id) => activa.ejercicios.find((ex) => ex.id === id && ex.series.some((s) => !s.hecha));
  const parejas = activa.parejas.map((par) => par.map(pendiente)).filter((par) => par.every(Boolean));
  if (!parejas.length) return '';
  return `<div class="consejo">Vas a pasar de 1 h 30. Alterna en superserie y descansa solo tras la segunda:
    ${parejas.map(([a, b]) => `<br><strong>${esc(a.nombre)}</strong> con <strong>${esc(b.nombre)}</strong>`).join('')}</div>`;
}

function vistaEjercicio(ex, i) {
  const hechas = ex.series.filter((s) => s.hecha).length;
  const completo = hechas === ex.series.length;
  const abierto = activa.abierto === i;
  const cabecera = `
    <button class="cabecera" data-a="abrir" data-i="${i}" aria-expanded="${abierto}">
      <span><strong>${esc(ex.nombre)}</strong>
        <small>${ex.series.length}×${ex.reps.join('-')}, RIR ${esc(ex.rir)}${ex.ultimaAlLimite ? ', última 0-1' : ''}</small></span>
      <span class="cuenta ${completo ? 'ok' : ''} ${completo && nuevo?.startsWith(`${i}-`) ? 'nuevo' : ''}">${completo ? HECHO : `${hechas}/${ex.series.length}`}</span>
    </button>`;
  if (!abierto) return `<section class="tarjeta ejercicio ${completo ? 'completo' : ''}">${cabecera}</section>`;

  const actual = serieActual(ex);
  const antes = ultimaVez(sesiones, ex.id);
  return `
    <section class="tarjeta ejercicio abierto">
      ${cabecera}
      ${vistaMusculos(ex, i)}
      ${antes ? `<p class="suave">Última vez, en ${esc(antes.sesion.nombre)} (${cuando(antes.sesion.inicio)}): ${seriesTexto(ex.tipo, antes.ejercicio.series)}</p>` : ''}
      ${ex.consejo ? `<p class="suave">${esc(ex.consejo)}</p>` : ''}
      ${antes?.ejercicio.subir && ex.subirA != null && ex.series.some((s) => !s.hecha)
        ? `<button class="subida" data-a="subir" data-i="${i}">${textoSubida(ex)}<small>Llegaste al tope la última vez. Toca para aplicarlo.</small></button>` : ''}
      ${ex.series.map((s, n) => (n === actual ? vistaSerieGrande(ex, i, s, n) : vistaSerie(ex, i, s, n))).join('')}
      <div class="avisos">${vistaAvisos(ex, i)}</div>
      ${completo && siguientePendiente(i) >= 0 ? `<button class="principal" data-a="siguiente" data-i="${i}">Siguiente ejercicio</button>` : ''}
      <div class="fila">
        <button class="pequeno" data-a="mas-serie" data-i="${i}" aria-label="Añadir serie">${MAS} Serie</button>
        <button class="pequeno" data-a="menos-serie" data-i="${i}" ${ex.series.length > 1 && !ex.series.at(-1).hecha ? '' : 'disabled'} aria-label="Quitar serie">${MENOS} Serie</button>
      </div>
      ${ex.hombro ? vistaDolor(ex, i) : ''}
      <textarea rows="2" data-campo="nota" data-i="${i}" placeholder="Notas del ejercicio" aria-label="Notas de ${esc(ex.nombre)}">${esc(ex.nota)}</textarea>
    </section>`;
}

const vistaDolor = (ex, i) => `
  <div class="dolor"><span>Dolor de hombro</span>
    <button data-a="dolor" data-i="${i}" data-v="-1" aria-label="Menos dolor">${MENOS}</button>
    <strong>${ex.dolor == null ? '–' : ex.dolor}/10</strong>
    <button data-a="dolor" data-i="${i}" data-v="1" aria-label="Más dolor">${MAS}</button></div>`;

// El cuerpo con lo que llevas hoy. Al marcar una serie, sus músculos se iluminan.
function vistaMusculos(ex, i) {
  const boton = `<button class="pequeno" data-a="ficha" data-i="${i}" data-v="${ex.id}">Ver cómo se hace</button>`;
  const suyas = zonasDe(ex.id);
  if (!suyas.length) return boton;
  const hoy = diaLocal();
  const series = seriesPorZona(conActiva(sesiones, activa).filter((s) => s === activa || s.id === activa.id || diaLocal(s.inicio) === hoy));
  const principales = suyas.filter(([, parte]) => parte === 1).map(([z]) => z);
  const texto = principales.map((z) => `${ZONAS[z]}: ${num(series[z] ?? 0)}`).join('. ');
  return `
    <div class="musculos">
      ${cuerpo(nivelesDe(series, 'hoy'), `Series de hoy. ${texto}`, { nuevas: nuevo?.startsWith(`${i}-`) ? suyas.map(([z]) => z) : [] })}
      <div>${principales.map((z) => `<p><b>${num(series[z] ?? 0)}</b> ${(series[z] ?? 0) === 1 ? 'serie' : 'series'} hoy en ${ZONAS[z].toLowerCase()}</p>`).join('')}${boton}</div>
    </div>`;
}

// La serie abierta es la que has tocado para corregir o, si no, la primera sin hacer.
function serieActual(ex) {
  return activa.editando ?? ex.series.findIndex((s) => !s.hecha);
}

function vistaSerie(ex, i, s, n) {
  return `
    <div class="serie ${s.hecha ? 'hecha' : ''} ${nuevo === `${i}-${n}` ? 'nuevo' : ''}">
      <button class="serie-datos" data-a="editar" data-i="${i}" data-v="${n}" aria-label="Editar serie ${n + 1}">
        <span class="suave">${n + 1}</span> <b>${pesoTexto(ex.tipo, s.kg)}</b> × ${num(s.reps)}</button>
      <button class="marca" data-a="hecha" data-i="${i}" data-v="${n}" aria-pressed="${s.hecha}" aria-label="Serie ${n + 1} hecha">${s.hecha ? HECHO : '<i></i>'}</button>
    </div>`;
}

function control(ex, i, campo, valor) {
  const etiqueta = campo === 'kg' ? UNIDAD[ex.tipo] : 'reps';
  const modo = campo === 'reps' ? 'numeric' : ex.tipo === 'lastre' ? 'text' : 'decimal';
  return `
    <div class="control">
      <label for="${campo}-${i}">${etiqueta}</label>
      <div>
        <button data-a="${campo}" data-i="${i}" data-v="-1" aria-label="Menos ${etiqueta}">${MENOS}</button>
        <input id="${campo}-${i}" data-campo="${campo}" data-i="${i}" inputmode="${modo}" value="${num(valor)}" placeholder="?" autocomplete="off">
        <button data-a="${campo}" data-i="${i}" data-v="1" aria-label="Más ${etiqueta}">${MAS}</button>
      </div>
    </div>`;
}

function vistaSerieGrande(ex, i, s, n) {
  return `
    <div class="serie-grande">
      <span class="suave">Serie ${n + 1} de ${ex.series.length}</span>
      <div class="controles">
        ${control(ex, i, 'kg', s.kg)}
        ${control(ex, i, 'reps', s.reps)}
      </div>
      <button class="principal" data-a="hecha" data-i="${i}" data-v="${n}">${s.hecha ? 'Desmarcar serie' : 'Serie hecha'}</button>
      ${s.hecha ? `<button class="secundario" data-a="cerrar-edicion" data-i="${i}">Listo</button>` : ''}
    </div>`;
}

function vistaAvisos(ex, i) {
  if (dolorAlto(ex)) {
    return '<div class="alerta">Por encima de 2/10. Recorta recorrido, luego peso y, si sigue, para el ejercicio. No te sugeriré subir.</div>';
  }
  if (!preguntaRir(ex, activa.rampa)) return '';
  return `
    <div class="pregunta"><span>Tope en todas las series. ¿Con el RIR indicado (${esc(ex.rir)})?</span>
      <div class="segmentos">
        <button data-a="rir" data-i="${i}" data-v="si" aria-pressed="${ex.rirOk === true}">Sí, subiré</button>
        <button data-a="rir" data-i="${i}" data-v="no" aria-pressed="${ex.rirOk === false}">No, iba justo</button>
      </div></div>`;
}

// Primer ejercicio pendiente después de i; si no hay, el primero de la lista.
function siguientePendiente(i) {
  const pendiente = (ex) => ex.series.some((s) => !s.hecha);
  const despues = activa.ejercicios.findIndex((ex, n) => n > i && pendiente(ex));
  return despues >= 0 ? despues : activa.ejercicios.findIndex((ex, n) => n !== i && pendiente(ex));
}

/* ---------- Acciones ---------- */

function alEscribir(e) {
  const { campo, i } = e.target.dataset;
  if (!campo) return;
  const ex = activa.ejercicios[i];
  if (campo === 'nota') ex.nota = e.target.value;
  else cambiarSerie(ex, campo, leerNumero(e.target.value));
  // Aquí no se repinta todo: se perdería el toque que viene justo después de escribir.
  const avisos = e.target.closest('.ejercicio')?.querySelector('.avisos');
  if (campo !== 'nota' && avisos) avisos.innerHTML = vistaAvisos(ex, i);
  guardar();
}

function cambiarSerie(ex, campo, valor) {
  const n = serieActual(ex);
  if (campo === 'reps') {
    ex.series[n].reps = valor == null ? null : Math.min(100, Math.max(0, Math.round(valor)));
    return;
  }
  const kg = valor == null ? null : Math.min(500, Math.max(ex.tipo === 'lastre' ? -100 : 0, valor));
  // El peso nuevo vale también para las series que quedan, menos las que ya hayas puesto tú a mano.
  ex.series[n].propio = true;
  ex.series.forEach((s, j) => { if (j === n || (j > n && !s.hecha && !s.propio)) s.kg = kg; });
}

function alPulsar(e) {
  const boton = e.target.closest('[data-a]');
  if (!boton) return;
  const i = Number(boton.dataset.i);
  const v = boton.dataset.v;
  const ex = activa?.ejercicios[i];
  const accion = acciones[boton.dataset.a];
  // Tras marcar, otro botón aparece en el mismo sitio: un doble toque no debe marcar nada más.
  // En cabina cambia la pantalla entera, así que no vale ningún botón.
  if ((enCabina() || ['hecha', 'siguiente'].includes(boton.dataset.a)) && Date.now() - marcadaA < 400) return;
  if (accion(ex, v, i) === false) return;
  if (activa) guardar();
  pintar();
}

const acciones = {
  plan(_, v) {
    plan = Number(v);
    datos.guardarAjuste('plan', plan);
    elegido = siguienteDia(rutina.planes[plan], sesiones, plan);
  },
  dia(_, v) {
    elegido = Number(v);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  listo() {
    recien = null;
    window.scrollTo(0, 0);
  },
  empezar() {
    const dia = rutina.planes[plan][elegido];
    const semana = semanaActual(sesiones);
    const inicio = new Date().toISOString();
    activa = {
      id: inicio, inicio, plan, diaId: dia.id, nombre: dia.nombre, semana, rampa: esRampa(semana),
      parejas: dia.parejas, ejercicios: prepararDia(dia, semana), abierto: 0, editando: null, descanso: null,
    };
    lista = false;
    pantallaEncendida(true);
    window.scrollTo(0, 0);
  },
  lista() {
    lista = !lista;
    activa.editando = null;
    window.scrollTo(0, 0);
  },
  descanso(_, v) {
    if (v === '0') marcadaA = Date.now();
    moverDescanso(Number(v));
    return false;
  },
  abrir(_, v, i) {
    activa.abierto = activa.abierto === i ? null : i;
    activa.editando = null;
  },
  siguiente(_, v, i) {
    activa.abierto = siguientePendiente(i);
    activa.editando = null;
    setTimeout(() => caja.querySelector('.abierto')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  },
  editar(_, v) { activa.editando = Number(v); },
  'cerrar-edicion'() { activa.editando = null; },
  kg(ex, v) {
    const s = ex.series[serieActual(ex)];
    cambiarSerie(ex, 'kg', (s.kg ?? 0) + Number(v) * ex.paso);
  },
  reps(ex, v) {
    const s = ex.series[serieActual(ex)];
    cambiarSerie(ex, 'reps', (s.reps ?? 0) + Number(v));
  },
  subir(ex) {
    for (const s of ex.series) if (!s.hecha) Object.assign(s, { kg: ex.subirA, reps: ex.reps[0] });
    ex.subirA = null;
  },
  hecha(ex, v, i) {
    const s = ex.series[v];
    if (!s.hecha && (s.kg == null || !s.reps)) {
      aviso(s.kg == null ? 'Pon el peso. Si fue sin peso, escribe 0' : 'Pon primero las reps');
      activa.editando = Number(v);
      pintar();
      caja.querySelector(`#${s.kg == null ? 'kg' : 'reps'}-${i}`)?.focus();
      return false;
    }
    s.hecha = !s.hecha;
    ex.rirOk = null;
    activa.editando = null;
    if (!s.hecha) {
      if (!lista) pararDescanso();
      return;
    }
    marcadaA = Date.now();
    nuevo = `${i}-${v}`;
    const n = ex.series.findIndex((otra) => !otra.hecha);
    const otro = activa.ejercicios[siguientePendiente(i)];
    if (n >= 0) empezarDescanso(ex.descanso, `Serie ${n + 1} de ${ex.series.length}`);
    else if (otro) empezarDescanso(ex.descanso, otro.nombre);
    else pararDescanso();
  },
  'mas-serie'(ex) {
    ex.series.push({ ...ex.series.at(-1), hecha: false, propio: false });
    activa.editando = null;
  },
  'menos-serie'(ex) {
    ex.series.pop();
    activa.editando = null;
  },
  dolor(ex, v) {
    ex.dolor = ex.dolor == null ? (v > 0 ? 1 : 0) : Math.min(10, Math.max(0, ex.dolor + Number(v)));
  },
  rir(ex, v) { ex.rirOk = v === 'si'; },
  anadir() { hojaAnadir(); return false; },
  ficha(ex, id) { abrirFicha(id, ex?.nombre ?? rutina.ejercicios[id].nombre); return false; },
  terminar() { hojaTerminar(); return false; },
};

/* ---------- Hojas ---------- */

function hojaAnadir() {
  const enUso = new Set(activa.ejercicios.map((ex) => ex.id));
  const libres = Object.entries(rutina.ejercicios).filter(([id]) => !enUso.has(id));
  const hoja = abrirHoja(`
    <h2>Añadir ejercicio</h2>
    <form>
      <label>Nombre nuevo<input name="nombre" required maxlength="60" autocomplete="off"></label>
      <div class="trio">
        <label>Series<input name="series" type="number" inputmode="numeric" min="1" max="10" value="3" required></label>
        <label>Reps mín.<input name="min" type="number" inputmode="numeric" min="1" max="50" value="8" required></label>
        <label>Reps tope<input name="max" type="number" inputmode="numeric" min="1" max="50" value="12" required></label>
      </div>
      <button class="principal">Crear y añadir</button>
    </form>
    <h3>O elige uno de tu rutina</h3>
    <div class="opciones">${libres.map(([id, ej]) => `<button data-id="${esc(id)}">${esc(ej.nombre)}</button>`).join('')}</div>
    <button class="secundario" data-cerrar>Cancelar</button>`);

  const anadir = (id, series) => {
    const preparado = prepararEjercicio(id, rutina.ejercicios[id], series, activa.semana, sesiones);
    activa.ejercicios.push(preparado);
    activa.abierto = activa.ejercicios.length - 1;
    activa.editando = null;
    guardar();
    hoja.close();
    pintar();
  };
  hoja.querySelector('.opciones').addEventListener('click', (e) => {
    const id = e.target.closest('button')?.dataset.id;
    if (id) anadir(id, 3);
  });
  hoja.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const nombre = f.nombre.trim();
    const [min, max] = [Number(f.min), Number(f.max)];
    if (!nombre || min > max) return aviso(nombre ? 'El tope debe ser mayor que el mínimo' : 'Pon un nombre');
    const id = `propio-${Date.now()}`;
    rutina.ejercicios[id] = { nombre, musculo: '', reps: [min, max], rir: '2', descanso: 90, kg: null, paso: 2.5 };
    datos.guardarAjuste('rutina', rutina);
    anadir(id, Number(f.series));
  });
}

function hojaTerminar() {
  const hechas = activa.ejercicios.flatMap((ex) => ex.series).filter((s) => s.hecha).length;
  const total = activa.ejercicios.flatMap((ex) => ex.series).length;
  const sinResponder = activa.ejercicios.filter((ex) => preguntaRir(ex, activa.rampa) && ex.rirOk == null);
  const hoja = abrirHoja(`
    <h2>Terminar ${esc(activa.nombre)}</h2>
    <p>${hechas} de ${total} series en ${minutosActiva()} min.${hechas < total ? ' Las que faltan no se guardan.' : ''}</p>
    ${sinResponder.length ? `<div class="consejo">Te falta decir si cumpliste el RIR en: ${sinResponder.map((ex) => esc(ex.nombre)).join(', ')}. Sin eso no te sugeriré subir peso.</div>` : ''}
    <label>Notas del entreno<textarea rows="3" placeholder="Sueño, energía, molestias…">${esc(activa.nota ?? '')}</textarea></label>
    <button class="principal" data-guardar ${hechas ? '' : 'disabled'}>Guardar entreno</button>
    <button class="secundario" data-cerrar>Seguir entrenando</button>
    <button class="peligro" data-descartar>Descartar entreno</button>`);

  hoja.querySelector('textarea').addEventListener('input', (e) => {
    activa.nota = e.target.value;
    guardar();
  });

  const salir = () => {
    activa = null;
    pararDescanso(false);
    pantallaEncendida(false);
    hoja.close();
    elegido = siguienteDia(rutina.planes[plan], sesiones, plan);
    pintar();
    window.scrollTo(0, 0);
  };
  hoja.querySelector('[data-guardar]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    const sesion = resumirSesion(hoja.querySelector('textarea').value.trim());
    try {
      await datos.guardarSesion(sesion);
    } catch {
      e.target.disabled = false;
      return aviso('No se ha podido guardar. El entreno sigue abierto.');
    }
    const [comidas, objetivos] = await Promise.all([datos.leerComidas(), datos.leerAjuste('objetivos')]);
    alDia = { comidas, objetivos };
    sesiones.push(sesion);
    recien = sesion;
    salir();
  });
  const descartar = hoja.querySelector('[data-descartar]');
  descartar.addEventListener('click', async () => {
    if (!descartar.dataset.seguro) {
      descartar.dataset.seguro = '1';
      descartar.textContent = 'Toca otra vez para borrarlo';
      return;
    }
    await datos.descartarActiva();
    salir();
  });
}

function resumirSesion(nota) {
  const { id, inicio, plan: suPlan, diaId, nombre, semana, rampa } = activa;
  return {
    id, inicio, fin: new Date().toISOString(), plan: suPlan, diaId, nombre, semana, rampa, nota,
    ejercicios: activa.ejercicios.filter((ex) => ex.series.some((s) => s.hecha) || ex.nota.trim() || ex.dolor != null).map((ex) => ({
      id: ex.id, nombre: ex.nombre, tipo: ex.tipo, nota: ex.nota.trim(), dolor: ex.dolor,
      subir: mereceSubir(ex, rampa),
      series: ex.series.filter((s) => s.hecha).map(({ kg, reps }) => ({ kg, reps })),
    })),
  };
}
