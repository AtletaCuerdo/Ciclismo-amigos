/**
 * Anunciantes de las vallas (carretera y velódromo). Son los que pidió el usuario el 30-11, tal cual
 * los escribió; sin logotipo: rótulos dibujados aquí. Para añadir uno, una línea más.
 */
export interface Anuncio {
  texto: string;
  fondo: string;
  color: string;
  acento: string;
  letra: string;
  /** Segunda línea, más pequeña (debajo del nombre). */
  linea2?: string;
}
export const ANUNCIOS: Anuncio[] = [
  { texto: 'Bar de Joel', fondo: '#7a1f1f', color: '#fff4dc', acento: '#f2b53a', letra: 'italic 700 {}px Georgia, "Times New Roman", serif' },
  { texto: '4Enduransse', fondo: '#101418', color: '#ffffff', acento: '#25c2e8', letra: 'italic 900 {}px "Arial Black", "Helvetica Neue", Arial, sans-serif' },
  { texto: 'Mamajuana', fondo: '#1f5a34', color: '#ffe9b0', acento: '#e8662a', letra: '700 {}px Georgia, "Times New Roman", serif' },
  { texto: 'Nutrition Poower', fondo: '#f28c1a', color: '#1a1a1a', acento: '#ffffff', letra: '900 {}px "Arial Black", "Helvetica Neue", Arial, sans-serif' },
  // Pedido el 19-12, en dos renglones
  {
    texto: 'Paquillo,',
    linea2: 'tu cortador de jamón de confianza',
    fondo: '#5b1a14',
    color: '#fff3e0',
    acento: '#e3b04b',
    letra: 'italic 700 {}px Georgia, "Times New Roman", serif',
  },
];

/** Dibuja el anuncio en el rectángulo dado (la letra se ajusta al ancho). */
export function dibujarAnuncio(g: CanvasRenderingContext2D, a: Anuncio, x: number, y: number, w: number, h: number) {
  g.fillStyle = a.fondo;
  g.fillRect(x, y, w, h);
  g.fillStyle = a.acento;
  g.fillRect(x, y, w, h * 0.07);
  g.fillRect(x, y + h * 0.93, w, h * 0.07);
  // Cada renglón: lo más grande que quepa a lo ancho (sin pasar de `alto`)
  const renglon = (texto: string, alto: number, yy: number) => {
    let px = alto;
    g.font = a.letra.replace('{}', String(Math.round(px)));
    const ancho = g.measureText(texto).width;
    if (ancho > w * 0.9) px *= (w * 0.9) / ancho;
    g.font = a.letra.replace('{}', String(Math.round(px)));
    g.fillStyle = a.color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texto, x + w / 2, yy);
  };
  if (a.linea2) {
    renglon(a.texto, h * 0.42, y + h * 0.36);
    renglon(a.linea2, h * 0.24, y + h * 0.71);
  } else renglon(a.texto, h * 0.52, y + h * 0.52);
}
