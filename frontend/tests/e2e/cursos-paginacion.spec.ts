import { test, expect, type Page } from '@playwright/test';

async function login(page: Page) {
  await page.goto('/login');
  await page.locator('input[type=email]').fill('user1@test.local');
  await page.locator('input[type=password]').fill('originalTest');
  await page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).click();
  await expect(page).not.toHaveURL(/login$/);
}

// La base de pruebas tiene menos de 20 cursos, así que se simula un catálogo de dos páginas.
test('cursos: el catálogo pagina con anterior/siguiente y al filtrar vuelve a la página 1', async ({ page }) => {
  const pedidas: string[] = [];
  await page.route('**/api/cursos?**', route => {
    const pagina = new URL(route.request().url()).searchParams.get('page') || '1';
    pedidas.push(pagina);
    route.fulfill({ json: { success: true, data: [{ id: Number(pagina), nombre: `Curso de la página ${pagina}`, codigo: `CP-${pagina}`, grado_id: 1 }], total: 21, page: Number(pagina), totalPages: 2 } });
  });
  await login(page);
  await page.goto('/cursos');
  await page.getByRole('button', { name: 'Catálogo de cursos' }).click();
  const paginas = page.getByRole('navigation', { name: 'Páginas del catálogo' });

  await expect(page.getByText('Curso de la página 1')).toBeVisible();
  await expect(paginas.getByText('Página 1 de 2')).toBeVisible();
  await expect(paginas.getByRole('button', { name: 'Página anterior' })).toBeDisabled();

  await paginas.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Curso de la página 2')).toBeVisible();
  await expect(paginas.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();

  await page.locator('select', { has: page.locator('option', { hasText: 'Todos los niveles' }) }).selectOption('Primaria');
  await expect(page).toHaveURL(/page=1/);
  await expect(page.getByText('Curso de la página 1')).toBeVisible();
  expect(pedidas).toContain('2');
});
