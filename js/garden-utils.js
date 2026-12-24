// Matching layouts on every visit, including on phones.
export function randomSource(seed) {
  return () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
}

export function canvasMap(T, size, paint) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  paint(canvas.getContext('2d'),size);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// One geometry and material per batch. Very large batches can be culled by cell.
export function instances(T,group,geometry,material,{cast=false,cell=0,name='',leaves=false,onCreate}={}) {
  const bins=new Map(), obj=new T.Object3D(),color=new T.Color();
  function place(x,y,z,w,h,d,yaw=0,tint=0xffffff,rx=0,rz=0,fit=null) {
    obj.position.set(x,y,z);
    if(yaw?.isQuaternion)obj.quaternion.copy(yaw);
    else obj.rotation.set(rx,yaw,rz,'YXZ');
    obj.scale.set(w,h,d);
    obj.updateMatrix();
    const key=cell?Math.floor(x/cell)*10000+Math.floor(z/cell):0;
    if(!bins.has(key))bins.set(key,[]);
    const matrix=obj.matrix.clone();
    fit?.collect(geometry,matrix);
    bins.get(key).push([matrix,color.set(tint).clone()]);
  }
  function finish() {
    for(const entries of bins.values()) {
      const im=new T.InstancedMesh(geometry,material,entries.length);
      im.name=name;
      // Interleave four layers so lower detail preserves every tree in the cell.
      let slot=0;
      const stride=leaves?4:1;
      for(let k=0;k<stride;k++)for(let i=k;i<entries.length;i+=stride){
        const [m,c]=entries[i];im.setMatrixAt(slot,m);im.setColorAt(slot++,c);
      }
      im.castShadow=cast;
      im.receiveShadow=true;
      im.computeBoundingSphere();
      im.userData.noGround=true;
      group.add(im);
      if(onCreate)onCreate(im);
    }
    bins.clear();
  }
  return Object.assign(place,{finish});
}
