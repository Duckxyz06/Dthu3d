// Shared uniform covers late-loaded GLTF materials without a post-processing pass.
export function installRetro(THREE){
  const enabled={value:1};
  const proto=THREE.MeshStandardMaterial.prototype;
  const original=proto.onBeforeCompile;
  proto.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer);
    shader.uniforms.campusRetro=enabled;
    shader.vertexShader='uniform float campusRetro;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      #include <project_vertex>
      if (campusRetro > 0.0 && isPerspectiveMatrix(projectionMatrix) && gl_Position.w > 0.01) {
        // Virtual grid stays stable across dynamic resolution changes.
        vec2 grid = (campusRetro>1.5?150.0:300.0) * vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.0);
        vec2 p = gl_Position.xy / gl_Position.w * grid;
        gl_Position.xy = mix(p, floor(p+0.5), campusRetro>1.5?1.0:0.65) / grid * gl_Position.w;
      }`);
    shader.fragmentShader='uniform float campusRetro;\n'+shader.fragmentShader.replace(
      '#include <fog_fragment>',`
      #include <fog_fragment>
      if (campusRetro > 0.0 && !isOrthographic) {
        vec3 c = gl_FragColor.rgb;
        float luma = dot(c,vec3(0.2126,0.7152,0.0722));
        c = mix(vec3(luma),c,1.12);
        c += mix(vec3(-0.024,0.012,0.045),vec3(0.055,0.012,-0.035),smoothstep(0.25,0.85,luma));
        vec2 cell = mod(floor(gl_FragCoord.xy),2.0);
        float bayer = (2.0*abs(cell.x-cell.y)+cell.y+0.5)*0.25;
        gl_FragColor.rgb = floor(clamp(c,0.0,1.0)*31.0+bayer)/31.0;
      }`);
  };
  return value=>{enabled.value=value==='classic'?2:value==='modern'?0:1};
}
