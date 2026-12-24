import { RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Para quedarse con lo que ya se ve al actualizar: true solo si aún no hay datos de esta `clave` (alumno, periodo). */
export function usePrimeraCarga(cargando: boolean, hayDatos: boolean, clave = '') {
  const lista = useRef<string>();
  // Solo al terminar una carga: si se registrara al cambiar la clave, se verían datos de la anterior.
  useEffect(() => {
    if (!cargando) lista.current = clave;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargando]);
  return cargando && (!hayDatos || lista.current !== clave);
}

const oyentes = new Set<() => void>();
/** Vuelve a pedir los datos de lo que está en pantalla. Lo usan jalar para actualizar y los botones "Actualizar". */
export const hayQueActualizar = () => oyentes.size > 0;
export const actualizarPantalla = () => oyentes.forEach((pedir) => pedir());
export function useActualizar(pedir: () => void) {
  const ultimo = useRef(pedir);
  ultimo.current = pedir;
  useEffect(() => {
    const oyente = () => ultimo.current();
    oyentes.add(oyente);
    return () => {
      oyentes.delete(oyente);
    };
  }, []);
}

/** Lee de movimiento.css una duración ya multiplicada por el ritmo (0 si la persona pidió menos movimiento). */
export function duracion(nombre: string) {
  const estilo = getComputedStyle(document.documentElement);
  // Al compilar, "200ms" puede quedar como ".2s".
  const texto = estilo.getPropertyValue(nombre).trim();
  const ms = parseFloat(texto) * (texto.endsWith('ms') ? 1 : 1000);
  return (ms || 0) * (parseFloat(estilo.getPropertyValue('--ritmo')) || 0);
}

/** Anima y avisa al terminar. Si el elemento desaparece antes, también termina. */
export function animar(el: Element | null, cuadros: Keyframe[], nombre: string, sale = false) {
  if (!el) return Promise.resolve();
  const curva = getComputedStyle(document.documentElement).getPropertyValue(sale ? '--curva-sale' : '--curva-entra');
  const animacion = el.animate(cuadros, {
    duration: duracion(nombre),
    easing: curva.trim() || 'ease',
    fill: sale ? 'forwards' : 'none'
  });
  return animacion.finished.then(
    () => {},
    () => {}
  );
}

/** true desde la primera vez que el elemento se ve; no vuelve a cambiar. */
export function useAparece(ref: RefObject<Element>) {
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    if (visto || !ref.current) return;
    const ojo = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) setVisto(true);
      },
      { threshold: 0.25 }
    );
    ojo.observe(ref.current);
    return () => ojo.disconnect();
  }, [ref, visto]);
  return visto;
}

/** Al agregar o quitar filas, la que sale se desvanece y las que quedan se deslizan. Cada hijo lleva data-fila. */
export function useAcomodar(ref: RefObject<HTMLElement>) {
  const antes = useRef(new Map<string, { x: number; y: number; ancho: number; el: HTMLElement }>());
  useLayoutEffect(() => {
    const lista = ref.current;
    const ahora: typeof antes.current = new Map();
    lista?.querySelectorAll<HTMLElement>('[data-fila]').forEach((el) => {
      ahora.set(el.dataset.fila!, { x: el.offsetLeft, y: el.offsetTop, ancho: el.offsetWidth, el });
    });
    const previas = antes.current;
    antes.current = ahora;
    const quedan = [...ahora.keys()].filter((id) => previas.has(id)).length;
    // Otra página u otra búsqueda: la lista nueva sale de inmediato.
    if (!lista || !quedan || (quedan === ahora.size && quedan === previas.size)) return;
    ahora.forEach(({ x, y, el }, id) => {
      const previa = previas.get(id);
      if (!previa) void animar(el, [{ opacity: 0, transform: 'translateY(-8px)' }, {}], '--mov-fila');
      else if (previa.x !== x || previa.y !== y)
        void animar(el, [{ transform: `translate(${previa.x - x}px, ${previa.y - y}px)` }, {}], '--mov-fila');
    });
    previas.forEach(({ x, y, ancho, el }, id) => {
      // Una fila de tabla suelta pierde el ancho de sus columnas: esa sale sin despedida.
      if (ahora.has(id) || el.tagName === 'TR' || !duracion('--mov-cerrar')) return;
      const copia = el.cloneNode(true) as HTMLElement;
      delete copia.dataset.fila;
      copia.ariaHidden = 'true';
      copia.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${ancho}px;margin:0;pointer-events:none`;
      lista.append(copia);
      void animar(copia, [{ opacity: 1 }, { opacity: 0 }], '--mov-cerrar', true).then(() => copia.remove());
    });
  });
}

/** Deslizar a los lados con el dedo. Deja libre el desplazamiento vertical: usar con touch-action: pan-y. */
export function useDeslizar(alPasar: (paso: 1 | -1) => void) {
  const inicio = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      inicio.current = null;
      // El gesto es de la pieza más cercana al dedo: el horario dentro de la ficha del hijo.
      e.stopPropagation();
      if (e.pointerType === 'mouse') return;
      // Una tabla o un menú que ya se desplaza a los lados conserva su propio gesto.
      for (let el = e.target as Element | null; el && el !== e.currentTarget; el = el.parentElement)
        if (
          el.matches('input, select, textarea, [role="dialog"]') ||
          (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX))
        )
          return;
      inicio.current = { x: e.clientX, y: e.clientY };
    },
    onPointerCancel: () => {
      inicio.current = null;
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!inicio.current) return;
      const dx = e.clientX - inicio.current.x;
      const dy = e.clientY - inicio.current.y;
      inicio.current = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) alPasar(dx < 0 ? 1 : -1);
    }
  };
}

/** Jalar hacia abajo para actualizar. Devuelve cuánto se jaló (0 a 1). */
export function useJalar(ref: RefObject<HTMLElement>, alSoltar: () => void, puede: () => boolean = () => true) {
  const [jalado, setJalado] = useState(0);
  const accion = useRef(alSoltar);
  accion.current = alSoltar;
  const permitido = useRef(puede);
  permitido.current = puede;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let desde: { x: number; y: number } | null = null;
    let cuanto = 0;
    const empezar = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      desde = null;
      if (el.scrollTop > 0 || e.touches.length > 1 || !permitido.current()) return;
      for (let n = e.target as Element | null; n && n !== el; n = n.parentElement)
        if (n.scrollTop > 0 || n.matches('[role="dialog"], .app-modal-overlay')) return;
      desde = { x, y };
    };
    const mover = (e: TouchEvent) => {
      if (!desde) return;
      const dx = e.touches[0].clientX - desde.x;
      const dy = e.touches[0].clientY - desde.y;
      if (!cuanto) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > dy) desde = null;
        if (dy < 10 || !desde) return;
      }
      if (e.cancelable) e.preventDefault();
      cuanto = Math.min(1, Math.max(0.01, dy / 140));
      setJalado(cuanto);
    };
    const soltar = (e: TouchEvent) => {
      if (cuanto >= 0.6 && e.type === 'touchend') accion.current();
      desde = null;
      if (cuanto) setJalado(0);
      cuanto = 0;
    };
    el.addEventListener('touchstart', empezar, { passive: true });
    el.addEventListener('touchmove', mover, { passive: false });
    el.addEventListener('touchend', soltar);
    el.addEventListener('touchcancel', soltar);
    return () => {
      el.removeEventListener('touchstart', empezar);
      el.removeEventListener('touchmove', mover);
      el.removeEventListener('touchend', soltar);
      el.removeEventListener('touchcancel', soltar);
    };
  }, [ref]);
  return jalado;
}

/** true al bajar, false al subir: para encoger la cabecera en el celular. */
export function useBajando(ref: RefObject<HTMLElement>) {
  const [bajando, setBajando] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let ultimo = el.scrollTop;
    const mirar = () => {
      const y = el.scrollTop;
      if (Math.abs(y - ultimo) < 8) return;
      setBajando(y > ultimo && y > 48);
      ultimo = y;
    };
    el.addEventListener('scroll', mirar, { passive: true });
    return () => el.removeEventListener('scroll', mirar);
  }, [ref]);
  return bajando;
}
