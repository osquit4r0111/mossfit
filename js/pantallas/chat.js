// Chat con la IA. #chat es el general; #chat/ejercicio:<id> y #chat/comida:<id> llevan eso como contexto.
import { leerAjuste, guardarAjuste, leerFoto, leerSesiones } from '../datos.js';
import { esc, cuando, abrirHoja, aviso } from '../util.js';
import { pedir, parteFoto, usosHoy } from '../gemini.js';
import { mostrarFallo } from '../ajustes.js';
import { lunesDe } from '../volumen.js';
import { musguito } from '../musgo.js';
import { TONO, reunir, perfil, rutinaTexto, semanaTexto, ahora, nombreDe, sobreTexto } from '../contexto.js';
import { volver, PAPELERA } from './historial.js';

const MEMORIA = 20; // mensajes anteriores que se envían con cada pregunta
const EJEMPLOS = {
  general: ['¿Cómo voy esta semana?', '¿Qué me falta para llegar a la proteína?', '¿Qué priorizo en el próximo entreno?'],
  ejercicio: ['¿Subo peso la próxima vez?', '¿En qué me fijo para hacerlo bien?', '¿Por qué lo cambio si no hay máquina libre?'],
  comida: ['¿Encaja en mi objetivo?', '¿Cómo la mejoro?', '¿Cuadra con lo que llevo hoy?'],
};
const CRUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
const ENVIAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

// Vive fuera de la pantalla: puedes salir mientras responde y la respuesta se guarda igual.
let caja;
let sobre; // { tipo, id, nombre } o null
let borrador = '';
let enCurso; // AbortController de la pregunta en marcha
let fallo;
let avatar = ''; // Musguito, según cómo va la semana

const leerChat = async () => (await leerAjuste('chat')) ?? [];

export async function mostrar(contenedor, detalle, origen) {
  caja = contenedor;
  sobre = null;
  if (detalle) {
    const corte = detalle.indexOf(':');
    const pedido = { tipo: detalle.slice(0, corte), id: detalle.slice(corte + 1) };
    const nombre = nombreDe(await reunir(), pedido);
    if (nombre) sobre = { ...pedido, nombre };
    else history.replaceState(null, '', '#chat');
  }
  avatar = musguito(await leerSesiones());
  if (caja !== contenedor) return;
  caja.classList.add('chat');
  caja.innerHTML = `
    <header>${volver(origen, 'Volver')}
      <div class="chat-titulo">${avatar}<h1>Musguito</h1><button data-vaciar aria-label="Borrar el historial del chat" hidden>${PAPELERA}</button></div>
      <p class="suave" data-usos></p>
    </header>
    <div class="mensajes" role="log" aria-live="polite"></div>
    <form class="redactar">
      ${sobre ? `<p class="etiqueta"><span><small>${sobre.tipo === 'comida' ? 'Comida' : 'Ejercicio'}</small> ${esc(sobre.nombre)}</span>
        <button type="button" data-quitar aria-label="Quitar ${esc(sobre.nombre)} y volver al chat general">${CRUZ}</button></p>` : ''}
      <div><textarea name="pregunta" rows="1" aria-label="Tu pregunta" placeholder="${sobre ? `Pregunta sobre ${sobre.tipo === 'comida' ? 'esta comida' : 'este ejercicio'}` : 'Pregunta lo que quieras'}">${esc(borrador)}</textarea>
        <button class="enviar" aria-label="Enviar">${ENVIAR}</button></div>
    </form>`;

  const formulario = caja.querySelector('form');
  const campo = formulario.pregunta;
  const crecer = () => { campo.style.height = 'auto'; campo.style.height = `${Math.min(campo.scrollHeight + 2, 160)}px`; };
  crecer();
  campo.addEventListener('input', () => { borrador = campo.value; crecer(); });
  // Con teclado de ordenador, Intro envía. En el móvil, Intro es un salto de línea.
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || !matchMedia('(pointer: fine)').matches) return;
    e.preventDefault();
    formulario.requestSubmit();
  });
  formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pregunta = campo.value.trim();
    if (!pregunta || enCurso) return;
    campo.value = borrador = '';
    crecer();
    await preguntar(pregunta);
  });
  caja.querySelector('[data-quitar]')?.addEventListener('click', () => location.replace('#chat'));
  caja.querySelector('[data-vaciar]').addEventListener('click', confirmarVaciar);
  await pintar();
}

async function pintar() {
  const esta = caja;
  const [mensajes, usos] = await Promise.all([leerChat(), usosHoy()]);
  if (esta !== caja || !caja.isConnected) return;
  caja.querySelector('[data-usos]').textContent = `Usos de IA de hoy: ${usos}`;
  caja.querySelector('[data-vaciar]').hidden = !mensajes.length;
  caja.querySelector('.enviar').disabled = !!enCurso;
  const lista = caja.querySelector('.mensajes');
  const sinRespuesta = mensajes.at(-1)?.de === 'yo' && !enCurso;
  const ejemplos = EJEMPLOS[sobre?.tipo ?? 'general'];
  lista.innerHTML = `
    ${mensajes.length ? '' : '<p class="suave">Conoce tu rutina, tus objetivos y tu semana. Pregúntale lo que quieras de entreno o comida.</p>'}
    ${mensajes.map((m) => `<div class="mensaje ${m.de}">${m.sobre && m.de === 'yo' ? `<small>Sobre ${esc(m.sobre.nombre)}</small>` : ''}${m.de === 'ia' ? formato(m.texto) : `<p>${esc(m.texto)}</p>`}<time>${cuando(m.cuando)}</time></div>`).join('')}
    ${enCurso ? `<div class="pensando" role="status">${avatar}<div class="mensaje ia">Pensando…</div></div>` : ''}
    <div data-fallo></div>
    ${!enCurso && !sinRespuesta && (sobre || !mensajes.length) ? `<div class="ejemplos">${ejemplos.map((t) => `<button type="button">${t}</button>`).join('')}</div>` : ''}`;
  if (sinRespuesta) mostrarFallo(lista.querySelector('[data-fallo]'), fallo ?? new Error('Esta pregunta se quedó sin respuesta.'), responder);
  for (const boton of lista.querySelectorAll('.ejemplos button')) boton.addEventListener('click', () => preguntar(boton.textContent));
  if (mensajes.length) window.scrollTo(0, document.documentElement.scrollHeight);
}

async function preguntar(texto) {
  if (enCurso) return;
  enCurso = new AbortController(); // desde ya, para que un doble toque no la mande dos veces
  // Se guarda antes de preguntar: si falla la conexión, no se pierde.
  await guardarAjuste('chat', [...await leerChat(), { de: 'yo', texto, cuando: new Date().toISOString(), ...(sobre && { sobre }) }]);
  enCurso = null;
  await responder();
}

// Contesta a la última pregunta guardada.
async function responder() {
  if (enCurso) return;
  const esta = enCurso = new AbortController();
  fallo = null;
  await pintar();
  try {
    const mensajes = await leerChat();
    const tema = mensajes.at(-1).sobre;
    const texto = await pedir({ sistema: await sistema(tema), contenidos: await contenidos(mensajes, tema), cancelar: esta.signal });
    if (enCurso !== esta) return; // has borrado el historial mientras tanto
    await guardarAjuste('chat', [...mensajes, { de: 'ia', texto, cuando: new Date().toISOString() }]);
  } catch (error) {
    if (enCurso !== esta) return;
    fallo = error;
  }
  enCurso = null;
  await pintar();
}

async function sistema(tema) {
  const d = await reunir();
  const partes = [`${TONO}
Responde breve, como en un chat de móvil: ve al grano y usa como mucho unas 150 palabras, salvo que pida más detalle. Puedes usar **negrita** y listas con guiones, nada más: ni tablas ni títulos.`,
  perfil(d), rutinaTexto(d), ahora(d), semanaTexto(d, lunesDe(d.hoy))];
  if (tema && nombreDe(d, tema)) partes.push(sobreTexto(d, tema));
  return partes.join('\n\n');
}

// Los últimos mensajes, empezando por uno tuyo y sin dos turnos seguidos de la misma persona, como pide la API.
async function contenidos(mensajes, tema) {
  const turnos = [];
  for (const m of mensajes.slice(-MEMORIA)) {
    const role = m.de === 'yo' ? 'user' : 'model';
    if (!turnos.length && role === 'model') continue;
    const parte = { text: m.sobre ? `[Sobre ${m.sobre.tipo === 'comida' ? 'la comida' : 'el ejercicio'}: ${m.sobre.nombre}] ${m.texto}` : m.texto };
    if (turnos.at(-1)?.role === role) turnos.at(-1).parts.push(parte);
    else turnos.push({ role, parts: [parte] });
  }
  const foto = tema?.tipo === 'comida' && await leerFoto(tema.id);
  if (foto) turnos.at(-1).parts.unshift(parteFoto(foto));
  return turnos;
}

function confirmarVaciar() {
  const hoja = abrirHoja(`
    <h2>¿Borrar el historial del chat?</h2>
    <p>Se borran todas las preguntas y respuestas. Tus entrenos, comidas y análisis no se tocan.</p>
    <button class="peligro" data-si>Borrar historial</button>
    <button class="secundario" data-cerrar>Cancelar</button>`);
  hoja.querySelector('[data-si]').addEventListener('click', async () => {
    enCurso?.abort();
    enCurso = null;
    fallo = null;
    await guardarAjuste('chat', []);
    hoja.close();
    aviso('Historial del chat borrado');
    pintar();
  });
}

// Solo párrafos, listas y negritas; todo lo demás se enseña tal cual, nunca como HTML.
function formato(texto) {
  const linea = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let html = '';
  let abierta = '';
  const cerrar = (nueva) => { if (abierta !== nueva) { html += (abierta && `</${abierta}>`) + (nueva && `<${nueva}>`); abierta = nueva; } };
  for (const cruda of texto.split('\n')) {
    const t = cruda.trim();
    if (!t) continue;
    const punto = t.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)$/);
    cerrar(punto ? (punto[1] ? 'ol' : 'ul') : '');
    html += punto ? `<li${punto[1] ? ` value="${punto[1]}"` : ''}>${linea(punto[2])}</li>` : `<p>${linea(t.replace(/^#+\s*/, ''))}</p>`;
  }
  cerrar('');
  return html;
}
