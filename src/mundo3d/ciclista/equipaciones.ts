/**
 * Equipaciones dibujadas (Taller 3D). Cada una se pinta en un lienzo de 1024x1024 que el
 * sombreador del ciclista pone sobre el cuerpo:
 *
 *   y   0-512  TRONCO, desenrollado como un cilindro. x = 512 es el centro del pecho y x = 0 / 1024
 *              el centro de la espalda (lo de la espalda se dibuja en x = 0 y en x = 1024).
 *              y = 0 es el cuello y y = 512 el bajo del maillot.
 *   y 512-640  MANGAS (las dos iguales); y = 640 es el puño.
 *   y 640-1024 CULOTTE (las dos perneras iguales); x = 512 delante; abajo, la banda de la pierna.
 *
 * Con el ciclista inclinado sobre la bici (comprobado con la rejilla «calibrar»): del pecho solo se
 * ve la parte alta (y 0-130 junto a x = 512); de la espalda, de los omoplatos (y 190) a la cintura.
 * Por eso las franjas «horizontales» van en curva: altas delante y bajas detrás (franjaCurva).
 *
 * Las de estilo de equipos solo copian colores y tipo de diseño: sin nombres ni logotipos.
 */
import * as THREE from 'three';

export interface Equipacion {
  id: string;
  nombre: string;
  /** Precio en Ride Coins (0 = de serie). */
  precio: number;
  /** Color de detalles: cuello, guantes, calcetines, zapatillas. */
  acento: string;
  /** Color del culotte (lo que asoma bajo el maillot en la cintura). */
  culotte: string;
  /** Color principal (por si no se puede dibujar). */
  maillot: string;
  dibujar: (p: Pintor, nombre: string) => void;
  /** Lleva letras en el costado de las perneras (x = 768 del culotte): el sombreador las endereza en una pierna. */
  letrasPierna?: boolean;
}

// ---------------------------------------------------------------------------
// Logos (los del club los manda el usuario; el de RideCrew se dibuja aquí)
// ---------------------------------------------------------------------------

const logos: Record<string, HTMLImageElement> = {};
let promesaLogos: Promise<void> | null = null;

/** Logo ya cargado (o undefined si no llegó). */
export const logoCargado = (n: string): HTMLImageElement | undefined => logos[n];

/**
 * Logo de líneas finas (el de Tetuán, gris y de trazo fino) repasado: líneas más gruesas y de un
 * color sólido, para que se lea en el maillot y en las vallas. Devuelve un lienzo de `ancho` px.
 */
export function logoReforzado(n: string, ancho: number, color = '#1a1a1a', grosor = 1.6): HTMLCanvasElement | undefined {
  const img = logos[n];
  if (!img) return undefined;
  const alto = Math.round((ancho * img.height) / img.width);
  const c = document.createElement('canvas');
  c.width = ancho + 8;
  c.height = alto + 8;
  const g = c.getContext('2d')!;
  // Engorda las líneas dibujándolo varias veces un poco desplazado
  for (let a = 0; a < 8; a++) g.drawImage(img, 4 + Math.cos((a / 8) * Math.PI * 2) * grosor, 4 + Math.sin((a / 8) * Math.PI * 2) * grosor, ancho, alto);
  g.drawImage(img, 4, 4, ancho, alto);
  // Y lo pinta de un color sólido
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export function cargarLogos() {
  if (!promesaLogos)
    promesaLogos = Promise.all(
      ['beluga', 'tetuan', 'warriorsEscudo', 'warriorsLetras'].map(
        (n) =>
          new Promise<void>((ok) => {
            const img = new Image();
            img.onload = () => ((logos[n] = img), ok());
            img.onerror = () => ok(); // sin el logo se dibuja el resto
            img.src = `${import.meta.env.BASE_URL}mundo3d/logos/${n}.png`;
          }),
      ),
    ).then(() => undefined);
  return promesaLogos;
}

// ---------------------------------------------------------------------------
// Pintor: utilidades de dibujo con la disposición del lienzo
// ---------------------------------------------------------------------------

const ANCHO = 1024;
export const ZONA = { tronco: [0, 512], manga: [512, 640], culotte: [640, 1024] } as const;

export class Pintor {
  constructor(readonly c: CanvasRenderingContext2D) {}

  rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    this.c.fillStyle = color;
    this.c.fillRect(x, y, w, h);
  }
  /** Franja horizontal en toda la vuelta de una zona. */
  franja(y0: number, y1: number, color: string) {
    this.rect(0, y0, ANCHO, y1 - y0, color);
  }
  /** Altura de una franja que va alta en el pecho (yPecho) y baja en la espalda (yEspalda). */
  alturaCurva(x: number, yPecho: number, yEspalda: number) {
    // Plana por toda la espalda y sube por los costados hacia el pecho
    const d = 1 - Math.abs(x - ANCHO / 2) / (ANCHO / 2); // 1 en el pecho, 0 en la espalda
    const s = Math.min(1, Math.max(0, (d - 0.3) / 0.5));
    return yEspalda + (yPecho - yEspalda) * s * s * (3 - 2 * s);
  }
  /** Franja que da la vuelta al tronco en curva (alta delante, baja detrás). */
  franjaCurva(yPecho: number, yEspalda: number, alto: number, color: string) {
    const c = this.c;
    c.fillStyle = color;
    c.beginPath();
    for (let x = 0; x <= ANCHO; x += 8) c.lineTo(x, this.alturaCurva(x, yPecho, yEspalda));
    for (let x = ANCHO; x >= 0; x -= 8) c.lineTo(x, this.alturaCurva(x, yPecho, yEspalda) + alto);
    c.fill();
  }
  /** Dibuja algo centrado en la espalda (repite en x = 0 y x = 1024 para que no se corte). */
  espalda(dibujo: (dx: number) => void) {
    this.c.save();
    this.c.beginPath();
    this.c.rect(0, 0, ANCHO, 512);
    this.c.clip();
    dibujo(0);
    dibujo(ANCHO);
    this.c.restore();
  }
  texto(t: string, x: number, y: number, fuente: string, color: string, max = 600, espacio = 0) {
    const c = this.c;
    c.font = fuente;
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = `${espacio}px`;
    c.fillText(t, x, y, max);
    if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = '0px';
  }
  logo(n: string, cx: number, cy: number, ancho: number, alfa = 1) {
    // El de Tetuán (trazo fino y gris), repasado para que se lea
    const img = n === 'tetuan' ? logoReforzado(n, Math.round(ancho), '#1b1b1b', Math.max(0.8, ancho / 140)) : logos[n];
    if (!img) return;
    const alto = (ancho * img.height) / img.width;
    this.c.globalAlpha = alfa;
    this.c.drawImage(img, cx - ancho / 2, cy - alto / 2, ancho, alto);
    this.c.globalAlpha = 1;
  }
  /** Rejilla de triángulos suaves (textura de tejido técnico). */
  triangulos(x0: number, y0: number, x1: number, y1: number, color: string, tam = 34) {
    const c = this.c;
    c.fillStyle = color;
    let k = 0;
    for (let y = y0; y < y1; y += tam * 0.87, k++)
      for (let x = x0 + (k % 2) * tam * 0.5; x < x1; x += tam) {
        if ((x * 7 + y * 13) % 3 < 1.2) continue; // algunos huecos: más natural
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + tam * 0.5, y + tam * 0.87);
        c.lineTo(x - tam * 0.5, y + tam * 0.87);
        c.fill();
      }
  }
  /** Banda de la pierna del culotte. */
  bandaPierna(color: string, alto = 40) {
    this.rect(0, 1024 - alto, ANCHO, alto, color);
  }
  /** Puño de la manga. */
  puno(color: string, alto = 16) {
    this.rect(0, 640 - alto, ANCHO, alto, color);
  }
  /** Nombre del ciclista en la parte baja de la espalda. */
  nombreEspalda(nombre: string, color: string, y = 470, fuente = '800 40px "Arial Narrow", "Helvetica Neue", Arial, sans-serif') {
    if (!nombre) return;
    this.espalda((dx) => this.texto(nombre.toUpperCase(), dx, y, fuente, color, 300, 2));
  }
}

// ---------------------------------------------------------------------------
// Logo de RideCrew: rueda con monograma «RC» y líneas de velocidad
// ---------------------------------------------------------------------------

export function logoRideCrew(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineCap = 'round';
  // Rueda: aro grueso, abierto por la izquierda donde salen las líneas de velocidad
  c.lineWidth = r * 0.14;
  c.beginPath();
  c.arc(0, 0, r, Math.PI * 1.12, Math.PI * 0.88 + Math.PI * 2, false);
  c.stroke();
  // Líneas de velocidad
  c.lineWidth = r * 0.1;
  for (const [y, l] of [[-0.32, 0.55], [0, 0.8], [0.32, 0.55]]) {
    c.beginPath();
    c.moveTo(-r * 1.05 - r * l, y * r);
    c.lineTo(-r * 0.95, y * r);
    c.stroke();
  }
  // Monograma
  c.font = `italic 900 ${r * 1.05}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('RC', r * 0.04, r * 0.06);
  c.restore();
}

/** Iconos de triatlón (nadar, pedalear, correr) en línea, del tamaño `t`. */
function iconoTri(c: CanvasRenderingContext2D, tipo: 'nadar' | 'bici' | 'correr', cx: number, cy: number, t: number, color: string) {
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = t * 0.09;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const linea = (...p: number[]) => {
    c.beginPath();
    c.moveTo(p[0] * t, p[1] * t);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i] * t, p[i + 1] * t);
    c.stroke();
  };
  const cabeza = (x: number, y: number) => {
    c.beginPath();
    c.arc(x * t, y * t, t * 0.1, 0, Math.PI * 2);
    c.fill();
  };
  if (tipo === 'nadar') {
    cabeza(-0.12, -0.06);
    linea(0.0, 0.0, 0.42, 0.04); // cuerpo
    linea(-0.02, -0.02, 0.12, -0.28, 0.34, -0.22); // brazo
    // Olas
    c.beginPath();
    for (let i = 0; i <= 24; i++) {
      const x = -0.5 + i / 24;
      const y = 0.22 + Math.sin(i * 0.8) * 0.05;
      if (i === 0) c.moveTo(x * t, y * t);
      else c.lineTo(x * t, y * t);
    }
    c.stroke();
  } else if (tipo === 'bici') {
    for (const x of [-0.3, 0.3]) {
      c.beginPath();
      c.arc(x * t, 0.2 * t, 0.2 * t, 0, Math.PI * 2);
      c.stroke();
    }
    linea(-0.3, 0.2, -0.05, 0.2, 0.18, -0.08, 0.3, 0.2); // cuadro
    linea(-0.05, 0.2, -0.12, -0.08, 0.18, -0.08); // tubo superior
    cabeza(0.12, -0.42);
    linea(0.08, -0.32, -0.1, -0.12, 0.0, 0.08); // espalda y pierna
    linea(0.08, -0.3, 0.2, -0.14); // brazo
  } else {
    cabeza(0.06, -0.42);
    linea(0.02, -0.3, -0.04, 0.0); // tronco
    linea(-0.04, 0.0, 0.18, 0.12, 0.14, 0.4); // pierna delantera
    linea(-0.04, 0.0, -0.18, 0.2, -0.36, 0.22); // pierna trasera
    linea(0.0, -0.24, 0.2, -0.12, 0.3, -0.24); // brazo delantero
    linea(0.0, -0.24, -0.2, -0.16, -0.28, -0.02); // brazo trasero
  }
  c.restore();
}

// ---------------------------------------------------------------------------
// Las 11 equipaciones
// ---------------------------------------------------------------------------

const NARROW = (peso: number, px: number, italic = false) =>
  `${italic ? 'italic ' : ''}${peso} ${px}px "Arial Narrow", "Helvetica Neue Condensed", "Roboto Condensed", Arial, sans-serif`;

/** Equipación del club Triatlón Tetuán (con o sin el logo de Beluga en el pecho y la espalda). */
function dibujarTetuan(p: Pintor, nombre: string, conBeluga: boolean) {
  const BLANCO = '#f4f4f2';
  p.franja(0, 512, BLANCO);
  // Tejido técnico en los costados y las mangas
  p.triangulos(170, 120, 330, 330, '#e2e2e2');
  p.triangulos(694, 120, 854, 330, '#e2e2e2');
  p.rect(0, 512, 1024, 128, BLANCO);
  p.triangulos(0, 512, 1024, 640, '#e4e4e4', 28);
  // Arcoíris: franjas en la espalda que asoman por los costados y acaban en curva
  const colores = ['#1e9bd7', '#f2d21b', '#f07a1a', '#e0262b'];
  colores.forEach((col, i) => {
    const y0 = 332 + i * 28;
    p.c.fillStyle = col;
    for (const s of [1, -1]) {
      const b = s > 0 ? 0 : 1024; // centro de la espalda
      p.c.beginPath();
      p.c.moveTo(b, y0);
      p.c.lineTo(b + s * (262 - i * 8), y0);
      p.c.quadraticCurveTo(b + s * 318, y0 + 14, b + s * (282 - i * 6), y0 + 28);
      p.c.lineTo(b, y0 + 28);
      p.c.fill();
    }
  });
  // Banda roja de la cintura con el nombre
  p.rect(0, 446, 262, 66, '#e0262b');
  p.rect(762, 446, 262, 66, '#e0262b');
  if (nombre) p.espalda((dx) => p.texto(nombre.toUpperCase(), dx, 480, NARROW(900, 50, true), '#ffffff', 300, 1));
  if (conBeluga) {
    // Pecho: Beluga (derecha del ciclista), logo del club (izquierda) y el nombre debajo
    p.logo('beluga', 420, 44, 92);
    p.logo('tetuan', 612, 38, 118);
    p.texto('TRIATLÓN TETUÁN', 612, 74, NARROW(700, 13), '#111111', 140, 1);
  } else {
    // Pecho: solo el logo del club, en el centro
    p.logo('tetuan', 512, 38, 124);
    p.texto('TRIATLÓN TETUÁN', 512, 76, NARROW(700, 14), '#111111', 150, 1);
  }
  if (nombre) p.texto(nombre.toUpperCase(), 512, 108, NARROW(900, 40), '#111111', 260, 1);
  // Marca de agua del logo en la tripa
  p.logo('tetuan', 512, 300, 330, 0.12);
  // Espalda (se ve de los omoplatos, y = 190, hacia abajo): logo del club con su nombre y,
  // en la de Beluga, los dos logos lado a lado
  p.espalda((dx) => {
    if (conBeluga) {
      p.logo('tetuan', dx - 104, 242, 186);
      p.logo('beluga', dx + 112, 240, 150);
    } else p.logo('tetuan', dx, 236, 230);
    p.texto('TRIATLÓN TETUÁN', dx, 314, NARROW(800, 26), '#111111', 280, 2);
  });
  // Culotte negro con banda roja
  p.rect(0, 640, 1024, 384, '#141414');
  p.bandaPierna('#e0262b', 42);
}


// ---------------------------------------------------------------------------
// Weekend Warriors (equipo de ciclismo de Córdoba del usuario; diseño de su equipación GSport)
// ---------------------------------------------------------------------------

/** Azar fijo (la misma equipación siempre sale igual). */
function azarFijo(semilla: number) {
  let x = semilla >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

/** Verde «mármol» de la equipación: manchas y vetas más oscuras sobre el verde, dentro del rectángulo. */
function marmolVerde(p: Pintor, x0: number, y0: number, x1: number, y1: number, semilla: number) {
  const c = p.c;
  const r = azarFijo(semilla);
  c.save();
  c.beginPath();
  c.rect(x0, y0, x1 - x0, y1 - y0);
  c.clip();
  p.rect(x0, y0, x1 - x0, y1 - y0, '#22a352');
  const area = ((x1 - x0) * (y1 - y0)) / 1e4;
  // Nubes claras y oscuras (degradados redondos, se ven bien en cualquier navegador)
  for (let i = 0; i < area * 2.2; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), rad = 20 + r() * 90;
    const oscura = r() < 0.6;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, oscura ? `rgba(6,62,28,${0.26 + r() * 0.3})` : `rgba(90,215,130,${0.12 + r() * 0.15})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Vetas: líneas quebradas finas y oscuras, como en el diseño
  c.lineCap = 'round';
  for (let i = 0; i < area * 0.55; i++) {
    let x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    let ang = r() * Math.PI * 2;
    c.strokeStyle = `rgba(6,60,26,${0.25 + r() * 0.35})`;
    c.lineWidth = 0.8 + r() * 2.2;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0, n = 3 + Math.floor(r() * 6); k < n; k++) {
      ang += (r() - 0.5) * 1.3;
      const l = 12 + r() * 40;
      x += Math.cos(ang) * l;
      y += Math.sin(ang) * l;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  c.restore();
}

/** Rayado geométrico claro (triángulos de líneas paralelas) de los hombros y los costados. */
function rayasGeometricas(p: Pintor, x0: number, y0: number, x1: number, y1: number, semilla: number) {
  const c = p.c;
  const r = azarFijo(semilla);
  c.save();
  c.beginPath();
  c.rect(x0, y0, x1 - x0, y1 - y0);
  c.clip();
  c.strokeStyle = 'rgba(150,240,175,0.42)';
  c.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const cx = x0 + r() * (x1 - x0), cy = y0 + r() * (y1 - y0), t = 40 + r() * 60, a = r() * Math.PI;
    // Triángulo relleno de rayas paralelas
    const v = [0, 1, 2].map((k) => [cx + Math.cos(a + (k * Math.PI * 2) / 3) * t, cy + Math.sin(a + (k * Math.PI * 2) / 3) * t]);
    c.save();
    c.beginPath();
    c.moveTo(v[0][0], v[0][1]);
    c.lineTo(v[1][0], v[1][1]);
    c.lineTo(v[2][0], v[2][1]);
    c.closePath();
    c.clip();
    const d = [Math.cos(a + 0.5), Math.sin(a + 0.5)];
    for (let s = -t; s <= t; s += 7) {
      c.beginPath();
      c.moveTo(cx + d[1] * s - d[0] * t, cy - d[0] * s - d[1] * t);
      c.lineTo(cx + d[1] * s + d[0] * t, cy - d[0] * s + d[1] * t);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

/** Escudo del equipo: casco de guerrero visto de frente con dos sables cruzados detrás. */
function escudoWarriors(c: CanvasRenderingContext2D, cx: number, cy: number, t: number) {
  c.save();
  c.translate(cx, cy);
  c.scale(t / 100, t / 100);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // Sables cruzados (curvos, con empuñadura)
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.beginPath();
    c.moveTo(-46, -34);
    c.quadraticCurveTo(-10, -6, 38, 30);
    c.lineTo(32, 36);
    c.quadraticCurveTo(-16, 2, -50, -28);
    c.closePath();
    c.fillStyle = '#d9dcdc';
    c.strokeStyle = '#111';
    c.lineWidth = 3;
    c.fill();
    c.stroke();
    // Guarda y puño
    c.fillStyle = '#2a2a2a';
    c.beginPath();
    c.ellipse(36, 34, 9, 4, 0.75, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#111';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(38, 36);
    c.quadraticCurveTo(46, 48, 40, 52);
    c.stroke();
    c.restore();
  }
  // Casco
  c.beginPath();
  c.moveTo(0, -46);
  c.bezierCurveTo(26, -46, 32, -22, 30, 0);
  c.lineTo(28, 26);
  c.lineTo(10, 34);
  c.lineTo(8, 10);
  c.lineTo(-8, 10);
  c.lineTo(-10, 34);
  c.lineTo(-28, 26);
  c.lineTo(-30, 0);
  c.bezierCurveTo(-32, -22, -26, -46, 0, -46);
  c.closePath();
  const g = c.createLinearGradient(-30, -46, 30, 30);
  g.addColorStop(0, '#7b8484');
  g.addColorStop(1, '#3c4343');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = '#111';
  c.lineWidth = 4;
  c.stroke();
  // Abertura en T (ojos y nariz)
  c.fillStyle = '#0b0b0b';
  c.beginPath();
  c.moveTo(-22, -10);
  c.lineTo(22, -10);
  c.lineTo(20, -2);
  c.lineTo(5, -2);
  c.lineTo(5, 22);
  c.lineTo(-5, 22);
  c.lineTo(-5, -2);
  c.lineTo(-20, -2);
  c.closePath();
  c.fill();
  // Cresta
  c.strokeStyle = '#111';
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(0, -44);
  c.lineTo(0, -58);
  c.stroke();
  c.restore();
}

/** «WEEKEND / WARRIORS» con letras de estilo clásico (la W inicial más grande). */
function rotuloWarriors(p: Pintor, cx: number, y: number, tam: number, color: string, unaLinea = false) {
  const fuente = (k: number) => `600 ${Math.round(tam * k)}px "Cinzel", "Trajan Pro", Georgia, "Times New Roman", serif`;
  const linea = (txt: string, yy: number) => {
    const c = p.c;
    c.font = fuente(1);
    const resto = txt.slice(1);
    if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = `${tam * 0.04}px`;
    const wR = c.measureText(resto).width;
    c.font = fuente(1.35);
    const wW = c.measureText('W').width;
    const x0 = cx - (wR + wW * 0.85) / 2;
    c.fillStyle = color;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillText('W', x0, yy + tam * 0.12);
    c.font = fuente(1);
    c.fillText(resto, x0 + wW * 0.85, yy);
    if ('letterSpacing' in c) (c as unknown as { letterSpacing: string }).letterSpacing = '0px';
  };
  if (unaLinea) linea('WEEKEND WARRIORS', y);
  else {
    linea('WEEKEND', y);
    linea('WARRIORS', y + tam * 1.05);
  }
}

function dibujarWeekendWarriors(p: Pintor, nombre: string) {
  const BLANCO = '#f2f7f2';
  const NEGRO = '#111312';
  // Tronco y mangas en verde mármol, con rayas claras en hombros y costados
  marmolVerde(p, 0, 0, 1024, 640, 18026);
  rayasGeometricas(p, 150, 0, 360, 330, 7);
  rayasGeometricas(p, 664, 0, 874, 330, 11);
  rayasGeometricas(p, 0, 512, 1024, 640, 5);
  // Cuello y cremallera negros
  p.rect(0, 0, 1024, 7, NEGRO);
  p.rect(510, 0, 4, 512, '#0d0d0d');
  // Pecho (lo que se ve con el ciclista inclinado: y < 130): escudo, marca y el nombre del equipo
  // (escudo y letras del equipo, de su logo; si no cargara, se dibujan por código)
  if (logos.warriorsEscudo) p.logo('warriorsEscudo', 432, 33, 58);
  else escudoWarriors(p.c, 430, 34, 46);
  p.texto('GSPORT', 604, 30, '800 15px "Arial Black", Arial, sans-serif', BLANCO, 90, 1);
  if (logos.warriorsLetras) p.logo('warriorsLetras', 512, 95, 164);
  else rotuloWarriors(p, 512, 82, 31, BLANCO);
  // Patrocinadores (pecho bajo y costados)
  const script = (px: number) => `italic 600 ${px}px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive`;
  p.texto('De Rechupete', 440, 168, script(22), BLANCO, 130);
  p.texto('JORGE DURO', 588, 162, NARROW(800, 19), BLANCO, 120, 1);
  p.texto('Ginecología y Obstetricia', 588, 180, NARROW(500, 10), BLANCO, 120);
  p.texto('AMIL DENTAL', 440, 214, '600 17px "Arial Narrow", Arial, sans-serif', BLANCO, 130, 2);
  p.texto('INSTITUTO CORDOBÉS', 588, 208, NARROW(700, 11), BLANCO, 130, 1);
  p.texto('DE TRAUMATOLOGÍA', 588, 221, NARROW(700, 11), BLANCO, 130, 1);
  p.texto('icofer', 588, 258, '700 30px "Trebuchet MS", "Segoe UI", Arial, sans-serif', BLANCO, 130);
  // Espalda (de los omoplatos, y = 190, a la cintura): escudo, patrocinadores y el nombre del ciclista
  p.espalda((dx) => {
    if (logos.warriorsEscudo) p.logo('warriorsEscudo', dx, 236, 104);
    else escudoWarriors(p.c, dx, 234, 82);
    p.texto('JORGE DURO', dx, 296, NARROW(800, 24), BLANCO, 200, 1);
    p.texto('De Rechupete', dx, 330, script(30), BLANCO, 200);
    p.texto('AMIL DENTAL', dx, 362, '600 21px "Arial Narrow", Arial, sans-serif', BLANCO, 200, 2);
    p.texto('INSTITUTO CORDOBÉS DE TRAUMATOLOGÍA', dx, 390, NARROW(700, 14), BLANCO, 240, 1);
    p.texto('icofer', dx, 428, '700 40px "Trebuchet MS", "Segoe UI", Arial, sans-serif', BLANCO, 200);
    p.texto(nombre ? nombre.toUpperCase() : 'GSPORT', dx, 482, nombre ? NARROW(800, 34) : '800 16px "Arial Black", Arial, sans-serif', BLANCO, 260, 2);
  });
  // Culotte negro con «WEEKEND WARRIORS» en vertical por los costados y detrás
  p.rect(0, 640, 1024, 384, NEGRO);
  // (en el costado de fuera, x = 768: el sombreador la endereza en la pierna que la vería al revés)
  p.c.save();
  p.c.translate(768, 830);
  p.c.rotate(Math.PI / 2);
  if (logos.warriorsLetras) p.logo('warriorsLetras', 0, 0, 250);
  else rotuloWarriors(p, 0, 8, 26, BLANCO, true);
  p.c.restore();
  p.bandaPierna('#0b0b0b', 34);
}

export const EQUIPACIONES_DIBUJADAS: Equipacion[] = [
  // Club Triatlón Tetuán: con el logo de Beluga (patrocinador) o sin él
  {
    id: 'tetuan',
    nombre: 'Triatlón Tetuán · Beluga',
    precio: 0,
    acento: '#e0262b',
    culotte: '#141414',
    maillot: '#f4f4f2',
    dibujar: (p, nombre) => dibujarTetuan(p, nombre, true),
  },
  {
    id: 'tetuanClub',
    nombre: 'Triatlón Tetuán (sin patrocinador)',
    precio: 0,
    acento: '#e0262b',
    culotte: '#141414',
    maillot: '#f4f4f2',
    dibujar: (p, nombre) => dibujarTetuan(p, nombre, false),
  },
  // Equipo de ciclismo Weekend Warriors (Córdoba)
  {
    id: 'weekendWarriors',
    nombre: 'Weekend Warriors',
    precio: 0,
    acento: '#1f9a4c',
    culotte: '#111312',
    maillot: '#22a352',
    dibujar: (p, nombre) => dibujarWeekendWarriors(p, nombre),
    letrasPierna: true,
  },
  {
    id: 'ridecrew',
    nombre: 'RideCrew',
    precio: 0,
    acento: '#e9b8b5',
    culotte: '#27324a',
    maillot: '#f3ede2',
    dibujar: (p, nombre) => {
      // Pastel con cuerpo: salvia de base, banda melocotón, detalles marinos y crema
      const CREMA = '#f1e7d6', SALVIA = '#8fb7a2', ROSA = '#eea98f', MARINO = '#26304a';
      p.franja(0, 512, SALVIA);
      // Cintura marina (con el nombre)
      p.rect(0, 446, 1024, 66, MARINO);
      // Banda del pecho rosa con filetes marinos (alta delante, baja detrás)
      p.franjaCurva(62, 196, 52, ROSA);
      p.franjaCurva(56, 190, 3, MARINO);
      p.franjaCurva(117, 251, 3, MARINO);
      p.texto('RIDECREW', 512, 89, NARROW(800, 30), MARINO, 300, 9);
      // Hombros crema (canesú) para que el pecho respire
      p.c.fillStyle = CREMA;
      p.c.beginPath();
      p.c.moveTo(0, 0);
      for (let x = 0; x <= 1024; x += 8) p.c.lineTo(x, p.alturaCurva(x, 56, 190));
      p.c.lineTo(1024, 0);
      p.c.fill();
      logoRideCrew(p.c, 628, 28, 14, MARINO);
      // Espalda: logo, iconos de triatlón y nombre
      p.espalda((dx) => {
        logoRideCrew(p.c, dx, 296, 34, MARINO);
        const y = 384;
        iconoTri(p.c, 'nadar', dx - 110, y, 64, MARINO);
        iconoTri(p.c, 'bici', dx, y, 64, MARINO);
        iconoTri(p.c, 'correr', dx + 110, y, 64, MARINO);
        for (const x of [-55, 55]) {
          p.c.fillStyle = ROSA;
          p.c.beginPath();
          p.c.arc(dx + x, y, 5, 0, Math.PI * 2);
          p.c.fill();
        }
      });
      p.nombreEspalda(nombre, CREMA, 479, NARROW(800, 34));
      // Mangas crema con brazalete melocotón y filete marino
      p.rect(0, 512, 1024, 128, CREMA);
      p.franja(586, 620, ROSA);
      p.franja(590, 594, MARINO);
      p.puno(MARINO, 10);
      // Culotte marino con banda rosa y filete crema
      p.rect(0, 640, 1024, 384, MARINO);
      p.bandaPierna(ROSA, 40);
      p.franja(976, 980, CREMA);
    },
  },
  {
    id: 'arcoiris',
    nombre: 'Campeón del mundo',
    precio: 900,
    acento: '#0a7bc1',
    culotte: '#121212',
    maillot: '#f7f7f7',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#f7f7f7');
      const bandas = ['#0a7bc1', '#d7262e', '#121212', '#f5d40a', '#1f9a4b'];
      bandas.forEach((c, i) => p.franjaCurva(40 + i * 17, 214 + i * 22, i === 4 ? 17 : 18, c));
      p.rect(0, 512, 1024, 128, '#f7f7f7');
      bandas.forEach((c, i) => p.franja(600 + i * 7, 607 + i * 7, c));
      p.nombreEspalda(nombre, '#121212');
      p.rect(0, 640, 1024, 384, '#121212');
      p.bandaPierna('#f7f7f7', 34);
    },
  },
  {
    id: 'azulnoche',
    nombre: 'Azul noche',
    precio: 700,
    acento: '#d62828',
    culotte: '#0d1730',
    maillot: '#101a33',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#101a33');
      // Costados algo más claros
      p.rect(200, 120, 120, 392, '#1a2747');
      p.rect(704, 120, 120, 392, '#1a2747');
      // Galones rojo y blanco: en V en el pecho y en la espalda
      for (const [col, d] of [['#d62828', 0], ['#ffffff', 14]] as const) {
        p.c.strokeStyle = col;
        p.c.lineWidth = 8;
        p.c.beginPath();
        for (let x = 0; x <= 1024; x += 16) {
          const v = Math.abs(((x % 512) - 256) / 256); // V con vértice en el pecho y en la espalda
          p.c.lineTo(x, p.alturaCurva(x, 70, 250) + d + (1 - v) * 40);
        }
        p.c.stroke();
      }
      p.nombreEspalda(nombre, '#ffffff');
      p.rect(0, 512, 1024, 128, '#101a33');
      p.puno('#d62828', 12);
      p.rect(0, 640, 1024, 384, '#0d1730');
      p.bandaPierna('#d62828', 30);
    },
  },
  {
    id: 'rojo',
    nombre: 'Rojo intenso',
    precio: 700,
    acento: '#14213d',
    culotte: '#14213d',
    maillot: '#c8102e',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#c8102e');
      // Canesú marino en los hombros con filete blanco
      p.c.fillStyle = '#14213d';
      p.c.beginPath();
      p.c.moveTo(0, 0);
      for (let x = 0; x <= 1024; x += 8) p.c.lineTo(x, p.alturaCurva(x, 34, 236));
      p.c.lineTo(1024, 0);
      p.c.fill();
      p.franjaCurva(34, 236, 7, '#ffffff');
      p.nombreEspalda(nombre, '#ffffff');
      p.rect(0, 512, 1024, 128, '#14213d');
      p.puno('#ffffff', 8);
      p.rect(0, 640, 1024, 384, '#14213d');
      p.bandaPierna('#c8102e', 32);
    },
  },
  {
    id: 'blanconegro',
    nombre: 'Blanco y negro',
    precio: 800,
    acento: '#d0202a',
    culotte: '#111111',
    maillot: '#f6f6f6',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#f6f6f6');
      // Pechera negra (alta delante, baja detrás) con filete rojo
      p.c.fillStyle = '#111111';
      p.c.beginPath();
      p.c.moveTo(0, 0);
      for (let x = 0; x <= 1024; x += 8) p.c.lineTo(x, p.alturaCurva(x, 58, 262));
      p.c.lineTo(1024, 0);
      p.c.fill();
      p.franjaCurva(62, 266, 6, '#d0202a');
      p.nombreEspalda(nombre, '#111111');
      p.rect(0, 512, 1024, 128, '#111111');
      p.puno('#f6f6f6', 12);
      p.rect(0, 640, 1024, 384, '#111111');
      p.bandaPierna('#f6f6f6', 30);
    },
  },
  {
    id: 'rosa',
    nombre: 'Rosa clásico',
    precio: 800,
    acento: '#1c2a5a',
    culotte: '#1c2a5a',
    maillot: '#ff5fa8',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#ff5fa8');
      // Banda diagonal marina que cruza el pecho y la espalda
      p.c.fillStyle = '#1c2a5a';
      p.c.beginPath();
      p.c.moveTo(380, 0);
      p.c.lineTo(470, 0);
      p.c.lineTo(830, 512);
      p.c.lineTo(740, 512);
      p.c.fill();
      p.c.beginPath();
      p.c.moveTo(-60, 190);
      p.c.lineTo(30, 190);
      p.c.lineTo(250, 512);
      p.c.lineTo(160, 512);
      p.c.fill();
      p.c.beginPath();
      p.c.moveTo(964, 190);
      p.c.lineTo(1054, 190);
      p.c.lineTo(1274, 512);
      p.c.lineTo(1184, 512);
      p.c.fill();
      // Cintura marina con triángulos
      p.rect(0, 410, 1024, 102, '#1c2a5a');
      p.triangulos(0, 418, 1024, 512, '#2a3a74', 36);
      p.nombreEspalda(nombre, '#ffffff');
      p.rect(0, 512, 1024, 128, '#ff5fa8');
      p.puno('#1c2a5a', 14);
      p.rect(0, 640, 1024, 384, '#1c2a5a');
      p.bandaPierna('#ff5fa8', 30);
    },
  },
  {
    id: 'lima',
    nombre: 'Verde lima',
    precio: 750,
    acento: '#b6f000',
    culotte: '#0e0e0e',
    maillot: '#b6f000',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#b6f000');
      // Degradado a negro hacia la cintura
      const g = p.c.createLinearGradient(0, 300, 0, 450);
      g.addColorStop(0, 'rgba(14,14,14,0)');
      g.addColorStop(1, 'rgba(14,14,14,1)');
      p.c.fillStyle = g;
      p.c.fillRect(0, 300, 1024, 212);
      p.nombreEspalda(nombre, '#b6f000');
      p.rect(0, 512, 1024, 128, '#b6f000');
      p.puno('#0e0e0e', 14);
      p.rect(0, 640, 1024, 384, '#0e0e0e');
      p.bandaPierna('#b6f000', 30);
    },
  },
  {
    id: 'azulmarron',
    nombre: 'Azul y marrón',
    precio: 750,
    acento: '#5a3a24',
    culotte: '#5a3a24',
    maillot: '#79bde8',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#79bde8');
      // Hombros y cuello marrones con filete blanco
      p.c.fillStyle = '#5a3a24';
      p.c.beginPath();
      p.c.moveTo(0, 0);
      for (let x = 0; x <= 1024; x += 8) p.c.lineTo(x, p.alturaCurva(x, 26, 214));
      p.c.lineTo(1024, 0);
      p.c.fill();
      p.franjaCurva(26, 214, 6, '#ffffff');
      // Panel lateral marrón
      p.rect(236, 280, 70, 232, '#5a3a24');
      p.rect(718, 280, 70, 232, '#5a3a24');
      p.nombreEspalda(nombre, '#5a3a24');
      p.rect(0, 512, 1024, 128, '#5a3a24');
      p.puno('#79bde8', 12);
      p.rect(0, 640, 1024, 384, '#5a3a24');
      p.bandaPierna('#79bde8', 30);
    },
  },
  {
    id: 'negroazul',
    nombre: 'Negro y azul eléctrico',
    precio: 800,
    acento: '#00a3e0',
    culotte: '#0b0b0d',
    maillot: '#0b0b0d',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#0b0b0d');
      // Triángulos azules que suben por los costados y la espalda
      p.triangulos(150, 140, 360, 512, '#00a3e0', 46);
      p.triangulos(664, 140, 874, 512, '#00a3e0', 46);
      p.triangulos(0, 330, 130, 440, '#0a5f8a', 46);
      p.triangulos(894, 330, 1024, 440, '#0a5f8a', 46);
      p.franjaCurva(48, 230, 6, '#00a3e0');
      p.nombreEspalda(nombre, '#00a3e0');
      p.rect(0, 512, 1024, 128, '#0b0b0d');
      p.puno('#00a3e0', 12);
      p.rect(0, 640, 1024, 384, '#0b0b0d');
      p.bandaPierna('#00a3e0', 26);
    },
  },
];

/** Rejilla numerada para comprobar dónde cae cada parte del dibujo (solo para pruebas). */
const CALIBRAR: Equipacion = {
  id: 'calibrar', nombre: 'Rejilla', precio: 0, acento: '#ff0000', culotte: '#333333', maillot: '#ffffff',
  dibujar: (p) => {
    for (let y = 0; y < 1024; y += 64)
      for (let x = 0; x < 1024; x += 64) {
        p.rect(x, y, 64, 64, ((x + y) / 64) % 2 ? '#f0f0f0' : '#c8d8ff');
        p.texto(`${x / 64},${y / 64}`, x + 32, y + 32, 'bold 22px Arial', '#000', 60);
      }
    p.rect(508, 0, 8, 1024, '#ff0000');
    p.rect(0, 0, 8, 1024, '#00aa00');
  },
};

/**
 * Equipaciones de las estrellas invitadas de la web (bots.ts: Pogačar y Sanders). No están en la
 * tienda: solo las llevan ellos. Diseños propios, sin marcas.
 */
export const EQUIPACIONES_ESTRELLAS: Equipacion[] = [
  {
    // Blanco de campeón del mundo con las cinco bandas en el pecho y en los puños
    id: 'campeonMundo',
    nombre: 'Campeón del mundo',
    precio: 0,
    acento: '#16171b',
    culotte: '#16171b',
    maillot: '#f4f5f7',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#f4f5f7');
      p.rect(0, 512, 1024, 128, '#f4f5f7');
      const bandas = ['#0a6fc2', '#d4202c', '#16171b', '#f2c80f', '#169b4a'];
      bandas.forEach((c, i) => p.franjaCurva(84 + i * 15, 236 + i * 15, 15, c));
      bandas.forEach((c, i) => p.rect(0, 572 + i * 9, 1024, 9, c));
      p.puno('#16171b', 14);
      p.rect(0, 470, 1024, 42, '#16171b');
      p.nombreEspalda(nombre, '#16171b', 400, '800 44px "Arial Narrow", "Helvetica Neue", Arial, sans-serif');
      p.rect(0, 640, 1024, 384, '#16171b');
      p.bandaPierna('#f4f5f7', 30);
    },
  },
  {
    // Triatleta: mono verde con costados negros y ribetes lima
    id: 'triVerde',
    nombre: 'Triatleta verde',
    precio: 0,
    acento: '#b8f53a',
    culotte: '#2a9131',
    maillot: '#33a83a',
    dibujar: (p, nombre) => {
      p.franja(0, 512, '#33a83a');
      p.rect(0, 512, 1024, 128, '#33a83a');
      // Costados negros con un filo lima
      for (const x of [256, 768]) {
        p.rect(x - 70, 0, 140, 512, '#111214');
        p.rect(x - 78, 0, 8, 512, '#b8f53a');
        p.rect(x + 70, 0, 8, 512, '#b8f53a');
      }
      p.triangulos(380, 150, 644, 330, '#2e9a35');
      p.puno('#111214', 18);
      p.nombreEspalda(nombre, '#ffffff', 300, '900 52px "Arial Narrow", "Helvetica Neue", Arial, sans-serif');
      p.rect(0, 640, 1024, 384, '#2a9131');
      p.rect(0, 640, 1024, 70, '#111214');
      p.bandaPierna('#b8f53a', 26);
    },
  },
];

export function equipacionPorId(id: string | undefined) {
  if (id === 'calibrar') return CALIBRAR;
  return EQUIPACIONES_DIBUJADAS.find((e) => e.id === id) ?? EQUIPACIONES_ESTRELLAS.find((e) => e.id === id) ?? null;
}

const cache = new Map<string, THREE.CanvasTexture>();

/** Suelta la textura de una equipación (las dobles del vestuario ocupan ~22 MB cada una). */
export function soltarEquipacion(e: Equipacion, nombre: string, escala: number) {
  const clave = `${e.id}|${nombre}|${escala}`;
  cache.get(clave)?.dispose();
  cache.delete(clave);
}

/** Textura de una equipación con el nombre del ciclista (se reutiliza si ya existe). */
export function texturaEquipacion(e: Equipacion, nombre: string, escala = 1) {
  const clave = `${e.id}|${nombre}|${escala}`;
  let t = cache.get(clave);
  if (t) return t;
  const lienzo = document.createElement('canvas');
  lienzo.width = 1024 * escala;
  lienzo.height = 1024 * escala;
  const ctx = lienzo.getContext('2d')!;
  ctx.scale(escala, escala);
  ctx.fillStyle = e.maillot;
  ctx.fillRect(0, 0, 1024, 1024);
  e.dibujar(new Pintor(ctx), nombre);
  t = new THREE.CanvasTexture(lienzo);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  cache.set(clave, t);
  return t;
}
