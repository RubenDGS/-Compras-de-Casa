const origin='https://rubendgs.github.io';
const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, PATCH, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export default {async fetch(request,env){
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 const u=new URL(request.url),list=u.searchParams.get('list');
 try{
 if(!list){await env.DB.prepare('SELECT 1').first();return json({estado:'OK',aplicacao:'Compras de Casa',base_de_dados:'Ligada',versao:82});}
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(list))return json({erro:'Lista inválida'},400);
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS compras_items_v2 (id TEXT PRIMARY KEY, list_id TEXT NOT NULL, name TEXT NOT NULL, quantity TEXT NOT NULL, bought INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)').run();
 await env.DB.prepare('CREATE INDEX IF NOT EXISTS compras_items_v2_list ON compras_items_v2(list_id,created)').run();
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS compras_custom_v1 (id TEXT PRIMARY KEY, list_id TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, format TEXT NOT NULL)').run();
 const method=request.method;
 if(['POST','PATCH','DELETE'].includes(method)&&request.headers.get('Content-Type')?.includes('application/json')){const b=await request.clone().json();if(b.kind==='custom'){if(method==='DELETE'){await env.DB.prepare('DELETE FROM compras_custom_v1 WHERE list_id=? AND id=?').bind(list,b.id).run();return json({ok:true});}const name=String(b.name||'').trim(),category=String(b.category||'').trim(),format=String(b.format||'').trim();if(!name||name.length>150||!category||category.length>100||format.length>45)return json({erro:'Produto inválido'},400);if(method==='POST'){await env.DB.prepare('INSERT INTO compras_custom_v1 VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),list,name,category,format).run();}else{await env.DB.prepare('UPDATE compras_custom_v1 SET name=?,category=?,format=? WHERE list_id=? AND id=?').bind(name,category,format,list,b.id).run();}return json({ok:true});}if(method==='PATCH'&&[1,-1].includes(b.delta)&&typeof b.id==='string'){await env.DB.prepare('UPDATE compras_items_v2 SET quantity=CAST(MAX(1,MIN(999999,CAST(quantity AS INTEGER)+?)) AS TEXT) WHERE list_id=? AND id=?').bind(b.delta,list,b.id).run();return json({ok:true});}}

 if(method==='GET'){const {results}=await env.DB.prepare('SELECT id,name,quantity,bought FROM compras_items_v2 WHERE list_id=? ORDER BY created,id').bind(list).all();const custom=await env.DB.prepare('SELECT id,name,category,format FROM compras_custom_v1 WHERE list_id=? ORDER BY name').bind(list).all();return json({items:results,custom:custom.results});}
 if(method==='POST'){const b=await request.json();const name=typeof b.name==='string'?b.name.trim():'';const quantity=typeof b.quantity==='string'?b.quantity.trim():'';if(!name||name.length>200||quantity.length>40)return json({erro:'Produto inválido'},400);const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO compras_items_v2 (id,list_id,name,quantity,created) VALUES (?,?,?,?,?)').bind(id,list,name,quantity||'1',Date.now()).run();return json({id},201);}
 if(method==='PATCH'){const b=await request.json();if(typeof b.id!=='string'||(typeof b.bought!=='boolean'&&!(typeof b.quantity==='string'&&/^[1-9][0-9]{0,5}$/.test(b.quantity))))return json({erro:'Dados inválidos'},400);if(typeof b.quantity==='string'&&/^[1-9][0-9]{0,5}$/.test(b.quantity)){await env.DB.prepare('UPDATE compras_items_v2 SET quantity=? WHERE list_id=? AND id=?').bind(b.quantity,list,b.id).run();return json({ok:true});}await env.DB.prepare('UPDATE compras_items_v2 SET bought=? WHERE list_id=? AND id=?').bind(b.bought?1:0,list,b.id).run();return json({ok:true});}
 if(method==='DELETE'){const id=u.searchParams.get('id');if(!id)return json({erro:'Falta identificador'},400);await env.DB.prepare('DELETE FROM compras_items_v2 WHERE list_id=? AND id=?').bind(list,id).run();return json({ok:true});}
 return json({erro:'Método não permitido'},405);
 }catch(e){console.error(e.message);return json({erro:'Falha na base de dados ou pedido inválido'},500);}
}};
