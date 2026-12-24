const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const path=require('node:path');
const postgres=require('../dist/config/postgres');const jwt=require('jsonwebtoken');const webpush=require('web-push');
// El envío real saldría a Internet: se reemplaza solo esa función.
let enviar=async()=>assert.fail('No debe enviar avisos sin claves');require.cache[require.resolve('web-push')]={exports:{...webpush,sendNotification:(...a)=>enviar(...a)}};
const {databaseSettings}=require('../dist/config/environment');const {academicToday}=require('../dist/utils/periodoVigencia');
require('../dist/config/database');
const mas=(iso,dias)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+dias);return d.toISOString().slice(0,10);};
test('pagos y libreta de la familia, tareas, pendientes y avisos al celular',async t=>{
 const settings=databaseSettings();assert.ok(['localhost','127.0.0.1','::1'].includes(settings.host));
 const name='tareas_test_'+Date.now()+'_'+process.pid;const admin=await postgres.createConnection({...settings,database:undefined});let db,server;
 try{
  await admin.query('CREATE DATABASE '+name);db=postgres.createPool({...settings,database:name});
  await require('./base-temporal.cjs').instalar(db);
  const hoy=academicToday(),manana=mas(hoy,1),ayer=mas(hoy,-1),año=Number(hoy.slice(0,4));
  const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];const mes=MESES[Number(hoy.slice(5,7))-1];
  const dia=['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado'][new Date(hoy+'T00:00:00Z').getUTCDay()];
  const {encryptPassword}=require('../dist/utils/encrypt');const hash=encryptPassword('Synthetic-2026!');
  const [roles]=await db.query('SELECT id,nombre FROM roles');const rol=n=>roles.find(r=>r.nombre===n).id;
  for(const [id,r,nombre] of [[1,'administrador','Admin'],[2,'profesor','Profe'],[3,'profesor','Otro'],[11,'alumno','Ana'],[12,'alumno','Beto'],[21,'apoderado','Rosa'],[22,'apoderado','Luis']])
   await db.query('INSERT INTO usuarios(id,email,password_hash,nombre,apellido,rol_id) VALUES(?,?,?,?,?,?)',[id,'u'+id+'@test.local',hash,nombre,'Prueba',rol(r)]);
  for(const [sql,p] of [
   ['INSERT INTO profesores(id,usuario_id) VALUES(1,2),(2,3)'],
   ["INSERT INTO grados(id,nombre,nivel,orden) VALUES(1,'Primero','Primaria',1),(2,'Segundo','Primaria',2)"],
   ["INSERT INTO periodos_academicos(id,nombre,fecha_inicio,fecha_fin,activo) VALUES(1,'Actual',?,?,1)",[mas(hoy,-60),mas(hoy,60)]],
   ["INSERT INTO cursos(id,nombre,codigo,grado_id) VALUES(1,'Matemática','MAT',1),(2,'Arte','ART',2)"],
   ['INSERT INTO periodo_grados(periodo_academico_id,grado_id) VALUES(1,1),(1,2)'],
   ['INSERT INTO periodo_grado_cursos(id,periodo_academico_id,grado_id,curso_id) VALUES(1,1,1,1),(2,1,2,2)'],
   ['INSERT INTO periodo_grado_curso_profesores(periodo_grado_curso_id,profesor_id) VALUES(1,1),(2,2)'],
   ["INSERT INTO alumnos(id,usuario_id,codigo_alumno) VALUES(1,11,'A1'),(2,12,'A2')"],
   ["INSERT INTO matriculas(id,alumno_id,curso_id,grado_id,periodo_academico_id,estado) VALUES(1,1,1,1,1,'activa'),(2,2,2,2,1,'activa')"],
   ['INSERT INTO apoderados(id,usuario_id) VALUES(1,21),(2,22)'],
   ["INSERT INTO apoderado_alumno(apoderado_id,alumno_id,parentesco) VALUES(1,1,'Madre'),(2,2,'Padre')"],
   ["INSERT INTO evaluaciones(id,periodo_grado_curso_id,nombre,fecha_evaluacion) VALUES(1,1,'Fracciones',?),(2,1,'Examen final',?)",[ayer,mas(hoy,3)]],
   ["INSERT INTO pagos_matricula(alumno_id,periodo_academico_id,monto,estado) VALUES(1,1,100,'pagado')"],
   ["INSERT INTO mensualidades(alumno_id,periodo_academico_id,monto,mes,año,estado) VALUES(1,1,250,?,?,'pendiente'),(1,1,250,?,?,'pendiente')",[mes,año,mes,año+1]],
   ["INSERT INTO libreta_emisiones(id,alumno_id,periodo_academico_id,grado_id,version,solicitud_id,contenido,emitido_por) VALUES(1,1,1,1,1,'solicitud-000000001',?,1),(2,1,1,1,2,'solicitud-000000002',?,1),(3,2,1,2,1,'solicitud-000000003',?,1)",Array(3).fill(JSON.stringify({emitida_en:hoy+'T12:00:00Z'}))]
  ])await db.query(sql,p);
  if(dia!=='Domingo')await db.query("INSERT INTO horarios(curso_id,profesor_id,periodo_academico_id,periodo_grado_curso_id,dia_semana,hora_inicio,hora_fin) VALUES(1,1,1,1,?,'00:00','00:30')",[dia]);
  require.cache[require.resolve('../dist/config/database')].exports.default=db;
  Object.assign(process.env,{NODE_ENV:'test',JWT_SECRET:'tareas-test-secret'});
  const {credentialVersion}=require('../dist/utils/session');const token=(userId,r)=>jwt.sign({userId,rol:r,credentialVersion:credentialVersion(hash,process.env.JWT_SECRET)},process.env.JWT_SECRET);
  const tokens={admin:token(1,'administrador'),profe:token(2,'profesor'),otro:token(3,'profesor'),ana:token(11,'alumno'),beto:token(12,'alumno'),rosa:token(21,'apoderado'),luis:token(22,'apoderado')};
  const app=require('../dist/app').default;server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
  const call=async(quien,route,method='GET',body)=>{const r=await fetch('http://127.0.0.1:'+server.address().port+'/api'+route,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+tokens[quien]},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...(await r.json())};};

  await t.test('la familia ve pagos y la última libreta solo de sus estudiantes',async()=>{
   const d=await call('rosa','/apoderados/me/alumnos/1/resumen');assert.equal(d.status,200);assert.equal(d.data.pago_matricula.estado,'pagado');assert.equal(d.data.mensualidades.length,2);
   assert.deepEqual(d.data.libretas.map(l=>[l.id,l.version]),[[2,2]]);
   assert.equal((await call('rosa','/apoderados/me/alumnos/1/libretas/2')).data.version,2);
   for(const [quien,ruta,code] of [['luis','/apoderados/me/alumnos/1/libretas/2',404],['rosa','/apoderados/me/alumnos/1/libretas/3',404],['rosa','/apoderados/me/alumnos/2/libretas/3',404],['ana','/apoderados/me/alumnos/1/libretas/2',403],['rosa','/alumnos/1/libretas/emisiones/2',403],['luis','/apoderados/me/alumnos/1/resumen',404],['rosa','/mensualidades',403]])assert.equal((await call(quien,ruta)).status,code,quien+ruta);
  });
  await t.test('tarea: valida, solo el profesor del curso, y la ve únicamente esa familia',async()=>{
   for(const body of [{texto:' ',fecha_entrega:manana},{texto:'x'.repeat(501),fecha_entrega:manana},{texto:'a',fecha_entrega:'2026-02-30'},{texto:'a',fecha_entrega:ayer},{texto:'a',fecha_entrega:mas(hoy,61)},{texto:'a',fecha_entrega:manana,avisar:'si'}])assert.equal((await call('profe','/tareas/oferta/1','POST',body)).status,400,JSON.stringify(body).slice(0,60));
   assert.equal((await call('otro','/tareas/oferta/1','POST',{texto:'a',fecha_entrega:manana})).status,404);
   assert.equal((await call('rosa','/tareas/oferta/1','POST',{texto:'a',fecha_entrega:manana})).status,403);
   assert.equal((await call('ana','/tareas/oferta/1')).status,403);
   assert.equal((await call('profe','/tareas/oferta/1','POST',{texto:'Callada',fecha_entrega:manana})).status,201);
   assert.equal((await db.query('SELECT id FROM notificaciones'))[0].length,0);
   const c=await call('profe','/tareas/oferta/1','POST',{texto:'Traer regla',fecha_entrega:manana,avisar:true});assert.equal(c.status,201);
   const [avisos]=await db.query('SELECT usuario_id,titulo,link FROM notificaciones ORDER BY usuario_id');assert.deepEqual(avisos.map(a=>[a.usuario_id,a.link]),[[11,'/dashboard'],[21,'/familia/alumnos']]);assert.equal(avisos[0].titulo,'Tarea de Matemática: Ana Prueba');
   for(const quien of ['ana','rosa']){const m=(await call(quien,'/tareas/mias')).data;assert.deepEqual(m.map(x=>[x.texto,x.alumno,x.fecha_entrega]),[['Callada','Ana',manana],['Traer regla','Ana',manana]]);}
   for(const quien of ['beto','luis'])assert.deepEqual((await call(quien,'/tareas/mias')).data,[]);
   assert.equal((await call('otro','/tareas/oferta/2/'+c.data.id,'DELETE')).status,404);
   assert.equal((await call('profe','/tareas/oferta/1/'+c.data.id,'DELETE')).status,200);
   assert.equal((await call('profe','/tareas/oferta/1')).data.length,1);
   await db.query('UPDATE tareas_curso SET fecha_entrega=?',[ayer]);assert.deepEqual((await call('ana','/tareas/mias')).data,[]);
  });
  await t.test('pendientes: cada rol ve lo suyo y desaparece al resolverse',async()=>{
   const ids=async quien=>(await call(quien,'/pendientes')).data.map(p=>p.id);
   const clase=dia==='Domingo'?[]:['asistencia-1'];
   assert.deepEqual(await ids('profe'),[...clase,'notas-1']);assert.deepEqual(await ids('otro'),[]);
   if(clase.length){
    await db.query("INSERT INTO eventos_calendario(titulo,fecha,tipo,creado_por_usuario_id) VALUES('Feriado',?,'feriado',1)",[hoy]);assert.deepEqual(await ids('profe'),['notas-1']);await db.query('DELETE FROM eventos_calendario');
    await db.query("INSERT INTO asistencias(alumno_id,curso_id,periodo_grado_curso_id,fecha,estado) VALUES(1,1,1,?,'presente')",[hoy]);
   }
   await db.query('INSERT INTO calificaciones(alumno_id,curso_id,periodo_academico_id,periodo_grado_curso_id,evaluacion_id,nota) VALUES(1,1,1,1,1,15)');assert.deepEqual(await ids('profe'),[]);
   const rosa=(await call('rosa','/pendientes')).data;assert.deepEqual(rosa.map(p=>p.id),['evaluacion-2-1','pagos-1-1']);assert.equal(rosa[1].titulo,'1 pago pendiente de Ana');assert.equal(rosa[1].detalle,'Total: S/ 250.00');
   assert.deepEqual(await ids('ana'),['evaluacion-2-1','pagos-1-1']);assert.deepEqual(await ids('luis'),[]);
   assert.deepEqual(await ids('admin'),[]);
   await db.query("UPDATE mensualidades SET estado='vencido' WHERE año=?",[año]);await db.query('UPDATE notificaciones SET respuesta_pendiente=1 WHERE usuario_id=21');
   assert.deepEqual(await ids('admin'),['respuestas','pagos']);
   await db.query("UPDATE mensualidades SET estado='pagado' WHERE año=?",[año]);assert.deepEqual(await ids('rosa'),['evaluacion-2-1']);
  });
  await t.test('avisos al celular: apagados sin claves, solo servicios conocidos, sin datos del alumno',async()=>{
   const equipo=n=>({endpoint:'https://fcm.googleapis.com/fcm/send/'+n,keys:{p256dh:webpush.generateVAPIDKeys().publicKey,auth:'AAAAAAAAAAAAAAAAAAAAAA'}});
   assert.equal((await call('rosa','/notificaciones/push')).data.clave,null);assert.equal((await call('rosa','/notificaciones/push','POST',equipo('a'))).status,409);
   const claves=webpush.generateVAPIDKeys();Object.assign(process.env,{VAPID_PUBLIC_KEY:claves.publicKey,VAPID_PRIVATE_KEY:claves.privateKey,VAPID_SUBJECT:'https://colegio.example.test'});
   assert.equal((await call('ana','/notificaciones/push')).data.clave,claves.publicKey);
   for(const endpoint of ['http://fcm.googleapis.com/x','https://127.0.0.1/x','https://fcm.googleapis.com.evil.test/x','https://fcm.googleapis.com:8443/x','https://evilpush.apple.com.test/x',7])assert.equal((await call('rosa','/notificaciones/push','POST',{...equipo('a'),endpoint})).status,400,String(endpoint));
   for(const keys of [undefined,{p256dh:'corta',auth:'corta'}])assert.equal((await call('rosa','/notificaciones/push','POST',{...equipo('a'),keys})).status,400);
   assert.equal((await call('ana','/notificaciones/push','POST',equipo('a'))).status,201);assert.equal((await call('rosa','/notificaciones/push','POST',equipo('a'))).status,201);
   const [filas]=await db.query('SELECT usuario_id FROM push_suscripciones');assert.deepEqual(filas.map(f=>f.usuario_id),[21]);
   const enviados=[];let falla;
   enviar=async(s,carga)=>{enviados.push([s.endpoint,carga]);if(falla)throw Object.assign(Error('x'),{statusCode:falla});};
   const espera=async cond=>{for(let i=0;i<100&&!(await cond());i++)await new Promise(r=>setTimeout(r,20));assert.ok(await cond());};
   try{
    assert.equal((await call('profe','/tareas/oferta/1','POST',{texto:'Traer regla',fecha_entrega:manana,avisar:true})).status,201);await espera(()=>enviados.length===1);
    assert.deepEqual(JSON.parse(enviados[0][1]),{link:'/familia/alumnos'});assert.doesNotMatch(enviados[0][1],/Ana|regla/);
    falla=500;const una=await call('admin','/notificaciones','POST',{titulo:'Hola',mensaje:'Reunión',usuario_id:21});assert.equal(una.status,201);await espera(()=>enviados.length===2);
    assert.equal((await db.query('SELECT id FROM push_suscripciones'))[0].length,1);
    falla=410;assert.equal((await call('admin','/notificaciones/masiva','POST',{titulo:'Hola',mensaje:'Reunión',rol_ids:[rol('apoderado')]})).status,201);await espera(async()=>!(await db.query('SELECT id FROM push_suscripciones'))[0].length);
   }finally{for(const k of ['VAPID_PUBLIC_KEY','VAPID_PRIVATE_KEY','VAPID_SUBJECT'])delete process.env[k];}
   assert.throws(()=>require('../dist/config/environment').applicationSettings({VAPID_PUBLIC_KEY:'x'}),/VAPID/);
  });
  await t.test('la migración deja las mismas tablas que una instalación nueva',async()=>{
   const columnas=async()=>JSON.stringify((await db.query("SELECT table_name,column_name,data_type,is_nullable FROM information_schema.columns WHERE table_name IN ('tareas_curso','push_suscripciones') ORDER BY 1,2"))[0]);
   const antes=await columnas();await db.query('DROP TABLE tareas_curso,push_suscripciones');
   await db.query(await fs.readFile(path.resolve(__dirname,'../../database/migrations/20261224_tareas_y_avisos.sql'),'utf8'));assert.equal(await columnas(),antes);
   const [rls]=await db.query("SELECT relrowsecurity r FROM pg_class WHERE relname IN ('tareas_curso','push_suscripciones')");assert.deepEqual(rls.map(x=>x.r),[1,1]);
  });
 }finally{if(server)await new Promise(r=>server.close(r));if(db)await db.end();await admin.query('DROP DATABASE IF EXISTS '+name+' WITH (FORCE)');await admin.end();}
});
