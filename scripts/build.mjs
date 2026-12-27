import {SourceTextModule} from 'node:vm'
import {readFile,realpath,lstat,writeFile,mkdir,readdir} from 'node:fs/promises'
import {resolve,dirname,relative,sep} from 'node:path'
import assert from 'node:assert/strict'
const root=resolve(import.meta.dirname,'..'), out=resolve(root,'dist')
const origin='https://example.invalid'
const three='/node_modules/three/'
const approved=new Set(['build/three.core.js','build/three.module.js','examples/jsm/loaders/GLTFLoader.js',
  'examples/jsm/utils/BufferGeometryUtils.js','examples/jsm/utils/SkeletonUtils.js'])
function allowed(path) {
  return /^\/(?:example|preview)\/[a-zA-Z0-9_/-]+\.m?js$/.test(path)||
    path.startsWith(three)&&approved.has(path.slice(three.length))
}
const modules=new Map()
async function link(specifier,parent){
  const path=specifier==='three'?three+'build/three.module.js':
    new URL(specifier,origin+(parent?.identifier||'/')).pathname
  assert(allowed(path)&&(!parent||specifier==='three'||specifier.startsWith('.')),'Unknown import '+specifier)
  if(!modules.has(path)){
    const file=resolve(root,path.slice(1))
    assert.equal(await realpath(file),file)
    const module=new SourceTextModule(await readFile(file,'utf8'),{identifier:path})
    modules.set(path,module)
  }
  return modules.get(path)
}
const entry=await link('/example/main.mjs')
await entry.link(link)
const bundle=new Map()
for (const [path] of modules) {
  const name=path.slice(1)
  const text=await readFile(resolve(root,name),'utf8')
  bundle.set(name.replace(/^node_modules\//,'vendor/'),text.replaceAll('node_modules/three/','vendor/three/'))
}
const html=await readFile(resolve(root,'example/index.html'),'utf8')
bundle.set('index.html',html.replace('../node_modules/three/','./vendor/three/').replace('./main.mjs','./example/main.mjs'))
for(const file of ['LICENSE','NOTICE.md','node_modules/three/LICENSE'])bundle.set(file.replace('node_modules/','vendor/'),await readFile(resolve(root,file)))
// Only ever overwrite managed files. Stale or unrelated files need review.
await mkdir(out,{recursive:true})
assert.equal(await realpath(out),out)
for(const file of await readdir(out,{recursive:true})){
  const info=await lstat(resolve(out,file))
  assert(!info.isSymbolicLink()&&(info.isDirectory()||bundle.has(file.split(sep).join('/'))),'Unexpected build output '+file)
}
for(const [name,body] of bundle) {
  const to=resolve(out,name)
  assert(!relative(out,to).startsWith('..'))
  await mkdir(dirname(to),{recursive:true})
  await writeFile(to,body)
}
console.log('Built '+bundle.size+' local files for the rail example in dist/')
