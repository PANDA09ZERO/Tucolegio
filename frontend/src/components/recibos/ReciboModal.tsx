import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import axios from 'axios';
import { Download, Printer, Share2 } from 'lucide-react';
import { recibosApi } from '../../api/endpoints';
import { useComputadora } from '../../hooks/useComputadora';
import FuncionaConAulakipu from '../ui/Aulakipu';
import Badge from '../ui/Badge';
import { EsqueletoLineas } from '../ui/Esqueletos';
import { Colgante, Lienzo, Numero, Soga } from '../ui/kipu';
import { ErrorCarga } from '../ui/KipuCargando';
import Modal from '../ui/Modal';
import { COLEGIO } from '../../colegio';
import { textosRecibo, type Recibo } from './recibo';
import { reciboPdf } from './reciboPdf';
import './recibo.css';

type Formato = 'a4' | 'ticket';

function Cuerda({ monto }: { monto: number }) {
  return (
    <Lienzo ancho={118} alto={250}>
      <Soga d="M8 24H110" g={18} hilo="crema" />
      <Colgante x={59} y={24} largo={200} g={11} hilo="celeste" i={0} onda={3} />
      <Numero x={59} y={105} g={11} hilo="celeste" valor={monto} salto={72} i={0} />
    </Lienzo>
  );
}

function Hoja({ recibo, copia }: { recibo: Recibo; copia: string }) {
  const t = textosRecibo(recibo);
  return (
    <section className="recibo-hoja">
      <header>
        <img src={COLEGIO.logo} alt="" width={60} height={60} />
        <div>
          <strong className="recibo-titulo">{COLEGIO.nombre}</strong>
          <span>{COLEGIO.lugar}</span>
        </div>
        <div className="recibo-numero">
          <strong className="recibo-titulo">{t.titulo}</strong>
          <strong>{t.numero}</strong>
        </div>
      </header>
      <div className="recibo-cuerpo">
        <div>
          <div className="recibo-monto">
            <strong>{t.monto}</strong>
            <span>{t.letras}</span>
            {t.anulado && <b className="recibo-sello">Anulado</b>}
          </div>
          <dl>
            {t.filas.map(([nombre, valor]) => (
              <div key={nombre}>
                <dt>{nombre}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
          {t.anulado && <p>{t.anulado}</p>}
        </div>
        {t.nudos && (
          <div className="recibo-cuerda">
            <Cuerda monto={Number(recibo.monto)} />
            <span>{t.nudos}</span>
          </div>
        )}
      </div>
      {recibo.tipo === 'sueldo' && (
        <div className="recibo-firmas">
          <span>Recibí conforme</span>
          <span>Administración</span>
        </div>
      )}
      <footer>
        <span>
          <b>{copia}.</b> {t.nota}
        </span>
        <FuncionaConAulakipu className="shrink-0" />
      </footer>
    </section>
  );
}

function Ticket({ recibo }: { recibo: Recibo }) {
  const t = textosRecibo(recibo);
  return (
    <section className="recibo-ticket">
      <header>
        <img src={COLEGIO.logo} alt="" width={54} height={54} />
        <strong>{COLEGIO.nombre}</strong>
        <span>{COLEGIO.lugar}</span>
      </header>
      <header>
        <span>{t.titulo}</span>
        <strong>{t.numero}</strong>
        {t.anulado && <strong>ANULADO</strong>}
      </header>
      <dl>
        {t.filas.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt>{nombre}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="recibo-total">
        <span>Total</span>
        <strong>{t.monto}</strong>
        <p>{t.letras}</p>
      </div>
      <footer>
        {t.anulado && <p>{t.anulado}</p>}
        <p>{t.nota}</p>
        <p>Funciona con aulakipu</p>
      </footer>
    </section>
  );
}

/** Ventana del recibo. Administración imprime en hoja o ticket; quien pagó o cobró lo comparte, imprime o descarga. */
export default function ReciboModal({
  id,
  mensaje = '',
  admin = false,
  constancia = false,
  onClose
}: {
  id: number | null;
  mensaje?: string;
  admin?: boolean;
  constancia?: boolean;
  onClose: () => void;
}) {
  const computadora = useComputadora();
  const [recibo, setRecibo] = useState<Recibo | null>(null),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0),
    [aviso, setAviso] = useState(''),
    [ocupado, setOcupado] = useState(false),
    [formato, setFormato] = useState<Formato | null>(null);
  const papel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    setRecibo(null);
    setFormato(null);
    setError('');
    setAviso(mensaje);
    if (id)
      recibosApi
        .getById(id)
        .then((r) => {
          if (active) setRecibo(r.data.data!);
        })
        .catch((e) => {
          if (active)
            setError((axios.isAxiosError(e) && e.response?.data?.message) || 'No se pudo conectar con el servidor');
        });
    return () => {
      active = false;
    };
  }, [id, reload, mensaje]);

  async function hacer(accion: (r: Recibo, hoja: HTMLDivElement) => Promise<string | void> | void, f: Formato = 'a4') {
    if (!recibo || ocupado) return;
    setOcupado(true);
    try {
      // La hoja se dibuja recién al pedirla, y sus imágenes deben estar listas antes de imprimir.
      flushSync(() => setFormato(f));
      await Promise.all([...papel.current!.querySelectorAll('img')].map((img) => img.decode()));
      setAviso((await accion(recibo, papel.current!)) || '');
    } catch (e) {
      // Cerrar el menú de compartir no es una falla.
      if ((e as Error)?.name !== 'AbortError') setAviso('No se pudo preparar el recibo. Inténtalo otra vez.');
    } finally {
      setOcupado(false);
    }
  }
  const imprimir = (f: Formato) => hacer(() => window.print(), f);
  const pdf = (r: Recibo, hoja: HTMLDivElement) => reciboPdf(r, hoja.querySelector<SVGSVGElement>('.recibo-cuerda svg'));
  const descargar = () =>
    hacer(async (r, hoja) => {
      const archivo = await pdf(r, hoja);
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(archivo);
      enlace.download = archivo.name;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
      return `Se descargó ${archivo.name}.`;
    });
  const compartir = () =>
    hacer(async (r, hoja) => {
      const archivo = await pdf(r, hoja);
      await navigator.share({ files: [archivo], title: archivo.name });
    });
  const sePuedeCompartir =
    !computadora &&
    !!navigator.canShare?.({ files: [new File([''], 'recibo.pdf', { type: 'application/pdf' })] });

  const t = recibo && textosRecibo(recibo);
  const boton = 'flex-1 px-3!';
  return (
    <Modal isOpen={!!id} onClose={onClose} title={constancia ? 'Constancia de pago' : 'Recibo de pago'}>
      {error ? (
        <ErrorCarga dentro detalle={error} onReintentar={() => setReload((n) => n + 1)} />
      ) : !recibo || !t ? (
        <EsqueletoLineas lineas={6} texto="Cargando el recibo" />
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl border border-gray-200 px-4 pb-1.5 pt-4 dark:border-gray-700">
            <div className="mb-3 flex items-center gap-3">
              <img src={COLEGIO.logo} alt="" width={42} height={42} className="rounded-lg object-contain dark:bg-white dark:p-1" />
              <div className="min-w-0 flex-1 leading-tight">
                <strong className="block">{COLEGIO.nombre}</strong>
                <span className="text-gray-500 dark:text-gray-400">{t.numero}</span>
              </div>
              <Badge variant={t.anulado ? 'default' : 'success'}>{t.anulado ? 'Anulado' : 'Pagado'}</Badge>
            </div>
            <strong className="block font-(family-name:--font-display) text-[2.125rem] leading-tight text-primary-800 dark:text-primary-200">
              {t.monto}
            </strong>
            <p className="mb-2.5 text-[0.9375rem] text-gray-500 dark:text-gray-400">{t.letras}</p>
            <dl>
              {t.filas.map(([nombre, valor]) => (
                <div key={nombre} className="flex justify-between gap-4 border-t border-gray-200 py-2 dark:border-gray-700">
                  <dt className="shrink-0 text-gray-500 dark:text-gray-400">{nombre}</dt>
                  <dd className="min-w-0 text-right font-bold wrap-anywhere">{valor}</dd>
                </div>
              ))}
            </dl>
          </div>
          {t.anulado && <p>{t.anulado}</p>}
          <p className="text-sm text-gray-500 dark:text-gray-400">{t.nota}</p>
          <p role="status" className="min-h-6 font-bold text-(--app-enlace)">
            {aviso}
          </p>
          <div className="flex flex-wrap gap-2">
            {admin ? (
              <>
                <button type="button" disabled={ocupado} className={`btn-primary ${boton}`} onClick={() => imprimir('a4')}>
                  <Printer aria-hidden="true" className="h-5 w-5" />
                  {computadora ? 'Imprimir en A4' : 'Hoja A4'}
                </button>
                <button type="button" disabled={ocupado} className={`btn-secondary ${boton}`} onClick={() => imprimir('ticket')}>
                  <Printer aria-hidden="true" className="h-5 w-5" />
                  Ticket
                </button>
              </>
            ) : sePuedeCompartir ? (
              <button type="button" disabled={ocupado} className={`btn-primary ${boton}`} onClick={compartir}>
                <Share2 aria-hidden="true" className="h-5 w-5" />
                Compartir
              </button>
            ) : (
              <button type="button" disabled={ocupado} className={`btn-primary ${boton}`} onClick={() => imprimir('a4')}>
                <Printer aria-hidden="true" className="h-5 w-5" />
                Imprimir
              </button>
            )}
            <button
              type="button"
              disabled={ocupado}
              className={`btn-secondary ${admin ? 'px-3.5!' : boton}`}
              onClick={descargar}
            >
              <Download aria-hidden="true" className="h-5 w-5" />
              {admin ? 'PDF' : 'Descargar PDF'}
            </button>
          </div>
          {formato &&
            createPortal(
              <div ref={papel} className="recibo-print" aria-hidden="true">
                {formato === 'ticket' ? (
                  <Ticket recibo={recibo} />
                ) : (
                  t.copias.map((copia) => <Hoja key={copia} recibo={recibo} copia={copia} />)
                )}
              </div>,
              document.body
            )}
        </div>
      )}
    </Modal>
  );
}
