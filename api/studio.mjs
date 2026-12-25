import {neon} from '@neondatabase/serverless'
import {readFileSync} from 'node:fs'
import {scryptSync,randomBytes,createHash,timingSafeEqual} from 'node:crypto'

const digest = value => createHash('sha256').update(value).digest('hex')
const cookie = '__Host-studio'
const login = `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Sankofa · Owner sign in</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eef3fb;color:#16294a;font:16px/1.55 system-ui;display:grid;place-items:center;min-height:100svh;padding:20px}main{width:min(100%,440px);padding:clamp(22px,6vw,44px);background:white;border-radius:24px;box-shadow:0 20px 70px #14366b15}strong{color:#1347d7;letter-spacing:3px}h1{margin:22px 0 0;line-height:1.1}input,button{display:block;width:100%;font:inherit;padding:13px;border-radius:10px;border:1px solid #99aac2;margin:5px 0 19px}button{background:#1347d7;color:white;font-weight:700;border:0;cursor:pointer}p{color:#516582}</style>
<main><strong>SANKOFA</strong><h1>LinkedIn Studio</h1><p>Sign in to your private post library.</p><form method=post action="/api/login"><label>Email<input type=email autocomplete=username name=email required></label><label>Password<input type=password autocomplete=current-password name=password required></label><button>Sign in</button></form></main></html>`
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 const html=(status,body)=>res.status(status).setHeader('Content-Type','text/html; charset=utf-8').end(body)
 const route=req.query.action ? '/api/'+req.query.action : req.url.split('?')[0]
 const post=req.method==='POST'
 if(post && req.headers.origin!=='https://'+req.headers.host)return res.status(403).end()
 if(!post && req.method!=='GET')return res.status(405).end()
 const redirect=()=>res.status(303).setHeader('Location','/').end()
 const key=req.cookies[cookie]
 const setSession=(val,seconds)=>res.setHeader('Set-Cookie',cookie+'='+val+'; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age='+seconds)
 const [DATABASE_URL,OWNER_EMAIL,OWNER_HASH]=['DATABASE_URL','OWNER_EMAIL','OWNER_HASH'].map(k=>process.env[k]?.trim())
 if(!DATABASE_URL||!OWNER_EMAIL||OWNER_HASH?.length!==128)return res.status(503).end()
 try{
  const sql=neon(DATABASE_URL)
  if(post&&route==='/api/login'){
   const {email,password}=req.body||{}
   const ip=digest(req.headers['x-vercel-forwarded-for']||req.socket.remoteAddress||'unknown')
   const [limit]=await sql`INSERT INTO attempts(ip,slot,n) VALUES(${ip},floor(extract(epoch from now())/600),1) ON CONFLICT(ip) DO UPDATE SET n=CASE WHEN attempts.slot=excluded.slot THEN attempts.n+1 ELSE 1 END,slot=excluded.slot RETURNING n`
   if(limit.n>10)return html(429,'Too many attempts. Try again in ten minutes.')
   if(typeof password!=='string'||password.length>256||!timingSafeEqual(scryptSync(password,'studio-owner-v1',64),Buffer.from(OWNER_HASH,'hex'))||email?.toLowerCase()!==OWNER_EMAIL)return html(401,login.replace('Sign in to your private post library.','Check your email and password.'))
   const token=randomBytes(32).toString('hex')
   await sql`DELETE FROM sessions WHERE expires < now()`
   await sql`INSERT INTO sessions VALUES(${digest(token)},now()+interval '8 hours')`
   setSession(token,28800)
   return redirect()
  }
  const authorized=key&&/^[a-f0-9]{64}$/.test(key)&&(await sql`SELECT 1 FROM sessions WHERE id=${digest(key)} AND expires>now()`).length
  if(!authorized)return route==='/api/drafts'?res.status(401).end():html(200,login)
  if(post&&route==='/api/logout'){
   await sql`DELETE FROM sessions WHERE id=${digest(key)}`
   setSession('',0)
   return redirect()
  }
  if(route==='/api/drafts'){
   if(!post){
    const [snapshot]=await sql`SELECT payload FROM library WHERE id=1`
    return res.json({...snapshot.payload,rows:await sql`SELECT * FROM edits`})
   }
   const {id,rev,data}=req.body||{}
   if(!Number.isInteger(id)||id<0||id>=9||!Number.isSafeInteger(rev)||rev<0||!Array.isArray(data)||data.length!==5||data.some(x=>typeof x!=='string')||JSON.stringify(data).length>18000||!['Draft','Ready','Published'].includes(data[2])||data.slice(3).some(x=>!/^\d{0,12}$/.test(x)))return res.status(400).end()
   const body=JSON.stringify(data)
   const rows=rev?await sql`UPDATE edits SET rev=rev+1,body=${body}::jsonb WHERE id=${id} AND rev=${rev} RETURNING rev`:await sql`INSERT INTO edits VALUES(${id},1,${body}::jsonb) ON CONFLICT DO NOTHING RETURNING rev`
   return res.status(rows.length?204:409).end()
  }
  return html(200,readFileSync('studio.html','utf8'))
 }catch{return res.status(503).end('Studio unavailable. Please retry.')}
}
