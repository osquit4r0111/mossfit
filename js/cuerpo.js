// Cuerpo en 2D, delante y detrás. Cada zona se pinta con un nivel de 0 (nada) a 4 (mucho).
// Solo se dibuja la mitad derecha de cada figura; la otra es su espejo.
import { esc } from './util.js';

export const ZONAS = {
  pecho: 'Pecho', dorsal: 'Dorsales', trapecio: 'Trapecio y espalda alta', lumbar: 'Lumbar',
  hombroAnt: 'Hombro anterior', hombroLat: 'Hombro lateral', hombroPost: 'Hombro posterior', manguito: 'Manguito rotador',
  biceps: 'Bíceps', triceps: 'Tríceps', antebrazo: 'Antebrazo',
  abdomen: 'Abdomen', oblicuos: 'Oblicuos',
  cuadriceps: 'Cuádriceps', femoral: 'Femoral', gluteo: 'Glúteo', aductor: 'Aductores', gemelo: 'Gemelo',
};

const SILUETA = 'M-.5 6C10 6 16.5 14 16.5 27C16.5 38 13 46 9.5 50L10.5 60C16 65 28 67 38 69C50 71 58 79 60 93C62 106 63 116 66 128C69 140 71 148 74 158C79 174 81 190 82 206C86 213 88 223 87 232C86 240 81 246 77 243C72 240 70 230 69 218L69 207C63 192 57 176 54 160C51 146 47 130 43 113C42 130 38 145 33 160C31 172 33 182 36 192C42 208 43 228 41 248C39 266 35 280 33 292C36 306 37 322 34 340C31 358 26 372 24 384C25 392 31 398 32 403C31 407 20 408 12 406C9 400 8 392 9 384C8.5 368 5.5 350 6 330C6.5 314 8 304 7.5 292C6 268 3 240 2 212L-.5 208Z';

const DELANTE = [
  ['trapecio', 'M11 54C13 61 22 65 33 68.5C26 71 17 70.5 8 66C10 62 11 58 11 54Z'],
  ['pecho', 'M1.5 82C10 77 24 76 34 80C41 85 45 94 42 104C36 114 24 119 12 117C5 116 1.5 113 1.5 110Z'],
  ['hombroAnt', 'M28 74C37 70.5 45 72 49 77C52 88 51 100 45.5 109C45 97 42 87 35 79Z'],
  ['hombroLat', 'M51.5 77C57 82 59 91 60 100C61 108 61.5 114 62 120C57 118 51 114 48 109.5C53 100 54.5 88 51.5 77Z'],
  ['biceps', 'M47.5 112C54 115 60 121 62.5 130C65 141 66 148 66 155C62 159 58 157 56 152C52 140 48 126 47.5 112Z'],
  ['antebrazo', 'M67.5 151C73 160 78 176 79.5 194C79.7 200 78.5 205 77 206C73 194 68 178 66 161Z'],
  ['antebrazo', 'M56.5 157C62 161 66 169 69 180C72 190 74.5 199 75 206L71 206C65 192 58.5 174 56.5 157Z'],
  ['abdomen', 'M1.3 121C7 119.5 12 120 15.5 122.5L16 133C11 135 5 135.5 1.3 134.5Z'],
  ['abdomen', 'M1.3 137C6 138 11 137.5 16 135.5L16.2 148C11 150 5 150.5 1.3 150Z'],
  ['abdomen', 'M1.3 152.5C6 153 11 152.5 16 150.5L15.8 165C11 166.5 5 167 1.3 166.5Z'],
  ['abdomen', 'M1.3 169C6 169.5 11 169 15.5 167.5C15 182 9 196 1.3 204Z'],
  ['oblicuos', 'M18.5 124C27 122 35 118 41 112C40 130 36 146 31 159C29 171 31 180 34 190C27 185 20 178 17.8 170C18.8 156 19.5 140 18.5 124Z'],
  ['cuadriceps', 'M36 198C41 213 41.5 232 39 250C37 264 35 274 32 281C27.5 276 27.5 262 29.5 246C31.5 228 33 212 36 198Z'],
  ['cuadriceps', 'M31 195C34 212 30 238 27 256C25 266 22 272 19.5 274C15 262 14 240 17 222C20 210 25 202 31 195Z'],
  ['cuadriceps', 'M13 238C14 256 16.5 268 19 277C20 285 16 289 12 287.5C8 280 7.5 262 9.5 249Z'],
  ['aductor', 'M3 210C11 208 19 203 27 195.5C18 206 13 221 12 236C10 243 8.5 248 7.8 256C5 240 3.5 225 3 210Z'],
  ['gemelo', 'M22 301C30 303 34.5 316 32.5 334C29.5 352 25 366 21.5 379C19 360 18.5 330 22 301Z'],
  ['gemelo', 'M10 303C9 314 7 326 8.5 344C9.5 356 11 366 13 375C16 352 16 324 10 303Z'],
];

const DETRAS = [
  ['trapecio', 'M1.3 44C6 49 9 54 10.5 61C17 65.5 28 68.5 38 70.5C31 77 23 83 18.5 92C13 107 8 124 1.3 139Z'],
  ['hombroPost', 'M41 71.5C48 72 53.5 76 56 82C56 92 53 102 48 108C42 100 35 92 28.5 86.5C31 80 35 75 41 71.5Z'],
  ['hombroLat', 'M57.5 82C60 90 61.5 106 62.5 119C57 117.5 52.5 114 49.7 109.5C55 101 58 92 57.5 82Z'],
  ['manguito', 'M26.5 88.5C34 93 41 101 45 108C39 113.5 28 112 17.5 106C19 99 22 93 26.5 88.5Z'],
  ['dorsal', 'M16.5 108.5C26 114.5 37 116.5 42.5 111.5C42 128 37.5 143 31.5 156C25 163 17 166.5 9 166C6 158 3.5 150 2 143C8 132 13 120 16.5 108.5Z'],
  ['lumbar', 'M1.3 148C3.5 156 6 165 9.5 171C11.5 179 11 185 8.5 190C5 188 3 187 1.3 186.5Z'],
  ['oblicuos', 'M31.5 160C30 170 31.5 178 34 186C27 181.5 20 180.5 13.5 182C13.5 176 12.5 172 11.5 169C19 169 26 165 31.5 160Z'],
  ['triceps', 'M48.5 112.5C52 116 55 121 57 128C59.5 138 61.5 147 62.5 156.5C60 157 58.5 156 57 153C52.5 141 49 127 48.5 112.5Z'],
  ['triceps', 'M52 114.5C57.5 118 62.5 122 64.5 130C67.5 141 70 149 71 156.5C69 158 67 158 65 157C64 143 60 127 52 114.5Z'],
  ['antebrazo', 'M58 160C62 161 65 161 67 160.5C71 174 74 190 75.5 206L71 206C66 192 60 176 58 160Z'],
  ['antebrazo', 'M69.5 160L73 159.5C78 175 80 190 80 204L78 206C76.5 190 73.5 174 69.5 160Z'],
  ['gluteo', 'M1.5 194C8 186 23 183 34 190C40 201 42 212 38 221C29 230 12 230.5 1.5 222Z'],
  ['femoral', 'M39.5 226C41 244 38 266 33 286C28.5 284 25.5 276 24.5 264C23.5 250 24 240 25 231.5C31 231 36 229 39.5 226Z'],
  ['femoral', 'M4 228C10 231.5 17 232.5 22.5 232C21.5 246 21.5 262 20.5 276C18 285 13 289 10 288.5C8.5 268 5.5 248 4 228Z'],
  ['gemelo', 'M21.5 299C30 300 35 314 34 328C32 338 28 344.5 23.5 344C20.5 332 20.5 314 21.5 299Z'],
  ['gemelo', 'M19 299C11 301 6.5 316 7.5 332C9.5 342 15 347 21 344.5C19 330 18.5 314 19 299Z'],
  ['gemelo', 'M9.5 346C16 350.5 26 350.5 31 345.5C28 360 24.5 372 22.5 383L12 383C11.5 370 10 358 9.5 346Z'],
];

// Líneas de relieve sin color: clavícula, serratos, rótulas, codos y columna.
const RELIEVE = {
  delante: 'M3 73C12 74 22 73 31 71M34 119L28 124M36 126L30 131M35.5 134L29.5 139M15 293C19 296 25 296 28 292M16 299C20 301 24 300 26 298',
  detras: 'M0 142V188M61 158C64 160 68 160 71 158M12 292C18 295 25 295 30 291',
};

function figura(zonas, relieve, niveles, x, nuevas) {
  const mitad = `<path class="silueta" d="${SILUETA}"/>${zonas.map(([zona, d]) =>
    `<path class="zona n${niveles[zona] ?? 0}${nuevas?.includes(zona) ? ' nueva' : ''}" data-zona="${zona}" d="${d}"/>`).join('')}<path class="relieve" d="${relieve}"/>`;
  return `<g transform="translate(${x} 0)">${mitad}<g transform="scale(-1 1)">${mitad}</g></g>`;
}

// nuevas: zonas que se acaban de trabajar, para iluminarlas una vez. clase: variante del dibujo.
// niveles: { pecho: 4, triceps: 2, … }. descripcion: lo mismo en palabras, para quien no ve el dibujo.
export function cuerpo(niveles, descripcion, { nuevas, clase = '' } = {}) {
  return `<svg class="cuerpo ${clase}" viewBox="0 0 380 428" role="img" aria-label="${esc(descripcion)}">
    ${figura(DELANTE, RELIEVE.delante, niveles, 95, nuevas)}${figura(DETRAS, RELIEVE.detras, niveles, 285, nuevas)}
    <text x="95" y="425">Delante</text><text x="285" y="425">Detrás</text></svg>`;
}
