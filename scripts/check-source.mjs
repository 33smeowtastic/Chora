// Check every published ESM unit, including the production clients which
// cannot run without the private art. This links modules without evaluating them.
import assert from 'node:assert/strict'
import {SourceTextModule} from 'node:vm'
import {readdir,readFile,realpath} from 'node:fs/promises'
import {dirname,join,resolve,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=resolve(import.meta.dirname,'..')
const modules=new Map()
async function load(file){
  const rel=relative(root,file)
  assert(!rel.startsWith('..'+sep)&&await realpath(file)===file,rel)
  if(!modules.has(file))modules.set(file,new SourceTextModule(await readFile(file,'utf8'),{identifier:file}))
  return modules.get(file)
}
async function link(id,parent){
  assert(id.startsWith('.')||id==='three'||id.startsWith('three/'),id)
  return load(id.startsWith('.')?resolve(dirname(parent.identifier),id):fileURLToPath(import.meta.resolve(id)))
}
for(const rel of await readdir(join(root,'preview'),{recursive:true})){
  if(!/\.m?js$/.test(rel))continue
  const mod=await load(join(root,'preview',rel))
  if(mod.status==='unlinked')await mod.link(link)
}
assert(modules.size>0)
console.log('Linked '+modules.size+' client and library modules.')
