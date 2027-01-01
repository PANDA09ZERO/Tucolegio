import { test, expect, type Page } from '@playwright/test';
import { registro } from './helpers';

async function entrar(page: Page, id = 1) {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(`user${id}@test.local`);
  await page.locator('input[type=password]').fill('originalTest');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page).not.toHaveURL(/login$/);
}
const enMovimiento = (page: Page) =>
  page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);

test('el kipu se ve antes de descargar la app y avisa si demora', async ({ page }) => {
  await page.clock.install();
  await page.route('**/assets/*.js', () => {});
  await page.goto('/login', { waitUntil: 'commit' });
  await expect(page.locator('#root .kipu-pantalla svg').first()).toBeAttached();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
  await page.clock.fastForward(8500);
  await expect(page.getByText('Está tardando más de lo normal')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
});

test('internet lento: esqueleto al inicio y lo visible se queda al actualizar', async ({ page }) => {
  await entrar(page);
  let espera = 1500;
  await page.route('**/api/alumnos?**', async (ruta) => {
    await new Promise((r) => setTimeout(r, espera));
    await ruta.continue().catch(() => {});
  });
  await page.goto('/alumnos');
  await expect(page.locator('main .esqueleto:visible')).toBeVisible();
  const tarjeta = registro(page, 'Usuario 11').first();
  await expect(tarjeta).toBeVisible();
  await expect(page.locator('main .esqueleto:visible')).toHaveCount(0);
  espera = 1000;
  const pedido = page.waitForRequest((r) => r.url().includes('/alumnos?') && r.url().includes('search=a'));
  await page.getByPlaceholder(/Buscar/).first().fill('a');
  await pedido;
  await expect(tarjeta).toBeVisible();
  await expect(page.locator('main .esqueleto:visible')).toHaveCount(0);
});

test('sin internet se dice qué pasó y Reintentar recupera', async ({ page, context }) => {
  await entrar(page);
  await page.goto('/alumnos');
  await expect(registro(page, 'Usuario 11').first()).toBeVisible();
  await context.setOffline(true);
  await page.getByPlaceholder(/Buscar/).first().fill('a');
  const error = page.getByRole('main').getByRole('alert');
  await expect(error).toContainText('No hay internet');
  await context.setOffline(false);
  await error.getByRole('button').click();
  await expect(error).toHaveCount(0);
});

test('con movimiento reducido nada se mueve al cargar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await entrar(page);
  await page.route('**/api/alumnos?**', () => {});
  await page.goto('/alumnos');
  await expect(page.locator('main .esqueleto:visible')).toBeVisible();
  await page.waitForTimeout(400);
  expect(await enMovimiento(page)).toBe(0);
  await expect(page.getByRole('main').getByRole('status').filter({ hasText: 'Cargando' }).first()).toBeAttached();
});

test('la ventana se cierra al instante para el teclado y no deja copias', async ({ page }) => {
  await entrar(page);
  await page.goto('/periodos');
  await page.getByRole('button', { name: 'Nuevo Periodo' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.app-modal-overlay')).toHaveCount(0);
});

test('jalar en el celular vuelve a pedir los datos', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Solo existe en pantallas táctiles');
  await entrar(page);
  await page.goto('/alumnos');
  await expect(registro(page, 'Usuario 11').first()).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const toque = (type: string, y?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type: type as any, touchPoints: y === undefined ? [] : [{ x: 200, y }] });
  const pedido = page.waitForRequest(/\/api\/alumnos\?/);
  await toque('touchStart', 250);
  for (let y = 270; y <= 450; y += 20) await toque('touchMove', y);
  await expect(page.locator('.jalar svg')).toBeVisible();
  await toque('touchEnd');
  await pedido;
  await expect(page.locator('.jalar svg')).toHaveCount(0);
});

test('si una página no se puede descargar no queda la pantalla en blanco', async ({ page }) => {
  await entrar(page);
  await page.route('**/assets/ReportesPage*.js', (ruta) => ruta.abort());
  await page.goto('/reportes');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('No se pudo abrir esta página');
  await page.unroute('**/assets/ReportesPage*.js');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('heading', { name: 'Reportes', level: 1 }).last()).toBeVisible();
});

test('la familia pasa de un hijo a otro con los botones o deslizando', async ({ page }, info) => {
  await entrar(page, 21);
  await page.goto('/alumnos/1?vista=asistencia');
  const hijos = page.getByRole('navigation', { name: 'Cambiar de estudiante' }).getByRole('button');
  await expect(hijos.first()).toHaveAttribute('aria-current', 'page');
  await hijos.nth(1).click();
  await expect(page).toHaveURL(/\/alumnos\/2\?vista=asistencia/);
  await expect(page.getByRole('heading', { name: 'Usuario 12', exact: true })).toBeVisible();
  if (info.project.name !== 'mobile') return;
  // El gesto vale en el contenido, que empieza en las secciones; el título queda fuera.
  const caja = (await page.getByRole('navigation', { name: 'Secciones del estudiante' }).boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const y = caja.y + caja.height + 24;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 120, y }] });
  for (let x = 140; x <= 280; x += 20)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page).toHaveURL(/\/alumnos\/1\?vista=asistencia/);
});

test('pasar lista: cada marca forma su nudo y al guardar sigue a la vista', async ({ page }) => {
  await entrar(page);
  await page.goto('/asistencias/oferta/1');
  const kipu = page.getByRole('img', { name: /alumnos marcados/ });
  await page.getByRole('group', { name: /^Asistencia de/ }).first().getByRole('button', { name: 'Presente', exact: true }).click();
  await expect(kipu).toHaveAccessibleName('1 de 1 alumnos marcados');
  await page.getByRole('button', { name: /^Guardar/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Asistencia guardada' }).first()).toBeAttached();
  await expect(kipu).toHaveAccessibleName('1 de 1 alumnos marcados');
});
