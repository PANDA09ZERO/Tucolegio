import {test,expect,type Page} from '@playwright/test';
import {openCards} from './helpers';
async function login(page:Page){await page.goto('/login');await page.locator('input[type=email]').fill('user1@test.local');await page.locator('input[type=password]').fill('originalTest');await page.getByRole('button',{name:'Ingresar',exact:true}).click();await expect(page).toHaveURL(/dashboard$/);}
const sinDesborde=async(page:Page)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);

test('matrículas: una fila por alumno y sus cursos al abrirla',async({page},info)=>{
 const mobile=info.project.name==='mobile';await login(page);await page.goto('/admin/matriculas');
 const lista=page.getByRole('list',{name:'Cursos de Usuario 11'}),fila=page.locator('[data-fila^="1-1-"]');
 await expect(fila).toHaveCount(1);await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('matriculas.png'),fullPage:true});
 if(mobile)await openCards(page);
 else{
  const ver=page.getByRole('button',{name:'Ver cursos de Usuario 11'});await expect(ver).toHaveAttribute('aria-expanded','false');await expect(lista).toHaveCount(0);
  await ver.focus();await page.keyboard.press('Enter');await expect(ver).toHaveAttribute('aria-expanded','true');
 }
 await expect(lista.getByRole('listitem')).toHaveCount(2);await expect(lista).toContainText('Segundo curso');await sinDesborde(page);await lista.evaluate(n=>n.scrollIntoView({block:'center'}));await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('matriculas-cursos.png')});
 // Editar abre el curso elegido y eliminar dice cuál se va a quitar; no se confirma ninguno.
 await lista.getByRole('button',{name:'Editar matrícula de Usuario 11 en Segundo curso'}).click();
 const editar=page.getByRole('dialog',{name:'Editar Matrícula'});await expect(editar.getByRole('combobox').nth(3)).toHaveValue('2');await expect(editar.getByRole('combobox').nth(0)).toHaveValue('1');await editar.getByRole('button',{name:'Cancelar'}).click();
 await lista.getByRole('button',{name:'Eliminar matrícula de Usuario 11 en Segundo curso'}).click();
 const quitar=page.getByRole('dialog',{name:'Eliminar Matrícula'});await expect(quitar).toContainText('Usuario 11 en Segundo curso');await quitar.getByRole('button',{name:'Cancelar'}).click();
 if(!mobile){await page.getByRole('button',{name:'Ver cursos de Usuario 11'}).click();await expect(lista).toHaveCount(0);}
 await page.goto('/periodos/1');await page.getByRole('navigation',{name:'Secciones del periodo'}).getByRole('button',{name:'Matrículas',exact:true}).click();
 await expect(fila).toHaveCount(1);if(mobile)await openCards(page);else await page.getByRole('button',{name:'Ver cursos de Usuario 11'}).click();
 await expect(lista.getByRole('listitem')).toHaveCount(2);await sinDesborde(page);
});

test('notificaciones: el aviso, su mensaje y sus acciones caben sin filas altas',async({page},info)=>{
 await login(page);const headers={Authorization:'Bearer '+await page.evaluate(()=>localStorage.getItem('token'))};const ids:number[]=[];
 const tag=`G22 ${info.project.name[0]}${Date.now()%10000}`;
 try{
  for(const [tipo,prioridad] of [['alerta','normal'],['alerta','urgente'],['info','normal']]){const r=await page.request.post('/api/notificaciones',{headers,data:{titulo:`Alerta académica (riesgo medio): Alumno Prueba ${tag}`,mensaje:'Promedio desaprobatorio en Arte (7.0). Coordinar reforzamiento con los docentes de los cursos desaprobados.',usuario_id:11,tipo,prioridad}});expect(r.status()).toBe(201);ids.push((await r.json()).data.id);}
  await page.goto('/admin/notificaciones');await page.getByPlaceholder('Buscar notificación...').fill(tag);
  await expect(page.locator('[data-fila]')).toHaveCount(3);await expect(page.getByText('Prioridad urgente')).toHaveCount(1);
  if(info.project.name==='mobile')await openCards(page);
  await expect(page.getByText('Coordinar reforzamiento').first()).toBeVisible();await sinDesborde(page);await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('notificaciones.png'),fullPage:true});
  if(info.project.name!=='mobile')for(const f of await page.locator('tr[data-fila]').all())expect((await f.boundingBox())!.height).toBeLessThan(140);
 }finally{await page.request.post('/api/notificaciones/eliminar',{headers,data:{ids}});}
});
