/**
 * Almacén propio de los archivos pesados en el aparato (IndexedDB). Cada archivo se guarda con la huella
 * de su contenido: si una versión nueva no lo cambia, no se vuelve a descargar (GitHub Pages marca todo
 * como nuevo en cada publicación). Si el almacén no se puede usar o se borra, todo funciona igual,
 * descargando. La lista con las huellas (`window.MANIFIESTO`) la pone el empaquetado.
 */
interface Ficha {
  /** Huella SHA-256 (hex) y tamaño del archivo. */
  h: string;
  t: number;
}
const LISTA: Record<string, Ficha> = (globalThis as { MANIFIESTO?: Record<string, Ficha> }).MANIFIESTO ?? {};
export const hayManifiesto = Object.keys(LISTA).length > 0;
export const totalBytes = Object.values(LISTA).reduce((a, f) => a + f.t, 0);

let base: Promise<IDBDatabase | null> | null = null;
function abrir(): Promise<IDBDatabase | null> {
  return (base ??= new Promise((ok) => {
    const t = setTimeout(() => ok(null), 2500); // hay marcos donde ni contesta
    const fin = (b: IDBDatabase | null) => (clearTimeout(t), ok(b));
    try {
      const p = indexedDB.open('ridecrew-graficos', 1);
      p.onupgradeneeded = () => p.result.createObjectStore('archivos');
      p.onsuccess = () => fin(p.result);
      p.onerror = p.onblocked = () => fin(null);
    } catch {
      fin(null);
    }
  }));
}
async function operar<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const b = await abrir();
  if (!b) return undefined;
  return new Promise((ok) => {
    try {
      const r = f(b.transaction('archivos', modo).objectStore('archivos'));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(undefined);
    } catch {
      ok(undefined);
    }
  });
}

/** El archivo guardado (si está y es el de esta versión). */
export async function guardado(ruta: string): Promise<ArrayBuffer | null> {
  const f = LISTA[ruta];
  if (!f) return null;
  const v = await operar<ArrayBuffer>('readonly', (s) => s.get(f.h));
  return v && v.byteLength === f.t ? v : null;
}

async function huella(b: ArrayBuffer) {
  if (!globalThis.crypto?.subtle) return null;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Guarda el archivo si coincide con su huella (uno cortado a medias no se guarda). */
export async function guardarArchivo(ruta: string, b: ArrayBuffer): Promise<boolean> {
  const f = LISTA[ruta];
  if (!f || b.byteLength !== f.t) return false;
  const h = await huella(b);
  if (h && h !== f.h) return false;
  return (await operar('readwrite', (s) => s.put(b.slice(0), f.h))) !== undefined;
}

/** Cuánto hay guardado de esta versión (bytes) y si el almacén funciona. */
export async function estado() {
  const claves = new Set(((await operar('readonly', (s) => s.getAllKeys())) ?? []) as string[]);
  const tengo = Object.values(LISTA).filter((f) => claves.has(f.h)).reduce((a, f) => a + f.t, 0);
  return { funciona: !!(await abrir()), tengo, total: totalBytes };
}

/** Descarga lo que falte (3 a la vez; si se corta, la próxima vez sigue por donde iba). */
export async function descargarTodo(bajar: (ruta: string) => Promise<ArrayBuffer>, avance: (hechos: number, total: number) => void) {
  try {
    await navigator.storage?.persist?.(); // «no lo borres»: el sistema decide
  } catch {
    // da igual
  }
  const claves = new Set(((await operar('readonly', (s) => s.getAllKeys())) ?? []) as string[]);
  const faltan = Object.entries(LISTA).filter(([, f]) => !claves.has(f.h));
  let hechos = totalBytes - faltan.reduce((a, [, f]) => a + f.t, 0);
  let fallos = 0;
  avance(hechos, totalBytes);
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let x = faltan.shift(); x; x = faltan.shift()) {
        try {
          if (!(await guardarArchivo(x[0], await bajar(x[0])))) fallos++;
          else avance((hechos += x[1].t), totalBytes);
        } catch {
          fallos++;
        }
      }
    }),
  );
  // Los de versiones anteriores que ya no se usan
  const vivos = new Set(Object.values(LISTA).map((f) => f.h));
  if (!fallos) for (const k of claves) if (!vivos.has(k)) await operar('readwrite', (s) => s.delete(k));
  return fallos;
}

/** Borra todo lo guardado. */
export const borrarTodo = () => operar('readwrite', (s) => s.clear());
export const rutas = () => Object.keys(LISTA);
