import { expect, type Locator, type Page } from '@playwright/test';

/*
 * DataTable y las tablas de registros muestran cada fila como tarjeta desplegable
 * (<details class="mobile-bento-card">). Los datos secundarios y los controles quedan
 * dentro y solo son visibles al abrirla.
 */
const cards = (page: Page) => page.getByRole('main').locator('details.mobile-bento-card');

/** Abre todas las tarjetas visibles que estén cerradas. No falla si la vista no tiene tarjetas. */
export async function openCards(page: Page) {
  // En computadora los registros son filas de una tabla: no hay nada que abrir.
  if ((page.viewportSize()?.width ?? 0) >= 1024) return;
  await cards(page).first().waitFor({ timeout: 5000 }).catch(() => {});
  // De la última a la primera: al abrir una, las posiciones de las anteriores no cambian.
  for (const summary of (await cards(page).locator(':scope:not([open]) > summary').all()).reverse()) {
    // Si el buscador filtró la tarjeta mientras tanto, se sigue con las demás.
    if (await summary.isVisible()) await summary.click({ timeout: 2000 }).catch(() => {});
  }
}

/** Valor de una celda: en escritorio la celda de la tabla; en tarjetas, el texto dentro de la tarjeta. */
export function recordValue(page: Page, mobile: boolean, name: RegExp | string): Locator {
  if (!mobile) return page.getByRole('cell', { name });
  // En la tarjeta, el valor va precedido de su etiqueta (.record-label), así que no se ancla al inicio.
  const text = name instanceof RegExp ? new RegExp(name.source.replace(/^\^/, ''), name.flags) : name;
  return page.getByRole('main').locator('details[open]').getByText(text).first();
}

/** Espera un valor de registro; en tarjetas reabre si la vista se redibujó (al cambiar de evaluación o guardar). */
export async function expectRecord(page: Page, mobile: boolean, name: RegExp | string) {
  if (!mobile) { await expect(page.getByRole('cell', { name })).toBeVisible(); return; }
  await expect(async () => {
    await openCards(page);
    await expect(recordValue(page, mobile, name)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
}

const enTabla = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** Registro de una lista por su nombre: fila de la tabla en computadora, tarjeta desplegable en celular. */
export function registro(page: Page, nombre: string): Locator {
  const base = enTabla(page) ? page.getByRole('main').locator('tbody tr') : cards(page);
  return base.filter({ has: page.getByText(nombre, { exact: true }) });
}

/** Deja el registro a la vista; en celular abre la tarjeta si está cerrada. */
export async function abrirRegistro(page: Page, registro: Locator) {
  await expect(registro.first()).toBeVisible();
  if (!enTabla(page) && !(await registro.first().evaluate(d => (d as HTMLDetailsElement).open)))
    await registro.first().locator('summary').click();
  return registro.first();
}
