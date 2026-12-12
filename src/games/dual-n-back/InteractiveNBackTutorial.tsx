import React, { useState, useEffect, useCallback } from 'react';
import {
  Brain,
  Volume2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  RotateCcw,
  Play,
  X,
  VolumeX,
} from 'lucide-react';
import { sound } from '../../services/sound';
import { Language } from '../../types';

interface InteractiveNBackTutorialProps {
  lang?: Language;
  isInline?: boolean;
  onClose: () => void;
  onStartPlaying: () => void;
}

export const InteractiveNBackTutorial: React.FC<InteractiveNBackTutorialProps> = ({
  lang = 'es',
  isInline = false,
  onClose,
  onStartPlaying,
}) => {
  // 5 Interactive Steps:
  // 1 = N=1 Posición básica
  // 2 = N=2 Dos pasos atrás
  // 3 = Nivel 2: Posición + Voz
  // 4 = Coincidencia Doble (Ambos a la vez)
  // 5 = Nivel 3: Color (Triple N-Back)
  const [step, setStep] = useState<number>(1);
  const [subStep, setSubStep] = useState<number>(0);

  // User input states during interactive exercises
  const [pressedPos, setPressedPos] = useState<boolean>(false);
  const [pressedAudio, setPressedAudio] = useState<boolean>(false);
  const [pressedColor, setPressedColor] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; success: boolean } | null>(null);

  // Voice speaker
  const speak = useCallback((letter: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(letter);
        utter.lang = lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES';
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
      } catch {
        sound.playTone(440, 'triangle', 0.2);
      }
    } else {
      sound.playTone(440, 'triangle', 0.2);
    }
  }, [lang]);

  // Reset inputs on step change
  const goToStep = (newStep: number) => {
    sound.playClick();
    setStep(newStep);
    setSubStep(0);
    setPressedPos(false);
    setPressedAudio(false);
    setPressedColor(false);
    setFeedbackMsg(null);
  };

  // Trigger sound effect for specific sub-steps
  useEffect(() => {
    if (step === 3) {
      if (subStep === 0) speak('A');
      else if (subStep === 1) speak('B');
      else if (subStep === 2) speak('A');
    } else if (step === 4) {
      if (subStep === 1) speak('C');
    } else if (step === 5) {
      if (subStep === 1) speak('X');
    }
  }, [step, subStep, speak]);

  const content = (
    <div className={`bg-slate-900 border border-slate-700/80 rounded-3xl w-full p-5 sm:p-8 space-y-6 shadow-xl relative animate-in fade-in duration-150 text-white ${isInline ? 'max-w-4xl mx-auto' : 'max-w-2xl'}`}>
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          {isInline && (
            <button
              onClick={onClose}
              className="mr-1 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Volver</span>
            </button>
          )}
          <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Tutorial Interactivo
            </h3>
            <p className="text-xs text-amber-400 font-bold">
              Paso {step} de 5: {step === 1 && '¿Qué es N=1? (Calentamiento)'}
              {step === 2 && 'El salto a N=2 (Dos pasos atrás)'}
              {step === 3 && 'Añadir la Voz (Dual N-Back)'}
              {step === 4 && 'Doble Coincidencia a la vez'}
              {step === 5 && 'Nivel 3: Añadir Color'}
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Cerrar tutorial"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

        {/* Step Progress Pills */}
        <div className="flex items-center justify-between gap-1 sm:gap-2">
          {[1, 2, 3, 4, 5].map(s => (
            <button
              key={s}
              onClick={() => goToStep(s)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                step === s
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : step > s
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              Paso {s}
            </button>
          ))}
        </div>

        {/* ================= STEP 1: N=1 (POSICIÓN BÁSICA) ================= */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="bg-slate-850 p-4 rounded-2xl border border-slate-750 text-center space-y-1">
              <span className="text-xs font-bold uppercase text-amber-400 tracking-wider">Regla básica: N=1</span>
              <p className="text-sm sm:text-base font-semibold text-slate-200">
                {subStep === 0 && 'Turno 1: Observa dónde se ilumina el cuadrado.'}
                {subStep === 1 && 'Turno 2: ¡Salió en la MISMA casilla que el turno anterior! Pulsa "Posición".'}
                {subStep === 2 && '¡Bien hecho! Eso es N=1 (1 paso atrás).'}
              </p>
            </div>

            {/* 3x3 Mini Grid */}
            <div className="flex justify-center py-2">
              <div className="w-56 h-56 bg-slate-950 rounded-2xl p-2.5 border-2 border-slate-700 grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => {
                  const isActive = subStep === 0 ? i === 0 : subStep >= 1 ? i === 0 : false;
                  return (
                    <div
                      key={i}
                      className={`rounded-xl flex items-center justify-center font-black transition-all ${
                        isActive
                          ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/40 scale-102 border-2 border-amber-200 animate-pulse'
                          : 'bg-slate-850 border border-slate-800'
                      }`}
                    >
                      {isActive && <span className="text-sm">📍</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sub-step Controls */}
            {subStep === 0 && (
              <button
                onClick={() => {
                  sound.playClick();
                  setSubStep(1);
                }}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Siguiente turno 👉</span>
              </button>
            )}

            {subStep === 1 && (
              <div className="space-y-3">
                <button
                  onClick={() => {
                    sound.playTone(660, 'sine', 0.15);
                    setPressedPos(true);
                    setFeedbackMsg({ text: '¡Correcto! Coincide con el turno anterior.', success: true });
                    setSubStep(2);
                  }}
                  className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base shadow-lg transition-transform active:scale-97 cursor-pointer flex items-center justify-center gap-2"
                >
                  <span className="text-xl">📍</span>
                  <span>PULSAR: «Coincidencia Posición»</span>
                </button>
              </div>
            )}

            {subStep === 2 && (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-center text-emerald-300 font-bold text-sm">
                  {feedbackMsg?.text}
                </div>
                <button
                  onClick={() => goToStep(2)}
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-95 text-slate-950 font-black rounded-xl text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Ahora veamos N=2 (El juego real) 👉</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 2: N=2 (DOS PASOS ATRÁS) ================= */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="bg-slate-850 p-4 rounded-2xl border border-slate-750 text-center space-y-1">
              <span className="text-xs font-bold uppercase text-indigo-400 tracking-wider">El juego real: N=2</span>
              <p className="text-sm sm:text-base font-semibold text-slate-200">
                {subStep === 0 && 'Turno 1: Cuadrado arriba a la izquierda. (Recuérdalo).'}
                {subStep === 1 && 'Turno 2: Ahora se mueve al centro. (Recuérdalo también).'}
                {subStep === 2 && 'Turno 3: ¡Vuelve arriba a la izquierda! Compara con hace 2 turnos (Turno 1).'}
                {subStep === 3 && '¡Genial! Has ignorado el Turno 2 y comparado con el Turno 1.'}
              </p>
            </div>

            {/* Timeline breadcrumbs */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <div className={`p-2 rounded-xl border ${subStep >= 0 ? 'bg-indigo-950/40 border-indigo-500 text-indigo-300' : 'bg-slate-850 border-slate-800 text-slate-500'}`}>
                <span>Turno 1 (Hace 2)</span>
                <div className="text-[10px] opacity-80 block">Arriba-Izq</div>
              </div>
              <div className={`p-2 rounded-xl border ${subStep >= 1 ? 'bg-slate-800 border-slate-650 text-slate-300' : 'bg-slate-850 border-slate-800 text-slate-500'}`}>
                <span>Turno 2 (Hace 1)</span>
                <div className="text-[10px] opacity-80 block">Centro</div>
              </div>
              <div className={`p-2 rounded-xl border ${subStep >= 2 ? 'bg-amber-400 text-slate-950 font-black' : 'bg-slate-850 border-slate-800 text-slate-500'}`}>
                <span>Turno 3 (Actual)</span>
                <div className="text-[10px] opacity-80 block">Arriba-Izq</div>
              </div>
            </div>

            {/* 3x3 Mini Grid */}
            <div className="flex justify-center py-1">
              <div className="w-52 h-52 bg-slate-950 rounded-2xl p-2.5 border-2 border-slate-700 grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => {
                  const isActive =
                    subStep === 0 ? i === 0 :
                    subStep === 1 ? i === 4 :
                    subStep >= 2 ? i === 0 : false;

                  return (
                    <div
                      key={i}
                      className={`rounded-xl flex items-center justify-center font-black transition-all ${
                        isActive
                          ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/40 border-2 border-amber-200'
                          : 'bg-slate-850 border border-slate-800'
                      }`}
                    >
                      {isActive && <span className="text-sm">📍</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Controls */}
            {subStep === 0 && (
              <button
                onClick={() => {
                  sound.playClick();
                  setSubStep(1);
                }}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl text-sm cursor-pointer"
              >
                Turno 2 👉
              </button>
            )}

            {subStep === 1 && (
              <button
                onClick={() => {
                  sound.playClick();
                  setSubStep(2);
                }}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl text-sm cursor-pointer"
              >
                Turno 3 (¡Llega la comparación!) 👉
              </button>
            )}

            {subStep === 2 && (
              <div className="space-y-3">
                <button
                  onClick={() => {
                    sound.playTone(660, 'sine', 0.15);
                    setPressedPos(true);
                    setFeedbackMsg({ text: '¡Exacto! Turno 3 y Turno 1 están en la misma casilla (hace 2 pasos).', success: true });
                    setSubStep(3);
                  }}
                  className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base shadow-lg cursor-pointer"
                >
                  📍 PULSAR: «Coincidencia Posición»
                </button>
              </div>
            )}

            {subStep === 3 && (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-center text-emerald-300 font-bold text-sm">
                  {feedbackMsg?.text}
                </div>
                <button
                  onClick={() => goToStep(3)}
                  className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-black rounded-xl text-sm cursor-pointer"
                >
                  Paso 3: Añadir la Voz (Dual N-Back) 👉
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 3: POSICIÓN Y VOZ ================= */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="bg-slate-850 p-4 rounded-2xl border border-slate-750 text-center space-y-1">
              <span className="text-xs font-bold uppercase text-blue-400 tracking-wider">Nivel 2: Dual N-Back</span>
              <p className="text-sm sm:text-base font-semibold text-slate-200">
                {subStep === 0 && 'Turno 1: Cuadrado abajo a la izquierda + escuchas la letra "A".'}
                {subStep === 1 && 'Turno 2: Cuadrado arriba al centro + escuchas la letra "B".'}
                {subStep === 2 && 'Turno 3: Cuadrado abajo a la derecha + escuchas la letra "A". ¿Qué coincide con Turno 1?'}
                {subStep === 3 && '¡Excelente! La posición cambió, pero la letra sí coincidió.'}
              </p>
            </div>

            {/* Audio repeat banner */}
            <div className="flex items-center justify-center gap-2 p-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
              <Volume2 className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>Letra de este turno: <strong className="text-white text-base">{subStep === 0 ? 'A' : subStep === 1 ? 'B' : 'A'}</strong></span>
              <button
                onClick={() => speak(subStep === 0 ? 'A' : subStep === 1 ? 'B' : 'A')}
                className="text-amber-400 hover:underline cursor-pointer ml-1"
              >
                (Volver a escuchar)
              </button>
            </div>

            {/* 3x3 Mini Grid */}
            <div className="flex justify-center py-1">
              <div className="w-48 h-48 bg-slate-950 rounded-2xl p-2.5 border-2 border-slate-700 grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => {
                  const isActive =
                    subStep === 0 ? i === 6 :
                    subStep === 1 ? i === 1 :
                    subStep >= 2 ? i === 8 : false;

                  return (
                    <div
                      key={i}
                      className={`rounded-xl flex items-center justify-center font-black transition-all ${
                        isActive
                          ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/40 border-2 border-blue-300'
                          : 'bg-slate-850 border border-slate-800'
                      }`}
                    >
                      {isActive && <span className="text-base">{subStep === 0 ? 'A' : subStep === 1 ? 'B' : 'A'}</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Substep controls */}
            {subStep < 2 ? (
              <button
                onClick={() => {
                  sound.playClick();
                  setSubStep(s => s + 1);
                }}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-sm cursor-pointer"
              >
                Turno {subStep + 2} 👉
              </button>
            ) : subStep === 2 ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      sound.playTone(220, 'square', 0.1);
                      setFeedbackMsg({ text: 'La posición no coincide (abajo-dcha vs abajo-izq). ¡Escucha la letra!', success: false });
                    }}
                    className="py-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-xl text-white font-black text-sm cursor-pointer"
                  >
                    📍 Posición
                  </button>

                  <button
                    onClick={() => {
                      sound.playTone(660, 'sine', 0.15);
                      setFeedbackMsg({ text: '¡Correcto! La letra "A" coincide con la de hace 2 turnos.', success: true });
                      setSubStep(3);
                    }}
                    className="py-4 bg-blue-500 hover:bg-blue-400 text-white font-black rounded-xl text-base shadow-lg cursor-pointer animate-pulse"
                  >
                    🔊 Sonido (Voz)
                  </button>
                </div>
                {feedbackMsg && !feedbackMsg.success && (
                  <p className="text-amber-400 text-xs text-center font-bold">{feedbackMsg.text}</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-center text-emerald-300 font-bold text-sm">
                  {feedbackMsg?.text}
                </div>
                <button
                  onClick={() => goToStep(4)}
                  className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-black rounded-xl text-sm cursor-pointer"
                >
                  Paso 4: Doble coincidencia a la vez 👉
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 4: AMBOS A LA VEZ ================= */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="bg-slate-850 p-4 rounded-2xl border border-slate-750 text-center space-y-1">
              <span className="text-xs font-bold uppercase text-amber-400 tracking-wider">Desafío Dual</span>
              <p className="text-sm sm:text-base font-semibold text-slate-200">
                {subStep === 0 && '¡Atento! A veces coinciden la Posición Y la Letra a la vez.'}
                {subStep === 1 && '¡Coinciden AMBAS cosas con las de hace 2 turnos! Pulsa los dos botones.'}
                {subStep === 2 && '¡Fantástico! Dominas la multitarea del Dual N-Back.'}
              </p>
            </div>

            {subStep === 0 ? (
              <div className="space-y-4 py-4 text-center">
                <p className="text-xs text-slate-300">
                  Si la casilla se repite Y además se repite la letra hablada...
                </p>
                <div className="inline-flex items-center gap-3 p-4 bg-slate-950 rounded-2xl border border-slate-700">
                  <span className="text-amber-400 font-black">📍 Posición SÍ</span>
                  <span>+</span>
                  <span className="text-blue-400 font-black">🔊 Sonido SÍ</span>
                </div>
                <button
                  onClick={() => {
                    sound.playClick();
                    setSubStep(1);
                  }}
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl text-sm cursor-pointer"
                >
                  Probar ahora 👉
                </button>
              </div>
            ) : subStep === 1 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 p-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                  <Volume2 className="w-4 h-4 text-amber-400" />
                  <span>Letra actual: <strong className="text-white text-base">C</strong> (Coincide con Turno 1)</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      sound.playTone(520, 'sine', 0.08);
                      setPressedPos(true);
                      if (pressedAudio) {
                        setSubStep(2);
                        sound.playVictory();
                      }
                    }}
                    className={`py-4 rounded-xl font-black text-sm cursor-pointer border-2 transition-all ${
                      pressedPos
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-800 text-white border-slate-600'
                    }`}
                  >
                    📍 Posición {pressedPos && '✓'}
                  </button>

                  <button
                    onClick={() => {
                      sound.playTone(520, 'sine', 0.08);
                      setPressedAudio(true);
                      if (pressedPos) {
                        setSubStep(2);
                        sound.playVictory();
                      }
                    }}
                    className={`py-4 rounded-xl font-black text-sm cursor-pointer border-2 transition-all ${
                      pressedAudio
                        ? 'bg-blue-400 text-slate-950 border-blue-300'
                        : 'bg-slate-800 text-white border-slate-600'
                    }`}
                  >
                    🔊 Sonido {pressedAudio && '✓'}
                  </button>
                </div>
                <p className="text-[11px] text-center text-slate-400 font-medium">
                  {!pressedPos && !pressedAudio && 'Pulsa primero uno y luego el otro.'}
                  {(pressedPos || pressedAudio) && !(pressedPos && pressedAudio) && '¡Bien! Ahora pulsa el otro botón restante.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 rounded-xl text-center text-emerald-300 font-bold text-sm">
                  ¡Increíble! Has presionado ambos estímulos con éxito.
                </div>
                <button
                  onClick={() => goToStep(5)}
                  className="w-full py-3.5 bg-gradient-to-r from-red-500 to-amber-500 text-slate-950 font-black rounded-xl text-sm cursor-pointer"
                >
                  Paso 5: Nivel 3 con Color (Triple N-Back) 👉
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 5: NIVEL 3 (COLOR) ================= */}
        {step === 5 && (
          <div className="space-y-5">
            <div className="bg-slate-850 p-4 rounded-2xl border border-slate-750 text-center space-y-1">
              <span className="text-xs font-bold uppercase text-red-400 tracking-wider">Nivel 3: Triple N-Back</span>
              <p className="text-sm sm:text-base font-semibold text-slate-200">
                {subStep === 0 && 'En el Nivel 3 el recuadro cambia de color (Azul, Rojo, Verde o Amarillo).'}
                {subStep === 1 && 'Turno 3: El color Rojo coincide con hace 2 turnos. ¡Pulsa el botón "Color"!'}
                {subStep === 2 && '¡Felicidades! Has completado el tutorial interactivo.'}
              </p>
            </div>

            {subStep === 0 ? (
              <div className="space-y-4 py-2 text-center">
                <p className="text-xs text-slate-300">
                  Ahora tienes 3 botones independientes en pantalla:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 bg-slate-800 rounded-xl border border-amber-400/40 text-amber-300 font-black text-xs">
                    📍 Posición
                  </div>
                  <div className="p-3 bg-slate-800 rounded-xl border border-blue-400/40 text-blue-300 font-black text-xs">
                    🔊 Sonido
                  </div>
                  <div className="p-3 bg-slate-800 rounded-xl border border-red-400/40 text-red-300 font-black text-xs">
                    🎨 Color
                  </div>
                </div>
                <button
                  onClick={() => {
                    sound.playClick();
                    setSubStep(1);
                  }}
                  className="w-full py-3.5 bg-red-600 hover:bg-red-500 text-white font-black rounded-xl text-sm cursor-pointer"
                >
                  Probar Nivel 3 👉
                </button>
              </div>
            ) : subStep === 1 ? (
              <div className="space-y-4">
                {/* 3x3 Mini Grid showing glowing RED square */}
                <div className="flex justify-center py-1">
                  <div className="w-48 h-48 bg-slate-950 rounded-2xl p-2.5 border-2 border-slate-700 grid grid-cols-3 gap-2">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div
                        key={i}
                        className={`rounded-xl flex items-center justify-center font-black transition-all ${
                          i === 4
                            ? 'bg-red-500 text-white shadow-lg shadow-red-500/50 border-2 border-red-300 animate-pulse'
                            : 'bg-slate-850 border border-slate-800'
                        }`}
                      >
                        {/* Level 3: letter is purely auditory, not displayed on screen */}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  <button
                    onClick={() => sound.playTone(220, 'square', 0.1)}
                    className="py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-400 rounded-xl font-black text-xs cursor-pointer border border-slate-700"
                  >
                    📍 Posición
                  </button>

                  <button
                    onClick={() => sound.playTone(220, 'square', 0.1)}
                    className="py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-400 rounded-xl font-black text-xs cursor-pointer border border-slate-700"
                  >
                    🔊 Sonido
                  </button>

                  <button
                    onClick={() => {
                      sound.playTone(660, 'sine', 0.15);
                      setPressedColor(true);
                      setSubStep(2);
                    }}
                    className="py-3.5 bg-red-500 hover:bg-red-400 text-white rounded-xl font-black text-xs cursor-pointer shadow-lg animate-pulse"
                  >
                    🎨 Color ✓
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-2">
                <div className="p-4 bg-emerald-950/40 border border-emerald-500/50 rounded-2xl text-center space-y-1">
                  <p className="text-emerald-400 font-black text-base">¡Tutorial Interactivo Completado!</p>
                  <p className="text-xs text-slate-300">
                    Ya conoces cómo funciona la memoria de trabajo N-Back paso a paso sin complicaciones.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <button
                    onClick={() => {
                      sound.playClick();
                      onClose();
                      onStartPlaying();
                    }}
                    className="w-full py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:opacity-95 text-slate-950 font-black rounded-2xl text-base shadow-xl cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5 fill-slate-950" />
                    <span>¡EMPEZAR A ENTRENAR AHORA!</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer info & close */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
          <span>Consejo: Comienza por el <strong>Nivel 1</strong> para familiarizarte.</span>
          <button
            onClick={onClose}
            className="text-slate-300 hover:text-white font-bold cursor-pointer"
          >
            Cerrar Tutorial
          </button>
        </div>
      </div>
  );

  if (isInline) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {content}
    </div>
  );
};
