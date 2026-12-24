import React, { useEffect, useLayoutEffect, useRef, useId } from 'react';
import { animar, duracion } from '../../hooks/useMovimiento';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

// En computadora sube un poco; en celular sale desde abajo.
const fuera = () =>
  window.matchMedia('(max-width: 639px)').matches
    ? { transform: 'translateY(100%)' }
    : { opacity: 0, transform: 'translateY(16px)' };
const dentro = { opacity: 1, transform: 'none' };

/** Aparece al montarse. Al quitarse, la despide una copia inerte: cerrar no espera a la animación. */
function useEntradaYSalida(isOpen: boolean) {
  const velo = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const original = velo.current;
    if (!isOpen || !original) return;
    void animar(original.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], '--mov-ventana');
    void animar(original.lastElementChild, [fuera(), dentro], '--mov-ventana');
    return () => {
      const lugar = original.parentElement;
      if (!lugar || !duracion('--mov-cerrar')) return;
      const copia = original.cloneNode(true) as HTMLElement;
      queueMicrotask(() => {
        if (original.isConnected || !lugar.isConnected) return;
        copia.querySelectorAll('iframe').forEach((marco) => marco.remove());
        copia.ariaHidden = 'true';
        copia.style.pointerEvents = 'none';
        lugar.append(copia);
        void animar(copia.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], '--mov-cerrar', true);
        void animar(copia.lastElementChild, [dentro, fuera()], '--mov-cerrar', true).then(() => copia.remove());
      });
    };
  }, [isOpen]);
  return velo;
}

export default function Modal({ isOpen, onClose, title, children, size = 'md', className = '' }: ModalProps) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const velo = useEntradaYSalida(isOpen);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') onCloseRef.current();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    } else {
      document.body.style.overflow = '';
    }
    return undefined;
  }, [isOpen]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-md sm:max-w-md',
    md: 'max-w-lg sm:max-w-lg',
    lg: 'max-w-2xl sm:max-w-2xl',
    xl: 'max-w-4xl sm:max-w-4xl'
  };

  return (
    <div ref={velo} className="app-surface app-modal-overlay fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-gray-950/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`app-dialog relative flex w-full min-w-0 flex-col rounded-3xl bg-white shadow-xl dark:border dark:border-gray-700 dark:bg-gray-800 ${sizeClasses[size]} ${className}`}
      >
        <div className="flex shrink-0 min-w-0 items-center justify-between gap-3 border-b border-gray-200 py-3 pl-5 pr-3 sm:py-4 sm:pl-6 sm:pr-4">
          <h2 id={titleId} className="min-w-0 break-words text-[1.3125rem] font-semibold leading-snug text-gray-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </div>
    </div>
  );
}
