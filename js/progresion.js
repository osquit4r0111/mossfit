// Reglas de la rutina. Solo cálculos: no toca la pantalla ni los datos guardados.

const DIA = 86400000;
export const LIMITE_SESION = 90 * 60; // segundos

const medianoche = (fecha) => new Date(fecha).setHours(0, 0, 0, 0);

// La semana 1 empieza el día del primer entreno guardado.
export function semanaActual(sesiones, hoy = new Date()) {
  if (!sesiones.length) return 1;
  const inicio = Math.min(...sesiones.map((s) => medianoche(s.inicio)));
  const dias = Math.round((medianoche(hoy) - inicio) / DIA);
  return Math.max(1, Math.floor(dias / 7) + 1);
}

export const esRampa = (semana) => semana <= 2;

// Siguiente en orden según el último entreno de ese plan, sin mirar el día de la semana.
export function siguienteDia(dias, sesiones, plan) {
  const ultima = sesiones.findLast((s) => s.plan === plan);
  return ultima ? (dias.findIndex((d) => d.id === ultima.diaId) + 1) % dias.length : 0;
}

export function pesoRampa(ej) {
  if (ej.kg == null || ej.tipo === 'ayuda' || ej.tipo === 'lastre') return ej.kg;
  const salto = ej.redondeo ?? 0.5;
  return Math.round((ej.kg * 0.9) / salto) * salto;
}

function pesoTrasRampa(ej, kg) {
  if (kg == null) return ej.kg;
  if (ej.tipo === 'ayuda' || ej.tipo === 'lastre') return kg;
  if (kg === pesoRampa(ej)) return ej.kg;
  const salto = ej.redondeo ?? 0.5;
  return Math.round(kg / 0.9 / salto) * salto;
}

// Solo mira entrenos guardados: si no hay ninguno con ese ejercicio, no hay «última vez».
export function ultimaVez(sesiones, id) {
  for (let i = sesiones.length - 1; i >= 0; i--) {
    const ejercicio = sesiones[i].ejercicios.find((e) => e.id === id && e.series.length);
    if (ejercicio) return { ejercicio, sesion: sesiones[i], rampa: sesiones[i].rampa };
  }
  return null;
}

// Convierte un ejercicio de la rutina en uno listo para entrenar, con las series precargadas.
export function prepararEjercicio(id, ej, seriesPlan, semana, sesiones) {
  const rampa = esRampa(semana);
  const total = rampa ? Math.min(seriesPlan, ej.inclinado ? 3 : 2) : seriesPlan;
  const antes = ultimaVez(sesiones, id);
  const saleDeRampa = !!antes?.rampa && !rampa;

  const series = Array.from({ length: total }, (_, i) => {
    if (!antes) return { kg: rampa ? pesoRampa(ej) : ej.kg, reps: ej.reps[0], hecha: false };
    const previas = antes.ejercicio.series;
    const s = previas[Math.min(i, previas.length - 1)];
    return saleDeRampa
      ? { kg: pesoTrasRampa(ej, s.kg), reps: ej.reps[0], hecha: false }
      : { kg: s.kg, reps: s.reps ?? ej.reps[0], hecha: false };
  });

  let subirA = null;
  const pesos = antes?.ejercicio.series.map((s) => s.kg) ?? [];
  if (antes?.ejercicio.subir && !rampa && !pesos.includes(null)) {
    const salto = ej.subida ?? ej.paso;
    subirA = ej.tipo === 'ayuda' ? Math.max(0, Math.max(...pesos) - salto) : Math.min(...pesos) + salto;
    if (ej.tipo === 'ayuda' && Math.max(...pesos) === 0) subirA = null;
  }

  return {
    id, nombre: ej.nombre, tipo: ej.tipo ?? 'kg', reps: ej.reps, descanso: ej.descanso,
    paso: ej.paso, hombro: !!ej.hombro, consejo: ej.consejo ?? '',
    rir: rampa ? '3' : ej.rir,
    ultimaAlLimite: !!ej.aislamiento && semana >= 5 && semana <= 7,
    planificadas: total, series, subirA,
    nota: '', dolor: null, rirOk: null,
  };
}

export const llegaAlTope = (ex) =>
  ex.series.length >= ex.planificadas && ex.series.every((s) => s.hecha && s.reps >= ex.reps[1]);

export const dolorAlto = (ex) => ex.hombro && ex.dolor > 2;

// En la rampa no se pregunta: el peso ya sube solo en la semana 3.
export const preguntaRir = (ex, rampa) => !rampa && llegaAlTope(ex) && !dolorAlto(ex);
export const mereceSubir = (ex, rampa) => preguntaRir(ex, rampa) && ex.rirOk === true;

// Lo que queda: 45 s por serie, su descanso y 2 min para cambiar de ejercicio.
export function segundosPendientes(ejercicios) {
  return ejercicios.reduce((suma, ex) => {
    const quedan = ex.series.filter((s) => !s.hecha).length;
    return suma + (quedan ? quedan * (45 + ex.descanso) + 120 : 0);
  }, 0);
}
