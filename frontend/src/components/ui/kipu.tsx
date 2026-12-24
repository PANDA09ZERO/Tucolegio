import { createContext, ReactNode, useContext, useId } from 'react';

/** Dibujo del kipu: cuerdas torcidas y nudos del sistema decimal inca. */
export const HILOS = {
  crema: ['#fbeee6', '#b98f7e', '#ffffff'],
  celeste: ['#a9dcea', '#3f8ba1', '#e2f6fc'],
  ocre: ['#ffc46b', '#b87614', '#ffe5b8'],
  petroleo: ['#3f9ab5', '#0f5268', '#9ed6e6'],
  rojo: ['#c8475f', '#6d1029', '#f0a3b0'],
  // Cuerda sin datos todavía: el esqueleto del kipu.
  hueso: ['var(--hueso)', 'var(--hueso)', 'var(--hueso)']
} as const;
export type Hilo = keyof typeof HILOS;

const Trama = createContext('');
const variables = (i: number, v = 0) => ({ '--i': i, '--v': v }) as React.CSSProperties;

export function Lienzo({
  ancho,
  alto,
  className,
  children,
  etiqueta
}: {
  ancho: number;
  alto: number;
  className?: string;
  children: ReactNode;
  etiqueta?: string;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <Trama.Provider value={id}>
      <svg
        viewBox={`0 0 ${ancho} ${alto}`}
        className={className}
        style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible' }}
        {...(etiqueta ? { role: 'img', 'aria-label': etiqueta } : { 'aria-hidden': true })}
      >
        <defs>
          {Object.entries(HILOS).map(([nombre, [base, sombra, luz]]) => (
            <pattern
              key={nombre}
              id={`${id}${nombre}`}
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-32)"
            >
              <rect width="5" height="5" fill={base} />
              <rect width="5" height="1.3" fill={sombra} />
              <rect y="2.5" width="5" height="0.9" fill={luz} />
            </pattern>
          ))}
        </defs>
        {children}
      </svg>
    </Trama.Provider>
  );
}

export function Soga({ d, g, hilo }: { d: string; g: number; hilo: Hilo }) {
  const id = useContext(Trama);
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={HILOS[hilo][1]} strokeWidth={g + 2} />
      <path d={d} stroke={`url(#${id}${hilo})`} strokeWidth={g} />
    </g>
  );
}

function Vuelta({
  x,
  y,
  rx,
  ry,
  hilo,
  giro,
  i,
  v
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  hilo: Hilo;
  giro: number;
  i: number;
  v: number;
}) {
  const [base, sombra, luz] = HILOS[hilo];
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <g className="kipu-vuelta" style={variables(i, v)}>
        <rect
          x={-rx}
          y={-ry}
          width={rx * 2}
          height={ry * 2}
          rx={ry}
          fill={base}
          stroke={sombra}
          strokeWidth={Math.max(0.9, ry * 0.22)}
        />
        <path
          d={`M${-rx * 0.62} ${-ry * 0.3}H${rx * 0.55}`}
          stroke={luz}
          strokeWidth={ry * 0.32}
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

/** Nudo simple: dos vueltas cruzadas. */
export function Nudo({ x, y, g, hilo, i = 0, v = 0 }: { x: number; y: number; g: number; hilo: Hilo; i?: number; v?: number }) {
  return (
    <>
      <Vuelta x={x} y={y} rx={g * 1.12} ry={g * 0.5} hilo={hilo} giro={30} i={i} v={v} />
      <Vuelta x={x} y={y} rx={g * 1.18} ry={g * 0.52} hilo={hilo} giro={-24} i={i} v={v + 1} />
    </>
  );
}

/** Un número en la cuerda: arriba las centenas, luego las decenas y al final un nudo largo, con una vuelta por unidad. */
export function Numero({ x, y, g, hilo, valor, salto, i }: { x: number; y: number; g: number; hilo: Hilo; valor: number; salto: number; i: number }) {
  // Con centenas las tres cifras se juntan para entrar en la misma cuerda.
  const grande = valor >= 100;
  const centenas = Math.min(9, Math.floor(valor / 100));
  const decenas = Math.floor((valor % 100) / 10);
  const unidades = Math.floor(valor % 10);
  const paso = g * (grande ? 0.85 : 1.45);
  const yDecenas = grande ? y + salto * 0.27 : y;
  const yUnidades = y + salto * (grande ? 1.24 : 1);
  return (
    <>
      {Array.from({ length: centenas }, (_, n) => (
        <Nudo key={`c${n}`} x={x} y={y - salto * 0.45 + (n - (centenas - 1) / 2) * paso} g={g} hilo={hilo} i={i} v={n} />
      ))}
      {Array.from({ length: decenas }, (_, n) => (
        <Nudo
          key={`d${n}`}
          x={x}
          y={yDecenas + (n - (decenas - 1) / 2) * paso}
          g={g}
          hilo={hilo}
          i={i}
          v={centenas + n}
        />
      ))}
      {Array.from({ length: unidades }, (_, n) => (
        <Vuelta
          key={`u${n}`}
          x={x}
          y={yUnidades + (n - (unidades - 1) / 2) * g * (grande ? 0.7 : 0.82)}
          rx={g * 1.12}
          ry={g * 0.45}
          hilo={hilo}
          giro={-13}
          i={i}
          v={centenas + decenas + 1 + n}
        />
      ))}
    </>
  );
}

/** Cuerda colgante con su amarre y su fleco. */
export function Colgante({ x, y, largo, g, hilo, i, onda = 0 }: { x: number; y: number; largo: number; g: number; hilo: Hilo; i: number; onda?: number }) {
  const [base, sombra] = HILOS[hilo];
  const fin = y + largo;
  return (
    <>
      <g className="kipu-cuerda" style={variables(i)}>
        <g className="kipu-tensa" style={variables(i)}>
          {[-2, -1, 0, 1, 2].map((k) => (
            <path
              key={k}
              d={`M${x + k * g * 0.15} ${fin - 1}q${k * g * 0.1} ${g * 0.8} ${k * g * 0.34} ${g * (1.8 - Math.abs(k) * 0.22)}`}
              fill="none"
              stroke={k % 2 ? sombra : base}
              strokeWidth={Math.max(1, g * 0.17)}
              strokeLinecap="round"
            />
          ))}
          <Soga
            d={`M${x} ${y}C${x + onda} ${y + largo * 0.35} ${x - onda} ${y + largo * 0.7} ${x} ${fin}`}
            g={g}
            hilo={hilo}
          />
        </g>
      </g>
      {[-1, 1].map((l) => (
        <Soga
          key={l}
          d={`M${x + l * g * 0.62} ${y - g * 1.05}C${x + l * g} ${y - g * 0.2} ${x + l * g * 0.9} ${y + g * 0.8} ${x + l * g * 0.12} ${y + g * 1.6}`}
          g={g * 0.7}
          hilo={hilo}
        />
      ))}
      <Soga d={`M${x - g * 0.95} ${y + g * 0.75}Q${x} ${y + g * 1.3} ${x + g * 0.95} ${y + g * 0.75}`} g={g * 0.68} hilo={hilo} />
    </>
  );
}

const COLORES: Hilo[] = ['celeste', 'ocre', 'crema', 'rojo', 'petroleo'];
export type DatoKipu = { valor: number; texto: string; nota?: string; hilo?: Hilo };

/** Un número por cuerda. Con `dibujar` las cuerdas bajan y se anudan una sola vez. Sin datos, es su esqueleto. */
export function KipuDatos({
  datos,
  cuerdas = 5,
  dibujar = false,
  className = ''
}: {
  datos?: DatoKipu[];
  cuerdas?: number;
  dibujar?: boolean;
  className?: string;
}) {
  const n = datos?.length ?? cuerdas;
  // Con pocas cuerdas la soga sigue larga: así los nudos no se agrandan de más.
  const ancho = Math.max(n, 4) * 84;
  const x = (j: number) => ancho * ((j + 0.5) / n);
  // Con muchas cuerdas en un celular se desliza de lado; así los nudos se siguen pudiendo contar.
  return (
    <div className={`overflow-x-auto ${className}`} {...(n > 6 ? { tabIndex: 0, role: 'group', 'aria-label': 'Kipu' } : {})}>
      <div style={{ minWidth: n > 4 ? n * 62 : undefined, maxWidth: Math.max(n, 4) * 130 }}>
      <Lienzo
        ancho={ancho}
        alto={226}
        className={dibujar ? 'kipu-dibuja' : undefined}
        etiqueta={datos?.map((d) => `${d.texto}: ${d.valor}${d.nota ? ` ${d.nota}` : ''}`).join(', ')}
      >
        <Soga d={`M8 22Q${ancho / 4} 19 ${ancho / 2} 22T${ancho - 8} 22`} g={14} hilo={datos ? 'crema' : 'hueso'} />
        {Array.from({ length: n }, (_, j) => {
          const hilo = datos ? (datos[j].hilo ?? COLORES[j % 5]) : 'hueso';
          return (
            <g key={j}>
              <Colgante x={x(j)} y={22} largo={176} g={9} hilo={hilo} i={j} onda={datos ? (j % 2 ? 3 : -3) : 0} />
              {datos && <Numero x={x(j)} y={74} g={9} hilo={hilo} valor={datos[j].valor} salto={66} i={j} />}
            </g>
          );
        })}
      </Lienzo>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, textAlign: 'center' }}>
        {Array.from({ length: n }, (_, j) =>
          datos ? (
            <span key={j} aria-hidden="true">
              <strong style={{ display: 'block', fontSize: 22, lineHeight: '28px' }}>{datos[j].valor}</strong>
              <span style={{ display: 'block', fontSize: 14, lineHeight: '20px' }}>{datos[j].texto}</span>
              {datos[j].nota && <span style={{ display: 'block', fontSize: 13, lineHeight: '18px' }}>{datos[j].nota}</span>}
            </span>
          ) : (
            <span key={j} style={{ display: 'block', height: 48, padding: '6px 14px' }}>
              <span className="hueso" style={{ height: 16, margin: '0 auto 10px', width: 26 }} />
              <span className="hueso" style={{ height: 10 }} />
            </span>
          )
        )}
      </div>
      </div>
    </div>
  );
}

/** Una cuerda por mes o semana y un nudo de color por pago o por día. `null` deja el lugar sin nudo. */
export function KipuEstados({
  cuerdas,
  filas
}: {
  cuerdas: Array<{ texto: string; nota?: string; nudos: Array<{ hilo: Hilo; texto: string } | null> }>;
  /** Letra de cada altura, por ejemplo L M M J V. */
  filas?: string[];
}) {
  const n = cuerdas.length;
  const margen = filas ? 24 : 0;
  const ancho = Math.max(n, 3) * 84 + margen;
  const alturas = Math.max(...cuerdas.map((c) => c.nudos.length));
  const largo = 34 + alturas * 26;
  const x = (j: number) => margen + (ancho - margen) * ((j + 0.5) / n);
  return (
    <div className="overflow-x-auto" {...(n > 4 ? { tabIndex: 0, role: 'group', 'aria-label': 'Kipu' } : {})}>
      <div style={{ minWidth: n > 4 ? n * 62 : undefined, maxWidth: Math.max(n, 3) * 130 + margen }}>
        <Lienzo
          ancho={ancho}
          alto={22 + largo + 24}
          className="kipu-dibuja"
          etiqueta={cuerdas
            .map(
              (c) =>
                `${c.texto}: ${
                  c.nudos
                    .flatMap((nudo, k) => (nudo ? [`${filas ? `${filas[k]} ` : ''}${nudo.texto}`] : []))
                    .join(', ') || 'sin registro'
                }`
            )
            .join('. ')}
        >
          <Soga d={`M${8 + margen} 22H${ancho - 8}`} g={14} hilo="crema" />
          {cuerdas.map((c, j) => (
            <g key={c.texto}>
              <Colgante x={x(j)} y={22} largo={largo} g={8} hilo="crema" i={j} />
              {c.nudos.map(
                (nudo, k) => nudo && <Nudo key={k} x={x(j)} y={62 + k * 26} g={9.5} hilo={nudo.hilo} i={j} v={k} />
              )}
            </g>
          ))}
          {filas?.map((letra, k) => (
            <text key={k} x={6} y={67 + k * 26} fontSize="14" fill="currentColor">
              {letra}
            </text>
          ))}
        </Lienzo>
        <div
          aria-hidden="true"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, 1fr)`,
            marginLeft: `${(margen / ancho) * 100}%`,
            textAlign: 'center'
          }}
        >
          {cuerdas.map((c) => (
            <span key={c.texto} style={{ fontSize: 14, lineHeight: '20px' }}>
              <strong style={{ display: 'block' }}>{c.texto}</strong>
              {c.nota}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
