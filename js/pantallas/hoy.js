// Resumen del día: entreno que toca, semana, nutrición y pasos.
import { leerAjuste, leerSesiones, leerComidas, leerDia, guardarDia } from '../datos.js';
import { esc, num, leerEntero, miles, diaLocal, sumarDias, fechaLarga, hora, barra, medidor, aviso } from '../util.js';
import { siguienteDia, semanaActual, prepararEjercicio, segundosPendientes } from '../progresion.js';
import { pintarMapa } from '../mapa.js';
import { ponerSugerencia } from '../consejos.js';
import { vistaNutricion, abrirComida } from './comidas.js';

export async function mostrar(caja) {
  const dia = diaLocal();
  const [rutina, plan, objetivos, activa, sesiones, comidas, apuntado] = await Promise.all([
    leerAjuste('rutina'), leerAjuste('plan'), leerAjuste('objetivos'), leerAjuste('activa'),
    leerSesiones(), leerComidas(), leerDia(dia),
  ]);
  const pasos = apuntado?.pasos;

  caja.innerHTML = `
    <header><h1>${saludo()}</h1><p class="suave">${fechaLarga(new Date())}</p></header>
    ${activa ? vistaEnCurso(activa) : vistaToca(rutina, plan, sesiones, dia)}
    ${vistaSemana(sesiones, plan, dia)}
    <section class="tarjeta" data-mapa></section>
    <section class="tarjeta">
      <h2>Nutrición de hoy</h2>
      ${vistaNutricion(comidas.filter((c) => c.dia === dia), objetivos)}
      <button class="secundario" data-comida>Añadir comida</button>
      <div class="ia" data-sugerencia></div>
    </section>
    <section class="tarjeta">
      ${pasos == null ? '<h2>Pasos</h2>' : medidor('Pasos', pasos, objetivos.pasosMin, 'pasos', piePasos(pasos, objetivos))}
      <form class="apuntar">
        <label>Pasos de hoy<input name="pasos" inputmode="numeric" autocomplete="off" value="${num(pasos)}"></label>
        <button>Guardar</button>
      </form>
      <p class="suave">Cópialos a mano de la app Salud: una web no puede leerla.</p>
    </section>`;

  pintarMapa(caja.querySelector('[data-mapa]'), { rutina, plan, sesiones, activa });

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

function saludo() {
  const h = new Date().getHours();
  if (h >= 6 && h < 14) return 'Buenos días';
  return h >= 14 && h < 21 ? 'Buenas tardes' : 'Buenas noches';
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
  return `
    <section class="tarjeta destacada">
      <div><p>${deHoy ? `Hoy ya has hecho ${esc(deHoy.nombre)}. Después:` : 'Hoy toca'}</p><h2 class="titular">${esc(toca.nombre)}</h2></div>
      ${barra(ejercicios.map((ex) => ex.series.map(() => false)))}
      <p>${ejercicios.length} ejercicios, ${ejercicios.flatMap((ex) => ex.series).length} series, unos ${Math.round(segundosPendientes(ejercicios) / 60)} min</p>
      <a class="boton ${deHoy ? 'secundario' : 'principal'}" href="#entreno/empezar">Empezar ${esc(toca.nombre)}</a>
    </section>`;
}

// La semana va de lunes a domingo y el objetivo es tu plan: 3 o 4 días.
function vistaSemana(sesiones, plan, dia) {
  const lunes = sumarDias(dia, -((new Date().getDay() + 6) % 7));
  const hechos = sesiones.filter((s) => diaLocal(s.inicio) >= lunes && diaLocal(s.inicio) <= dia).length;
  const faltan = plan - hechos;
  return `
    <section class="tarjeta">
      <div class="fila"><h2>Entrenos esta semana</h2><span class="cuenta ${faltan > 0 ? '' : 'ok'}">${hechos} de ${plan}</span></div>
      ${barra(Array.from({ length: Math.max(plan, hechos) }, (_, i) => [i < hechos]), { que: 'entrenos de la semana hechos' })}
      <p class="suave">${faltan > 0 ? `${faltan === 1 ? 'Te queda 1' : `Te quedan ${faltan}`} hasta el domingo.` : 'Objetivo de la semana cumplido.'}</p>
    </section>`;
}

function piePasos(pasos, { pasosMin, pasosMax }) {
  if (pasos < pasosMin) return `Faltan ${miles(pasosMin - pasos)} para tu mínimo`;
  return pasos <= pasosMax ? `Dentro de tu objetivo, de ${miles(pasosMin)} a ${miles(pasosMax)}` : `Por encima de tu objetivo de ${miles(pasosMax)}`;
}
