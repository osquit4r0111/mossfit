// Dos ayudas de la IA que solo salen al pulsar su botón: el análisis de la semana y «¿Qué como ahora?».
import { leerAjuste, guardarAjuste } from './datos.js';
import { esc, cuando, hora, miles, diaLocal, sumarDias } from './util.js';
import { pedirJson, usosHoy } from './gemini.js';
import { mostrarFallo } from './ajustes.js';
import { lunesDe } from './volumen.js';
import { TONO, reunir, perfil, rutinaTexto, semanaTexto, ahora, hayDatos } from './contexto.js';
import { totales } from './pantallas/comidas.js';

const texto = { type: 'string' };
const frases = (description) => ({ type: 'array', items: texto, description });

const ANALISIS = {
  ajuste: 'analisis',
  boton: 'Analizar mi semana',
  pensando: 'Analizando…',
  esquema: {
    type: 'object',
    properties: { bien: frases('Qué va bien'), flojo: frases('Qué queda flojo'), ajustes: frases('2 o 3 ajustes concretos') },
    required: ['bien', 'flojo', 'ajustes'],
  },
  preparar(d) {
    const lunes = lunesDe(d.hoy);
    const anterior = sumarDias(lunes, -7);
    if (!hayDatos(d, lunes) && !hayDatos(d, anterior)) throw new Error('Todavía no hay entrenos ni comidas de esta semana que analizar. Apunta algo y vuelve a probar.');
    return [`${TONO}\n\n${perfil(d)}\n\n${rutinaTexto(d)}\n\n${ahora(d)}\n\n${semanaTexto(d, lunes)}\n\n${semanaTexto(d, anterior)}`,
      `Analiza mi semana actual, breve: 1-3 frases de qué va bien, 1-3 de qué queda flojo y 2 o 3 ajustes concretos para los próximos días, con cifras.
La semana no ha terminado: no des por fallado lo que aún puedo hacer. Compara con la semana anterior solo si tiene datos.
Compara las calorías y la proteína medias con mis objetivos. Frases cortas, sin negritas ni títulos.`];
  },
  leer(r) {
    const lista = (l) => (Array.isArray(l) ? l.filter((f) => typeof f === 'string' && f.trim()).slice(0, 4) : []);
    const limpio = { bien: lista(r?.bien), flojo: lista(r?.flojo), ajustes: lista(r?.ajustes).slice(0, 3) };
    return limpio.ajustes.length ? limpio : null;
  },
  guardar: (nuevo, antes) => [nuevo, ...(antes ?? [])].slice(0, 12),
  vista: ([ultimo, ...anteriores] = []) => `
    <h2>Análisis de la semana</h2>
    ${ultimo ? vistaAnalisis(ultimo) : '<p class="suave">La IA repasa tus entrenos, tus series por zona y tus comidas de la semana, y te propone 2 o 3 ajustes.</p>'}
    ${anteriores.length ? `<details class="anteriores"><summary>Análisis anteriores (${anteriores.length})</summary>${anteriores.map(vistaAnalisis).join('')}</details>` : ''}`,
};

const SUGERENCIA = {
  ajuste: 'sugerencia',
  boton: '¿Qué como ahora?',
  pensando: 'Pensando opciones…',
  esquema: {
    type: 'object',
    properties: {
      opciones: { type: 'array', items: { type: 'object', properties: {
        nombre: texto, cantidades: { type: 'string', description: 'Cantidades aproximadas de cada alimento, en gramos o unidades' },
        kcal: { type: 'number' }, proteina: { type: 'number', description: 'Gramos de proteína' },
      }, required: ['nombre', 'cantidades', 'kcal', 'proteina'] } },
    },
    required: ['opciones'],
  },
  preparar(d) {
    const t = totales(d.comidas.filter((c) => c.dia === d.hoy));
    if (t.kcal >= d.kcal && t.proteina >= d.proteina) throw new Error('Ya has cumplido las calorías y la proteína de hoy. No te hace falta nada más.');
    return [`${TONO}\n\n${perfil(d)}\n\n${ahora(d)}`,
      `¿Qué como ahora? Dame 2 o 3 opciones concretas y fáciles de encontrar en España, con cantidades aproximadas, para acercarme a lo que me falta hoy, sobre todo de proteína.
Ten en cuenta la hora: si es tarde, algo ligero de preparar; si aún quedan comidas, reparte y no lo metas todo en una. No te pases de las calorías que me faltan si puedes evitarlo.
Cada opción es una alternativa completa. Da las calorías y la proteína de toda la opción. Nombre corto, sin negritas.`];
  },
  leer(r) {
    const opciones = (Array.isArray(r?.opciones) ? r.opciones : [])
      .filter((o) => o?.nombre && o.cantidades && o.kcal >= 0 && o.proteina >= 0).slice(0, 3)
      .map((o) => ({ nombre: String(o.nombre), cantidades: String(o.cantidades), kcal: Math.round(o.kcal), proteina: Math.round(o.proteina) }));
    return opciones.length ? { dia: diaLocal(), opciones } : null;
  },
  guardar: (nuevo) => nuevo,
  // Una sugerencia de otro día ya no sirve.
  vista: (s) => (s?.dia !== diaLocal() ? '' : `
    <div class="opciones">
      <p class="suave">Ideas de las ${hora(s.cuando)}, cifras aproximadas</p>
      ${s.opciones.map((o) => `<div><strong>${esc(o.nombre)}</strong><p>${esc(o.cantidades)}</p><small>${miles(o.kcal)} kcal, ${miles(o.proteina)} g de proteína</small></div>`).join('')}
    </div>`),
};

function vistaAnalisis(a) {
  const parte = (titulo, lista) => (lista.length ? `<div><h3>${titulo}</h3><ul>${lista.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>` : '');
  return `<article class="analisis"><p class="suave">${cuando(a.cuando)}</p>
    ${parte('Va bien', a.bien)}${parte('Queda flojo', a.flojo)}${parte('Ajustes', a.ajustes)}</article>`;
}

// Las peticiones viven aquí y no en la pantalla: si cambias de pestaña, la respuesta se guarda igual.
const estados = new Map([[ANALISIS, {}], [SUGERENCIA, {}]]);

async function poner(tarea, caja) {
  const estado = estados.get(tarea);
  estado.caja = caja;
  const [guardado, usos] = await Promise.all([leerAjuste(tarea.ajuste), usosHoy()]);
  if (estado.caja !== caja) return;
  caja.innerHTML = `${tarea.vista(guardado ?? undefined)}
    <div data-fallo></div>
    <button class="secundario" data-pedir ${estado.pensando ? 'disabled' : ''}>${estado.pensando ? tarea.pensando : tarea.boton}</button>
    <p class="suave usos">Usos de IA de hoy: ${usos}</p>`;
  caja.querySelector('[data-pedir]').addEventListener('click', () => lanzar(tarea));
  if (estado.fallo) mostrarFallo(caja.querySelector('[data-fallo]'), estado.fallo, () => lanzar(tarea));
}

async function lanzar(tarea) {
  const estado = estados.get(tarea);
  if (estado.pensando) return;
  estado.pensando = true;
  estado.fallo = null;
  await poner(tarea, estado.caja);
  try {
    const [sistema, pregunta] = tarea.preparar(await reunir());
    const respuesta = tarea.leer(await pedirJson({ sistema, contenidos: [{ role: 'user', parts: [{ text: pregunta }] }], esquema: tarea.esquema }));
    if (!respuesta) throw new Error('La respuesta de Gemini no se entiende.');
    await guardarAjuste(tarea.ajuste, tarea.guardar({ ...respuesta, cuando: new Date().toISOString() }, await leerAjuste(tarea.ajuste)));
  } catch (error) {
    estado.fallo = error;
  }
  estado.pensando = false;
  await poner(tarea, estado.caja);
  // El fallo se enseña una vez; al volver a entrar, la pantalla está limpia.
  if (estado.caja.isConnected) estado.fallo = null;
}

export const ponerAnalisis = (caja) => poner(ANALISIS, caja);
export const ponerSugerencia = (caja) => poner(SUGERENCIA, caja);
