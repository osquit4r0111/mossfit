// Hoy en 3 segundos: cómo vas, qué entreno toca, proteína y cuerpo trabajado. Debajo, la semana, calorías y pasos.
import { leerAjuste, leerSesiones, leerComidas, leerDia, guardarDia } from '../datos.js';
import { esc, num, leerEntero, miles, diaLocal, fechaLarga, hora, barra, medidor, aviso } from '../util.js';
import { siguienteDia, semanaActual, prepararEjercicio, segundosPendientes } from '../progresion.js';
import { pintarMapa } from '../mapa.js';
import { lunesDe, seriesPorZona, previstasPorZona } from '../volumen.js';
import { ponerSugerencia } from '../consejos.js';
import { avisoEntreno, avisoProteina, avisoZonas } from '../avisos.js';
import { piedra, voz } from '../musgo.js';
import { resumenSemana, comoVas, vistaSemana } from '../semana.js';
import { vistaProteina, vistaCalorias, abrirComida } from './comidas.js';

export async function mostrar(caja) {
  const dia = diaLocal();
  const [rutina, plan, objetivos, activa, sesiones, comidas, apuntado] = await Promise.all([
    leerAjuste('rutina'), leerAjuste('plan'), leerAjuste('objetivos'), leerAjuste('activa'),
    leerSesiones(), leerComidas(), leerDia(dia),
  ]);
  const pasos = apuntado?.pasos;
  const deHoy = comidas.filter((c) => c.dia === dia);
  const [titulo, porque] = sesiones.length ? comoVas(resumenSemana(sesiones)) : ['Primera semana', 'Empieza a contar con tu primer entreno.'];
  const consejo = avisoProteina(comidas, objetivos);

  caja.innerHTML = `
    <header class="con-piedra"><p class="suave">${fechaLarga(new Date()).replace(/ de \d{4}$/, '')}</p><h1>${titulo}</h1><p>${porque}</p>${piedra(resumenSemana(sesiones).hechos)}</header>
    ${activa ? vistaEnCurso(activa) : vistaToca(rutina, plan, sesiones, dia)}
    <section class="tarjeta" data-mapa></section>
    <section class="tarjeta">
      <h2>Nutrición de hoy</h2>
      ${consejo ? `${voz(consejo, sesiones)}` : ''}
      ${vistaCalorias(deHoy, objetivos)}
      <button class="secundario" data-comida>Añadir comida</button>
      <div class="ia" data-sugerencia></div>
    </section>
    ${vistaSemana(sesiones, plan)}
    <section class="tarjeta">
      ${pasos == null ? '<h2>Pasos</h2>' : medidor('Pasos', pasos, objetivos.pasosMin, 'pasos', piePasos(pasos, objetivos))}
      <form class="apuntar">
        <label>Pasos de hoy<input name="pasos" inputmode="numeric" autocomplete="off" value="${num(pasos)}"></label>
        <button>Guardar</button>
      </form>
      <p class="suave">Cópialos a mano de la app Salud: una web no puede leerla.</p>
    </section>`;

  pintarMapa(caja.querySelector('[data-mapa]'), { rutina, plan, sesiones, activa }, { lateral: () => vistaProteina(deHoy, objetivos) });

  ponerSugerencia(caja.querySelector('[data-sugerencia]'));

  const repintar = () => mostrar(caja);
  caja.querySelector('[data-comida]').addEventListener('click', () => abrirComida({ dia }, repintar));
  caja.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = e.target.pasos.value.trim();
    const nuevos = leerEntero(texto);
    if (texto && !(nuevos >= 0 && nuevos != null)) return aviso('Escribe los pasos con un número');
    await guardarDia({ ...apuntado, dia, pasos: nuevos });
    aviso(texto ? 'Pasos guardados' : 'Pasos borrados', !!texto);
    repintar();
  });
}

function vistaEnCurso(activa) {
  const series = activa.ejercicios.map((ex) => ex.series.map((s) => !!s.hecha));
  const hechas = series.flat().filter(Boolean).length;
  return `
    <section class="tarjeta destacada">
      <div><p>Entreno en curso</p><h2 class="titular">${esc(activa.nombre)}</h2></div>
      ${barra(series)}
      <p>Empezado a las ${hora(activa.inicio)}. Llevas ${hechas} de ${series.flat().length} series.</p>
      <a class="boton principal" href="#entreno">Continuar ${esc(activa.nombre)}</a>
    </section>`;
}

function vistaToca(rutina, plan, sesiones, dia) {
  const dias = rutina.planes[plan];
  const toca = dias[siguienteDia(dias, sesiones, plan)];
  const semana = semanaActual(sesiones);
  const ejercicios = toca.ejercicios.map(([id, series]) => prepararEjercicio(id, rutina.ejercicios[id], series, semana, sesiones));
  const deHoy = sesiones.findLast((s) => diaLocal(s.inicio) === dia);
  const consejo = deHoy
    ? avisoZonas(seriesPorZona(sesiones.filter((s) => diaLocal(s.inicio) >= lunesDe(dia))), previstasPorZona(rutina, plan, sesiones), toca.nombre, ejercicios)
    : avisoEntreno(ejercicios, sesiones);
  return `
    <section class="tarjeta destacada">
      <div class="toca-hoy">
        <div><p>${deHoy ? `${esc(deHoy.nombre)}, hecho. Después:` : 'Hoy toca'}</p><h2 class="titular">${esc(toca.nombre)}</h2>
          <p class="suave">${ejercicios.flatMap((ex) => ex.series).length} series, unos ${Math.round(segundosPendientes(ejercicios) / 60)} min</p></div>
        <a class="boton ${deHoy ? '' : 'principal'}" href="#entreno/empezar" aria-label="Empezar ${esc(toca.nombre)}">Empezar</a>
      </div>
      ${voz(consejo, sesiones)}
    </section>`;
}

function piePasos(pasos, { pasosMin, pasosMax }) {
  if (pasos < pasosMin) return `Faltan ${miles(pasosMin - pasos)} para tu mínimo`;
  return pasos <= pasosMax ? `Dentro de tu objetivo, de ${miles(pasosMin)} a ${miles(pasosMax)}` : `Por encima de tu objetivo de ${miles(pasosMax)}`;
}
