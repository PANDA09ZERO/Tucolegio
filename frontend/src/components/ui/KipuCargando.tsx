import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Colgante, Hilo, Lienzo, Nudo, Soga } from './kipu';

const CUERDAS: { hilo: Hilo; largo: number; nudo: number }[] = [
  { hilo: 'celeste', largo: 112, nudo: 60 },
  { hilo: 'ocre', largo: 124, nudo: 84 },
  { hilo: 'crema', largo: 104, nudo: 52 },
  { hilo: 'rojo', largo: 128, nudo: 94 },
  { hilo: 'petroleo', largo: 110, nudo: 68 }
];

/**
 * Envoltura de toda carga: se anuncia una sola vez, no se ve los primeros 0.3 s
 * y a los 8 s avisa que está tardando.
 */
export function Espera({
  children,
  texto = 'Cargando',
  onReintentar,
  tardanza = 8000,
  className = '',
  style
}: {
  children: ReactNode;
  texto?: string;
  onReintentar?: () => void;
  tardanza?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    if (tarda) return;
    const reloj = window.setTimeout(() => setTarda(true), tardanza);
    return () => window.clearTimeout(reloj);
  }, [tardanza, tarda]);
  return (
    <div className={style ? className : `mov-espera ${className}`} style={style} aria-busy="true">
      <div role="status" className="sr-only">
        {tarda ? 'Está tardando más de lo normal' : texto}
      </div>
      <div aria-hidden="true">{children}</div>
      {tarda && (
        <div className="kipu-tarda mov-pagina">
          <p aria-hidden="true">Está tardando más de lo normal</p>
          {onReintentar && (
            <button type="button" className="btn-secondary" onClick={() => (setTarda(false), onReintentar())}>
              Reintentar
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const desdeElInicio = () =>
  typeof document === 'undefined'
    ? 0
    : Math.round(performance.now() - (performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0));

/** El kipu que se anuda mientras carga una página (`pantalla`) o una sección. */
export default function KipuCargando({
  pantalla = false,
  arranque = false,
  texto = 'Cargando',
  onReintentar,
  tardanza
}: {
  pantalla?: boolean;
  /** Sigue el movimiento del kipu que index.html dibuja antes de que cargue la app. */
  arranque?: boolean;
  texto?: string;
  onReintentar?: () => void;
  tardanza?: number;
}) {
  return (
    <Espera
      texto={texto}
      onReintentar={onReintentar}
      tardanza={tardanza}
      style={arranque ? ({ '--desfase': `${desdeElInicio()}ms` } as React.CSSProperties) : undefined}
      className={`kipu-centro ${pantalla ? 'kipu-pantalla' : ''}`}
    >
      <div style={{ width: pantalla ? 208 : 124, margin: '0 auto' }}>
        <Lienzo ancho={240} alto={176} className="kipu-dibuja kipu-carga">
          <Soga d="M6 22Q62 19 120 22T234 22" g={13} hilo="crema" />
          {CUERDAS.map(({ hilo, largo, nudo }, i) => (
            <g key={hilo}>
              <Colgante x={40 + i * 40} y={22} largo={largo} g={8.5} hilo={hilo} i={i} onda={i % 2 ? 3 : -3} />
              <Nudo x={40 + i * 40} y={22 + nudo} g={10} hilo={hilo} i={i} />
            </g>
          ))}
        </Lienzo>
      </div>
      <p className="kipu-texto">{texto}</p>
    </Espera>
  );
}

/** Para botones: una cuerda con tres nudos, del color del texto. El texto del botón ya dice qué pasa. */
export function KipuPequeno() {
  return (
    <svg className="kipu-carga" width="34" height="14" viewBox="0 0 34 14" aria-hidden="true">
      <path d="M1 7H33" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          className="kipu-vuelta"
          style={{ '--i': i, '--v': 0 } as React.CSSProperties}
          x={5.5 + i * 9}
          y="2"
          width="5"
          height="10"
          rx="2.5"
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

/** Avance real, un nudo por cada décima parte. Solo se usa cuando se conoce el total. */
export function KipuAvance({
  hecho,
  total,
  texto,
  formato = String
}: {
  hecho: number;
  total: number;
  texto: string;
  formato?: (n: number) => string;
}) {
  const nudos = total > 0 ? Math.floor((Math.min(hecho, total) / total) * 10) : 0;
  return (
    <div>
      <div role="progressbar" aria-label={texto} aria-valuemin={0} aria-valuemax={total} aria-valuenow={hecho}>
        <Lienzo ancho={420} alto={44}>
          <Soga d="M8 22Q110 18 210 22T412 22" g={10} hilo="crema" />
          {Array.from({ length: nudos }, (_, i) => (
            <g key={i} className="kipu-nudo-nuevo">
              <Nudo x={30 + i * 40} y={22} g={11} hilo={i === 9 ? 'ocre' : 'celeste'} />
            </g>
          ))}
        </Lienzo>
      </div>
      <p className="kipu-texto">
        {texto}: {formato(hecho)} de {formato(total)}
      </p>
    </div>
  );
}

/** Texto de un botón mientras trabaja. */
export function Guardando({ texto = 'Guardando…' }: { texto?: string }) {
  return (
    <>
      <KipuPequeno />
      {texto}
    </>
  );
}

/** Icono de la confirmación: el nudo que se ajusta. */
export function NudoGuardado() {
  return (
    <svg className="kipu-ajusta" width="30" height="20" viewBox="0 0 30 20" aria-hidden="true">
      <path d="M1 10H29" stroke="#b98f7e" strokeWidth="4" strokeLinecap="round" />
      <Nudo x={15} y={10} g={8} hilo="petroleo" />
    </svg>
  );
}

/** La marca que se desliza hasta la pestaña elegida. Va dentro del contenedor (relative) de los botones. */
export function MarcaPestana() {
  const marca = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const caja = marca.current!.parentElement!;
    const poner = () => {
      const b = caja.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current]:not([aria-current="false"])');
      if (b && marca.current)
        Object.assign(marca.current.style, {
          transform: `translate(${b.offsetLeft}px, ${b.offsetTop}px)`,
          width: `${b.offsetWidth}px`,
          height: `${b.offsetHeight}px`
        });
    };
    poner();
    const ojo = new ResizeObserver(poner);
    ojo.observe(caja);
    return () => ojo.disconnect();
  });
  return <span ref={marca} className="mov-marca" aria-hidden="true" />;
}

const DEL_KIPU: Hilo[] = ['celeste', 'ocre', 'crema', 'rojo', 'petroleo'];
/** Las cuerdas se estiran con el dedo y, al soltar, se anudan mientras llegan los datos. */
export function JalarKipu({ jalado, actualizando }: { jalado: number; actualizando: boolean }) {
  return (
    <div
      className="jalar"
      style={{
        height: actualizando ? 104 : jalado * 104,
        transition: jalado ? 'none' : 'height calc(var(--mov-ventana) * var(--ritmo)) var(--curva-entra)'
      }}
    >
      {(jalado > 0 || actualizando) && (
        <div>
          <Lienzo ancho={240} alto={120} className={actualizando ? 'kipu-carga' : undefined}>
            <Soga d="M6 18Q62 15 120 18T234 18" g={11} hilo="crema" />
            {DEL_KIPU.map((hilo, i) => (
              <g key={hilo}>
                <g style={{ transform: `scaleY(${actualizando ? 1 : 0.25 + jalado * 0.75})`, transformOrigin: '0 18px' }}>
                  <Soga d={`M${40 + i * 40} 18V${92 + (i % 2) * 10}`} g={8} hilo={hilo} />
                </g>
                {actualizando && <Nudo x={40 + i * 40} y={60 + (i % 2) * 8} g={10} hilo={hilo} i={i} />}
              </g>
            ))}
          </Lienzo>
        </div>
      )}
      <span role="status" className="sr-only">
        {actualizando ? 'Actualizando' : ''}
      </span>
    </div>
  );
}

const sinConexion = () => typeof navigator !== 'undefined' && !navigator.onLine;
/** Falló o no hay internet: el kipu quieto, con una cuerda suelta. */
export function ErrorCarga({
  titulo = sinConexion() ? 'No hay internet' : 'No se pudo cargar',
  detalle,
  onReintentar,
  boton = 'Reintentar',
  dentro = false,
  children
}: {
  titulo?: string;
  detalle?: string;
  onReintentar: () => void;
  boton?: string;
  /** Ya está dentro de una tarjeta o ventana. */
  dentro?: boolean;
  children?: ReactNode;
}) {
  const texto = sinConexion()
    ? 'Revisa tu conexión y vuelve a intentar.'
    : detalle === 'Network Error'
      ? 'No se pudo conectar con el servidor. Espera un momento y vuelve a intentar.'
      : detalle;
  return (
    <div role="alert" className={`kipu-centro ${dentro ? '' : 'card'}`}>
      <div style={{ width: 140, margin: '0 auto' }}>
        <Lienzo ancho={240} alto={176}>
          <Soga d="M6 22Q62 19 120 22T234 22" g={13} hilo="crema" />
          {CUERDAS.map(({ hilo, largo, nudo }, i) =>
            i === 3 ? (
              <Soga key={hilo} d="M128 160C150 140 168 176 188 158S214 150 226 164" g={8.5} hilo={hilo} />
            ) : (
              <g key={hilo}>
                <Colgante x={40 + i * 40} y={22} largo={largo - 14} g={8.5} hilo={hilo} i={i} />
                <Nudo x={40 + i * 40} y={16 + nudo} g={10} hilo={hilo} />
              </g>
            )
          )}
        </Lienzo>
      </div>
      <p className="kipu-titulo">{titulo}</p>
      {texto && <p className="kipu-texto">{texto}</p>}
      <button type="button" className="btn-primary" onClick={onReintentar}>
        {boton}
      </button>
      {children}
    </div>
  );
}
