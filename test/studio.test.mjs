import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/studio.mjs'
import fs from 'node:fs'
test('editor parses and does not bundle private data',()=>{
 const html=fs.readFileSync('studio.html','utf8')
 new Function(html.split('<script>')[1].split('</script>')[0])
 assert.doesNotMatch(html,/const posts=|const tasks=|@gmail|oai-authenticated/i)
})
test('anonymous and cross-site requests cannot access drafts',async()=>{
 Object.assign(process.env,{DATABASE_URL:'postgresql://user:pass@example.org/db',OWNER_EMAIL:'owner@example.org',OWNER_HASH:'0'.repeat(128)})
 for(const [method,expected] of [['GET',401],['POST',403]]){
 const res={setHeader(){return this},status(n){this.code=n;return this},end(){}}
 await handler({url:'/api/drafts',query:{},cookies:{},headers:{host:'example.org',origin:'https://other.example.org'},method},res)
 assert.equal(res.code,expected)
 }
})
