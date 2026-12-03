/// <reference types="vite/client" />
/**
 * Carga de archivos: modelos (.glb), cielo (.hdr) y texturas (.ktx2, con WebP de reserva).
 * En la versión "paquete" (para el enlace de Claude, que no sirve .glb, .hdr ni .ktx2) cada uno
 * de esos archivos va como texto base64 con el mismo nombre + ".txt"; aquí se convierte de vuelta.
 */
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { guardado, guardarArchivo, hayManifiesto, rutas } from './almacen';

export const EMPAQUETADO = import.meta.env.MODE === 'paquete';
/**
 * Dónde está cada archivo en la web: los modelos del ciclista se comparten con los gráficos clásicos
 * (public/modelos/ciclista); lo demás de los gráficos nuevos está en public/mundo3d.
 */
export const url = (ruta: string) => import.meta.env.BASE_URL + (/^(modelos|basis)\//.test(ruta) ? '' : 'mundo3d/') + ruta;

/** Cuántos archivos se han pedido y cuántos han llegado (para el aviso de carga). */
export const descargas = { pedidos: 0, listos: 0, cambio: () => {} };

/** Descarga con reintentos (wifi que se corta): hasta 4 veces, esperando un poco más cada vez. */
async function bajar<T>(ruta: string, leer: (r: Response) => Promise<T>): Promise<T> {
  descargas.pedidos++;
  for (let i = 0; ; i++) {
    try {
      // Con tope de 30 s: una descarga colgada (wifi que se queda a medias) se corta y se reintenta
      const r = await fetch(url(ruta), typeof AbortSignal.timeout === 'function' ? { signal: AbortSignal.timeout(30000) } : undefined);
      if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
      const t = await leer(r);
      descargas.listos++;
      descargas.cambio();
      return t;
    } catch (e) {
      if (i >= 3) throw e;
      await new Promise((ok) => setTimeout(ok, 800 * 2 ** i));
    }
  }
}

/** Del almacén del aparato si está; si no, de internet (y se guarda para la próxima). */
export async function binario(ruta: string): Promise<ArrayBuffer> {
  const b = await guardado(ruta);
  if (b) {
    infoTexturas.almacen++;
    return b;
  }
  const r = await descargar(ruta);
  void guardarArchivo(ruta, r.slice(0));
  return r;
}

/** Descarga un archivo (en el paquete, los que van en base64 se convierten de vuelta). */
export async function descargar(ruta: string): Promise<ArrayBuffer> {
  if (!EMPAQUETADO || /\.(jpg|png|wasm|js|webp)$/.test(ruta)) return bajar(ruta, (r) => r.arrayBuffer());
  const bytes = Uint8Array.from(atob((await bajar(ruta + '.txt', (r) => r.text())).trim()), (c) => c.charCodeAt(0));
  return bytes.buffer;
}

/** Imagen normal (webp, jpg…) como textura, desde el almacén del aparato si está. */
export async function imagen(ruta: string) {
  const url = URL.createObjectURL(new Blob([await binario(ruta)], { type: 'image/webp' }));
  try {
    return await new THREE.TextureLoader().loadAsync(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Las imágenes sueltas (piel, pelo…) guardadas se sirven desde el almacén sin tocar sus cargadores. */
export async function prepararImagenes() {
  if (!hayManifiesto) return;
  const mapa = new Map<string, string>();
  for (const ruta of rutas()) {
    const tipo = ruta.endsWith('.jpg') ? 'image/jpeg' : ruta.endsWith('.png') ? 'image/png' : null;
    if (!tipo) continue;
    const b = await guardado(ruta);
    if (b) mapa.set(ruta, URL.createObjectURL(new Blob([b], { type: tipo })));
  }
  if (mapa.size) THREE.DefaultLoadingManager.setURLModifier((u) => mapa.get(u.replace(/^\.\//, '')) ?? u);
}

let ktx2: KTX2Loader | null = null;
/** Hay que llamarlo una vez, con el motor ya creado, antes de cargar texturas. */
export function prepararTexturas(renderer: THREE.WebGLRenderer) {
  ktx2 = new KTX2Loader().setTranscoderPath(url('basis/'));
  ktx2.detectSupport(renderer);
}

export const infoTexturas = { ktx2: 0, webp: 0, almacen: 0 };

/**
 * Textura comprimida para la tarjeta gráfica (KTX2): en el iPad ocupa unas 4 veces menos
 * memoria. Si falla, se usa la WebP de siempre.
 *  - `volteada`: la WebP se usaba volteada (flipY); la KTX2 ya viene volteada de fábrica.
 *  - `rep`: repeticiones por unidad de UV (texturas de suelo que se repiten).
 */
export function textura(nombre: string, o: { srgb?: boolean; volteada?: boolean; rep?: number } = {}) {
  // Ya descargadas: al cambiar de circuito se reutilizan
  const clave = `${nombre}|${o.srgb}|${o.volteada}|${o.rep}`;
  let p = texturas.get(clave);
  if (!p) {
    p = cargarTextura(nombre, o);
    p.catch(() => texturas.delete(clave));
    texturas.set(clave, p);
  }
  return p;
}
const texturas = new Map<string, Promise<THREE.Texture>>();

async function cargarTextura(nombre: string, o: { srgb?: boolean; volteada?: boolean; rep?: number }) {
  let t: THREE.Texture;
  try {
    const buf = await binario(`optimizado/${nombre}.ktx2`);
    t = await new Promise<THREE.Texture>((ok, mal) => ktx2!.parse(buf, ok, mal));
    infoTexturas.ktx2++;
  } catch (e) {
    console.warn('Sin KTX2, uso WebP:', nombre, e);
    t = await new THREE.TextureLoader().loadAsync(url(`optimizado/${nombre}.webp`));
    t.flipY = !!o.volteada;
    infoTexturas.webp++;
  }
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  if (o.rep !== undefined) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(o.rep, o.rep);
  }
  t.needsUpdate = true;
  return t;
}
