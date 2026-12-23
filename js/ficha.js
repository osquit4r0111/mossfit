// Hoja con la ficha de un ejercicio, y los GIF guardados en el dispositivo.
import { leerAjuste } from './datos.js';
import { esc, abrirHoja } from './util.js';
import { cuerpo, ZONAS } from './cuerpo.js';
import { fichas } from './fichas.js';

const CACHE_GIF = 'gifs-mossfit'; // sw.js los sirve desde aquí aunque no haya conexión
const urlGif = (id) => `https://static.exercisedb.dev/media/${id}.gif`;
const nombres = (zonas) => zonas.map((z) => ZONAS[z]).join(', ');

// Se llama solo cuando la imagen ya se ha visto bien: el servidor no deja leer la respuesta para comprobarla.
async function guardarGif(url) {
  if (!('caches' in window)) return;
  const cache = await caches.open(CACHE_GIF);
  if (await cache.match(url)) return;
  await cache.put(url, await fetch(url, { mode: 'no-cors', cache: 'force-cache' }));
}

function conPregunta(id, html) {
  const hoja = abrirHoja(`${html}
    <button class="secundario" data-preguntar>Preguntar sobre este ejercicio</button>
    <button class="secundario" data-cerrar>Cerrar</button>`);
  hoja.querySelector('[data-preguntar]').addEventListener('click', () => {
    hoja.close();
    location.hash = `#chat/${encodeURIComponent(`ejercicio:${id}`)}`;
  });
  return hoja;
}

export async function abrirFicha(id, nombre) {
  const f = fichas[id];
  if (!f) {
    return conPregunta(id, `<h2>${esc(nombre)}</h2>
      <p class="suave">Este ejercicio lo añadiste tú, así que no tiene GIF ni zonas asignadas. Tampoco cuenta en el mapa del cuerpo.</p>`);
  }
  const consejo = (await leerAjuste('rutina'))?.ejercicios[id]?.consejo;
  const niveles = Object.fromEntries([...f.secundarios.map((z) => [z, 2]), ...f.principal.map((z) => [z, 4])]);
  const hoja = conPregunta(id, `
    <h2>${esc(nombre)}</h2>
    <div class="gif"><img src="${urlGif(f.gif)}" alt="Cómo se hace: ${esc(nombre)}" width="360" height="360"></div>
    ${f.nota ? `<p class="suave">${esc(f.nota)}</p>` : ''}
    <div><h3>Equipo</h3><p>${esc(f.equipo)}</p></div>
    <div>
      <h3>Músculos</h3>
      ${cuerpo(niveles, `Principal: ${nombres(f.principal)}. Secundarios: ${nombres(f.secundarios) || 'ninguno'}.`)}
      <p class="clave"><i class="n4"></i><span><b>Principal:</b> ${nombres(f.principal)}</span></p>
      ${f.secundarios.length ? `<p class="clave"><i class="n2"></i><span><b>Secundarios:</b> ${nombres(f.secundarios)}</span></p>` : ''}
    </div>
    <div><h3>Paso a paso</h3><ol class="pasos">${f.pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>
    ${consejo ? `<p class="consejo-ficha"><b>De tu rutina:</b> ${esc(consejo)}</p>` : ''}`);
  hoja.scrollTop = 0;
  const img = hoja.querySelector('img');
  img.addEventListener('load', () => guardarGif(img.src).catch(() => {}));
  img.addEventListener('error', async () => {
    if ('caches' in window) await (await caches.open(CACHE_GIF)).delete(img.src);
    img.parentElement.innerHTML = '<p>No se ha podido cargar el GIF. La primera vez necesita conexión; después se queda guardado.</p>';
  });
}

// Baja de uno en uno los GIF que falten, para tenerlos en el gimnasio aunque no hayas abierto la ficha.
export async function precargarGifs() {
  if (!navigator.serviceWorker?.controller || !navigator.onLine) return;
  const cache = await caches.open(CACHE_GIF);
  for (const gif of new Set(Object.values(fichas).map((f) => f.gif))) {
    const url = urlGif(gif);
    if (await cache.match(url)) continue;
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      await guardarGif(url);
    } catch { return; } // sin conexión o el servidor pide calma: se sigue la próxima vez
    await new Promise((listo) => { setTimeout(listo, 1500); });
  }
}
