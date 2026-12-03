/**
 * Une en una sola malla por material todas las piezas que no se mueven entre sí (Taller 3D).
 * La bici tiene decenas de piezas (tornillos, manetas, bandas de la llanta…) y cada una era un
 * dibujo aparte para la tarjeta gráfica; con 4 ciclistas pasaban de 200 dibujos por imagen,
 * mucho para el iPad. Unidas se ven exactamente igual.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * @param raiz grupo cuyas piezas se unen (las nuevas mallas quedan como hijas suyas)
 * @param excluir subgrupos que se mueven por su cuenta (ruedas, bielas…): no se tocan
 * @param propias lista donde se apuntan las geometrías nuevas (para liberarlas después)
 */
export function fusionarEstaticas(raiz: THREE.Object3D, excluir: THREE.Object3D[], propias: THREE.BufferGeometry[]) {
  raiz.updateMatrixWorld(true);
  const inversa = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  const grupos = new Map<string, { mat: THREE.Material; sombra: boolean; geos: THREE.BufferGeometry[]; mallas: THREE.Mesh[] }>();
  const visitar = (o: THREE.Object3D) => {
    if (excluir.includes(o)) return;
    const m = o as THREE.Mesh;
    if (
      m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh &&
      !Array.isArray(m.material) && m.visible && !m.morphTargetInfluences
    ) {
      const g = m.geometry;
      const attrs = Object.keys(g.attributes).sort().join(',');
      const clave = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${g.index ? 'i' : 'n'}|${attrs}`;
      let gr = grupos.get(clave);
      if (!gr) grupos.set(clave, (gr = { mat: m.material, sombra: m.castShadow, geos: [], mallas: [] }));
      const copia = g.clone();
      copia.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inversa, m.matrixWorld));
      gr.geos.push(copia);
      gr.mallas.push(m);
    }
    for (const h of [...o.children]) visitar(h);
  };
  for (const h of [...raiz.children]) visitar(h);
  for (const gr of grupos.values()) {
    if (gr.mallas.length < 2) {
      gr.geos.forEach((g) => g.dispose());
      continue;
    }
    const unida = mergeGeometries(gr.geos);
    gr.geos.forEach((g) => g.dispose());
    if (!unida) continue;
    const malla = new THREE.Mesh(unida, gr.mat);
    malla.castShadow = gr.sombra;
    malla.receiveShadow = gr.mallas[0].receiveShadow;
    raiz.add(malla);
    propias.push(unida);
    for (const m of gr.mallas) m.removeFromParent();
  }
}
