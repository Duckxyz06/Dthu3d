import {extend} from './MaterialLibrary.js';
export function pond(material,fog){
  extend(material,'campusWater',s=>{
    s.uniforms.skyTint={value:fog.color};
    s.fragmentShader='uniform vec3 skyTint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight=mix(outgoingLight,skyTint,.08+.52*edge*edge*edge);
      #include <opaque_fragment>`);
  });
}
