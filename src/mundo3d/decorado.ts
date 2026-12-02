/**
 * Decorado de carrera: arco hinchable de salida/meta con los colores de RideCrew, arcos de las
 * metas volantes (km 0,8 y 8, las mismas que la web), arco del último kilómetro y vallas con los
 * logos del club junto a la salida.
 *
 * Todo hecho por código (sin descargar nada). Pesa poco: unos 20 dibujos y ~25 mil triángulos,
 * y solo se dibuja lo que está a menos de 1,2 km.
 */
import * as THREE from 'three';
import { LONGITUD, alturaTerreno, costa, distanciaMar, direccionEn, puntoEn, subidasConNombre } from './mundo';
import { CIRCUITO } from '../recorrido/perfil';
import { crearPublico, type Gentio } from './publico';
import { ANUNCIOS, dibujarAnuncio } from './anuncios';
import { alturaFranja } from './suelo';
import { cargarLogos, logoCargado, logoReforzado, logoRideCrew } from './ciclista/equipaciones';

// Colores de la equipación RideCrew
const CREMA = '#f1e7d6';
const SALVIA = '#8fb7a2';
const ROSA = '#eea98f';
const MARINO = '#26304a';

const LETRA = (px: number) => `italic 900 ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;

/** Posición y giro de un punto de la carretera: x local = a lo ancho, z local = hacia el que llega. */
function base(s: number, lateral = 0, y?: number) {
  const p = puntoEn(s, lateral);
  const f = direccionEn(s);
  const derecha = new THREE.Vector3(-f.z, 0, f.x);
  const m = new THREE.Matrix4().makeBasis(derecha, new THREE.Vector3(0, 1, 0), f.clone().negate());
  m.setPosition(p.x, y ?? p.y, p.z);
  return m;
}

function lienzo(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

function texturaDe(c: HTMLCanvasElement, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (rep !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(rep, 1);
  }
  return t;
}

/** Rayas a lo largo del tubo hinchable. */
function texturaTubo(fondo: string, raya: string, cuantas: number) {
  const { c, g } = lienzo(256, 32);
  g.fillStyle = fondo;
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = raya;
  g.fillRect(0, 12, 256, 8);
  return texturaDe(c, cuantas);
}

/** Tubo blanco con lunares rojos (premio de montaña). */
function texturaLunares() {
  const { c, g } = lienzo(256, 64);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#d61f26';
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 2; j++) {
      g.beginPath();
      g.arc(i * 32 + 16 + (j % 2) * 16, j * 32 + 16, 9, 0, Math.PI * 2);
      g.fill();
    }
  return texturaDe(c, 14);
}

interface Pancarta {
  fondo: string;
  texto: string;
  colorTexto: string;
  /** Dibuja algo a los lados del texto (logos, banderines…). */
  adorno?: (g: CanvasRenderingContext2D, x: number, y: number, alto: number) => void;
}

function texturaPancarta(p: Pancarta) {
  const W = 2048;
  const H = 320;
  const { c, g } = lienzo(W, H);
  g.fillStyle = p.fondo;
  g.fillRect(0, 0, W, H);
  // Filete claro arriba y abajo
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(0, 14, W, 6);
  g.fillRect(0, H - 20, W, 6);
  g.fillStyle = p.colorTexto;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let px = 170;
  g.font = LETRA(px);
  while (g.measureText(p.texto).width > W * (p.adorno ? 0.56 : 0.7) && px > 60) g.font = LETRA((px -= 6));
  g.fillText(p.texto, W / 2, H / 2 + 6);
  if (p.adorno) {
    const ancho = g.measureText(p.texto).width;
    const sep = (W - ancho) / 4; // en medio del hueco que queda a cada lado
    p.adorno(g, W / 2 - ancho / 2 - sep + 30, H / 2, H);
    p.adorno(g, W / 2 + ancho / 2 + sep + 30, H / 2, H);
  }
  return texturaDe(c);
}

/**
 * Arco hinchable: dos patas y un travesaño redondeado (un solo tubo) con una pancarta plana
 * arriba, por las dos caras.
 */
function crearArco(s: number, opciones: { ancho: number; alto: number; grueso: number; tubo: THREE.Texture; pancarta: THREE.Texture; colorLados: string }) {
  const { ancho: W, alto: H, grueso: r } = opciones;
  const camino = new THREE.CatmullRomCurve3(
    [
      [-W, -0.8], [-W, H * 0.45], [-W, H - 1.4], [-W + 0.5, H - 0.35], [-W + 1.6, H],
      [W - 1.6, H], [W - 0.5, H - 0.35], [W, H - 1.4], [W, H * 0.45], [W, -0.8],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    'centripetal',
  );
  const tubo = new THREE.Mesh(
    new THREE.TubeGeometry(camino, 90, r, 12, false),
    new THREE.MeshStandardMaterial({ map: opciones.tubo, roughness: 0.55 }),
  );
  // Pancarta: caja fina, con la tela por delante y por detrás (cada cara se lee bien desde fuera)
  const lados = new THREE.MeshStandardMaterial({ color: opciones.colorLados, roughness: 0.6 });
  const tela = new THREE.MeshStandardMaterial({ map: opciones.pancarta, roughness: 0.7 });
  const anchoP = 2 * W - 1.2;
  const pancarta = new THREE.Mesh(new THREE.BoxGeometry(anchoP, anchoP * (320 / 2048), r * 2.1), [lados, lados, lados, lados, tela, tela]);
  pancarta.position.y = H - 0.15 - (anchoP * (320 / 2048)) / 2 + r;
  const arco = new THREE.Group();
  arco.add(tubo, pancarta);
  for (const m of [tubo, pancarta]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  arco.applyMatrix4(base(s));
  return arco;
}

/** Banderín triangular rojo (como el del último kilómetro en las carreras). */
function banderin(g: CanvasRenderingContext2D, x: number, y: number, alto: number) {
  const t = alto * 0.36;
  g.save();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(x - t * 1.15, y - t * 0.8);
  g.lineTo(x + t * 1.15, y - t * 0.8);
  g.lineTo(x, y + t * 1.1);
  g.closePath();
  g.fill();
  g.fillStyle = '#d61f26';
  g.beginPath();
  g.moveTo(x - t * 0.92, y - t * 0.64);
  g.lineTo(x + t * 0.92, y - t * 0.64);
  g.lineTo(x, y + t * 0.86);
  g.closePath();
  g.fill();
  g.restore();
}

/** Vallas de obra con publicidad a los dos lados de la salida. */
function crearVallas(grupo: THREE.Group) {
  const paneles = ['ridecrew', 'tetuan', 'beluga', ...ANUNCIOS.map((a) => a.texto)].map((n) => {
    const { c, g } = lienzo(512, 192);
    const anuncio = ANUNCIOS.find((a) => a.texto === n);
    if (anuncio) {
      dibujarAnuncio(g, anuncio, 0, 0, 512, 192);
      return new THREE.MeshStandardMaterial({ map: texturaDe(c), roughness: 0.6 });
    }
    const fondo = n === 'ridecrew' ? SALVIA : '#ffffff';
    g.fillStyle = fondo;
    g.fillRect(0, 0, 512, 192);
    if (n === 'ridecrew') {
      logoRideCrew(g, 118, 92, 44, MARINO);
      g.fillStyle = MARINO;
      g.font = LETRA(52);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText('RIDECREW', 182, 96, 312);
      g.fillStyle = ROSA;
      g.fillRect(0, 172, 512, 20);
    } else {
      const img = n === 'tetuan' ? logoReforzado(n, 360, '#1b1b1b', 2.2) : logoCargado(n);
      if (img) {
        const k = Math.min(440 / img.width, 160 / img.height);
        g.drawImage(img, 256 - (img.width * k) / 2, 96 - (img.height * k) / 2, img.width * k, img.height * k);
      }
      g.fillStyle = n === 'tetuan' ? '#e0262b' : '#1f5fa8';
      g.fillRect(0, 0, 512, 12);
      g.fillRect(0, 180, 512, 12);
    }
    return new THREE.MeshStandardMaterial({ map: texturaDe(c), roughness: 0.6 });
  });
  const LARGO = 2.4;
  const panel = new THREE.BoxGeometry(LARGO - 0.06, 0.9, 0.03).translate(0, 0.62, 0);
  // Marco y patas (metal galvanizado)
  const piezas = [
    new THREE.BoxGeometry(LARGO, 0.05, 0.05).translate(0, 1.09, 0),
    new THREE.BoxGeometry(LARGO, 0.05, 0.05).translate(0, 0.16, 0),
    new THREE.BoxGeometry(0.05, 1.0, 0.05).translate(-LARGO / 2 + 0.03, 0.6, 0),
    new THREE.BoxGeometry(0.05, 1.0, 0.05).translate(LARGO / 2 - 0.03, 0.6, 0),
    new THREE.BoxGeometry(0.06, 0.04, 0.7).translate(-LARGO / 2 + 0.25, 0.02, 0),
    new THREE.BoxGeometry(0.06, 0.04, 0.7).translate(LARGO / 2 - 0.25, 0.02, 0),
  ];
  const marco = juntar(piezas);
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.4, metalness: 0.8 });
  const lista: THREE.Matrix4[][] = paneles.map(() => []);
  const todas: THREE.Matrix4[] = [];
  let k = 0;
  for (const tramo of [[-70, -6], [6, 70]])
    for (let s = tramo[0]; s < tramo[1]; s += LARGO)
      for (const lado of [-1, 1]) {
        const ss = s + LARGO / 2;
        const lat = lado * 4.45;
        const m = base(ss, lat, alturaFranja(ss, lat) - 0.02);
        // La valla va a lo largo de la carretera: se gira 90° y la cara con el logo mira al asfalto
        m.multiply(new THREE.Matrix4().makeRotationY(lado > 0 ? Math.PI / 2 : -Math.PI / 2));
        lista[k++ % paneles.length].push(m);
        todas.push(m);
      }
  const instancias = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[]) => {
    const im = new THREE.InstancedMesh(geo, mat, ms.length);
    ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    im.castShadow = true;
    im.receiveShadow = true;
    grupo.add(im);
  };
  lista.forEach((ms, i) => instancias(panel, paneles[i], ms));
  instancias(marco, metal, todas);
}

function juntar(geos: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const g of geos) {
    const base = pos.length / 3;
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    for (const i of g.index!.array as Uint16Array) idx.push(base + i);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  r.setIndex(idx);
  return r;
}

/**
 * Faro (circuito de costa): torre blanca con franjas rojas, galería, linterna que brilla y la casa
 * del farero, en lo alto de la subida y del lado del mar.
 */
function crearFaro(sCima: number) {
  const faro = new THREE.Group();
  faro.name = 'faro';
  // Lado del mar y punto a ~35 m de la carretera
  const lado = distanciaMar(...xz(puntoEn(sCima, 40))) > distanciaMar(...xz(puntoEn(sCima, -40))) ? 1 : -1;
  const p = puntoEn(sCima, lado * 38);
  const y = alturaTerreno(p.x, p.z);
  const { c, g } = lienzo(64, 256);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#c81e24' : '#f4f1ea';
    g.fillRect(0, i * 32, 64, 32);
  }
  const franjas = texturaDe(c);
  const torre = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 2.3, 17, 20, 1, true).translate(0, 8.5, 0),
    new THREE.MeshStandardMaterial({ map: franjas, roughness: 0.55 }),
  );
  const blanco = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.6 });
  const oscuro = new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.5, metalness: 0.4 });
  const galeria = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.3, 20).translate(0, 17.15, 0), oscuro);
  const baranda = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.9, 20, 1, true).translate(0, 17.75, 0), oscuro);
  const linterna = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 2.0, 12).translate(0, 18.3, 0),
    new THREE.MeshStandardMaterial({ color: 0xfff1b0, emissive: 0xffd76a, emissiveIntensity: 1.6, roughness: 0.2 }),
  );
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 19.3, 0), new THREE.MeshStandardMaterial({ color: 0xa8161c, roughness: 0.5 }));
  const casa = new THREE.Mesh(new THREE.BoxGeometry(7, 3.6, 5).translate(4.2, 0.6, 0), blanco);
  const tejado = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.35, 5.4).translate(4.2, 2.55, 0), new THREE.MeshStandardMaterial({ color: 0x8c3a22, roughness: 0.8 }));
  faro.add(torre, galeria, baranda, linterna, cupula, casa, tejado);
  faro.traverse((o) => ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true));
  faro.position.set(p.x, y - 1.2, p.z);
  return faro;
}

const xz = (v: THREE.Vector3) => [v.x, v.z] as [number, number];

const piezas: { o: THREE.Object3D; centro: THREE.Vector3 }[] = [];
let publico: Gentio | null = null;

export async function crearDecorado(escena: THREE.Object3D) {
  await cargarLogos();
  piezas.length = 0;
  const grupo = new THREE.Group();
  grupo.name = 'decorado';

  // Salida y meta (km 0): colores de la equipación RideCrew
  const salida = new THREE.Group();
  salida.add(
    crearArco(0, {
      ancho: 6.2, alto: 6.4, grueso: 0.6, colorLados: MARINO,
      tubo: texturaTubo(SALVIA, CREMA, 18),
      pancarta: texturaPancarta({
        fondo: MARINO, texto: 'SALIDA · META', colorTexto: CREMA,
        adorno: (g, x, y, h) => logoRideCrew(g, x, y, h * 0.3, ROSA),
      }),
    }),
  );
  crearVallas(salida);
  grupo.add(salida);

  // Metas volantes (las mismas que en la web)
  for (const km of CIRCUITO.metas)
    grupo.add(
      crearArco(km * 1000, {
        ancho: 5.9, alto: 5.8, grueso: 0.45, colorLados: '#1d6b3a',
        tubo: texturaTubo('#2f9a52', '#ffffff', 16),
        pancarta: texturaPancarta({ fondo: '#1d6b3a', texto: 'META VOLANTE', colorTexto: '#ffffff' }),
      }),
    );

  // Último kilómetro
  grupo.add(
    crearArco(LONGITUD - 1000, {
      ancho: 5.9, alto: 5.8, grueso: 0.4, colorLados: '#a8161c',
      tubo: texturaTubo('#d61f26', '#ffffff', 16),
      pancarta: texturaPancarta({ fondo: '#d61f26', texto: 'ÚLTIMO KM', colorTexto: '#ffffff', adorno: banderin }),
    }),
  );

  // Cimas de las subidas, con los nombres que tienen en la web
  const cimas = subidasConNombre();
  cimas.forEach((t) => {
    const nombre = t.nombre;
    grupo.add(
      crearArco(t.fin, {
        ancho: 5.9, alto: 5.8, grueso: 0.45, colorLados: '#b3121a',
        tubo: texturaLunares(),
        pancarta: texturaPancarta({
          fondo: '#ffffff', texto: nombre ? 'CIMA · ' + nombre.toUpperCase() : 'CIMA', colorTexto: '#b3121a',
          adorno: (g, x, y, h) => {
            g.fillStyle = '#d61f26';
            for (const [dx, dy] of [[-40, -40], [40, -40], [0, 0], [-40, 40], [40, 40]]) {
              g.beginPath();
              g.arc(x + dx, y + dy, h * 0.07, 0, Math.PI * 2);
              g.fill();
            }
          },
        }),
      }),
    );
  });

  // Costa: el faro en lo alto de su subida
  if (costa) grupo.add(crearFaro([...cimas].sort((a, b) => b.desnivel - a.desnivel)[0].fin));

  // Público: en lo alto del puerto, en la salida/meta (detrás de las vallas) y en los repechos
  const [puerto, ...repechos] = [...cimas].sort((a, b) => b.desnivel - a.desnivel);
  publico = crearPublico([
    { desde: puerto.fin - 450, hasta: puerto.fin + 40, lat: [4.7, 6.6], cada: 1.6, crece: true },
    { desde: -70, hasta: 70, lat: [5.0, 6.6], cada: 1.5, crece: false, hueco: 6 },
    ...repechos.map((t) => ({ desde: t.fin - 70, hasta: t.fin + 15, lat: [4.8, 6.4] as [number, number], cada: 3.5, crece: true })),
  ]);

  grupo.add(...publico.lejos);
  for (const o of grupo.children) {
    const caja = new THREE.Box3().setFromObject(o);
    piezas.push({ o, centro: caja.getCenter(new THREE.Vector3()) });
  }
  escena.add(grupo);
  // La malla del público de cerca va aparte (se rellena sola con los de alrededor)
  escena.add(publico.cerca);
}

/** Solo se dibuja lo que está a menos de 1,2 km. */
export function actualizarDecorado(camara: THREE.Vector3) {
  for (const p of piezas) p.o.visible = p.centro.distanceToSquared(camara) < 1200 * 1200;
  publico?.actualizar(camara);
}
