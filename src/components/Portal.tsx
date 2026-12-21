import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Monta sus hijos directamente en <body> en lugar de dentro del árbol del
 * header.
 *
 * ¿Por qué? La cabecera tiene `backdrop-blur-md` y es `sticky`. Cualquier
 * ancestro con `backdrop-filter`, `filter` o `transform` se convierte en el
 * "containing block" de sus descendientes `position: fixed`, así que un modal
 * `fixed inset-0` se centraba DENTRO del header (100 px de alto) en vez de en la
 * pantalla: el modal de "Instalar aplicación" aparecía cortado por arriba.
 * Lo mismo le pasaba al desplegable de tres puntos en móvil (se recortaba por la
 * derecha).
 *
 * Uso: <Portal>{contenido}</Portal>
 */
export const Portal: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};
