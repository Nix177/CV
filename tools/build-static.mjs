import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const target = 'public/vendor'
mkdirSync(target, { recursive: true })
for (const [pkg, files] of Object.entries({
  'pdfjs-dist': ['build/pdf.min.mjs', 'build/pdf.worker.min.mjs', 'cmaps', 'wasm', 'standard_fonts', 'LICENSE'],
  'diff': ['dist/diff.min.js', 'LICENSE'],
  'react': ['umd/react.production.min.js', 'LICENSE'],
  'react-dom': ['umd/react-dom.production.min.js', 'LICENSE'],
  'cannon-es': ['dist/cannon-es.js', 'LICENSE']
})) {
  for (const file of files) {
    const name = file === 'LICENSE' ? pkg + '.LICENSE.txt' : path.basename(file)
    cpSync(path.join('node_modules',pkg,file), path.join(target,name), { recursive: true })
  }
}

// Preserve the original multi-language dataset URL without maintaining a fourth copy.
const items = ["fr","en","de"].flatMap(lang=>{
  const cards = JSON.parse(readFileSync("public/ff-dataset."+lang+".json","utf8"))
  if (!cards.length || cards.some(card=>!card.claim || !card.explain || !card.source))
    throw Error("Incomplete fact cards for "+lang)
  return cards.map(card=>({...card,lang}))
})
writeFileSync("public/ff-dataset.json",JSON.stringify({version:5,items}))
