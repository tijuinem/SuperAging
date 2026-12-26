import { GameCategory, Language, DifficultyLevel } from '../types';
import { tutorialsTranslations } from './tutorialsTranslations';

export interface GameTranslation {
  title: string;
  /** Texto breve (máximo 40 palabras) para las tarjetas del catálogo. */
  shortDescription: string;
  /** Texto largo que se muestra dentro del juego, en su pantalla de inicio. */
  longDescription?: string;
  benefit: string;
}

export const translations = {
  es: {
    appName: 'SuperAging',
    tagline: 'Juegos cognitivos accesibles y claros',
    heroTitle: 'Entrena tu mente a tu ritmo',
    heroDesc: 'Minijuegos con botones grandes, números claros, sin prisas y sin anuncios.',
    tutorials: tutorialsTranslations.es,
    offlineBadge: '100% Funcional sin Internet',
    heroVersions: {
      label: 'Versión:',
      windows: {
        name: 'Windows',
        hint: 'Descarga desde SourceForge',
        url: 'https://sourceforge.net/projects/superaging/',
      },
      web: {
        name: 'Web',
        devices: 'Android, iOS y tablets',
        hint: 'Jugar online desde el navegador',
        url: 'https://superaging.fancy-queen-d424.workers.dev/',
      },
      installNote: 'Recuerda que puedes instalarlo como app',
      installCta: 'Instalar app',
      installInstructions: 'Instrucciones de instalación',
    },
    nav: {
      tutorials: 'Tutoriales',
      catalog: 'Modo Lúdico',
      serious: 'Modo Serio',
      stats: 'Mi Progreso',
      offline: 'Offline',
      accessibility: 'Ajustes',
      donate: 'Donar',
    },
    headerMenu: {
      title: 'Más opciones',
      infoCredits: 'Información y créditos',
      legal: 'Aviso legal y de salud',
    },
    categories: {
      todos: 'Todos',
      matematicos: 'Matemáticos',
      logica: 'Lógica',
      puzzles: 'Puzzles',
      arcade: 'Arcade',
      habilidad: 'Habilidad',
      multitarea: 'Multitarea',
      'modo-serio': 'Modo Serio',
    } as Record<GameCategory, string>,
    difficulty: {
      easy: 'Fácil',
      medium: 'Medio',
      hard: 'Avanzado',
    } as Record<DifficultyLevel, string>,
    common: {
      playNow: 'JUGAR AHORA',
      backToMenu: 'Volver al Menú',
      playAgain: 'Jugar Otra Vez',
      backToLibrary: 'Volver al Modo Lúdico',
      searchPlaceholder: 'Buscar juego...',
      onlyFavorites: 'Favoritos',
      timesPlayed: 'partidas',
      record: 'Récord',
      points: 'Puntos',
      stars: 'Estrellas',
      hits: 'Aciertos',
      time: 'Tiempo',
      attempts: 'Intentos',
      round: 'Ronda',
      hint: 'Pista',
      listen: 'Escuchar',
      installApp: 'Instalar App',
      installIOS: 'Instalar en iPhone',
      level: 'Nivel de Dificultad',
      level1Desc: 'Pausado',
      level2Desc: 'Normal',
      level3Desc: 'Reto',
      startPlaying: 'Comenzar',
      completedTitle: '¡Bien Hecho!',
      completedDesc: 'Excelente sesión de ejercicio mental.',
      noGamesFound: 'No encontramos ningún juego con estos filtros',
      showAll: 'Mostrar Todos',
      previous: 'Anterior',
      next: 'Siguiente',
      pageLabel: 'Página',
      moreResults: 'Siguiente para ver más resultados',
      fullscreen: 'Pantalla completa',
      exitFullscreen: 'Salir de pantalla completa',
      fullscreenHint: 'Pulsa Esc o el botón para salir',
    },
    settingsModal: {
      title: 'Ajustes de Visibilidad',
      subtitle: 'Comodidad para ojos y oídos',
      fontSize: 'Tamaño de Letra',
      sizeNormal: 'Estándar',
      sizeLarge: 'Grande',
      sizeExtraLarge: 'Muy Grande',
      highContrast: 'Modo Contraste Alto',
      highContrastDesc: 'Fondo negro y bordes amarillos luminosos',
      narration: 'Voz Narradora',
      narrationDesc: 'Lee preguntas y pistas en voz alta',
      testVoice: 'Probar voz ahora',
      testVoicePrompt: 'Hola. Bienvenido a SuperAging.',
      sounds: 'Efectos de Sonido',
      soundsDesc: 'Tonos suaves al pulsar o acertar',
      saveAndClose: 'Guardar y Continuar',
    },
    creditsModal: {
      title: 'Créditos & Versión',
      subtitle: 'Información técnica y metodológica de SuperAging',
      appVersionLabel: 'VERSIÓN DE LA APLICACIÓN',
      appVersionValue: 'SuperAging v2.8.0',
      appBuild: 'Build 2026.12 • Estimulación Cognitiva Accesible y Verificada',
      badgeVerified: 'PWA / Verificado',
      badgeFreeTag: 'EDICIÓN LIBRE · COMUNIDAD',
      badgeFreePill: 'Versión FREE',
      freeTitle: 'Versión FREE de Acceso Completo',
      freeDesc: 'Estás utilizando la versión FREE con acceso completo al método SuperAging. Creada para ejercitar la mente de personas mayores de forma clara, accesible y sin barreras.',
      supportNote: 'Proyecto independiente · Creado con cariño para personas mayores y sus familias',
      legalTitle: 'Aviso Legal, Salud y Responsabilidad',
      medicalDisclaimerTitle: 'Aviso de Salud y Descargo Médico',
      medicalDisclaimerText: 'SuperAging es una aplicación diseñada con fines lúdicos, culturales y de entretenimiento cognitivo saludable. Ninguno de sus ejercicios, resultados, puntuaciones o análisis constituye un diagnóstico médico, evaluación clínica, terapia neuropsicológica ni tratamiento sanitario. Si experimentas o sospechas problemas de memoria, atención, desorientación o cualquier afección neurológica, consulta siempre con un médico o especialista cualificado.',
      privacyTitle: 'Privacidad y Protección de Datos (100% Local)',
      privacyText: 'Privacidad garantizada por diseño. SuperAging funciona de manera autónoma, no recopila datos de carácter personal, no utiliza cookies de seguimiento, no incluye anuncios publicitarios ni transmite tus partidas a servidores externos. Todas tus puntuaciones, ajustes y preferencias se almacenan exclusivamente en la memoria local de tu propio navegador y dispositivo.',
      termsTitle: 'Responsabilidad y Uso Razonable',
      termsText: 'El uso de los minijuegos se realiza bajo la propia responsabilidad del usuario. Se recomienda jugar a un ritmo cómodo y pausado, realizando descansos regulares ante cualquier sensación de fatiga visual o cansancio. Los desarrolladores no asumen responsabilidad alguna derivada del uso indebido o de expectativas fuera del ámbito lúdico.',
      ipTitle: 'Propiedad Intelectual y Licencia',
      ipText: 'Código y contenidos publicados bajo Licencia Creative Commons Atribución 4.0 Internacional (CC BY 4.0). Se autoriza su libre uso, distribución y adaptación siempre que se cite la autoría original y fuentes.',
      license: 'Licencia CC BY 4.0 · Distribución libre citando autoría y fuentes',
      developer: 'Desarrollado por @garba · www.zainder.com',
      close: 'Cerrar',
    },
    donateModal: {
      title: 'Apoyar el Proyecto',
      subtitle: 'Tu ayuda mantiene SuperAging gratuito y sin anuncios',
      heartTitle: '¿Te gusta SuperAging?',
      intro: 'SuperAging es un proyecto independiente, gratuito y sin publicidad. No hay suscripciones ni funciones bloqueadas: todos los ejercicios están disponibles para todo el mundo.',
      whyTitle: '¿Por qué donar?',
      whyText: 'Las donaciones ayudan a cubrir el mantenimiento, las pruebas de accesibilidad y el desarrollo de nuevos ejercicios. Cualquier cantidad, por pequeña que sea, suma.',
      amountTitle: 'Elige el importe de tu donación',
      amountText: 'Selecciona una cantidad o elige "Otra cantidad" para escribir tú mismo el importe.',
      amountFree: 'Otra cantidad',
      stayTitle: 'Pago seguro con PayPal',
      stayText: 'Al pulsar "Donar con PayPal" se abrirá una ventana segura de PayPal dentro de la propia aplicación, donde completarás la donación. No necesitas registrarte en SuperAging ni facilitar datos personales: la aplicación no guarda nada de esa operación.',
      privacyNote: 'Pago procesado por PayPal · Sin registro · Sin datos personales guardados',
      donateButton: 'Donar con PayPal',
      close: 'Cerrar',
    },
    legalView: {
      title: 'Términos, Licencia y Privacidad',
      subtitle: 'Condiciones de uso del software, licencia CC BY 4.0 y política de privacidad local.',
      badgeCC: 'CC BY 4.0',
      tabs: {
        all: 'Documento Completo',
        license: 'Licencia CC BY 4.0',
        privacy: 'Privacidad y Datos',
        terms: 'Términos y Garantía',
      },
      highlights: {
        cc: {
          title: 'Licencia CC BY 4.0',
          text: 'Distribución y uso libre citando autoría y fuentes.',
        },
        onDevice: {
          title: '100% On-Device',
          text: 'Ningún dato se transmite a servidores externos o a la nube.',
        },
        free: {
          title: 'Software Gratuito',
          text: 'Sin muros de pago. Donaciones voluntarias para el proyecto.',
        },
      },
      sections: {
        s1: {
          title: '1. AVISO LEGAL Y RESPONSABLE',
          content: 'La aplicación SuperAging es desarrollada y gestionada por @garba, con domicilio a efectos de contacto en Madrid, España y correo electrónico de soporte: info@zainder.com.',
        },
        s2: {
          title: '2. PRIVACIDAD Y PROTECCIÓN DE DATOS (RGPD)',
          content: 'En cumplimiento del Reglamento (UE) 2016/679 (RGPD):\n- Almacenamiento Local: SuperAging funciona de manera autónoma y no transmite datos a servidores externos. Los datos de progreso, puntuaciones y preferencias se guardan exclusivamente en el almacenamiento local (LocalStorage) de tu dispositivo.\n- Sin seguimiento ni análisis: No utilizamos cookies de rastreo, analíticas de terceros ni redes publicitarias.\n- Control de tus datos: Puedes borrar todo tu historial y datos guardados en cualquier momento limpiando los datos de la aplicación o desinstalándola.',
        },
        s3: {
          title: '3. SALUD Y DESCARGO DE RESPONSABILIDAD MÉDICA',
          content: 'SuperAging es una aplicación diseñada exclusivamente con fines lúdicos, culturales y de entretenimiento cognitivo.\n- No es un producto sanitario: Ninguno de sus ejercicios, resultados, puntuaciones o análisis constituye evaluación clínica, diagnóstico médico, terapia neuropsicológica ni tratamiento sanitario en el marco del Reglamento (UE) 2017/745 sobre productos sanitarios.\n- Recomendación: Si experimentas o sospechas problemas de memoria, atención o cualquier afección neurológica, consulta siempre con un profesional sanitario cualificado.',
        },
        s4: {
          title: '4. USO RAZONABLE Y ACCESIBILIDAD',
          content: 'Se recomienda un uso pausado, realizando descansos regulares para evitar fatiga visual. Estamos comprometidos con la accesibilidad de nuestras interfaces para personas mayores. Si encuentras alguna dificultad de lectura o navegación, contáctanos en info@zainder.com.',
        },
        s5: {
          title: '5. PROPIEDAD INTELECTUAL Y LICENCIA',
          content: 'Salvo que se indique lo contrario, el código fuente, los textos y los recursos gráficos de SuperAging se distribuyen bajo la Licencia Creative Commons Atribución 4.0 Internacional (CC BY 4.0). Puedes compartir y adaptar el material siempre que otorgues el crédito correspondiente a @garba y referencies www.zainder.com.',
        },
        s6: {
          title: '6. LEY APLICABLE Y JURISDICCIÓN',
          content: 'El presente aviso legal se rige por la legislación de España.',
        },
      },
    },
    statsView: {
      activeStreak: 'Racha Activa',
      days: 'Días',
      day: 'Día',
      gamesCompleted: 'Partidas Jugadas',
      starsEarned: 'Estrellas Ganadas',
      breakdownTitle: 'Registro por Juego',
      breakdownDesc: 'Tus mejores marcas en cada ejercicio.',
      notPlayedYet: 'Sin jugar',
      backupTitle: 'Copia de Seguridad',
      backupDesc: 'Guarda o restaura tus puntos en este dispositivo.',
      downloadBackup: 'Descargar Copia (.json)',
      restoreBackup: 'Restaurar Copia',
      restoredSuccess: '¡Progreso restaurado correctamente!',
      restoredError: 'Error: Archivo inválido.',
    },
    games: {
      'math-sums': {
        title: 'Cálculo Dorado',
        shortDescription: 'Sumas y restas claras con números grandes y ritmo relajado.',
        longDescription:
          'Sumas y restas claras con números grandes y ritmo relajado. Elige la dificultad y resuelve cada operación tocando la respuesta correcta entre las opciones que aparecen. No hay límite de tiempo: puedes pensar con calma, y si te equivocas el juego te muestra de nuevo el resultado. Cuantos más aciertos seguidos consigas, mejor será tu marca final.',
        benefit: 'Cálculo mental y atención',
      },
      'memory-cards': {
        title: 'Parejas de la Mente',
        shortDescription: 'Encuentra las parejas con fichas ilustradas, alto contraste y pistas.',
        longDescription:
          'Encuentra las parejas con fichas ilustradas, con alto contraste y pistas visuales. Levanta dos cartas por turno y memoriza dónde estaba cada dibujo: cuando aciertes una pareja se queda destapada y cuando falles las dos cartas se vuelven a tapar. Elige entre tres niveles de dificultad, desde unas pocas cartas hasta un tablero completo con muchas más parejas.',
        benefit: 'Memoria visual y concentración',
      },
      'word-search': {
        title: 'Sopa de Letras',
        shortDescription: 'Descubre palabras familiares con letras grandes y legibles.',
        longDescription:
          'Descubre palabras familiares escondidas en la sopa de letras. Las letras son grandes y legibles y la lista de palabras se muestra siempre a la vista para que no tengas que memorizarla. Arrastra el dedo o el ratón desde la primera hasta la última letra para marcar cada palabra. En el nivel fácil la cuadrícula es pequeña y las palabras van en horizontal y en vertical.',
        benefit: 'Agilidad léxica y rastreo',
      },
      'simon-sequence': {
        title: 'Secuencia Sonora',
        shortDescription: 'Memoriza y repite melodías con botones luminosos.',
        longDescription:
          'Memoriza y repite melodías con botones luminosos. El juego enciende una secuencia de colores y sonidos y tú debes repetirla en el mismo orden tocando los botones. Cada vez que aciertas, la secuencia crece un paso más. Si te equivocas, la partida termina y puedes volver a empezar con la misma dificultad sin prisas.',
        benefit: 'Memoria auditiva y ritmo',
      },
      'precision-tap': {
        title: 'Toque Ágil',
        shortDescription: 'Toca los discos dorados con calma y precisión manual.',
        longDescription:
          'Toca los discos dorados con calma y precisión manual. Los discos aparecen en distintas posiciones de la pantalla y debes pulsarlos antes de que desaparezcan. Al principio son grandes y permanecen mucho tiempo a la vista; con los niveles se hacen más pequeños y duran menos. Importa acertar, no correr: cada fallo te resta unos puntos.',
        benefit: 'Coordinación ojo-mano',
      },
      'dual-focus': {
        title: 'Doble Enfoque',
        shortDescription: 'Comprueba el color y la dirección al mismo tiempo.',
        longDescription:
          'Comprueba el color y la dirección al mismo tiempo. En cada ronda verás una flecha de un color y deberás indicar hacia dónde apunta y de qué color es, sin dejarte llevar por la prisa. Los niveles añaden más combinaciones y algo menos de tiempo para responder. Es un ejercicio de atención dividida que puedes jugar tranquilamente sentado.',
        benefit: 'Atención dividida y flexibilidad',
      },
      'neurorzer-car': {
        title: 'NeuroRazer I',
        shortDescription: 'Esquiva los coches y pulsa los puntos amarillos en un trepidante arcade cenital.',
        longDescription:
          'Esquiva los coches y pulsa los puntos amarillos en un trepidante arcade cenital. Tu coche avanza solo por la carretera: tú mueves la dirección para esquivar el tráfico y, al mismo tiempo, tocas los puntos dorados que aparecen para sumar puntos. Un choque cuesta una vida y al tercero se acaba la partida. El nivel fácil va más despacio y con menos coches en la calzada.',
        benefit: 'Atención dividida, reflejos y coordinación viso-motora',
      },
      'neurorzer-car-2': {
        title: 'NeuroRazer II',
        shortDescription: 'Conduce por un circuito con curvas dinámicas, esquiva el tráfico y pulsa los puntos amarillos.',
        longDescription:
          'Conduce por un circuito con curvas dinámicas: la carretera se dobla a izquierda y a derecha mientras esquivas el tráfico y pulsas los puntos amarillos. El nivel 2 añade más curvas y más coches, y el nivel 3 todavía más tráfico. Tienes tres vidas y la velocidad sube poco a poco. La clave es mirar lejos y anticipar la curva antes de llegar.',
        benefit: 'Anticipación espacial, curvas, atención dividida y reflejos',
      },
      'neurorzer-car-3': {
        title: 'NeuroRazer III',
        shortDescription: 'Conducción en falso 3D con curvas, desniveles y colinas al más puro estilo arcade clásico.',
        longDescription:
          'Conducción en falso 3D con curvas, desniveles y colinas al más puro estilo arcade clásico. La carretera sube y baja, y tú debes mantener el coche en la calzada mientras esquivas el tráfico y tocas los puntos amarillos. En el nivel fácil hay pocos coches y las colinas son suaves; en el difícil el tráfico es constante y los desniveles están muy marcados.',
        benefit: 'Percepción de profundidad, reflejos 3D y atención multitarea',
      },
      'el-tunel': {
        title: 'El Túnel',
        shortDescription: 'Calcula la velocidad y frena los objetos justo antes de la meta a cuadros sin pasarte.',
        longDescription:
          'Calcula la velocidad y frena los objetos justo antes de la meta a cuadros sin pasarte. En cada ronda aparece un objeto que corre hacia la línea de meta: toca la pantalla para frenarlo y clava el cálculo lo más cerca posible de la meta sin cruzarla. Si te pasas, pierdes la ronda. El nivel 1 es permisivo y el nivel 3 exige mucha precisión.',
        benefit: 'Estimación de velocidad, cálculo ciego de trayectoria y precisión temporal',
      },
      'contenedores-magicos': {
        title: 'Contenedores Mágicos',
        shortDescription: 'Clasifica los residuos en sus contenedores correspondientes antes de que caigan al suelo.',
        longDescription:
          'Clasifica los residuos en sus contenedores correspondientes antes de que caigan al suelo. Los objetos aparecen en la parte superior y caen despacio: arrástralos hasta el contenedor del color correcto. Cada acierto suma puntos y cada fallo resta una vida. En los niveles altos los objetos caen más rápido y aparecen categorías nuevas que clasificar.',
        benefit: 'Habilidad motriz, categorización rápida, flexibilidad cognitiva y memoria de trabajo',
      },
      'dual-n-back': {
        title: 'N pasos atrás',
        shortDescription: 'Entrena tu memoria de trabajo ejecutiva con el riguroso paradigma Dual N-Back.',
        benefit: 'Memoria de trabajo (WMC), control inhibitorio y actualización mental',
      },
      'el-clasificador': {
        title: 'El Clasificador',
        shortDescription: 'Frena tus impulsos en tres fases: responde rápido a los estímulos permitidos y detente ante las señales prohibidas.',
        benefit: 'Control inhibitorio, autocontrol psicomotriz y cancelación de acción',
      },
      'flexi-mente': {
        title: 'FlexiMente',
        shortDescription: 'Descubre la regla oculta para clasificar cada carta y adáptate cuando cambie sin avisar.',
        benefit: 'Flexibilidad cognitiva, cambio de regla (set-shifting) y superación de la perseveración',
      },
      'atencion-fraccionada': {
        title: 'Atención Fraccionada',
        shortDescription: 'Responde hacia dónde apunta la flecha central de la hilera ignorando los flancos, atento a las pistas previas.',
        benefit: 'Alerta, orientación espacial y control ejecutivo (resistencia a la interferencia visual)',
      },
      'planificacion': {
        title: 'Planificación',
        shortDescription: 'Clasifica elementos en tu bandeja mientras recuerdas por ti mismo ejecutar tus pendientes a tiempo.',
        benefit: 'Memoria prospectiva, planificación temporal y multitarea (recordar intenciones futuras)',
      },
      'conecta-puntos-letras': {
        title: 'Conecta puntos y letras',
        shortDescription: 'Une con un trazo continuo los círculos en orden: números, o alternando números y letras, en el menor tiempo posible.',
        benefit: 'Velocidad de procesamiento visual, rastreo óculo-motor y alternancia cognitiva (TMT)',
      },
      'memoria-numeros': {
        title: 'Memoria de números',
        shortDescription: 'Recuerda una serie de cifras y repítela en el mismo orden o al revés.',
        longDescription:
          'Memoriza una serie de cifras que aparecen una a una y repítela con el teclado en pantalla. En los niveles fáciles la serie es corta y en orden directo; en el nivel difícil debes repetirla al revés, empezando por la última cifra. Si aciertas, la serie se alarga un poco; si fallas, se acorta. Al final verás cuántas cifras has llegado a retener.',
        benefit: 'Memoria auditiva-verbal, bucle fonológico y manipulación de secuencias numéricas',
      },
      'bloques-espaciales': {
        title: 'Secuencia de bloques espaciales',
        shortDescription: 'Observa qué bloques se iluminan en orden y tócalos en la misma secuencia.',
        longDescription:
          'Observa los bloques que se iluminan uno a uno y repite la secuencia tocándolos en el mismo orden. En el nivel difícil hay que reproducirla al revés, empezando por el último bloque encendido. Si aciertas, la secuencia crece; si fallas, se acorta. Entrena la memoria visual espacial, esa que usamos para recordar dónde hemos dejado las cosas.',
        benefit: 'Memoria operativa visoespacial, agenda visoespacial y orientación espacial',
      },
      'simon-animales': {
        title: 'Sonidos de Animales',
        shortDescription: 'Memoriza y repite secuencias sonoras con animales ilustrados.',
        longDescription:
          'Memoriza y repite secuencias sonoras con animales ilustrados. El juego presenta una serie de animales con su sonido y tú debes repetirla en el mismo orden tocando cada dibujo. Hay niveles fácil (3 animales), medio (4) y experto (6), y un botón para volver a escuchar la secuencia si la necesitas. El ritmo es tranquilo y sin reloj.',
        benefit: 'Memoria auditiva secuencial, asociación de estímulos sonoros y atención',
      },
      'el-bombardero': {
        title: 'El Bombardero',
        shortDescription: 'Arcade clásico con multitarea: suelta bombas para despejar edificios, aterriza y recuerda los códigos de radio del piloto.',
        longDescription:
          'Arcade de aviación con multitarea: suelta bombas para despejar los edificios y aterriza para repostar. Cada edificio aguanta un número distinto de impactos, así que algunas demoliciones necesitan varias bombas seguidas. Al aterrizar se te pedirá un código de radio que debes recordar para volver a despegar. El nivel fácil perdona más los choques y regala vidas extra.',
        benefit: 'Coordinación visomotriz, cálculo de trayectorias, demolición aleatoria y memoria de trabajo',
      },
      'escape-laberinto': {
        title: 'Escape del Laberinto',
        shortDescription: 'Guía la esfera azul por el laberinto hasta la meta esquivando paredes.',
        longDescription:
          'Guía la esfera azul por el laberinto hasta la meta. El nivel 1 es muy fácil y está muy despejado; en los niveles siguientes hay más pasos cerrados y más recodos. Puedes mover la esfera con el mando táctil en pantalla o con las flechas del teclado, y por el camino encontrarás estrellas coleccionables. Si tocas las paredes la esfera se detiene, pero no pierdes vidas.',
        benefit: 'Planificación espacial, psicomotricidad fina y anticipación de rutas',
      },
      'dibuja-memoria': {
        title: 'Dibuja de Memoria',
        shortDescription: 'Observa una figura geométrica durante unos segundos y reprodúcela fielmente en el lienzo.',
        longDescription:
          'Observa una figura geométrica durante unos segundos y reprodúcela fielmente en el lienzo. La figura desaparece antes de empezar a dibujar, así que debes guardarla en la memoria y trazar de oído. Cuanto más se parezca tu dibujo al original, mejor puntuación obtendrás. El nivel fácil usa figuras sencillas y da más tiempo para mirarlas; el difícil complica la forma.',
        benefit: 'Memoria visual icónica a corto plazo y reproducción gráfica visoespacial',
      },
      'recoge-objetos': {
        title: 'Recoge Objetos',
        shortDescription: 'Mueve la cesta para recoger las formas que caen antes de que toquen el suelo.',
        longDescription:
          'Mueve la cesta arrastrándola con el dedo o el ratón para recoger las formas que caen antes de que toquen el suelo. Cada forma recogida suma puntos y cada una que se cae resta una vida. En el nivel 3 aparecen además bombas: esquívalas y no las recojas. Hay tres niveles, con objetos cada vez más rápidos y más variados.',
        benefit: 'Coordinación visomotriz, tiempo de reacción y control inhibitorio',
      },
      'recoge-numeros': {
        title: 'Recoge Números',
        shortDescription: 'Atrapa los números del 0 al 9 con la cesta y resuelve la suma de cada tanda.',
        longDescription:
          'Atrapa los números del 0 al 9 con la cesta. Cada tanda el juego se detiene y te pregunta cuánto es la suma con 3 opciones a elegir: toca la correcta para seguir jugando. Si fallas pierdes puntos, pero puedes continuar sin problema. El nivel fácil usa números pequeños y tandas cortas, y el difícil pide sumas más largas.',
        benefit: 'Cálculo mental rápido, memoria de trabajo y coordinación visomotriz',
      },
      'globo-ascenso': {
        title: 'Ascenso con Globos',
        shortDescription: 'Vas cayendo y debes agarrar los globos que suben por los laterales: cada uno te hace subir un poco. Si tocas el suelo, se acaba la partida. El nivel 3 añade globos negros que te empujan hacia abajo.',
        longDescription:
          'Vas cayendo despacio por el cielo y debes agarrar los globos que suben por los laterales: cada globo que atrapas te hace subir un poco. Si tocas el suelo, se acaba la partida. Los globos aparecen de uno en uno y llegan a distinta altura, así que hay que colocarse sin prisa pero sin dormirse. Hay tres niveles: en el fácil los globos son grandes y abundantes; en el difícil escasean; y el nivel 3 añade globos negros que te empujan hacia abajo.',
        benefit: 'Atención sostenida, coordinación visomotriz y control inhibitorio',
      },
      'abuelo-volador': {
        title: 'El Abuelo Volador',
        shortDescription: 'Ayuda al abuelo a volar entre las tuberías dando aleteos: cada toque le hace subir un poco. Debe pasar por los huecos sin chocar con los tubos. En fácil es muy tranquilo, con vidas extra y huecos muy amplios.',
        longDescription:
          'Ayuda al abuelo a volar entre las tuberías dando aleteos: cada toque le hace subir un poco y, si dejas de tocar, cae poco a poco. Debe pasar por los huecos sin chocar con los tubos, y cada tubo golpeado cuesta una vida. Hay tres niveles: el fácil es muy tranquilo, con vidas extra y huecos muy amplios; el medio estrecha los huecos; y el difícil exige aleteos cortos y precisos.',
        benefit: 'Coordinación visomotriz, tiempo de reacción y atención sostenida',
      },
      'salta-fuego': {
        title: 'Salta el Fuego',
        shortDescription: 'Las bolas de fuego ruedan por el suelo y debes saltarlas. Pulsa otra vez en el aire para el salto doble. Nivel 1 por un lado, nivel 2 por los dos lados y nivel 3 con un cuervo.',
        longDescription:
          'Las bolas de fuego ruedan por el suelo y debes saltarlas con el abuelo. Pulsa otra vez mientras estás en el aire para hacer el salto doble y alcanzar más distancia. En el nivel 1 las bolas llegan solo por un lado; en el 2, por los dos lados a la vez; y en el 3 aparece además un cuervo que sobrevuela la pista. Chocar con una bola o con el cuervo cuesta una vida.',
        benefit: 'Reflejos, control inhibitorio y coordinación visomotriz',
      },
      'imagen-clonada': {
        title: 'La Imagen Clonada',
        shortDescription: 'Arriba se muestra un collage de figuras geométricas. Abajo aparecen tres imágenes casi idénticas y debes tocar la que es exactamente igual.',
        longDescription:
          'Arriba se muestra un collage de figuras geométricas. Abajo aparecen tres imágenes casi idénticas y debes tocar la que es exactamente igual, sin dejarte engañar por pequeños cambios de tamaño, posición o color. El nivel 1 usa 2 o 3 figuras; el nivel 2, de 4 a 6; y el nivel 3, de 7 a 8. Cada acierto suma puntos y cada fallo te resta unos pocos.',
        benefit: 'Percepción visual, atención sostenida y discriminación de detalles',
      },
      'simbolo-clonado': {
        title: 'El Símbolo Clonado',
        shortDescription: 'Arriba aparece un símbolo con un color. Abajo hay cuatro casillas y solo una coincide en el símbolo y en el color.',
        longDescription:
          'Arriba aparece un símbolo con un color. Abajo hay cuatro casillas y solo una coincide a la vez en el símbolo y en el color: toca esa. El nivel 1 usa letras; el nivel 2, números del 0 al 10; y el nivel 3 mezcla letras y números y, cada diez apariciones, te pide sumar los números que has visto.',
        benefit: 'Atención selectiva, reconocimiento de colores y cálculo mental',
      },
      'verdad-o-mentira': {
        title: '¿Verdad o Mentira?',
        shortDescription: 'Debes decidir si el texto describe correctamente lo que ves. ¡Cuidado con el color de las palabras!',
        longDescription:
          'Debes decidir si el texto describe correctamente lo que ves. Cada ronda muestra una frase sobre un dibujo o un color y dos botones: Verdad o Mentira. ¡Cuidado con el color de las palabras, porque a veces el texto y la tinta no coinciden! Responde con calma: el nivel fácil da más tiempo entre rondas para pensar.',
        benefit: 'Atención, inhibición cognitiva y velocidad de procesamiento',
      },
      'stroop-colores': {
        title: 'El Reto de los Colores',
        shortDescription: 'Inhibe la lectura automática y responde al color de la tinta ignorando el texto de la palabra.',
        longDescription:
          'Inhibe la lectura automática y responde al color de la tinta ignorando lo que dice la palabra. Se muestra una palabra escrita con un color distinto del que nombra y tú debes tocar el color de la tinta. Cuanto más rápido y más acertado, mejor será tu marca. Es la adaptación del clásico efecto Stroop y tiene tres niveles de velocidad.',
        benefit: 'Control inhibitorio, resistencia a la interferencia cognitiva y velocidad de procesamiento',
      },
      'tele-tenis': {
        title: 'Tele Tenis',
        shortDescription: 'Juego de palas clásico en pantalla horizontal: mueve tu pala y devuelve la pelota. En el nivel 2 cambias de lado al llegar el contador a cero y en el nivel 3 unos globos cruzan la pista.',
        longDescription:
          'Juego de palas clásico en pantalla horizontal: mueve tu pala con el dedo o el ratón y devuelve la pelota contra la pared del rival. En el nivel 2 aparece un contador de 3 a 1 y, al llegar a cero, cambias de lado y pasas a controlar la pala contraria. En el nivel 3, además, unos globos cruzan la pista y la pelota cambia de color al tocarlos.',
        benefit: 'Atención dividida, flexibilidad cognitiva y coordinación visomotriz',
      },
      'rompe-paredes': {
        title: 'Rompe Paredes',
        shortDescription: 'El clásico juego de barra y pelota, bien sencillo: mueve la barra y rompe todos los ladrillos sin que la pelota caiga. En la fase 3 aparece un cuervo al que puedes dar la vuelta al juego con un clic.',
        longDescription:
          'El clásico juego de barra y pelota, en pantalla vertical y bien sencillo: mueve la barra para que la pelota rebote y rompe todos los ladrillos sin que caiga al suelo. En la fase 1 hay pocos ladrillos y se añade un par por pantalla; en la fase 2 aparece un cuervo que puedes eliminar con un clic para ganar puntos; y en la fase 3, cada clic sobre el cuervo da la vuelta al juego.',
        benefit: 'Coordinación visomotriz, atención sostenida y flexibilidad cognitiva',
      },
      'recoge-pastillas': {
        title: 'Recoge Pastillas',
        shortDescription: 'Recorre el laberinto con el abuelo y recoge todas las pastillas esquivando a los pajarrakos que te persiguen. Cada nivel cambia el tamaño del laberinto y el número de pajarrakos.',
        longDescription:
          'Recorre el laberinto con el abuelo y recoge todas las pastillas esquivando a los pajarrakos que te persiguen. En la fase fácil el laberinto es pequeño y hay un solo pajarrako; en la media, el laberinto es mayor y hay dos pajarrakos; y en la difícil, el laberinto es el más grande y hay cuatro pajarrakos más rápidos. En las esquinas hay pastillas doradas que valen puntos extra.',
        benefit: 'Orientación espacial, atención sostenida y planificación de rutas',
      },
      'escuadron-estelar': {
        title: 'Escuadrón Estelar',
        shortDescription: 'El abuelo pilota su nave en el espacio y debe defenderse de un escuadrón de invasores. Muévete a izquierda y derecha, dispara para derribarlos y cuidado con los picados.',
        longDescription:
          'El abuelo pilota su nave en el espacio y debe defenderse de un escuadrón de invasores. Muévete a izquierda y derecha y dispara para derribarlos. Los invasores se balancean en formación y, de vez en cuando, se lanzan en picado hacia ti disparando. Las naves moradas son las líderes y valen más puntos. En la fase fácil hay pocos invasores y picados lentos; en la media, más invasores y picados frecuentes; y en la difícil, la formación es la más grande y los picados son continuos.',
        benefit: 'Atención visual, coordinación óculo-manual y tiempo de reacción',
      },
      'fotografo-barrio': {
        title: 'El Fotógrafo del Barrio',
        shortDescription: 'Eres el fotógrafo del barrio. Recorre las calles con el encuadre de tu cámara y hazle una foto a la persona que te piden. Si no la ves, una mano te indicará hacia dónde está.',
        longDescription:
          'Eres el fotógrafo del barrio: recorre las calles con la cámara y hazle una foto a la persona que te piden. En las ventanas de las casas aparece gente y, si la persona del encargo no está a la vista, una mano con el dedo te indicará hacia dónde está. Cada cierto número de fotos se agota el carrete: púlsalo cuando brille para cargar otro. No hay prisa, los vecinos te esperan sin límite de tiempo. En la fase fácil el barrio mide dos pantallas de ancho; en la media, tres pantallas de ancho y dos de alto; y en la difícil, cuatro pantallas de ancho y dos de alto.',
        benefit: 'Atención visual, exploración del entorno y coordinación óculo-manual',
      },
    } as Record<string, GameTranslation>,
  },
  en: {
    appName: 'SuperAging',
    tagline: 'Accessible and clear cognitive games',
    heroTitle: 'Train your mind at your own pace',
    heroDesc: 'Mini-games with large buttons, clear numbers, no rush and no ads.',
    tutorials: tutorialsTranslations.en,
    offlineBadge: '100% Offline Ready',
    heroVersions: {
      label: 'Version:',
      windows: {
        name: 'Windows',
        hint: 'Download from SourceForge',
        url: 'https://sourceforge.net/projects/superaging/',
      },
      web: {
        name: 'Web',
        devices: 'Android, iOS and tablets',
        hint: 'Play online in your browser',
        url: 'https://superaging.fancy-queen-d424.workers.dev/',
      },
      installNote: 'Remember you can install it as an app',
      installCta: 'Install app',
      installInstructions: 'Installation instructions',
    },
    nav: {
      tutorials: 'Tutorials',
      catalog: 'Modo Lúdico',
      serious: 'Serious Mode',
      stats: 'My Progress',
      offline: 'Offline',
      accessibility: 'Settings',
      donate: 'Donate',
    },
    headerMenu: {
      title: 'More options',
      infoCredits: 'Info & credits',
      legal: 'Legal & health notice',
    },
    categories: {
      todos: 'All',
      matematicos: 'Math',
      logica: 'Logic',
      puzzles: 'Puzzles',
      arcade: 'Arcade',
      habilidad: 'Skill',
      multitarea: 'Multitask',
      'modo-serio': 'Serious Mode',
    } as Record<GameCategory, string>,
    difficulty: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Advanced',
    } as Record<DifficultyLevel, string>,
    common: {
      playNow: 'PLAY NOW',
      backToMenu: 'Back to Menu',
      playAgain: 'Play Again',
      backToLibrary: 'Back to Playful Mode',
      searchPlaceholder: 'Search games...',
      onlyFavorites: 'Favorites',
      timesPlayed: 'times',
      record: 'Best',
      points: 'Points',
      stars: 'Stars',
      hits: 'Correct',
      time: 'Time',
      attempts: 'Attempts',
      round: 'Round',
      hint: 'Hint',
      listen: 'Listen',
      installApp: 'Install App',
      installIOS: 'Install on iPhone',
      level: 'Difficulty Level',
      level1Desc: 'Relaxed',
      level2Desc: 'Standard',
      level3Desc: 'Challenge',
      startPlaying: 'Start',
      completedTitle: 'Well Done!',
      completedDesc: 'Great session of mental exercise.',
      noGamesFound: 'No games match your search filters',
      showAll: 'Show All Games',
      previous: 'Previous',
      next: 'Next',
      pageLabel: 'Page',
      moreResults: 'Next to see more results',
      fullscreen: 'Full screen',
      exitFullscreen: 'Exit full screen',
      fullscreenHint: 'Press Esc or the button to exit',
    },
    settingsModal: {
      title: 'Display & Audio Settings',
      subtitle: 'Comfortable for eyes and ears',
      fontSize: 'Text Size',
      sizeNormal: 'Standard',
      sizeLarge: 'Large',
      sizeExtraLarge: 'Extra Large',
      highContrast: 'High Contrast Mode',
      highContrastDesc: 'Pure black background and vivid yellow borders',
      narration: 'Voice Reader',
      narrationDesc: 'Reads questions and hints out loud',
      testVoice: 'Test voice now',
      testVoicePrompt: 'Hello. Welcome to SuperAging.',
      sounds: 'Sound Effects',
      soundsDesc: 'Gentle tones when tapping or scoring',
      saveAndClose: 'Save and Continue',
    },
    creditsModal: {
      title: 'Credits & Version',
      subtitle: 'Technical and methodological information of SuperAging',
      appVersionLabel: 'APPLICATION VERSION',
      appVersionValue: 'SuperAging v2.8.0',
      appBuild: 'Build 2026.12 • Accessible Cognitive Stimulation Verified',
      badgeVerified: 'PWA / Verified',
      badgeFreeTag: 'FREE EDITION · COMMUNITY',
      badgeFreePill: 'FREE Version',
      freeTitle: 'Full Access FREE Version',
      freeDesc: 'You are using the FREE version with full access to SuperAging games and exercises. Built to engage seniors\' minds clearly, accessibly, and without barriers.',
      supportNote: 'Independent project · Crafted with care for seniors and their families',
      legalTitle: 'Legal Notice, Health & Liability',
      medicalDisclaimerTitle: 'Health Notice & Medical Disclaimer',
      medicalDisclaimerText: 'SuperAging is an application designed for recreational, cultural, and healthy cognitive engagement. None of its exercises, results, scores, or analytics constitute a medical diagnosis, clinical evaluation, neuropsychological therapy, or healthcare treatment. If you experience or suspect memory loss, attention issues, disorientation, or any neurological condition, always consult a qualified medical professional.',
      privacyTitle: 'Privacy & Data Protection (100% Local)',
      privacyText: 'Privacy guaranteed by design. SuperAging operates autonomously, collects zero personal data, uses no tracking cookies, contains no advertisements, and does not transmit your gameplay to external servers. All your scores, settings, and preferences are stored exclusively on your device’s local browser storage.',
      termsTitle: 'Responsibility & Fair Use',
      termsText: 'Use of the mini-games is at the user\'s own discretion. We recommend playing at a comfortable, unhurried pace and taking regular breaks if visual fatigue or tiredness occurs. The developers assume no liability arising from misuse or expectations outside the recreational sphere.',
      ipTitle: 'Intellectual Property & Licensing',
      ipText: 'Code and resources published under Creative Commons Attribution 4.0 International License (CC BY 4.0). Free sharing, distribution, and adaptation are permitted provided original authorship and sources are credited.',
      license: 'License CC BY 4.0 · Free distribution citing authorship and sources',
      developer: 'Developed by @garba · www.zainder.com',
      close: 'Close',
    },
    donateModal: {
      title: 'Support the Project',
      subtitle: 'Your help keeps SuperAging free and ad-free',
      heartTitle: 'Do you enjoy SuperAging?',
      intro: 'SuperAging is an independent, free and ad-free project. There are no subscriptions and no locked features: every exercise is available to everyone.',
      whyTitle: 'Why donate?',
      whyText: 'Donations help cover maintenance, accessibility testing and the development of new exercises. Any amount, however small, helps.',
      amountTitle: 'Choose your donation amount',
      amountText: 'Pick an amount or select "Other amount" to type the amount yourself.',
      amountFree: 'Other amount',
      stayTitle: 'Secure payment with PayPal',
      stayText: 'Tapping "Donate with PayPal" opens PayPal\'s secure window inside the app itself, where you complete the donation. You do not need to sign up for SuperAging or give us personal data: the app stores nothing from that transaction.',
      privacyNote: 'Payment processed by PayPal · No sign-up · No personal data stored',
      donateButton: 'Donate with PayPal',
      close: 'Close',
    },
    legalView: {
      title: 'Terms, License and Privacy',
      subtitle: 'Software terms of use, CC BY 4.0 license and local privacy policy.',
      badgeCC: 'CC BY 4.0',
      tabs: {
        all: 'Full Document',
        license: 'CC BY 4.0 License',
        privacy: 'Privacy and Data',
        terms: 'Terms and Warranty',
      },
      highlights: {
        cc: {
          title: 'CC BY 4.0 License',
          text: 'Free distribution and use citing authorship and sources.',
        },
        onDevice: {
          title: '100% On-Device',
          text: 'No data is transmitted to external servers or the cloud.',
        },
        free: {
          title: 'Free Software',
          text: 'No paywalls. Voluntary donations for the project.',
        },
      },
      sections: {
        s1: {
          title: '1. LEGAL NOTICE AND RESPONSIBILITY',
          content: 'The SuperAging application is developed and managed by @garba, with contact address in Madrid, Spain and support email: info@zainder.com.',
        },
        s2: {
          title: '2. PRIVACY AND DATA PROTECTION (GDPR)',
          content: 'In compliance with Regulation (EU) 2016/679 (GDPR):\n- Local Storage: SuperAging operates autonomously and does not transmit data to external servers. Progress data, scores and preferences are saved exclusively in your device\'s local storage (LocalStorage).\n- No tracking or analytics: We do not use tracking cookies, third-party analytics or advertising networks.\n- Control of your data: You can delete all your history and saved data at any time by clearing the application data or uninstalling it.',
        },
        s3: {
          title: '3. HEALTH AND MEDICAL DISCLAIMER',
          content: 'SuperAging is an application designed exclusively for recreational, cultural and cognitive entertainment purposes.\n- Not a medical product: None of its exercises, results, scores or analyses constitutes a clinical evaluation, medical diagnosis, neuropsychological therapy or healthcare treatment within the framework of Regulation (EU) 2017/745 on medical devices.\n- Recommendation: If you experience or suspect memory, attention or any neurological condition, always consult a qualified healthcare professional.',
        },
        s4: {
          title: '4. REASONABLE USE AND ACCESSIBILITY',
          content: 'Paced use is recommended, taking regular breaks to avoid eye strain. We are committed to the accessibility of our interfaces for seniors. If you encounter any reading or navigation difficulty, contact us at info@zainder.com.',
        },
        s5: {
          title: '5. INTELLECTUAL PROPERTY AND LICENSE',
          content: 'Unless otherwise stated, the source code, texts and graphic resources of SuperAging are distributed under the Creative Commons Attribution 4.0 International License (CC BY 4.0). You can share and adapt the material as long as you give appropriate credit to @garba and reference www.zainder.com.',
        },
        s6: {
          title: '6. APPLICABLE LAW AND JURISDICTION',
          content: 'This legal notice is governed by the laws of Spain.',
        },
      },
    },
    statsView: {
      activeStreak: 'Active Streak',
      days: 'Days',
      day: 'Day',
      gamesCompleted: 'Games Played',
      starsEarned: 'Total Stars',
      breakdownTitle: 'Game Records',
      breakdownDesc: 'Your personal bests for each exercise.',
      notPlayedYet: 'Not played yet',
      backupTitle: 'Data Backup',
      backupDesc: 'Save or restore your game records on this device.',
      downloadBackup: 'Download Backup (.json)',
      restoreBackup: 'Restore Backup',
      restoredSuccess: 'Progress successfully restored!',
      restoredError: 'Error: Invalid file format.',
    },
    games: {
      'math-sums': {
        title: 'Golden Math',
        shortDescription: 'Clear addition and subtraction with large numbers and relaxed pace.',
        longDescription:
          'Clear addition and subtraction with large numbers and a relaxed pace. Choose a difficulty and solve each operation by tapping the correct answer among the options shown. There is no time limit, so you can think calmly, and if you get one wrong the game shows you the result again. The more correct answers you string together, the better your final score.',
        benefit: 'Mental math & focus',
      },
      'memory-cards': {
        title: 'Memory Match',
        shortDescription: 'Find matching pairs with illustrated cards, high contrast, and visual hints.',
        longDescription:
          'Find matching pairs with illustrated cards, using high contrast and visual hints. Turn over two cards per turn and memorise where each picture was: when you find a pair it stays face up, and when you miss, both cards turn back over. Choose between three difficulty levels, from a handful of cards up to a full board with many more pairs.',
        benefit: 'Visual memory & concentration',
      },
      'word-search': {
        title: 'Word Search',
        shortDescription: 'Discover familiar words with extra-large high-contrast letters.',
        longDescription:
          'Discover familiar words hidden in the word search. The letters are large and clear, and the word list is always on screen so you never have to memorise it. Drag your finger or the mouse from the first letter to the last to mark each word. On the easy level the grid is small and the words run horizontally and vertically.',
        benefit: 'Word retrieval & visual scanning',
      },
      'simon-sequence': {
        title: 'Sound Sequence',
        shortDescription: 'Memorize and repeat color melodies with tactile buttons.',
        longDescription:
          'Memorise and repeat colour melodies with glowing buttons. The game lights up a sequence of colours and sounds and you must repeat it in the same order by tapping the buttons. Every time you get it right the sequence grows by one more step. If you make a mistake the round ends, and you can start again at the same difficulty with no rush.',
        benefit: 'Auditory memory & rhythm',
      },
      'precision-tap': {
        title: 'Gentle Tap',
        shortDescription: 'Tap golden discs with calm hand-eye precision.',
        longDescription:
          'Tap the golden discs with calm, precise hand movements. The discs appear in different places on the screen and you must tap them before they vanish. At first they are large and stay visible for a long time; as the levels go up they get smaller and disappear sooner. Accuracy matters more than speed: every miss costs you a few points.',
        benefit: 'Hand-eye coordination',
      },
      'dual-focus': {
        title: 'Dual Focus',
        shortDescription: 'Verify color and direction at the same time.',
        longDescription:
          'Check the colour and the direction at the same time. Each round shows you a coloured arrow and you must say which way it points and what colour it is, without letting the rush take over. The higher levels add more combinations and slightly less time to answer. It is a divided-attention exercise you can play comfortably while seated.',
        benefit: 'Divided attention & cognitive agility',
      },
      'neurorzer-car': {
        title: 'NeuroRazer I',
        shortDescription: 'Dodge oncoming cars and tap yellow bonus dots in a retro overhead arcade.',
        longDescription:
          'Dodge the cars and tap the yellow dots in a fast overhead arcade. Your car drives itself along the road: you steer to avoid the traffic and, at the same time, tap the golden dots that appear to score points. A crash costs one life and the third one ends the run. The easy level moves more slowly and puts fewer cars on the road.',
        benefit: 'Divided attention, reflexes & eye-hand coordination',
      },
      'neurorzer-car-2': {
        title: 'NeuroRazer II',
        shortDescription: 'Navigate dynamic road curves, dodge oncoming cars, and tap yellow bonus dots.',
        longDescription:
          'Drive a track with dynamic curves: the road bends left and right while you dodge traffic and tap the yellow bonus dots. Level 2 adds more curves and more cars, and level 3 brings even heavier traffic. You have three lives and the speed creeps up little by little. The key is to look far ahead and anticipate the curve before you reach it.',
        benefit: 'Spatial anticipation, cornering, divided attention & reflexes',
      },
      'neurorzer-car-3': {
        title: 'NeuroRazer III',
        shortDescription: 'Pseudo-3D arcade drive with hills, dips, and curves in classic retro arcade style.',
        longDescription:
          'A pseudo-3D drive with curves, dips and hills in classic retro arcade style. The road rises and falls, and you must keep your car on the tarmac while dodging traffic and tapping the yellow bonus dots. On the easy level there are few cars and the hills are gentle; on the hard level the traffic is constant and the slopes are very pronounced.',
        benefit: 'Depth perception, 3D reflexes & multitasking attention',
      },
      'el-tunel': {
        title: 'The Tunnel',
        shortDescription: 'Estimate object speed and tap just before the checkered finish line without overshooting.',
        longDescription:
          'Estimate the speed and brake each object just before the checkered finish line without overshooting. Each round sends an object racing towards the line: tap the screen to stop it and land your estimate as close to the line as possible without crossing it. Overshoot and you lose the round. Level 1 is forgiving and level 3 demands real precision.',
        benefit: 'Speed estimation, blind trajectory calculation & timing precision',
      },
      'contenedores-magicos': {
        title: 'Magic Containers',
        shortDescription: 'Sort falling items into their matching recycling bins before they reach the ground.',
        longDescription:
          'Sort the waste into its matching recycling bin before it reaches the ground. Items appear at the top and fall slowly: drag them onto the bin with the right colour. Every correct item scores points and every mistake costs a life. On the higher levels the items fall faster and new categories appear to sort.',
        benefit: 'Motor skill, rapid sorting, cognitive flexibility & working memory',
      },
      'dual-n-back': {
        title: 'N-Back Steps',
        shortDescription: 'Train executive working memory with the rigorous Dual N-Back scientific paradigm.',
        benefit: 'Working memory capacity, executive control & cognitive plasticity',
      },
      'el-clasificador': {
        title: 'The Sorter',
        shortDescription: 'Hold back your impulses across three phases: respond fast to allowed stimuli and stop at forbidden signals.',
        benefit: 'Inhibitory control, psychomotor self-control & action cancellation',
      },
      'flexi-mente': {
        title: 'FlexiMind',
        shortDescription: 'Discover the hidden rule to sort each card and adapt when it changes without warning.',
        benefit: 'Cognitive flexibility, set-shifting & overcoming perseveration',
      },
      'atencion-fraccionada': {
        title: 'Fractured Attention',
        shortDescription: 'Answer which way the central arrow of the row points while ignoring the flankers, watching for the cues.',
        benefit: 'Alerting, spatial orienting & executive control (visual interference resistance)',
      },
      'planificacion': {
        title: 'Planning',
        shortDescription: 'Sort items in your tray while remembering on your own to carry out your pending tasks on time.',
        benefit: 'Prospective memory, time planning & multitasking (remembering future intentions)',
      },
      'conecta-puntos-letras': {
        title: 'Connect Dots & Letters',
        shortDescription: 'Draw a continuous trail joining the circles in order: numbers, or alternating numbers and letters, as fast as you can.',
        benefit: 'Visual processing speed, eye-hand tracking & cognitive alternation (TMT)',
      },
      'memoria-numeros': {
        title: 'Number Memory',
        shortDescription: 'Remember a series of digits and repeat it in the same order or backwards.',
        longDescription:
          'Memorise a series of digits that appear one by one and repeat it using the on-screen keypad. On the easier levels the series is short and in forward order; on the hard level you must repeat it backwards, starting with the last digit. A correct answer makes the series a little longer; a mistake makes it shorter. At the end you will see how many digits you managed to hold.',
        benefit: 'Auditory-verbal memory, phonological loop and manipulation of number sequences',
      },
      'bloques-espaciales': {
        title: 'Spatial Block Sequence',
        shortDescription: 'Watch which blocks light up in order and tap them in the same sequence.',
        longDescription:
          'Watch the blocks light up one by one and repeat the sequence by tapping them in the same order. On the hard level you must reproduce it backwards, starting with the last block that lit up. A correct answer makes the sequence grow; a mistake makes it shorter. It trains visual-spatial memory, the one we use to remember where we left things.',
        benefit: 'Visuospatial working memory, visuospatial sketchpad and spatial orientation',
      },
      'simon-animales': {
        title: 'Animal Sounds',
        shortDescription: 'Memorize and repeat sound sequences with illustrated animals.',
        longDescription:
          'Memorise and repeat sound sequences with illustrated animals. The game presents a series of animals with their sound and you must repeat it in the same order by tapping each picture. There are easy (3 animals), medium (4) and expert (6) levels, plus a button to listen to the sequence again if you need it. The pace is calm and there is no clock.',
        benefit: 'Sequential auditory memory, sound pattern association, and attention',
      },
      'el-bombardero': {
        title: 'Classic Bomber',
        shortDescription: 'Classic arcade with multitasking: drop bombs to clear buildings, land safely, and recall the pilot\'s radio codes.',
        longDescription:
          'An aviation arcade with multitasking: drop bombs to clear the buildings and land to refuel. Each building takes a different number of hits, so some demolitions need several bombs in a row. On landing you are asked for a radio code that you must remember to take off again. The easy level forgives more crashes and hands out extra lives.',
        benefit: 'Visuomotor coordination, fall trajectory timing, and multitasking working memory',
      },
      'escape-laberinto': {
        title: 'Maze Escape',
        shortDescription: 'Guide the blue sphere through the maze to the goal while avoiding the walls.',
        longDescription:
          'Guide the blue sphere through the maze to the goal. Level 1 is very easy and wide open; the later levels close off more paths and add extra corners. You can move the sphere with the on-screen touch pad or with the keyboard arrows, and you will find collectible stars along the way. If you touch the walls the sphere simply stops, but you do not lose lives.',
        benefit: 'Spatial planning, fine motor skills and route anticipation',
      },
      'dibuja-memoria': {
        title: 'Draw from Memory',
        shortDescription: 'Observe a geometric shape for a few seconds and reproduce it from memory on the canvas.',
        longDescription:
          'Observe a geometric shape for a few seconds and reproduce it faithfully on the canvas. The shape disappears before you start drawing, so you have to keep it in your memory and trace it from there. The closer your drawing is to the original, the better your score. The easy level uses simple shapes and gives you longer to look; the hard level complicates the shape.',
        benefit: 'Short-term visual iconic memory and visuomotor reproduction',
      },
      'recoge-objetos': {
        title: 'Catch Falling Items',
        shortDescription: 'Move the basket to catch the falling shapes before they hit the ground.',
        longDescription:
          'Move the basket by dragging it with your finger or the mouse to catch the falling shapes before they hit the ground. Every shape you catch scores points and every one you drop costs a life. Level 3 also adds bombs, which you must dodge and never catch. There are three levels, with faster and more varied objects each time.',
        benefit: 'Visuomotor coordination, reaction speed and inhibitory control',
      },
      'recoge-numeros': {
        title: 'Catch Numbers',
        shortDescription: 'Catch numbers from 0 to 9 with the basket and work out the sum of each batch.',
        longDescription:
          'Catch the numbers from 0 to 9 with the basket. Each batch stops the game and asks you what the sum is, offering 3 options to choose from: tap the right one to keep playing. If you miss it you lose points but you can carry straight on. The easy level uses small numbers and short batches, and the hard level asks for longer sums.',
        benefit: 'Quick mental calculation, working memory, and visuomotor coordination',
      },
      'globo-ascenso': {
        title: 'Balloon Ascent',
        shortDescription: 'You fall slowly through the sky and must grab the balloons rising up the sides: each one lifts you a little. Touch the ground and the game ends. Level 3 adds black balloons that push you down.',
        longDescription:
          'You fall slowly through the sky and must grab the balloons rising up the sides: each balloon you catch lifts you a little. If you touch the ground the game ends. The balloons appear one at a time and arrive at different heights, so you need to position yourself without rushing but without drifting off. There are three levels: on the easy one the balloons are big and plentiful; on the hard one they are scarce; and level 3 adds black balloons that push you downwards.',
        benefit: 'Sustained attention, visuomotor coordination and inhibitory control',
      },
      'abuelo-volador': {
        title: 'The Flying Grandpa',
        shortDescription: 'Help grandpa fly between the pipes by flapping: each tap lifts him a little. He must pass through the gaps without hitting the pipes. Easy mode is very calm, with extra lives and very wide gaps.',
        longDescription:
          'Help grandpa fly between the pipes by flapping: each tap lifts him a little, and if you stop tapping he sinks. He must pass through the gaps without hitting the pipes, and each pipe he touches costs a life. There are three levels: the easy one is very calm, with extra lives and very wide gaps; the medium one narrows the gaps; and the hard one demands short, precise flaps.',
        benefit: 'Visuomotor coordination, reaction time and sustained attention',
      },
      'salta-fuego': {
        title: 'Jump the Fire',
        shortDescription: 'Fireballs roll along the ground and you must jump over them. Press again in mid-air for the double jump. Level 1 on one side, level 2 on both sides and level 3 with a crow.',
        longDescription:
          'Fireballs roll along the ground and you must jump over them with grandpa. Press again while you are in the air to perform the double jump and cover more distance. On level 1 the fireballs come from one side only; on level 2 they come from both sides at once; and level 3 also adds a crow flying over the track. Hitting a fireball or the crow costs a life.',
        benefit: 'Reflexes, inhibitory control and visuomotor coordination',
      },
      'imagen-clonada': {
        title: 'The Cloned Image',
        shortDescription: 'A collage of geometric shapes is shown above. Below are three nearly identical images and you must tap the one that is exactly the same.',
        longDescription:
          'A collage of geometric shapes is shown above. Below are three nearly identical images and you must tap the one that is exactly the same, without being fooled by small changes in size, position or colour. Level 1 uses 2 or 3 shapes; level 2 uses 4 to 6; and level 3 uses 7 or 8. Every correct tap scores points and every mistake costs you a few.',
        benefit: 'Visual perception, sustained attention and detail discrimination',
      },
      'simbolo-clonado': {
        title: 'The Cloned Symbol',
        shortDescription: 'A symbol in a colour appears above. Below there are four boxes and only one matches both the symbol and the colour.',
        longDescription:
          'A symbol in a colour appears above. Below there are four boxes and only one matches both the symbol and the colour at the same time: tap that one. Level 1 uses letters; level 2 uses numbers from 0 to 10; and level 3 mixes letters and numbers and, every ten appearances, asks you to add up the numbers you have seen.',
        benefit: 'Selective attention, colour recognition and mental calculation',
      },
      'verdad-o-mentira': {
        title: 'True or False?',
        shortDescription: 'Decide whether the text correctly describes what you see. Watch out for the colour of the words!',
        longDescription:
          'Decide whether the text correctly describes what you see. Each round shows a sentence about a picture or a colour and two buttons: True or False. Watch out for the colour of the words, because sometimes the text and the ink do not match! Take your time: the easy level gives you longer between rounds to think.',
        benefit: 'Attention, cognitive inhibition and processing speed',
      },
      'stroop-colores': {
        title: 'Color & Word Challenge',
        shortDescription: 'Inhibit automatic reading and tap the actual ink color of the word.',
        longDescription:
          'Inhibit automatic reading and respond to the colour of the ink while ignoring what the word says. A word is shown in a colour different from the one it names, and you must tap the colour of the ink. The faster and more accurate you are, the better your score. It is an adaptation of the classic Stroop effect with three speed levels.',
        benefit: 'Inhibitory control, resistance to cognitive interference and processing speed',
      },
      'tele-tenis': {
        title: 'Tele Tenis',
        shortDescription: 'Classic paddle game on a horizontal court: move your paddle and return the ball. Level 2 switches you to the other side when the counter hits zero, and level 3 sends balloons across the court.',
        longDescription:
          'A classic paddle game on a horizontal court: move your paddle with your finger or the mouse and return the ball against your opponent\'s wall. On level 2 a counter runs from 3 down to 1 and, when it reaches zero, you switch sides and take control of the opposite paddle. On level 3, balloons also cross the court and the ball changes colour when it touches them.',
        benefit: 'Divided attention, cognitive flexibility and visuomotor coordination',
      },
      'rompe-paredes': {
        title: 'Wall Breaker',
        shortDescription: 'The classic paddle-and-ball game, kept very simple: move the paddle and clear every brick without letting the ball drop. In phase 3 a crow appears and a click flips the whole game upside down.',
        longDescription:
          'The classic paddle-and-ball game, in a vertical view and kept very simple: move the paddle so the ball bounces and clear every brick without letting it drop to the floor. In phase 1 there are few bricks and a couple more are added per screen; in phase 2 a crow appears that you can remove with a click for extra points; and in phase 3, each click on the crow flips the whole game upside down.',
        benefit: 'Visuomotor coordination, sustained attention and cognitive flexibility',
      },
      'recoge-pastillas': {
        title: 'Collect the Pills',
        shortDescription: 'Guide the grandpa around the maze and collect every pill while dodging the pajarrakos that chase you. Each level changes the maze size and the number of pajarrakos.',
        longDescription:
          'Guide the grandpa around the maze and collect every pill while dodging the pajarrakos that chase you. In the easy phase the maze is small and there is a single pajarrako; in the medium phase the maze is bigger with two pajarrakos; and in the hard phase the maze is the largest with four faster pajarrakos. Golden pills worth extra points sit in the corners.',
        benefit: 'Spatial orientation, sustained attention and route planning',
      },
      'escuadron-estelar': {
        title: 'Star Squadron',
        shortDescription: 'Grandpa pilots his ship in space and must defend himself from a squadron of invaders. Move left and right, shoot to take them down, and watch out for the dives.',
        longDescription:
          'Grandpa pilots his ship in space and must defend himself from a squadron of invaders. Move left and right and shoot to take them down. The invaders sway in formation and, from time to time, dive towards you while firing. The purple ships are the leaders and are worth more points. In the easy phase there are few invaders and slow dives; in the medium phase, more invaders and frequent dives; and in the hard phase, the formation is the largest and the dives are constant.',
        benefit: 'Visual attention, hand-eye coordination and reaction time',
      },
      'fotografo-barrio': {
        title: 'The Neighbourhood Photographer',
        shortDescription: 'You are the neighbourhood photographer. Walk the streets with your camera framing and take a photo of the person you are asked for. If you cannot see them, a hand will point the way.',
        longDescription:
          'You are the neighbourhood photographer: walk the streets with your camera and take a photo of the person you are asked for. Neighbours appear in the windows of the houses and, if the person you need is out of sight, a pointing hand will show you the way. The film runs out after a number of photos: press it when it glows to load a new one. There is no rush, the neighbours will wait as long as you need. In the easy phase the neighbourhood is two screens wide; in the medium phase, three screens wide and two screens tall; and in the hard phase, four screens wide and two screens tall.',
        benefit: 'Visual attention, exploring the surroundings and hand-eye coordination',
      },
    } as Record<string, GameTranslation>,
  },

  fr: {
    appName: 'SuperAging',
    tagline: 'Jeux cognitifs accessibles et clairs',
    heroTitle: 'Entraînez votre esprit à votre rythme',
    heroDesc: 'Mini-jeux avec grands boutons, chiffres lisibles, sans stress et sans publicité.',
    tutorials: tutorialsTranslations.fr,
    offlineBadge: '100% Fonctionnel Hors-Ligne',
    heroVersions: {
      label: 'Version :',
      windows: {
        name: 'Windows',
        hint: 'Télécharger depuis SourceForge',
        url: 'https://sourceforge.net/projects/superaging/',
      },
      web: {
        name: 'Web',
        devices: 'Android, iOS et tablettes',
        hint: 'Jouer en ligne dans le navigateur',
        url: 'https://superaging.fancy-queen-d424.workers.dev/',
      },
      installNote: 'Vous pouvez l’installer comme application',
      installCta: 'Installer l’application',
      installInstructions: 'Instructions d’installation',
    },
    nav: {
      tutorials: 'Tutoriels',
      catalog: 'Modo Lúdico',
      serious: 'Mode Sérieux',
      stats: 'Ma Progression',
      offline: 'Hors-Ligne',
      accessibility: 'Options',
      donate: 'Faire un don',
    },
    headerMenu: {
      title: 'Plus d\'options',
      infoCredits: 'Informations et crédits',
      legal: 'Avis légal et santé',
    },
    categories: {
      todos: 'Tous',
      matematicos: 'Maths',
      logica: 'Logique',
      puzzles: 'Puzzles',
      arcade: 'Arcade',
      habilidad: 'Dextérité',
      multitarea: 'Multitâche',
      'modo-serio': 'Mode Sérieux',
    } as Record<GameCategory, string>,
    difficulty: {
      easy: 'Facile',
      medium: 'Moyen',
      hard: 'Difficile',
    } as Record<DifficultyLevel, string>,
    common: {
      playNow: 'JOUER',
      backToMenu: 'Retour au Menu',
      playAgain: 'Rejouer',
      backToLibrary: 'Retour au Modo Lúdico',
      searchPlaceholder: 'Chercher un jeu...',
      onlyFavorites: 'Favoris',
      timesPlayed: 'parties',
      record: 'Record',
      points: 'Points',
      stars: 'Étoiles',
      hits: 'Réussites',
      time: 'Temps',
      attempts: 'Essais',
      round: 'Tour',
      hint: 'Indice',
      listen: 'Écouter',
      installApp: 'Installer l\'App',
      installIOS: 'Installer sur iPhone',
      level: 'Niveau de Difficulté',
      level1Desc: 'Paisible',
      level2Desc: 'Standard',
      level3Desc: 'Défi',
      startPlaying: 'Commencer',
      completedTitle: 'Bravo !',
      completedDesc: 'Excellente séance de stimulation cérébrale.',
      noGamesFound: 'Aucun jeu ne correspond à ces filtres',
      showAll: 'Afficher Tous les Jeux',
      previous: 'Précédent',
      next: 'Suivant',
      pageLabel: 'Page',
      moreResults: 'Suivant pour voir plus de résultats',
      fullscreen: 'Plein écran',
      exitFullscreen: 'Quitter le plein écran',
      fullscreenHint: 'Appuyez sur Échap ou le bouton pour quitter',
    },
    settingsModal: {
      title: 'Paramètres d\'Affichage',
      subtitle: 'Confort visuel et sonore adapté',
      fontSize: 'Taille du Texte',
      sizeNormal: 'Standard',
      sizeLarge: 'Grand',
      sizeExtraLarge: 'Très Grand',
      highContrast: 'Mode Contraste Élevé',
      highContrastDesc: 'Fond noir profond et bordures jaunes éclatantes',
      narration: 'Lecture Vocale',
      narrationDesc: 'Lit les questions et indices à voix haute',
      testVoice: 'Tester la voix',
      testVoicePrompt: 'Bonjour. Bienvenue sur SuperAging.',
      sounds: 'Effets Sonores',
      soundsDesc: 'Tonalités douces lors des touches ou succès',
      saveAndClose: 'Enregistrer et Continuer',
    },
    creditsModal: {
      title: 'Crédits & Version',
      subtitle: 'Informations techniques et méthodologiques de SuperAging',
      appVersionLabel: 'VERSION DE L\'APPLICATION',
      appVersionValue: 'SuperAging v2.8.0',
      appBuild: 'Build 2026.12 • Stimulation Cognitive Accessible et Vérifiée',
      badgeVerified: 'PWA / Vérifié',
      badgeFreeTag: 'ÉDITION LIBRE · COMMUNAUTÉ',
      badgeFreePill: 'Version FREE',
      freeTitle: 'Version FREE à Accès Complet',
      freeDesc: 'Vous utilisez la version FREE avec accès complet aux jeux et activités SuperAging. Conçue pour stimuler l\'esprit des aînés de façon claire, accessible et sans barrières.',
      supportNote: 'Projet indépendant · Créé avec soin pour les aînés et leurs proches',
      legalTitle: 'Mentions Légales, Santé & Responsabilité',
      medicalDisclaimerTitle: 'Avertissement Santé & Médical',
      medicalDisclaimerText: 'SuperAging est une application conçue à des fins ludiques, culturelles et de stimulation cognitive saine. Aucun de ses exercices, scores ou résultats ne constitue un diagnostic médical, une évaluation clinique, une thérapie neuropsychologique ou un acte de soin. Si vous observez des troubles de mémoire, d\'attention ou toute affection neurologique, consultez toujours un professionnel de santé qualifié.',
      privacyTitle: 'Confidentialité & Données (100% Local)',
      privacyText: 'Confidentialité totale dès la conception. SuperAging fonctionne de manière autonome, ne collecte aucune donnée personnelle, n\'utilise aucun cookie traceur, ne comporte aucune publicité et ne transmet aucune information à des serveurs tiers. Vos scores et préférences sont enregistrés uniquement sur votre propre appareil.',
      termsTitle: 'Responsabilité et Utilisation Raisonnable',
      termsText: 'L\'utilisation des jeux relève de la propre responsabilité de l\'utilisateur. Il est recommandé de jouer à un rythme agréable et sans précipitation, en faisant des pauses en cas de fatigue visuelle. Les concepteurs déclinent toute responsabilité liée à un usage inadapté.',
      ipTitle: 'Propriété Intellectuelle & Licence',
      ipText: 'Code et contenus publiés sous Licence Creative Commons Attribution 4.0 International (CC BY 4.0). Libre utilisation, distribution et adaptation autorisées en citant l\'auteur et la source.',
      license: 'Licence CC BY 4.0 · Distribution libre citant la source et l\'auteur',
      developer: 'Développé par @garba · www.zainder.com',
      close: 'Fermer',
    },
    donateModal: {
      title: 'Soutenir le Projet',
      subtitle: 'Votre aide garde SuperAging gratuit et sans publicité',
      heartTitle: 'Vous aimez SuperAging ?',
      intro: 'SuperAging est un projet indépendant, gratuit et sans publicité. Aucun abonnement, aucune fonction réservée : tous les exercices sont accessibles à tout le monde.',
      whyTitle: 'Pourquoi faire un don ?',
      whyText: 'Les dons contribuent à couvrir la maintenance, les tests d\'accessibilité et le développement de nouveaux exercices. Chaque montant, même modeste, compte.',
      amountTitle: 'Choisissez le montant de votre don',
      amountText: 'Sélectionnez un montant ou « Autre montant » pour saisir vous-même le montant.',
      amountFree: 'Autre montant',
      stayTitle: 'Paiement sécurisé avec PayPal',
      stayText: 'En cliquant sur « Faire un don avec PayPal », une fenêtre sécurisée de PayPal s\'ouvrira dans l\'application elle-même, où vous finaliserez le don. Aucune inscription à SuperAging n\'est nécessaire et aucune donnée personnelle ne nous est transmise : l\'application n\'enregistre rien de cette opération.',
      privacyNote: 'Paiement traité par PayPal · Sans inscription · Aucune donnée personnelle conservée',
      donateButton: 'Faire un don avec PayPal',
      close: 'Fermer',
    },
    legalView: {
      title: 'Termes, Licence et Confidentialité',
      subtitle: 'Conditions d\'utilisation du logiciel, licence CC BY 4.0 et politique de confidentialité locale.',
      badgeCC: 'CC BY 4.0',
      tabs: {
        all: 'Document Complet',
        license: 'Licence CC BY 4.0',
        privacy: 'Confidentialité et Données',
        terms: 'Termes et Garantie',
      },
      highlights: {
        cc: {
          title: 'Licence CC BY 4.0',
          text: 'Distribution et utilisation libres en citant l\'auteur et les sources.',
        },
        onDevice: {
          title: '100% On-Device',
          text: 'Aucune donnée n\'est transmise à des serveurs externes ou au cloud.',
        },
        free: {
          title: 'Logiciel Gratuit',
          text: 'Pas de murs de paiement. Dons volontaires pour le projet.',
        },
      },
      sections: {
        s1: {
          title: '1. MENTIONS LÉGALES ET RESPONSABILITÉ',
          content: 'L\'application SuperAging est développée et gérée par @garba, basé à Madrid, Espagne et e-mail de support : info@zainder.com.',
        },
        s2: {
          title: '2. CONFIDENTIALITÉ ET PROTECTION DES DONNÉES (RGPD)',
          content: 'En conformité avec le Règlement (UE) 2016/679 (RGPD) :\n- Stockage Local : SuperAging fonctionne de manière autonome et ne transmet aucune donnée à des serveurs externes. Les données de progression, les scores et les préférences sont enregistrés exclusivement dans le stockage local (LocalStorage) de votre appareil.\n- Pas de suivi ni d\'analyse : Nous n\'utilisons pas de cookies de suivi, d\'outils d\'analyse tiers ou de réseaux publicitaires.\n- Contrôle de vos données : Vous pouvez supprimer tout votre historique et vos données enregistrées à tout moment en effaçant les données de l\'application ou en la désinstallant.',
        },
        s3: {
          title: '3. SANTÉ ET AVERTISSEMENT MÉDICAL',
          content: 'SuperAging est une application conçue exclusivement à des fins ludiques, culturelles et de divertissement cognitif.\n- Pas un produit médical : Aucun de ses exercices, résultats, scores ou analyses ne constitue une évaluation clinique, un diagnostic médical, une thérapie neuropsychologique ou un traitement de santé dans le cadre du Règlement (UE) 2017/745 sur les dispositifs médicaux.\n- Recommandation : Si vous ressentez ou suspectez des troubles de la mémoire, de l\'attention ou toute affection neurologique, consultez toujours un professionnel de santé qualifié.',
        },
        s4: {
          title: '4. UTILISATION RAISONNABLE ET ACCESSIBILITÉ',
          content: 'Une utilisation posée est recommandée, en faisant des pauses régulières pour éviter la fatigue visuelle. Nous nous engageons pour l\'accessibilité de nos interfaces pour les seniors. Si vous rencontrez une difficulté de lecture ou de navigation, contactez-nous à info@zainder.com.',
        },
        s5: {
          title: '5. PROPRIÉTÉ INTELLECTUELLE ET LICENCE',
          content: 'Sauf indication contraire, le code source, les textes et les ressources graphiques de SuperAging sont distribués sous la Licence Creative Commons Attribution 4.0 International (CC BY 4.0). Vous pouvez partager et adapter le matériel tant que vous citez l\'auteur original @garba et référencez www.zainder.com.',
        },
        s6: {
          title: '6. LOI APPLICABLE ET JURIDICTION',
          content: 'Les présentes mentions légales sont régies par les lois de l\'Espagne.',
        },
      },
    },
    statsView: {
      activeStreak: 'Série Active',
      days: 'Jours',
      day: 'Jour',
      gamesCompleted: 'Parties Jouées',
      starsEarned: 'Étoiles Obtenues',
      breakdownTitle: 'Historique des Jeux',
      breakdownDesc: 'Vos meilleurs scores pour chaque exercice.',
      notPlayedYet: 'Non joué',
      backupTitle: 'Sauvegarde',
      backupDesc: 'Sauvegardez ou restaurez vos données sur cet appareil.',
      downloadBackup: 'Télécharger la Sauvegarde (.json)',
      restoreBackup: 'Restaurer la Sauvegarde',
      restoredSuccess: 'Progrès restaurés avec succès !',
      restoredError: 'Erreur : Fichier non valide.',
    },
    games: {
      'math-sums': {
        title: 'Calcul Doré',
        shortDescription: 'Additions et soustractions claires avec grands chiffres à rythme paisible.',
        longDescription:
          'Additions et soustractions claires avec de grands chiffres et un rythme paisible. Choisissez une difficulté puis résolvez chaque opération en touchant la bonne réponse parmi les propositions affichées. Il n’y a pas de limite de temps : vous pouvez réfléchir tranquillement, et en cas d’erreur le jeu vous remontre le résultat. Plus vous enchaînez de bonnes réponses, meilleur sera votre score final.',
        benefit: 'Calcul mental et concentration',
      },
      'memory-cards': {
        title: 'Jeu des Paires',
        shortDescription: 'Trouvez les paires avec cartes illustrées, fort contraste et indices visuels.',
        longDescription:
          'Trouvez les paires avec des cartes illustrées, en fort contraste et avec des indices visuels. Retournez deux cartes par tour et mémorisez l’emplacement de chaque dessin : lorsque vous trouvez une paire elle reste visible, et lorsque vous vous trompez les deux cartes se recouvrent. Choisissez parmi trois niveaux de difficulté, de quelques cartes jusqu’à un tableau complet avec beaucoup plus de paires.',
        benefit: 'Mémoire visuelle et attention',
      },
      'word-search': {
        title: 'Mots Mêlés',
        shortDescription: 'Retrouvez des mots familiers en lettres géantes et bien visibles.',
        longDescription:
          'Retrouvez des mots familiers cachés dans la grille de mots mêlés. Les lettres sont grandes et bien lisibles, et la liste des mots reste toujours affichée : inutile de la mémoriser. Faites glisser le doigt ou la souris de la première à la dernière lettre pour marquer chaque mot. Au niveau facile la grille est petite et les mots vont à l’horizontale et à la verticale.',
        benefit: 'Agilité lexicale et balayage visuel',
      },
      'simon-sequence': {
        title: 'Séquence Sonore',
        shortDescription: 'Mémorisez et répétez les mélodies avec touches lumineuses.',
        longDescription:
          'Mémorisez et répétez des mélodies de couleurs avec des boutons lumineux. Le jeu allume une séquence de couleurs et de sons et vous devez la répéter dans le même ordre en touchant les boutons. Chaque réussite allonge la séquence d’un pas de plus. En cas d’erreur la partie se termine, et vous pouvez recommencer à la même difficulté, sans aucune pression.',
        benefit: 'Mémoire auditive et motricité',
      },
      'precision-tap': {
        title: 'Touche Précise',
        shortDescription: 'Touchez les cercles dorés avec calme et précision du geste.',
        longDescription:
          'Touchez les cercles dorés avec calme et précision du geste. Les cercles apparaissent à différents endroits de l’écran et vous devez les toucher avant qu’ils ne disparaissent. Au début ils sont grands et restent longtemps visibles ; au fil des niveaux ils rétrécissent et s’effacent plus vite. La précision compte plus que la vitesse : chaque raté vous coûte quelques points.',
        benefit: 'Coordination œil-main',
      },
      'dual-focus': {
        title: 'Double Attention',
        shortDescription: 'Vérifiez la couleur et la direction en même temps.',
        longDescription:
          'Vérifiez la couleur et la direction en même temps. À chaque manche une flèche colorée apparaît : vous devez indiquer dans quelle direction elle pointe et de quelle couleur elle est, sans vous laisser gagner par la précipitation. Les niveaux suivants ajoutent davantage de combinaisons et un peu moins de temps pour répondre. C’est un exercice d’attention partagée que vous pouvez faire tranquillement, assis.',
        benefit: 'Attention partagée et souplesse d\'esprit',
      },
      'neurorzer-car': {
        title: 'NeuroRazer I',
        shortDescription: 'Évitez les voitures et touchez les points dorés dans un arcade dynamique.',
        longDescription:
          'Évitez les voitures et touchez les points jaunes dans un arcade vu de dessus très dynamique. Votre voiture avance toute seule sur la route : vous dirigez pour éviter le trafic et, en même temps, vous touchez les points dorés qui apparaissent pour marquer des points. Un choc coûte une vie et au troisième la partie s’arrête. Le niveau facile va plus lentement et met moins de voitures sur la route.',
        benefit: 'Attention partagée, réflexes et coordination visuo-motrice',
      },
      'neurorzer-car-2': {
        title: 'NeuroRazer II',
        shortDescription: 'Pilotez sur un circuit sinueux avec virages, évitez le trafic et touchez les points dorés.',
        longDescription:
          'Pilotez sur un circuit aux virages dynamiques : la route se courbe à gauche et à droite pendant que vous évitez le trafic et touchez les points jaunes. Le niveau 2 ajoute des virages et des voitures supplémentaires, et le niveau 3 encore plus de trafic. Vous disposez de trois vies et la vitesse augmente petit à petit. La clé : regarder loin et anticiper le virage avant de l’atteindre.',
        benefit: 'Anticipation spatiale, virages, attention partagée et réflexes',
      },
      'neurorzer-car-3': {
        title: 'NeuroRazer III',
        shortDescription: 'Course en faux 3D avec virages, montées et descentes au style rétro arcade classique.',
        longDescription:
          'Une course en faux 3D avec virages, montées et descentes dans le plus pur style arcade rétro. La route monte et descend, et vous devez garder la voiture sur la chaussée tout en évitant le trafic et en touchant les points jaunes. Au niveau facile il y a peu de voitures et les collines sont douces ; au niveau difficile le trafic est constant et les dénivelés sont très marqués.',
        benefit: 'Perception de profondeur, réflexes 3D et attention partagée',
      },
      'el-tunel': {
        title: 'Le Tunnel',
        shortDescription: 'Estimez la vitesse des objets et touchez juste avant la ligne d\'arrivée sans la dépasser.',
        longDescription:
          'Estimez la vitesse et freinez chaque objet juste avant la ligne d’arrivée à damiers, sans la dépasser. À chaque manche un objet file vers la ligne : touchez l’écran pour l’arrêter et placez votre estimation aussi près que possible de la ligne sans la franchir. Si vous la dépassez, vous perdez la manche. Le niveau 1 est indulgent et le niveau 3 exige une vraie précision.',
        benefit: 'Estimation de vitesse, calcul de trajectoire à l\'aveugle et précision',
      },
      'contenedores-magicos': {
        title: 'Conteneurs Magiques',
        shortDescription: 'Triez les déchets dans leurs bacs de recyclage correspondants avant qu’ils ne touchent le sol.',
        longDescription:
          'Triez les déchets dans leur bac de recyclage correspondant avant qu’ils ne touchent le sol. Les objets apparaissent en haut et tombent lentement : faites-les glisser sur le bac de la bonne couleur. Chaque réussite rapporte des points et chaque erreur coûte une vie. Aux niveaux supérieurs les objets tombent plus vite et de nouvelles catégories apparaissent à trier.',
        benefit: 'Dextérité motrice, catégorisation rapide, flexibilité cognitive et mémoire de travail',
      },
      'dual-n-back': {
        title: 'N-Back Mémoire',
        shortDescription: 'Entraînez la mémoire de travail exécutive avec le paradigme scientifique Dual N-Back.',
        benefit: 'Mémoire de travail, contrôle exécutif et flexibilité cognitive',
      },
      'el-clasificador': {
        title: 'Le Trieur',
        shortDescription: 'Retenez vos impulsions en trois phases : réagissez vite aux stimuli autorisés et arrêtez-vous aux signaux interdits.',
        benefit: 'Contrôle inhibiteur, maîtrise psychomotrice et annulation d\'action',
      },
      'flexi-mente': {
        title: 'FlexiMente',
        shortDescription: 'Découvrez la règle cachée pour classer chaque carte et adaptez-vous quand elle change sans prévenir.',
        benefit: 'Flexibilité cognitive, changement de règle (set-shifting) et dépassement de la persévération',
      },
      'atencion-fraccionada': {
        title: 'Attention Fractionnée',
        shortDescription: 'Répondez dans quelle direction pointe la flèche centrale de la rangée en ignorant les flancs, attentif aux indices.',
        benefit: 'Alerte, orientation spatiale et contrôle exécutif (résistance à l\'interférence visuelle)',
      },
      'planificacion': {
        title: 'Planification',
        shortDescription: 'Classez des éléments dans votre bac tout en vous rappelant de faire vos tâches en attente à temps.',
        benefit: 'Mémoire prospective, planification temporelle et multitâche (se rappeler des intentions futures)',
      },
      'conecta-puntos-letras': {
        title: 'Reliez points et lettres',
        shortDescription: 'Tracez une ligne continue en reliant les cercles dans l\'ordre : chiffres, ou en alternant chiffres et lettres, le plus vite possible.',
        benefit: 'Vitesse de traitement visuel, poursuite oculo-motrice et alternance cognitive (TMT)',
      },
      'memoria-numeros': {
        title: 'Mémoire des nombres',
        shortDescription: 'Retenez une série de chiffres et répétez-la dans le même ordre ou à l’envers.',
        longDescription:
          'Mémorisez une série de chiffres qui apparaissent un à un et répétez-la avec le clavier à l’écran. Aux niveaux faciles la série est courte et dans l’ordre direct ; au niveau difficile vous devez la répéter à l’envers, en commençant par le dernier chiffre. Une bonne réponse allonge un peu la série ; une erreur la raccourcit. À la fin, vous verrez combien de chiffres vous avez réussi à retenir.',
        benefit: 'Mémoire auditive-verbale, boucle phonologique et manipulation de séquences numériques',
      },
      'bloques-espaciales': {
        title: 'Séquence de blocs spatiaux',
        shortDescription: 'Observez quels blocs s’allument dans l’ordre et touchez-les dans la même séquence.',
        longDescription:
          'Observez les blocs qui s’allument un à un et répétez la séquence en les touchant dans le même ordre. Au niveau difficile il faut la reproduire à l’envers, en commençant par le dernier bloc allumé. Une bonne réponse allonge la séquence ; une erreur la raccourcit. Cela entraîne la mémoire visuo-spatiale, celle qui nous sert à nous rappeler où nous avons posé les choses.',
        benefit: 'Mémoire de travail visuo-spatiale, agenda visuo-spatial et orientation spatiale',
      },
      'simon-animales': {
        title: 'Sons d\'Animaux',
        shortDescription: 'Mémorisez et répétez des séquences sonores d’animaux illustrés.',
        longDescription:
          'Mémorisez et répétez des séquences sonores d’animaux illustrés. Le jeu présente une série d’animaux avec leur cri et vous devez la répéter dans le même ordre en touchant chaque dessin. Il y a des niveaux facile (3 animaux), moyen (4) et expert (6), ainsi qu’un bouton pour réécouter la séquence si besoin. Le rythme est calme et sans chronomètre.',
        benefit: 'Mémoire auditive séquentielle, association de stimuli sonores et attention',
      },
      'el-bombardero': {
        title: 'Le Bombardier',
        shortDescription: 'Arcade d\'aviation classique avec multitâche : larguez des bombes pour démolir les immeubles, atterrissez et retenez les codes radio du pilote.',
        longDescription:
          'Un arcade d’aviation avec multitâche : larguez des bombes pour démolir les immeubles et atterrissez pour faire le plein. Chaque immeuble encaisse un nombre de coups différent, si bien que certaines démolitions demandent plusieurs bombes d’affilée. À l’atterrissage on vous demande un code radio que vous devez retenir pour redécoller. Le niveau facile pardonne davantage les chocs et offre des vies supplémentaires.',
        benefit: 'Coordination visuo-motrice, calcul temporel de trajectoires, dégâts aléatoires et mémoire',
      },
      'escape-laberinto': {
        title: 'Évasion du Labyrinthe',
        shortDescription: 'Guidez la sphère bleue dans le labyrinthe jusqu’à l’arrivée en évitant les murs.',
        longDescription:
          'Guidez la sphère bleue dans le labyrinthe jusqu’à l’arrivée. Le niveau 1 est très facile et bien dégagé ; les niveaux suivants ferment davantage de passages et ajoutent des recoins. Vous pouvez déplacer la sphère avec le pavé tactile à l’écran ou avec les flèches du clavier, et vous trouverez des étoiles à collectionner en chemin. Si vous touchez les murs la sphère s’arrête simplement, mais vous ne perdez pas de vie.',
        benefit: 'Planification spatiale, motricité fine et anticipation de parcours',
      },
      'dibuja-memoria': {
        title: 'Dessin de Mémoire',
        shortDescription: 'Observez une forme géométrique quelques secondes puis reproduisez-la de mémoire sur le tableau.',
        longDescription:
          'Observez une forme géométrique pendant quelques secondes puis reproduisez-la fidèlement sur le tableau. La forme disparaît avant que vous ne commenciez à dessiner : il faut donc la garder en mémoire et la tracer de tête. Plus votre dessin ressemble à l’original, meilleur est le score. Le niveau facile utilise des formes simples et laisse plus de temps pour les regarder ; le difficile complique la forme.',
        benefit: 'Mémoire visuelle iconique et reproduction graphique visuo-spatiale',
      },
      'recoge-objetos': {
        title: 'Attrape les Objets',
        shortDescription: 'Déplacez le panier pour attraper les formes qui tombent avant qu’elles ne touchent le sol.',
        longDescription:
          'Déplacez le panier en le faisant glisser avec le doigt ou la souris pour attraper les formes qui tombent avant qu’elles ne touchent le sol. Chaque forme attrapée rapporte des points et chaque forme ratée coûte une vie. Le niveau 3 ajoute en plus des bombes : évitez-les et n’en attrapez jamais. Trois niveaux vous attendent, avec des objets de plus en plus rapides et variés.',
        benefit: 'Coordination visuo-motrice, vitesse de réaction et contrôle inhibiteur',
      },
      'recoge-numeros': {
        title: 'Attrape les Chiffres',
        shortDescription: 'Attrapez les chiffres de 0 à 9 avec le panier et trouvez la somme de chaque série.',
        longDescription:
          'Attrapez les chiffres de 0 à 9 avec le panier. À chaque série le jeu s’arrête et vous demande quelle est la somme, avec 3 propositions au choix : touchez la bonne pour continuer. En cas d’erreur vous perdez des points, mais vous pouvez poursuivre sans problème. Le niveau facile utilise de petits chiffres et des séries courtes, et le niveau difficile demande des sommes plus longues.',
        benefit: 'Calcul mental rapide, mémoire de travail et coordination visuo-motrice',
      },
      'globo-ascenso': {
        title: 'Ascension en Ballons',
        shortDescription: 'Vous tombez doucement dans le ciel et attrapez les ballons qui montent sur les côtés, chacun vous fait remonter. Si vous touchez le sol, la partie se termine. Au niveau 3, des ballons noirs vous font redescendre.',
        longDescription:
          'Vous tombez doucement dans le ciel et vous devez attraper les ballons qui montent sur les côtés : chaque ballon attrapé vous fait remonter un peu. Si vous touchez le sol, la partie se termine. Les ballons apparaissent un par un et arrivent à des hauteurs différentes : il faut donc se placer sans se presser mais sans se relâcher. Trois niveaux : au facile les ballons sont gros et nombreux ; au difficile ils se font rares ; et le niveau 3 ajoute des ballons noirs qui vous poussent vers le bas.',
        benefit: 'Attention soutenue, coordination visuo-motrice et contrôle inhibiteur',
      },
      'abuelo-volador': {
        title: 'Le Grand-Père Volant',
        shortDescription: 'Aidez le grand-père à voler entre les tuyaux en battant des ailes, chaque appui le fait monter un peu. Il doit passer dans les ouvertures sans toucher les tuyaux. Le mode facile est calme, avec des vies en plus.',
        longDescription:
          'Aidez le grand-père à voler entre les tuyaux en battant des ailes : chaque appui le fait monter un peu et, si vous arrêtez d’appuyer, il redescend. Il doit passer dans les ouvertures sans toucher les tuyaux, et chaque tuyau heurté coûte une vie. Trois niveaux : le facile est très calme, avec des vies supplémentaires et de très grandes ouvertures ; le moyen rétrécit les ouvertures ; et le difficile exige des battements courts et précis.',
        benefit: 'Coordination visuo-motrice, temps de réaction et attention soutenue',
      },
      'salta-fuego': {
        title: 'Saute le Feu',
        shortDescription: 'Des boules de feu roulent au sol et vous devez les sauter. Appuyez à nouveau en l\'air pour le double saut. Niveau 1 d\'un côté, niveau 2 des deux côtés et niveau 3 avec un corbeau.',
        longDescription:
          'Des boules de feu roulent au sol et vous devez les sauter avec le grand-père. Appuyez à nouveau pendant que vous êtes en l’air pour effectuer le double saut et couvrir plus de distance. Au niveau 1 les boules n’arrivent que d’un côté ; au niveau 2, des deux côtés à la fois ; et le niveau 3 ajoute en plus un corbeau qui survole la piste. Heurter une boule ou le corbeau coûte une vie.',
        benefit: 'Réflexes, contrôle inhibiteur et coordination visuo-motrice',
      },
      'imagen-clonada': {
        title: 'L\'Image Clonée',
        shortDescription: 'Un collage de figures géométriques s\'affiche en haut. En bas, trois images presque identiques : touchez celle qui est exactement la même.',
        longDescription:
          'Un collage de figures géométriques s’affiche en haut. En bas apparaissent trois images presque identiques et vous devez toucher celle qui est exactement la même, sans vous laisser tromper par de petits changements de taille, de position ou de couleur. Le niveau 1 utilise 2 ou 3 figures ; le niveau 2, de 4 à 6 ; et le niveau 3, de 7 à 8. Chaque réussite rapporte des points et chaque erreur vous en retire quelques-uns.',
        benefit: 'Perception visuelle, attention soutenue et discrimination des détails',
      },
      'simbolo-clonado': {
        title: 'Le Symbole Cloné',
        shortDescription: 'Un symbole avec une couleur apparaît en haut. En bas, quatre cases et une seule correspond au symbole et à la couleur.',
        longDescription:
          'Un symbole avec une couleur apparaît en haut. En bas, quatre cases et une seule correspond à la fois au symbole et à la couleur : touchez celle-là. Le niveau 1 utilise des lettres ; le niveau 2, des chiffres de 0 à 10 ; et le niveau 3 mélange lettres et chiffres et, toutes les dix apparitions, vous demande d’additionner les chiffres vus.',
        benefit: 'Attention sélective, reconnaissance des couleurs et calcul mental',
      },
      'verdad-o-mentira': {
        title: 'Vrai ou Faux ?',
        shortDescription: 'Décidez si le texte décrit correctement ce que vous voyez. Attention à la couleur des mots !',
        longDescription:
          'Décidez si le texte décrit correctement ce que vous voyez. À chaque manche une phrase parle d’un dessin ou d’une couleur, avec deux boutons : Vrai ou Faux. Attention à la couleur des mots, car parfois le texte et l’encre ne correspondent pas ! Prenez votre temps : le niveau facile laisse plus de temps entre les manches pour réfléchir.',
        benefit: 'Attention, inhibition cognitive et vitesse de traitement',
      },
      'stroop-colores': {
        title: 'Défi Couleurs et Mots',
        shortDescription: 'Inhibez la lecture automatique et touchez la couleur réelle de l\'encre en ignorant le mot.',
        longDescription:
          'Inhibez la lecture automatique et répondez à la couleur de l’encre en ignorant ce que dit le mot. Un mot s’affiche dans une couleur différente de celle qu’il nomme : vous devez toucher la couleur de l’encre. Plus vous êtes rapide et précis, meilleur est votre score. C’est l’adaptation du célèbre effet Stroop, avec trois niveaux de vitesse.',
        benefit: 'Contrôle inhibiteur, résistance aux interférences cognitives et vitesse de traitement',
      },
      'tele-tenis': {
        title: 'Tele Tenis',
        shortDescription: 'Jeu de raquettes classique sur un terrain horizontal : déplacez votre raquette et renvoyez la balle. Au niveau 2 vous changez de côté quand le compteur arrive à zéro, et au niveau 3 des ballons traversent le terrain.',
        longDescription:
          'Un jeu de raquettes classique sur un terrain horizontal : déplacez votre raquette avec le doigt ou la souris et renvoyez la balle contre le mur adverse. Au niveau 2 un compteur descend de 3 à 1 et, à zéro, vous changez de côté et prenez le contrôle de la raquette opposée. Au niveau 3, en plus, des ballons traversent le terrain et la balle change de couleur lorsqu’elle les touche.',
        benefit: 'Attention partagée, flexibilité cognitive et coordination visuo-motrice',
      },
      'rompe-paredes': {
        title: 'Casse-Briques',
        shortDescription: 'Le classique jeu de raquette et balle, tout simple : déplacez la raquette et cassez toutes les briques sans laisser tomber la balle. En phase 3 un corbeau apparaît et un clic retourne tout le jeu.',
        longDescription:
          'Le classique jeu de raquette et balle, en écran vertical et tout simple : déplacez la raquette pour faire rebondir la balle et cassez toutes les briques sans qu’elle touche le sol. En phase 1 il y a peu de briques et quelques-unes s’ajoutent à chaque écran ; en phase 2 un corbeau apparaît, que vous pouvez éliminer d’un clic pour gagner des points ; et en phase 3, chaque clic sur le corbeau retourne tout le jeu.',
        benefit: 'Coordination visuo-motrice, attention soutenue et flexibilité cognitive',
      },
      'recoge-pastillas': {
        title: 'Ramasse les Pilules',
        shortDescription: 'Parcourez le labyrinthe avec le grand-père et ramassez toutes les pilules en évitant les pajarrakos qui vous poursuivent. Chaque niveau change la taille du labyrinthe et le nombre de pajarrakos.',
        longDescription:
          'Parcourez le labyrinthe avec le grand-père et ramassez toutes les pilules en évitant les pajarrakos qui vous poursuivent. En phase facile le labyrinthe est petit et il n’y a qu’un seul pajarrako ; en phase moyenne le labyrinthe est plus grand avec deux pajarrakos ; et en phase difficile le labyrinthe est le plus grand avec quatre pajarrakos plus rapides. Dans les coins se trouvent des pilules dorées qui valent des points bonus.',
        benefit: 'Orientation spatiale, attention soutenue et planification du parcours',
      },
      'escuadron-estelar': {
        title: 'Escadron Stellaire',
        shortDescription: 'Le grand-père pilote son vaisseau dans l\'espace et doit se défendre contre un escadron d\'envahisseurs. Déplacez-vous à gauche et à droite, tirez pour les abattre et méfiez-vous des plongeons.',
        longDescription:
          'Le grand-père pilote son vaisseau dans l’espace et doit se défendre contre un escadron d’envahisseurs. Déplacez-vous à gauche et à droite et tirez pour les abattre. Les envahisseurs oscillent en formation et, de temps en temps, plongent vers vous en tirant. Les vaisseaux violets sont les chefs et valent plus de points. En phase facile il y a peu d’envahisseurs et des plongeons lents ; en phase moyenne, plus d’envahisseurs et des plongeons fréquents ; et en phase difficile, la formation est la plus grande et les plongeons sont continus.',
        benefit: 'Attention visuelle, coordination œil-main et temps de réaction',
      },
      'fotografo-barrio': {
        title: 'Le Photographe du Quartier',
        shortDescription: 'Vous êtes le photographe du quartier. Parcourez les rues avec le cadre de votre appareil photo et prenez en photo la personne demandée. Si vous ne la voyez pas, une main vous indiquera où elle se trouve.',
        longDescription:
          'Vous êtes le photographe du quartier : parcourez les rues avec votre appareil photo et prenez en photo la personne demandée. Des voisins apparaissent aux fenêtres des maisons et, si la personne recherchée n’est pas visible, une main avec un doigt vous indiquera où elle se trouve. La pellicule s’épuise après un certain nombre de photos : appuyez dessus quand elle brille pour en charger une nouvelle. Il n’y a pas de précipitation, les voisins vous attendent sans limite de temps. En phase facile le quartier mesure deux écrans de large ; en phase moyenne, trois écrans de large et deux de haut ; et en phase difficile, quatre écrans de large et deux de haut.',
        benefit: 'Attention visuelle, exploration de l\'environnement et coordination œil-main',
      },
    } as Record<string, GameTranslation>,
  },
};
