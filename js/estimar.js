// Estimación de una comida a partir de su foto, con la API de Gemini.
import { parteFoto, pedirJson } from './gemini.js';

const PETICION = `Eres nutricionista. Estima lo que hay en la foto para apuntarlo en un diario de comidas.
Calcula primero los gramos de cada ingrediente, usando el plato, los cubiertos o las manos como referencia de tamaño, y cuenta el aceite y las salsas probables.
Da las calorías y la proteína de toda la ración que se ve, no por 100 g. El nombre, corto y en español de España.
Como mucho 8 ingredientes. Si en la foto no hay comida ni bebida, pon hayComida a false.`;

const texto = { type: 'string' };
const numero = { type: 'number' };
const ESQUEMA = {
  type: 'object',
  properties: {
    hayComida: { type: 'boolean' },
    ingredientes: { type: 'array', items: { type: 'object', properties: { nombre: texto, gramos: numero }, required: ['nombre', 'gramos'] } },
    nombre: texto,
    kcal: numero,
    proteina: { type: 'number', description: 'Gramos de proteína' },
  },
  required: ['hayComida', 'ingredientes', 'nombre', 'kcal', 'proteina'],
};

// foto: imagen en texto (data:image/jpeg;base64,…). pista: el nombre que hayas escrito, si lo hay.
// Devuelve { nombre, kcal, proteina, ingredientes } o lanza un Error con el motivo en claro.
export async function estimar({ foto, pista, cancelar }) {
  const plato = await pedirJson({
    contenidos: [{ role: 'user', parts: [parteFoto(foto), { text: PETICION + (pista ? `\nQuien la ha comido dice que es: ${pista}` : '') }] }],
    esquema: ESQUEMA,
    cancelar,
  });
  if (plato?.hayComida === false) throw new Error('Gemini no ve comida en la foto.');
  const cifra = (n) => Number.isFinite(n) && n >= 0;
  if (!plato?.nombre || !cifra(plato.kcal) || !cifra(plato.proteina)) throw new Error('La respuesta de Gemini no se entiende.');
  return {
    nombre: String(plato.nombre).slice(0, 120),
    kcal: Math.round(plato.kcal),
    proteina: Math.round(plato.proteina),
    ingredientes: (Array.isArray(plato.ingredientes) ? plato.ingredientes : [])
      .filter((i) => i?.nombre && cifra(i.gramos)).slice(0, 8)
      .map((i) => ({ nombre: String(i.nombre).slice(0, 80), gramos: Math.round(i.gramos) })),
  };
}
