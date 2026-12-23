// Ajustes: una hoja que se abre desde Comidas y Progreso. De momento, solo la clave de Gemini.
// También, el aviso común de cuando la IA no puede responder.
import { leerAjuste, guardarAjuste } from './datos.js';
import { usosHoy } from './gemini.js';
import { abrirHoja, aviso, esc } from './util.js';

export const BOTON_AJUSTES = '<button class="secundario" data-ajustes>Ajustes</button>';

export async function abrirAjustes(alGuardar) {
  const [clave, hoy] = await Promise.all([leerAjuste('claveGemini'), usosHoy()]);
  const hoja = abrirHoja(`
    <h2>Ajustes</h2>
    <h3>Inteligencia artificial</h3>
    <p>${clave ? `Clave de Gemini guardada, termina en ${esc(clave.slice(-4))}.` : 'Falta tu clave de Gemini. Es gratuita y se crea en Google AI Studio.'}</p>
    <p class="suave">Usos de IA de hoy: ${hoy}. Suma fotos de comida, análisis, sugerencias y chat.</p>
    <form novalidate>
      <label>${clave ? 'Cambiar la clave' : 'Clave de Gemini'}<input class="oculta" name="clave" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Pega aquí tu clave"></label>
      <p class="alerta" role="alert" hidden></p>
      <button class="principal">Guardar clave</button>
    </form>
    ${clave ? '<button class="peligro" data-borrar>Borrar clave</button>' : ''}
    <a class="boton secundario" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Abrir Google AI Studio</a>
    <p class="suave">La clave se guarda solo en este dispositivo y no va en la copia de seguridad.</p>
    <p class="suave">Solo cuando pulsas un botón de IA se envía a Google lo necesario para responderte: tu rutina, tus objetivos, el resumen de tus entrenos y comidas, y la foto si preguntas por una comida.</p>
    <button class="secundario" data-cerrar>Cerrar</button>`);
  hoja.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nueva = e.target.clave.value.trim();
    if (!/^[\x21-\x7e]{20,}$/.test(nueva)) {
      const error = hoja.querySelector('.alerta');
      error.textContent = 'Eso no parece una clave. Cópiala entera desde Google AI Studio, sin espacios.';
      error.hidden = false;
      return;
    }
    await guardarAjuste('claveGemini', nueva);
    hoja.close();
    aviso('Clave guardada en este dispositivo');
    alGuardar?.();
  });
  hoja.querySelector('[data-borrar]')?.addEventListener('click', async () => {
    await guardarAjuste('claveGemini', null);
    hoja.close();
    aviso('Clave borrada');
  });
}

// Explica por qué no ha respondido la IA y ofrece la salida: poner la clave o reintentar.
export function mostrarFallo(caja, error, reintentar) {
  caja.innerHTML = `<div class="${error.sinClave ? 'consejo' : 'alerta'} fallo-ia" role="alert"><p></p>
    <button type="button" class="secundario">${error.sinClave ? 'Poner la clave en Ajustes' : 'Reintentar'}</button></div>`;
  caja.querySelector('p').textContent = error.message;
  caja.querySelector('button').addEventListener('click', () => (error.sinClave ? abrirAjustes(reintentar) : reintentar()));
}
