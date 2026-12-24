import { Colgante, Lienzo, Numero, Nudo, Soga, type Hilo } from './kipu';

const CUERDAS: Array<{ hilo: Hilo; largo: number; valor: number; onda: number; hija?: Hilo }> = [
  { hilo: 'ocre', largo: 262, valor: 15, onda: -5 },
  { hilo: 'petroleo', largo: 290, valor: 26, onda: 4, hija: 'celeste' },
  { hilo: 'crema', largo: 334, valor: 14, onda: -3 },
  { hilo: 'crema', largo: 340, valor: 17, onda: 6 },
  { hilo: 'celeste', largo: 308, valor: 12, onda: -4, hija: 'ocre' },
  { hilo: 'celeste', largo: 270, valor: 26, onda: 3 },
  { hilo: 'crema', largo: 280, valor: 15, onda: -6 },
  { hilo: 'ocre', largo: 346, valor: 13, onda: 5, hija: 'celeste' }
];

/** Kipu decorativo del ingreso. Los números no significan nada: es la marca, no un dato. */
export default function KipuDeIngreso({ cuerdas = 8, className }: { cuerdas?: number; className?: string }) {
  const paso = 70;
  const g = 11;
  return (
    <div className={className} aria-hidden="true">
      <Lienzo ancho={cuerdas * paso} alto={390} className="kipu-dibuja">
        <Soga d={`M-60 30Q${(cuerdas * paso) / 2} 38 ${cuerdas * paso + 60} 30`} g={19} hilo="crema" />
        {CUERDAS.slice(0, cuerdas).map(({ hilo, largo, valor, onda, hija }, i) => {
          const x = paso * (i + 0.5);
          return (
            <g key={i}>
              <Colgante x={x} y={33} largo={largo} g={g} hilo={hilo} i={i} onda={onda} />
              {hija && (
                <>
                  <Soga
                    d={`M${x} 88C${x + 14} 84 ${x + 27} 92 ${x + 27} 122V${largo * 0.62}`}
                    g={g * 0.62}
                    hilo={hija}
                  />
                  <Numero x={x + 27} y={0} g={g * 0.66} hilo={hija} valor={5} salto={largo * 0.5} i={i} />
                  <Nudo x={x + 4} y={88} g={g * 0.7} hilo={hija} i={i} />
                </>
              )}
              <Numero x={x} y={33 + largo * 0.34} g={g} hilo={hilo} valor={valor} salto={largo * 0.36} i={i} />
            </g>
          );
        })}
      </Lienzo>
    </div>
  );
}
