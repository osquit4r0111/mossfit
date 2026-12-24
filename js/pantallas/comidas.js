// Comidas de un día: #comidas (hoy) o #comidas/AAAA-MM-DD (un día anterior).
import { leerComidas, leerFoto, guardarComida, borrarComida, leerAjuste, leerSesiones } from '../datos.js';
import {
  esc, num, leerNumero, leerEntero, miles, diaLocal, fechaDeDia, sumarDias, fechaLarga, hora, medidor, anillo, aviso, abrirHoja,
} from '../util.js';
import { abrirAjustes, BOTON_AJUSTES } from '../ajustes.js';
import { estimar } from '../estimar.js';
import { avisoProteina } from '../avisos.js';
import { usosHoy } from '../gemini.js';
import { voz } from '../musgo.js';
import { lunesDe } from '../volumen.js';
import { PAPELERA, plural, volver } from './historial.js';

const DIAS_VISIBLES = 7;
let recien; // la comida recién guardada entra animada, una sola vez
const LADO_FOTO = 900; // píxeles del lado mayor: se ve bien y ocupa unos 100 KB

export const totales = (comidas) => ({
  kcal: comidas.reduce((n, c) => n + c.kcal, 0),
  proteina: comidas.reduce((n, c) => n + c.proteina, 0),
});

const pie = (valor, objetivo, unidad) => {
  const falta = Math.round((objetivo - valor) * 10) / 10;
  if (falta > 0) return `Faltan ${miles(falta)} ${unidad}`;
  return falta ? `Objetivo cumplido, ${miles(-falta)} ${unidad} por encima` : 'Objetivo cumplido';
};

// Frente a tus objetivos: la proteína en un anillo y las calorías en una barra. También se usan en Hoy.
export function vistaProteina(comidas, { proteina }) {
  const lleva = totales(comidas).proteina;
  return `<div class="proteina">${anillo('Proteína', lleva, proteina, 'g')}<h3>Proteína</h3><p class="suave">${pie(lleva, proteina, 'g')}</p></div>`;
}
export function vistaCalorias(comidas, objetivos) {
  const { kcal } = totales(comidas);
  const meta = objetivos.kcal ?? objetivos.kcalMin;
  return medidor('Calorías', kcal, meta, 'kcal', pie(kcal, meta, 'kcal'));
}

const textoComida = (c) => `${miles(c.kcal)} kcal, ${miles(c.proteina)} g de proteína`;

export async function mostrar(caja, detalle) {
  const hoy = diaLocal();
  const dia = /^\d{4}-\d\d-\d\d$/.test(detalle) && detalle < hoy ? detalle : hoy;
  const [todas, objetivos, sesiones] = await Promise.all([leerComidas(), leerAjuste('objetivos'), leerSesiones()]);
  const comidas = todas.filter((c) => c.dia === dia);
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(dia), i))
    .map((d) => ({ dia: d, comidas: todas.filter((c) => c.dia === d) }));
  const conFoto = new Set([...comidas.filter((c) => c.foto), ...semana.flatMap((d) => paraMosaico(d.comidas))]);
  const fotos = new Map(await Promise.all([...conFoto].map(async (c) => [c.id, await leerFoto(c.id)])));
  const otros = [...new Set(todas.map((c) => c.dia))].filter((d) => d !== dia && d !== hoy).sort().reverse();
  const consejo = dia === hoy ? avisoProteina(todas, objetivos) : '';
  const flecha = (n, texto, trazo) => {
    const destino = sumarDias(dia, n);
    return `<a class="boton" ${destino > hoy ? 'aria-disabled="true"' : `href="#comidas/${destino}"`} aria-label="${texto}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trazo}"/></svg></a>`;
  };

  caja.innerHTML = `
    ${dia === hoy ? '' : volver('#comidas', 'Comidas de hoy')}
    <h1>Comidas</h1>
    <div class="dias">${flecha(-1, 'Día anterior', 'M15 5l-7 7 7 7')}
      <strong>${nombreDia(dia, hoy)}</strong>${flecha(1, 'Día siguiente', 'M9 5l7 7-7 7')}</div>
    <section class="tarjeta destacada">
      <div class="nutricion">${vistaProteina(comidas, objetivos)}${vistaCalorias(comidas, objetivos)}</div>
      ${voz(consejo, sesiones)}
      <button class="principal" data-nueva>Añadir comida</button>
    </section>
    ${mosaico(semana, fotos, objetivos, dia, hoy)}
    <section class="bloque">
      <h3>${comidas.length ? plural(comidas.length, 'comida', 'comidas') : 'Sin comidas apuntadas'}</h3>
      ${comidas.length ? `<div class="tarjeta filas">${comidas.map((c) => vistaComida(c, fotos.get(c.id))).join('')}</div>`
    : `<p class="suave">${dia === hoy ? 'Apunta la primera del día con su nombre, calorías y proteína. La foto es opcional.' : 'Si se te olvidó alguna, puedes añadirla ahora a este día.'}</p>`}
    </section>
    ${otros.length ? `
      <section class="bloque">
        <h3>Días anteriores</h3>
        <div class="tarjeta filas">${otros.map((d, i) => vistaDia(d, todas.filter((c) => c.dia === d), hoy, i >= DIAS_VISIBLES)).join('')}
          ${otros.length > DIAS_VISIBLES ? `<button class="secundario" data-todos>Ver todos los días (${otros.length})</button>` : ''}</div>
      </section>` : ''}
    ${BOTON_AJUSTES}`;

  recien = null;

  const repintar = () => mostrar(caja, dia);
  const buscar = (id) => comidas.find((c) => c.id === id);
  caja.querySelector('[data-nueva]').addEventListener('click', () => abrirComida({ dia }, repintar));
  for (const boton of caja.querySelectorAll('[data-editar]')) {
    boton.addEventListener('click', () => abrirComida(buscar(boton.dataset.editar), repintar));
  }
  for (const boton of caja.querySelectorAll('[data-borrar]')) {
    boton.addEventListener('click', () => confirmarBorrado(buscar(boton.dataset.borrar), repintar));
  }
  caja.querySelector('[data-ajustes]').addEventListener('click', () => abrirAjustes());
  caja.querySelector('[data-todos]')?.addEventListener('click', (e) => {
    for (const fila of caja.querySelectorAll('.sesion[hidden]')) fila.hidden = false;
    e.target.remove();
  });
}

// La semana de un vistazo: tus fotos de cada día con su anillo de proteína encima. Tocar un día lo abre.
const FOTOS_POR_DIA = 3;
const paraMosaico = (comidas) => comidas.filter((c) => c.foto).slice(-FOTOS_POR_DIA);
function mosaico(semana, fotos, { proteina }, dia, hoy) {
  const conComidas = semana.filter((d) => d.comidas.length);
  const cumplidos = conComidas.filter((d) => totales(d.comidas).proteina >= proteina).length;
  const loseta = ({ dia: d, comidas }) => {
    const nombre = fechaDeDia(d).toLocaleDateString('es-ES', { weekday: 'short' });
    const rotulo = `<span class="loseta-dia">${nombre} ${fechaDeDia(d).getDate()}</span>`;
    if (d > hoy) return `<span class="loseta futura" aria-hidden="true">${rotulo}</span>`;
    const lleva = totales(comidas).proteina;
    const imagenes = paraMosaico(comidas).map((c) => fotos.get(c.id)).filter(Boolean);
    return `<a class="loseta" href="#comidas${d === hoy ? '' : `/${d}`}" ${d === dia ? 'aria-current="date"' : ''}
      aria-label="${fechaLarga(fechaDeDia(d))}: ${comidas.length ? `${plural(comidas.length, 'comida', 'comidas')}, ${miles(lleva)} de ${miles(proteina)} g de proteína` : 'sin comidas apuntadas'}">
      <span class="loseta-fotos">${imagenes.map((f) => `<img src="${esc(f)}" alt="">`).join('')}</span>
      ${rotulo}${comidas.length ? anillo('Proteína', Math.round(lleva), proteina, 'g', (lleva / proteina) * 100) : ''}</a>`;
  };
  return `
    <section class="bloque">
      <h3>${dia >= lunesDe(hoy) ? 'Esta semana' : `Semana del ${fechaDeDia(semana[0].dia).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`}</h3>
      <div class="mosaico">${semana.map(loseta).join('')}
        <p class="loseta-suma">${conComidas.length
    ? `<b>${cumplidos}</b><span>${cumplidos === 1 ? 'día' : 'días'} con tu proteína, de ${conComidas.length} con comidas</span>`
    : 'Tus fotos irán llenando la semana'}</p></div>
    </section>`;
}

function nombreDia(dia, hoy) {
  if (dia === hoy) return 'Hoy';
  return dia === sumarDias(hoy, -1) ? 'Ayer' : fechaLarga(fechaDeDia(dia));
}

function vistaComida(c, foto) {
  // La hora solo tiene sentido si se apuntó ese mismo día.
  const cuando = diaLocal(c.id) === c.dia ? `Apuntada a las ${hora(c.id)}` : 'Apuntada otro día';
  return `
    <div class="sesion-fila">
      <button class="comida ${c.id === recien ? 'nuevo' : ''}" data-editar="${esc(c.id)}" aria-label="Ver o editar ${esc(c.nombre)}">
        ${foto ? `<img class="miniatura" src="${esc(foto)}" alt="">`
    : '<span class="miniatura foto-hueco"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18M4 3v5a3 3 0 006 0V3M17 21v-7M17 14c-2.500 0-3-3-3-5.500S15.500 3 17 3z"/></svg></span>'}
        <span class="sesion-texto"><strong>${esc(c.nombre)}</strong><span>${textoComida(c)}</span><small>${cuando}</small></span>
      </button>
      <button data-borrar="${esc(c.id)}" aria-label="Borrar ${esc(c.nombre)}">${PAPELERA}</button>
      <a class="preguntar" href="#chat/${encodeURIComponent(`comida:${c.id}`)}">Preguntar sobre esta comida</a>
    </div>`;
}

function vistaDia(dia, comidas, hoy, oculto) {
  const fecha = fechaDeDia(dia);
  return `
    <a class="sesion" href="#comidas/${esc(dia)}" ${oculto ? 'hidden' : ''}>
      <span class="sesion-dia"><b>${fecha.getDate()}</b>${fecha.toLocaleDateString('es-ES', { month: 'short' })}</span>
      <span class="sesion-texto"><strong>${nombreDia(dia, hoy)}</strong>
        <span>${textoComida(totales(comidas))}</span><small>${plural(comidas.length, 'comida', 'comidas')}</small></span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
    </a>`;
}

// Hoja para añadir (sin id) o para ver y editar una comida guardada.
export async function abrirComida(comida, alCambiar) {
  const [guardada, todas, objetivos] = await Promise.all([comida.foto ? leerFoto(comida.id) : null, leerComidas(), leerAjuste('objetivos')]);
  const sinEsta = totales(todas.filter((c) => c.dia === comida.dia && c.id !== comida.id)).proteina;
  let ingredientes = comida.ingredientes ?? [];
  let foto; // undefined = sin cambios, null = quitada, texto = nueva
  const hoja = abrirHoja(`
    <h2>${comida.id ? 'Editar comida' : 'Añadir comida'}</h2>
    <form novalidate>
      <div class="marco"><img class="foto-grande" alt="Foto de la comida" hidden></div>
      <div class="dos">
        <label class="secundario boton boton-archivo"><span data-texto-foto></span><input type="file" accept="image/*"></label>
        <button type="button" class="peligro" data-quitar>Quitar foto</button>
      </div>
      <div class="ia" data-ia>
        <button type="button" class="secundario" data-estimar>Estimar con IA</button>
        <p class="suave" data-contador></p>
        <p role="status" data-estado hidden></p>
      </div>
      <div class="previa" data-previa hidden></div>
      <label>Nombre<input name="nombre" autocomplete="off" maxlength="120" value="${esc(comida.nombre)}"></label>
      <div class="dos">
        <label>Calorías (kcal)<input name="kcal" inputmode="numeric" autocomplete="off" value="${num(comida.kcal)}"></label>
        <label>Proteína (g)<input name="proteina" inputmode="decimal" autocomplete="off" value="${num(comida.proteina)}"></label>
      </div>
      <div data-desglose></div>
      <p class="alerta" role="alert" hidden></p>
      <button class="principal">${comida.id ? 'Guardar cambios' : 'Guardar comida'}</button>
    </form>
    ${comida.id ? '<button class="peligro" data-borrar>Borrar comida</button>' : ''}
    <button class="secundario" data-cerrar>Cancelar</button>`);
  // Un toque fuera no cierra: se perdería lo escrito.
  hoja.addEventListener('click', (e) => { if (e.target === hoja) e.stopImmediatePropagation(); }, true);

  const formulario = hoja.querySelector('form');
  const error = hoja.querySelector('[role="alert"]');
  const guardar = hoja.querySelector('.principal');
  const fallo = (texto) => { error.textContent = texto; error.hidden = !texto; };
  const pintarFoto = () => {
    const actual = foto === undefined ? guardada : foto;
    const imagen = hoja.querySelector('.foto-grande');
    imagen.hidden = !actual;
    if (actual) imagen.src = actual;
    hoja.querySelector('[data-quitar]').hidden = !actual;
    hoja.querySelector('[data-ia]').hidden = !actual;
    hoja.querySelector('[data-texto-foto]').textContent = actual ? 'Cambiar foto' : 'Añadir foto';
    hoja.querySelector('.dos').style.gridTemplateColumns = actual ? '' : '1fr';
  };
  pintarFoto();

  /* Estimación con IA: rellena los campos, pero nunca guarda ni impide escribir. */
  const boton = hoja.querySelector('[data-estimar]');
  const estado = hoja.querySelector('[data-estado]');
  const decir = (texto, clase = 'suave') => { estado.textContent = texto; estado.className = clase; estado.hidden = !texto; };
  const pintarDesglose = () => {
    hoja.querySelector('[data-desglose]').innerHTML = ingredientes.length ? `
      <h3>Desglose aproximado</h3>
      <ul class="desglose">${ingredientes.map((i) => `<li><span>${esc(i.nombre)}</span><span>${miles(i.gramos)} g</span></li>`).join('')}</ul>` : '';
  };
  const contar = async () => { hoja.querySelector('[data-contador]').textContent = `Usos de IA de hoy: ${await usosHoy()}`; };
  const escritos = new Set(); // lo que escribes tú no lo pisa una estimación en marcha
  formulario.addEventListener('input', (e) => escritos.add(e.target.name));
  let enMarcha;
  // Tras una estimación: cómo quedaría la proteína del día. Se rellena desde lo que ya llevabas.
  const previa = hoja.querySelector('[data-previa]');
  let desde = Math.min(100, (sinEsta / objetivos.proteina) * 100);
  const pintarPrevia = () => {
    const total = sinEsta + (leerNumero(formulario.proteina.value) || 0);
    previa.innerHTML = `${anillo('Proteína del día', total, objetivos.proteina, 'g', desde)}<p><strong>Con esta comida</strong><br><span class="suave">${pie(total, objetivos.proteina, 'g')}. Cuenta cuando la guardes.</span></p>`;
    previa.hidden = false;
    desde = Math.min(100, (total / objetivos.proteina) * 100);
  };
  formulario.proteina.addEventListener('change', () => { if (!previa.hidden) pintarPrevia(); });
  const marco = hoja.querySelector('.marco');
  const parar = () => { marco.classList.remove('escaneando'); enMarcha?.abort(); enMarcha = null; boton.disabled = false; boton.textContent = 'Estimar con IA'; decir(''); };
  hoja.addEventListener('close', parar);

  const pedirEstimacion = async () => {
    parar();
    const clave = await leerAjuste('claveGemini');
    if (!clave) {
      decir('Para estimar falta tu clave gratuita de Gemini. ', 'consejo');
      const enlace = document.createElement('button');
      enlace.type = 'button';
      enlace.className = 'secundario';
      enlace.textContent = 'Poner la clave en Ajustes';
      enlace.addEventListener('click', () => abrirAjustes(pedirEstimacion));
      estado.append(enlace, 'También puedes escribir los valores a mano.');
      return;
    }
    parar(); // por si has pulsado dos veces seguidas
    const esta = enMarcha = new AbortController();
    boton.disabled = true;
    boton.textContent = 'Estimando…';
    marco.classList.add('escaneando');
    marco.scrollIntoView({ block: 'nearest' });
    decir('Unos segundos. Mientras tanto puedes escribir los valores a mano.');
    let plato;
    let problema;
    try {
      plato = await estimar({ foto: foto ?? guardada, pista: formulario.nombre.value.trim(), cancelar: esta.signal });
    } catch (e) {
      problema = e.message;
    }
    contar();
    if (enMarcha !== esta) return; // has cambiado la foto o cerrado la hoja
    parar();
    if (problema) return decir(`${problema} Escribe los valores a mano.`, 'alerta');
    for (const campo of ['nombre', 'kcal', 'proteina']) {
      if (!escritos.has(campo)) formulario[campo].value = plato[campo];
    }
    ingredientes = plato.ingredientes;
    pintarDesglose();
    pintarPrevia();
    fallo('');
    decir('Es una estimación: revísala y corrige lo que haga falta antes de guardar.');
  };
  boton.addEventListener('click', () => {
    // Al pedirla tú, se recalculan las cifras; un nombre ya puesto se respeta y ayuda a acertar.
    escritos.clear();
    if (formulario.nombre.value.trim()) escritos.add('nombre');
    pedirEstimacion();
  });
  contar();
  pintarDesglose();

  hoja.querySelector('[data-quitar]').addEventListener('click', () => { foto = null; ingredientes = []; previa.hidden = true; parar(); pintarFoto(); pintarDesglose(); });
  hoja.querySelector('[type="file"]').addEventListener('change', async (e) => {
    const archivo = e.target.files[0];
    e.target.value = '';
    if (!archivo) return;
    guardar.disabled = true;
    try {
      foto = await reducir(archivo);
      ingredientes = [];
      previa.hidden = true;
      parar();
      fallo('');
      pintarFoto();
      pintarDesglose();
      // Sola, únicamente en una comida nueva y con clave: sin ella no se avisa hasta que pulses el botón.
      if (!comida.id && await leerAjuste('claveGemini')) pedirEstimacion();
    } catch {
      fallo('No se ha podido abrir esa foto. Prueba con otra.');
    }
    guardar.disabled = false;
  });
  hoja.querySelector('[data-borrar]')?.addEventListener('click', () => {
    hoja.close();
    confirmarBorrado(comida, alCambiar);
  });

  formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = formulario.nombre.value.trim();
    const kcal = leerEntero(formulario.kcal.value);
    const proteina = leerNumero(formulario.proteina.value);
    if (!nombre) return fallo('Escribe el nombre de la comida.');
    if (!(kcal >= 0) || kcal == null) return fallo('Escribe las calorías con un número. Una estimación vale.');
    if (!(proteina >= 0) || proteina == null) return fallo('Escribe la proteína con un número. Si no tiene, pon 0.');
    guardar.disabled = true;
    try {
      const id = comida.id ?? new Date().toISOString();
      await guardarComida({
        id, dia: comida.dia, nombre, kcal, proteina,
        foto: foto === undefined ? !!comida.foto : !!foto,
        ...(ingredientes.length && { ingredientes }),
      }, foto);
      recien = id;
    } catch {
      guardar.disabled = false;
      return fallo('No se ha podido guardar. Puede que falte espacio en el dispositivo.');
    }
    hoja.close();
    aviso(comida.id ? 'Cambios guardados' : 'Comida guardada', true);
    alCambiar();
  });
}

function confirmarBorrado(c, alBorrar) {
  const hoja = abrirHoja(`
    <h2>¿Borrar ${esc(c.nombre)}?</h2>
    <p>${textoComida(c)}${c.foto ? ', con su foto' : ''}. No se puede deshacer, salvo que la tengas en una copia exportada.</p>
    <button class="peligro" data-si>Borrar comida</button>
    <button class="secundario" data-cerrar>Cancelar</button>`);
  hoja.querySelector('[data-si]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      await borrarComida(c.id);
    } catch {
      e.target.disabled = false;
      return aviso('No se ha podido borrar. La comida sigue guardada.');
    }
    hoja.close();
    aviso('Comida borrada');
    alBorrar();
  });
}

// Encoge la foto antes de guardarla: una del móvil pesa varios megas.
async function reducir(archivo) {
  const imagen = new Image();
  imagen.src = URL.createObjectURL(archivo);
  try {
    await imagen.decode();
    const escala = Math.min(1, LADO_FOTO / Math.max(imagen.naturalWidth, imagen.naturalHeight));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.naturalWidth * escala);
    lienzo.height = Math.round(imagen.naturalHeight * escala);
    lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL('image/jpeg', 0.75);
  } finally {
    URL.revokeObjectURL(imagen.src);
  }
}
