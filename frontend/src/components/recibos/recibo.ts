import { useSearchParams } from 'react-router-dom';
import { montoEnLetras } from './montoEnLetras';

export interface Recibo {
  id: number;
  tipo: 'mensualidad' | 'matricula' | 'sueldo';
  numero: string;
  persona: string;
  persona_detalle: string | null;
  pagador: string | null;
  concepto: string;
  monto: number | string;
  fecha_pago: string;
  forma_pago: string | null;
  operacion: string | null;
  registrado_por_nombre: string;
  anulado_en: string | null;
  anulado_por_nombre: string | null;
  anulado_motivo: string | null;
}

export const COLEGIO = { nombre: 'Ciencias e Ingeniería', lugar: 'Manantay, Ucayali', logo: '/assets/logo.png' };

const fecha = (iso: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00:00`));

/** Los textos del recibo, iguales en pantalla, en papel y en PDF. */
export function textosRecibo(r: Recibo) {
  const sueldo = r.tipo === 'sueldo';
  const monto = Number(r.monto);
  const [de100, de10, de1] = [Math.floor(monto / 100), Math.floor(monto / 10) % 10, monto % 10];
  // La cuerda solo cuenta soles enteros de una a tres cifras.
  const nudos =
    !sueldo && Number.isInteger(monto) && monto > 0 && monto < 1000
      ? [
          [de100, 'cien'],
          [de10, 'diez'],
          [de1, 'uno']
        ]
          .filter(([n]) => n)
          .map(([n, de]) => `${n} de ${de}`)
          .join(', ')
          .replace(/, ([^,]*)$/, ' y $1')
      : '';
  const filas: [string, string][] = [
    ...(sueldo
      ? ([
          ['Pagado a', r.persona],
          ['DNI', r.persona_detalle || 'Sin registrar']
        ] as [string, string][])
      : ([
          ['Recibimos de', r.pagador || r.persona],
          ['Alumno', [r.persona, r.persona_detalle].filter(Boolean).join(', ')]
        ] as [string, string][])),
    ['Concepto', r.concepto],
    ['Fecha de pago', fecha(r.fecha_pago)],
    ['Forma de pago', (r.forma_pago || 'Sin registrar') + (r.operacion ? `, operación ${r.operacion}` : '')],
    ['Registró', r.registrado_por_nombre]
  ];
  return {
    titulo: sueldo ? 'Constancia de pago' : 'Recibo de pago',
    numero: `N.º ${r.numero}`,
    monto: `S/ ${monto.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    letras: montoEnLetras(monto),
    filas,
    nudos: nudos && `Tu pago en nudos: ${nudos}`,
    copias: [sueldo ? 'Para el profesor' : 'Para la familia', 'Para el colegio'],
    nota: sueldo
      ? 'Constancia interna de pago. No reemplaza la boleta de planilla ni el recibo por honorarios.'
      : 'Comprobante interno del colegio. No es comprobante tributario.',
    anulado: r.anulado_en
      ? `Motivo: ${r.anulado_motivo?.toLowerCase()}. Anulado el ${fecha(r.anulado_en)} por ${r.anulado_por_nombre}.`
      : ''
  };
}

/** El recibo abierto vive en la dirección: así un aviso lo abre directo y «atrás» lo cierra. */
export function useReciboAbierto() {
  const [params, setParams] = useSearchParams();
  const cambiar = (id: number | null) =>
    setParams((actuales) => {
      const nuevos = new URLSearchParams(actuales);
      if (id) nuevos.set('recibo', String(id));
      else nuevos.delete('recibo');
      return nuevos;
    }, { replace: !id });
  return { recibo: Number(params.get('recibo')) || null, abrir: cambiar, cerrar: () => cambiar(null) };
}
