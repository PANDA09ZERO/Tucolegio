const {test}=require('node:test');const assert=require('node:assert/strict');
const postgres=require('../dist/config/postgres');const jwt=require('jsonwebtoken');
const {databaseSettings}=require('../dist/config/environment');const {academicToday}=require('../dist/utils/periodoVigencia');
require('../dist/config/database');
test('recibos: numeración, permisos, anulación y avisos',async t=>{
 const settings=databaseSettings();assert.ok(['localhost','127.0.0.1','::1'].includes(settings.host));
 const name='recibos_test_'+Date.now()+'_'+process.pid;const admin=await postgres.createConnection({...settings,database:undefined});let db,server;
 try{
  await admin.query('CREATE DATABASE '+name);db=postgres.createPool({...settings,database:name});
  await require('./base-temporal.cjs').instalar(db);
  const hash=require('../dist/utils/encrypt').encryptPassword('Synthetic-2026!');
  const [roles]=await db.query('SELECT id,nombre FROM roles');const rol=n=>roles.find(r=>r.nombre===n).id;
  for(const [id,r,nombre] of [[1,'administrador','Admin'],[2,'profesor','Profe'],[3,'profesor','Otro'],[11,'alumno','Ana'],[12,'alumno','Beto'],[21,'apoderado','Rosa'],[22,'apoderado','Luis']])
   await db.query('INSERT INTO usuarios(id,email,password_hash,nombre,apellido,rol_id) VALUES(?,?,?,?,?,?)',[id,'u'+id+'@test.local',hash,nombre,'Prueba',rol(r)]);
  for(const sql of ['INSERT INTO profesores(id,usuario_id) VALUES(1,2),(2,3)',"INSERT INTO grados(id,nombre,nivel) VALUES(1,'Quinto','Primaria')",
   "INSERT INTO periodos_academicos(id,nombre,fecha_inicio,fecha_fin,activo) VALUES(1,'Año 2026','2026-01-01','2026-12-31',1)",
   "INSERT INTO alumnos(id,usuario_id,codigo_alumno) VALUES(1,11,'A1'),(2,12,'A2')","INSERT INTO matriculas(id,alumno_id,grado_id,periodo_academico_id,estado) VALUES(1,1,1,1,'activa')",
   'INSERT INTO apoderados(id,usuario_id) VALUES(1,21),(2,22)',"INSERT INTO apoderado_alumno(apoderado_id,alumno_id,parentesco) VALUES(1,1,'Madre'),(2,2,'Padre')",
   "INSERT INTO mensualidades(id,alumno_id,periodo_academico_id,monto,mes,año,estado,fecha_pago) VALUES(1,1,1,250,'Marzo',2026,'pagado','2026-03-05'),(2,1,1,250,'Abril',2026,'vencido',NULL)"])await db.query(sql);
  require.cache[require.resolve('../dist/config/database')].exports.default=db;Object.assign(process.env,{NODE_ENV:'test',JWT_SECRET:'recibos-test-secret'});
  const {credentialVersion}=require('../dist/utils/session');const token=(userId,r)=>jwt.sign({userId,rol:r,credentialVersion:credentialVersion(hash,process.env.JWT_SECRET)},process.env.JWT_SECRET);
  const tokens={admin:token(1,'administrador'),profe:token(2,'profesor'),otro:token(3,'profesor'),ana:token(11,'alumno'),beto:token(12,'alumno'),rosa:token(21,'apoderado'),luis:token(22,'apoderado')};
  const app=require('../dist/app').default;server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
  const call=async(quien,route,method='GET',body)=>{const r=await fetch('http://127.0.0.1:'+server.address().port+'/api'+route,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+tokens[quien]},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...(await r.json())};};
  const año=academicToday().slice(0,4),pagado={estado:'pagado',fecha_pago:'2026-04-07',forma_pago:'Yape',operacion:'123'};
  const avisos=async()=>(await db.query('SELECT usuario_id,mensaje,link FROM notificaciones ORDER BY id'))[0];
  let id;
  await t.test('registrar el pago crea el recibo con sus datos y avisa solo al apoderado',async()=>{
   assert.equal((await call('admin','/mensualidades/2','PUT',{...pagado,forma_pago:'Trueque'})).status,400);
   assert.equal((await call('admin','/mensualidades/2','PUT',{...pagado,operacion:'x'.repeat(41)})).status,400);
   const r=await call('admin','/mensualidades/2','PUT',pagado);assert.equal(r.status,200,r.message);assert.equal(r.data.avisados,1);id=r.data.recibo_id;
   const {data}=await call('admin','/recibos/'+id);
   assert.deepEqual([data.numero,data.persona,data.persona_detalle,data.pagador,data.concepto,Number(data.monto),data.fecha_pago,data.forma_pago,data.operacion,data.registrado_por_nombre,data.anulado_en],[año+'-00001','Ana Prueba','Quinto de primaria, código A1','Rosa Prueba, madre','Mensualidad de abril de 2026',250,'2026-04-07','Yape','123','Admin Prueba',null]);
   assert.deepEqual((await avisos()).map(a=>[a.usuario_id,a.mensaje,a.link]),[[21,`Ana Prueba: Mensualidad de abril de 2026, S/ 250.00. Ya tienes tu recibo ${año}-00001.`,`/alumnos/1?vista=pagos&periodo_id=1&recibo=${id}`]]);
  });
  await t.test('cada persona abre solo los suyos',async()=>{
   const s=await call('admin','/sueldos','POST',{profesor_id:1,mes:'Abril',año:2026,monto:900,forma_pago:'Transferencia'});assert.equal(s.status,201,s.message);
   assert.equal((await call('admin','/recibos/'+s.data.recibo_id)).data.numero,`P-${año}-00001`);
   for(const [quien,recibo,code] of [['rosa',id,200],['ana',id,200],['luis',id,404],['beto',id,404],['profe',id,404],['profe',s.data.recibo_id,200],['otro',s.data.recibo_id,404],['rosa',s.data.recibo_id,404],['ana',s.data.recibo_id,404]])assert.equal((await call(quien,'/recibos/'+recibo)).status,code,quien);
   for(const quien of ['rosa','ana','profe']){assert.equal((await call(quien,'/recibos/anulados?tipo=mensualidad')).status,403);assert.equal((await call(quien,`/recibos/${id}/anular`,'POST',{motivo:'Otro'})).status,403);}
   assert.deepEqual((await call('profe','/recibos/mis-pagos')).data.map(p=>[p.mes,p.recibo_id]),[['Abril',s.data.recibo_id]]);assert.deepEqual((await call('otro','/recibos/mis-pagos')).data,[]);
   assert.equal((await call('rosa','/recibos/mis-pagos')).status,403);
   const d=(await call('rosa','/apoderados/me/alumnos/1/resumen')).data.mensualidades;assert.deepEqual(d.map(m=>m.recibo_id),[null,id]);
  });
  await t.test('un pago anterior recibe su recibo sin avisar como si fuera nuevo',async()=>{
   const antes=(await avisos()).length;const r=await call('admin','/mensualidades/1','PUT',{...pagado,fecha_pago:'2026-03-05',pagador:'Tía Marta'});assert.equal(r.status,200);assert.equal(r.data.avisados,0);
   const {data}=await call('admin','/recibos/'+r.data.recibo_id);assert.deepEqual([data.numero,data.pagador],[año+'-00002','Tía Marta']);assert.equal((await avisos()).length,antes);
  });
  await t.test('se encuentra por número y se anula una sola vez, con motivo',async()=>{
   assert.deepEqual((await call('admin','/mensualidades?search='+año+'-00001')).data.map(m=>m.id),[2]);
   assert.equal((await call('admin',`/recibos/${id}/anular`,'POST',{})).status,400);
   const dos=await Promise.all([1,2].map(()=>call('admin',`/recibos/${id}/anular`,'POST',{motivo:'Monto equivocado'})));assert.deepEqual(dos.map(r=>r.status).sort(),[200,409]);
   const pago=(await call('admin','/mensualidades/2')).data;assert.deepEqual([pago.estado,pago.fecha_pago,pago.recibo_id],['pendiente',null,null]);
   const lista=await call('admin','/recibos/anulados?tipo=mensualidad&search=ana');assert.deepEqual(lista.data.map(r=>[r.id,r.anulado_motivo,r.anulado_por_nombre]),[[id,'Monto equivocado','Admin Prueba']]);
   const nuevo=await call('admin','/mensualidades/2','PUT',pagado);assert.equal((await call('admin','/recibos/'+nuevo.data.recibo_id)).data.numero,año+'-00003');
   assert.equal((await call('admin',`/recibos/${id}/anular`,'POST',{motivo:'Otro'})).status,409);assert.equal((await call('admin','/mensualidades/2')).data.estado,'pagado');
  });
  await t.test('pagos a la vez: números seguidos, sin repetir',async()=>{
   const meses=['Mayo','Junio','Julio','Agosto','Septiembre'];
   const r=await Promise.all(meses.map(mes=>call('admin','/mensualidades','POST',{alumno_id:1,periodo_academico_id:1,mes,año:2026,monto:250,...pagado})));assert.ok(r.every(x=>x.status===201));
   const [n]=await db.query('SELECT correlativo FROM recibos WHERE serie=? ORDER BY correlativo',[año]);assert.deepEqual(n.map(x=>x.correlativo),[1,2,3,4,5,6,7,8]);
  });
 }finally{if(server)await new Promise(r=>server.close(r));if(db)await db.end();await admin.query('DROP DATABASE IF EXISTS '+name+' WITH (FORCE)');await admin.end();}
});
