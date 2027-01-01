import {test,expect,type Page} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {openCards} from './helpers';
import {montoEnLetras} from '../../src/components/recibos/montoEnLetras';
const headers=async(page:Page,id:number)=>({Authorization:`Bearer ${(await (await page.request.post('/api/auth/login',{data:{email:`user${id}@test.local`,password:'originalTest'}})).json()).data.token}`});
async function login(page:Page,id:number,url:RegExp){await page.evaluate(()=>localStorage.clear()).catch(()=>{});await page.goto('/login');await page.locator('input[type=email]').fill(`user${id}@test.local`);await page.locator('input[type=password]').fill('originalTest');await page.getByRole('button',{name:'Ingresar',exact:true}).click();await expect(page).toHaveURL(url);}
const sinDesborde=async(page:Page)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
/** Deja libre el mes que usa cada proyecto, aunque una corrida anterior se haya cortado. */
async function limpiar(page:Page,admin:Record<string,string>,ruta:string,mes:string){
 for(const p of (await (await page.request.get(`/api/${ruta}`,{headers:admin,params:{mes,año:2026}})).json()).data){
  if(p.recibo_id)await page.request.post(`/api/recibos/${p.recibo_id}/anular`,{headers:admin,data:{motivo:'Otro'}});
  await page.request.delete(`/api/${ruta}/${p.id}`,{headers:admin});
 }
}

test('el monto se escribe en letras como en un recibo',()=>{
 for(const [n,t] of [[0,'Cero'],[1,'Uno'],[21,'Veintiuno'],[100,'Cien'],[101,'Ciento uno'],[250,'Doscientos cincuenta'],[999,'Novecientos noventa y nueve'],[1000,'Mil'],[1500,'Mil quinientos'],[21000,'Veintiún mil'],[31001,'Treinta y un mil uno'],[100000,'Cien mil'],[1000000,'Un millón'],[21000000,'Veintiún millones']] as const)expect(montoEnLetras(n)).toBe(`${t} con 00/100 soles`);
 expect(montoEnLetras(1.1)).toBe('Uno con 10/100 soles');expect(montoEnLetras(0.29)).toBe('Cero con 29/100 soles');
});

test('administración registra el pago, imprime, descarga y anula; la familia y el alumno ven su recibo',async({page},info)=>{
 test.setTimeout(90000);
 const errores:string[]=[];page.on('pageerror',e=>errores.push(e.message));
 await page.addInitScript(()=>{(window as any).impresiones=0;window.print=()=>{(window as any).impresiones++;};});
 const mes=info.project.name==='chromium'?'Octubre':'Noviembre',admin=await headers(page,1);
 await limpiar(page,admin,'mensualidades',mes);
 expect((await page.request.post('/api/mensualidades',{headers:admin,data:{alumno_id:1,periodo_academico_id:1,mes,año:2026,monto:250}})).status()).toBe(201);
 await login(page,1,/dashboard$/);await page.goto('/admin/pagos');
 await page.getByRole('button',{name:'Mensualidades',exact:true}).click();await page.getByLabel('Año',{exact:true}).fill('2026');await page.getByRole('combobox',{name:'Mes'}).selectOption(mes);
 await openCards(page);await page.screenshot({path:info.outputPath('admin-lista.png'),fullPage:true});
 await page.getByRole('button',{name:'Registrar pago',exact:true}).click();
 const pagar=page.getByRole('dialog',{name:'Registrar pago'});await pagar.getByRole('button',{name:'Yape'}).click();await expect(pagar.getByRole('button',{name:'Yape'})).toHaveAttribute('aria-pressed','true');
 await pagar.getByLabel('N.º de operación (opcional)').fill('00123');await sinDesborde(page);await page.screenshot({path:info.outputPath('admin-registrar.png')});
 await pagar.getByRole('button',{name:'Registrar y ver recibo'}).click();
 const recibo=page.getByRole('dialog',{name:'Recibo de pago'});await expect(recibo.getByRole('status')).toHaveText('Pago registrado. La familia ya recibió el aviso.');
 await expect(recibo).toContainText('Doscientos cincuenta con 00/100 soles');await expect(recibo).toContainText('Yape, operación 00123');await expect(recibo).toContainText(`Mensualidad de ${mes.toLowerCase()} de 2026`);
 const numero=(await recibo.innerText()).match(/\d{4}-\d{5}/)![0];await sinDesborde(page);await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('admin-recibo.png')});
 // Papel: dos copias en una sola hoja, y el ticket con su propio tamaño.
 const papel=page.locator('body > .recibo-print');
 await recibo.getByRole('button',{name:/A4/}).click();await expect.poll(()=>page.evaluate(()=>(window as any).impresiones)).toBe(1);
 await expect(papel.locator('.recibo-hoja')).toHaveCount(2);
 if(info.project.name==='chromium'){const a4=await page.pdf({path:info.outputPath('hoja-a4.pdf'),preferCSSPageSize:true,printBackground:true});expect(a4.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1);}
 await recibo.getByRole('button',{name:'Ticket'}).click();await expect(papel.locator('.recibo-ticket')).toHaveCount(1);await expect.poll(()=>page.evaluate(()=>(window as any).impresiones)).toBe(2);
 if(info.project.name==='chromium'){const t=await page.pdf({path:info.outputPath('ticket.pdf'),preferCSSPageSize:true,printBackground:true});expect(t.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1);}
 // Se leen los bytes con que se arma el PDF: con poca memoria, el Chromium de pruebas cancela el guardado de cualquier descarga.
 await page.evaluate(()=>{const F=window.File;(window as any).File=class extends F{constructor(p:any,...r:any){super(p,...(r as [string]));if(p[0].length)(window as any).pdf=p[0];}};});
 const bajada=page.waitForEvent('download');await recibo.getByRole('button',{name:'PDF'}).click();expect((await bajada).suggestedFilename()).toBe(`recibo-${numero}.pdf`);
 const pdf=Buffer.from(await page.evaluate(()=>[...(window as any).pdf])).toString('latin1');writeFileSync(info.outputPath('descargado.pdf'),pdf,'latin1');expect(pdf.startsWith('%PDF-1.4')).toBe(true);expect(pdf).toContain(`(N.º ${numero})`);expect(pdf.match(/DCTDecode/g)).toHaveLength(2);
 await expect(recibo.getByRole('status')).toHaveText(`Se descargó recibo-${numero}.pdf.`);
 await page.keyboard.press('Escape');await expect(recibo).toBeHidden();await expect(papel).toHaveCount(0);
 // El aviso lleva a la familia directo a su recibo.
 const aviso=(await (await page.request.get('/api/notificaciones',{headers:await headers(page,21)})).json()).data.find((a:any)=>a.mensaje.includes(numero));
 await login(page,21,/familia\/alumnos$/);await page.goto(aviso.link);
 await expect(recibo).toContainText(numero);await expect(recibo.getByRole('button',{name:'Ticket'})).toHaveCount(0);await expect(recibo.getByRole('button',{name:'Descargar PDF'})).toBeEnabled();await sinDesborde(page);await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('familia-recibo.png')});
 await recibo.getByRole('button',{name:'Cerrar ventana'}).click();await expect(page).not.toHaveURL(/recibo=/);await expect(page).toHaveURL(/vista=pagos/);
 await openCards(page);await sinDesborde(page);await page.screenshot({path:info.outputPath('familia-pagos.png'),fullPage:true});
 await page.getByRole('button',{name:`Ver recibo de ${mes} 2026`}).click();await expect(recibo).toContainText(numero);
 await page.goBack();await expect(recibo).toBeHidden();await expect(page).toHaveURL(/vista=pagos/);
 await login(page,11,/dashboard$/);await page.goto('/estudiante/pagos');await page.getByRole('button',{name:'Mensualidades',exact:true}).click();
 await openCards(page);await page.getByRole('button',{name:`Ver recibo de ${mes} 2026`}).click();await expect(recibo).toContainText(numero);await sinDesborde(page);await page.screenshot({path:info.outputPath('alumno-recibo.png')});
 // Anular pide un motivo, conserva el recibo y devuelve el mes a pendiente.
 await login(page,1,/dashboard$/);await page.goto('/admin/pagos');await page.getByRole('button',{name:'Mensualidades',exact:true}).click();await page.getByLabel('Año',{exact:true}).fill('2026');
 await page.getByPlaceholder('Buscar alumno o n.º de recibo').fill(numero);await expect(page.locator('[data-fila]')).toHaveCount(1);await openCards(page);
 await page.getByRole('button',{name:new RegExp(`^Anular recibo de .*${mes} 2026`)}).click();
 const anular=page.getByRole('dialog',{name:`Anular recibo ${numero}`});await anular.getByRole('button',{name:'Anular recibo'}).click();await expect(anular.getByRole('alert')).toHaveText('Elige el motivo para poder anular.');
 await anular.getByRole('button',{name:'Monto equivocado'}).click();await expect(anular.getByRole('alert')).toHaveCount(0);await sinDesborde(page);await page.screenshot({path:info.outputPath('admin-anular.png')});await anular.getByRole('button',{name:'Anular recibo'}).click();await expect(anular).toBeHidden();
 await page.getByRole('button',{name:'Anulados',exact:true}).click();await expect(page.getByRole('main')).toContainText('Su número no se vuelve a usar');await expect(page.locator('[data-fila]')).toHaveCount(1);await openCards(page);await page.screenshot({path:info.outputPath('admin-anulados.png'),fullPage:true});
 await page.getByRole('button',{name:/^Ver recibo de/}).first().click();await expect(recibo).toContainText('Motivo: monto equivocado. Anulado el');
 await recibo.getByRole('button',{name:/A4/}).click();await expect(papel.locator('.recibo-sello')).toHaveCount(2);
 if(info.project.name==='chromium')await page.pdf({path:info.outputPath('hoja-anulada.pdf'),preferCSSPageSize:true,printBackground:true});
 await page.keyboard.press('Escape');await limpiar(page,admin,'mensualidades',mes);expect(errores).toEqual([]);
});

test('el profesor ve solo sus pagos y su constancia',async({page},info)=>{
 const mes=info.project.name==='chromium'?'Mayo':'Junio',admin=await headers(page,1);
 await limpiar(page,admin,'sueldos',mes);
 expect((await page.request.post('/api/sueldos',{headers:admin,data:{profesor_id:1,mes,año:2026,monto:1530.5,forma_pago:'Transferencia'}})).status()).toBe(201);
 await login(page,2,/dashboard$/);await page.goto('/profesor/pagos');await openCards(page);
 await expect(page.getByRole('heading',{name:'Mis pagos'}).first()).toBeVisible();await sinDesborde(page);await page.screenshot({path:info.outputPath('profesor-pagos.png'),fullPage:true});
 await page.getByRole('button',{name:`Ver constancia de ${mes} 2026`}).click();const ventana=page.getByRole('dialog',{name:'Constancia de pago'});
 await expect(ventana).toContainText('Mil quinientos treinta con 50/100 soles');await expect(ventana).toContainText('No reemplaza la boleta de planilla');await sinDesborde(page);await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('profesor-constancia.png')});
 if(info.project.name==='chromium'){await page.evaluate(()=>{window.print=()=>{};});await ventana.getByRole('button',{name:'Imprimir'}).click();await expect(page.locator('.recibo-firmas')).toHaveCount(2);await page.pdf({path:info.outputPath('constancia.pdf'),preferCSSPageSize:true,printBackground:true});await ventana.getByRole('button',{name:'Descargar PDF'}).click();await expect(ventana.getByRole('status')).toContainText(/^Se descargó constancia-P-/);}
 await page.route('**/api/recibos/mis-pagos',r=>r.fulfill({status:500,contentType:'application/json',body:'{"success":false}'}));await page.goto('/profesor/pagos');await expect(page.getByRole('button',{name:/Reintentar|Volver a intentar/})).toBeVisible();
 await limpiar(page,admin,'sueldos',mes);
});

test('tema oscuro: pagos y recibo se leen bien',async({page},info)=>{
 const mes=info.project.name==='chromium'?'Julio':'Agosto',admin=await headers(page,1);await limpiar(page,admin,'mensualidades',mes);
 const alta=await (await page.request.post('/api/mensualidades',{headers:admin,data:{alumno_id:1,periodo_academico_id:1,mes,año:2026,monto:250,estado:'pagado',fecha_pago:'2026-10-13'}})).json();
 await login(page,1,/dashboard$/);await page.goto('/admin/pagos');await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await page.getByRole('button',{name:'Mensualidades',exact:true}).click();await page.getByLabel('Año',{exact:true}).fill('2026');await openCards(page);await page.screenshot({path:info.outputPath('oscuro-lista.png'),fullPage:true});
 await page.getByRole('button',{name:`Ver recibo de Compartido Usuario, ${mes} 2026`}).or(page.getByRole('button',{name:new RegExp(`Ver recibo de .*${mes} 2026`)})).first().click();
 await expect(page.getByRole('dialog',{name:'Recibo de pago'})).toContainText('S/ 250.00');await page.waitForTimeout(500);await page.screenshot({path:info.outputPath('oscuro-recibo.png')});
 expect(alta.data.recibo_id).toBeTruthy();await limpiar(page,admin,'mensualidades',mes);
});
