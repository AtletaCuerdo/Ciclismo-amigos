/**
 * El vestuario de los gráficos nuevos dentro de la web: se abre a pantalla completa desde «Tu ciclista»,
 * con su propio motor gráfico (se libera al cerrarlo). Las compras van por la tienda de RideCoins de la web.
 */
import * as THREE from 'three';
import './vestuario.css';
import type { Avatar as AvatarWeb } from '../recorrido/avatar';
import { prepararImagenes, prepararTexturas } from './archivos';
import { precargarMallas } from './ciclista/cacheMallas';
import { cargarPlantillasHumanas } from './ciclista/ciclistaHumano';
import { cargarLogos } from './ciclista/equipaciones';
import { aLaWeb, deLaWeb } from './ciclista/avatar';
import { Vestuario, type TiendaVestuario } from './vestuario';

const esIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

export interface OpcionesVestuario {
  avatar: AvatarWeb;
  /** Nombre que se dibuja en la equipación. */
  nombre: string;
  tienda: TiendaVestuario;
  /** Pestaña con la que se abre («correr» si está en modo correr). */
  pestana?: string;
  /** «Usar este ciclista». */
  alUsar: (a: AvatarWeb) => void;
  /** Se ha cerrado (con o sin cambios). */
  alCerrar: () => void;
}

/** Abre el vestuario; devuelve la función que lo quita (por si se sale de la pantalla con él abierto). */
export function abrirVestuario(o: OpcionesVestuario): () => void {
  const capa = document.createElement('div');
  Object.assign(capa.style, { position: 'fixed', inset: '0', zIndex: '1000', background: '#a5a39c', touchAction: 'none' });
  const aviso = document.createElement('div');
  Object.assign(aviso.style, {
    position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', color: '#26304a', font: '600 18px system-ui, sans-serif',
  });
  aviso.textContent = 'Preparando el vestuario…';
  capa.appendChild(aviso);
  document.body.appendChild(capa);
  const ios = esIos();
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { position: 'absolute', left: '0', top: '0', display: 'block' });
  capa.insertBefore(renderer.domElement, aviso);
  let vestuario: Vestuario | null = null;
  let quitado = false;
  const quitar = () => {
    if (quitado) return;
    quitado = true;
    vestuario?.destruir();
    document.body.classList.remove('en-vestuario');
    renderer.dispose();
    renderer.forceContextLoss();
    capa.remove();
    o.alCerrar();
  };
  void (async () => {
    try {
      prepararTexturas(renderer);
      await prepararImagenes();
      await Promise.all([precargarMallas(), cargarPlantillasHumanas(), cargarLogos()]);
      if (quitado) return;
      vestuario = new Vestuario(renderer, ios);
      vestuario.tienda = o.tienda;
      if (o.pestana) {
        vestuario.pestana = o.pestana;
        vestuario.correrPrimero = o.pestana === 'correr';
      }
      await vestuario.abrir(
        deLaWeb(o.avatar),
        o.nombre,
        () => aviso.remove(),
        (a) => {
          if (a) o.alUsar(aLaWeb(a));
          quitar();
        },
      );
    } catch (e) {
      console.error('No se pudo abrir el vestuario', e);
      aviso.textContent = 'No se ha podido abrir el vestuario.';
      setTimeout(quitar, 2500);
    }
  })();
  return quitar;
}
