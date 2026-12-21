import React from 'react';
import { BaseGameProps } from '../types';

/**
 * ---------------------------------------------------------------------------
 * REGLA DE ARQUITECTURA — SuperAging Game Registry
 * ---------------------------------------------------------------------------
 * Todos los juegos se cargan bajo demanda utilizando `React.lazy`.
 * Esto garantiza que la aplicación pueda escalar a 100+ juegos sin incrementar
 * el tamaño del bundle inicial y manteniendo la carga instantánea.
 *
 * Patrón obligatorio para cualquier juego nuevo:
 *
 * 'nuevo-juego': {
 *   component: React.lazy(() =>
 *     import('./nuevo-juego/NuevoJuego').then(m => ({ default: m.NuevoJuego }))
 *   ),
 * }
 *
 * ❌ NUNCA añadir imports estáticos de componentes de juego en la cabecera.
 * ---------------------------------------------------------------------------
 */

export type GameComponentType =
  | React.ComponentType<BaseGameProps>
  | React.LazyExoticComponent<React.ComponentType<BaseGameProps>>;

export interface GameRegistryEntry {
  component: GameComponentType;
}

export const GAME_REGISTRY: Record<string, GameRegistryEntry> = {
  'math-sums': {
    component: React.lazy(() =>
      import('./math-sums/MathGame').then(m => ({ default: m.MathGame }))
    ),
  },
  'neurorzer-car': {
    component: React.lazy(() =>
      import('./neurorzer-car/NeurorzerGame').then(m => ({ default: m.NeurorzerGame }))
    ),
  },
  'neurorzer-car-2': {
    component: React.lazy(() =>
      import('./neurorzer-car-2/NeuroRazer2Game').then(m => ({ default: m.NeuroRazer2Game }))
    ),
  },
  'neurorzer-car-3': {
    component: React.lazy(() =>
      import('./neurorzer-car-3/NeuroRazer3Game').then(m => ({ default: m.NeuroRazer3Game }))
    ),
  },
  'memory-cards': {
    component: React.lazy(() =>
      import('./memory-cards/MemoryGame').then(m => ({ default: m.MemoryGame }))
    ),
  },
  'word-search': {
    component: React.lazy(() =>
      import('./word-search/WordSearchGame').then(m => ({ default: m.WordSearchGame }))
    ),
  },
  'simon-sequence': {
    component: React.lazy(() =>
      import('./sequence-simon/SequenceGame').then(m => ({ default: m.SequenceGame }))
    ),
  },
  'precision-tap': {
    component: React.lazy(() =>
      import('./precision-tap/PrecisionTapGame').then(m => ({ default: m.PrecisionTapGame }))
    ),
  },
  'dual-focus': {
    component: React.lazy(() =>
      import('./dual-focus/DualFocusGame').then(m => ({ default: m.DualFocusGame }))
    ),
  },
  'el-tunel': {
    component: React.lazy(() =>
      import('./el-tunel/TunnelGame').then(m => ({ default: m.TunnelGame }))
    ),
  },
  'contenedores-magicos': {
    component: React.lazy(() =>
      import('./contenedores-magicos/MagicContainersGame').then(m => ({ default: m.MagicContainersGame }))
    ),
  },
  'dual-n-back': {
    component: React.lazy(() =>
      import('./dual-n-back/DualNBackGame').then(m => ({ default: m.DualNBackGame }))
    ),
  },
  'recoge-objetos': {
    component: React.lazy(() =>
      import('./recoge-objetos/RecogeObjetosGame').then(m => ({ default: m.RecogeObjetosGame }))
    ),
  },
  'recoge-numeros': {
    component: React.lazy(() =>
      import('./recoge-numeros/RecogeNumerosGame').then(m => ({ default: m.RecogeNumerosGame }))
    ),
  },
  'escape-laberinto': {
    component: React.lazy(() =>
      import('./escape-laberinto/EscapeLaberintoGame').then(m => ({ default: m.EscapeLaberintoGame }))
    ),
  },
  'simon-animales': {
    component: React.lazy(() =>
      import('./simon-animales/SimonAnimalesGame').then(m => ({ default: m.SimonAnimalesGame }))
    ),
  },
  'el-bombardero': {
    component: React.lazy(() =>
      import('./el-bombardero/BombarderoGame').then(m => ({ default: m.BombarderoGame }))
    ),
  },
  'salta-fuego': {
    component: React.lazy(() =>
      import('./salta-fuego/SaltaFuegoGame').then(m => ({ default: m.SaltaFuegoGame }))
    ),
  },
  'imagen-clonada': {
    component: React.lazy(() =>
      import('./imagen-clonada/ImagenClonadaGame').then(m => ({ default: m.ImagenClonadaGame }))
    ),
  },
  'simbolo-clonado': {
    component: React.lazy(() =>
      import('./simbolo-clonado/SimboloClonadoGame').then(m => ({ default: m.SimboloClonadoGame }))
    ),
  },
  'verdad-o-mentira': {
    component: React.lazy(() =>
      import('./verdad-o-mentira/VerdadMentiraGame').then(m => ({ default: m.VerdadMentiraGame }))
    ),
  },
  'globo-ascenso': {
    component: React.lazy(() =>
      import('./globo-ascenso/GloboAscensoGame').then(m => ({ default: m.GloboAscensoGame }))
    ),
  },
  'abuelo-volador': {
    component: React.lazy(() =>
      import('./abuelo-volador/AbueloVoladorGame').then(m => ({ default: m.AbueloVoladorGame }))
    ),
  },
  'el-clasificador': {
    component: React.lazy(() =>
      import('./el-clasificador/ElClasificadorGame').then(m => ({ default: m.ElClasificadorGame }))
    ),
  },
  'flexi-mente': {
    component: React.lazy(() =>
      import('./flexi-mente/FlexiMenteGame').then(m => ({ default: m.FlexiMenteGame }))
    ),
  },
  'atencion-fraccionada': {
    component: React.lazy(() =>
      import('./atencion-fraccionada/AtencionFraccionadaGame').then(m => ({ default: m.AtencionFraccionadaGame }))
    ),
  },
  'planificacion': {
    component: React.lazy(() =>
      import('./planificacion/PlanificacionGame').then(m => ({ default: m.PlanificacionGame }))
    ),
  },
  'conecta-puntos-letras': {
    component: React.lazy(() =>
      import('./conecta-puntos/ConectaPuntosGame').then(m => ({ default: m.ConectaPuntosGame }))
    ),
  },
  'stroop-colores': {
    component: React.lazy(() =>
      import('./stroop-colores/StroopGame').then(m => ({ default: m.StroopGame }))
    ),
  },
  'tele-tenis': {
    component: React.lazy(() =>
      import('./tele-tenis/TeleTenisGame').then(m => ({ default: m.TeleTenisGame }))
    ),
  },
  'rompe-paredes': {
    component: React.lazy(() =>
      import('./rompe-paredes/RompeParedesGame').then(m => ({ default: m.RompeParedesGame }))
    ),
  },
  'recoge-pastillas': {
    component: React.lazy(() =>
      import('./recoge-pastillas/RecogePastillasGame').then(m => ({ default: m.RecogePastillasGame }))
    ),
  },
  'escuadron-estelar': {
    component: React.lazy(() =>
      import('./escuadron-estelar/EscuadronEstelarGame').then(m => ({ default: m.EscuadronEstelarGame }))
    ),
  },
  'fotografo-barrio': {
    component: React.lazy(() =>
      import('./fotografo-barrio/FotografoBarrioGame').then(m => ({ default: m.FotografoBarrioGame }))
    ),
  },
  'dibuja-memoria': {
    component: React.lazy(() =>
      import('./dibuja-memoria/DibujaMemoriaGame').then(m => ({ default: m.DibujaMemoriaGame }))
    ),
  },
  'memoria-numeros': {
    component: React.lazy(() =>
      import('./memoria-numeros/MemoriaNumerosGame').then(m => ({ default: m.MemoriaNumerosGame }))
    ),
  },
  'bloques-espaciales': {
    component: React.lazy(() =>
      import('./bloques-espaciales/BloquesEspacialesGame').then(m => ({ default: m.BloquesEspacialesGame }))
    ),
  },
};

export function getGameComponent(gameId: string): GameComponentType | null {
  return GAME_REGISTRY[gameId]?.component || null;
}
