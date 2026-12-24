// Lo que la IA sabe de ti: textos hechos solo con lo que hay guardado en la app.
import { leerAjuste, leerSesiones, leerComidas } from './datos.js';
import { diaLocal, sumarDias, fechaDeDia, num, seriesTexto, pesoTexto } from './util.js';
import { semanaActual, esRampa, siguienteDia, prepararEjercicio } from './progresion.js';
import { META_SEMANA } from './semana.js';
import { lunesDe, conActiva, seriesPorZona, previstasPorZona } from './volumen.js';
import { totales } from './pantallas/comidas.js';
import { ZONAS } from './cuerpo.js';
import { fichas } from './fichas.js';

export const TONO = `Te llamas Musguito y eres el entrenador personal de quien usa esta app de gimnasio y comidas, y lo conoces bien. Hablas en español de España, de tú, cercano y directo.
Usa los datos de abajo, que salen de lo que tiene apuntado. No inventes cifras: si falta un dato, dilo. Tono serio y sobrio, sin emojis ni bromas sobre tu nombre.
Respeta su rutina: propón ajustes concretos, no otra rutina, salvo que te la pida.
No eres médico. Si habla de un dolor fuerte o que no se va, recomiéndale parar ese ejercicio y ver a un profesional.`;

export async function reunir() {
  const [rutina, plan, objetivos, activa, perfilGuardado, sesiones, comidas] = await Promise.all([
    leerAjuste('rutina'), leerAjuste('plan'), leerAjuste('objetivos'), leerAjuste('activa'), leerAjuste('perfil'), leerSesiones(), leerComidas(),
  ]);
  return { rutina, plan, activa, notas: perfilGuardado, sesiones, comidas, hoy: diaLocal(), kcal: objetivos.kcal ?? objetivos.kcalMin, proteina: objetivos.proteina };
}

const fechaTexto = (dia) => fechaDeDia(dia).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const una = (n) => num(Math.round(n * 10) / 10);

export const perfil = (d) => `OBJETIVO
${d.notas ? `${d.notas}\n` : ''}Cada día: ${num(d.kcal)} kcal y ${num(d.proteina)} g de proteína.`;

export function ahora(d) {
  const t = totales(d.comidas.filter((c) => c.dia === d.hoy));
  const hechas = d.comidas.filter((c) => c.dia === d.hoy).map((c) => `${c.nombre} (${num(c.kcal)} kcal, ${num(c.proteina)} g)`);
  const falta = (objetivo, lleva) => (objetivo > lleva ? `le faltan ${num(objetivo - lleva)}` : 'objetivo cumplido');
  return `HOY
Es ${fechaTexto(d.hoy)}, son las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}.
Comidas apuntadas hoy: ${hechas.join('; ') || 'ninguna todavía'}.
Calorías: lleva ${num(t.kcal)} de ${num(d.kcal)} (${falta(d.kcal, t.kcal)}). Proteína en gramos: lleva ${num(t.proteina)} de ${num(d.proteina)} (${falta(d.proteina, t.proteina)}).`;
}

function prescripcion(d, id, series) {
  const e = prepararEjercicio(id, d.rutina.ejercicios[id], series, semanaActual(d.sesiones), d.sesiones);
  return `${e.planificadas} × ${e.reps[0]}-${e.reps[1]} reps, RIR ${e.rir}`;
}

export function rutinaTexto(d) {
  const semana = semanaActual(d.sesiones);
  const dias = d.rutina.planes[d.plan];
  return `RUTINA (plan de ${d.plan} días, semana ${semana}${esRampa(semana) ? ', en la rampa de las dos primeras semanas: menos series y pesos más bajos a propósito' : ''})
${dias.map((dia) => `${dia.nombre}: ${dia.ejercicios.map(([id, series]) => `${d.rutina.ejercicios[id].nombre} ${prescripcion(d, id, series)}`).join('; ')}`).join('\n')}
Siguiente entreno: ${dias[siguienteDia(dias, d.sesiones, d.plan)].nombre}.${d.activa ? ` Ahora mismo está haciendo ${d.activa.nombre}.` : ''}`;
}

const enSemana = (lunes) => (dia) => dia >= lunes && dia <= sumarDias(lunes, 6);

export function semanaTexto(d, lunes) {
  const actual = lunes === lunesDe(d.hoy);
  const dentro = enSemana(lunes);
  const guardadas = d.sesiones.filter((s) => dentro(diaLocal(s.inicio)));
  const sesiones = actual ? conActiva(guardadas, d.activa) : guardadas;
  const hechas = seriesPorZona(sesiones);
  const previstas = actual ? previstasPorZona(d.rutina, d.plan, d.sesiones) : {};
  const zonas = Object.keys(ZONAS).filter((z) => hechas[z] || previstas[z]);

  // Un día a medias bajaría la media: hoy va aparte y los días sin comidas apuntadas no cuentan como cero.
  const porDia = Map.groupBy(d.comidas.filter((c) => dentro(c.dia) && c.dia < d.hoy), (c) => c.dia);
  const dias = [...porDia.values()].map(totales);
  const media = (campo) => num(Math.round(dias.reduce((suma, t) => suma + t[campo], 0) / dias.length));

  return `${actual ? 'SEMANA ACTUAL, todavía sin terminar' : 'SEMANA ANTERIOR, completa'} (del ${fechaTexto(lunes)} al ${fechaTexto(actual ? d.hoy : sumarDias(lunes, 6))})
Entrenos terminados: ${guardadas.length}${actual ? ` de ${META_SEMANA} que se propone` : ''}.
${sesiones.map((s) => `- ${fechaTexto(diaLocal(s.inicio))}, ${s.nombre}${s === sesiones[guardadas.length] ? ' (a medias, en curso)' : ''}: ${s.ejercicios.filter((e) => e.series.length).map((e) => `${e.nombre} ${seriesTexto(e.tipo, e.series)}${e.dolor > 2 ? ` (dolor ${e.dolor}/10)` : ''}`).join('; ') || 'sin series todavía'}`).join('\n')}
Series por zona (un músculo secundario cuenta media serie): ${zonas.map((z) => `${ZONAS[z]} ${una(hechas[z] ?? 0)}${actual ? ` de ${una(previstas[z] ?? 0)}` : ''}`).join(', ') || 'ninguna'}.
${dias.length ? `Media diaria (${dias.length === 1 ? '1 día terminado' : `${dias.length} días terminados`} con comidas apuntadas): ${media('kcal')} kcal y ${media('proteina')} g de proteína.` : 'No hay días terminados con comidas apuntadas, así que no hay media de calorías ni de proteína.'}`;
}

export const hayDatos = (d, lunes) => {
  const dentro = enSemana(lunes);
  return d.sesiones.some((s) => dentro(diaLocal(s.inicio))) || d.comidas.some((c) => dentro(c.dia))
    || (lunes === lunesDe(d.hoy) && conActiva([], d.activa).some((s) => s.ejercicios.some((e) => e.series.length)));
};

/* ---------- Un ejercicio o una comida concretos ---------- */

// sobre: { tipo: 'ejercicio' | 'comida', id }. Devuelve su nombre, o undefined si ya no existe.
export function nombreDe(d, { tipo, id }) {
  if (tipo === 'comida') return d.comidas.find((c) => c.id === id)?.nombre;
  if (tipo !== 'ejercicio') return undefined;
  return d.rutina.ejercicios[id]?.nombre
    ?? [...d.sesiones, d.activa].flatMap((s) => s?.ejercicios ?? []).findLast((e) => e.id === id)?.nombre;
}

export const sobreTexto = (d, sobre) => (sobre.tipo === 'comida' ? comidaTexto(d, sobre.id) : ejercicioTexto(d, sobre.id));

function ejercicioTexto(d, id) {
  const ej = d.rutina.ejercicios[id];
  const f = fichas[id];
  const zonas = (lista) => lista.map((z) => ZONAS[z]).join(', ');
  const dias = d.rutina.planes[d.plan].flatMap((dia) => dia.ejercicios.filter(([e]) => e === id).map(([, series]) => `${dia.nombre}: ${prescripcion(d, id, series)}`));
  const veces = d.sesiones.flatMap((s) => s.ejercicios.filter((e) => e.id === id && e.series.length).map((e) => ({ s, e }))).slice(-5).reverse();
  const enCurso = conActiva([], d.activa).flatMap((s) => s.ejercicios).find((e) => e.id === id && e.series.length);
  const pesos = veces[0]?.e.series.map((s) => s.kg).filter((kg) => kg != null) ?? [];
  const unidad = veces[0]?.e.tipo ?? ej?.tipo ?? 'kg';
  return `PREGUNTA SOBRE ESTE EJERCICIO: ${nombreDe(d, { tipo: 'ejercicio', id })}
${f ? `Equipo: ${f.equipo}. Músculo principal: ${zonas(f.principal)}. Secundarios: ${zonas(f.secundarios) || 'ninguno'}.` : 'Lo añadió él, sin ficha de equipo ni músculos.'}
Prescripción: ${dias.join('. ') || (ej ? `${ej.reps[0]}-${ej.reps[1]} reps, fuera del plan actual` : 'no está en la rutina')}.${ej?.descanso ? ` Descanso: ${ej.descanso} s.` : ''}${ej?.consejo ? ` Nota de la rutina: ${ej.consejo}` : ''}
Último peso registrado: ${pesos.length ? `${pesoTexto(unidad, unidad === 'ayuda' ? Math.min(...pesos) : Math.max(...pesos))}, el ${fechaTexto(diaLocal(veces[0].s.inicio))}` : 'ninguno todavía'}.${!pesos.length && ej?.kg != null ? ` Peso de partida previsto en la rutina: ${pesoTexto(unidad, ej.kg)}.` : ''}
Historial reciente, de más nuevo a más antiguo:
${veces.map(({ s, e }) => `- ${fechaTexto(diaLocal(s.inicio))}: ${seriesTexto(e.tipo, e.series)}${s.rampa ? ' (rampa)' : ''}${e.dolor != null ? `, dolor de hombro ${e.dolor}/10` : ''}${e.nota ? `, nota: ${e.nota}` : ''}`).join('\n') || '- Sin sesiones guardadas.'}${enCurso ? `\nHoy, en el entreno en curso: ${seriesTexto(enCurso.tipo, enCurso.series)}.` : ''}`;
}

function comidaTexto(d, id) {
  const c = d.comidas.find((x) => x.id === id);
  const t = totales(d.comidas.filter((x) => x.dia === c.dia));
  return `PREGUNTA SOBRE ESTA COMIDA: ${c.nombre}
Apuntada el ${fechaTexto(c.dia)}${c.dia === d.hoy ? ' (hoy)' : ''}. ${num(c.kcal)} kcal y ${num(c.proteina)} g de proteína.${c.ingredientes?.length ? ` Ingredientes estimados: ${c.ingredientes.map((i) => `${i.nombre} ${num(i.gramos)} g`).join(', ')}.` : ''}
Total de ese día: ${num(t.kcal)} kcal y ${num(t.proteina)} g de proteína.${c.foto ? ' La foto va con la pregunta.' : ' No tiene foto.'}`;
}
