import {env} from 'cloudflare:workers'
import {validRequest} from '../../../lib/decision-preview.mjs'
import {routeTicket} from '../../../lib/route-ticket.mjs'

async function handle(req:Request){
 const session=req.headers.get('cookie')?.match(/(?:^|; *)kelvin=([a-f0-9-]{36})(?:;|$)/)?.[1] || crypto.randomUUID()
 const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store','Set-Cookie':'kelvin='+session+'; Path=/; SameSite=Strict; HttpOnly; Max-Age=86400'+(req.url.startsWith('https:')?'; Secure':'')}})
 const db=env.DB!
 try{
 if(req.method==='GET'){
 const rows=await db.prepare('SELECT id,message,level,owner,reply,status,ref,routing FROM cases WHERE session=? ORDER BY created DESC LIMIT 100').bind(session).all()
 return json(rows.results.map(row=>({...row,routing:row.routing?JSON.parse(String(row.routing)):undefined})))
 }
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Please use JSON.'},415)
 if(Number(req.headers.get('content-length'))>16000)return json({error:'Request too large.'},413)
 const reader=req.body?.getReader()
 if(!reader)return json({error:'Message required.'},400)
 const bytes=new Uint8Array(16000)
 let size=0
 while(true){
   const {value,done}=await reader.read()
   if(done)break
   if(size+value.length>bytes.length){
     void reader.cancel()
     return json({error:'Request too large.'},413)
   }
   bytes.set(value,size)
   size+=value.length
 }
 let body
 try{body=JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)))}
 catch{return json({error:'Invalid JSON.'},400)}
 if(req.method==='PATCH'){
 if(typeof body?.id!=='string'||!/^K-[0-9A-F]{8}$/.test(body.id)||Object.keys(body).length!==1)return json({error:'Ticket ID required.'},400)
 const row=await db.prepare("UPDATE cases SET status='Resolved' WHERE session=? AND id=? RETURNING id,message,level,owner,reply,status").bind(session,body.id).first()
 return row?json(row):json({error:'Ticket unavailable.'},404)
 }
 if(!validRequest(body))return json({error:'Use the local encoder. Only routing codes and approved context words are accepted.'},400)
 const ref=body.sample===null?null:'demo-'+body.sample
 const count=ref?await db.prepare('SELECT count(*) AS n FROM cases WHERE session=? AND ref=?').bind(session,ref).first<number>('n'):0
 let key=(env as {GEMINI_API_KEY?:string}).GEMINI_API_KEY
 if(body.context&&key){
  const reserved=await db.prepare(`INSERT INTO quota (id,minute,used) VALUES (1,?,1)
   ON CONFLICT(id) DO UPDATE SET minute=excluded.minute,
   used=CASE WHEN quota.minute<excluded.minute THEN 1 ELSE quota.used+1 END
   WHERE quota.minute<excluded.minute OR quota.used<40 RETURNING used`)
   .bind(Math.floor(Date.now()/60000)).first()
  if(!reserved)key=undefined
 }
 const result=await routeTicket(body,count??0,key)
 const ticket={id:'K-'+crypto.randomUUID().slice(0,8).toUpperCase(),...result,ref}
 await db.batch([db.prepare('DELETE FROM cases WHERE created < ?').bind(Date.now()-86400000),
 db.prepare('INSERT INTO cases (session,created,id,message,level,owner,reply,status,ref,routing) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(session,Date.now(),ticket.id,ticket.message,ticket.level,ticket.owner,ticket.reply,ticket.status,ref,JSON.stringify(result.routing))])
 return json(ticket,201)
 }catch{return json({error:'The demo queue is unavailable. Please try again.'},503)}
}
export const GET=handle
export const POST=handle
export const PATCH=handle
