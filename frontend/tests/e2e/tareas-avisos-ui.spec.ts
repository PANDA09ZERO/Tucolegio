import {test,expect,type Page} from '@playwright/test';
const headers=async(page:Page,id:number)=>({Authorization:`Bearer ${(await (await page.request.post('/api/auth/login',{data:{email:`user${id}@test.local`,password:'originalTest'}})).json()).data.token}`});
async function login(page:Page,id:number,url:RegExp){await page.goto('/login');await page.locator('input[type=email]').fill(`user${id}@test.local`);await page.locator('input[type=password]').fill('originalTest');await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();await expect(page).toHaveURL(url);}
const salir=(page:Page)=>page.evaluate(()=>localStorage.clear());
const sinDesborde=async(page:Page)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);

test('tarea: el profesor la publica, la familia y el alumno la ven, y al eliminarla desaparece',async({page},info)=>{
 const errores:string[]=[];page.on('pageerror',e=>errores.push(e.message));
 const texto=`Traer regla y compás ${info.project.name}`;
 await login(page,2,/dashboard$/);await expect(page.getByRole('region',{name:'Tus pendientes'})).toBeVisible();
 await page.goto('/asistencias/oferta/1');const caja=page.getByRole('region',{name:'Para mañana'});
 await expect(caja.getByRole('button',{name:'Publicar tarea'})).toBeDisabled();
 await caja.getByLabel('¿Qué deben traer o hacer?').fill(texto);await caja.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('profesor-tarea.png')});
 await caja.getByRole('button',{name:'Publicar tarea'}).click();await expect(caja.getByRole('listitem').filter({hasText:texto})).toBeVisible();await expect(caja.getByLabel('¿Qué deben traer o hacer?')).toHaveValue('');await sinDesborde(page);
 await salir(page);await login(page,21,/familia\/alumnos$/);
 await expect(page.getByRole('region',{name:'Tareas'})).toContainText(texto);await expect(page.getByRole('region',{name:'Tareas'})).toContainText('Compartido (Usuario)');await sinDesborde(page);await page.screenshot({path:info.outputPath('familia-inicio.png'),fullPage:true});
 const avisos=(await (await page.request.get('/api/notificaciones',{headers:await headers(page,21)})).json()).data;expect(avisos.some((a:any)=>a.mensaje.includes(texto)&&a.link==='/familia/alumnos')).toBe(true);
 await salir(page);await login(page,11,/dashboard$/);await expect(page.getByRole('region',{name:'Tareas'})).toContainText(texto);await sinDesborde(page);await page.screenshot({path:info.outputPath('alumno-inicio.png')});
 await salir(page);await login(page,2,/dashboard$/);await page.goto('/asistencias/oferta/1');
 await page.getByRole('button',{name:`Eliminar la tarea: ${texto}`}).click();await page.getByRole('dialog',{name:'Eliminar tarea'}).getByRole('button',{name:'Eliminar',exact:true}).click();
 await expect(page.getByRole('listitem').filter({hasText:texto})).toHaveCount(0);expect(errores).toEqual([]);
});

test('familia: pendientes lleva a pagos; la libreta se ve y se imprime sin datos inventados del colegio',async({page},info)=>{
 const admin=await headers(page,1);
 const alta=await page.request.post('/api/mensualidades',{headers:admin,data:{alumno_id:1,periodo_academico_id:1,mes:'Marzo',año:2026,monto:250,estado:'vencido'}});expect([201,409]).toContain(alta.status());
 // Emite la libreta por la API si otra prueba no lo hizo antes.
 const reglas='/api/alumnos/libreta/reglas/2/2',url='/api/alumnos/1/libretas/2/2';
 const r=(await (await page.request.get(reglas,{headers:admin})).json()).data;
 if(!r.cerrado)expect((await page.request.put(reglas,{headers:admin,data:{configuracion:{...r.configuracion,pesos:{practica:100,trabajo:0,examen:0}},revision:r.revision,cerrado:true}})).status()).toBe(200);
 const calc=(await (await page.request.get(url,{headers:admin})).json()).data;
 expect((await page.request.post(url,{headers:admin,data:{revision:calc.revision,huella:calc.huella,solicitud_id:`familia-${info.project.name}-${Date.now()}-00000000`,revisada:true}})).status()).toBe(201);
 await page.addInitScript(()=>{(window as any).impresiones=0;window.print=()=>{(window as any).impresiones++;};});
 await login(page,21,/familia\/alumnos$/);
 const pendientes=page.getByRole('region',{name:'Tus pendientes'});await pendientes.getByRole('link',{name:/^Ver pagos: .*Usuario/}).click();
 await expect(page).toHaveURL(/vista=pagos/);await expect(page.getByRole('heading',{name:'Pagos del periodo'})).toBeVisible();await expect(page.getByRole('main')).toContainText('S/ 250.00');await sinDesborde(page);await page.screenshot({path:info.outputPath('familia-pagos.png'),fullPage:true});
 await page.getByRole('navigation',{name:'Secciones del estudiante'}).getByRole('button',{name:'Libreta',exact:true}).click();await expect(page.getByRole('heading',{name:'Todavía no hay libreta'})).toBeVisible();
 await page.getByRole('combobox',{name:'Periodo académico'}).selectOption('2');await expect(page.getByRole('heading',{name:/^Libreta de Segundo/})).toBeVisible();await expect(page.getByRole('region',{name:'Resultados automáticos'})).toContainText('Aprobado');await sinDesborde(page);await page.screenshot({path:info.outputPath('familia-libreta.png'),fullPage:true});
 await page.getByRole('button',{name:'Descargar o imprimir libreta'}).click();expect(await page.evaluate(()=>(window as any).impresiones)).toBe(1);
 await page.emulateMedia({media:'print'});const hoja=page.locator('body > .student-report-print');await expect(hoja).toContainText('Versión definitiva');await expect(hoja).not.toContainText(/00000000|UGEL 01|DRE LIMA|Docente del grado/);await page.screenshot({path:info.outputPath('libreta-impresa.png'),fullPage:true});
});

test('pendientes: un fallo se avisa y se puede reintentar; el administrador ve su lista',async({page},info)=>{
 await page.route('**/api/pendientes',route=>route.fulfill({status:500,contentType:'application/json',body:'{"success":false}'}));
 await login(page,1,/dashboard$/);const caja=page.getByRole('region',{name:'Tus pendientes'});await expect(caja).toHaveCount(1);await expect(caja.getByRole('alert')).toContainText('No se pudieron cargar tus pendientes');
 await page.unroute('**/api/pendientes');await caja.getByRole('button',{name:'Reintentar'}).click();await caja.getByRole('link',{name:/^Ver pagos/}).waitFor();await sinDesborde(page);await page.screenshot({path:info.outputPath('admin-pendientes.png')});
 await caja.getByRole('link',{name:/^Ver pagos/}).click();await expect(page).toHaveURL(/\/admin\/pagos$/);
});
