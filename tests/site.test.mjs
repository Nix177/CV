import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { parse, elements, attr, text } from "../tools/html.mjs"
import { analyzeBatch } from "../tools/news-analysis.mjs"
import { allowAI } from "../lib/guard.js"
import { canonicalUrl, dedupe } from "../tools/rss-utils.mjs"

const read = path => readFileSync(path,"utf8")
const website = "https://www.nicolastuor.ch"
const sitemap = read("public/sitemap.xml")
const files = readdirSync("public").filter(f=>f.endsWith(".html"))

test("Every public page has a single title, navigation, canonical URL, description and valid local links", () => {
  for (const name of files) {
    const source = read("public/"+name)
    const path = name==="index.html" ? "/" : "/"+name.replace(/\.html$/,"")
    const nodes = [...elements(parse(source))]
    for (const tag of ["main","h1","title"]) assert.equal(nodes.filter(n=>n.tagName===tag).length,1,name+" "+tag)
    assert.equal(nodes.filter(n=>attr(n,"id")==="nt-global-nav").length,1,name)
    assert.equal(nodes.filter(n=>attr(n,"name")==="description").length,1,name)
    assert.deepEqual(nodes.filter(n=>attr(n,"rel")==="canonical").map(n=>attr(n,"href")),[website+path])
    assert.ok(sitemap.includes("<loc>"+website+path+"</loc>"))
    for(const n of nodes) {
      const link = attr(n,"href") || attr(n,"src")
      if (!link?.startsWith("/") || link.startsWith("/_vercel")) continue
      const url = decodeURIComponent(new URL(link,website).pathname)
      if(url==="/voice-assistant") continue
      assert.ok(existsSync("public"+url) || existsSync("public"+url+".html"), name+" "+url)
    }
    assert.doesNotMatch(source,/ff-feedback|trigger-news|check-news|feedback\.js/)
  }
})

test("CV, PDF and retrieval sources reflect the current role without publishing personal numbers",()=>{
  for(const suffix of ["","-de","-en"]){
    const cv=text(parse(read("public/cv"+suffix+".html")))
    assert.match(cv,/Fachspezialist KI/)
    assert.match(cv,/HIS/)
    assert.match(cv,/Bourg/)
    assert.match(cv,/Fribourg|Freiburg/)
    assert.match(cv,/BNF/)
    assert.match(cv,/11\.2025/)
    assert.match(cv,/04\.2026/)
    assert.doesNotMatch(cv,/\+41\s*7\d/)
    const pdf=readFileSync("public/assets/cv/cv"+(suffix||"-fr")+".pdf")
    assert.equal(pdf.subarray(0,4).toString(),"%PDF")
    assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length,1)
  }
  assert.deepEqual(readFileSync("public/assets/cv/cv-fr.pdf"),readFileSync("public/CV_Nicolas_Tuor.pdf"))
  assert.match(read("public/cv-text.txt"),/octobre 2026.*Fachspezialist KI chez HIS/)
  for (const name of ["ff-feedback","trigger-news","news","cv"]) assert.ok(!existsSync("api/"+name+".js"))
  assert.ok(!existsSync("data/ff-feedback") || readdirSync("data/ff-feedback").length===0)
})

test("AI requests require valid same-site JSON and have a bounded rate",()=>{
  const headers={origin:website,"content-type":"application/json"}
  function run(params) {
    const req={method:"POST",headers,body:{},...params}
    const res={ setHeader(){},status(code){this.code=code;return this},json(){} }
    return allowAI(req,res,{bytes:64,limit:2}) ? 200 : res.code
  }
  assert.equal(run({method:"GET"}),405)
  assert.equal(run({headers:{...headers,origin:"https://example.org"}}),403)
  assert.equal(run({headers:{origin:website}}),415)
  assert.equal(run({body:{q:"x".repeat(100)}}),413)
  assert.equal(run({body:[]}),400)
  assert.equal(run({}),200)
  assert.equal(run({}),200)
  assert.equal(run({}),429)
})

test("News analysis accepts complete bilingual records in any order and rejects a missing translation", async()=>{
  const weights = {research:35,policy:35,institution:15,impact:15}
  const article = {title:"example",snippet:"source"}
  const output = [1,0].map(id=>({id,summary_fr:"Une étude sur les écoles",summary_en:"A study of schools",tags:[],reason:"Éducation",breakdown:{research:100,policy:0,institution:0,impact:0}}))
  const request = async (_,options) => {
    const body = JSON.parse(options.body)
    assert.equal(body.input[0].content[0].type,"input_text")
    assert.equal(body.text.format.schema.type,"object")
    assert.equal(body.store,false)
    return {ok:true,json:async()=>({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify({items:output})}]}]})}
  }
  const run = () => analyzeBatch([article,article],weights,"model","dummy",request)
  const result = await run()
  assert.deepEqual(result.map(a=>a.id),[0,1])
  assert.equal(result[0].score,35)
  output[0].summary_fr=output[0].summary_en
  await assert.rejects(run,/bilingual/)
  assert.equal(canonicalUrl("https://example.org/?utm_source=x"),"https://example.org/")
  assert.equal(dedupe([{url:"https://example.org/"},{url:"https://example.org/#1"}]).length,1)
})

test("Offline news job handles RSS and never overwrites a valid feed on analysis failure", async t => {
  const { mkdtempSync, rmSync } = await import("node:fs")
  const { tmpdir } = await import("node:os")
  const { join } = await import("node:path")
  const { spawnSync } = await import("node:child_process")
  const cwd=mkdtempSync(join(tmpdir(),"cv-news-test-"))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const url=new URL("../tools/build-news.mjs",import.meta.url).href
  const mock=`
    const feed='<rss version="2.0"><channel><title>Sample</title><item><title>Research conference</title><link>https://example.org/item</link><pubDate>Sat, 14 Mar 2026 13:30:00 GMT</pubDate><description>Source excerpt</description></item></channel></rss>'
    globalThis.fetch=async url=>String(url).startsWith("https://api.openai.com/") ?
      new Response("Unavailable",{status:503}) : new Response(feed,{headers:{"content-type":"application/rss+xml"}})
    await import(${JSON.stringify(url)})
  `
  const run = mode => spawnSync(process.execPath,["--input-type=module","-e",mock],
    {cwd,env:{...process.env,OPENAI_API_KEY:"dummy",NEWS_USE_OPENAI:mode},encoding:"utf8"})
  const result = run("false")
  assert.equal(result.status,0,result.stderr)
  const path=join(cwd,"public","news","feed.json")
  const local=read(path)
  assert.equal(JSON.parse(local).items.length,1)
  assert.equal(JSON.parse(local).items[0].analysis,"source")
  const failure=run("true")
  assert.notEqual(failure.status,0)
  assert.match(failure.stderr,/News analysis HTTP 503/)
  assert.equal(read(path),local)
})

test("Current employment is retrieved for HIS and job questions in all three languages", async () => {
  const {buildMessages} = await import("../api/chat.js")
  for (const [lang,message] of [["fr","HIS"],["fr","Quel est son poste actuel ?"],["de","Wo arbeitet er jetzt?"],["en","What is his current role?"]]) {
    const prompt = JSON.stringify(buildMessages({lang,message,liberty:0}))
    assert.match(prompt,/Fachspezialist KI/)
    assert.match(prompt,/octobre 2026/)
    assert.match(prompt,/Université de Fribourg/)
  }
})

test("Fact cards load in all languages, with a working aggregate and seen filter",async()=>{
  const {default:handler}=await import("../api/ff-batch.js")
  const combined=JSON.parse(read("public/ff-dataset.json")).items
  for (const lang of ["fr","en","de"]) {
    const local=JSON.parse(read("public/ff-dataset."+lang+".json"))
    assert.equal(combined.filter(c=>c.lang===lang).length,local.length)
    async function batch(seen="") {
      let cards
      await handler({query:{lang,count:"3",seed:"12",seen}},{
        setHeader(){},status(code){assert.equal(code,200);return this},json(data){cards=data}
      })
      return cards
    }
    const cards=await batch()
    assert.equal(cards.length,3)
    assert.ok(cards.every(c=>local.some(item=>c.claim===item.claim)))
    const fresh=await batch(cards[0].id)
    assert.ok(fresh.every(c=>c.id!==cards[0].id))
  }
})
