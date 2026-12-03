import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Sustituto mínimo del recursos.ts de la web: en el Taller los archivos van junto a la página.
 * (Los archivos de esta carpeta son copias de src/recorrido/ de la web, 28-11-2026, para
 * mejorarlos aquí; los cambios se pasarán a la web avisando antes.)
 */
export const rutaPublica = (ruta: string) => import.meta.env.BASE_URL + ruta;

/** iPhone o iPad (el iPad moderno se presenta como Mac con pantalla táctil). */
const enIos =
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/**
 * Cargador de glTF (igual que en la web, 26-11). En iPhone/iPad las texturas se cargan como
 * imágenes normales: el cargador de three.js usa ImageBitmap si no reconoce Safari (y Bluefy no
 * dice que lo sea), y WebKit las decodifica en negro (la piel del ciclista salía negra).
 */
export function cargadorGltf() {
  const l = new GLTFLoader();
  if (enIos) {
    l.register((parser) => {
      const p = parser as unknown as { textureLoader: THREE.Loader; options: { manager: THREE.LoadingManager; crossOrigin: string } };
      p.textureLoader = new THREE.TextureLoader(p.options.manager).setCrossOrigin(p.options.crossOrigin);
      return { name: 'texturas_ios' };
    });
  }
  return l;
}
