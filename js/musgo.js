// La seña de MossFit: una piedra que se cubre de musgo con los entrenos de la semana, y Musguito, su versión pequeña.
// El musgo solo depende de los entrenos hechos: mismo dato, mismo dibujo.
import { META_SEMANA, resumenSemana } from './semana.js';

// Números repetibles: el musgo sale siempre en el mismo sitio.
function dado(semilla) {
  let n = semilla;
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}
const c = (n) => Math.round(n * 10) / 10;

// Una mata vista de cerca es una estrella de hojitas; de lejos, muchas juntas hacen la alfombra.
function mata(x, y, r, giro, hueco = 0.5) {
  const puntas = r > 5 ? 9 : 7;
  let d = '';
  for (let i = 0; i < puntas * 2; i++) {
    const a = giro + (i * Math.PI) / puntas, l = i % 2 ? r * hueco : r;
    d += `${i ? 'L' : 'M'}${c(x + l * Math.cos(a))} ${c(y + l * 0.85 * Math.sin(a))}`;
  }
  return `${d}Z`;
}

function dentro([x, y], borde) {
  let si = false;
  for (let i = 0, j = borde.length - 1; i < borde.length; j = i++) {
    const [xi, yi] = borde[i], [xj, yj] = borde[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si;
  }
  return si;
}

// Reparte matas y dice en qué entreno de la semana aparece cada una: de arriba abajo, con entrantes.
function sembrar({ borde, ancho, alto, cuantas, radio, semilla }) {
  const azar = dado(semilla);
  const cima = Math.min(...borde.map(([, y]) => y));
  const matas = [];
  for (let intento = 0; matas.length < cuantas && intento < 6000; intento++) {
    const p = [azar() * ancho, azar() * alto];
    if (!dentro(p, borde) || matas.some((m) => Math.hypot(m.x - p[0], m.y - p[1]) < radio * 0.95)) continue;
    const altura = (p[1] - cima) / (alto - cima);
    const lado = Math.abs(p[0] / ancho - 0.42);
    matas.push({ x: p[0], y: p[1], r: radio * (0.8 + azar() * 0.5), giro: azar() * 6, luz: 1 - altura - (p[0] / ancho) * 0.45 + azar() * 0.5, orden: altura + lado * 0.5 + azar() * 0.22 });
  }
  matas.sort((a, b) => a.orden - b.orden);
  return matas.map((m, i) => ({ ...m, paso: i < matas.length * 0.05 ? 0 : Math.min(META_SEMANA, 1 + Math.floor(((i / matas.length - 0.05) / 0.95) * META_SEMANA)) }));
}

// Tres capas: sombra, alfombra y hojas al sol, que son más claras donde da la luz de arriba.
function musgo(matas, hechos, nuevo) {
  const pasos = Math.min(META_SEMANA, hechos);
  const hojas = (m) => [[0, -0.1, 0.62], [0.55, 0.3, 0.42], [-0.6, 0.15, 0.45]].map(([x, y, r], i) => mata(m.x + m.r * x, m.y + m.r * y, m.r * r, m.giro + i, 0.35));
  const capas = [
    ['0', (m) => mata(m.x, m.y + 1.5, m.r * 1.35, m.giro, 0.78)],
    ['1', (m) => mata(m.x, m.y, m.r * 1.15, m.giro + 1, 0.72)],
    ['2', (m) => (m.luz > 0.35 ? hojas(m).join('') : hojas(m)[0])],
    ['3', (m) => (m.luz > 0.72 ? hojas(m)[0] + hojas(m)[2] : '')],
    ['4', (m) => (m.luz > 1.02 ? mata(m.x, m.y - m.r * 0.1, m.r * 0.4, m.giro, 0.35) : '')],
  ];
  return capas.map(([tono, dibujo]) => Array.from({ length: pasos + 1 }, (_, paso) => {
    const d = matas.filter((m) => m.paso === paso).map(dibujo).join('');
    return d && `<path class="musgo-${tono}${nuevo && paso === pasos ? ' brota' : ''}" d="${d}"/>`;
  }).join('')).join('');
}

const PIEDRA = {
  borde: [[8, 150], [3, 116], [20, 74], [54, 36], [98, 16], [146, 28], [180, 66], [196, 112], [193, 150]],
  caras: [
    [1, '8,150 3,116 20,74 52,92 58,150'], [2, '20,74 54,36 90,62 52,92'], [3, '54,36 98,16 90,62'],
    [3, '98,16 146,28 132,70 90,62'], [2, '146,28 180,66 132,70'], [1, '180,66 196,112 150,112 132,70'],
    [2, '52,92 90,62 132,70 112,118'], [1, '52,92 112,118 104,150 58,150'], [0, '132,70 150,112 144,150 104,150 112,118'], [0, '196,112 193,150 144,150 150,112'],
  ],
};
const MATAS = sembrar({ borde: PIEDRA.borde, ancho: 200, alto: 138, cuantas: 230, radio: 6.6, semilla: 41 });

// Con la semana llena el musgo echa sus cápsulas: es lo que hace el musgo de verdad cuando está sano.
const TALLOS = [[62, 34, -3], [76, 25, 2], [95, 15, -2], [104, 14, 4], [124, 20, 3], [146, 27, 5], [38, 54, -4]];

export function piedra(hechos, { nuevo = false } = {}) {
  const lleno = hechos >= META_SEMANA;
  const que = lleno ? 'cubierta de musgo' : hechos ? 'con musgo a medias' : 'casi sin musgo';
  return `<svg class="piedra" viewBox="0 0 200 150" role="img" aria-label="Piedra ${que}: ${hechos} de ${META_SEMANA} entrenos esta semana">
    ${PIEDRA.caras.map(([tono, puntos]) => `<polygon class="cara-${tono}" points="${puntos}"/>`).join('')}
    ${lleno ? `<g class="tallos${nuevo ? ' brota' : ''}">${TALLOS.map(([x, y, giro]) => `<path d="M${x} ${y}q${giro * 0.2} -7 ${giro} -13"/><circle cx="${x + giro}" cy="${y - 14}" r="2.3"/>`).join('')}</g>` : ''}
    ${musgo(MATAS, hechos, nuevo)}
  </svg>`;
}

const CABEZA = [[6, 58], [4, 38], [14, 20], [32, 12], [50, 19], [60, 37], [58, 58]];
const PELO = sembrar({ borde: [[5, 40], [14, 18], [32, 10], [51, 17], [60, 38], [48, 27], [32, 24], [17, 28]], ancho: 64, alto: 42, cuantas: 26, radio: 4.6, semilla: 7 });

// Cómo está Musguito: por los entrenos de la semana y los días que quedan. Nada más.
export function animo(sesiones) {
  const r = resumenSemana(sesiones);
  const estado = !r.faltan ? 'lleno' : r.hechos && r.faltan <= r.quedan ? 'atento' : 'quieto';
  return { estado, hechos: r.hechos };
}
const OJOS = { quieto: [3.4, 40.5], atento: [9, 37], lleno: [11, 35.5] };
const DICE = { quieto: 'en calma', atento: 'atento', lleno: 'cubierto de musgo' };

export function musguito(sesiones, clase = '') {
  const { estado, hechos } = animo(sesiones);
  const [alto, y] = OJOS[estado];
  return `<svg class="musguito ${estado} ${clase}" viewBox="0 0 64 60" role="img" aria-label="Musguito, ${DICE[estado]}">
    <polygon class="cara-1" points="${CABEZA.join(' ')}"/>
    <polygon class="cara-2" points="14,20 32,12 50,19 48,50 16,50"/>
    <polygon class="cara-0" points="6,58 16,50 48,50 58,58"/>
    ${musgo(PELO, hechos, false)}
    <rect class="ojo" x="21.5" y="${y}" width="6" height="${alto}" rx="1.7"/><rect class="ojo" x="36.5" y="${y}" width="6" height="${alto}" rx="1.7"/>
  </svg>`;
}

// Un aviso con voz propia: lo dice Musguito.
export const voz = (texto, sesiones) => (texto ? `<div class="voz">${musguito(sesiones)}<p>${texto}</p></div>` : '');
