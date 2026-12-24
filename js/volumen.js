// Series y kilos por zona del cuerpo, calculados con lo que has registrado.
import { diaLocal, fechaDeDia, sumarDias } from './util.js';
import { semanaActual, prepararEjercicio } from './progresion.js';
import { fichas } from './fichas.js';

// Tu peso, para dominadas y fondos. Llega de tus datos (ajuste pesoCuerpo); 70 solo si faltara.
export let PESO_CUERPO = 70;
export const ponerPeso = (kg) => { if (kg) PESO_CUERPO = kg; };
const PARTE_ABDOMEN = 0.35; // parte aproximada del cuerpo que se levanta en crunch inverso o rodillas
const SECUNDARIO = 0.5;

export const lunesDe = (dia) => sumarDias(dia, -((fechaDeDia(dia).getDay() + 6) % 7));

// Sesiones guardadas más las series ya hechas del entreno a medias.
export function conActiva(sesiones, activa) {
  if (!activa) return sesiones;
  const ejercicios = activa.ejercicios.map((ex) => ({ ...ex, series: ex.series.filter((s) => s.hecha) }));
  return [...sesiones, { ...activa, ejercicios }];
}

// [zona, peso] de un ejercicio: 1 si es principal y 0,5 si es secundario. Los añadidos por ti no tienen zona.
export function zonasDe(id) {
  const f = fichas[id];
  return f ? [...f.principal.map((z) => [z, 1]), ...f.secundarios.map((z) => [z, SECUNDARIO])] : [];
}

export function seriesPorZona(sesiones) {
  const total = {};
  for (const ex of sesiones.flatMap((s) => s.ejercicios)) {
    for (const [zona, parte] of zonasDe(ex.id)) {
      if (ex.series.length) total[zona] = (total[zona] ?? 0) + ex.series.length * parte;
    }
  }
  return total;
}

// Días desde la última vez que cada zona recibió al menos una serie, y cuántas fueron: { pecho: { hace: 2, series: 7 } }
export function calorPorZona(sesiones, hoy) {
  const dias = {};
  for (const s of sesiones) (dias[diaLocal(s.inicio)] ??= []).push(s);
  const calor = {};
  for (const dia of Object.keys(dias).filter((d) => d <= hoy).sort()) {
    for (const [zona, series] of Object.entries(seriesPorZona(dias[dia]))) {
      if (series >= 1) calor[zona] = { hace: Math.round((fechaDeDia(hoy) - fechaDeDia(dia)) / 864e5), series };
    }
  }
  return calor;
}

// Lo que tu plan pide en una semana, con las series reducidas si estás en la rampa.
export function previstasPorZona(rutina, plan, sesiones, semana = semanaActual(sesiones)) {
  const ejercicios = rutina.planes[plan].flatMap((d) => d.ejercicios)
    .map(([id, series]) => prepararEjercicio(id, rutina.ejercicios[id], series, semana, sesiones));
  return seriesPorZona([{ ejercicios }]);
}

export const zonasPrincipales = (rutina, plan) =>
  new Set(rutina.planes[plan].flatMap((d) => d.ejercicios).flatMap(([id]) => fichas[id]?.principal ?? []));

// Kilos movidos en una serie, o null si no apuntaste el peso.
function kilos(ex, { kg, reps }) {
  if (kg == null || !reps) return null;
  if (ex.id === 'rodillas') return (PESO_CUERPO * PARTE_ABDOMEN + kg) * reps;
  if (ex.tipo === 'ayuda') return Math.max(0, PESO_CUERPO - kg) * reps;
  if (ex.tipo === 'lastre') return Math.max(0, PESO_CUERPO + kg) * reps;
  return kg * reps * (ex.tipo === 'mano' ? 2 : fichas[ex.id]?.lados ?? 1);
}

// Una entrada por semana, de la más antigua a la actual: { lunes, actual, rampa, zonas: { pecho: { series, kg, sinPeso } } }
export function porSemana(sesiones, hoy, cuantas = 8) {
  const actual = lunesDe(hoy);
  const primera = sesiones.map((s) => lunesDe(diaLocal(s.inicio))).sort()[0] ?? actual;
  const semanas = [];
  for (let lunes = actual; lunes >= primera && semanas.length < cuantas; lunes = sumarDias(lunes, -7)) {
    const suyas = sesiones.filter((s) => lunesDe(diaLocal(s.inicio)) === lunes);
    const zonas = {};
    for (const ex of suyas.flatMap((s) => s.ejercicios)) {
      for (const [zona, parte] of zonasDe(ex.id)) {
        const z = (zonas[zona] ??= { series: 0, kg: 0, sinPeso: 0 });
        for (const serie of ex.series) {
          const kg = kilos(ex, serie);
          z.series += parte;
          z.kg += (kg ?? 0) * parte;
          if (kg == null) z.sinPeso++;
        }
      }
    }
    semanas.unshift({ lunes, actual: lunes === actual, rampa: suyas.some((s) => s.rampa), plan: suyas.at(-1)?.plan, zonas });
  }
  return semanas;
}

// Compara semanas completas y sin rampa: 2 con las 2 anteriores o, si aún no hay 4, la última con la anterior.
export function veredicto(semanas, zona) {
  const completas = semanas.filter((s) => !s.actual && !s.rampa);
  const n = Math.min(2, Math.floor(completas.length / 2));
  if (!n) return { texto: 'Faltan semanas', detalle: 'Para saber si progresa hacen falta 2 semanas completas después de la rampa.' };
  const kg = (lista) => lista.reduce((suma, s) => suma + (s.zonas[zona]?.kg ?? 0), 0);
  const antes = kg(completas.slice(-2 * n, -n));
  const ahora = kg(completas.slice(-n));
  if (completas.slice(-2 * n).some((s) => s.zonas[zona]?.sinPeso)) {
    return { texto: 'Faltan pesos', detalle: 'Hay series sin peso apuntado en esas semanas, así que la comparación no sería justa.' };
  }
  if (!antes) return { texto: ahora ? 'Empieza' : 'Sin series', detalle: 'No hay volumen anterior con el que comparar.' };
  const cambio = Math.round((ahora / antes - 1) * 100);
  const texto = cambio > 5 ? '↑ Progresa' : cambio < -5 ? '↓ Baja' : '= Estancada';
  const periodo = n === 2 ? 'Las 2 últimas semanas completas frente a las 2 anteriores' : 'La última semana completa frente a la anterior';
  return { texto, baja: cambio < -5, detalle: `${periodo}: ${cambio > 0 ? '+' : cambio < 0 ? '−' : ''}${Math.abs(cambio)} % de volumen.` };
}
