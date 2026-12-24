// Todo se guarda en IndexedDB, dentro del propio dispositivo.
// Para un apartado nuevo: añade su almacén a ALMACENES y sube VERSION.

const VERSION = 2;
const ALMACENES = {
  ajustes: undefined, // clave suelta: rutina, objetivos, plan, perfil (notas sobre ti para la IA), pesoCuerpo, medidas ([{ dia, hombros, pecho, cintura }] en cm), activa, ultimaCopia, claveGemini, estimaciones (usos de IA de hoy), sugerencia, analisis, chat
  sesiones: { keyPath: 'id' },
  comidas: { keyPath: 'id' }, // { id, dia: 'AAAA-MM-DD', nombre, kcal, proteina, foto: true|false, ingredientes?: [{ nombre, gramos }] }
  fotos: { keyPath: 'id' }, // { id de la comida, datos: imagen en texto }. Aparte, para no cargarlas todas en cada lista
  dias: { keyPath: 'dia' }, // { dia: 'AAAA-MM-DD', pasos }
};

// Solo de este dispositivo: ni salen en la copia ni los cambia una importada.
const LOCALES = ['claveGemini', 'estimaciones', 'sugerencia'];

// Todo lo que no son ajustes: se exporta y se importa entero.
const LISTAS = Object.keys(ALMACENES).filter((nombre) => nombre !== 'ajustes');

let conexion;
function abrir() {
  conexion ??= new Promise((ok, mal) => {
    const peticion = indexedDB.open('mossfit', VERSION);
    peticion.onupgradeneeded = () => {
      const bd = peticion.result;
      for (const [nombre, opciones] of Object.entries(ALMACENES)) {
        if (!bd.objectStoreNames.contains(nombre)) bd.createObjectStore(nombre, opciones);
      }
    };
    // Otra ventana sigue abierta con la versión anterior: en cuanto se cierre, esta continúa sola.
    peticion.onblocked = () => {
      document.getElementById('pantalla').textContent = 'Cierra las demás ventanas de MossFit para terminar de actualizar.';
    };
    peticion.onsuccess = () => {
      peticion.result.onclose = () => { conexion = null; };
      peticion.result.onversionchange = () => { peticion.result.close(); conexion = null; };
      ok(peticion.result);
    };
    peticion.onerror = () => { conexion = null; mal(peticion.error); };
  });
  return conexion;
}

// Una operación = una transacción: o se guarda todo o no se guarda nada.
async function operar(modo, trabajo) {
  // "strict": no se da por guardado hasta que está escrito en disco, por si se apaga el móvil.
  const transaccion = (bd) => bd.transaction(Object.keys(ALMACENES), modo, { durability: 'strict' });
  let tx;
  try {
    tx = transaccion(await abrir());
  } catch {
    conexion = null; // iOS puede cortar la conexión con la app en segundo plano: se abre otra
    tx = transaccion(await abrir());
  }
  return new Promise((ok, mal) => {
    const peticion = trabajo((nombre) => tx.objectStore(nombre));
    tx.oncomplete = () => ok(peticion?.result);
    tx.onerror = tx.onabort = () => mal(tx.error);
  });
}

export const leerAjuste = (clave) => operar('readonly', (a) => a('ajustes').get(clave));
export const guardarAjuste = (clave, valor) => operar('readwrite', (a) => a('ajustes').put(valor, clave));

// El código publicado no lleva nada tuyo. En el PC, la primera vez, tu rutina, tus objetivos y tus notas salen
// de privado/inicial.json, que no se publica. En el móvil llegan con tu copia de seguridad.
//
// Cada ejercicio de la rutina: kg de la semana 3 (null = calibrar), reps [mínimo, tope], descanso en segundos,
// tipo 'kg' | 'mano' (por mano) | 'ayuda' (menos es mejor) | 'lastre' (0 = sin peso), paso de los botones +/-
// y subida sugerida (si no, igual que paso). Cada día del plan: ejercicios [id, series] y parejas para superserie.
export const EN_PC = ['localhost', '127.0.0.1'].includes(location.hostname);

// Devuelve si ya hay una rutina con la que trabajar.
export async function prepararDatos() {
  navigator.storage?.persist?.(); // pide al sistema que no borre los datos
  const [rutina, perfil, pesoCuerpo] = await Promise.all(['rutina', 'perfil', 'pesoCuerpo'].map(leerAjuste));
  if (!EN_PC || (rutina && perfil && pesoCuerpo)) return !!rutina;
  const inicial = await fetch('privado/inicial.json').then((r) => r.json()).catch(() => null);
  if (!inicial) return !!rutina;
  await operar('readwrite', (a) => {
    for (const [clave, valor] of Object.entries(inicial)) {
      if (!rutina || (clave === 'perfil' && !perfil) || (clave === 'pesoCuerpo' && !pesoCuerpo)) a('ajustes').put(valor, clave);
    }
  });
  return true;
}

// El id es la fecha de inicio, así que salen ordenadas de más antigua a más reciente.
export const leerSesiones = () => operar('readonly', (a) => a('sesiones').getAll());

export const guardarSesion = (sesion) => operar('readwrite', (a) => {
  a('sesiones').put(sesion);
  a('ajustes').delete('activa');
});

export const descartarActiva = () => operar('readwrite', (a) => a('ajustes').delete('activa'));

export const borrarSesion = (id) => operar('readwrite', (a) => a('sesiones').delete(id));

export const leerComidas = () => operar('readonly', (a) => a('comidas').getAll());
export const leerFoto = async (id) => (await operar('readonly', (a) => a('fotos').get(id)))?.datos;

// foto: imagen nueva, null para quitarla o undefined para dejar la que hubiera.
export const guardarComida = (comida, foto) => operar('readwrite', (a) => {
  a('comidas').put(comida);
  if (foto) a('fotos').put({ id: comida.id, datos: foto });
  else if (foto === null) a('fotos').delete(comida.id);
});

export const borrarComida = (id) => operar('readwrite', (a) => {
  a('comidas').delete(id);
  a('fotos').delete(id);
});

export const leerDia = (dia) => operar('readonly', (a) => a('dias').get(dia));
export const guardarDia = (datosDia) => operar('readwrite', (a) => a('dias').put(datosDia));

export async function exportar() {
  const ajustes = {};
  for (const clave of await operar('readonly', (a) => a('ajustes').getAllKeys())) {
    if (!LOCALES.includes(clave)) ajustes[clave] = await leerAjuste(clave);
  }
  const copia = { app: 'MossFit', formato: 1, fecha: new Date().toISOString(), ajustes };
  for (const nombre of LISTAS) copia[nombre] = await operar('readonly', (a) => a(nombre).getAll());
  return copia;
}

// Las copias de antes de tener comidas no traen esos apartados, y siguen valiendo.
export function esCopiaValida(copia) {
  return copia?.app === 'MossFit' && copia.formato === 1
    && !!copia.ajustes?.rutina?.ejercicios && !!copia.ajustes.rutina.planes
    && Array.isArray(copia.sesiones) && copia.sesiones.every((s) => s?.id && s.inicio
      && Array.isArray(s.ejercicios) && s.ejercicios.every((ex) => Array.isArray(ex?.series)))
    && LISTAS.every((nombre) => (copia[nombre] ?? []).every?.((x) => x?.[ALMACENES[nombre].keyPath]));
}

// Sustituye todo lo que haya por el contenido de la copia. La hora de la última exportación no retrocede.
export async function importar(copia) {
  const ultimaCopia = [await leerAjuste('ultimaCopia'), copia.ajustes.ultimaCopia].filter(Boolean).sort().at(-1);
  const ajustes = { ...copia.ajustes };
  for (const clave of LOCALES) ajustes[clave] = await leerAjuste(clave);
  return operar('readwrite', (a) => {
    a('ajustes').clear();
    for (const [clave, valor] of Object.entries(ajustes)) a('ajustes').put(valor, clave);
    if (ultimaCopia) a('ajustes').put(ultimaCopia, 'ultimaCopia');
    for (const nombre of LISTAS) {
      a(nombre).clear();
      for (const elemento of copia[nombre] ?? []) a(nombre).put(elemento);
    }
  });
}
