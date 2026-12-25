import * as THREE from 'three';

const sunDirection = new THREE.Vector3(0.5, 0.6, 0.4).normalize();
const daySun = new THREE.Color(0xfff3df);
const warmSun = new THREE.Color(0xffb065);
const daySky = new THREE.Color(0x1883d5);
const dayHorizon = new THREE.Color(0xa4cbee);
const duskSky = new THREE.Color(0xe56b30);
const duskHorizon = new THREE.Color(0xfab16d);
const nightSky = new THREE.Color(0x0a1428);
const nightHorizon = new THREE.Color(0x344664);

export function createCampusSky() {
  const cloudMap = new THREE.TextureLoader().load('textures/cloud-cover.webp');
  cloudMap.wrapS = cloudMap.wrapT = THREE.RepeatWrapping;
  const uniforms = {
    sunDirection: {value: sunDirection},
    zenith: {value: daySky.clone()},
    horizon: {value: dayHorizon.clone()},
    sunlight: {value: daySun.clone()},
    daylight: {value: 1},
    golden: {value: 0},
    clouds: {value: 1},
    cloudMap: {value: cloudMap},
    seconds: {value: 0},
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 sunDirection, zenith, horizon, sunlight;
      uniform float daylight, clouds, seconds, golden;
      uniform sampler2D cloudMap;
      varying vec3 skyDirection;
      void main() {
        vec3 dir = normalize(skyDirection);
        float up = max(0.0, dir.y);
        float facingSun = max(0.0, dot(dir, sunDirection));
        vec3 color = mix(horizon, zenith, pow(smoothstep(0.0, 0.54, up), 0.46));
        color += golden*vec3(1.,.23,.045)*(.24+pow(facingSun,3.)*.84);
        color += sunlight * daylight * (0.12 * pow(facingSun, 6.0) + 0.24 * pow(facingSun, 36.0));

        if (clouds > 0.5 && up > 0.012) {
          vec2 uv = dir.xz * (0.22 / (up + 0.12)) + vec2(seconds * 0.0007, 0.35);
          vec2 detail = texture2D(cloudMap, uv).rg;
          vec2 ridges = texture2D(cloudMap, uv*3.73+vec2(.1,-.3)).gr;
          float wisps = texture2D(cloudMap, uv*11.43+vec2(.43,.21)).r;
          float cover = smoothstep(0.52, 0.76, detail.r+.23*(ridges.x-.5)+.128*(wisps-.53)) * smoothstep(0.002, 0.065, up);
          vec3 shade = mix(zenith * 0.66, horizon * 0.77, detail.g);
          vec3 cloudLight = mix(shade, sunlight * 1.12, daylight * (0.42 + facingSun * 0.38) * detail.g);
          color = mix(color, cloudLight, cover * (0.65 - golden*.48));
        }

        float sunDisc = smoothstep(0.99986, 0.99994, facingSun) * smoothstep(0.0, 0.05, up);
        color += sunlight * daylight * (sunDisc * 5.0 + (0.55+1.5*golden)*pow(facingSun,280.) + golden*vec3(1.05,1.49,.84)*pow(facingSun,19.));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 mist=linearToOutputTexel(vec4(horizon,1.)).rgb;
        gl_FragColor.rgb=mix(mist,gl_FragColor.rgb,smoothstep(-.006,.084,dir.y));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.968,.64),golden*.3*pow(facingSun,7.)*smoothstep(0.,.11,up));
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  sky.userData.noGround = 1;
  sky.onBeforeRender = (_renderer, _scene, camera) => {
    // Sky follows the viewing camera, including the in-game phone.
    sky.matrixWorld.copyPosition(camera.matrixWorld);
  };
  sky.scale.setScalar(1200);
  return sky;
}

export function lightCampus(hour, sky, scene, sun, hemi, renderer) {
  const {smoothstep, lerp} = THREE.MathUtils;
  const angle = (hour - 6) * Math.PI / 12;
  const elevation = Math.sin(angle);
  const daylight = smoothstep(elevation, -0.18, 0.32);
  const golden = (1 - smoothstep(elevation, 0.19, 0.76)) * daylight;
  const uniforms = sky.material.uniforms;
  sunDirection.set(-Math.cos(angle)*.98,elevation,.62*daylight-.153).normalize();
  uniforms.golden.value=golden;
  uniforms.zenith.value.copy(nightSky).lerp(daySky, daylight).lerp(duskSky, golden*.98);
  uniforms.horizon.value.copy(nightHorizon).lerp(dayHorizon, daylight).lerp(duskHorizon, golden);
  uniforms.sunlight.value.copy(daySun).lerp(warmSun, golden);
  uniforms.daylight.value = daylight;

  if (elevation > -0.06) {
    sun.position.copy(sunDirection).multiplyScalar(550);
    sun.color.copy(uniforms.sunlight.value);
    sun.intensity = 2.77 * smoothstep(elevation, -0.06, 0.42);
  } else {
    sun.position.set(-220, 370, 190);
    sun.color.set(0xa7c0ff);
    sun.intensity = 0.75;
  }
  hemi.color.setHex(0xb2c5ec).lerp(daySky, daylight * 0.44).lerp(daySun, daylight * 0.4);
  hemi.groundColor.setHex(0x394052).lerp(new THREE.Color(0xa09875), daylight);
  hemi.intensity = lerp(0.79, 2.03, daylight);
  renderer.toneMappingExposure = lerp(0.95, 1.17, daylight);
  if (scene.fog) {
    scene.fog.color.copy(uniforms.horizon.value);
    scene.fog.near = lerp(98, 102, daylight) - golden * 100;
    scene.fog.far = lerp(660, 887, daylight) - golden * 310;
  }
  return {elevation, daylight};
}

export function createReflectionMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#5c87aa');
  gradient.addColorStop(0.32, '#94b4cb');
  gradient.addColorStop(0.48, '#e5d6b6');
  gradient.addColorStop(0.51, '#a69f80');
  gradient.addColorStop(0.56, '#475f43');
  gradient.addColorStop(1, '#303e32');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const light = context.createRadialGradient(91, 49, 0, 91, 49, 30);
  light.addColorStop(0, '#fff3cf');
  light.addColorStop(1, '#fff3cf00');
  context.fillStyle = light;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Soft occlusion around tree roots. All patches share a single quad and texture.
export function createTreeShadows(trees, xWorld, zWorld) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(24,37,24,.63)');
  gradient.addColorStop(0.45, 'rgba(24,37,24,.32)');
  gradient.addColorStop(1, 'rgba(24,37,24,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const patches = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({map, transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -1}),
    trees.length,
  );
  const transform = new THREE.Matrix4();
  trees.forEach(([x, z], i) => {
    const size = 5 + ((i * 37) % 10) / 6;
    transform.makeScale(size, 1, size * 0.84).setPosition(xWorld(x), 0.025, zWorld(z));
    patches.setMatrixAt(i, transform);
  });
  return patches;
}
