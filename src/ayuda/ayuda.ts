/**
 * Explicaciones de cada apartado: salen solas la primera vez que se entra y luego se vuelven a leer
 * con el botón ⓘ de la esquina. Lo ya visto se guarda en el navegador (`rodillos.ayudaVista`) y, con
 * cuenta, en `usuarios/{uid}/ayuda/{clave}` (hora en que se vio) para que no salga en cada aparato.
 */
import { useSyncExternalStore } from 'react';

export interface TextoAyuda {
  titulo: string;
  intro: string;
  puntos: string[];
}

export const AYUDAS = {
  inicio: {
    titulo: '🏠 Bienvenido a RideCrew',
    intro: 'Desde aquí empieza todo: conecta tu rodillo y elige cómo quieres rodar.',
    puntos: [
      '🚴🏃 Arriba, elige «Bici» o «Correr»: lo demás (aparatos, ropa y recorrido) cambia solo.',
      '🔌 Abajo, en «Dispositivos», conecta el rodillo o la cinta, el pulsómetro y los sensores por Bluetooth (en iPhone/iPad, con Bluefy).',
      '🏞️ «Rodar libre»: recorrido 3D en el que el rodillo se endurece en las subidas.',
      '📈 «Entrenamientos»: sesiones guiadas en ERG (el rodillo pone los vatios solo).',
      '👥 «Amigos rodando ahora»: únete a quien esté rodando, a su lado, siempre juntos o haciendo su mismo entreno.',
      '📅 «Calendario»: lo que has hecho cada día y lo que te toca. Si hoy tienes algo programado, sale arriba «Hoy te toca».',
      'ⓘ En cada pantalla tienes este botón para volver a leer la explicación.',
    ],
  },
  entrenamientos: {
    titulo: '📈 Entrenamientos',
    intro: 'Sesiones guiadas: el rodillo en modo ERG pone los vatios de cada bloque según tu FTP.',
    puntos: [
      'Elige una carpeta (Endurance, Sweet Spot, VO2Max…) y luego el entreno; verás la gráfica, la duración y el TSS.',
      'Pon bien tu FTP arriba: todos los vatios salen de él.',
      '«Compartidos»: entrenos que han creado otros ciclistas del grupo. «Tu semana con TriCoach»: los de tu entrenador.',
      'Al empezar, eliges circuito y ruedas en el 3D mientras el entreno marca los vatios.',
    ],
  },
  ficha: {
    titulo: '📋 Ficha del entreno',
    intro: 'Todo lo que vas a hacer antes de empezar.',
    puntos: [
      'La gráfica enseña cada bloque; la altura es el % de tu FTP.',
      'TSS = carga del entreno (100 = una hora a tope de tu FTP).',
      '✏️ «Modificar antes de empezar»: cambia duraciones, series, zonas o vatios solo para hoy (y, si quieres, guárdalo en tus entrenos).',
      'Puedes compartirlo con el grupo o guardarte una copia para cambiarlo en «Crea tus entrenamientos».',
    ],
  },
  crear: {
    titulo: '✏️ Crea tus entrenamientos',
    intro: 'Diseña tus propias sesiones; aparecen también en su categoría de «Entrenamientos» marcadas como «Mío».',
    puntos: [
      '«+ Nuevo entrenamiento»: por bloques (constante, rampa, series…). Junto a cada potencia, el desplegable de zonas (Z1-Z7) te dice el % y TUS vatios de cada zona.',
      '«✍️ Nuevo escribiendo (texto)»: escribe los pasos como «- 10m 65%» o «4x» para repetir. Lo más rápido.',
      'Importa archivos .zwo, .mrc o .erg de otras apps.',
      '«👥 Compartir» lo pone en «Compartidos» para todo el grupo.',
    ],
  },
  texto: {
    titulo: '✍️ Escribir un entreno',
    intro: 'Cada línea es un paso: duración y potencia. La gráfica se dibuja según escribes.',
    puntos: [
      '«- 10m 65%» = 10 minutos al 65 % del FTP. También vale «240w» o zonas «Z2».',
      '«- 10m 50-75%» = rampa que sube del 50 al 75 %.',
      '«4x» encima de unos pasos los repite 4 veces, hasta la siguiente línea en blanco.',
      'Las líneas sin duración son títulos. Abre «Cómo se escribe» para ver todos los ejemplos.',
    ],
  },
  calendario: {
    titulo: '📅 Calendario',
    intro: 'Tu entrenamiento día a día: lo que has hecho y lo que te toca.',
    puntos: [
      '✅ Sesiones hechas, con su duración y TSS. A la derecha, el total de cada semana.',
      'Toca un día para ver sus datos: vatios, pulso, km, TSS y el tiempo en cada zona.',
      '📌 Toca hoy o un día futuro y pulsa «+ Programar entreno» para planificar tu semana o tu mes.',
      'El día que toque, sale en el inicio «Hoy te toca» con el botón para empezar. Al hacerlo se marca ✅ solo.',
      '🗓️ Los entrenos de TriCoach salen también en su día.',
    ],
  },
  historial: {
    titulo: '🗂️ Historial',
    intro: 'Todas tus sesiones guardadas (también en la nube con tu cuenta).',
    puntos: [
      '«📊 Zonas»: tiempo exacto en cada zona de vatios y de pulso de esa sesión.',
      '«Descargar .fit» para subirla a TrainingPeaks, Garmin o intervals.icu con sus bloques.',
      '«Tu evolución»: tus mejores 5′, 20′ y 60′ y tu FTP mes a mes.',
    ],
  },
  tienda: {
    titulo: '🪙 Tienda de RideCoins',
    intro: 'Ganas RideCoins rodando: más cuanto más fuerte vas, con amigos y por completar entrenos.',
    puntos: [
      'Nutrición: geles y guayaba que suben tu velocidad virtual unos minutos.',
      'Material: bicis, ruedas y cascos más rápidos para el recorrido.',
      'Equipaciones para tu ciclista.',
    ],
  },
  rankings: {
    titulo: '🏆 Rankings',
    intro: 'Quién suma más en el grupo.',
    puntos: ['Kilómetros en bici y kilómetros corriendo, cada uno en su clasificación.', 'Horas, desnivel y sesiones de bici.', 'Récords de cada subida y tramo cronometrado de los circuitos.'],
  },
  resumenes: {
    titulo: '📊 Resúmenes',
    intro: 'Tu mes y tu año de un vistazo.',
    puntos: ['Totales, lo más destacado y comparación con el periodo anterior.', 'Puedes compartirlo como imagen.'],
  },
  circuitos: {
    titulo: '🗺️ Circuitos',
    intro: 'Elige dónde rodar. Cada circuito es una sala: allí te encuentras con los amigos.',
    puntos: [
      'Lago, Sierra, Ribera, Faro y el Velódromo.',
      'En los cruces puedes cambiar de circuito sin parar.',
      'Las grupetas (bots) ruedan a un % de tu FTP: se quitan con la casilla.',
    ],
  },
  avatar: {
    titulo: '🚴 Tu ciclista',
    intro: 'Cómo te ven los demás en el recorrido.',
    puntos: [
      'Colores, equipación, casco, bici y ruedas.',
      'La bici, las ruedas y el casco cambian tu velocidad (aerodinámica y peso).',
      'Para ver tu ropa de correr, elige «🏃 Correr» en el inicio. La ropa y las zapatillas solo cambian tu aspecto: vas a la velocidad de tu cinta.',
      'Lo que tiene 🔒 se compra con RideCoins.',
    ],
  },
  ajustes: {
    titulo: '⚙️ Ajustes',
    intro: 'Tus datos y cómo funciona la web en este aparato.',
    puntos: [
      'FTP, peso, edad, sexo y FC máxima: con ellos salen los vatios, las zonas y las calorías.',
      '«Vatios y cadencia»: de qué aparato se leen si tienes varios.',
      'Strava: sube tus sesiones sola al terminar.',
      'Pausa automática, gráficos del recorrido y créditos.',
    ],
  },
  cuenta: {
    titulo: '👤 Tu cuenta',
    intro: 'Con tu cuenta tienes lo mismo en el PC, el iPad y el móvil.',
    puntos: [
      'El historial, tus entrenos, el calendario y el perfil se guardan en la nube.',
      'Antes de cerrar sesión se comprueba que todo está subido.',
    ],
  },
  admin: {
    titulo: '🛡️ Administración',
    intro: 'Solo lo ves tú: las cuentas del grupo.',
    puntos: ['Altas nuevas, sesiones, Strava y RideCoins de cada uno.', 'Regalar RideCoins o borrar una cuenta.'],
  },
  recorrido: {
    titulo: '🚴 En el recorrido',
    intro: 'Pedalea y el ciclista avanza; las subidas se notan en el rodillo.',
    puntos: [
      '«Empezar» pone en marcha el crono y la grabación; «Terminar» la guarda (y la sube a Strava si lo tienes).',
      'Si haces un entreno, arriba ves el bloque de ahora y el siguiente; puedes saltar el calentamiento o un bloque.',
      '🤖 Bots: grupetas, acompañantes a tu ritmo o estrellas invitadas. 📻 Radio con DJ automático.',
      'Con amigos: chat, 🎙️ voz y quedadas (todos juntos o carrera libre). Detrás de otro, el rebufo te ahorra hasta un 30 %.',
      'En los cruces y en meta eliges si cambias de circuito; en ⛽☕🍺💆 puedes parar con tus RideCoins.',
    ],
  },
} satisfies Record<string, TextoAyuda>;

export type ClaveAyuda = keyof typeof AYUDAS;

const CLAVE = 'rodillos.ayudaVista';
type Fb = typeof import('../multijugador/firebase');

function leer(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) || '{}') ?? {};
  } catch {
    return {};
  }
}
let vistas = leer();
/** Hasta que no se junte con la nube (o pasen unos segundos) no se abre ninguna sola. */
let lista = false;
let nube: { fb: Fb; uid: string } | null = null;
const oyentes = new Set<() => void>();
let instantanea = { vistas, lista };
function avisar() {
  instantanea = { vistas, lista };
  oyentes.forEach((f) => f());
}
setTimeout(() => {
  if (!lista) {
    lista = true;
    avisar();
  }
}, 6000);

export function useAyudaVista() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    () => instantanea,
  );
}

export function marcarVista(clave: ClaveAyuda) {
  if (vistas[clave]) return;
  const t = Date.now();
  vistas = { ...vistas, [clave]: t };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(vistas));
  } catch {
    // sin almacenamiento
  }
  avisar();
  if (nube) void nube.fb.set(nube.fb.ref(nube.fb.db, `usuarios/${nube.uid}/ayuda/${clave}`), t).catch(() => {});
}

/** Junta lo visto aquí con lo visto en otros aparatos. */
export async function sincronizarAyuda(fb: Fb, uid: string) {
  try {
    const s = await fb.get(fb.ref(fb.db, `usuarios/${uid}/ayuda`));
    const deNube = (s.val() ?? {}) as Record<string, number>;
    const faltan: Record<string, number> = {};
    for (const [c, t] of Object.entries(vistas)) if (!deNube[c] && c in AYUDAS) faltan[`ayuda/${c}`] = t;
    vistas = { ...deNube, ...vistas };
    try {
      localStorage.setItem(CLAVE, JSON.stringify(vistas));
    } catch {
      // sin almacenamiento
    }
    nube = { fb, uid };
    if (Object.keys(faltan).length) await fb.update(fb.ref(fb.db, `usuarios/${uid}`), faltan);
  } finally {
    lista = true;
    avisar();
  }
}

export function desactivarNubeAyuda() {
  nube = null;
}
