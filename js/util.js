const SIMBOLOS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => SIMBOLOS[c]);

// 42.5 -> "42,5"
export const num = (n) => (n == null ? '' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false }));

// "42,5" -> 42.5; vacío o no válido -> null
export function leerNumero(texto) {
  const limpio = String(texto).trim().replace(',', '.');
  return limpio === '' || !Number.isFinite(Number(limpio)) ? null : Number(limpio);
}

// "2.650" o "2650" -> 2650. En calorías y pasos el punto separa miles.
export const leerEntero = (texto) => {
  const n = leerNumero(String(texto).trim().replace(/[.\s](?=\d{3}(\D|$))/g, ''));
  return n == null ? null : Math.round(n);
};

// 2650 -> "2.650"
export const miles = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1, useGrouping: 'always' });

// Día del calendario en la hora del dispositivo: "2026-12-23"
export const diaLocal = (fecha = new Date()) => new Date(fecha).toLocaleDateString('sv-SE');
export const fechaDeDia = (dia) => new Date(`${dia}T12:00`);
export const sumarDias = (dia, n) => {
  const fecha = fechaDeDia(dia);
  fecha.setDate(fecha.getDate() + n);
  return diaLocal(fecha);
};

// Lo que llevas frente a tu objetivo, con su barra. `pie` explica lo que falta.
// Iconos sueltos, del mismo set que la barra de abajo.
const icono = (trazo) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trazo}"/></svg>`;
export const HECHO = icono('M5 12.5l4.500 4.500L19 7.500');
export const MAS = icono('M12 5v14M5 12h14');
export const MENOS = icono('M5 12h14');

const anchos = {}; // lo último que marcaba cada barra: crece desde ahí, no desde cero
export const crecer = (nombre, ancho) => {
  const antes = anchos[nombre] ?? 0;
  anchos[nombre] = ancho;
  return `--antes:${antes}%;width:${ancho}%`;
};

export const medidor = (nombre, valor, objetivo, unidad, pie) => `
  <div class="medidor">
    <div class="fila"><h3>${nombre}</h3><span><b>${miles(valor)}</b> de ${miles(objetivo)} ${unidad}</span></div>
    <div class="medidor-barra" role="img" aria-label="${Math.round((valor / objetivo) * 100)} % del objetivo"><i style="${crecer(nombre, Math.min(100, (valor / objetivo) * 100))}"></i></div>
    <p>${pie}</p>
  </div>`;

// Anillo de objetivo. Se rellena desde lo último que marcaba o, en una vista previa, desde el % que le digas.
export function anillo(nombre, valor, objetivo, unidad, desde) {
  const parte = Math.min(100, (valor / objetivo) * 100);
  const antes = desde ?? anchos[`anillo ${nombre}`] ?? 0;
  if (desde == null) anchos[`anillo ${nombre}`] = parte;
  return `<div class="anillo" role="img" aria-label="${nombre}: ${miles(valor)} de ${miles(objetivo)} ${unidad}">
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="53"/><circle class="avance" cx="60" cy="60" r="53" pathLength="100" style="--antes:${100 - antes};stroke-dashoffset:${100 - parte}${parte ? parte === 100 ? ';stroke-dasharray:102 100' : '' : ';visibility:hidden'}"/></svg>
    <span><b>${miles(valor)}</b><small>de ${miles(objetivo)} ${unidad}</small></span></div>`;
}

export const UNIDAD = { kg: 'kg', mano: 'kg por mano', ayuda: 'kg de ayuda', lastre: 'kg de lastre' };
export const pesoTexto = (tipo, kg) => {
  if (kg == null) return 'calibrar';
  if (kg === 0) return tipo === 'ayuda' ? 'sin ayuda' : 'sin peso';
  return `${num(kg)} ${UNIDAD[tipo] ?? 'kg'}`;
};

// Las series registradas, una a una y en su orden: "2 series de 30 kg de ayuda × 5; sin ayuda × 4 y 3".
// Las seguidas con el mismo peso lo dicen una sola vez.
export const serieTexto = (tipo, { kg, reps }) => `${kg == null ? 'sin peso' : pesoTexto(tipo, kg)} × ${reps == null ? '?' : num(reps)}`;
export function seriesTexto(tipo, series) {
  const grupos = [];
  for (const { kg, reps } of series) {
    const texto = reps == null ? '?' : num(reps);
    const peso = serieTexto(tipo, { kg, reps }).slice(0, -texto.length);
    if (grupos.at(-1)?.peso === peso) grupos.at(-1).reps.push(texto);
    else grupos.push({ peso, reps: [texto] });
  }
  return grupos.map(({ peso, reps }) => {
    if (reps.length === 1) return peso + reps[0];
    if (reps.every((r) => r === reps[0])) return `${reps.length} series de ${peso}${reps[0]}`.replace(' de sin ', ' sin ');
    return `${peso}${reps.slice(0, -1).join(', ')} y ${reps.at(-1)}`;
  }).join('; ');
}

// Barra de pesas: un disco por serie, agrupados por ejercicio. `nuevo` ("0-2") anima el disco recién puesto.
export function barra(grupos, { nuevo, clase = '', que = 'series hechas' } = {}) {
  const series = grupos.flat();
  return `<div class="barra ${clase}" role="img" aria-label="${series.filter(Boolean).length} de ${series.length} ${que}">
    ${grupos.map((grupo, i) => `<span style="flex-grow:${grupo.length}">${grupo.map((hecha, n) =>
    `<i class="${hecha ? 'puesto' : ''}${nuevo === `${i}-${n}` ? ' nuevo' : ''}"></i>`).join('')}</span>`).join('')}</div>`;
}

export const hora = (iso) => new Date(iso).toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit' });
export const horaExacta = (iso) => new Date(iso).toLocaleTimeString('es-ES');
export const fechaLarga = (iso) => {
  const texto = new Date(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return texto[0].toUpperCase() + texto.slice(1);
};

// "hoy a las 18:20", "ayer a las 9:05" o "mar, 22 dic"
export function cuando(iso, laHora = hora) {
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  return dias === 0 || dias === 1 ? `${dias ? 'ayer' : 'hoy'} a las ${laHora(iso)}` : fecha(iso);
}

export function duracion({ inicio, fin }) {
  const minutos = Math.max(0, Math.round((new Date(fin) - new Date(inicio)) / 60000));
  return minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
}

export const fecha = (iso) => new Date(iso).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

let ocultar;
// hecho: con la marca de conseguido, para lo que se acaba de guardar.
export function aviso(texto, hecho) {
  const caja = document.getElementById('aviso');
  caja.textContent = texto;
  if (hecho) caja.insertAdjacentHTML('afterbegin', HECHO);
  caja.classList.add('visible');
  clearTimeout(ocultar);
  ocultar = setTimeout(() => caja.classList.remove('visible'), 3000);
}

// Abre una hoja inferior y devuelve el <dialog>. Se elimina sola al cerrarse.
export function abrirHoja(html) {
  const hoja = document.createElement('dialog');
  hoja.innerHTML = html;
  hoja.addEventListener('close', () => hoja.remove());
  hoja.addEventListener('click', (e) => {
    if (e.target === hoja || e.target.closest('[data-cerrar]')) hoja.close();
  });
  document.body.append(hoja);
  hoja.showModal();
  return hoja;
}
