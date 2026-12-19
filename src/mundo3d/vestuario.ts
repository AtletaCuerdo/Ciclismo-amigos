/**
 * Vestuario: elegir deportista, equipación, casco, bici y ruedas en un estudio 3D.
 * Como solo hay un ciclista y casi siempre está quieto, se usa un truco de configurador de marca: con la
 * cámara parada se van sumando imágenes con la cámara y las luces movidas un pelo (hasta 96). El
 * resultado son bordes perfectos y sombras suaves de verdad (luz de estudio y luz ambiente que se cuela por los
 * huecos), algo imposible en el circuito. Al girar, se ve en tiempo real y al parar se vuelve a afinar.
 */
import { ROPA_CORRER, atuendoDe, prendaCorrer, type PrendaCorrer } from '../recorrido/ropaCorrer';
import * as THREE from 'three';
import { NOMBRE_OGRO, PIEL_OGRO } from './ciclista/ogro';
import { Ciclista3D } from './ciclista/ciclista3d';
import { CASCOS, COLORES_PELO, MARCAS, MODELOS, PEINADOS, RUEDAS, TONOS_PIEL, type Avatar } from './ciclista/avatar';
import { EQUIPACIONES_DIBUJADAS, equipacionPorId, soltarEquipacion, texturaEquipacion } from './ciclista/equipaciones';
import { TIENDA } from './ciclista/catalogo';
import { enDetalleBajo } from './ciclista/sdf';

const MUESTRAS = 96;
/** Las mallas del cuadro, casco, etc. se generan más finas que en el circuito. */
const FINO = 0.7;
const COLORES = ['#f4f4f2', '#141414', '#c3c8cf', '#d62828', '#e8662a', '#f2c80f', '#2fa84f', '#12b5b0', '#1e5bd8', '#0b1a33', '#8fb7a2', '#eea98f', '#ff4fa3', '#6a3fb5'];

/**
 * Tienda de quien abre el vestuario (en la web: la de RideCoins). `precio`: lo que cuesta algo que aún no se tiene
 * (null si ya es tuyo o no se vende); `elegir`: si se puede poner (puede preguntar si se compra); false = no se cambia.
 */
export interface TiendaVestuario {
  precio(grupo: 'modelo' | 'ruedas' | 'cascoModelo' | 'equipacion' | 'correr', id: string): number | null;
  elegir(grupo: 'modelo' | 'ruedas' | 'cascoModelo' | 'equipacion' | 'correr', id: string): boolean;
}

type Enfoque = { objetivo: THREE.Vector3; acimut: number; alto: number; lejos: number };

/** Estudio para los reflejos: caja con focos grandes y tiras de luz. */
function entornoEstudio(renderer: THREE.WebGLRenderer) {
  const e = new THREE.Scene();
  e.add(new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.33, 0.35), side: THREE.BackSide })));
  const foco = (w: number, h: number, x: number, y: number, z: number, i: number, c = new THREE.Color(1, 1, 1)) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    e.add(m);
  };
  foco(9, 4.5, 2, 4.8, 3, 7, new THREE.Color(1, 0.97, 0.92)); // ventana grande de arriba
  foco(1.1, 8, 9, 1, 4, 9); // tiras verticales (los brillos alargados de la pintura)
  foco(1.1, 8, -9, 1, 5, 6, new THREE.Color(0.85, 0.93, 1));
  foco(8, 1, 0, 1.5, -9, 5, new THREE.Color(0.85, 0.93, 1)); // contraluz
  foco(20, 20, 0, -4.9, 0, 0.16, new THREE.Color(1, 0.95, 0.88)); // rebote del suelo
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(e, 0.015).texture;
  pm.dispose();
  return t;
}

export class Vestuario {
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  private clave = new THREE.DirectionalLight(0xfff4e6, 2.2);
  private cupula = new THREE.DirectionalLight(0xeaf1ff, 1.0);
  private contra = new THREE.DirectionalLight(0xdfeaff, 1.3);
  private c: Ciclista3D | null = null;
  private avatar!: Avatar;
  private nombre = '';
  private imagen!: THREE.WebGLRenderTarget;
  private suma!: THREE.WebGLRenderTarget;
  private quadEscena = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private matSuma: THREE.ShaderMaterial;
  private matFinal: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private n = 0;
  private enfoque: Enfoque = { objetivo: new THREE.Vector3(0, 0.85, 0), acimut: 0.75, alto: 0.16, lejos: 4.6 };
  private destino: Enfoque = { ...this.enfoque, objetivo: this.enfoque.objetivo.clone() };
  private panel: HTMLDivElement;
  pestana = 'deportista';
  /** Las pestañas de correr, delante (si se abre en modo correr). */
  correrPrimero = false;
  /** En «Correr» y «Zapatillas» el deportista está de pie, con su ropa de correr. */
  private get deCorrer() {
    return this.pestana === 'correr' || this.pestana === 'zapatillas';
  }
  private previo: { tono: THREE.ToneMapping; exp: number; ratio: number } | null = null;
  private alCerrar: ((a: Avatar | null) => void) | null = null;
  private dedos = new Map<number, { x: number; y: number }>();
  private separacion = 0;
  private sombrasAuto = true;
  abierto = false;
  /** Sin tienda, los precios del catálogo del Taller (de muestra). */
  tienda: TiendaVestuario | null = null;
  info = { ms: 0, muestras: 0 };

  constructor(private renderer: THREE.WebGLRenderer, private ios: boolean) {
    const e = this.escena;
    e.environment = entornoEstudio(renderer);
    e.environmentIntensity = 0.42;
    // Fondo infinito de estudio (suelo que sube en curva) y plataforma
    const perfil: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * (Math.PI / 2);
      perfil.push(new THREE.Vector2(6 + Math.sin(a) * 3.5, 3.5 - Math.cos(a) * 3.5));
    }
    perfil.push(new THREE.Vector2(9.5, 12));
    const sala = new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), new THREE.MeshStandardMaterial({ color: 0xa5a39c, roughness: 0.95, side: THREE.DoubleSide }));
    sala.receiveShadow = true;
    const disco = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.43, 0.05, 96).translate(0, 0.025, 0),
      new THREE.MeshPhysicalMaterial({ color: 0x3a4045, roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    );
    disco.receiveShadow = disco.castShadow = true;
    const aro = new THREE.Mesh(new THREE.TorusGeometry(1.425, 0.012, 8, 120).rotateX(Math.PI / 2).translate(0, 0.045, 0), new THREE.MeshStandardMaterial({ color: 0x8fb7a2, emissive: 0x8fb7a2, emissiveIntensity: 0.25 }));
    e.add(sala, disco, aro);
    for (const [l, r] of [[this.clave, 2048], [this.cupula, 1024]] as const) {
      l.castShadow = true;
      l.shadow.mapSize.set(r, r);
      Object.assign(l.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 14 });
      l.shadow.bias = -0.0003;
      l.shadow.normalBias = 0.004;
      l.target.position.set(0, 0.8, 0);
      e.add(l, l.target);
    }
    e.add(this.contra);

    const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.matSuma = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, k: { value: 1 } },
      vertexShader: vs,
      // Un píxel muy brillante (reflejo) no debe dejar una mota: se limita antes de sumar
      fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(12.0)), k); }',
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.matFinal = new THREE.ShaderMaterial({
      uniforms: { t: { value: null } },
      vertexShader: vs,
      fragmentShader: `varying vec2 v; uniform sampler2D t; void main(){
        vec3 c = texture2D(t, v).rgb;
        c *= 1.0 - 0.16 * smoothstep(0.35, 0.85, distance(v, vec2(0.5)));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
      depthTest: false, depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.matSuma);
    this.quad.frustumCulled = false;
    this.quadEscena.add(this.quad);
    this.panel = document.createElement('div');
    this.panel.id = 'vestuario';
    document.body.appendChild(this.panel);
    this.ponerMandos();
  }

  /** Abre el vestuario con ese avatar; al terminar llama a `alCerrar` (null si se cancela). */
  async abrir(avatar: Avatar, nombre: string, alAbrir: () => void, alCerrar: (a: Avatar | null) => void) {
    this.avatar = { ...avatar };
    this.nombre = nombre;
    this.alCerrar = alCerrar;
    const r = this.renderer;
    this.previo = { tono: r.toneMapping, exp: r.toneMappingExposure, ratio: r.getPixelRatio() };
    r.toneMapping = THREE.NeutralToneMapping; // respeta los colores de las equipaciones
    r.toneMappingExposure = 0.92;
    this.sombrasAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = true; // (la vía ligera solo las rehace de vez en cuando)
    this.abierto = true;
    document.body.classList.add('en-vestuario');
    this.dibujarPanel(); // el panel, desde el principio
    this.medidas();
    addEventListener('resize', this.medidas);
    await new Promise((ok) => setTimeout(ok, 30));
    if (!this.abierto) return; // cancelado antes de terminar
    const t0 = performance.now();
    this.vestir();
    console.log('Vestuario listo en', Math.round(performance.now() - t0), 'ms');
    this.enfocar(this.pestana, true);
    this.dibujarPanel();
    this.renderizar(); // la primera imagen compila los materiales
    alAbrir();
    r.setAnimationLoop(this.fotograma);
  }

  /** Lo quita todo (en la web, al salir de la pantalla del ciclista). */
  destruir() {
    if (this.abierto) this.cerrar(false);
    this.panel.remove();
    this.escena.environment?.dispose();
    this.escena.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.matSuma.dispose();
    this.matFinal.dispose();
  }

  private cerrar(guardar: boolean) {
    removeEventListener('resize', this.medidas);
    document.body.classList.remove('en-vestuario');
    this.abierto = false;
    this.renderer.setAnimationLoop(null);
    this.renderer.setRenderTarget(null);
    this.renderer.shadowMap.autoUpdate = this.sombrasAuto;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.previo) {
      this.renderer.toneMapping = this.previo.tono;
      this.renderer.toneMappingExposure = this.previo.exp;
      this.renderer.setPixelRatio(this.previo.ratio);
      this.renderer.setSize(innerWidth, innerHeight);
    }
    this.c?.destruir();
    this.c = null;
    this.soltarDiseno();
    this.diseno = undefined;
    this.imagen.dispose();
    this.suma.dispose();
    const a = guardar ? this.avatar : null;
    this.alCerrar?.(a);
  }

  private medidas = () => {
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    const p = r.getDrawingBufferSize(new THREE.Vector2());
    this.imagen?.dispose();
    this.suma?.dispose();
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.imagen = new THREE.WebGLRenderTarget(p.x, p.y, { ...o, samples: this.ios ? 0 : 4 });
    this.suma = new THREE.WebGLRenderTarget(p.x, p.y, { ...o, depthBuffer: false });
    this.camara.aspect = innerWidth / innerHeight;
    this.n = 0;
  };

  /** Monta (o cambia) el ciclista con el avatar elegido, con mallas finas y la equipación al doble de nitidez. */
  private vestir() {
    const avatar: Avatar = { ...this.avatar, corre: this.deCorrer };
    if (!this.c) {
      this.c = enDetalleBajo(() => new Ciclista3D(avatar), FINO);
      this.c.ponerNombre(this.nombre, '');
      this.c.raiz.position.y = 0.05;
      this.escena.add(this.c.raiz);
    } else enDetalleBajo(() => this.c!.cambiarAvatar(avatar), FINO);
    this.c.colocar(new THREE.Vector3(0, 0.05, 0), 1, 0, 0);
    this.c.pedalear(0, 0, 0);
    // Centrado sobre la plataforma
    const caja = new THREE.Box3().setFromObject(this.c.raiz);
    this.c.raiz.position.x -= (caja.min.x + caja.max.x) / 2;
    this.c.raiz.updateMatrixWorld(true);
    this.c.raiz.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      for (const v of Object.values(m.material as unknown as Record<string, unknown>)) if (v instanceof THREE.Texture && v.anisotropy < 8) v.anisotropy = 8;
    });
    const h = this.humano();
    const e = equipacionPorId(this.avatar.equipacion);
    if (h) h.material.userData.uniformes.uFino.value = 1;
    if (h && e && !this.deCorrer) h.material.userData.uniformes.uDiseno.value = texturaEquipacion(e, this.nombre, 2);
    this.soltarDiseno(e?.id);
    this.diseno = e?.id;
    if (h) h.raiz.visible = this.pestana !== 'bici' && this.pestana !== 'ruedas';
    this.n = 0;
  }

  /** Equipación doble que está en la tarjeta (solo se guarda la puesta). */
  private diseno: string | undefined;
  private soltarDiseno(salvo?: string) {
    const v = equipacionPorId(this.diseno);
    if (v && v.id !== salvo) soltarEquipacion(v, this.nombre, 2);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private humano(): any {
    return (this.c as unknown as { humano: unknown } | null)?.humano ?? null;
  }

  private enfocar(p: string, directo = false) {
    const cabeza = this.humano()?.huesos?.Head?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(0.3, 1.5, 0);
    const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
    const E: Record<string, Enfoque> = {
      deportista: { objetivo: V(0, 0.82), acimut: 0.85, alto: 0.14, lejos: 4.4 },
      equipacion: { objetivo: V(0, 1.02), acimut: 2.55, alto: 0.42, lejos: 3.0 },
      casco: { objetivo: cabeza.clone().add(V(0, 0.07)), acimut: 0.8, alto: 0.14, lejos: 1.25 },
      bici: { objetivo: V(0, 0.52), acimut: 1.25, alto: 0.14, lejos: 3.6 },
      ruedas: { objetivo: V(0, 0.4), acimut: 0.95, alto: 0.1, lejos: 2.75 },
      correr: { objetivo: V(0, 0.95), acimut: 0.6, alto: 0.12, lejos: 3.7 },
      zapatillas: { objetivo: V(0.02, 0.16), acimut: 1.0, alto: 0.3, lejos: 1.35 },
    };
    this.destino = E[p] ?? E.deportista;
    if (directo) this.enfoque = { ...this.destino, objetivo: this.destino.objetivo.clone() };
    const h = this.humano();
    if (h) h.raiz.visible = p !== 'bici' && p !== 'ruedas';
    this.n = 0;
  }

  private ponerMandos() {
    const l = this.renderer.domElement;
    l.addEventListener('pointerdown', (e) => {
      if (!this.abierto) return;
      this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      l.setPointerCapture?.(e.pointerId);
      this.separacion = 0;
    });
    const fuera = (e: PointerEvent) => this.dedos.delete(e.pointerId);
    l.addEventListener('pointerup', fuera);
    l.addEventListener('pointercancel', fuera);
    l.addEventListener('pointermove', (e) => {
      const d = this.dedos.get(e.pointerId);
      if (!this.abierto || !d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
      if (this.dedos.size === 1) {
        this.destino.acimut -= dx * 0.008;
        this.destino.alto = THREE.MathUtils.clamp(this.destino.alto + dy * 0.005, 0.02, 1.35);
      } else {
        const [a, b] = [...this.dedos.values()];
        const s = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.separacion) this.zoom(this.separacion / s);
        this.separacion = s;
      }
      this.n = 0;
    });
    l.addEventListener('wheel', (e) => {
      if (!this.abierto) return;
      e.preventDefault();
      this.zoom(Math.exp(e.deltaY * 0.001));
    }, { passive: false });
  }
  private zoom(k: number) {
    this.destino.lejos = THREE.MathUtils.clamp(this.destino.lejos * k, 0.7, 6);
    this.n = 0;
  }

  private ultimo = 0;
  private fotograma = () => {
    const ahora = performance.now();
    const dt = Math.min(0.05, (ahora - this.ultimo) / 1000);
    this.ultimo = ahora;
    // La cámara se acerca suave a donde se pide; mientras se mueve no se acumula
    const a = this.enfoque, b = this.destino, k = 1 - Math.exp(-dt * 7);
    const falta = Math.abs(b.acimut - a.acimut) + Math.abs(b.alto - a.alto) + Math.abs(b.lejos - a.lejos) + a.objetivo.distanceTo(b.objetivo);
    if (falta > 0.002) {
      a.acimut += (b.acimut - a.acimut) * k;
      a.alto += (b.alto - a.alto) * k;
      a.lejos += (b.lejos - a.lejos) * k;
      a.objetivo.lerp(b.objetivo, k);
      this.n = 0;
    }
    if (this.n >= MUESTRAS) return; // terminada: no gasta nada
    this.renderizar();
    this.info.ms += (performance.now() - ahora - this.info.ms) * 0.2;
  };

  /** Halton: puntos repartidos sin repetirse (mejor que el azar). */
  private static halton(i: number, base: number) {
    let f = 1, r = 0;
    for (let n = i; n > 0; n = Math.floor(n / base)) r += (f /= base) * (n % base);
    return r;
  }

  private renderizar() {
    const r = this.renderer, i = this.n, H = Vestuario.halton;
    const { acimut, alto, lejos, objetivo } = this.enfoque;
    const ancho = this.imagen.width, al = this.imagen.height;
    // Con el panel a la derecha (o abajo), el ciclista se centra en el hueco que queda
    const horizontal = innerWidth > 760;
    const pw = horizontal ? (360 / innerWidth) * ancho : 0;
    const ph = horizontal ? 0 : 0.44 * al;
    const vertical = (innerWidth - (horizontal ? 360 : 0)) / (innerHeight * (horizontal ? 1 : 0.56));
    const d = lejos * Math.max(1, 1.45 / vertical);
    const f = this.camara;
    f.position.set(objetivo.x + Math.cos(acimut) * Math.cos(alto) * d, Math.max(0.12, objetivo.y + Math.sin(alto) * d), objetivo.z + Math.sin(acimut) * Math.cos(alto) * d);
    f.lookAt(objetivo);
    const jx = i ? H(i, 2) - 0.5 : 0, jy = i ? H(i, 3) - 0.5 : 0;
    f.setViewOffset(ancho, al, pw / 2 + jx, ph / 2 + jy, ancho, al);
    // Luz principal: un foco grande (se mueve dentro de él). Ambiente: una dirección del cielo cada vez
    const ra = i ? Math.sqrt(H(i, 5)) : 0, an = H(i, 7) * Math.PI * 2;
    // (la luz acompaña a la cámara, como en un estudio: se mire por donde se mire, está bien iluminado)
    const az = acimut - 0.75;
    this.clave.position.set(Math.cos(az) * 4.1 + Math.cos(an) * ra * 0.9, 5 + Math.sin(an * 1.7) * ra * 0.4, Math.sin(az) * 4.1 + Math.sin(an) * ra * 0.9);
    this.contra.position.set(Math.cos(acimut + 2.6) * 5, 2.8, Math.sin(acimut + 2.6) * 5);
    const u = i ? H(i, 11) : 0.04, w = H(i, 13) * Math.PI * 2, q = Math.sqrt(u);
    this.cupula.position.set(Math.cos(w) * q * 6, 0.8 + Math.sqrt(1 - u) * 6, Math.sin(w) * q * 6);

    r.setRenderTarget(this.imagen);
    r.clear();
    r.render(this.escena, f);
    // Media de todas las imágenes: la nueva pesa 1/(n+1)
    const auto = r.autoClear;
    r.autoClear = false;
    this.quad.material = this.matSuma;
    this.matSuma.uniforms.t.value = this.imagen.texture;
    this.matSuma.uniforms.k.value = 1 / (i + 1);
    r.setRenderTarget(this.suma);
    r.render(this.quadEscena, this.quadCam);
    this.quad.material = this.matFinal;
    this.matFinal.uniforms.t.value = this.suma.texture;
    r.setRenderTarget(null);
    r.render(this.quadEscena, this.quadCam);
    r.autoClear = auto;
    this.n++;
    this.info.muestras = this.n;
  }

  // --- Panel ---

  private dibujarPanel() {
    const a = this.avatar;
    const precio = (p: number) => (this.tienda ? `<i>🔒 ${p} RC</i>` : p ? `<i>${p} RC</i>` : '<i>De serie</i>');
    const ficha = (grupo: string, id: string, nombre: string, p: number | null, activo: boolean, extra = '') =>
      `<button class="ficha${activo ? ' si' : ''}" data-g="${grupo}" data-v="${id}">${extra}<b>${nombre}</b>${p === null ? '' : precio(p)}</button>`;
    const colores = (campo: string, lista: string[], actual: string) =>
      `<div class="colores">${lista.map((c) => `<button class="color${c.toLowerCase() === actual.toLowerCase() ? ' si' : ''}" data-g="${campo}" data-v="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`;
    const grupos = { equipaciones: 'equipacion', bicis: 'modelo', ruedas: 'ruedas', cascos: 'cascoModelo' } as const;
    const cual = (l: keyof typeof TIENDA, id: string) => (this.tienda ? this.tienda.precio(grupos[l], id) : (TIENDA[l] as { id: string; precio: number }[]).find((x) => x.id === id)?.precio ?? 0);
    const at = atuendoDe(a);
    const correr = (parte: PrendaCorrer['parte']) =>
      ROPA_CORRER.filter((p) => p.parte === parte)
        .map((p) => {
          const c = p.zapatilla ? [p.zapatilla.color, p.zapatilla.suela] : p.colores;
          return ficha('correr', p.id, p.nombre, this.tienda ? this.tienda.precio('correr', p.id) : p.precio, at[parte] === p.id, c ? `<span class="muestra" style="background:linear-gradient(180deg,${c[0]} 62%,${c[1]} 62%)"></span>` : '');
        })
        .join('');
    const beluga = a.especie === 'beluga';
    const ogro = a.especie === 'ogro';
    const persona = !beluga && !ogro;
    if (beluga && this.pestana === 'casco') this.pestana = 'deportista';
    const P: Record<string, () => string> = {
      deportista: () =>
        `<h3>Cuerpo</h3><div class="fichas dos">${ficha('sexo', 'hombre', 'Hombre', null, persona && a.sexo === 'hombre')}${ficha('sexo', 'mujer', 'Mujer', null, persona && a.sexo === 'mujer')}${ficha('sexo', 'beluga', 'Beluga', null, beluga)}${ficha('sexo', 'ogro', NOMBRE_OGRO, null, ogro)}</div>
         ${beluga ? '<p class="nota">La beluga es como es: solo se le cambian la equipación y la bici.</p>' : ogro ? `<p class="nota">${NOMBRE_OGRO} es un ogro con su piel verde y sus orejas: se le cambian la equipación, el casco y la bici.</p>` : `         <h3>Piel</h3>${colores('piel', TONOS_PIEL, a.piel)}
         <h3>Pelo</h3><div class="fichas tres">${PEINADOS.map((x) => ficha('pelo', x.id, x.nombre, null, a.pelo === x.id)).join('')}</div>${colores('colorPelo', COLORES_PELO, a.colorPelo)}
         ${a.sexo === 'hombre' ? `<h3>Barba</h3><div class="fichas dos">${ficha('barba', '1', 'Con barba', null, a.barba)}${ficha('barba', '', 'Sin barba', null, !a.barba)}</div>` : ''}`}`,
      equipacion: () =>
        `<div class="fichas dos">${EQUIPACIONES_DIBUJADAS.map((e) => ficha('equipacion', e.id, e.nombre, cual('equipaciones', e.id), a.equipacion === e.id, `<span class="mini" data-e="${e.id}"></span>`)).join('')}</div>`,
      casco: () =>
        `<div class="fichas dos">${CASCOS.map((x) => ficha('cascoModelo', x.id, x.nombre, cual('cascos', x.id), a.cascoModelo === x.id)).join('')}</div><h3>Color</h3>${colores('casco', COLORES, a.casco)}`,
      bici: () =>
        `<div class="fichas dos">${MODELOS.map((x) => ficha('modelo', x.id, x.nombre, cual('bicis', x.id), a.modelo === x.id)).join('')}</div><h3>Marca</h3><div class="fichas dos">${MARCAS.map((x) => `<button class="ficha marca${a.marca === x.id ? ' si' : ''}" data-g="marca" data-v="${x.id}" aria-label="${x.nombre}"><b style='font:${x.fuente.replace(/[0-9]+px/, '17px')}${x.espacio ? `;letter-spacing:${x.espacio / 8}px` : ''}${x.raya ? ';border-bottom:2px solid' : ''}'>${x.texto}</b></button>`).join('')}</div><h3>Color principal</h3>${colores('bici', COLORES, a.bici)}<h3>Detalles</h3>${colores('bici2', COLORES, a.bici2)}`,
      correr: () => {
        const traje = prendaCorrer(at.arriba)?.diseno;
        return `<h3>Arriba</h3><div class="fichas dos">${correr('arriba')}</div>${
          traje
            ? '<p class="nota">El tritraje es de una pieza: lleva su propio pantalón y los colores del equipo.</p>'
            : `<h3>Color de arriba</h3>${colores('atuendo.color', COLORES, at.color)}<h3>Abajo</h3><div class="fichas dos">${correr('abajo')}</div><h3>Color de abajo</h3>${colores('atuendo.color2', COLORES, at.color2)}`
        }<p class="nota">La ropa solo cambia tu aspecto: corriendo vas siempre a la velocidad de tu cinta.</p>`;
      },
      zapatillas: () => `<div class="fichas">${correr('zapas')}</div><p class="nota">Solo cambian tu aspecto: corriendo vas siempre a la velocidad de tu cinta.</p>`,
      ruedas: () => `<div class="fichas dos">${RUEDAS.map((x) => ficha('ruedas', x.id, x.nombre, cual('ruedas', x.id), a.ruedas === x.id)).join('')}</div>`,
    };
    const C = [['correr', '🏃 Ropa'], ['zapatillas', '🏃 Zapatillas']];
    const B = [['deportista', 'Deportista'], ['equipacion', 'Equipación'], ['casco', 'Casco'], ['bici', 'Bici'], ['ruedas', 'Ruedas']].filter(([i]) => !(beluga && i === 'casco'));
    const T = this.correrPrimero ? [...C, ...B] : [...B, ...C];
    const desplazado = this.panel.querySelector('.cuerpo')?.scrollTop ?? 0;
    this.panel.innerHTML = `<nav>${T.map(([i, n]) => `<button data-p="${i}" class="${i === this.pestana ? 'si' : ''}">${n}</button>`).join('')}</nav>
      <div class="cuerpo">${P[this.pestana]()}</div>
      <footer><button data-x="no">Cancelar</button><button data-x="si" class="principal">Usar este ciclista</button></footer>`;
    this.panel.querySelector('.cuerpo')!.scrollTop = desplazado;
    // Miniatura de cada equipación: el tronco de su dibujo
    for (const s of this.panel.querySelectorAll<HTMLElement>('.mini')) {
      const t = texturaEquipacion(equipacionPorId(s.dataset.e)!, '');
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = 100;
      c.getContext('2d')!.drawImage(t.image as HTMLCanvasElement, 0, 0, 1024, 512, 0, 0, 200, 100);
      s.appendChild(c);
    }
    this.panel.onclick = (ev) => {
      const b = (ev.target as HTMLElement).closest('button');
      if (!b) return;
      if (b.dataset.x) return this.cerrar(b.dataset.x === 'si');
      if (b.dataset.p) {
        const antes = this.deCorrer;
        this.pestana = b.dataset.p;
        if (antes !== this.deCorrer) this.vestir(); // de la bici a correr, o al revés
        this.enfocar(this.pestana);
        return this.dibujarPanel();
      }
      const g = b.dataset.g as keyof Avatar;
      const v: string | boolean = g === 'barba' ? b.dataset.v === '1' : b.dataset.v!;
      if (this.tienda && (g === 'modelo' || g === 'ruedas' || g === 'cascoModelo' || g === 'equipacion') && v !== this.avatar[g] && !this.tienda.elegir(g, v as string)) return;
      const gr = b.dataset.g!;
      if (gr === 'correr' || gr.startsWith('atuendo.')) {
        const p = prendaCorrer(b.dataset.v);
        const at = atuendoDe(this.avatar);
        if (p && at[p.parte] !== p.id && this.tienda && !this.tienda.elegir('correr', p.id)) return;
        this.avatar = { ...this.avatar, atuendo: p ? { ...at, [p.parte]: p.id } : { ...at, [gr.slice(8)]: b.dataset.v! } };
      } else if (g === 'sexo' && v === 'beluga') this.avatar = { ...this.avatar, especie: 'beluga', ...pielDePersona(this.avatar) };
      // Cherk: la piel verde se guarda en el avatar (los gráficos clásicos lo pintan con ella)
      else if (g === 'sexo' && v === 'ogro') this.avatar = { ...this.avatar, especie: 'ogro', sexo: 'hombre', piel: PIEL_OGRO };
      else this.avatar = { ...this.avatar, [g]: v, ...(g === 'sexo' ? { especie: undefined, ...pielDePersona(this.avatar) } : {}) };
      this.dibujarPanel();
      // Que el botón se marque antes de montar la pieza (puede tardar un poco la primera vez)
      // (y si al terminar ya se ha cerrado, nada)
      this.panel.classList.add('montando');
      setTimeout(() => {
        this.panel.classList.remove('montando');
        if (this.abierto) this.vestir();
      }, 60);
    };
  }
}

/** Al dejar de ser Cherk, la piel verde vuelve a un tono de persona. */
function pielDePersona(a: Avatar): Partial<Avatar> {
  return a.piel.toLowerCase() === PIEL_OGRO ? { piel: TONOS_PIEL[Math.min(2, TONOS_PIEL.length - 1)] } : {};
}
