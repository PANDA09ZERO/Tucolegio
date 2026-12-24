import { KipuDatos } from './kipu';
import { Espera } from './KipuCargando';

type Props = { onReintentar?: () => void; tardanza?: number; texto?: string };
const veces = (n: number) => Array.from({ length: n }, (_, i) => i);
// Largos distintos para que parezcan textos y no una reja.
const LARGOS = ['72%', '54%', '64%', '46%', '58%'];
const Hueso = ({ w, h = 12, r }: { w: number | string; h?: number; r?: number }) => (
  <span className="hueso" style={{ width: w, height: h, borderRadius: r, maxWidth: '100%' }} />
);

/** Tabla con cabecera y filas de la altura real de la pantalla. */
export function EsqueletoTabla({ filas = 5, columnas = 4, altoFila = 52, altoCabecera = 44, ...espera }: Props & { filas?: number; columnas?: number; altoFila?: number; altoCabecera?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto">
        {veces(filas + 1).map((f) => (
          <div
            key={f}
            style={{
              display: 'grid',
              gridTemplateColumns: `1.6fr repeat(${columnas - 1}, 1fr)`,
              alignItems: 'center',
              gap: 16,
              padding: '0 12px',
              height: f ? altoFila : altoCabecera
            }}
          >
            {veces(columnas).map((c) => (
              <Hueso key={c} w={f ? LARGOS[(f + c) % 5] : '40%'} h={f ? 13 : 10} />
            ))}
          </div>
        ))}
      </div>
    </Espera>
  );
}

export function EsqueletoTarjetas({ cantidad = 3, alto = 112, ...espera }: Props & { cantidad?: number; alto?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto esqueleto-tarjetas">
        {veces(cantidad).map((i) => (
          <div key={i} className="esqueleto-caja" style={{ height: alto }}>
            <Hueso w={LARGOS[i % 5]} h={16} />
            <Hueso w="40%" h={11} />
            <Hueso w="86%" h={11} />
          </div>
        ))}
      </div>
    </Espera>
  );
}

export function EsqueletoFicha({ datos = 4, ...espera }: Props & { datos?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 64 }}>
          <Hueso w={56} h={56} r={28} />
          <div style={{ display: 'grid', flex: 1, gap: 10 }}>
            <Hueso w="52%" h={18} />
            <Hueso w="34%" h={12} />
          </div>
        </div>
        {veces(datos).map((i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
            <Hueso w="24%" h={11} />
            <Hueso w={LARGOS[i % 5].replace(/\d+/, (n) => String(Number(n) / 2))} h={13} />
          </div>
        ))}
      </div>
    </Espera>
  );
}

export function EsqueletoHorario({ dias = 5, horas = 3, altoHora = 56, ...espera }: Props & { dias?: number; horas?: number; altoHora?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto" style={{ display: 'grid', gridTemplateColumns: `44px repeat(${dias}, 1fr)`, gap: 6 }}>
        {veces((horas + 1) * (dias + 1)).map((i) => {
          const fila = Math.floor(i / (dias + 1));
          const col = i % (dias + 1);
          return (
            <div key={i} style={{ display: 'grid', alignItems: 'center', height: fila ? altoHora : 24 }}>
              {fila && col ? <Hueso w="100%" h={altoHora} r={8} /> : i > 0 && <Hueso w="70%" h={10} />}
            </div>
          );
        })}
      </div>
    </Espera>
  );
}

export function EsqueletoFormulario({ campos = 3, ...espera }: Props & { campos?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto" style={{ display: 'grid', gap: 16 }}>
        {veces(campos).map((i) => (
          <div key={i} style={{ height: 72 }}>
            <div style={{ height: 24, paddingTop: 5 }}>
              <Hueso w={LARGOS[i % LARGOS.length].replace(/\d+/, (n) => String(Number(n) / 2))} h={12} />
            </div>
            <Hueso w="100%" h={48} r={9} />
          </div>
        ))}
      </div>
    </Espera>
  );
}

/** Donde irá un kipu, sus cuerdas sin nudos. */
export function EsqueletoKipu({ cuerdas = 5, ...espera }: Props & { cuerdas?: number }) {
  return (
    <Espera {...espera}>
      <KipuDatos cuerdas={cuerdas} className="esqueleto" />
    </Espera>
  );
}

/** Los registros de DataTable: tabla en la computadora y filas en el celular, con sus mismas medidas. */
export function EsqueletoRegistros({ cantidad = 6, resumen = 0, columnas = 4, ...espera }: Props & { cantidad?: number; resumen?: number; columnas?: number }) {
  return (
    <Espera {...espera} className="data-table min-w-0">
      <table className="tabla esqueleto hidden lg:table">
        <tbody>
          {veces(cantidad + 1).map((f) => (
            <tr key={f}>
              {veces(columnas).map((c) => (
                <td key={c} style={f ? undefined : { height: 34, borderTop: 0 }}>
                  <Hueso w={f ? LARGOS[(f + c) % 5] : '34%'} h={f ? 13 : 10} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="esqueleto mobile-bento-grid lg:hidden">
        {veces(cantidad).map((i) => (
          <div key={i} className="mobile-bento-card">
            <div className="mobile-bento-summary">
              <span className="mobile-bento-title hueso-linea" style={{ width: LARGOS[i % 5] }} />
              {veces(resumen).map((r) => (
                <p key={r} className="hueso-linea mt-0.5 text-[0.9375rem]" style={{ width: LARGOS[(i + r + 1) % 5] }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Espera>
  );
}

/** Gráfico redondo. */
export function EsqueletoGrafico({ alto = 250, ...espera }: Props & { alto?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto" style={{ display: 'grid', height: alto, placeItems: 'center' }}>
        <Hueso w={200} h={200} r={100} />
      </div>
    </Espera>
  );
}

/** Página de detalle: encabezado y secciones. */
export function EsqueletoPagina({ secciones = 2, ...espera }: Props & { secciones?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto space-y-4">
        <div className="card">
          <Hueso w="38%" h={22} />
          <div style={{ height: 10 }} />
          <Hueso w="56%" h={13} />
        </div>
        {veces(secciones).map((s) => (
          <div key={s} className="card" style={{ display: 'grid', gap: 16 }}>
            <Hueso w="30%" h={17} />
            {veces(4).map((i) => (
              <Hueso key={i} w={LARGOS[(i + s) % 5]} h={13} />
            ))}
          </div>
        ))}
      </div>
    </Espera>
  );
}

/** Renglones de una lista o un texto corto dentro de una tarjeta que ya se ve. */
export function EsqueletoLineas({ lineas = 3, ...espera }: Props & { lineas?: number }) {
  return (
    <Espera {...espera}>
      <div className="esqueleto" style={{ display: 'grid', gap: 14, padding: '6px 0' }}>
        {veces(lineas).map((i) => (
          <Hueso key={i} w={LARGOS[i % 5]} h={13} />
        ))}
      </div>
    </Espera>
  );
}
