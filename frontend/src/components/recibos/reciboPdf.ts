import { COLEGIO } from '../../colegio';
import { textosRecibo, type Recibo } from './recibo';

const ANCHO = 595,
  ALTO = 842;
// El diseño está medido en px de una hoja A4 de 794; el PDF usa puntos.
const pt = (px: number) => Math.round(px * 75) / 100;

/** Las letras estándar del PDF solo cubren Latin-1: lo demás pierde su adorno en vez de romperse. */
const latin = (texto: string) =>
  [...texto.normalize('NFC')]
    .map((c) => (c.charCodeAt(0) < 256 ? c : c.normalize('NFD')[0]))
    .map((c) => (c.length === 1 && c.charCodeAt(0) < 256 ? c : '?'))
    .join('');

async function jpeg(src: string, ancho: number, alto: number) {
  const imagen = new Image();
  imagen.src = src;
  await imagen.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho * 3;
  lienzo.height = alto * 3;
  const ctx = lienzo.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  const escala = Math.min(lienzo.width / imagen.width, lienzo.height / imagen.height);
  const [w, h] = [imagen.width * escala, imagen.height * escala];
  ctx.drawImage(imagen, (lienzo.width - w) / 2, (lienzo.height - h) / 2, w, h);
  return { datos: atob(lienzo.toDataURL('image/jpeg', 0.92).split(',')[1]), w: lienzo.width, h: lienzo.height };
}

/** PDF de una hoja A4 con una copia del recibo. `cuerda` es el dibujo del monto en nudos. */
export async function reciboPdf(recibo: Recibo, cuerda?: SVGSVGElement | null) {
  const t = textosRecibo(recibo);
  const medir = document.createElement('canvas').getContext('2d')!;
  const ancho = (texto: string, px: number, negrita: boolean) => {
    medir.font = `${negrita ? 'bold ' : ''}${px}px Helvetica, Arial, sans-serif`;
    return medir.measureText(texto).width;
  };
  let hoja = '';
  const texto = (x: number, y: number, valor: string, px: number, { negrita = false, color = '0.16 0.07 0.09', derecha = false } = {}) => {
    const limpio = latin(valor);
    const inicio = derecha ? x - ancho(limpio, px, negrita) : x;
    hoja += `BT ${color} rg /${negrita ? 'B' : 'R'} ${pt(px)} Tf ${pt(inicio)} ${ALTO - pt(y)} Td (${limpio.replace(/[\\()]/g, '\\$&')}) Tj ET\n`;
  };
  const parrafo = (x: number, y: number, valor: string, px: number, max: number, negrita = false, color?: string) => {
    let linea = '';
    for (const palabra of valor.split(' ')) {
      if (linea && ancho(`${linea} ${palabra}`, px, negrita) > max) {
        texto(x, y, linea, px, { negrita, color });
        y += px * 1.35;
        linea = palabra;
      } else linea = linea ? `${linea} ${palabra}` : palabra;
    }
    texto(x, y, linea, px, { negrita, color });
    return y;
  };
  const raya = (x1: number, x2: number, y: number, color = '0.91 0.86 0.87') =>
    (hoja += `${color} RG 0.75 w ${pt(x1)} ${ALTO - pt(y)} m ${pt(x2)} ${ALTO - pt(y)} l S\n`);
  const imagenes: { datos: string; w: number; h: number }[] = [];
  const imagen = async (src: string, x: number, y: number, w: number, h: number) => {
    imagenes.push(await jpeg(src, w, h));
    hoja += `q ${pt(w)} 0 0 ${pt(h)} ${pt(x)} ${ALTO - pt(y + h)} cm /I${imagenes.length} Do Q\n`;
  };

  const GRIS = '0.42 0.33 0.36',
    VINO = '0.43 0.06 0.16';
  const limite = t.nudos ? 606 : 750;
  await imagen(COLEGIO.logo, 44, 32, 60, 60);
  texto(119, 60, COLEGIO.nombre, 21, { negrita: true });
  texto(119, 80, COLEGIO.lugar, 14, { color: GRIS });
  texto(750, 58, t.titulo, 21, { negrita: true, color: VINO, derecha: true });
  texto(750, 82, t.numero, 17, { negrita: true, derecha: true });
  hoja += `0.98 0.91 0.92 rg ${pt(44)} ${ALTO - pt(193)} ${pt(limite - 44)} ${pt(85)} re f\n`;
  texto(62, 151, t.monto, 36, { negrita: true, color: VINO });
  parrafo(62, 176, t.letras, t.letras.length > 70 ? 12 : 15, limite - 80);
  let y = 206;
  for (const [nombre, valor] of t.filas) {
    raya(44, limite, y);
    texto(44, y + 24, nombre, 15.5, { color: GRIS });
    y = parrafo(184, y + 24, valor, 15.5, limite - 184, true) + 14;
  }
  if (t.nudos && cuerda) {
    const copia = cuerda.cloneNode(true) as SVGSVGElement;
    copia.setAttribute('width', '354');
    copia.setAttribute('height', '750');
    copia.removeAttribute('style');
    const svg = new XMLSerializer().serializeToString(copia);
    await imagen(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, 632, 108, 118, 250);
    parrafo(632, 376, t.nudos, 12, 122, false, GRIS);
  }
  if (t.anulado) {
    y = parrafo(44, y + 22, t.anulado, 15, limite - 44) + 8;
    texto(limite - 16, 160, 'ANULADO', 30, { negrita: true, color: '0.70 0.13 0.18', derecha: true });
  }
  if (recibo.tipo === 'sueldo')
    ['Recibí conforme', 'Administración'].forEach((firma, i) => {
      const x = 140 + i * 304;
      raya(x, x + 210, y + 60, '0.16 0.07 0.09');
      texto(x + (210 - ancho(firma, 13.5, false)) / 2, y + 78, firma, 13.5, { color: GRIS });
    });
  texto(44, 540, `${t.copias[0]}. ${t.nota}`, 11.5, { color: GRIS });
  texto(750, 540, 'Funciona con aulakipu', 11.5, { color: GRIS, derecha: true });

  const fuente = (nombre: string) =>
    `<</Type/Font/Subtype/Type1/BaseFont/${nombre}/Encoding/WinAnsiEncoding>>`;
  const objetos = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${ANCHO} ${ALTO}]/Contents 6 0 R/Resources<</Font<</R 4 0 R/B 5 0 R>>/XObject<<${imagenes.map((_, i) => `/I${i + 1} ${i + 7} 0 R`).join('')}>>>>>>`,
    fuente('Helvetica'),
    fuente('Helvetica-Bold'),
    `<</Length ${hoja.length}>>stream\n${hoja}\nendstream`,
    ...imagenes.map(
      (i) =>
        `<</Type/XObject/Subtype/Image/Width ${i.w}/Height ${i.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${i.datos.length}>>stream\n${i.datos}\nendstream`
    )
  ];
  let pdf = '%PDF-1.4\n';
  const inicios = objetos.map((objeto, i) => {
    const inicio = pdf.length;
    pdf += `${i + 1} 0 obj${objeto}endobj\n`;
    return inicio;
  });
  const tabla = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${inicios.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${objetos.length + 1}/Root 1 0 R>>\nstartxref\n${tabla}\n%%EOF`;
  const bytes = Uint8Array.from(pdf, (c) => c.charCodeAt(0));
  return new File([bytes], `${t.titulo.split(' ')[0].toLowerCase()}-${recibo.numero}.pdf`, { type: 'application/pdf' });
}
