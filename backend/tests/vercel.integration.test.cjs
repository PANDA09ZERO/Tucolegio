// Arranca la entrada de Vercel (api/index.js) en modo producción: sin disco propio y con las variables que da Vercel.
const {test}=require('node:test');const assert=require('node:assert/strict');
const {databaseSettings}=require('../dist/config/environment');const postgres=require('../dist/config/postgres');
test('Vercel: acceso, documentos en la base y revisión diaria de alertas',async()=>{
 const settings=databaseSettings();assert.ok(['localhost','127.0.0.1','::1'].includes(settings.host));
 const name='vercel_test_'+Date.now()+'_'+process.pid;const admin=await postgres.createConnection({...settings,database:undefined});let db,server;
 try{
  await admin.query('CREATE DATABASE '+name);db=postgres.createPool({...settings,database:name});await require('./base-temporal.cjs').instalar(db);
  const {encryptPassword}=require('../dist/utils/encrypt');
  await db.query("INSERT INTO usuarios(id,email,password_hash,nombre,apellido,rol_id) SELECT 1,'u1@test.local',?,'Admin','Prueba',id FROM roles WHERE nombre='administrador'",[encryptPassword('Synthetic-2026!')]);
  const dist=require.resolve('../dist/config/database').replace(/config.database\.js$/,'');
  for(const k of Object.keys(require.cache))if(k.startsWith(dist))delete require.cache[k];
  // `postgres` no puede ser el usuario en producción: se crea uno para la prueba.
  await admin.query("DO $$ BEGIN CREATE ROLE vercel_prueba LOGIN SUPERUSER PASSWORD 'prueba'; EXCEPTION WHEN duplicate_object THEN NULL; END $$");
  Object.assign(process.env,{NODE_ENV:'production',VERCEL:'1',VERCEL_URL:'colegio-abc.vercel.app',VERCEL_PROJECT_PRODUCTION_URL:'colegio.vercel.app',DB_NAME:name,DB_HOST:settings.host,DB_PORT:String(settings.port),DB_USER:'vercel_prueba',DB_PASSWORD:'prueba',DB_SSL:'false',JWT_SECRET:'a1'.repeat(30),CRON_SECRET:'c'.repeat(32)});
  delete process.env.CORS_ORIGINS;delete process.env.UPLOAD_DIRECTORY;delete process.env.TRUST_PROXY;
  const app=require('../../api/index.js');server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/api';const origin='https://colegio.vercel.app';
  assert.equal((await fetch(base+'/ready')).status,200);
  const entrar=o=>fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json',Origin:o},body:JSON.stringify({email:'u1@test.local',password:'Synthetic-2026!'})});
  assert.equal((await entrar('https://otro.example')).status,403);
  const login=await entrar(origin);assert.equal(login.status,200);const Authorization='Bearer '+(await login.json()).data.token;
  const contenido=Buffer.from('%PDF-1.4 prueba \x00\xff','latin1');const form=new FormData();form.set('titulo','Reglamento');form.set('archivo',new Blob([contenido],{type:'application/pdf'}),'r.pdf');
  const subida=await fetch(base+'/documentos/upload',{method:'POST',headers:{Authorization},body:form});assert.equal(subida.status,201,await subida.clone().text());
  const {data}=await subida.json();const bajada=await fetch(base.replace('/api','')+data.archivo_url,{headers:{Authorization}});
  assert.equal(bajada.status,200);assert.match(bajada.headers.get('content-disposition'),/Reglamento\.pdf/);assert.ok(Buffer.from(await bajada.arrayBuffer()).equals(contenido));
  assert.equal((await fetch(base+'/cron/alertas')).status,401);
  assert.equal((await fetch(base+'/cron/alertas',{headers:{Authorization:'Bearer '+'c'.repeat(32)}})).status,200);
 }finally{
  if(server)await new Promise(r=>server.close(r));await require('../dist/config/database').default.end();if(db)await db.end();
  await admin.query('DROP DATABASE IF EXISTS '+name+' WITH (FORCE)');await admin.query('DROP ROLE IF EXISTS vercel_prueba');await admin.end();
 }
});
