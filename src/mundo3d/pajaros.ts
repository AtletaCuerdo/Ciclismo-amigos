/**
 * Bandadas de pájaros dando vueltas en el cielo (sobre el lago y sobre algunos campos).
 * Todo el vuelo lo calcula la tarjeta gráfica a partir del tiempo: un solo dibujo, ~4 triángulos
 * por pájaro y nada de trabajo para el procesador.
 */
import * as THREE from 'three';
import { CIRCUITO, aleatorio, costa, hayLago, lago, puntoEn } from './mundo';
import { altitud } from '../recorrido/perfil';
import { U } from './sombreado';

export function crearPajaros(escena: THREE.Object3D) {
  const rnd = aleatorio(4242);
  // Centros de las bandadas: el lago y tres campos a un lado de la carretera
  const centros: [number, number, number][] = hayLago ? [[lago.x, lago.nivel + 26, lago.z]] : [];
  // En la costa, gaviotas sobre el agua junto al paseo
  if (costa && CIRCUITO.mar) {
    const p = puntoEn(CIRCUITO.mar.desde * 1000 + 1200, 0);
    centros.push([p.x + costa.dx * 120, 30, p.z + costa.dz * 120]);
  }
  for (const [s, lat] of [[2600, 160], [11800, -180], [14800, 140]]) {
    const p = puntoEn(s, lat);
    centros.push([p.x, altitud(s) + 45, p.z]);
  }
  const pos: number[] = [];
  const ala: number[] = [];
  const datos: number[] = []; // centro x, y, z (por vértice)
  const vuelo: number[] = []; // radio, fase, velocidad, altura extra
  const idx: number[] = [];
  for (const c of centros)
    for (let i = 0; i < 16; i++) {
      const b = pos.length / 3;
      // Cuerpo (punta delante y cola) y dos alas: forma de "V" vista desde abajo
      const v = [
        [0, 0, 0.25, 0], [0, 0, -0.2, 0], // pico, cola
        [-0.45, 0.02, -0.05, -1], [0.45, 0.02, -0.05, 1], // puntas de las alas
      ];
      for (const [x, y, z, a] of v) {
        pos.push(x, y, z);
        ala.push(a);
        datos.push(...c);
      }
      const r = 18 + rnd() * 40;
      const fase = rnd() * Math.PI * 2;
      const vel = (0.18 + rnd() * 0.12) * (rnd() < 0.5 ? 1 : -1);
      const alt = (rnd() - 0.5) * 16;
      for (let k = 0; k < 4; k++) vuelo.push(r, fase, vel, alt);
      idx.push(b, b + 2, b + 1, b, b + 1, b + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAla', new THREE.Float32BufferAttribute(ala, 1));
  g.setAttribute('aCentro', new THREE.Float32BufferAttribute(datos, 3));
  g.setAttribute('aVuelo', new THREE.Float32BufferAttribute(vuelo, 4));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ color: costa ? new THREE.Color(0.55, 0.56, 0.58) : new THREE.Color(0.025, 0.025, 0.03), side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempo = U.uTiempo;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTiempo; attribute float aAla; attribute vec3 aCentro; attribute vec4 aVuelo;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
{
  float r = aVuelo.x;
  float a = uTiempo * aVuelo.z + aVuelo.y;
  // Vuelta algo ovalada que se desplaza despacio, subiendo y bajando
  vec3 c = aCentro + vec3(sin(uTiempo * 0.05 + aVuelo.y) * 20.0, aVuelo.w + sin(uTiempo * 0.3 + aVuelo.y * 3.0) * 3.0, 0.0);
  vec3 p = c + vec3(cos(a) * r, 0.0, sin(a) * r * 0.75);
  // Dirección de vuelo (tangente) para orientar el pájaro
  vec3 dir = normalize(vec3(-sin(a), 0.0, cos(a) * 0.75) * sign(aVuelo.z));
  vec3 der = vec3(dir.z, 0.0, -dir.x);
  // Aleteo: las puntas suben y bajan (a veces planea)
  float aleteo = sin(uTiempo * 11.0 + aVuelo.y * 7.0) * step(0.0, sin(uTiempo * 0.7 + aVuelo.y * 5.0));
  vec3 q = transformed * 2.3;
  q.y += abs(aAla) * aleteo * 0.45;
  transformed = p + der * q.x + vec3(0.0, q.y, 0.0) + dir * q.z;
}`,
      );
  };
  m.customProgramCacheKey = () => 'pajaros';
  const malla = new THREE.Mesh(g, m);
  malla.frustumCulled = false;
  malla.name = 'pajaros';
  escena.add(malla);
}
