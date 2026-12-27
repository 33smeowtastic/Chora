// The archive's positions, UVs and indices already store integer differences.
// Encode the signed deltas as unsigned numbers and group equal-significance
// bytes. Preserve every bit including the original index width and padding.
// The build verifies the full inverse. The runtime reads each field directly.
export function restoreDistrict(buffer,part){
  if(buffer.byteLength!==part.raw)throw Error('District byte count')
  const b=new Uint8Array(buffer)
  let offset=0
  let scratch=new Uint8Array(0)
  function deltas(count,width){
    const bytes=width*count
    if(scratch.length<bytes)scratch=new Uint8Array(bytes)
    scratch.set(b.subarray(offset,offset+bytes))
    if(width===2){
      for(let i=0,k=offset;i<count;i++,k+=2){
        const v=scratch[i]|(scratch[count+i]<<8)
        const d=(v>>>1)^-(v&1)
        b[k]=d;b[k+1]=d>>>8
      }
    }else{
      for(let i=0,k=offset;i<count;i++,k+=4){
        const v=scratch[i]|(scratch[count+i]<<8)|(scratch[2*count+i]<<16)|(scratch[3*count+i]<<24)
        const d=(v>>>1)^-(v&1)
        b[k]=d;b[k+1]=d>>>8;b[k+2]=d>>>16;b[k+3]=d>>>24
      }
    }
    offset+=bytes
  }
  for(const {n,indices,channels=2,size} of part.chunks){
    const start=offset
    deltas(n*5,2)
    offset+=n*(11+channels)
    deltas(indices,n>65534?4:2)
    if(offset-start!==size)throw Error('District field size')
  }
  if(offset!==b.length)throw Error('District data incomplete')
  return buffer
}

// Read directly into the live vertex layout. Keep the original signed
// wrap, double-precision scale order and final float32 assignment. Both
// legacy files (unaligned little-endian) and column packs are supported.
export function fields(buffer,desc,offset,columns){
  const {n,indices,center,extent,channels=2,size}=desc
  const bytes=new Uint8Array(buffer,offset,size)
  const width=n>65534?4:2
  if(size!==n*(21+channels)+indices*width)throw Error('Bad size '+desc.name)
  const position=new Float32Array(n*3),uv=new Int16Array(n*2)
  const nrm=new Int8Array(n*3),properties=new Uint8Array(n*8),lighting=new Uint8Array(n*4)
  const step=columns?1:2,high=columns?n*5:1
  for(let c=0;c<3;c++){
    const mid=center[c],scale=extent[c]
    let v=0
    for(let i=0,at=c*n*step,out=c;i<n;i++,at+=step,out+=3){
      const a=bytes[at]|bytes[at+high]<<8
      v=((v+(columns?(a>>>1)^-(a&1):a))<<16)>>16
      position[out]=mid+v*scale/32764
    }
  }
  for(let c=0;c<2;c++){
    let v=0
    for(let i=0,at=(3+c)*n*step,out=c;i<n;i++,at+=step,out+=2){
      const a=bytes[at]|bytes[at+high]<<8
      v=(v+(columns?(a>>>1)^-(a&1):a))|0
      uv[out]=v
    }
  }
  const a=10*n,b=13*n,d=21*n
  for(let i=0;i<n;i++){
    nrm[i*3]=bytes[a+i];nrm[i*3+1]=bytes[a+n+i];nrm[i*3+2]=bytes[a+2*n+i]
    const p=i*8
    properties[p]=bytes[b+i];properties[p+1]=bytes[b+n+i]
    properties[p+2]=bytes[b+2*n+i];properties[p+3]=bytes[b+3*n+i]
    properties[p+4]=bytes[b+4*n+i];properties[p+5]=bytes[b+5*n+i]
    properties[p+6]=bytes[b+6*n+i];properties[p+7]=bytes[b+7*n+i]
    lighting[4*i]=bytes[d+i];lighting[4*i+1]=bytes[d+n+i]
    if(channels===4){
      lighting[4*i+2]=bytes[d+2*n+i];lighting[4*i+3]=bytes[d+3*n+i]
    }
  }
  const ix=width===4?new Uint32Array(indices):new Uint16Array(indices)
  const stride=columns?1:width,plane=columns?indices:1
  let value=0
  for(let i=0,at=d+channels*n;i<indices;i++,at+=stride){
    let a=bytes[at]|bytes[at+plane]<<8
    if(width===4)a|=bytes[at+2*plane]<<16|bytes[at+3*plane]<<24
    value=(value+(columns?(a>>>1)^-(a&1):a))|0
    ix[i]=value
    if(ix[i]>=n)throw Error(desc.name+' index overflow')
  }
  return {position,uv,nrm,properties,lighting,ix}
}
