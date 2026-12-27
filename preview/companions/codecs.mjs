/** One decoder pair per GLTFLoader session. WebGL chooses the native texture
 * format. CPU checks use the very same Basis payload without starting a GPU.
 */
import {DataTexture,RGBAFormat,UnsignedByteType,SRGBColorSpace,NoColorSpace} from 'three'
import {MeshoptDecoder} from '../vendor/libs/meshopt_decoder.module.js'

const basis=new URL('../../node_modules/three/examples/jsm/libs/basis/',import.meta.url)
const node=!!globalThis.process?.versions?.node&&basis.protocol==='file:'
async function cpuCodec(){
  const {readFile}=await import('node:fs/promises')
  const {fileURLToPath}=await import('node:url')
  const {resolveObjectURL}=await import('node:buffer')
  const {createRequire}=await import('node:module')
  const {compileFunction}=await import('node:vm')
  const wrapper=new URL('basis_transcoder.js',basis)
  const source=await readFile(wrapper,'utf8')
  const wasmBinary=await readFile(new URL('basis_transcoder.wasm',basis))
  const mod={exports:{}}
  compileFunction(source,['module','exports','require','__filename','__dirname'],{filename:fileURLToPath(wrapper)})
    (mod,mod.exports,createRequire(wrapper),fileURLToPath(wrapper),fileURLToPath(basis))
  const api=await mod.exports({wasmBinary})
  api.initializeBasis()
  async function texture(uri){
    const source=new URL(uri)
    if(!['blob:','file:'].includes(source.protocol))throw Error('A4 CPU textures must be local')
    const buffer=source.protocol==='blob:'?await resolveObjectURL(uri).arrayBuffer():await readFile(source)
    const file=new api.KTX2File(new Uint8Array(buffer))
    try{
      if(!file.isValid()||!file.startTranscoding())throw Error('Invalid KTX2 image')
      const w=file.getWidth(),h=file.getHeight()
      if(w*h>4096**2||!w||!h)throw Error('Unexpected KTX2 dimensions')
      const pixels=new Uint8Array(4*w*h)
      // Basis Universal cTFRGBA32, level zero for geometry/lighting lookups.
      if(!file.transcodeImage(pixels,0,0,0,13,0,-1,-1))throw Error('Cannot transcode KTX2')
      const t=new DataTexture(pixels,w,h,RGBAFormat,UnsignedByteType)
      t.colorSpace=file.getDFDTransferFunc()===2?SRGBColorSpace:NoColorSpace
      t.needsUpdate=true
      return t
    }finally{file.close();file.delete()}
  }
  return {load(uri,done,progress,fail){texture(uri).then(done,fail)},dispose(){}}
}

export async function installCodecs(loader,renderer){
  await MeshoptDecoder.ready
  if(!MeshoptDecoder.supported)throw Error('当前环境无法解码知白的网格')
  loader.setMeshoptDecoder(MeshoptDecoder)
  let codec
  if(node){
    codec=await cpuCodec()
  }else{
    const {KTX2Loader}=await import('../vendor/loaders/KTX2Loader.js')
    if(!renderer?.extensions&&!renderer?.isWebGPURenderer)throw Error('知白材质需要当前培养皿场景的渲染器')
    codec=new KTX2Loader(loader.manager).setWorkerLimit(1).setTranscoderPath(basis.href).detectSupport(renderer)
    try{await codec.init()}catch(e){codec.dispose();throw e}
  }
  let failure
  const raw=codec.load.bind(codec)
  // GLTFLoader normally substitutes null on a failed image request. Fail the
  // rehearsal visibly if that would silently remove a textile or normal map.
  codec.load=(url,done,progress,fail)=>raw(url,done,progress,error=>{
    failure??=error||new Error('知白材质解码失败')
    fail?.(failure)
  })
  loader.setKTX2Loader(codec)
  return {check(){if(failure)throw failure},dispose(){codec.dispose()}}
}
