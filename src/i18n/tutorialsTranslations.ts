import { Language } from '../types';

export interface TutorialDynamicTranslation {
  title: string;
  tag: string;
  description: string;
  summary: string;
  speech: string;
  counterLabel: string;
  hint: string;
  success: string;
  deviceNotice?: string;
  // Specific extras
  prompt?: string;
  lastTime?: string;
  distance?: string;
  drag?: string;
  moving?: string;
  targetZone?: string;
  onScreenControls?: string;
  touchTwoFingers?: string;
  twoFingersDetected?: string;
  oneFingerDetected?: string;
  simulationCompleted?: string;
  finger1?: string;
  zoneLeft?: string;
  finger2?: string;
  zoneRight?: string;
  instructionsTip?: string;
  remaining?: string;
  totalCleared?: string;
  quantity?: string;
  boardCleared?: string;
  boardClearedDesc?: string;
  nextRound?: string;
  streak?: string;
  bestStreak?: string;
  hintsActive?: string;
  hintsInactive?: string;
  initialPrompt?: string;
  correctFeedback?: string;
  wrongFeedback?: string;
  badgeOlder?: string;
  badgeNew?: string;
  greatMemory?: string;
  level1?: string;
  level2?: string;
  level3?: string;
  level4?: string;
  time?: string;
  record?: string;
  readyTitle?: string;
  readyDesc?: string;
  startNow?: string;
  contact?: string;
  survivedPrefix?: string;
  survivedMid?: string;
  tryAgain?: string;
  playerTag?: string;
}

export interface TutorialsSectionTranslation {
  heroBadge: string;
  heroTitle: string;
  heroDesc: string;
  hubBadges: {
    guided: string;
    noPressure: string;
    stepByStep: string;
  };
  practiceButton: string;
  practiceLabel: string;
  backToTutorials: string;
  previousDynamic: string;
  nextDynamic: string;
  dynamicProgress: (cur: number, total: number) => string;
  pagination: {
    previous: string;
    next: string;
    pageLabel: string;
    moreResults: string;
  };
  listen: string;
  restart: string;
  dynamics: Record<number, TutorialDynamicTranslation>;
}

export const tutorialsTranslations: Record<Language, TutorialsSectionTranslation> = {
  es: {
    heroBadge: 'Entrenamiento Básico',
    heroTitle: 'Tutoriales y Dinámicas de Juego',
    heroDesc:
      'Ejercicios muy sencillos diseñados para practicar de forma aislada cada una de las mecánicas que luego emplearás en los juegos: clics, arrastrar, conducir, multitoque y reflejos.',
    hubBadges: {
      guided: '8 Dinámicas Guiadas',
      noPressure: 'Sin límite de tiempo ni vidas',
      stepByStep: 'Práctica paso a paso',
    },
    practiceButton: 'Abrir',
    practiceLabel: 'Practicar dinámica',
    backToTutorials: '← Volver a Tutoriales',
    previousDynamic: 'Anterior dinámica',
    nextDynamic: 'Siguiente dinámica',
    dynamicProgress: (cur, total) => `Dinámica ${cur} de ${total}`,
    pagination: {
      previous: 'Anterior',
      next: 'Siguiente',
      pageLabel: 'Página',
      moreResults: 'Siguiente para ver más tutoriales',
    },
    listen: 'Escuchar',
    restart: 'Reiniciar',
    dynamics: {
      1: {
        title: 'Mover al lugar del Clic',
        tag: 'Dinámica 1',
        description: 'Haz clic en cualquier punto de la pantalla y el cuadrado se desplazará exactamente hasta allí.',
        summary: 'Toca o haz clic en cualquier parte del recuadro para que el cuadrado se desplace hasta allí.',
        speech:
          'Dinámica uno: Haz clic o toca en cualquier lugar de la pantalla. El cuadrado dorado viajará suavemente hasta la posición que hayas pulsado.',
        counterLabel: 'Movimientos realizados',
        hint: '¡Haz clic donde quieras guiar al cuadrado!',
        prompt: 'Haz clic aquí para mover el cuadrado',
        success: '✓ ¡Perfecto! Práctica libre de pulsación y navegación.',
      },
      2: {
        title: 'Tocar el Objeto que Aparece',
        tag: 'Dinámica 2',
        description: 'Toca o haz clic sobre la pieza geométrica que aparece para hacerla desaparecer y descubrir la siguiente.',
        summary: 'Toca o haz clic sobre la pieza para hacerla desaparecer y descubrir la siguiente.',
        speech:
          'Dinámica dos: Haz clic o toca directamente sobre la figura geométrica que aparece. Al tocarla desaparecerá y aparecerá otra en un nuevo lugar.',
        counterLabel: 'Piezas tocadas',
        lastTime: 'Último tiempo',
        hint: '¡Acierta tocando la figura!',
        success: '¡Excelente puntería y coordinación viso-manual!',
      },
      3: {
        title: 'Tocar y Arrastrar',
        tag: 'Dinámica 3',
        description: 'Pulsa sobre el elemento y mantén presionado con el dedo o ratón para moverlo libremente por la pantalla.',
        summary: 'Pulsa y mantén presionado con el dedo o el ratón para desplazar el objeto por la pantalla.',
        speech:
          'Dinámica tres: Toca sobre la figura azul y arrástrala por la pantalla manteniendo el dedo o el ratón pulsado. Llévala a la zona verde para completar el objetivo.',
        counterLabel: 'Metas completadas',
        distance: 'Recorrido',
        drag: 'Arrastra',
        moving: 'Moviendo',
        targetZone: 'ZONA META',
        hint: '¡Arrastra la ficha hasta la zona meta verde!',
        success: '¡Gran control de arrastre y motricidad!',
      },
      4: {
        title: 'Control con Flechas (Aprender a Conducir)',
        tag: 'Dinámica 4',
        deviceNotice: 'Especial PC / Teclado o pantalla táctil',
        description: 'Aparecen las flechas de cursor en pantalla y puedes mover el vehículo con el teclado o botones.',
        summary: 'Usa las flechas del teclado o los botones en pantalla para dirigir tu vehículo y recolectar las monedas.',
        speech:
          'Dinámica cuatro: Aprendizaje para conducir con las flechas del teclado o los botones en pantalla. Usa arriba, abajo, izquierda y derecha para guiar el vehículo y recoger las fichas doradas.',
        counterLabel: 'Puntos / Monedas',
        hint: 'Puedes usar el teclado físico (↑ ↓ ← →) o las teclas táctiles.',
        onScreenControls: 'Controles en pantalla (también con teclado ↑ ↓ ← →)',
        success: '¡Listo para conducir y controlar juegos de carreras!',
      },
      5: {
        title: 'Multitoque (2 Dedos a la Vez)',
        tag: 'Dinámica 5',
        deviceNotice: 'Especial móviles y tablets táctiles',
        description: 'Posibilidad de tocar en dos partes de la pantalla simultáneamente con dos dedos.',
        summary: 'Ideal para pantallas móviles y tablets. Toca con dos dedos al mismo tiempo en dos puntos diferentes.',
        speech:
          'Dinámica cinco: Multitoque para móviles y tablets. Coloca dos dedos sobre la pantalla al mismo tiempo para practicar pulsaciones simultáneas.',
        counterLabel: 'Multitoques conseguidos',
        touchTwoFingers: 'Toca con 2 dedos a la vez',
        twoFingersDetected: '¡Excelente! 2 dedos detectados simultáneamente',
        oneFingerDetected: '1 dedo detectado... Pon otro dedo al mismo tiempo',
        simulationCompleted: '¡Simulación completada! Ambos puntos presionados',
        finger1: 'Dedo 1',
        zoneLeft: 'Zona Izquierda',
        finger2: 'Dedo 2',
        zoneRight: 'Zona Derecha',
        instructionsTip:
          'En PC: Puedes presionar ambos botones con el ratón. En móvil/tablet: Apoya dos dedos al mismo tiempo en cualquier lugar de la pantalla.',
        hint: '',
        success: '¡Multitoque dominado! Listo para juegos de interacción dual.',
      },
      6: {
        title: 'Eliminación de Objetos al Tocarlos',
        tag: 'Dinámica 6',
        description: 'Aparecen círculos, cuadrados y triángulos. Tócalos uno a uno para eliminarlos hasta despejar la pantalla.',
        summary: 'Toca las figuras (círculos, cuadrados, triángulos y hexágonos) una a una para eliminarlas de la pantalla.',
        speech:
          'Dinámica seis: Eliminación de objetos al tocarlos. Toca cada una de las figuras geométricas en la pantalla para hacerlas desaparecer hasta dejar el tablero completamente limpio.',
        counterLabel: 'Quedan en pantalla',
        remaining: 'Quedan en pantalla',
        totalCleared: 'Total eliminados',
        quantity: 'Cantidad:',
        boardCleared: '¡Pantalla Limpia!',
        boardClearedDesc: 'Has eliminado todas las figuras con éxito.',
        nextRound: 'Cargar Siguiente Ronda',
        hint: '',
        success: '¡Gran velocidad de barrido visual y eliminación de elementos!',
      },
      7: {
        title: 'Pulsa el Objeto Anterior',
        tag: 'Dinámica 7',
        description: 'Aparecen dos figuras. Localiza la que lleva más tiempo en pantalla (la veterana), tócala y continúa la cadena.',
        summary: 'Entre las dos figuras, pulsa la que lleva más tiempo en pantalla (el objeto veterano).',
        speech:
          'Dinámica siete: Pulsa el objeto anterior. En pantalla hay dos objetos. Localiza y pulsa el que lleva más tiempo en pantalla. Al pulsarlo desaparecerá y llegará otro nuevo, y deberás volver a pulsar el que ya estaba.',
        counterLabel: 'Aciertos seguidos',
        streak: 'Aciertos seguidos',
        bestStreak: 'Mejor racha',
        hintsActive: 'Pistas activas',
        hintsInactive: 'Sin pistas',
        initialPrompt: 'Pulsa el objeto que lleva más tiempo en pantalla',
        correctFeedback: '¡Correcto! El objeto anterior ha desaparecido. Ahora pulsa el que quedó.',
        wrongFeedback: '¡Ese es el recién llegado! Pulsa el que ya estaba antes en pantalla (el veterano).',
        badgeOlder: 'Anterior (Tocar)',
        badgeNew: 'Nuevo',
        greatMemory: '⭐ ¡Gran memoria de trabajo!',
        hint: '',
        success: '¡Capacidad de actualización temporal y atención continua demostrada!',
      },
      8: {
        title: 'Esquiva la Figura que Rebota',
        tag: 'Dinámica 8',
        description: 'Arrastra el cuadro azul esquivando la figura que rebota contra las paredes hasta alcanzar velocidad endiablada.',
        summary: 'Arrastra el cuadro azul por la pantalla y evita que la figura azul rebotadora choque contigo.',
        speech:
          'Dinámica ocho: Esquiva la figura que rebota. Arrastra tu cuadro azul por la pantalla esquivando la figura azul que va rebotando contra las paredes. Cuanto más tiempo aguantes, más rápido rebotará hasta alcanzar una velocidad endiablada.',
        counterLabel: 'Tiempo',
        level1: 'Nivel 1: Suave',
        level2: 'Nivel 2: Dinámico',
        level3: 'Nivel 3: Rápido',
        level4: 'Nivel 4: ¡VELOCIDAD ENDIABLADA! 🔥',
        time: 'Tiempo:',
        record: 'Récord:',
        readyTitle: '¿Preparado para esquivar?',
        readyDesc:
          'Mantén el dedo o ratón presionado sobre el cuadro azul y muévelo sin dejar que la figura azul rebotadora te alcance.',
        startNow: 'EMPEZAR AHORA',
        contact: '¡Contacto!',
        survivedPrefix: 'Aguantaste',
        survivedMid: 'segundos hasta',
        tryAgain: 'INTENTAR DE NUEVO',
        playerTag: 'TÚ',
        hint: '',
        success: '¡Reflejos y anticipación espacial de nivel avanzado!',
      },
    },
  },

  en: {
    heroBadge: 'Basic Training',
    heroTitle: 'Tutorials & Game Mechanics',
    heroDesc:
      'Simple, friendly exercises designed to practice each core game mechanic in isolation: clicking, dragging, steering, multi-touch, and quick reflexes.',
    hubBadges: {
      guided: '8 Guided Mechanics',
      noPressure: 'No time limits or lives',
      stepByStep: 'Step-by-step practice',
    },
    practiceButton: 'Open',
    practiceLabel: 'Practice mechanic',
    backToTutorials: '← Back to Tutorials',
    previousDynamic: 'Previous mechanic',
    nextDynamic: 'Next mechanic',
    dynamicProgress: (cur, total) => `Mechanic ${cur} of ${total}`,
    pagination: {
      previous: 'Previous',
      next: 'Next',
      pageLabel: 'Page',
      moreResults: 'Next to see more tutorials',
    },
    listen: 'Listen',
    restart: 'Reset',
    dynamics: {
      1: {
        title: 'Move to Click Position',
        tag: 'Mechanic 1',
        description: 'Click or tap anywhere on the screen and the golden square will slide right to that spot.',
        summary: 'Tap or click anywhere inside the frame so the square glides there smoothly.',
        speech:
          'Mechanic one: Click or tap anywhere on the screen. The golden square will smoothly glide to the position you pressed.',
        counterLabel: 'Moves completed',
        hint: 'Click wherever you want to guide the square!',
        prompt: 'Click here to move the square',
        success: '✓ Great job! Free clicking and navigation practice.',
      },
      2: {
        title: 'Tap the Appearing Object',
        tag: 'Mechanic 2',
        description: 'Tap or click the geometric shape that appears to make it vanish and reveal the next piece.',
        summary: 'Tap or click the shape to make it disappear and discover the next one.',
        speech:
          'Mechanic two: Click or tap directly on the geometric shape that appears. When touched, it will disappear and another will appear in a new spot.',
        counterLabel: 'Pieces tapped',
        lastTime: 'Last reaction',
        hint: 'Hit the target by tapping the shape!',
        success: 'Great aiming and hand-eye coordination!',
      },
      3: {
        title: 'Touch and Drag',
        tag: 'Mechanic 3',
        description: 'Press and hold with your finger or mouse to freely drag the piece across the screen.',
        summary: 'Press and keep held down with your finger or mouse to glide the object.',
        speech:
          'Mechanic three: Tap the blue piece and drag it across the screen while keeping your finger or mouse held down. Move it to the green target zone.',
        counterLabel: 'Targets reached',
        distance: 'Distance',
        drag: 'Drag',
        moving: 'Dragging',
        targetZone: 'TARGET ZONE',
        hint: 'Drag the piece into the green target zone!',
        success: 'Great dragging control and motor coordination!',
      },
      4: {
        title: 'Arrow Controls (Learn to Drive)',
        tag: 'Mechanic 4',
        deviceNotice: 'PC / Keyboard or Touchscreen',
        description: 'Arrow keys appear on screen and you can steer the vehicle with your keyboard or buttons.',
        summary: 'Use keyboard arrow keys or on-screen buttons to steer your car and collect coins.',
        speech:
          'Mechanic four: Learning to steer with keyboard arrows or on-screen buttons. Use up, down, left, and right to guide the car and collect golden tokens.',
        counterLabel: 'Points / Coins',
        hint: 'You can use physical keyboard (↑ ↓ ← →) or touch buttons.',
        onScreenControls: 'On-screen controls (also supports ↑ ↓ ← →)',
        success: 'Ready to drive and steer racing games!',
      },
      5: {
        title: 'Multi-Touch (2 Fingers at Once)',
        tag: 'Mechanic 5',
        deviceNotice: 'Special for phones and tablets',
        description: 'Ability to touch two places on the screen simultaneously with two fingers.',
        summary: 'Ideal for phones and tablets. Touch with two fingers simultaneously in two distinct spots.',
        speech:
          'Mechanic five: Multi-touch for phones and tablets. Place two fingers on the screen at the same time to practice simultaneous taps.',
        counterLabel: 'Multi-touches achieved',
        touchTwoFingers: 'Touch with 2 fingers at once',
        twoFingersDetected: 'Excellent! 2 fingers detected simultaneously',
        oneFingerDetected: '1 finger detected... Place another finger at the same time',
        simulationCompleted: 'Simulation complete! Both points pressed',
        finger1: 'Finger 1',
        zoneLeft: 'Left Zone',
        finger2: 'Finger 2',
        zoneRight: 'Right Zone',
        instructionsTip:
          'On PC: Click both buttons with your mouse. On mobile/tablet: Tap two fingers anywhere on screen at the same time.',
        hint: '',
        success: 'Multi-touch mastered! Ready for dual-interaction games.',
      },
      6: {
        title: 'Clearing Objects by Tapping',
        tag: 'Mechanic 6',
        description: 'Circles, squares, and triangles appear. Tap them one by one to eliminate them until clear.',
        summary: 'Tap the shapes (circles, squares, triangles, hexagons) one by one to clear the screen.',
        speech:
          'Mechanic six: Clearing objects by tapping. Tap every geometric shape on screen to make it vanish until the board is completely clear.',
        counterLabel: 'Remaining on screen',
        remaining: 'Remaining on screen',
        totalCleared: 'Total cleared',
        quantity: 'Count:',
        boardCleared: 'Screen Cleared!',
        boardClearedDesc: 'You cleared all shapes successfully.',
        nextRound: 'Load Next Round',
        hint: '',
        success: 'Great visual scanning and clearing speed!',
      },
      7: {
        title: 'Tap the Previous Object',
        tag: 'Mechanic 7',
        description: 'Two shapes appear. Find the one that has been on screen longer (the older one), tap it, and continue.',
        summary: 'Between the two shapes, tap the one that has been on screen longer (the veteran object).',
        speech:
          'Mechanic seven: Tap the previous object. There are two objects on screen. Find and tap the one that has been on screen longer. When tapped it disappears and a new one arrives, and you must again tap the one that was already there.',
        counterLabel: 'Consecutive hits',
        streak: 'Consecutive hits',
        bestStreak: 'Best streak',
        hintsActive: 'Hints on',
        hintsInactive: 'Hints off',
        initialPrompt: 'Tap the object that has been on screen longer',
        correctFeedback: 'Correct! The previous object vanished. Now tap the remaining one.',
        wrongFeedback: 'That’s the newcomer! Tap the one that was already on screen (the veteran).',
        badgeOlder: 'Older (Tap)',
        badgeNew: 'New',
        greatMemory: '⭐ Great working memory!',
        hint: '',
        success: 'Temporal updating and sustained attention demonstrated!',
      },
      8: {
        title: 'Dodge the Bouncing Shape',
        tag: 'Mechanic 8',
        description: 'Drag your blue square dodging the bouncing shape against walls until reaching devilish speed.',
        summary: 'Drag your blue square across the screen and avoid collisions with the bouncing blue shape.',
        speech:
          'Mechanic eight: Dodge the bouncing shape. Drag your blue square across the screen dodging the bouncing blue shape. The longer you survive, the faster it will bounce until reaching devilish speed.',
        counterLabel: 'Time',
        level1: 'Level 1: Gentle',
        level2: 'Level 2: Dynamic',
        level3: 'Level 3: Fast',
        level4: 'Level 4: DEVILISH SPEED! 🔥',
        time: 'Time:',
        record: 'Record:',
        readyTitle: 'Ready to dodge?',
        readyDesc:
          'Keep your finger or mouse held on the blue square and move it without letting the bouncing shape touch you.',
        startNow: 'START NOW',
        contact: 'Collision!',
        survivedPrefix: 'You survived',
        survivedMid: 'seconds up to',
        tryAgain: 'TRY AGAIN',
        playerTag: 'YOU',
        hint: '',
        success: 'Advanced reflexes and spatial anticipation!',
      },
    },
  },

  fr: {
    heroBadge: 'Entraînement De Base',
    heroTitle: 'Tutoriels et Dynamiques de Jeu',
    heroDesc:
      'Des exercices très simples conçus pour pratiquer de façon isolée chaque mécanique de jeu : clics, glisser, conduire, multi-touch et réflexes.',
    hubBadges: {
      guided: '8 Dynamiques Guidées',
      noPressure: 'Sans limite de temps ni vies',
      stepByStep: 'Pratique pas à pas',
    },
    practiceButton: 'Ouvrir',
    practiceLabel: 'Pratiquer la dynamique',
    backToTutorials: '← Retour aux Tutoriels',
    previousDynamic: 'Dynamique précédente',
    nextDynamic: 'Dynamique suivante',
    dynamicProgress: (cur, total) => `Dynamique ${cur} sur ${total}`,
    pagination: {
      previous: 'Précédent',
      next: 'Suivant',
      pageLabel: 'Page',
      moreResults: 'Suivant pour voir plus de tutoriels',
    },
    listen: 'Écouter',
    restart: 'Réinitialiser',
    dynamics: {
      1: {
        title: 'Déplacer au Clic',
        tag: 'Dynamique 1',
        description: 'Cliquez ou touchez n’importe où sur l’écran et le carré doré glissera jusqu’à cet endroit.',
        summary: 'Touchez ou cliquez dans le cadre pour que le carré s’y déplace doucement.',
        speech:
          'Dynamique un : Cliquez ou touchez n’importe où sur l’écran. Le carré doré glissera doucement vers la position appuyée.',
        counterLabel: 'Mouvements effectués',
        hint: 'Cliquez où vous souhaitez guider le carré !',
        prompt: 'Cliquez ici pour déplacer le carré',
        success: '✓ Parfait ! Pratique libre du clic et du déplacement.',
      },
      2: {
        title: 'Toucher l’Objet qui Apparaît',
        tag: 'Dynamique 2',
        description: 'Touchez ou cliquez sur la forme géométrique pour la faire disparaître et découvrir la suivante.',
        summary: 'Touchez ou cliquez sur la pièce pour la faire disparaître et révéler la suivante.',
        speech:
          'Dynamique deux : Cliquez ou touchez directement la forme géométrique. Elle disparaîtra et une autre apparaîtra ailleurs.',
        counterLabel: 'Pièces touchées',
        lastTime: 'Dernier temps',
        hint: 'Touchez la forme géométrique !',
        success: 'Excellente visée et coordination œil-main !',
      },
      3: {
        title: 'Toucher et Glisser',
        tag: 'Dynamique 3',
        description: 'Appuyez et maintenez enfoncé avec le doigt ou la souris pour déplacer la pièce librement.',
        summary: 'Appuyez et maintenez avec le doigt ou la souris pour déplacer l’objet sur l’écran.',
        speech:
          'Dynamique trois : Touchez la pièce bleue et faites-la glisser sur l’écran en maintenant enfoncé. Amenez-la dans la zone verte.',
        counterLabel: 'Cibles atteintes',
        distance: 'Distance',
        drag: 'Glisser',
        moving: 'Déplacement',
        targetZone: 'ZONE CIBLE',
        hint: 'Faites glisser la pièce vers la zone verte !',
        success: 'Superbe contrôle de glissement et motricité !',
      },
      4: {
        title: 'Contrôle aux Flèches (Apprendre à Conduire)',
        tag: 'Dynamique 4',
        deviceNotice: 'Spécial PC / Clavier ou écran tactile',
        description: 'Les flèches s’affichent à l’écran et vous pilotez le véhicule au clavier ou boutons.',
        summary: 'Utilisez les flèches du clavier ou les boutons pour guider votre véhicule et ramasser les pièces.',
        speech:
          'Dynamique quatre : Apprentissage de la conduite avec les flèches ou les boutons à l’écran. Utilisez haut, bas, gauche et droite pour guider le véhicule et récolter les pièces.',
        counterLabel: 'Points / Pièces',
        hint: 'Vous pouvez utiliser le clavier physique (↑ ↓ ← →) ou les boutons tactiles.',
        onScreenControls: 'Contrôles à l’écran (aussi au clavier ↑ ↓ ← →)',
        success: 'Prêt à conduire et maîtriser les jeux de course !',
      },
      5: {
        title: 'Multi-Touch (2 Doigts à la Fois)',
        tag: 'Dynamique 5',
        deviceNotice: 'Spécial mobiles et tablettes tactiles',
        description: 'Possibilité de toucher deux points de l’écran simultanément avec deux doigts.',
        summary: 'Idéal pour mobiles et tablettes. Touchez avec deux doigts en même temps à deux endroits différents.',
        speech:
          'Dynamique cinq : Multi-touch pour mobiles et tablettes. Posez deux doigts sur l’écran en même temps pour pratiquer les appuis simultanés.',
        counterLabel: 'Multi-touch réussis',
        touchTwoFingers: 'Touchez avec 2 doigts en même temps',
        twoFingersDetected: 'Excellent ! 2 doigts détectés simultanément',
        oneFingerDetected: '1 doigt détecté... Posez un autre doigt en même temps',
        simulationCompleted: 'Simulation réussie ! Les deux points sont pressés',
        finger1: 'Doigt 1',
        zoneLeft: 'Zone Gauche',
        finger2: 'Doigt 2',
        zoneRight: 'Zone Droite',
        instructionsTip:
          'Sur PC : Cliquez sur les deux boutons. Sur mobile/tablette : Posez deux doigts en même temps sur l’écran.',
        hint: '',
        success: 'Multi-touch maîtrisé ! Prêt pour les jeux à interaction double.',
      },
      6: {
        title: 'Élimination d’Objets en les Touchant',
        tag: 'Dynamique 6',
        description: 'Des cercles, carrés et triangles apparaissent. Touchez-les un par un pour vider l’écran.',
        summary: 'Touchez les formes (cercles, carrés, triangles, hexagones) une par une pour les supprimer.',
        speech:
          'Dynamique six : Élimination d’objets au toucher. Touchez chaque forme géométrique pour la faire disparaître jusqu’à nettoyer l’écran.',
        counterLabel: 'Restants à l’écran',
        remaining: 'Restants à l’écran',
        totalCleared: 'Total éliminés',
        quantity: 'Quantité :',
        boardCleared: 'Écran Nettoyé !',
        boardClearedDesc: 'Vous avez éliminé toutes les formes avec succès.',
        nextRound: 'Charger le Tour Suivant',
        hint: '',
        success: 'Excellente vitesse de balayage visuel et élimination !',
      },
      7: {
        title: 'Appuyer sur l’Objet Précédent',
        tag: 'Dynamique 7',
        description: 'Deux formes apparaissent. Localisez celle présente depuis le plus longtemps, touchez-la et poursuivez.',
        summary: 'Entre les deux formes, appuyez sur celle présente depuis le plus longtemps (l’objet vétéran).',
        speech:
          'Dynamique sept : Appuyez sur l’objet précédent. Deux objets sont à l’écran. Localisez et touchez celui présent depuis le plus longtemps. Il disparaîtra et un nouveau apparaîtra.',
        counterLabel: 'Réussites d’affilée',
        streak: 'Réussites d’affilée',
        bestStreak: 'Meilleure série',
        hintsActive: 'Indices activés',
        hintsInactive: 'Sans indices',
        initialPrompt: 'Appuyez sur l’objet présent depuis le plus longtemps',
        correctFeedback: 'Correct ! L’objet précédent a disparu. Touchez maintenant celui restant.',
        wrongFeedback: 'C’est le nouveau venu ! Touchez celui qui était déjà présent à l’écran (le vétéran).',
        badgeOlder: 'Précédent (Toucher)',
        badgeNew: 'Nouveau',
        greatMemory: '⭐ Excellente mémoire de travail !',
        hint: '',
        success: 'Capacité de mise à jour temporelle et attention soutenue démontrées !',
      },
      8: {
        title: 'Esquiver la Forme Rebondissante',
        tag: 'Dynamique 8',
        description: 'Faites glisser le carré bleu en évitant la forme rebondissante jusqu’à une vitesse diabolique.',
        summary: 'Faites glisser le carré bleu sur l’écran et évitez que la forme bleue ne vous percute.',
        speech:
          'Dynamique huit : Esquivez la forme rebondissante. Faites glisser le carré bleu en évitant la forme bleue qui rebondit. Plus vous tenez, plus elle accélère jusqu’à une vitesse diabolique.',
        counterLabel: 'Temps',
        level1: 'Niveau 1 : Doux',
        level2: 'Niveau 2 : Dynamique',
        level3: 'Niveau 3 : Rapide',
        level4: 'Niveau 4 : VITESSE DIABOLIQUE ! 🔥',
        time: 'Temps :',
        record: 'Record :',
        readyTitle: 'Prêt à esquiver ?',
        readyDesc:
          'Maintenez le doigt ou la souris sur le carré bleu et déplacez-le sans laisser la forme vous toucher.',
        startNow: 'COMMENCER MAINTENANT',
        contact: 'Collision !',
        survivedPrefix: 'Vous avez tenu',
        survivedMid: 'secondes jusqu’au',
        tryAgain: 'RÉESSAYER',
        playerTag: 'VOUS',
        hint: '',
        success: 'Réflexes et anticipation spatiale de haut niveau !',
      },
    },
  },
};
