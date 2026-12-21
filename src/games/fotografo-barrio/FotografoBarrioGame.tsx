import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Pause,
  HelpCircle,
  ShieldCheck,
  Volume2,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { BaseGameProps, Language } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

// ---------------------------------------------------------------------------
// Espacio virtual de juego HORIZONTAL (960 x 540). El lienzo escala de forma
// responsiva. La cámara de fotos sustituye al punto de mira: se apunta, se
// encuadra y se dispara para retratar a los vecinos.
// ---------------------------------------------------------------------------
const VW = 960;
const VH = 540;
const EDGE_MARGIN = 62; // zona del borde que arrastra el escenario
const PAN_SPEED = 470; // unidades de mundo por segundo
const RELOAD_TIME = 0.9;

interface LevelConfig {
  screensX: number; // ancho del barrio en pantallas
  screensY: number; // alto del barrio en pantallas
  photos: number; // encargos a completar
  film: number; // fotos por carrete
}

const LEVELS: Record<Level, LevelConfig> = {
  1: { screensX: 2, screensY: 1, photos: 6, film: 6 },
  2: { screensX: 3, screensY: 2, photos: 8, film: 6 },
  3: { screensX: 4, screensY: 2, photos: 10, film: 5 },
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------------------
// Textos de la interfaz (ES / EN / FR)
// ---------------------------------------------------------------------------
interface Strings {
  category: string;
  setupIntro: string;
  levelNames: [string, string, string];
  levelDescs: [string, string, string];
  levelTags: [string, string, string];
  start: string;
  score: string;
  film: string;
  photoOf: string;
  findPerson: string;
  hintAway: string;
  noFilm: string;
  reloading: string;
  filmLoaded: string;
  wrongPerson: string;
  goodPhoto: string;
  thanks: string;
  allDone: string;
  paused: string;
  pausedDesc: string;
  resume: string;
  exitSetup: string;
  backToMenu: string;
  playAgain: string;
  changeLevel: string;
  helpTitle: string;
  helpLines: string[];
  voice: string;
  touchHint: string;
  keysHint: string;
  panLeft: string;
  panRight: string;
  panUp: string;
  panDown: string;
  shoot: string;
  wrongShots: string;
  resultWin: string;
  resultWinDesc: string;
  photoLabel: string;
}

const STRINGS: Record<Language, Strings> = {
  es: {
    category: 'Categoría: Habilidad',
    setupIntro:
      'Eres el fotógrafo del barrio. Recorre las calles con el encuadre de tu cámara y hazle una foto a la persona que te piden. Si no la ves, una mano te indicará hacia dónde está.',
    levelNames: ['Paseo corto', 'Barrio amplio', 'Todo el vecindario'],
    levelDescs: [
      'Barrio de dos pantallas de ancho y una de alto. Pocos encargos y sin perder de vista a nadie.',
      'Barrio de tres pantallas de ancho y dos de alto: hay que subir y bajar, además de ir de lado.',
      'Barrio de cuatro pantallas de ancho y dos de alto. El más grande de todos para los más observadores.',
    ],
    levelTags: [
      'Ideal para empezar',
      'Aparece el scroll vertical',
      'El reto más grande',
    ],
    start: 'COMENZAR PARTIDA',
    score: 'Puntos',
    film: 'Carrete',
    photoOf: 'Foto {n} de {t}',
    findPerson: 'Búscala por el barrio y hazle una foto',
    hintAway: '¡Está por aquí!',
    noFilm: '¡Sin carrete! Pulsa el carrete',
    reloading: 'Cargando carrete...',
    filmLoaded: 'Carrete cargado',
    wrongPerson: 'No era esa persona',
    goodPhoto: '¡Buena foto!',
    thanks: '¡Gracias!',
    allDone: '¡Álbum completado!',
    paused: 'Juego Pausado',
    pausedDesc: 'Tómate tu tiempo. Cuando estés listo pulsa Reanudar.',
    resume: 'Reanudar Partida',
    exitSetup: 'Salir a la Configuración',
    backToMenu: 'Modo Lúdico',
    playAgain: 'Jugar Otra Vez',
    changeLevel: 'Cambiar Recorrido',
    helpTitle: 'Cómo se juega a El Fotógrafo del Barrio',
    helpLines: [
      'Apunta con la cámara: mueve el ratón o el dedo por la pantalla. El encuadre amarillo marca dónde vas a disparar.',
      'Haz la foto: pulsa con el ratón, toca la pantalla o usa la barra espaciadora.',
      'Encargo: en la esquina superior izquierda verás el retrato de la persona que debes fotografiar.',
      'Busca por el barrio: si la persona no está a la vista, una mano con el dedo te indicará hacia dónde está.',
      'Desplázate: lleva el encuadre al borde de la pantalla (o usa las flechas y los botones) para moverte por el barrio.',
      'Carrete: cada cierto número de fotos se agota. Cuando aparezca el carrete brillando, púlsalo para recargar.',
      'No hay prisa: las personas te esperan todo el tiempo que necesites.',
    ],
    voice:
      'Eres el fotógrafo del barrio. Mueve la cámara con el ratón o el dedo y pulsa para hacer la foto. Arriba a la izquierda aparece el retrato de la persona que te piden: búscala por el barrio. Si no la ves, una mano te indicará hacia dónde está. Cuando se acabe el carrete, pulsa el carrete brillante para cargar otro.',
    touchHint: 'Táctil: desliza el dedo para apuntar y toca para disparar',
    keysHint: 'Teclado: Flechas ← → ↑ ↓ para desplazarte · Espacio para la foto',
    panLeft: 'IZQ.',
    panRight: 'DER.',
    panUp: 'SUBIR',
    panDown: 'BAJAR',
    shoot: 'FOTO',
    wrongShots: 'Fotos fallidas',
    resultWin: '¡Álbum completado!',
    resultWinDesc: 'Has retratado a todos los vecinos que te pedían. ¡Buen ojo de fotógrafo!',
    photoLabel: 'ENCARGO',
  },
  en: {
    category: 'Category: Skill',
    setupIntro:
      'You are the neighbourhood photographer. Walk the streets with your camera viewfinder and photograph the person you are asked for. If you cannot see them, a hand will point the way.',
    levelNames: ['Short stroll', 'Wide neighbourhood', 'The whole district'],
    levelDescs: [
      'A neighbourhood two screens wide and one screen tall. Few requests and everyone in sight.',
      'A neighbourhood three screens wide and two screens tall: you must go up and down as well as sideways.',
      'A neighbourhood four screens wide and two screens tall. The biggest one, for keen observers.',
    ],
    levelTags: ['Great to start', 'Vertical scrolling appears', 'The biggest challenge'],
    start: 'START GAME',
    score: 'Score',
    film: 'Film',
    photoOf: 'Photo {n} of {t}',
    findPerson: 'Find them around the neighbourhood and take a photo',
    hintAway: 'They are over here!',
    noFilm: 'No film left! Press the film',
    reloading: 'Loading film...',
    filmLoaded: 'Film loaded',
    wrongPerson: 'That was not the right person',
    goodPhoto: 'Nice photo!',
    thanks: 'Thank you!',
    allDone: 'Album complete!',
    paused: 'Game Paused',
    pausedDesc: 'Take your time. Press Resume when you are ready.',
    resume: 'Resume Game',
    exitSetup: 'Back to Settings',
    backToMenu: 'Play Mode',
    playAgain: 'Play Again',
    changeLevel: 'Change Route',
    helpTitle: 'How to play The Neighbourhood Photographer',
    helpLines: [
      'Aim with the camera: move the mouse or your finger across the screen. The yellow frame shows where you will shoot.',
      'Take the photo: click with the mouse, tap the screen or press the space bar.',
      'Request: the top-left corner shows the portrait of the person you must photograph.',
      'Search the neighbourhood: if the person is not in sight, a pointing hand will show you the way.',
      'Move around: push the frame to the edge of the screen (or use the arrow keys and buttons) to walk the neighbourhood.',
      'Film: it runs out after several photos. When the film glows, press it to reload.',
      'There is no rush: people will wait for you as long as you need.',
    ],
    voice:
      'You are the neighbourhood photographer. Move the camera with the mouse or your finger and press to take the photo. The top-left corner shows the portrait of the person you are asked for: find them around the neighbourhood. If you cannot see them, a hand will point the way. When the film runs out, press the glowing film to load another one.',
    touchHint: 'Touch: drag your finger to aim and tap to shoot',
    keysHint: 'Keyboard: Arrow keys ← → ↑ ↓ to move · Space to take the photo',
    panLeft: 'LEFT',
    panRight: 'RIGHT',
    panUp: 'UP',
    panDown: 'DOWN',
    shoot: 'SHOOT',
    wrongShots: 'Missed photos',
    resultWin: 'Album complete!',
    resultWinDesc: 'You photographed every neighbour you were asked for. A real photographer\u2019s eye!',
    photoLabel: 'REQUEST',
  },
  fr: {
    category: 'Catégorie : Adresse',
    setupIntro:
      'Vous êtes le photographe du quartier. Parcourez les rues avec le viseur de votre appareil et photographiez la personne demandée. Si vous ne la voyez pas, une main vous indiquera la direction.',
    levelNames: ['Petite balade', 'Quartier étendu', 'Tout le voisinage'],
    levelDescs: [
      'Un quartier de deux écrans de large et un de haut. Peu de demandes et tout le monde en vue.',
      'Un quartier de trois écrans de large et deux de haut : il faut monter et descendre, en plus d\u2019aller sur les côtés.',
      'Un quartier de quatre écrans de large et deux de haut. Le plus grand de tous, pour les observateurs.',
    ],
    levelTags: ['Idéal pour débuter', 'Le défilement vertical apparaît', 'Le plus grand défi'],
    start: 'COMMENCER LA PARTIE',
    score: 'Points',
    film: 'Pellicule',
    photoOf: 'Photo {n} sur {t}',
    findPerson: 'Cherchez-la dans le quartier et prenez la photo',
    hintAway: 'Elle est par ici !',
    noFilm: 'Plus de pellicule ! Appuyez dessus',
    reloading: 'Chargement de la pellicule...',
    filmLoaded: 'Pellicule chargée',
    wrongPerson: 'Ce n\u2019était pas la bonne personne',
    goodPhoto: 'Belle photo !',
    thanks: 'Merci !',
    allDone: 'Album terminé !',
    paused: 'Jeu en Pause',
    pausedDesc: 'Prenez votre temps. Appuyez sur Reprendre quand vous êtes prêt.',
    resume: 'Reprendre la Partie',
    exitSetup: 'Retour aux Réglages',
    backToMenu: 'Mode Jeu',
    playAgain: 'Rejouer',
    changeLevel: 'Changer de Parcours',
    helpTitle: 'Comment jouer à Le Photographe du Quartier',
    helpLines: [
      'Visez avec l\u2019appareil : déplacez la souris ou le doigt sur l\u2019écran. Le cadre jaune indique où vous allez déclencher.',
      'Prenez la photo : cliquez avec la souris, touchez l\u2019écran ou appuyez sur la barre d\u2019espace.',
      'Demande : en haut à gauche s\u2019affiche le portrait de la personne à photographier.',
      'Cherchez dans le quartier : si la personne n\u2019est pas visible, une main avec un doigt vous indiquera le chemin.',
      'Déplacez-vous : poussez le cadre vers le bord de l\u2019écran (ou utilisez les flèches et les boutons) pour parcourir le quartier.',
      'Pellicule : elle s\u2019épuise après plusieurs photos. Quand elle brille, appuyez dessus pour la recharger.',
      'Aucune urgence : les personnes vous attendent aussi longtemps que nécessaire.',
    ],
    voice:
      'Vous êtes le photographe du quartier. Déplacez l\u2019appareil avec la souris ou le doigt et appuyez pour prendre la photo. En haut à gauche s\u2019affiche le portrait de la personne demandée : cherchez-la dans le quartier. Si vous ne la voyez pas, une main vous indiquera le chemin. Quand la pellicule est finie, appuyez sur la pellicule brillante pour en charger une autre.',
    touchHint: 'Tactile : glissez le doigt pour viser et touchez pour déclencher',
    keysHint: 'Clavier : Flèches ← → ↑ ↓ pour se déplacer · Espace pour la photo',
    panLeft: 'GAUCHE',
    panRight: 'DROITE',
    panUp: 'HAUT',
    panDown: 'BAS',
    shoot: 'PHOTO',
    wrongShots: 'Photos ratées',
    resultWin: 'Album terminé !',
    resultWinDesc: 'Vous avez photographié tous les voisins demandés. Quel \u0153il de photographe !',
    photoLabel: 'DEMANDE',
  },
};

// ---------------------------------------------------------------------------
// Generador pseudoaleatorio con semilla: el barrio es siempre el mismo.
// ---------------------------------------------------------------------------
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Modelo del escenario
// ---------------------------------------------------------------------------
interface Win {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Struct {
  kind: 'house' | 'building' | 'fence' | 'tree';
  x: number;
  y: number;
  w: number;
  h: number;
  colorIdx: number;
  windows: Win[];
  dim: boolean;
}

interface Appearance {
  skin: string;
  hairColor: string;
  hairStyle: 'short' | 'bald' | 'curly' | 'bun' | 'long';
  hat: 'none' | 'cap' | 'hat' | 'beret';
  glasses: boolean;
  mustache: boolean;
  beard: boolean;
  shirt: string;
}

interface Person {
  id: number;
  win: Win;
  app: Appearance;
  back: boolean;
  taken: boolean;
  fade: number;
  shake: number;
}

interface World {
  worldW: number;
  worldH: number;
  front: Struct[];
  back: Struct[];
  people: Person[];
  hillBase: number;
}

const HOUSE_COLORS = ['#f7ddca', '#efe0c0', '#d6e8d8', '#ecd9ec', '#f7e6c8', '#dbe7f3'];
const ROOF_COLORS = ['#8d4b3b', '#a8563f', '#6b4a3a', '#7a5b4a', '#93553f'];
const BUILDING_COLORS = ['#cdd4db', '#dcd3c4', '#c3cdc3', '#d2c6cc'];
const SKINS = ['#f6d3b3', '#eec39a', '#d9a97c', '#c98d63', '#a9764f'];
const HAIRS = ['#2b2b2b', '#5b3a29', '#8a5a2b', '#b9b9b9', '#e8e2d8', '#b23a3a'];
const SHIRTS = ['#ef476f', '#118ab2', '#06d6a0', '#ffd166', '#8338ec', '#3a86ff', '#f78c6b'];

function makeHouse(rng: () => number, x: number, y: number, w: number, h: number): Struct {
  const winW = 62;
  const winH = 55;
  const windows: Win[] = [
    { x: x + w * 0.14, y: y + h * 0.44, w: winW, h: winH },
    { x: x + w * 0.62, y: y + h * 0.44, w: winW, h: winH },
    { x: x + w * 0.62, y: y + h * 0.72, w: winW, h: winH },
  ];
  return { kind: 'house', x, y, w, h, colorIdx: Math.floor(rng() * HOUSE_COLORS.length), windows, dim: false };
}

function makeBuilding(rng: () => number, x: number, y: number, w: number, h: number, dim: boolean): Struct {
  const winW = 58;
  const winH = 53;
  const cols = 3;
  const padX = 24;
  const usable = w - padX * 2;
  const stepX = usable / cols;
  const windows: Win[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + padX + stepX * (c + 0.5);
      windows.push({ x: cx - winW / 2, y: y + 58 + r * 96, w: winW, h: winH });
    }
  }
  return {
    kind: 'building',
    x,
    y,
    w,
    h,
    colorIdx: Math.floor(rng() * BUILDING_COLORS.length),
    windows,
    dim,
  };
}

function makeTree(rng: () => number, x: number, baseY: number, dim: boolean): Struct {
  const h = 128 + rng() * 42;
  return { kind: 'tree', x, y: baseY - h, w: 92, h, colorIdx: Math.floor(rng() * 3), windows: [], dim };
}

function pickSpread(arr: Win[], n: number): Win[] {
  if (arr.length === 0 || n <= 0) return [];
  const count = Math.min(n, arr.length);
  const out: Win[] = [];
  const step = arr.length / count;
  for (let k = 0; k < count; k++) {
    out.push(arr[Math.min(arr.length - 1, Math.floor(k * step + step * 0.5))]);
  }
  return out;
}

function makeAppearance(rng: () => number): Appearance {
  const hairStyles: Appearance['hairStyle'][] = ['short', 'short', 'bald', 'curly', 'bun', 'long'];
  const hats: Appearance['hat'][] = ['none', 'none', 'none', 'cap', 'hat', 'beret'];
  return {
    skin: SKINS[Math.floor(rng() * SKINS.length)],
    hairColor: HAIRS[Math.floor(rng() * HAIRS.length)],
    hairStyle: hairStyles[Math.floor(rng() * hairStyles.length)],
    hat: hats[Math.floor(rng() * hats.length)],
    glasses: rng() < 0.32,
    mustache: rng() < 0.3,
    beard: rng() < 0.22,
    shirt: SHIRTS[Math.floor(rng() * SHIRTS.length)],
  };
}

function buildWorld(screensX: number, screensY: number, photos: number): World {
  const worldW = VW * screensX;
  const worldH = VH * screensY;
  const rng = mulberry32(20260101 + screensX * 31 + screensY * 17);
  const front: Struct[] = [];
  const back: Struct[] = [];
  const frontBase = worldH - 74;

  // Fila delantera: casas unifamiliares -> verja -> edificio (se repite el ciclo)
  let x = 24;
  let i = 0;
  while (x < worldW - 40) {
    const phase = i % 3;
    if (phase === 0) {
      for (let k = 0; k < 2; k++) {
        const w = 176;
        const h = 196 + rng() * 34;
        front.push(makeHouse(rng, x, frontBase - h, w, h));
        x += w + 26;
      }
      x += 18;
    } else if (phase === 1) {
      const w = 186;
      front.push({ kind: 'fence', x, y: frontBase - 104, w, h: 104, colorIdx: 0, windows: [], dim: false });
      x += w + 22;
      if (rng() < 0.7) {
        front.push(makeTree(rng, x, frontBase, false));
        x += 96;
      }
    } else {
      const w = 238;
      const h = 296 + rng() * 40;
      front.push(makeBuilding(rng, x, frontBase - h, w, h, false));
      x += w + 44;
    }
    i++;
  }

  // Fila trasera (solo en los recorridos con scroll vertical)
  let hillBase = frontBase - 20;
  if (screensY >= 2) {
    const backBase = VH + 168;
    hillBase = backBase - 20;
    let bx = 40;
    while (bx < worldW - 40) {
      const w = 206 + rng() * 74;
      const h = 262 + rng() * 96;
      back.push(makeBuilding(rng, bx, backBase - h, w, h, true));
      bx += w + 24;
    }
  }

  // Personas repartidas por las ventanas del barrio
  const frontWins = front.flatMap(s => s.windows);
  const backWins = back.flatMap(s => s.windows);
  const wanted = photos + 8;
  let backCount = 0;
  let frontCount = Math.min(frontWins.length, wanted);
  if (backWins.length > 0) {
    backCount = Math.min(backWins.length, Math.max(1, Math.round(wanted * 0.4)));
    frontCount = Math.min(frontWins.length, Math.max(1, wanted - backCount));
  }
  const chosen: { win: Win; back: boolean }[] = [
    ...pickSpread(frontWins, frontCount).map(w => ({ win: w, back: false })),
    ...pickSpread(backWins, backCount).map(w => ({ win: w, back: true })),
  ];

  const people: Person[] = chosen.map((c, idx) => ({
    id: idx,
    win: c.win,
    app: makeAppearance(rng),
    back: c.back,
    taken: false,
    fade: 1,
    shake: 0,
  }));

  return { worldW, worldH, front, back, people, hillBase };
}

// ---------------------------------------------------------------------------
// Dibujo del escenario
// ---------------------------------------------------------------------------
function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y - 8 * s, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 52 * s, y, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y + 10 * s, 22 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawStruct(ctx: CanvasRenderingContext2D, s: Struct, time: number) {
  const dim = s.dim;
  ctx.globalAlpha = dim ? 0.78 : 1;

  if (s.kind === 'house') {
    const bodyTop = s.y + s.h * 0.3;
    // Tejado a dos aguas
    ctx.fillStyle = ROOF_COLORS[s.colorIdx % ROOF_COLORS.length];
    ctx.beginPath();
    ctx.moveTo(s.x - 12, bodyTop + 6);
    ctx.lineTo(s.x + s.w / 2, s.y);
    ctx.lineTo(s.x + s.w + 12, bodyTop + 6);
    ctx.closePath();
    ctx.fill();
    // Cuerpo
    ctx.fillStyle = HOUSE_COLORS[s.colorIdx % HOUSE_COLORS.length];
    ctx.fillRect(s.x, bodyTop, s.w, s.h - (bodyTop - s.y));
    // Zócalo
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(s.x, s.y + s.h - 10, s.w, 10);
    // Puerta
    ctx.fillStyle = '#7c4a32';
    ctx.beginPath();
    ctx.roundRect(s.x + s.w * 0.13, s.y + s.h - 62, 44, 62, [6, 6, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(s.x + s.w * 0.13 + 36, s.y + s.h - 32, 3, 0, Math.PI * 2);
    ctx.fill();
    // Chimenea
    ctx.fillStyle = '#9a5a45';
    ctx.fillRect(s.x + s.w * 0.72, s.y - 14, 18, 34);
  } else if (s.kind === 'building') {
    // Remate plano
    ctx.fillStyle = '#8b939c';
    ctx.fillRect(s.x - 8, s.y - 10, s.w + 16, 16);
    // Cuerpo
    ctx.fillStyle = BUILDING_COLORS[s.colorIdx % BUILDING_COLORS.length];
    ctx.fillRect(s.x, s.y, s.w, s.h);
    // Franja de planta
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(s.x, s.y + s.h * 0.5, s.w, 6);
    // Portal
    ctx.fillStyle = '#5b6470';
    ctx.beginPath();
    ctx.roundRect(s.x + s.w / 2 - 34, s.y + s.h - 74, 68, 74, [8, 8, 0, 0]);
    ctx.fill();
    // Zócalo
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(s.x, s.y + s.h - 12, s.w, 12);
  } else if (s.kind === 'fence') {
    const rail = '#efe7d6';
    const dark = '#c9bfa8';
    // Setos tras la verja
    ctx.fillStyle = dim ? '#4e7a52' : '#5d9a60';
    for (let bx = s.x + 12; bx < s.x + s.w - 6; bx += 34) {
      ctx.beginPath();
      ctx.arc(bx, s.y + 34, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    // Barrotes
    ctx.fillStyle = dark;
    ctx.fillRect(s.x, s.y + 18, s.w, 9);
    ctx.fillStyle = rail;
    ctx.fillRect(s.x, s.y - 4, s.w, 10);
    for (let bx = s.x + 6; bx < s.x + s.w - 4; bx += 17) {
      ctx.fillRect(bx, s.y - 2, 6, s.h);
    }
    ctx.fillRect(s.x, s.y + 16, s.w, 8);
    // Postes gruesos
    ctx.fillStyle = dark;
    ctx.fillRect(s.x - 4, s.y - 12, 12, s.h + 12);
    ctx.fillRect(s.x + s.w - 8, s.y - 12, 12, s.h + 12);
    ctx.fillStyle = '#b7ac93';
    ctx.beginPath();
    ctx.arc(s.x + 2, s.y - 14, 8, 0, Math.PI * 2);
    ctx.arc(s.x + s.w - 2, s.y - 14, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Árbol
    ctx.fillStyle = '#8a5a3b';
    ctx.fillRect(s.x + s.w / 2 - 8, s.y + s.h * 0.55, 16, s.h * 0.45);
    const greens = ['#5d9a60', '#4e8a55'];
    ctx.fillStyle = greens[s.colorIdx % greens.length];
    const cxx = s.x + s.w / 2;
    const cyy = s.y + s.h * 0.34;
    const sway = Math.sin(time * 1.2 + s.x) * 2;
    ctx.beginPath();
    ctx.arc(cxx + sway, cyy, 42, 0, Math.PI * 2);
    ctx.arc(cxx - 26 + sway, cyy + 16, 30, 0, Math.PI * 2);
    ctx.arc(cxx + 26 + sway, cyy + 16, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWindowGlass(ctx: CanvasRenderingContext2D, w: Win, dim: boolean) {
  const g = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
  g.addColorStop(0, dim ? '#4d6b7d' : '#5f8299');
  g.addColorStop(0.5, dim ? '#3a5464' : '#42647a');
  g.addColorStop(1, dim ? '#5c7c90' : '#7292a7');
  ctx.fillStyle = g;
  ctx.fillRect(w.x, w.y, w.w, w.h);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(w.x + 2, w.y + w.h - 2);
  ctx.lineTo(w.x + w.w * 0.55, w.y + 2);
  ctx.lineTo(w.x + w.w * 0.8, w.y + 2);
  ctx.lineTo(w.x + w.w * 0.28, w.y + w.h - 2);
  ctx.closePath();
  ctx.fill();
}

function drawWindowFrame(ctx: CanvasRenderingContext2D, w: Win, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w.x + w.w / 2, w.y + 2);
  ctx.lineTo(w.x + w.w / 2, w.y + w.h - 2);
  ctx.moveTo(w.x + 2, w.y + w.h / 2);
  ctx.lineTo(w.x + w.w - 2, w.y + w.h / 2);
  ctx.stroke();
  // Alféizar
  ctx.fillStyle = color;
  ctx.fillRect(w.x - 5, w.y + w.h - 2, w.w + 10, 6);
}

// ---------------------------------------------------------------------------
// Retrato de un vecino (misma función para la ventana y para la ficha)
// ---------------------------------------------------------------------------
function drawPerson(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, app: Appearance) {
  const headR = 12 * s;
  const headCy = cy - 5 * s;

  // Torso
  ctx.fillStyle = app.shirt;
  ctx.beginPath();
  ctx.moveTo(cx - 22 * s, cy + 24 * s);
  ctx.quadraticCurveTo(cx - 22 * s, cy + 5 * s, cx, cy + 5 * s);
  ctx.quadraticCurveTo(cx + 22 * s, cy + 5 * s, cx + 22 * s, cy + 24 * s);
  ctx.closePath();
  ctx.fill();

  // Cuello
  ctx.fillStyle = app.skin;
  ctx.fillRect(cx - 4.5 * s, headCy + headR * 0.55, 9 * s, 8 * s);

  // Cabeza
  ctx.fillStyle = app.skin;
  ctx.beginPath();
  ctx.arc(cx, headCy, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - headR, headCy, 2.6 * s, 0, Math.PI * 2);
  ctx.arc(cx + headR, headCy, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();

  // Pelo
  ctx.fillStyle = app.hairColor;
  if (app.hairStyle === 'bald') {
    ctx.beginPath();
    ctx.arc(cx - headR * 0.86, headCy + 2 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.arc(cx + headR * 0.86, headCy + 2 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(cx - 3 * s, headCy - 5 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (app.hairStyle === 'short') {
    ctx.beginPath();
    ctx.arc(cx, headCy, headR, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
  } else if (app.hairStyle === 'curly') {
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * headR * 0.42, headCy - headR * 0.68, headR * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (app.hairStyle === 'bun') {
    ctx.beginPath();
    ctx.arc(cx, headCy, headR, Math.PI * 1.0, Math.PI * 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, headCy - headR * 1.06, headR * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, headCy, headR, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - headR * 0.95, headCy + headR * 0.6, headR * 0.42, headR * 0.95, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + headR * 0.95, headCy + headR * 0.6, headR * 0.42, headR * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ojos
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx - 4.2 * s, headCy - 1 * s, 2.9 * s, 3.3 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 4.2 * s, headCy - 1 * s, 2.9 * s, 3.3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(cx - 4.2 * s, headCy - 1 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.arc(cx + 4.2 * s, headCy - 1 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.fill();

  // Cejas
  ctx.strokeStyle = app.hairColor;
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 6.4 * s, headCy - 5.6 * s);
  ctx.lineTo(cx - 2 * s, headCy - 6.4 * s);
  ctx.moveTo(cx + 6.4 * s, headCy - 5.6 * s);
  ctx.lineTo(cx + 2 * s, headCy - 6.4 * s);
  ctx.stroke();

  // Nariz
  ctx.strokeStyle = 'rgba(140,86,60,0.75)';
  ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.beginPath();
  ctx.moveTo(cx, headCy + 1 * s);
  ctx.lineTo(cx + 1.2 * s, headCy + 3.4 * s);
  ctx.stroke();

  // Sonrisa
  ctx.strokeStyle = '#8c4a37';
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.beginPath();
  ctx.arc(cx, headCy + 3.6 * s, 4.4 * s, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // Gafas
  if (app.glasses) {
    ctx.strokeStyle = '#2f3640';
    ctx.lineWidth = Math.max(1, 1.4 * s);
    ctx.beginPath();
    ctx.arc(cx - 4.6 * s, headCy - 1 * s, 4.6 * s, 0, Math.PI * 2);
    ctx.arc(cx + 4.6 * s, headCy - 1 * s, 4.6 * s, 0, Math.PI * 2);
    ctx.moveTo(cx, headCy - 1 * s);
    ctx.lineTo(cx, headCy - 1 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 0.4 * s, headCy - 1 * s);
    ctx.lineTo(cx + 0.4 * s, headCy - 1 * s);
    ctx.moveTo(cx - 9.2 * s, headCy - 1.6 * s);
    ctx.lineTo(cx - headR - 1 * s, headCy - 3 * s);
    ctx.moveTo(cx + 9.2 * s, headCy - 1.6 * s);
    ctx.lineTo(cx + headR + 1 * s, headCy - 3 * s);
    ctx.stroke();
  }

  // Bigote
  if (app.mustache) {
    ctx.fillStyle = app.hairColor;
    ctx.beginPath();
    ctx.ellipse(cx, headCy + 2.4 * s, 5.2 * s, 2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Barba
  if (app.beard) {
    ctx.fillStyle = app.hairColor;
    ctx.beginPath();
    ctx.arc(cx, headCy + 1.5 * s, headR * 0.96, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.closePath();
    ctx.fill();
  }

  // Sombreros
  if (app.hat === 'cap') {
    ctx.fillStyle = '#2f6fb3';
    ctx.beginPath();
    ctx.arc(cx, headCy - headR * 0.28, headR * 1.02, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - headR * 1.02, headCy - headR * 0.34, headR * 2.04, 3.4 * s);
    ctx.fillRect(cx - headR * 1.6, headCy - headR * 0.3, headR * 1.7, 3 * s);
  } else if (app.hat === 'hat') {
    ctx.fillStyle = '#4b3f36';
    ctx.fillRect(cx - headR * 1.5, headCy - headR * 0.42, headR * 3, 3.4 * s);
    ctx.beginPath();
    ctx.roundRect(cx - headR * 0.72, headCy - headR * 1.35, headR * 1.44, headR * 1.0, 2 * s);
    ctx.fill();
  } else if (app.hat === 'beret') {
    ctx.fillStyle = '#b23a3a';
    ctx.beginPath();
    ctx.ellipse(cx - 1 * s, headCy - headR * 0.5, headR * 1.15, headR * 0.62, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 1 * s, headCy - headR * 0.95, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Cámara de fotos (sustituye al punto de mira)
// ---------------------------------------------------------------------------
function drawCameraIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  hasFilm: boolean
) {
  const accent = hasFilm ? 'rgba(251,191,36,0.95)' : 'rgba(248,113,113,0.95)';

  // Encuadre (visor)
  ctx.save();
  ctx.translate(x, y);
  const bw = 118;
  const bh = 86;
  const L = 20;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 8;
  const corners = [
    [-bw / 2, -bh / 2, 1, 1],
    [bw / 2, -bh / 2, -1, 1],
    [-bw / 2, bh / 2, 1, -1],
    [bw / 2, bh / 2, -1, -1],
  ];
  for (const [cxp, cyp, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cxp + dx * L, cyp);
    ctx.lineTo(cxp, cyp);
    ctx.lineTo(cxp, cyp + dy * L);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // Cuerpo de la cámara, desplazado hacia abajo para no tapar al retratado
  ctx.globalAlpha = 0.95;
  ctx.save();
  ctx.translate(0, 64);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-34, -20, 68, 44, 9);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-30, -28, 30, 10, 4);
  ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(16, -26, 14, 8, 3);
  ctx.fill();

  // Objetivo
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 2, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = hasFilm ? 'rgba(56,189,248,0.65)' : 'rgba(100,116,139,0.5)';
  ctx.beginPath();
  ctx.arc(0, 2, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(-3.5, -1.5, 2.4, 0, Math.PI * 2);
  ctx.fill();

  if (!hasFilm) {
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30, -18);
    ctx.lineTo(30, 26);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.restore();
  void time;
}

// ---------------------------------------------------------------------------
// Mano con el dedo señalando (sustituye a las flechas del juego original)
// ---------------------------------------------------------------------------
function drawHandHint(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.6 + 0.4 * Math.sin(time * 5);

  // Halo
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 54);
  halo.addColorStop(0, `rgba(251,191,36,${0.42 * pulse})`);
  halo.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(angle);

  // Manga
  ctx.fillStyle = '#3a86ff';
  ctx.beginPath();
  ctx.roundRect(-52, -13, 36, 26, 6);
  ctx.fill();

  // Mano
  ctx.fillStyle = '#f6d3b3';
  ctx.beginPath();
  ctx.roundRect(-18, -18, 30, 36, 10);
  ctx.fill();

  // Dedo índice extendido
  ctx.beginPath();
  ctx.roundRect(8, -14, 34, 12, 6);
  ctx.fill();

  // Pulgar y dedos recogidos
  ctx.beginPath();
  ctx.roundRect(0, 2, 18, 11, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath();
  ctx.roundRect(-14, 6, 22, 4, 2);
  ctx.roundRect(-14, 13, 22, 4, 2);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Carrete de fotos con borde brillante
// ---------------------------------------------------------------------------
function drawFilmCartridge(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, progress: number) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 6);

  const halo = ctx.createRadialGradient(x, y, 6, x, y, 78);
  halo.addColorStop(0, `rgba(251,191,36,${0.34 + 0.3 * pulse})`);
  halo.addColorStop(0.7, 'rgba(251,191,36,0.12)');
  halo.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);

  // Cápsula metálica
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(-30, -40, 60, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.roundRect(-26, -8, 52, 48, 8);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Etiqueta
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(-22, -34, 44, 20, 5);
  ctx.fill();

  // Bobina
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(0, 16, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(0, 16, 7, 0, Math.PI * 2);
  ctx.fill();

  // Progreso de carga
  if (progress > 0) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 4, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
  } else {
    // Borde brillante intermitente
    ctx.strokeStyle = `rgba(251,191,36,${0.5 + 0.5 * pulse})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-36, -46, 72, 92, 14);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Componente
// ---------------------------------------------------------------------------
export const FotografoBarrioGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const L = STRINGS[lang] || STRINGS.es;

  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [score, setScore] = useState(0);
  const [photosDone, setPhotosDone] = useState(0);
  const [wrongShots, setWrongShots] = useState(0);
  const [stars, setStars] = useState(0);
  const [showHelp, setShowHelp] = useState(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });

  const cfg = LEVELS[level];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);
  const timeRef = useRef(0);

  const worldRef = useRef<World | null>(null);
  const camRef = useRef({ x: 0, y: 0 });
  const pointerRef = useRef({ x: VW / 2, y: VH / 2, inside: false });
  const keysRef = useRef({ left: false, right: false, up: false, down: false });

  const targetRef = useRef<number | null>(null);
  const filmRef = useRef(cfg.film);
  const photosRef = useRef(0);
  const wrongRef = useRef(0);
  const scoreRef = useRef(0);
  const reloadRef = useRef(0);
  const flashRef = useRef(0);
  const msgRef = useRef({ text: '', color: '#ffffff', timer: 0 });
  const endedRef = useRef(false);
  const floatRef = useRef<{ x: number; y: number; text: string; alpha: number; color: string }[]>([]);

  // -------------------------------------------------------------------------
  // Utilidades del motor
  // -------------------------------------------------------------------------
  const showMsg = (text: string, color: string) => {
    msgRef.current = { text, color, timer: 2 };
  };

  const addFloat = (x: number, y: number, text: string, color: string) => {
    floatRef.current.push({ x, y, text, alpha: 1, color });
  };

  const pickTarget = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    const available = world.people.filter(p => !p.taken && p.id !== targetRef.current);
    if (available.length === 0) {
      targetRef.current = null;
      return;
    }
    targetRef.current = available[Math.floor(Math.random() * available.length)].id;
  }, []);

  const targetPerson = useCallback(() => {
    const world = worldRef.current;
    if (!world || targetRef.current === null) return null;
    return world.people.find(p => p.id === targetRef.current) || null;
  }, []);

  const finishLevel = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    const earned = wrongRef.current === 0 ? 3 : wrongRef.current <= 4 ? 2 : 1;
    setStars(earned);
    setGameState('gameover');
    storage.recordGameCompletion('fotografo-barrio', scoreRef.current, earned);
    if (onGameCompleted) onGameCompleted(scoreRef.current, earned);
    sound.playVictory();
    speech.speak(L.allDone, lang);
  }, [L, lang, onGameCompleted]);

  // -------------------------------------------------------------------------
  // Inicio / reinicio
  // -------------------------------------------------------------------------
  const handleStartGame = () => {
    sound.playClick();
    speech.stop();
    const world = buildWorld(cfg.screensX, cfg.screensY, cfg.photos);
    worldRef.current = world;
    camRef.current = { x: 0, y: 0 };
    pointerRef.current = { x: VW / 2, y: VH / 2, inside: false };
    keysRef.current = { left: false, right: false, up: false, down: false };
    filmRef.current = cfg.film;
    photosRef.current = 0;
    wrongRef.current = 0;
    scoreRef.current = 0;
    reloadRef.current = 0;
    flashRef.current = 0;
    endedRef.current = false;
    floatRef.current = [];
    msgRef.current = { text: '', color: '#ffffff', timer: 0 };
    setScore(0);
    setPhotosDone(0);
    setWrongShots(0);
    setStars(0);
    targetRef.current = null;
    pickTarget();
    timeRef.current = 0;
    lastRef.current = 0;
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Conversión de coordenadas
  // -------------------------------------------------------------------------
  const toVirtual = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * VW,
      y: ((clientY - rect.top) / rect.height) * VH,
    };
  };

  // -------------------------------------------------------------------------
  // Disparo
  // -------------------------------------------------------------------------
  const takePhoto = () => {
    if (gameState !== 'playing' || reloadRef.current > 0) return;
    const world = worldRef.current;
    if (!world) return;

    if (filmRef.current <= 0) {
      showMsg(L.noFilm, '#f87171');
      sound.playError();
      return;
    }

    const wx = camRef.current.x + pointerRef.current.x;
    const wy = camRef.current.y + pointerRef.current.y;
    let hit: Person | null = null;
    for (const p of world.people) {
      if (p.taken) continue;
      const w = p.win;
      if (wx >= w.x - 6 && wx <= w.x + w.w + 6 && wy >= w.y - 6 && wy <= w.y + w.h + 6) {
        hit = p;
        break;
      }
    }
    if (!hit) {
      sound.playTone(420, 'sine', 0.04);
      return;
    }

    filmRef.current -= 1;
    flashRef.current = 0.35;
    sound.playClick();

    if (hit.id === targetRef.current) {
      hit.taken = true;
      hit.fade = 1;
      scoreRef.current += 100;
      photosRef.current += 1;
      setScore(scoreRef.current);
      setPhotosDone(photosRef.current);
      addFloat(hit.win.x + hit.win.w / 2, hit.win.y, '+100', '#4ade80');
      showMsg(L.goodPhoto, '#4ade80');
      sound.playCorrect();
      if (photosRef.current >= cfg.photos) {
        finishLevel();
        return;
      }
      pickTarget();
    } else {
      wrongRef.current += 1;
      setWrongShots(wrongRef.current);
      hit.shake = 0.4;
      showMsg(L.wrongPerson, '#fbbf24');
      sound.playError();
    }

    if (filmRef.current <= 0) {
      showMsg(L.noFilm, '#f87171');
      sound.playError();
    }
  };

  const startReload = () => {
    if (reloadRef.current > 0) return;
    reloadRef.current = RELOAD_TIME;
    sound.playTone(300, 'sine', 0.12);
    showMsg(L.reloading, '#fbbf24');
  };

  // -------------------------------------------------------------------------
  // Puntero
  // -------------------------------------------------------------------------
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toVirtual(e.clientX, e.clientY);
    if (!p) return;
    pointerRef.current = { x: p.x, y: p.y, inside: true };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const p = toVirtual(e.clientX, e.clientY);
    if (p) pointerRef.current = { x: p.x, y: p.y, inside: true };
    if (p && filmRef.current <= 0 && reloadRef.current <= 0) {
      if (Math.hypot(p.x - (VW - 96), p.y - (VH - 96)) < 58) {
        startReload();
        return;
      }
    }
    takePhoto();
  };

  const handlePointerLeave = () => {
    pointerRef.current.inside = false;
  };

  // -------------------------------------------------------------------------
  // Teclado
  // -------------------------------------------------------------------------
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S'].includes(k)) {
        e.preventDefault();
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') keysRef.current.left = true;
        if (k === 'ArrowRight' || k === 'd' || k === 'D') keysRef.current.right = true;
        if (k === 'ArrowUp' || k === 'w' || k === 'W') keysRef.current.up = true;
        if (k === 'ArrowDown' || k === 's' || k === 'S') keysRef.current.down = true;
      }
      if (e.code === 'Space' || k === ' ') {
        e.preventDefault();
        if (gameState === 'playing') takePhoto();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') keysRef.current.left = false;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') keysRef.current.right = false;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') keysRef.current.up = false;
      if (k === 'ArrowDown' || k === 's' || k === 'S') keysRef.current.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, level, lang]);

  // -------------------------------------------------------------------------
  // Bucle principal
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (gameState !== 'playing') {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Nubes fijas de decoración
    const clouds = [
      { x: 140, y: 90, s: 1.1, p: 0.22 },
      { x: 520, y: 60, s: 0.85, p: 0.3 },
      { x: 900, y: 110, s: 1.25, p: 0.18 },
      { x: 1320, y: 74, s: 1.0, p: 0.26 },
      { x: 1700, y: 96, s: 0.9, p: 0.2 },
    ];

    const step = (timestamp: number) => {
      if (!lastRef.current) lastRef.current = timestamp;
      const dt = Math.min((timestamp - lastRef.current) / 1000, 0.033);
      lastRef.current = timestamp;
      timeRef.current += dt;
      const time = timeRef.current;

      const world = worldRef.current;
      if (world) {
        const maxX = Math.max(0, world.worldW - VW);
        const maxY = Math.max(0, world.worldH - VH);

        // -------- Desplazamiento del escenario --------
        let dirX = 0;
        let dirY = 0;
        const p = pointerRef.current;
        if (p.inside) {
          if (p.x < EDGE_MARGIN) dirX -= 1;
          else if (p.x > VW - EDGE_MARGIN) dirX += 1;
          if (p.y < EDGE_MARGIN) dirY -= 1;
          else if (p.y > VH - EDGE_MARGIN) dirY += 1;
        }
        dirX += (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        dirY += (keysRef.current.down ? 1 : 0) - (keysRef.current.up ? 1 : 0);
        if (dirX !== 0) camRef.current.x = clamp(camRef.current.x + dirX * PAN_SPEED * dt, 0, maxX);
        if (dirY !== 0) camRef.current.y = clamp(camRef.current.y + dirY * PAN_SPEED * dt, 0, maxY);

        // -------- Animaciones --------
        for (const person of world.people) {
          if (person.taken && person.fade > 0) person.fade = Math.max(0, person.fade - dt / 0.85);
          if (person.shake > 0) person.shake = Math.max(0, person.shake - dt);
        }
        if (reloadRef.current > 0) {
          reloadRef.current = Math.max(0, reloadRef.current - dt);
          if (reloadRef.current === 0) {
            filmRef.current = cfg.film;
            showMsg(L.filmLoaded, '#4ade80');
            sound.playSuccess();
          }
        }
        if (flashRef.current > 0) flashRef.current = Math.max(0, flashRef.current - dt);
        if (msgRef.current.timer > 0) msgRef.current.timer = Math.max(0, msgRef.current.timer - dt);
        floatRef.current = floatRef.current.filter(f => {
          f.y -= 26 * dt;
          f.alpha -= dt * 0.9;
          return f.alpha > 0;
        });
      }

      // =====================================================================
      // RENDER
      // =====================================================================
      ctx.clearRect(0, 0, VW, VH);

      const cam = camRef.current;

      // -------- Cielo --------
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#8fc6ea');
      sky.addColorStop(0.55, '#c3e3f4');
      sky.addColorStop(1, '#e9f4e2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Sol
      ctx.save();
      const sunX = 820 - cam.x * 0.06;
      const sunY = 96 - cam.y * 0.06;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 110);
      sunGlow.addColorStop(0, 'rgba(255,244,196,0.95)');
      sunGlow.addColorStop(0.35, 'rgba(255,236,150,0.45)');
      sunGlow.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Nubes (paralaje)
      for (const c of clouds) {
        const cx = ((c.x - cam.x * c.p) % (VW + 420) + VW + 420) % (VW + 420) - 200;
        drawCloud(ctx, cx, c.y - cam.y * 0.12, c.s);
      }

      // -------- Mundo --------
      ctx.save();
      ctx.translate(-cam.x, -cam.y);

      // Colinas de fondo
      if (world) {
        ctx.fillStyle = '#c9e3b8';
        ctx.beginPath();
        ctx.ellipse(world.worldW / 2, world.hillBase, world.worldW * 0.62, 190, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b3d7a0';
        ctx.beginPath();
        ctx.ellipse(world.worldW * 0.28, world.hillBase + 26, world.worldW * 0.4, 150, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fila trasera
        for (const s of world.back) drawStruct(ctx, s, time);
        for (const s of world.back) for (const w of s.windows) drawWindowGlass(ctx, w, true);
        for (const person of world.people) {
          if (!person.back) continue;
          drawPersonInWindow(ctx, person, time, L.thanks);
        }
        for (const s of world.back) for (const w of s.windows) drawWindowFrame(ctx, w, 'rgba(226,232,240,0.75)');

        // Suelo / calle
        const base = world.worldH - 74;
        ctx.fillStyle = '#cfd6c6';
        ctx.fillRect(0, base, world.worldW, 18);
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(0, base + 18, world.worldW, world.worldH - base - 18);
        ctx.fillStyle = '#e5e7eb';
        for (let lx = 20; lx < world.worldW; lx += 90) {
          ctx.fillRect(lx, base + 48, 46, 6);
        }

        // Fila delantera
        for (const s of world.front) drawStruct(ctx, s, time);
        for (const s of world.front) for (const w of s.windows) drawWindowGlass(ctx, w, false);
        for (const person of world.people) {
          if (person.back) continue;
          drawPersonInWindow(ctx, person, time, L.thanks);
        }
        for (const s of world.front) for (const w of s.windows) drawWindowFrame(ctx, w, '#f4efe6');

        // Puntos flotantes
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const f of floatRef.current) {
          ctx.globalAlpha = Math.max(0, f.alpha);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, f.x, f.y);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      // -------- Vineta (aspecto de cámara) --------
      const vig = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.34, VW / 2, VH / 2, VH * 0.92);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(15,23,42,0.32)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, VW, VH);

      // -------- Ficha del encargo --------
      const target = targetPerson();
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.strokeStyle = 'rgba(251,191,36,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(16, 16, 286, 96, 14);
      ctx.fill();
      ctx.stroke();

      // Retrato
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(26, 26, 76, 76, 10);
      ctx.fill();
      if (target) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(26, 26, 76, 76, 10);
        ctx.clip();
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(26, 26, 76, 76);
        drawPerson(ctx, 64, 66, 1.35, target.app);
        ctx.restore();
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(L.photoLabel, 116, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(L.photoOf.replace('{n}', String(Math.min(photosRef.current + 1, cfg.photos))).replace('{t}', String(cfg.photos)), 116, 62);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px sans-serif';
      ctx.fillText(L.findPerson.length > 34 ? L.findPerson.slice(0, 33) + '…' : L.findPerson, 116, 80);
      // Barra de progreso
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.roundRect(116, 90, 168, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.roundRect(116, 90, 168 * (photosRef.current / cfg.photos), 8, 4);
      ctx.fill();
      ctx.restore();

      // -------- Marcador (carrete y puntos) --------
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(VW - 250, 16, 234, 68, 14);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(L.score.toUpperCase(), VW - 232, 38);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(String(scoreRef.current), VW - 232, 66);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(L.film.toUpperCase(), VW - 120, 38);
      for (let i = 0; i < cfg.film; i++) {
        ctx.fillStyle = i < filmRef.current ? '#38bdf8' : 'rgba(148,163,184,0.28)';
        ctx.beginPath();
        ctx.roundRect(VW - 120 + i * 17, 46, 12, 20, 3);
        ctx.fill();
      }
      ctx.restore();

      // -------- Carrete cuando se agota --------
      if (filmRef.current <= 0) {
        const progress = reloadRef.current > 0 ? 1 - reloadRef.current / RELOAD_TIME : 0;
        drawFilmCartridge(ctx, VW - 96, VH - 96, time, progress);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#f87171';
        ctx.fillText(reloadRef.current > 0 ? L.reloading : L.noFilm, VW - 96, VH - 168);
      }

      // -------- Mano indicadora si el objetivo no está a la vista --------
      if (world && target && gameState === 'playing') {
        const wcx = target.win.x + target.win.w / 2;
        const wcy = target.win.y + target.win.h / 2;
        const margin = 40;
        const visible =
          wcx >= cam.x + margin &&
          wcx <= cam.x + VW - margin &&
          wcy >= cam.y + margin &&
          wcy <= cam.y + VH - margin;
        if (!visible) {
          const dx = wcx - (cam.x + VW / 2);
          const dy = wcy - (cam.y + VH / 2);
          const angle = Math.atan2(dy, dx);
          const halfW = VW / 2 - 84;
          const halfH = VH / 2 - 84;
          const t2 = Math.min(halfW / Math.max(Math.abs(Math.cos(angle)), 1e-6), halfH / Math.max(Math.abs(Math.sin(angle)), 1e-6));
          const hx = VW / 2 + Math.cos(angle) * t2;
          const hy = VH / 2 + Math.sin(angle) * t2;
          drawHandHint(ctx, hx, hy, angle, time);
          ctx.textAlign = 'center';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillStyle = 'rgba(251,191,36,0.95)';
          ctx.fillText(L.hintAway, clamp(hx, 90, VW - 90), clamp(hy + 62, 40, VH - 20));
        }
      }

      // -------- Cámara --------
      if (pointerRef.current.inside) {
        drawCameraIcon(ctx, pointerRef.current.x, pointerRef.current.y, time, filmRef.current > 0);
      }

      // -------- Aviso central --------
      if (msgRef.current.timer > 0 && msgRef.current.text) {
        const a = Math.min(1, msgRef.current.timer * 1.5);
        ctx.globalAlpha = a;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        const tw = ctx.measureText(msgRef.current.text).width + 44;
        ctx.beginPath();
        ctx.roundRect(VW / 2 - tw / 2, VH - 118, tw, 48, 14);
        ctx.fill();
        ctx.fillStyle = msgRef.current.color;
        ctx.fillText(msgRef.current.text, VW / 2, VH - 93);
        ctx.globalAlpha = 1;
        ctx.textBaseline = 'alphabetic';
      }

      // -------- Destello del disparo --------
      if (flashRef.current > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flashRef.current * 1.6})`;
        ctx.fillRect(0, 0, VW, VH);
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, level, lang]);

  // -------------------------------------------------------------------------
  // Narración de ayuda
  // -------------------------------------------------------------------------
  const speakInstruction = () => {
    speech.speak(L.voice, lang);
  };

  const pressPan = (dir: 'left' | 'right' | 'up' | 'down') => {
    keysRef.current[dir] = true;
  };
  const releasePan = (dir: 'left' | 'right' | 'up' | 'down') => {
    keysRef.current[dir] = false;
  };

  // -------------------------------------------------------------------------
  // Vistas
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              sound.playClick();
              speech.stop();
              onBackToMenu();
            }}
            className="p-2.5 rounded-xl bg-slate-700/70 hover:bg-slate-600 text-slate-200 transition-colors cursor-pointer flex items-center gap-2 text-sm font-bold"
            aria-label="Volver al menú de juegos"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">Volver</span>
          </button>

          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <Camera className="w-6 h-6 text-amber-400" />
              <span>El Fotógrafo del Barrio</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Coordinación y Exploración Arcade
            </span>
          </div>
        </div>

        {gameState === 'playing' && (
          <div className="flex items-center gap-4 bg-slate-850 px-4 py-2 rounded-xl border border-slate-750">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">{L.score}</span>
              <span className="text-xl font-black text-amber-400 font-mono">{score}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">{L.film}</span>
              <span className="text-xl font-black text-sky-400 font-mono">
                {photosDone}/{cfg.photos}
              </span>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                setGameState('paused');
              }}
              className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-amber-300 font-bold cursor-pointer"
              title="Pausar"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sound.playClick();
              speakInstruction();
            }}
            className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-amber-400 cursor-pointer"
            title="Escuchar instrucciones"
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setShowHelp(prev => !prev);
            }}
            className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-slate-300 hover:text-white cursor-pointer"
            title="Ayuda del juego"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* VISTA 1: CONFIGURACIÓN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Camera className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">El Fotógrafo del Barrio</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{longDescription || L.setupIntro}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {([1, 2, 3] as Level[]).map((lv, idx) => {
              const color =
                lv === 1
                  ? { ring: 'border-emerald-400 ring-2 ring-emerald-400/50 bg-emerald-950/40', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40', icon: 'text-emerald-400' }
                  : lv === 2
                  ? { ring: 'border-blue-400 ring-2 ring-blue-400/50 bg-blue-950/40', badge: 'bg-blue-500/20 text-blue-300 border-blue-400/40', icon: 'text-blue-400' }
                  : { ring: 'border-rose-400 ring-2 ring-rose-400/50 bg-rose-950/40', badge: 'bg-rose-500/20 text-rose-300 border-rose-400/40', icon: 'text-rose-400' };
              const badges = ['🟢 Fase 1 · Fácil', '🔵 Fase 2 · Media', '🔴 Fase 3 · Difícil'];
              const lcfg = LEVELS[lv];
              return (
                <button
                  key={lv}
                  onClick={() => {
                    sound.playClick();
                    setLevel(lv);
                  }}
                  className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                    level === lv ? color.ring : 'bg-slate-850 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="space-y-2">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-black uppercase border inline-block ${color.badge}`}>
                      {badges[idx]}
                    </span>
                    <h3 className="text-lg font-black text-white">{L.levelNames[idx]}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{L.levelDescs[idx]}</p>
                    <p className="text-[11px] text-slate-400 font-bold">
                      {lcfg.screensX}×{lcfg.screensY} · {lcfg.photos} encargos · carrete de {lcfg.film}
                    </p>
                  </div>
                  <div className={`text-xs font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750 ${color.icon}`}>
                    {lv === 3 ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>{L.levelTags[idx]}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>{L.start}</span>
            </button>
          </div>
        </div>
      )}

      {/* VISTA 2: JUEGO */}
      {gameState === 'playing' && (
        <div className="space-y-3 sm:space-y-4">
          <div
            ref={(el) => {
              (window as unknown as { __fgContainer?: HTMLDivElement | null }).__fgContainer = el;
            }}
            className="relative -mx-2 sm:mx-0 rounded-2xl sm:rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex items-center justify-center"
          >
            <canvas
              ref={canvasRef}
              width={VW}
              height={VH}
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              onPointerLeave={handlePointerLeave}
              className="w-full max-w-[900px] h-auto aspect-[16/9] touch-none cursor-none [:fullscreen_&]:max-w-[calc(100vh*16/9)] [:fullscreen_&]:max-h-screen"
            />
            <button
              type="button"
              onClick={() => {
                const container = (window as unknown as { __fgContainer?: HTMLDivElement | null }).__fgContainer;
                if (!container) return;
                if (document.fullscreenElement) {
                  document.exitFullscreen().catch(() => {});
                } else {
                  container.requestFullscreen?.().catch(() => {});
                }
              }}
              aria-label="Pantalla completa"
              title="Pantalla completa"
              className="absolute top-2.5 right-2.5 z-20 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 shadow-lg backdrop-blur-sm cursor-pointer transition-colors"
            >
              <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          <div className="flex justify-center px-2">
            <div className="bg-slate-900/75 border border-slate-700/80 px-3 py-1.5 rounded-full text-xs text-slate-200 text-center">
              <span>{lang === 'en' ? 'Aim with the camera and click to photograph' : lang === 'fr' ? 'Visez avec l\u2019appareil et cliquez pour photographier' : 'Apunta con la cámara y pulsa para fotografiar'}</span>
            </div>
          </div>

          {/* Controles accesibles */}
          <div className="grid grid-cols-5 gap-2 max-w-[900px] mx-auto">
            <button
              onPointerDown={() => pressPan('left')}
              onPointerUp={() => releasePan('left')}
              onPointerLeave={() => releasePan('left')}
              className="py-4 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 text-white font-black rounded-2xl text-xs shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
            >
              <ChevronLeft className="w-5 h-5" />
              <span className="hidden sm:inline">{L.panLeft}</span>
            </button>
            <div className="grid grid-rows-2 gap-2">
              <button
                onPointerDown={() => pressPan('up')}
                onPointerUp={() => releasePan('up')}
                onPointerLeave={() => releasePan('up')}
                className="py-2 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 text-white font-black rounded-2xl text-[11px] shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
              >
                <ChevronUp className="w-4 h-4" />
                <span className="hidden sm:inline">{L.panUp}</span>
              </button>
              <button
                onPointerDown={() => pressPan('down')}
                onPointerUp={() => releasePan('down')}
                onPointerLeave={() => releasePan('down')}
                className="py-2 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 text-white font-black rounded-2xl text-[11px] shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
              >
                <ChevronDown className="w-4 h-4" />
                <span className="hidden sm:inline">{L.panDown}</span>
              </button>
            </div>
            <button
              onPointerDown={takePhoto}
              className="py-4 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 text-white font-black rounded-2xl text-sm shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 touch-none"
            >
              <Camera className="w-5 h-5" />
              <span>{L.shoot}</span>
            </button>
            <button
              onPointerDown={() => pressPan('right')}
              onPointerUp={() => releasePan('right')}
              onPointerLeave={() => releasePan('right')}
              className="py-4 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 text-white font-black rounded-2xl text-xs shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
            >
              <span className="hidden sm:inline">{L.panRight}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-slate-400 px-2 max-w-[900px] mx-auto">
            <span>{L.touchHint}</span>
            <span>{L.keysHint}</span>
          </div>
        </div>
      )}

      {/* VISTA 3: PAUSA */}
      {gameState === 'paused' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-3xl p-8 text-center space-y-6 max-w-md mx-auto shadow-2xl animate-in zoom-in-95">
          <h3 className="text-2xl font-black text-white">{L.paused}</h3>
          <p className="text-slate-300 text-sm">{L.pausedDesc}</p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                sound.playClick();
                lastRef.current = 0;
                setGameState('playing');
              }}
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base cursor-pointer"
            >
              {L.resume}
            </button>
            <button
              onClick={() => {
                sound.playClick();
                setGameState('setup');
              }}
              className="w-full py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-sm cursor-pointer"
            >
              {L.exitSetup}
            </button>
          </div>
        </div>
      )}

      {/* VISTA 4: RESULTADO */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-3xl p-8 sm:p-10 text-center space-y-6 max-w-lg mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mb-2 border border-amber-400/40">
            <Trophy className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-white">{L.resultWin}</h2>
            <p className="text-slate-300 text-sm mt-1">{L.resultWinDesc}</p>
          </div>

          <div className="flex items-center justify-center gap-2 text-3xl">
            {Array.from({ length: 3 }).map((_, i) => (
              <span key={i} className={i < stars ? 'text-amber-400 scale-110' : 'text-slate-600'}>
                ★
              </span>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-850 rounded-2xl border border-slate-750 text-center">
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">{L.score}</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">{L.film}</span>
              <span className="text-2xl font-black text-sky-400">{photosDone}/{cfg.photos}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">{L.wrongShots}</span>
              <span className="text-2xl font-black text-rose-400">{wrongShots}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base shadow-lg transition active:scale-98 cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              <span>{L.playAgain}</span>
            </button>
            <button
              onClick={() => {
                sound.playClick();
                setGameState('setup');
              }}
              className="w-full py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-sm transition cursor-pointer"
            >
              {L.changeLevel}
            </button>
          </div>
        </div>
      )}

      {/* Modal de ayuda */}
      {showHelp && (
        <div className="bg-slate-850 border border-slate-750 rounded-2xl p-5 space-y-3 text-slate-200 text-sm">
          <div className="flex items-center justify-between border-b border-slate-750 pb-2">
            <h4 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{L.helpTitle}</span>
            </h4>
            <button onClick={() => setShowHelp(false)} className="text-xs text-slate-400 hover:text-white">
              Cerrar
            </button>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
            {L.helpLines.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Dibuja un vecino dentro de su ventana (con recorte y animaciones)
// ---------------------------------------------------------------------------
function drawPersonInWindow(
  ctx: CanvasRenderingContext2D,
  person: Person,
  time: number,
  thanksText: string
) {
  if (person.taken && person.fade <= 0) return;
  const w = person.win;
  const cx = w.x + w.w / 2;
  const cy = w.y + w.h / 2;
  const shake = person.shake > 0 ? Math.sin(time * 38) * 3.5 : 0;
  const bob = person.taken ? -Math.sin((1 - person.fade) * Math.PI) * 7 : 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
  ctx.clip();
  ctx.globalAlpha = person.taken ? Math.max(0, person.fade) : 1;
  drawPerson(ctx, cx + shake, cy + bob, w.w / 62, person.app);
  ctx.restore();

  if (person.taken && person.fade > 0) {
    ctx.globalAlpha = Math.max(0, person.fade);
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(thanksText, cx, w.y - 6 - (1 - person.fade) * 20);
    ctx.globalAlpha = 1;
  }
}
