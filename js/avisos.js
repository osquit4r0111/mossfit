// Avisos con voz propia: un dato tuyo y qué hacer con él. Si no hay nada útil que decir, devuelven ''.
import { esc, num, miles, diaLocal, fechaDeDia, sumarDias, pesoTexto, seriesTexto } from './util.js';
import { ultimaVez, esRampa, semanaActual } from './progresion.js';
import { lunesDe, seriesPorZona } from './volumen.js';

export const textoSubida = (ex) => (ex.tipo === 'ayuda' ? `Baja la ayuda a ${num(ex.subirA)} kg` : `Sube a ${pesoTexto(ex.tipo, ex.subirA)}`);

const enFrase = (nombre) => esc(nombre[0].toLowerCase() + nombre.slice(1));
const NOCHE = 20;

// comidas: todas las guardadas, para proponerte algo que ya comes.
export function avisoProteina(comidas, objetivos, ahora = new Date()) {
  const dia = diaLocal(ahora);
  const h = ahora.getHours();
  if (h < 6) return '';
  const deHoy = comidas.filter((c) => c.dia === dia);
  if (!deHoy.length) return h < 12 ? '' : 'Hoy no hay comidas apuntadas. Apunta lo que llevas y verás cuánta proteína te falta.';
  const lleva = deHoy.reduce((n, c) => n + c.proteina, 0);
  const falta = Math.ceil(objetivos.proteina - lleva);
  if (falta <= 0) {
    const kcal = Math.round((objetivos.kcal ?? objetivos.kcalMin) - deHoy.reduce((n, c) => n + c.kcal, 0));
    return kcal > 0 ? `Proteína cerrada. Te quedan ${miles(kcal)} kcal: complétalas con lo que te apetezca.` : 'Proteína y calorías cerradas por hoy.';
  }
  const gramos = `Te faltan ${falta} g de proteína`;
  if (h < 13) return `${gramos}: unos ${Math.ceil(falta / 2)} en la comida y otros tantos en la cena.`;
  if (h < NOCHE) return `${gramos}: unos ${Math.ceil(falta / 2)} en la merienda y otros tantos en la cena.`;
  const cenado = deHoy.some((c) => diaLocal(c.id) === dia && new Date(c.id).getHours() >= NOCHE);
  const cierra = cenado ? 'con algo antes de dormir lo cierras' : 'con la cena lo cierras';
  // De lo que has comido el último mes, lo más ajustado que llega.
  const tuya = comidas.filter((c) => c.dia < dia && c.dia >= sumarDias(dia, -30) && c.proteina >= falta).sort((a, b) => a.proteina - b.proteina)[0];
  if (tuya) return `${gramos}, ${cierra}. Tu «${esc(tuya.nombre)}» tiene ${miles(tuya.proteina)} g.`;
  return falta <= 40 ? `${gramos}, ${cierra}.` : `${gramos}. Es mucho para una sola comida: reparte entre la cena y algo antes de dormir.`;
}

function haceCuanto(iso) {
  const dia = diaLocal(iso);
  const hoy = diaLocal();
  if (dia === hoy) return 'Hoy';
  if (dia === sumarDias(hoy, -1)) return 'Ayer';
  if (dia >= lunesDe(hoy)) return `El ${fechaDeDia(dia).toLocaleDateString('es-ES', { weekday: 'long' })}`;
  if (dia >= sumarDias(lunesDe(hoy), -7)) return 'La semana pasada';
  return `Hace ${Math.round((fechaDeDia(hoy) - fechaDeDia(dia)) / 86400000)} días`;
}

// ejercicios: los del día que toca, ya preparados.
export function avisoEntreno(ejercicios, sesiones) {
  const sube = ejercicios.find((ex) => ex.subirA != null);
  if (sube) return `${textoSubida(sube)} en ${enFrase(sube.nombre)}: la última vez llegaste al tope.`;
  for (const ex of ejercicios) {
    const antes = ultimaVez(sesiones, ex.id);
    if (!antes) continue;
    const que = `${haceCuanto(antes.sesion.inicio)} hiciste ${seriesTexto(ex.tipo, antes.ejercicio.series)} en ${enFrase(ex.nombre)}.`;
    if (esRampa(semanaActual(sesiones))) return `${que} Sigues en rampa: repite sin forzar.`;
    return antes.rampa ? `${que} Hoy sales de la rampa: el peso ya está puesto.` : `${que} Busca una repetición más.`;
  }
  const [primero] = ejercicios;
  return `Empiezas por ${enFrase(primero.nombre)}: ${primero.series[0].kg == null ? 'busca el peso en la primera serie' : `${primero.series.length} series con ${pesoTexto(primero.tipo, primero.series[0].kg)}`}.`;
}

// Cuando hoy ya has entrenado: qué le falta a tu V y qué parte pone el siguiente entreno.
export function avisoZonas(hechas, previstas, siguiente, ejercicios) {
  const [zona, falta] = ['pecho', 'dorsal'].map((z) => [z, (previstas[z] ?? 0) - (hechas[z] ?? 0)]).sort((a, b) => b[1] - a[1])[0];
  if (falta <= 0) return 'Pecho y dorsales ya tienen las series de la semana. Toca descansar bien.';
  const suma = seriesPorZona([{ ejercicios }])[zona] ?? 0;
  return `${zona === 'pecho' ? 'Al pecho le' : 'A los dorsales les'} ${falta === 1 ? 'falta 1 serie' : `faltan ${num(falta)} series`} esta semana.${suma ? ` ${esc(siguiente)} pone ${num(suma)}.` : ''}`;
}
