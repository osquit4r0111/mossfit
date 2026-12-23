// Conexión con Gemini: la usan la estimación por foto, el análisis, la sugerencia y el chat.
import { leerAjuste, guardarAjuste } from './datos.js';
import { diaLocal } from './util.js';

const MODELO = 'gemini-3.5-flash-lite'; // si Google lo retira, basta con cambiar este nombre
const ESPERA = 30000;

export async function usosHoy() {
  const contador = await leerAjuste('estimaciones');
  return contador?.dia === diaLocal() ? contador.n : 0;
}

// contenidos: [{ role: 'user' | 'model', parts }]. Con esquema, el texto que devuelve es JSON.
// Lanza un Error con el motivo en claro; si lo que falta es la clave, lleva sinClave.
export async function pedir({ sistema, contenidos, esquema, cancelar }) {
  const clave = await leerAjuste('claveGemini');
  if (!clave) throw Object.assign(new Error('Para usar la IA falta tu clave gratuita de Gemini.'), { sinClave: true });
  const limite = new AbortController();
  const reloj = setTimeout(() => limite.abort(), ESPERA);
  cancelar?.addEventListener('abort', () => limite.abort());
  let respuesta;
  let cuerpo;
  try {
    respuesta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
      method: 'POST',
      signal: limite.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': clave },
      body: JSON.stringify({
        systemInstruction: sistema && { parts: [{ text: sistema }] },
        contents: contenidos,
        generationConfig: esquema && { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: esquema } } },
      }),
    });
    cuerpo = await respuesta.text();
  } catch {
    throw new Error(limite.signal.aborted ? 'Gemini está tardando demasiado.' : 'No hay conexión con Gemini.');
  } finally {
    clearTimeout(reloj);
  }
  if (!respuesta.ok) throw new Error(motivo(respuesta.status, cuerpo));
  await guardarAjuste('estimaciones', { dia: diaLocal(), n: await usosHoy() + 1 });
  let texto = '';
  try {
    texto = JSON.parse(cuerpo).candidates[0].content.parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('').trim();
  } catch { /* se avisa abajo */ }
  if (!texto) throw new Error('Gemini no ha dado ninguna respuesta. Prueba otra vez o dilo de otra forma.');
  return texto;
}

// foto: data:image/jpeg;base64,…
export function parteFoto(foto) {
  const [, tipo, datos] = foto.match(/^data:(.+?);base64,(.+)$/);
  return { inlineData: { mimeType: tipo, data: datos } };
}

export async function pedirJson(peticion) {
  const texto = await pedir(peticion);
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error('La respuesta de Gemini no se entiende.');
  }
}

function motivo(codigo, cuerpo) {
  if (codigo === 401 || cuerpo.includes('API_KEY_INVALID')) return 'Gemini no acepta tu clave. Si la acabas de crear, espera un minuto; si no, revísala en Ajustes.';
  if (codigo === 403) return 'Google no deja usar esa clave. Mira si tiene algún aviso en Google AI Studio.';
  if (codigo === 429) return 'Has llegado al límite gratuito de Gemini. Prueba dentro de un minuto; si sigue igual, se ha agotado por hoy.';
  if (codigo === 404) return 'Google ha retirado el modelo que usa la app. Hay que actualizar MossFit.';
  if (codigo >= 500) return 'Gemini está saturado o caído ahora mismo.';
  return `Gemini ha rechazado la petición (error ${codigo}).`;
}
