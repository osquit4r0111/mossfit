// La semana de entrenos: meta de 4, de lunes a domingo. No hay racha diaria: descansar nunca resta.
import { diaLocal, sumarDias, barra, HECHO } from './util.js';
import { lunesDe } from './volumen.js';

export const META_SEMANA = 4;
const entrenos = (n) => `${n} ${n === 1 ? 'entreno' : 'entrenos'}`;

export function resumenSemana(sesiones, dia = diaLocal()) {
  const lunes = lunesDe(dia);
  const dias = sesiones.map((s) => diaLocal(s.inicio));
  const enSemana = (l) => dias.filter((d) => d >= l && d <= sumarDias(l, 6)).length;
  const hechos = enSemana(lunes);
  // Días que quedan para entrenar, contando hoy si aún no has entrenado.
  let quedan = dias.includes(dia) ? 0 : 1;
  for (let d = sumarDias(dia, 1); d <= sumarDias(lunes, 6); d = sumarDias(d, 1)) quedan++;
  const semanas = [];
  const primera = dias.length ? lunesDe([...dias].sort()[0]) : lunes;
  for (let l = lunes; l >= primera; l = sumarDias(l, -7)) semanas.unshift(enSemana(l) >= META_SEMANA);
  return { hechos, faltan: Math.max(0, META_SEMANA - hechos), quedan, semanas, cerradas: semanas.filter(Boolean).length };
}

// Si vas bien, en dos o tres palabras y con el porqué.
export function comoVas({ hechos, faltan, quedan }) {
  const dias = quedan === 1 ? 'queda 1 día' : `quedan ${quedan} días`;
  if (!faltan) return ['Semana cerrada', `${entrenos(hechos)} de ${META_SEMANA}. Lo que venga, de más.`];
  const llevas = `${hechos} de ${META_SEMANA} entrenos`;
  if (faltan < quedan) return ['Vas a tiempo', `${llevas}, ${dias}.`];
  if (faltan === quedan) return ['Vas justo', `${llevas}, ${dias}. Uno al día y la cierras.`];
  if (!quedan) return ['Semana terminada', `${llevas}. El lunes empieza otra.`];
  return ['Semana corta', `${llevas}, ${dias}. Aún puedes llegar a ${hechos + quedan}.`];
}

export function vistaSemana(sesiones, plan, { nuevo, arriba = '' } = {}) {
  const r = resumenSemana(sesiones);
  const cerrada = !r.faltan;
  const total = Math.max(META_SEMANA, r.hechos);
  return `
    <section class="tarjeta ${cerrada ? 'cerrada' : ''}">
      ${arriba}
      <div class="fila"><h2>${cerrada ? 'Semana cerrada' : 'Entrenos esta semana'}</h2>
        <span class="cuenta ${cerrada ? 'ok' : ''}">${cerrada ? HECHO : ''}${r.hechos} de ${META_SEMANA}</span></div>
      ${barra(Array.from({ length: total }, (_, i) => [i < r.hechos]), { nuevo: nuevo && `${r.hechos - 1}-0`, clase: 'semana', que: 'entrenos de la semana hechos' })}
      <p class="suave">${r.cerradas ? `${r.cerradas === 1 ? '1 semana cerrada' : `${r.cerradas} semanas cerradas`} de ${r.semanas.length}. Una semana floja no borra las anteriores.` : 'Con 4 entrenos la cierras. Los días de descanso no restan.'}
        ${plan < META_SEMANA && !cerrada ? `Tu plan activo es de ${plan} días: el cuarto entreno es el siguiente de tu orden.` : ''}</p>
      ${r.semanas.length > 1 ? `<div class="semanas-cerradas" role="img" aria-label="Últimas semanas, de antes a ahora: ${r.semanas.slice(-8).map((s) => (s ? 'cerrada' : 'sin cerrar')).join(', ')}">${r.semanas.slice(-8).map((s) => `<i class="${s ? 'si' : ''}">${s ? HECHO : ''}</i>`).join('')}</div>` : ''}
    </section>`;
}
