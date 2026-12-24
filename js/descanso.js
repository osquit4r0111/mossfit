// Temporizador de descanso y pantalla encendida.
// Se guarda la hora de fin, no una cuenta atrás: si sales y vuelves, sigue siendo correcto.
import { esc } from './util.js';

const barra = document.getElementById('descanso');
let fin = 0;
let total = 0;
let sonado = true;
let alCambiar = () => {};
let alCorrer = () => {};
let audio;
let bloqueo;
let entrenando = false;

export function empezarDescanso(segundos, siguiente) {
  // iOS solo deja sonar si el audio se activa durante un toque.
  audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
  audio.resume();
  mostrarDescanso({ fin: Date.now() + segundos * 1000, total: segundos, siguiente });
  alCambiar({ fin, total, siguiente });
}

export function mostrarDescanso(descanso) {
  if (!descanso) return pararDescanso(false);
  ({ fin, total } = descanso);
  sonado = fin <= Date.now();
  barra.innerHTML = `
    <div class="descanso-avance"></div>
    <div class="descanso-texto"><strong></strong><span>${esc(descanso.siguiente)}</span></div>
    <button data-d="-15" aria-label="Quitar 15 segundos">−15</button>
    <button data-d="15" aria-label="Añadir 15 segundos">+15</button>
    <button data-d="0">Saltar</button>`;
  barra.hidden = false;
  barra.dataset.siguiente = descanso.siguiente;
  pintar();
}

export function pararDescanso(avisar = true) {
  fin = 0;
  sonado = true;
  barra.hidden = true;
  if (avisar) alCambiar(null);
}

export const alCambiarDescanso = (funcion) => { alCambiar = funcion; };
// Avisa varias veces por segundo de lo que queda: lo usa el dial del modo cabina.
export const alCorrerDescanso = (funcion) => { alCorrer = funcion; };

export const reloj = (segundos) => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

function pintar() {
  if (!fin) return;
  const quedan = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  barra.classList.toggle('listo', quedan === 0);
  barra.querySelector('strong').textContent = quedan ? reloj(quedan) : '¡Ya!';
  barra.querySelector('.descanso-avance').style.transform = `scaleX(${Math.min(1, quedan / total)})`;
  barra.querySelector('[data-d="0"]').textContent = quedan ? 'Saltar' : 'Cerrar';
  if (!quedan && !sonado) {
    sonado = true;
    pitar();
  }
  alCorrer(quedan, total);
}

function pitar() {
  if (!audio) return;
  for (let i = 0; i < 3; i++) {
    const inicio = audio.currentTime + i * 0.3;
    const tono = audio.createOscillator();
    const volumen = audio.createGain();
    tono.frequency.value = 880;
    volumen.gain.setValueAtTime(0.4, inicio);
    volumen.gain.exponentialRampToValueAtTime(0.001, inicio + 0.22);
    tono.connect(volumen).connect(audio.destination);
    tono.start(inicio);
    tono.stop(inicio + 0.25);
  }
}

barra.addEventListener('click', (e) => {
  const boton = e.target.closest('button');
  if (boton) moverDescanso(Number(boton.dataset.d));
});

// Suma o quita segundos. Con 0, se salta el descanso.
export function moverDescanso(cambio) {
  if (!cambio) return pararDescanso();
  fin = Math.max(Date.now(), Math.max(fin, Date.now()) + cambio * 1000);
  total = Math.max(total, (fin - Date.now()) / 1000);
  if (cambio > 0) sonado = false;
  alCambiar({ fin, total, siguiente: barra.dataset.siguiente });
  pintar();
}

setInterval(pintar, 250);

// iOS suelta el bloqueo al salir de la app, así que se pide otra vez al volver.
export async function pantallaEncendida(activar) {
  entrenando = activar;
  if (!activar) {
    bloqueo?.release();
    bloqueo = null;
  } else if (document.visibilityState === 'visible' && (!bloqueo || bloqueo.released)) {
    try {
      bloqueo = await navigator.wakeLock?.request('screen');
      if (!entrenando) pantallaEncendida(false);
    } catch { /* ahorro de batería o navegador sin soporte */ }
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (entrenando) pantallaEncendida(true);
  pintar();
});
