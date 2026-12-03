/**
 * Qué gráficos usa el recorrido: los clásicos (los de siempre) o los nuevos (Taller 3D, en pruebas).
 * Se elige en Ajustes y se recuerda en este navegador. También se puede forzar con ?grafico=nuevo o
 * ?grafico=clasico en la dirección (y queda guardado).
 */
export type Graficos = 'clasicos' | 'nuevos';

const CLAVE = 'rodillos.graficos';

export function cargarGraficos(): Graficos {
  try {
    const pedido = new URLSearchParams(location.search).get('grafico');
    if (pedido === 'nuevo' || pedido === 'nuevos') {
      guardarGraficos('nuevos');
      return 'nuevos';
    }
    if (pedido === 'clasico' || pedido === 'clasicos') {
      guardarGraficos('clasicos');
      return 'clasicos';
    }
    return localStorage.getItem(CLAVE) === 'nuevos' ? 'nuevos' : 'clasicos';
  } catch {
    return 'clasicos';
  }
}

export function guardarGraficos(g: Graficos) {
  try {
    localStorage.setItem(CLAVE, g);
  } catch {
    // sin almacenamiento: solo dura esta sesión
  }
}
