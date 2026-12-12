import React, { useState, useMemo, useEffect } from 'react';
import {
  Brain,
  Play,
  HelpCircle,
  Search,
  X,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Volume2,
  Palette,
  Eye,
  Layers,
  Clock,
  ArrowLeft,
  Info,
  Sparkles,
  Zap,
  Target,
  FileText,
  Calendar,
  Grid3X3,
  Hash,
  Lightbulb,
} from 'lucide-react';
import { Language } from '../../types';
import { sound } from '../../services/sound';
import { Pagination } from '../Pagination';
import { translations } from '../../i18n/translations';
import nBackCover from '../../assets/images/dual_n_back_cover_1792335846781.jpg';
import elClasificadorCover from '../../assets/images/el_clasificador_cover.jpg';
import flexiMenteCover from '../../assets/images/flexi_mente_cover.jpg';
import atencionFraccionadaCover from '../../assets/images/atencion_fraccionada_cover.jpg';
import planificacionCover from '../../assets/images/planificacion_cover.jpg';
import conectaPuntosCover from '../../assets/images/conecta_puntos_cover.jpg';
import { InteractiveNBackTutorial } from '../../games/dual-n-back/InteractiveNBackTutorial';

interface SeriousModeHubProps {
  lang: Language;
  onPlayGame: (gameId: string) => void;
}

type SeriousCategory = 'todos' | 'memoria' | 'inhibicion' | 'flexibilidad' | 'atencion';
type ViewState = 'menu' | 'detail-nback' | 'detail-clasificador' | 'detail-flexi' | 'detail-atencion' | 'detail-planificacion' | 'detail-conecta-puntos' | 'detail-upcoming' | 'tutorial-nback';

interface SeriousGameItem {
  id: string;
  title: string;
  officialName?: string;
  subtitle: string;
  category: SeriousCategory;
  categoryLabel: string;
  coverImage: string;
  whatItIs: string;
  devDescription: string;
  description: string;
  cognitiveBenefit: string;
  isAvailable: boolean;
  levelsCount: number;
  tags: string[];
}

export const SeriousModeHub: React.FC<SeriousModeHubProps> = ({
  lang,
  onPlayGame,
}) => {
  const [activeCategory, setActiveCategory] = useState<SeriousCategory>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewState, setViewState] = useState<ViewState>('menu');
  const [selectedUpcomingGameId, setSelectedUpcomingGameId] = useState<string | null>(null);
  const [gridPage, setGridPage] = useState<number>(0);
  const t = translations[lang] || translations.es;

  // List of games in Modo Serio: 1 available + 7 upcoming
  const seriousGames: SeriousGameItem[] = useMemo(() => [
    {
      id: 'dual-n-back',
      title: 'N pasos atrás',
      officialName: 'Dual & Triple N-Back Task',
      subtitle: 'El estándar científico de oro en gimnasia mental',
      category: 'memoria',
      categoryLabel: 'Memoria de Trabajo WMC',
      coverImage: nBackCover,
      whatItIs: 'Entrena directamente la Capacidad de Memoria de Trabajo (WMC) obligando a comparar estímulos visuales, auditivos y cromáticos con los aparecidos 2 turnos atrás.',
      devDescription: 'Cuadrícula interactiva 3x3 con 3 niveles progresivos: Nivel 1 (posición), Nivel 2 (posición y voz), Nivel 3 (posición, voz y color con letra solo por audio).',
      description: 'El estándar científico de oro en gimnasia mental. Compara simultáneamente estímulos de posición, voz y color con lo ocurrido hace 2 turnos (N=2).',
      cognitiveBenefit: 'Aumenta la capacidad de memoria de trabajo visoespacial y fonológica y la inteligencia fluida.',
      isAvailable: true,
      levelsCount: 3,
      tags: ['Disponible Ahora', 'N=2', 'Audio + Visual + Color', 'Validado Científicamente'],
    },
    {
      id: 'el-clasificador',
      title: 'El Clasificador',
      officialName: 'Go / No-Go + Stop-Signal Task',
      subtitle: 'Control inhibitorio y cancelación de la acción',
      category: 'inhibicion',
      categoryLabel: 'Control Inhibitorio',
      coverImage: elClasificadorCover,
      whatItIs: 'Entrena el control inhibitorio con tres fases progresivas. Primero reaccionas a estímulos permitidos ("Go") y frenas ante los prohibidos ("No-Go"); después eliges el botón correcto según la dirección de una flecha; y por último debes cancelar una pulsación ya iniciada cuando la flecha se vuelve roja por sorpresa (Stop-Signal).',
      devDescription: 'Mesa de trabajo gris neutro con dos botones grandes (Izquierda y Derecha). Fase 1: cuadrado azul (Go, 80%) frente a cuadrado naranja (No-Go). Fase 2: flecha azul direccional frente a un círculo naranja de alto absoluto. Fase 3: la flecha azul se transforma en flecha roja con un pitido corto tras un retardo adaptativo (SSD) que se ajusta de forma invisible. La sesión dura 3 minutos y termina sola.',
      description: 'Mide y entrena el control inhibitorio obligando al usuario a decidir cuándo actuar y, sobre todo, cuándo frenar de inmediato ante señales prohibidas o inesperadas.',
      cognitiveBenefit: 'Refuerza la corteza prefrontal para suprimir respuestas automáticas impulsivas, la toma rápida de decisiones y la capacidad de abortar un movimiento ya iniciado.',
      isAvailable: true,
      levelsCount: 3,
      tags: ['Disponible Ahora', 'Go / No-Go', 'Stop-Signal', 'Inhibición Frontal'],
    },
    {
      id: 'flexi-mente',
      title: 'FlexiMente',
      officialName: 'Wisconsin Card Sorting Test (WCST) / Set-Shifting',
      subtitle: 'Cambio de regla · flexibilidad cognitiva',
      category: 'flexibilidad',
      categoryLabel: 'Flexibilidad Cognitiva',
      coverImage: flexiMenteCover,
      whatItIs: 'Entrena la flexibilidad cognitiva con una adaptación accesible del Test de Cartas de Wisconsin. El usuario clasifica una carta emparejándola con una de las dos cartas de referencia según una regla implícita (color, forma o número) que descubre por ensayo y error. Tras una racha de aciertos, la regla cambia sin aviso y hay que inhibir la estrategia anterior y deducir la nueva.',
      devDescription: 'Mesa de trabajo en tonos crema con dos cartas de referencia fijas arriba (1 triángulo rojo y 2 círculos azules) y una carta activa abajo que se clasifica con dos botones grandes (Izquierda / Derecha). Nivel 1: solo color y forma, cambio tras 6 aciertos con aviso amable. Nivel 2: tres dimensiones, cambio silencioso tras 5 aciertos. Nivel 3: cambios frecuentes tras 3-4 aciertos, con reorientación adaptativa si el usuario persevera. Sin límite de tiempo.',
      description: 'Evalúa y entrena la flexibilidad mental obligando a romper patrones automatizados y adaptarse cuando las reglas del entorno cambian sin previo aviso.',
      cognitiveBenefit: 'Entrena la alternancia de esquemas mentales, combate la perseveración y estimula la capacidad de adaptación ante el cambio.',
      isAvailable: true,
      levelsCount: 3,
      tags: ['Disponible Ahora', 'WCST', 'Set-Shifting', 'Flexibilidad Ejecutiva'],
    },
    {
      id: 'atencion-fraccionada',
      title: 'Atención Fraccionada',
      officialName: 'Attention Network Test (ANT)',
      subtitle: 'Alerta, orientación espacial y control ejecutivo',
      category: 'atencion',
      categoryLabel: 'Atención y Control Ejecutivo',
      coverImage: atencionFraccionadaCover,
      whatItIs: 'Entrena las tres redes atencionales mediante el clásico test ANT. El jugador observa una hilera de cinco flechas y debe responder únicamente hacia dónde apunta la flecha central, ignorando los flancos. Una pista previa (*) puede anticipar la posición del estímulo, y en el nivel más alto llega a ser engañosa.',
      devDescription: 'Zona de juego en gris claro neutro (#F4F4F9) con una cruz de fijación central siempre visible y áreas superior e inferior donde aparecen las pistas y las flechas. Dos botones grandes ("Izquierda" / "Derecha") con atajos de teclado. Nivel 1: flechas centradas, filas congruentes y neutras, pista central fiable y hasta 1.500 ms por ensayo. Nivel 2: estímulos arriba o abajo, filas incongruentes, pista válida o ausente y hasta 1.000 ms. Nivel 3: 80% de ensayos incongruentes, pistas inválidas (engañosas) y ventana estricta de 800 ms.',
      description: 'Desglosa los tres pilares de la atención (alerta, orientación espacial y control ejecutivo) midiendo la precisión y el tiempo de reacción frente a conflictos visuales.',
      cognitiveBenefit: 'Mejora la selectividad atencional, la resistencia a la interferencia periférica y la velocidad de procesamiento visual focalizado.',
      isAvailable: true,
      levelsCount: 3,
      tags: ['Disponible Ahora', 'ANT', 'Redes Atencionales', 'Control de Flancos'],
    },
    {
      id: 'planificacion',
      title: 'Planificación',
      officialName: 'Ecological Prospective Memory Task',
      subtitle: 'Memoria prospectiva y multitarea de la vida real',
      category: 'memoria',
      categoryLabel: 'Memoria Prospectiva',
      coverImage: planificacionCover,
      whatItIs: 'Simula las tareas de la vida real: mientras ejecutas una tarea principal continua en tu bandeja de trabajo, debes recordar por iniciativa propia ejecutar acciones secundarias diferidas en el tiempo o ante eventos concretos. El sistema nunca te interrumpe con avisos en el centro de la pantalla.',
      devDescription: 'Pantalla dividida: panel principal en gris neutro (#F4F4F9) con una bandeja de clasificación y botones grandes (Izquierda / Derecha); panel secundario con un reloj digital en vivo, un espacio de avisos laterales y los botones de acción diferida ("Registrar" / "Verificar" / "Emergencia"). Nivel 1: memoria prospectiva por EVENTO (registrar cuando aparece un sobre, margen amplio de 5 s). Nivel 2: por TIEMPO (verificar cada 2 minutos mirando el reloj, tolerancia ±15 s, sin avisos). Nivel 3: MIXTO (verificar cada 90 s, ±5 s, y alertas azules que exigen pulsar "Emergencia" omitiendo la verificación).',
      description: 'Entrena la memoria de intenciones futuras manteniendo dos tareas en paralelo: una principal continua y otra secundaria que debe recordarse sin avisos.',
      cognitiveBenefit: 'Potencia la memoria prospectiva (recordar pendientes futuros), la planificación temporal y la multitarea, claves para la autonomía diaria.',
      isAvailable: true,
      levelsCount: 3,
      tags: ['Disponible Ahora', 'Memoria Prospectiva', 'Multitarea', 'Simulación Ecológica'],
    },
    {
      id: 'conecta-puntos-letras',
      title: 'Conecta puntos y letras',
      officialName: 'Trail Making Test (Partes A y B)',
      subtitle: 'Velocidad de procesamiento visual y alternancia de secuencias',
      category: 'flexibilidad',
      categoryLabel: 'Velocidad y Alternancia',
      coverImage: conectaPuntosCover,
      whatItIs: 'Entrena la velocidad de procesamiento visual y la alternancia de tareas cognitivas mediante la unión secuencial de elementos. El jugador traza líneas continuas uniendo los círculos: primero solo números (1-2-3...) y después alternando números y letras (1-A-2-B...) con distractores.',
      devDescription: 'Lienzo neutro claro (#F8F9FA) con cuadrícula sutil y círculos blancos con borde gris. El usuario arrastra el dedo o el ratón dibujando un trazo continuo azul pastel (#2B6CB0) que une los nodos en el orden correcto. Marcadores discretos: cronómetro arriba a la derecha y porcentaje de progreso arriba a la izquierda. Nivel 1: secuencia numérica 1-12 con distribución amplia. Nivel 2: alternancia 1-A-2-B hasta 7-G (14 nodos) con penalización de tiempo por error. Nivel 3: alternancia 1-A hasta 12-L (24 nodos) con nodos trampa (#, @, Z) que deben ignorarse.',
      description: 'Mide la velocidad de procesamiento visual y la alternancia de tareas cognitivas uniendo números (1-2-3...) o alternando números y letras (1-A-2-B...).',
      cognitiveBenefit: 'Optimiza la velocidad visomotriz, la agilidad de rastreo ocular y la alternancia sin titubeos entre códigos conceptuales.',
      isAvailable: true,
      levelsCount: 3,
      tags: ['Disponible Ahora', 'Trail Making', 'Alternancia TMT', 'Velocidad Visomotriz'],
    },
    {
      id: 'bloques-espaciales',
      title: 'Secuencia de bloques espaciales',
      officialName: 'Corsi Block-Tapping Test',
      subtitle: 'Memoria operativa visoespacial y reproducción de patrones',
      category: 'memoria',
      categoryLabel: 'Memoria Visoespacial',
      coverImage: 'https://images.unsplash.com/photo-1589330694653-ded6df03f754?auto=format&fit=crop&w=800&q=80',
      whatItIs: 'Evalúa la memoria operativa visoespacial reproduciendo patrones de localización espacial.',
      devDescription: 'Un tablero con varios cubos o bloques distribuidos de manera irregular en la pantalla. El sistema ilumina una serie de bloques en un orden determinado y el usuario debe tocarlos exactamente en la misma secuencia (o en orden inverso).',
      description: 'Evalúa la memoria operativa visoespacial reproduciendo patrones y secuencias de localización espacial en orden directo o inverso.',
      cognitiveBenefit: 'Estimula la agenda visoespacial, la orientación topográfica tridimensional y la retención espacial inmediata.',
      isAvailable: false,
      levelsCount: 3,
      tags: ['Próximamente', 'Test de Corsi', 'Span Visoespacial'],
    },
    {
      id: 'memoria-numeros',
      title: 'Memoria de números',
      officialName: 'Digit Span Test (Directo e Inverso)',
      subtitle: 'Almacenamiento fonológico y manipulación activa de dígitos',
      category: 'memoria',
      categoryLabel: 'Memoria Fonológica',
      coverImage: 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?auto=format&fit=crop&w=800&q=80',
      whatItIs: 'Evalúa el almacenamiento fonológico y la manipulación activa de información numérica a corto plazo.',
      devDescription: 'Interfaz donde aparecen o se locutan dígitos secuencialmente uno a uno. El usuario dispone de un teclado numérico en pantalla para introducir la serie completa de números, ya sea en el orden presentado (directo) o invirtiendo el orden (inverso).',
      description: 'Evalúa el almacenamiento fonológico y la manipulación activa de dígitos numéricos presentados por audio o pantalla en orden directo o inverso.',
      cognitiveBenefit: 'Aumenta el span auditivo-verbal, el bucle fonológico y la capacidad de revertir y manipular mentalmente secuencias numéricas.',
      isAvailable: false,
      levelsCount: 3,
      tags: ['Próximamente', 'Digit Span', 'Memoria Fonológica'],
    },
  ], []);

  // Internal category tabs
  const categoryTabs = [
    { id: 'todos' as SeriousCategory, label: 'Todos', count: seriousGames.length },
    {
      id: 'memoria' as SeriousCategory,
      label: 'Memoria de Trabajo y Prospectiva',
      count: seriousGames.filter(g => g.category === 'memoria').length,
    },
    {
      id: 'inhibicion' as SeriousCategory,
      label: 'Control Inhibitorio',
      count: seriousGames.filter(g => g.category === 'inhibicion').length,
    },
    {
      id: 'flexibilidad' as SeriousCategory,
      label: 'Flexibilidad y Alternancia',
      count: seriousGames.filter(g => g.category === 'flexibilidad').length,
    },
    {
      id: 'atencion' as SeriousCategory,
      label: 'Atención y Alerta',
      count: seriousGames.filter(g => g.category === 'atencion').length,
    },
  ];

  // Filtered games in Modo Serio
  const filteredSeriousGames = useMemo(() => {
    return seriousGames.filter(game => {
      const matchesCat = activeCategory === 'todos' || game.category === activeCategory;
      if (!matchesCat) return false;

      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        return (
          game.title.toLowerCase().includes(query) ||
          (game.officialName && game.officialName.toLowerCase().includes(query)) ||
          game.subtitle.toLowerCase().includes(query) ||
          game.description.toLowerCase().includes(query) ||
          game.cognitiveBenefit.toLowerCase().includes(query) ||
          game.categoryLabel.toLowerCase().includes(query) ||
          game.tags.some(t => t.toLowerCase().includes(query))
        );
      }
      return true;
    });
  }, [seriousGames, activeCategory, searchQuery]);

  // Paginación: máximo 6 ejercicios por pantalla
  const PAGE_SIZE = 6;
  const totalPages = Math.max(1, Math.ceil(filteredSeriousGames.length / PAGE_SIZE));
  const safePage = Math.min(gridPage, totalPages - 1);
  const paginatedSeriousGames = filteredSeriousGames.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE
  );

  // Al cambiar de categoría o búsqueda, volver siempre a la primera página
  useEffect(() => {
    setGridPage(0);
  }, [activeCategory, searchQuery]);

  // =========================================================================
  // VIEW 1: TUTORIAL INTERACTIVO INLINE (ZERO POPUPS)
  // =========================================================================
  if (viewState === 'tutorial-nback') {
    return (
      <div className="space-y-6 animate-in fade-in duration-150">
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('detail-nback');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la Explicación de N Pasos Atrás</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onPlayGame('dual-n-back');
            }}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-sm shadow-md transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JUGAR AHORA</span>
          </button>
        </div>

        <InteractiveNBackTutorial
          lang={lang}
          isInline={true}
          onClose={() => setViewState('detail-nback')}
          onStartPlaying={() => onPlayGame('dual-n-back')}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FICHA TEÓRICA UPCOMING GAME (ZERO POPUPS, FULL-WIDTH WIDE MODE)
  // =========================================================================
  if (viewState === 'detail-upcoming' && selectedUpcomingGameId) {
    const game = seriousGames.find(g => g.id === selectedUpcomingGameId);

    return (
      <div className="space-y-8 animate-in fade-in duration-150 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
              setSelectedUpcomingGameId(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="text-amber-400 uppercase tracking-wider">Protocolo en Fase de Programación</span>
          </div>
        </div>

        {game && (
          <div className="space-y-8 w-full">
            {/* Wide Hero Header Card */}
            <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
                {/* Cover Image */}
                <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-slate-950">
                  <img
                    src={game.coverImage}
                    alt={game.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                      Próximamente
                    </span>
                  </div>
                </div>

                {/* Info summary */}
                <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded-full text-xs font-black uppercase">
                        Próximamente en Modo Serio
                      </span>
                      <span className="px-3 py-1 bg-slate-700 text-slate-300 rounded-full text-xs font-bold">
                        {game.categoryLabel}
                      </span>
                    </div>

                    <div>
                      <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                        {game.title}
                      </h1>
                      {game.officialName && (
                        <p className="text-slate-400 text-sm sm:text-base font-semibold mt-1">
                          Protocolo de neurociencia: <strong className="text-slate-200">{game.officialName}</strong>
                        </p>
                      )}
                    </div>

                    <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                      {game.whatItIs}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-700/60 flex flex-col sm:flex-row items-center gap-3">
                    <button
                      onClick={() => {
                        sound.playClick();
                        setViewState('detail-nback');
                      }}
                      className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-slate-950" />
                      <span>Entrenar ahora con N pasos atrás</span>
                    </button>

                    <button
                      onClick={() => {
                        sound.playClick();
                        setViewState('menu');
                        setSelectedUpcomingGameId(null);
                      }}
                      className="w-full sm:w-auto px-5 py-3.5 bg-slate-700 hover:bg-slate-650 text-white font-bold rounded-xl text-sm cursor-pointer"
                    >
                      Volver al catálogo
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Wide Details: "En qué consiste" and "Descripción para programar" */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              {/* Card 1: En qué consiste */}
              <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-indigo-500/40 space-y-4 shadow-xl">
                <div className="flex items-center gap-3 border-b border-slate-700 pb-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-black">
                    <Target className="w-5 h-5 text-indigo-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white">¿En qué consiste?</h3>
                    <p className="text-xs text-indigo-300 font-semibold">Objetivo del protocolo clínico</p>
                  </div>
                </div>

                <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                  {game.whatItIs}
                </p>

                <div className="p-4 bg-slate-850 rounded-2xl border border-slate-700 space-y-1">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                    Beneficio Neurocognitivo Principal:
                  </span>
                  <p className="text-slate-300 text-sm leading-relaxed">{game.cognitiveBenefit}</p>
                </div>
              </div>

              {/* Card 2: Descripción para programar */}
              <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl">
                <div className="flex items-center gap-3 border-b border-slate-700 pb-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-black">
                    <Zap className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white">Diseño y Mecánica</h3>
                    <p className="text-xs text-emerald-300 font-semibold">Especificación de la dinámica interactiva</p>
                  </div>
                </div>

                <div className="p-4 bg-slate-900/90 rounded-2xl border border-slate-750 text-slate-200 text-sm sm:text-base leading-relaxed space-y-2">
                  <p className="font-medium text-slate-100">{game.devDescription}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {game.tags.map(tag => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 bg-slate-850 border border-slate-700 rounded-lg text-xs font-medium text-slate-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: PANTALLA GRANDE EN MODO ANCHO DE "N PASOS ATRÁS" (ZERO POPUPS)
  // =========================================================================
  if (viewState === 'detail-nback') {
    return (
      <div className="space-y-8 animate-in fade-in duration-200 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Juegos de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 uppercase tracking-wider">Juego Disponible Completo</span>
          </div>
        </div>

        {/* Big Wide Hero Card */}
        <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Cover Image */}
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
              <img
                src={nBackCover}
                alt="N pasos atrás Dual N-Back"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Juego Destacado
                </span>
              </div>
            </div>

            {/* Details & Action Launcher */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-400/40">
                    Dual & Triple N-Back
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                    Memoria de Trabajo WMC
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    Protocolo N=2
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                    N pasos atrás
                  </h1>
                  <p className="text-slate-400 text-base font-semibold mt-1">
                    El estándar científico de oro en gimnasia cerebral
                  </p>
                </div>

                <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                  Desarrollado en neurociencia clínica (Jaeggi y cols.), este ejercicio entrena de manera directa la <strong>Capacidad de Memoria de Trabajo (WMC)</strong> y la <strong>inteligencia fluida</strong>.
                </p>

                <div className="p-4 bg-indigo-950/40 rounded-2xl border border-indigo-600/40 text-xs sm:text-sm text-indigo-200 flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <span>
                    En cada turno debes decidir si el estímulo actual coincide con el que apareció exactamente <strong>hace 2 turnos</strong> (ignorando el turno inmediatamente anterior).
                  </span>
                </div>
              </div>

              {/* Action Buttons in Hero */}
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-slate-700/60">
                <button
                  onClick={() => {
                    sound.playClick();
                    onPlayGame('dual-n-back');
                  }}
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>JUGAR AHORA</span>
                </button>

                <button
                  onClick={() => {
                    sound.playClick();
                    setViewState('tutorial-nback');
                  }}
                  className="w-full sm:w-auto px-6 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl text-base transition-colors cursor-pointer flex items-center justify-center gap-2.5 shadow-lg"
                >
                  <HelpCircle className="w-5 h-5 text-amber-400" />
                  <span>Ver Tutorial Interactivo</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            DETAILED EXPLANATION OF THE 3 LEVELS (IN WIDE MODE, ZERO POPUPS)
            ===================================================================== */}
        <div className="space-y-6 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Explicación Detallada de los 3 Niveles
              </h2>
              <p className="text-slate-400 text-sm font-medium">
                Reglas y ejemplos paso a paso para dominar la memoria operativa
              </p>
            </div>
          </div>

          {/* LEVEL 1: SOLO POSICIÓN */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟢</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400">
                    Nivel 1: Con 1 Objeto (Solo Posición)
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                    Single N-Back · Modalidad Visoespacial
                  </span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-bold">
                1 Botón de Coincidencia (Posición)
              </span>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              En este nivel básico (llamado Single N-Back), solo tienes que prestar atención a dónde aparece el estímulo visual en la cuadrícula de 3×3 casillas. No hay sonidos ni cambios de color.
            </p>

            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Turno 1:</span>
                <span>Aparece un cuadrado en la esquina superior izquierda. <em>(Memorizas: Posición 1)</em></span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Turno 2:</span>
                <span>El cuadrado se mueve al centro. <em>(Memorizas: Posición 2)</em></span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Turno 3:</span>
                <div className="space-y-1">
                  <span>El cuadrado vuelve a aparecer en la esquina superior izquierda.</span>
                  <div className="pl-3 border-l-2 border-emerald-400 text-emerald-300 font-semibold text-xs sm:text-sm">
                    <strong>¿Qué haces?</strong> Comparas el Turno 3 con el Turno 1 (hace 2 pasos). Como coinciden en la misma posición, presionas el botón de <strong>"Coincidencia Visual"</strong>.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Turno 4:</span>
                <div className="space-y-1">
                  <span>El cuadrado aparece abajo a la derecha.</span>
                  <div className="pl-3 border-l-2 border-slate-600 text-slate-400 font-semibold text-xs sm:text-sm">
                    <strong>¿Qué haces?</strong> Comparas el Turno 4 con el Turno 2. No coinciden. No presionas nada.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* LEVEL 2: POSICIÓN Y VOZ */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-blue-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔵</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-blue-400">
                    Nivel 2: Con 2 Objetos (Posición y Voz)
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                    El clásico Dual N-Back · Audio + Visoespacial
                  </span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-blue-500/20 text-blue-300 border border-blue-500/40 rounded-full text-xs font-bold">
                2 Botones (Posición + Sonido)
              </span>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              Este es el clásico Dual N-Back. Ahora ocurren dos secuencias independientes al mismo tiempo. Tienes un botón para la posición y otro botón diferente para el sonido de la letra hablada.
            </p>

            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Turno 1:</span>
                <span>El cuadrado se ilumina arriba a la derecha + escuchas la letra "A".</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Turno 2:</span>
                <span>El cuadrado se ilumina abajo a la izquierda + escuchas la letra "B".</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Turno 3:</span>
                <div className="space-y-1">
                  <span>El cuadrado se ilumina arriba a la derecha + escuchas la letra "C".</span>
                  <div className="pl-3 border-l-2 border-blue-400 text-blue-300 font-semibold text-xs sm:text-sm">
                    <strong>¿Qué haces?</strong> Comparas con el Turno 1. La posición coincide (arriba a la derecha), pero la letra no ("C" vs "A"). <strong>Presionas solo el botón de "Posición"</strong>.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Turno 4:</span>
                <div className="space-y-1">
                  <span>El cuadrado se ilumina en el centro + escuchas la letra "B".</span>
                  <div className="pl-3 border-l-2 border-blue-400 text-blue-300 font-semibold text-xs sm:text-sm">
                    <strong>¿Qué haces?</strong> Comparas con el Turno 2. La posición no coincide, pero la letra sí ("B" vs "B"). <strong>Presionas solo el botón de "Audio"</strong>.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Turno 5:</span>
                <div className="space-y-1">
                  <div className="pl-3 border-l-2 border-indigo-400 text-indigo-300 font-semibold text-xs sm:text-sm">
                    Si en este turno la posición y la letra coincidieran con las del Turno 3, <strong>presionarías ambos botones a la vez</strong>.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* LEVEL 3: POSICIÓN, VOZ Y COLOR */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-red-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔴</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-red-400">
                    Nivel 3: Con 3 Objetos (Posición, Voz y Color)
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                    Triple N-Back · Letra exclusivamente por sonido
                  </span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">
                3 Botones (Posición + Sonido + Color)
              </span>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              Este nivel avanzado se conoce como Triple N-Back. Añadimos una tercera variable independiente: el cuadrado de los 9 recuadros cambiará de color (por ejemplo: rojo, verde, azul o amarillo). Tienes tres botones independientes en la pantalla.
            </p>

            <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs sm:text-sm text-amber-300 font-bold flex items-center gap-2">
              <Volume2 className="w-5 h-5 shrink-0" />
              <span>Regla esencial: En el nivel 3 la letra NO sale grande por pantalla; únicamente se escuchará a través de la voz para desafiar tu memoria auditiva.</span>
            </div>

            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Turno 1:</span>
                <span>Cuadrado Azul arriba a la izquierda + escuchas la letra "X".</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Turno 2:</span>
                <span>Cuadrado Rojo en el centro + escuchas la letra "Y".</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Turno 3:</span>
                <div className="space-y-1.5">
                  <span>Cuadrado Azul abajo a la derecha + escuchas la letra "X".</span>
                  <div className="pl-3 border-l-2 border-red-400 text-red-200 font-semibold text-xs sm:text-sm space-y-1">
                    <p><strong>Análisis comparando con el Turno 1:</strong></p>
                    <p>• La posición NO coincide.</p>
                    <p>• El sonido SÍ coincide ("X" frente a "X").</p>
                    <p>• El color SÍ coincide (Azul frente a Azul).</p>
                    <p className="text-amber-300 font-black pt-1">
                      ¿Qué haces? Presionas el botón de "Audio" y el botón de "Color" al mismo tiempo, pero dejas libre el de posición.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-750">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl font-bold text-sm cursor-pointer border border-slate-700"
          >
            ← Volver al Menú de Modo Serio
          </button>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              onClick={() => {
                sound.playClick();
                setViewState('tutorial-nback');
              }}
              className="w-full sm:w-auto px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <HelpCircle className="w-4 h-4 text-amber-400" />
              <span>Ver Tutorial Interactivo</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                onPlayGame('dual-n-back');
              }}
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>JUGAR AHORA</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3b: PANTALLA GRANDE DE "EL CLASIFICADOR" (ZERO POPUPS)
  // =========================================================================
  if (viewState === 'detail-clasificador') {
    return (
      <div className="space-y-8 animate-in fade-in duration-200 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Juegos de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 uppercase tracking-wider">Juego Disponible Completo</span>
          </div>
        </div>

        {/* Big Wide Hero Card */}
        <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Cover Image */}
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
              <img
                src={elClasificadorCover}
                alt="El Clasificador"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Juego Destacado
                </span>
              </div>
            </div>

            {/* Details & Action Launcher */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-orange-500/20 text-orange-300 border border-orange-400/40">
                    Go / No-Go + Stop-Signal
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                    Control Inhibitorio
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    3 Fases · 3 minutos
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                    El Clasificador
                  </h1>
                  <p className="text-slate-400 text-base font-semibold mt-1">
                    Frena tus impulsos a tiempo
                  </p>
                </div>

                <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                  Este ejercicio entrena el <strong>control inhibitorio</strong> y la capacidad de
                  <strong> cancelar una acción ya iniciada</strong>, una de las funciones ejecutivas
                  más importantes para el autocontrol y la toma de decisiones en el día a día.
                </p>

                <div className="p-4 bg-indigo-950/40 rounded-2xl border border-indigo-600/40 text-xs sm:text-sm text-indigo-200 flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <span>
                    Regla de oro: pulsa lo más rápido posible ante los estímulos permitidos, pero
                    <strong> congela la mano</strong> ante las señales prohibidas (naranja) o cuando la
                    flecha se vuelve <strong>roja</strong>.
                  </span>
                </div>
              </div>

              {/* Action Buttons in Hero */}
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-slate-700/60">
                <button
                  onClick={() => {
                    sound.playClick();
                    onPlayGame('el-clasificador');
                  }}
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>JUGAR AHORA</span>
                </button>

                <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>Duración de sesión: 3 minutos</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            DETAILED EXPLANATION OF THE 3 PHASES
            ===================================================================== */}
        <div className="space-y-6 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                Explicación Detallada de las 3 Fases
              </h2>
              <p className="text-slate-400 text-sm font-medium">
                Dificultad creciente y adaptada de forma invisible a tu rendimiento
              </p>
            </div>
          </div>

          {/* FASE 1 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟢</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400">
                    Fase 1: El Filtro Básico (Go / No-Go)
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                    Inhibición simple ante un estímulo fijo
                  </span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-bold">
                Botón Derecho
              </span>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              Esta fase acostumbra al cerebro a un ritmo constante y entrena el freno ante un estímulo
              que aparece de forma imprevista.
            </p>

            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Estímulo GO:</span>
                <span>Aparece un <strong className="text-blue-400">cuadrado azul</strong> en el centro. Pulsa el botón DERECHO lo más rápido posible. Sale el 80% de las veces.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-orange-400 font-bold">• Estímulo NO-GO:</span>
                <span>De forma inesperada aparece un <strong className="text-orange-400">cuadrado naranja</strong>. No pulses nada: la figura desaparece sola al segundo y medio.</span>
              </div>
            </div>
          </div>

          {/* FASE 2 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-amber-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟡</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-amber-400">
                    Fase 2: Elección Coherente
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                    Inhibición con carga mental espacial
                  </span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">
                Izquierda o Derecha
              </span>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              Añadimos una regla de decisión espacial antes de aplicar el freno, lo que exige más
              atención y coordinación.
            </p>

            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Estímulo GO:</span>
                <span>Aparece una <strong className="text-blue-400">flecha azul</strong>. Si apunta a la izquierda, pulsa el botón izquierdo; si apunta a la derecha, el derecho.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-orange-400 font-bold">• Estímulo NO-GO:</span>
                <span>De repente aparece un <strong className="text-orange-400">círculo naranja</strong>. Al ser otra forma y otro color, actúa como señal de ALTO absoluta: no pulses ningún botón.</span>
              </div>
            </div>
          </div>

          {/* FASE 3 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-red-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔴</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-red-400">
                    Fase 3: La Señal de Alerta (Stop-Signal)
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">
                    Cancelación de una acción ya iniciada
                  </span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">
                Freno en el último instante
              </span>
            </div>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              La fase más exigente: el estímulo prohibido no aparece desde el principio, sino por
              sorpresa cuando ya estás moviendo el dedo.
            </p>

            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold">• Comienza el ensayo (GO):</span>
                <span>Aparece una flecha azul (hacia la izquierda o la derecha). Detectas la dirección e inicias el movimiento para pulsar el botón correcto.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Señal de STOP repentina:</span>
                <span>En algunos ensayos, una fracción de segundo después, la flecha se transforma de golpe en una <strong className="text-red-400">flecha roja</strong> y emite un pitido corto. Debes interrumpir y cancelar la orden que tu cerebro ya había mandado a tu mano.</span>
              </div>
            </div>

            <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs sm:text-sm text-amber-300 font-bold flex items-center gap-2">
              <Zap className="w-5 h-5 shrink-0" />
              <span>
                Ajuste invisible: si frenas a tiempo, la flecha roja tardará algo más en aparecer (menos
                margen). Si fallas y pulsas, aparecerá casi de inmediato para recuperar tu confianza.
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-750">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl font-bold text-sm cursor-pointer border border-slate-700"
          >
            ← Volver al Menú de Modo Serio
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onPlayGame('el-clasificador');
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JUGAR AHORA</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3c: PANTALLA GRANDE DE "FLEXIMENTE" (ZERO POPUPS)
  // =========================================================================
  if (viewState === 'detail-flexi') {
    return (
      <div className="space-y-8 animate-in fade-in duration-200 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Juegos de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 uppercase tracking-wider">Juego Disponible Completo</span>
          </div>
        </div>

        {/* Big Wide Hero Card */}
        <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Cover Image */}
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
              <img src={flexiMenteCover} alt="FlexiMente" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Juego Destacado
                </span>
              </div>
            </div>

            {/* Details & Action Launcher */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-violet-500/20 text-violet-300 border border-violet-400/40">
                    WCST · Set-Shifting
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                    Flexibilidad Cognitiva
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    3 Niveles · Sin límite de tiempo
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">FlexiMente</h1>
                  <p className="text-slate-400 text-base font-semibold mt-1">Cambio de Regla</p>
                </div>

                <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                  Una adaptación accesible del <strong>Test de Cartas de Wisconsin</strong>. Clasifica cada
                  carta según una regla oculta y, sobre todo, <strong>adáptate cuando la regla cambie sin avisar</strong>.
                  Entrena romper patrones automatizados: la esencia de la flexibilidad mental.
                </p>

                <div className="p-4 bg-indigo-950/40 rounded-2xl border border-indigo-600/40 text-xs sm:text-sm text-indigo-200 flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <span>
                    Se empareja por <strong>color</strong>, por <strong>forma</strong> o por <strong>número</strong> de
                    elementos. No hay tiempo límite: el objetivo es aprender y adaptarse, nunca competir contra el reloj.
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-slate-700/60">
                <button
                  onClick={() => {
                    sound.playClick();
                    onPlayGame('flexi-mente');
                  }}
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>JUGAR AHORA</span>
                </button>

                <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>Descubre 4 reglas para completar la sesión</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            EXPLICACIÓN DE LOS 3 NIVELES
            ===================================================================== */}
        <div className="space-y-6 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Los 3 Niveles de Dificultad</h2>
              <p className="text-slate-400 text-sm font-medium">
                Del aprendizaje guiado al cambio de regla puro y silencioso
              </p>
            </div>
          </div>

          {/* Cómo se juega */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Layers className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">2 cartas fijas</strong> arriba: 1 triángulo rojo a la izquierda y 2 círculos azules a la derecha.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Regla implícita:</strong> se descubre por ensayo y error (color, forma o número).
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Cambio silencioso:</strong> tras una racha, la regla cambia y tu error es la pista.
              </p>
            </div>
          </div>

          {/* NIVEL 1 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟢</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400">Nivel 1: Básico</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Introducción y adaptación</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-bold">
                2 dimensiones
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Cartas:</span>
                <span>Varían solo por <strong>color</strong> (rojo/azul) y <strong>forma</strong> (triángulo/círculo). Se omite el número para reducir la carga inicial.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Cambio:</span>
                <span>La regla cambia tras <strong>6 aciertos seguidos</strong>, con un aviso amable ("¡La regla ha cambiado!") y un parpadeo suave de las cartas.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Tiempo:</span>
                <span>Ilimitado. Enfocado en el aprendizaje y la confianza.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 2 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-amber-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟡</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-amber-400">Nivel 2: Intermedio</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Estándar clínico (WCST puro)</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">
                3 dimensiones
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Cartas:</span>
                <span>Las tres dimensiones completas: <strong>color</strong>, <strong>forma</strong> y <strong>cantidad</strong> (1 o 2 elementos).</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Cambio:</span>
                <span>En <strong>silencio absoluto</strong> tras 5 aciertos. Tu primer fallo al aplicar la regla anterior es la pista para deducir la nueva (conducta perseverativa).</span>
              </div>
            </div>
          </div>

          {/* NIVEL 3 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-red-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔴</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-red-400">Nivel 3: Avanzado</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Alta exigencia y agilidad mental</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">
                Cambios frecuentes
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Cambio:</span>
                <span>Impredecible, tras rachas cortas de solo <strong>3 o 4 aciertos</strong>.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Adaptabilidad:</span>
                <span>Si perseveras con la regla anterior tras varios errores, el juego ajusta la secuencia de cartas para <strong>reorientar tu atención</strong>.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Fluidez:</span>
                <span>Un indicador suave (sin cuentas atrás) muestra tu agilidad de respuesta, sin penalizar nunca.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-750">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl font-bold text-sm cursor-pointer border border-slate-700"
          >
            ← Volver al Menú de Modo Serio
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onPlayGame('flexi-mente');
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JUGAR AHORA</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: FICHA "ATENCIÓN FRACCIONADA" (ANT)
  // =========================================================================
  if (viewState === 'detail-atencion') {
    return (
      <div className="space-y-8 animate-in fade-in duration-200 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Juegos de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 uppercase tracking-wider">Juego Disponible Completo</span>
          </div>
        </div>

        {/* Big Wide Hero Card */}
        <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Cover Image */}
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
              <img src={atencionFraccionadaCover} alt="Atención Fraccionada" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Juego Destacado
                </span>
              </div>
            </div>

            {/* Details & Action Launcher */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-sky-500/20 text-sky-300 border border-sky-400/40">
                    ANT · Redes Atencionales
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                    Atención y Control Ejecutivo
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    3 Niveles · Ventana de tiempo estricta
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">Atención Fraccionada</h1>
                  <p className="text-slate-400 text-base font-semibold mt-1">El reto de las flechas y la cruz</p>
                </div>

                <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                  Una adaptación accesible del <strong>Attention Network Test (ANT)</strong>. Mira la hilera de cinco
                  flechas y responde <strong>solo hacia dónde apunta la flecha central</strong>: los flancos son
                  distractores. Entrena alerta, orientación espacial y control ejecutivo.
                </p>

                <div className="p-4 bg-sky-950/40 rounded-2xl border border-sky-600/40 text-xs sm:text-sm text-sky-200 flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    La regla de oro: <strong>ignora las flechas de los lados</strong> y responde lo más rápido y con
                    precisión. La cruz central (+) permanece siempre en pantalla para fijar tu atención.
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-slate-700/60">
                <button
                  onClick={() => {
                    sound.playClick();
                    onPlayGame('atencion-fraccionada');
                  }}
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>JUGAR AHORA</span>
                </button>

                <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>Responde solo la dirección de la flecha central</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            EXPLICACIÓN DE LOS 3 NIVELES
            ===================================================================== */}
        <div className="space-y-6 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Los 3 Niveles de Dificultad</h2>
              <p className="text-slate-400 text-sm font-medium">
                De la alerta básica al control ejecutivo con pistas engañosas
              </p>
            </div>
          </div>

          {/* Cómo se juega */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Eye className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Mira solo el centro:</strong> la flecha central manda; los flancos son distractores.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Pista (*):</strong> anticipa dónde saldrá el estímulo. En el nivel 3 puede engañar.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Zap className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Rápido y preciso:</strong> responde en cuanto lo veas, dentro de la ventana de tiempo.
              </p>
            </div>
          </div>

          {/* NIVEL 1 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟢</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400">Nivel 1: Básico</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Entrenamiento y red de alerta</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-bold">
                Hasta 1.500 ms · 20 ensayos
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Estímulos:</span>
                <span>Las flechas salen siempre <strong>en el centro</strong> (sobre la cruz). Solo hay filas <strong>congruentes</strong> (→ → → → →) y <strong>neutras</strong> (─ ─ → ─ ─), sin conflicto.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Pista:</span>
                <span>Un <strong>asterisco central (*)</strong> con un leve tono avisa de que el estímulo sale de inmediato. Siempre fiable.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Evaluación:</span>
                <span>Velocidad y alerta general. Enfocado en adaptarse a la dinámica sin frustración.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 2 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-amber-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟡</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-amber-400">Nivel 2: Intermedio</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Conflicto visual y orientación espacial</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">
                Hasta 1.000 ms · 24 ensayos
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Estímulos:</span>
                <span>Las flechas aparecen aleatoriamente <strong>arriba o abajo</strong>. Se introducen filas <strong>incongruentes</strong> (← ← → ← ←), donde los flancos apuntan al lado contrario.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Pista:</span>
                <span><strong>Válida</strong> (el asterisco aparece donde saldrán las flechas) o <strong>sin pista</strong> (aparecen por sorpresa). El parpadeo dura ~150 ms.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Evaluación:</span>
                <span>Orientación espacial y resolución del conflicto visual.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 3 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-red-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔴</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-red-400">Nivel 3: Avanzado</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Alta carga cognitiva y engaño</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">
                600-800 ms · 20 ensayos
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Estímulos:</span>
                <span>El <strong>80% de los ensayos son incongruentes</strong> (máximo conflicto). Distractor opcional: la flecha central late de forma sutil.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Pista engañosa:</span>
                <span>El asterisco aparece <strong>en el lado opuesto</strong> al que saldrán las flechas, obligando a reorientar la atención a gran velocidad.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Tiempo:</span>
                <span>Ventana <strong>estricta (600-800 ms)</strong>. Si no respondes a tiempo, cuenta como fallo por omisión.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-750">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl font-bold text-sm cursor-pointer border border-slate-700"
          >
            ← Volver al Menú de Modo Serio
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onPlayGame('atencion-fraccionada');
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JUGAR AHORA</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: FICHA "PLANIFICACIÓN" (MEMORIA PROSPECTIVA)
  // =========================================================================
  if (viewState === 'detail-planificacion') {
    return (
      <div className="space-y-8 animate-in fade-in duration-200 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Juegos de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 uppercase tracking-wider">Juego Disponible Completo</span>
          </div>
        </div>

        {/* Big Wide Hero Card */}
        <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Cover Image */}
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
              <img src={planificacionCover} alt="Planificación" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Juego Destacado
                </span>
              </div>
            </div>

            {/* Details & Action Launcher */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-violet-500/20 text-violet-300 border border-violet-400/40">
                    Memoria Prospectiva
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                    Multitarea Ecológica
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    3 Niveles · Evento · Tiempo · Mixto
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">Planificación</h1>
                  <p className="text-slate-400 text-base font-semibold mt-1">El reto de recordar tus pendientes</p>
                </div>

                <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                  Mientras clasificas elementos en tu <strong>bandeja de trabajo</strong>, debes recordar{' '}
                  <strong>por iniciativa propia</strong> ejecutar una acción secundaria: registrar avisos, verificar
                  cada cierto tiempo o atender una alerta. Entrena la memoria de intenciones futuras.
                </p>

                <div className="p-4 bg-violet-950/40 rounded-2xl border border-violet-600/40 text-xs sm:text-sm text-violet-200 flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Regla de oro:</strong> el sistema <strong>no</strong> interrumpe con avisos en el centro de
                    la pantalla. Debes inhibir la concentración absoluta en la tarea principal y vigilar el reloj o los
                    estímulos para actuar a tiempo.
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-slate-700/60">
                <button
                  onClick={() => {
                    sound.playClick();
                    onPlayGame('planificacion');
                  }}
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>JUGAR AHORA</span>
                </button>

                <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>Clasifica en la bandeja y no olvides tus pendientes</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            EXPLICACIÓN DE LOS 3 NIVELES
            ===================================================================== */}
        <div className="space-y-6 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Los 3 Niveles de Dificultad</h2>
              <p className="text-slate-400 text-sm font-medium">
                De la memoria por evento hasta la multitarea dual bajo presión
              </p>
            </div>
          </div>

          {/* Cómo se juega */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Eye className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Tarea principal:</strong> clasifica cada elemento en la bandeja (Izquierda / Derecha).
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Clock className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Vigila el reloj:</strong> es la única referencia para saber cuándo toca actuar.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Zap className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Pendiente en mente:</strong> recuerda el botón lateral de acción diferida sin avisos.
              </p>
            </div>
          </div>

          {/* NIVEL 1 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟢</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400">Nivel 1: Básico</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Memoria prospectiva por evento</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-bold">
                Margen amplio · 5 s
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Tarea principal:</span>
                <span>Organiza archivos en dos carpetas al ritmo que quieras (azul a la izquierda, ámbar a la derecha), sin presión de tiempo.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Regla prospectiva (evento):</span>
                <span>Cuando aparezca un <strong>sobre</strong> en la bandeja, pulsa el botón lateral <strong>REGISTRAR</strong> antes de clasificarlo. Margen amplio de 5 s, sin penalización estricta.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Evaluación:</span>
                <span>Asociación de eventos clave y reconocimiento de estímulos.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 2 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-amber-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟡</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-amber-400">Nivel 2: Intermedio</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Memoria prospectiva por tiempo</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">
                Cada 2 minutos · ±15 s
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Tarea principal:</span>
                <span>Gestión de inventario por validación de datos: clasifica números (par a la izquierda, impar a la derecha) con concentración continua.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Regla prospectiva (tiempo):</span>
                <span>Debes pulsar <strong>VERIFICAR</strong> exactamente cada 2 minutos (cuando el reloj marque 02:00 y 04:00). El sistema no emite ningún sonido ni aviso.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Evaluación:</span>
                <span>Planificación temporal y gestión autónoma del tiempo. Tolerancia: ±15 segundos.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 3 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-red-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔴</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-red-400">Nivel 3: Avanzado</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Multitarea dual y reglas complejas</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">
                Cada 90 s · ±5 s
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Tarea principal:</span>
                <span>Flujo dinámico y rápido de clasificación por forma (círculo a la izquierda, cuadrado a la derecha) que exige alta velocidad de procesamiento.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Regla de tiempo:</span>
                <span>Pulsa <strong>VERIFICAR</strong> cada 90 segundos, con tolerancia muy estrecha de ±5 s.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Regla de evento:</span>
                <span>Si aparece el <strong>icono de alerta azul</strong> arriba, omite la verificación y pulsa el botón de <strong>EMERGENCIA</strong> en su lugar.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Evaluación:</span>
                <span>Inhibición, multitarea y memoria prospectiva dual (fallos por omisión y por comisión).</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-750">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl font-bold text-sm cursor-pointer border border-slate-700"
          >
            ← Volver al Menú de Modo Serio
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onPlayGame('planificacion');
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JUGAR AHORA</span>
          </button>
        </div>
      </div>
    );
  }

  if (viewState === 'detail-conecta-puntos') {
    return (
      <div className="space-y-8 animate-in fade-in duration-200 w-full">
        {/* Navigation Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Menú de Juegos de Modo Serio</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 uppercase tracking-wider">Juego Disponible Completo</span>
          </div>
        </div>

        {/* Big Wide Hero Card */}
        <div className="bg-slate-800/90 rounded-3xl border border-slate-700 overflow-hidden shadow-2xl w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            {/* Cover Image */}
            <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full">
              <img src={conectaPuntosCover} alt="Conecta puntos y letras" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900/95 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Juego Destacado
                </span>
              </div>
            </div>

            {/* Details & Action Launcher */}
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-sky-500/20 text-sky-300 border border-sky-400/40">
                    Velocidad y Alternancia
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-700 text-slate-300">
                    Trail Making Test
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    3 Niveles · Numérico · Alterno · Con distractores
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">Conecta puntos y letras</h1>
                  <p className="text-slate-400 text-base font-semibold mt-1">Une la secuencia en el menor tiempo posible</p>
                </div>

                <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                  Dibuja un <strong>trazo continuo</strong> que una los círculos en el orden correcto: sólo números,
                  o alternando <strong>números y letras</strong>. Entrena tu velocidad de procesamiento visual y tu
                  agilidad para cambiar de tarea sin titubear.
                </p>

                <div className="p-4 bg-sky-950/40 rounded-2xl border border-sky-600/40 text-xs sm:text-sm text-sky-200 flex items-start gap-2.5">
                  <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Regla de oro:</strong> fluidez y velocidad. El tiempo total y la corrección de errores son
                    la clave. Si tocas un nodo equivocado, el trazo se cancela y debes corregir el rumbo de inmediato.
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-slate-700/60">
                <button
                  onClick={() => {
                    sound.playClick();
                    onPlayGame('conecta-puntos-letras');
                  }}
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>JUGAR AHORA</span>
                </button>

                <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span>Rastrea, alterna y conecta sin errores</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =====================================================================
            EXPLICACIÓN DE LOS 3 NIVELES
            ===================================================================== */}
        <div className="space-y-6 w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Los 3 Niveles de Dificultad</h2>
              <p className="text-slate-400 text-sm font-medium">
                Del rastreo numérico puro a la alternancia con distractores
              </p>
            </div>
          </div>

          {/* Cómo se juega */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Eye className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Rastrea:</strong> localiza cada vez el siguiente nodo de la secuencia.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Zap className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Conecta:</strong> dibuja un trazo continuo azul del nodo actual al siguiente.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Corrige:</strong> si fallas el nodo, la línea se cancela y retomas sin parar el reloj.
              </p>
            </div>
          </div>

          {/* NIVEL 1 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-emerald-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟢</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400">Nivel 1: Básico</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Secuencia numérica lineal</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-bold">
                12 nodos · objetivo &lt; 45 s
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Secuencia:</span>
                <span>Une los números del 1 al 12 en orden (1 → 2 → 3 … → 12).</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Disposición:</span>
                <span>Distribución amplia y rutas intuitivas para minimizar cruzamientos complejos y adaptarte al control del ratón o del dedo.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Error:</span>
                <span>Si conectas un número equivocado, el nodo parpadea en rojo, la línea no se fija y retomas desde donde ibas.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-400 font-bold">• Evaluación:</span>
                <span>Velocidad de procesamiento y rastreo visual puro.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 2 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-amber-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🟡</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-amber-400">Nivel 2: Intermedio</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Alternancia numérica y alfabética</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-xs font-bold">
                14 nodos · error +2 s
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Secuencia:</span>
                <span>Alterna constantemente entre números y letras: 1 → A → 2 → B → 3 → C … hasta 7 → G (14 nodos en total).</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Disposición:</span>
                <span>Números y letras están mezclados en el espacio, forzando al ojo a omitir los nodos cercanos que no corresponden al siguiente paso.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Error:</span>
                <span>Al equivocarte de secuencia, el cronómetro sigue corriendo y se añade una <strong>penalización de +2 s</strong>, registrando tu latencia de corrección.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-amber-400 font-bold">• Evaluación:</span>
                <span>Flexibilidad mental, memoria de trabajo y alternancia entre dos reglas categóricas.</span>
              </div>
            </div>
          </div>

          {/* NIVEL 3 */}
          <div className="p-6 sm:p-8 bg-slate-800/90 rounded-3xl border border-red-500/40 space-y-4 shadow-xl w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔴</span>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-red-400">Nivel 3: Avanzado</h3>
                  <span className="text-xs sm:text-sm text-slate-400 font-semibold">Alternancia con distractores visuales</span>
                </div>
              </div>
              <span className="px-3.5 py-1.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full text-xs font-bold">
                24 nodos + trampas
              </span>
            </div>
            <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-750 space-y-3 text-sm font-medium">
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Secuencia:</span>
                <span>Alternancia completa: 1 → A → 2 → B … hasta 12 → L (24 nodos activos).</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Distractores:</span>
                <span>Se añaden nodos trampa con símbolos o letras fuera de orden (#, @, Z, X, %) que no forman parte de la secuencia y debes ignorar por completo.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Densidad:</span>
                <span>Alta densidad de nodos: los trazos a menudo deben pasar cerca de otros círculos sin tocarlos accidentalmente.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-red-400 font-bold">• Evaluación:</span>
                <span>Control ejecutivo, inhibición de respuesta y velocidad de procesamiento bajo interferencia visual.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-750">
          <button
            onClick={() => {
              sound.playClick();
              setViewState('menu');
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl font-bold text-sm cursor-pointer border border-slate-700"
          >
            ← Volver al Menú de Modo Serio
          </button>

          <button
            onClick={() => {
              sound.playClick();
              onPlayGame('conecta-puntos-letras');
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 rounded-xl font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>JUGAR AHORA</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: MENÚ INTERNO DE MODO SERIO (ZERO POPUPS, SAME AS BIBLIOTECA)
  // =========================================================================
  return (
    <div className="space-y-8 animate-in fade-in duration-200 w-full">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-950 border border-indigo-700/60 p-6 sm:p-10 shadow-2xl">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-400/40 rounded-full text-xs font-black uppercase text-indigo-300">
            <Brain className="w-4 h-4 text-indigo-400" />
            <span>Modo Serio · Neuroestimulación Avanzada</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
            Entrenamiento de Alta Exigencia
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            Ejercicios cognitivos diseñados a partir de protocolos clínicos de neurociencia. Selecciona un ejercicio para ver su ficha y especificación completa sin popups.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-400 font-semibold">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Protocolos Científicos Validados</span>
            </span>
            <span>·</span>
            <span>6 juegos disponibles · 2 en preparación técnica</span>
            <span>·</span>
            <span>Explicaciones completas en modo ancho</span>
          </div>
        </div>
      </div>

      {/* Internal Navigation Menu (same pattern as Biblioteca) */}
      <div className="space-y-4">
        {/* Category Segmented Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categoryTabs.map(cat => {
            const isSelected = activeCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => {
                  sound.playClick();
                  setActiveCategory(cat.id);
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20 scale-102'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-750 hover:text-white border border-slate-700/60'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-mono ${
                    isSelected
                      ? 'bg-slate-950/20 text-slate-950 font-bold'
                      : 'bg-slate-700/60 text-slate-400'
                  }`}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Bar in Modo Serio */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, protocolo oficial o área cognitiva en Modo Serio..."
            aria-label="Buscar en Modo Serio"
            className="w-full pl-12 pr-10 py-3.5 bg-slate-800/90 border border-slate-700 rounded-2xl text-slate-100 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Internal Games Grid (same layout as Biblioteca) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span>Mostrando {filteredSeriousGames.length} ejercicio{filteredSeriousGames.length !== 1 ? 's' : ''} en Modo Serio</span>
          <span className="text-amber-400/90 font-medium">Pulsa en una tarjeta para abrir su ficha completa sin popups</span>
        </div>

        {/* Gallery Grid (Maximum 3 games per line, 6 results per page) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedSeriousGames.map(game => {
            const isNBack = game.id === 'dual-n-back';
            const isClasificador = game.id === 'el-clasificador';
            const isFlexi = game.id === 'flexi-mente';
            const isAtencion = game.id === 'atencion-fraccionada';
            const isPlanificacion = game.id === 'planificacion';
            const isConectaPuntos = game.id === 'conecta-puntos-letras';

            return (
              <div
                key={game.id}
                onClick={() => {
                  sound.playClick();
                  if (isNBack) {
                    setViewState('detail-nback');
                  } else if (isClasificador) {
                    setViewState('detail-clasificador');
                  } else if (isFlexi) {
                    setViewState('detail-flexi');
                  } else if (isAtencion) {
                    setViewState('detail-atencion');
                  } else if (isPlanificacion) {
                    setViewState('detail-planificacion');
                  } else if (isConectaPuntos) {
                    setViewState('detail-conecta-puntos');
                  } else {
                    setSelectedUpcomingGameId(game.id);
                    setViewState('detail-upcoming');
                  }
                }}
                className="group bg-slate-800/90 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-2xl overflow-hidden shadow-lg transition-all duration-200 flex flex-col justify-between cursor-pointer hover:shadow-2xl hover:scale-101"
              >
                {/* Visual Header / Cover Image */}
                <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                  <img
                    src={game.coverImage}
                    alt={game.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />

                  {/* Availability Badge: solo se muestra "Próximamente" (ya casi todos están disponibles) */}
                  {!game.isAvailable && (
                    <div className="absolute top-3 left-3">
                      <span className="px-3 py-1 bg-slate-800/90 text-slate-300 border border-slate-600 font-bold text-xs uppercase tracking-wider rounded-full shadow-lg backdrop-blur-sm">
                        Próximamente
                      </span>
                    </div>
                  )}

                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-indigo-950/80 text-indigo-300 border border-indigo-700/60 backdrop-blur-sm truncate max-w-[70%]">
                      {game.categoryLabel}
                    </span>
                    <span className="text-xs font-bold text-amber-400 bg-slate-900/80 px-2 py-0.5 rounded-md shrink-0">
                      3 Niveles
                    </span>
                  </div>
                </div>

                {/* Content Area */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h3 className="text-xl font-black text-white tracking-tight leading-snug group-hover:text-amber-400 transition-colors">
                      {game.title}
                    </h3>
                    {game.officialName && (
                      <p className="text-slate-400 text-xs font-mono">
                        {game.officialName}
                      </p>
                    )}
                    <p className="text-slate-300 text-sm leading-relaxed line-clamp-3">
                      {game.whatItIs}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">
                      {game.isAvailable ? 'Ver explicación y jugar' : 'Ver ficha y dinámica'}
                    </span>
                    <span className="text-amber-400 font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      <span>Ver ficha</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          onPageChange={setGridPage}
          previousLabel={t.common.previous}
          nextLabel={t.common.next}
          pageLabel={t.common.pageLabel}
          moreResultsLabel={t.common.moreResults}
        />
      </div>
    </div>
  );
};
