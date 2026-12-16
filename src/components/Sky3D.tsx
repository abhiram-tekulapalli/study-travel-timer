import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createAirlinerGroup,
  createBusGroup,
  createTerrainChunk,
  createTrainGroup,
  VehicleHandles,
} from './sky3d/worldBuilders';

interface Sky3DProps {
  mode: 'flight' | 'train' | 'bus';
  weather?: 'clear' | 'rain' | 'cloudy';
  /** 0..1 progress through the session, drives speed, altitude & sky progression. */
  progress?: number;
  isActive?: boolean;
  isPaused?: boolean;
  className?: string;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vWorldDir;
  uniform float uTime;
  uniform float uDaylight; // 0 = night, 0.5 = dusk/dawn, 1.0 = noon
  uniform float uTwilight; // 0..1 peak at dawn/dusk
  uniform float uRain;
  uniform float uCloudy;
  uniform vec3 uSunDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    float up = clamp(dir.y, 0.0, 1.0);

    // Night, twilight, and daylight sky zenith/horizon palettes
    vec3 nightTop = vec3(0.02, 0.035, 0.085);
    vec3 nightHoriz = vec3(0.055, 0.09, 0.18);

    vec3 twiTop = vec3(0.11, 0.13, 0.30);
    vec3 twiHoriz = vec3(0.88, 0.43, 0.24);

    vec3 dayTop = vec3(0.07, 0.27, 0.58);
    vec3 dayHoriz = vec3(0.45, 0.72, 0.94);

    vec3 topCol = mix(nightTop, dayTop, uDaylight);
    topCol = mix(topCol, twiTop, uTwilight * 0.85);

    vec3 horizCol = mix(nightHoriz, dayHoriz, uDaylight);
    horizCol = mix(horizCol, twiHoriz, uTwilight);

    // Overcast / rainy desaturation
    float storm = clamp(uRain * 0.78 + uCloudy * 0.42, 0.0, 0.85);
    vec3 stormTop = vec3(0.07, 0.10, 0.16);
    vec3 stormHoriz = vec3(0.16, 0.21, 0.29);
    topCol = mix(topCol, stormTop, storm);
    horizCol = mix(horizCol, stormHoriz, storm);

    vec3 col = mix(horizCol, topCol, pow(up, 0.55));

    // Sun / Moon disc & Mie corona
    float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
    float corona = pow(sunCos, 6.0) * (0.28 + 0.35 * uTwilight) * (1.0 - storm * 0.8);
    float disc = smoothstep(0.9978, 0.9994, sunCos) * (1.0 - storm * 0.85);
    vec3 sunTint = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.82, 0.56), clamp(uDaylight + uTwilight, 0.0, 1.0));
    col += sunTint * (corona + disc * 1.45);

    // Subtle aurora band at night above horizon
    float nightAmt = smoothstep(0.45, 0.05, uDaylight) * (1.0 - storm * 0.9);
    if (nightAmt > 0.01 && dir.y > 0.02) {
      float n1 = noise(vec2(dir.x * 3.5 + uTime * 0.05, dir.z * 2.0 - uTime * 0.03));
      float n2 = noise(vec2(dir.x * 7.0 - uTime * 0.04, dir.y * 4.0));
      float band = smoothstep(0.05, 0.32, dir.y) * smoothstep(0.65, 0.25, dir.y);
      vec3 auroraCol = mix(vec3(0.08, 0.82, 0.62), vec3(0.28, 0.45, 0.95), n2);
      col += auroraCol * pow(n1, 2.4) * band * nightAmt * 0.38;
    }

    // Crisp procedural stars at night
    if (nightAmt > 0.02 && dir.y > 0.01) {
      vec2 starGrid = vec2(atan(dir.z, dir.x) * 45.0, dir.y * 90.0);
      vec2 cell = floor(starGrid);
      float rnd = hash(cell);
      if (rnd > 0.968) {
        vec2 local = fract(starGrid) - 0.5;
        float d = length(local);
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 4.0) + rnd * 40.0);
        float star = smoothstep(0.22, 0.02, d) * twinkle * smoothstep(0.02, 0.25, dir.y);
        col += vec3(0.88, 0.94, 1.0) * star * nightAmt * 0.95;
      }
    }

    // Subtle horizon glow line
    float horizGlow = exp(-abs(dir.y) * 9.5) * 0.25;
    col += horizCol * horizGlow * (1.0 - h * 0.3);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Reusable pre-allocated objects outside the render loop (Zero-GC)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _sunDir = new THREE.Vector3();
const _fogColor = new THREE.Color();
const _cloudColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Sky3D: React.FC<Sky3DProps> = ({
  mode,
  weather = 'clear',
  progress = 0,
  isActive = false,
  isPaused = false,
  className,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({ mode, weather, progress, isActive, isPaused });
  propsRef.current = { mode, weather, progress, isActive, isPaused };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x0b162a, 0.011);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(
      52,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      260
    );
    camera.position.set(0, 3.2, 11.5);

    // Studio environment map for crisp reflections on aircraft fuselage, cockpit glass & rail steel
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Three-point outdoor lighting rig
    const hemiLight = new THREE.HemisphereLight(0x8ec5fc, 0x0f172a, 0.75);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    sunLight.position.set(16, 18, -14);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 1;
      sunLight.shadow.camera.far = 65;
      const d = 14;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.65);
    rimLight.position.set(-10, 6, 14);
    scene.add(rimLight);

    // Atmospheric Sky Dome
    const skyGeo = new THREE.SphereGeometry(165, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDaylight: { value: 0.45 },
        uTwilight: { value: 0.35 },
        uRain: { value: 0 },
        uCloudy: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.4, 0.25, -0.85) },
      },
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Seamless twin scrolling 3D mountain terrain chunks
    const terrainDepth = 96;
    const terrainWidth = 110;
    const terrainA = createTerrainChunk(terrainWidth, terrainDepth, 46, 42);
    const terrainB = createTerrainChunk(terrainWidth, terrainDepth, 46, 42);
    terrainA.position.set(0, -6.5, -18);
    terrainB.position.set(0, -6.5, -18 - terrainDepth);
    scene.add(terrainA, terrainB);

    // Subtle glowing valley water river strip down the canyon
    const riverGeo = new THREE.PlaneGeometry(10, terrainDepth * 2);
    riverGeo.rotateX(-Math.PI / 2);
    const riverMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a2540,
      metalness: 0.85,
      roughness: 0.16,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const river = new THREE.Mesh(riverGeo, riverMat);
    river.position.set(0, -6.15, -terrainDepth * 0.65);
    scene.add(river);

    // City / valley glow lights along terrain floor (InstancedMesh)
    const cityLightCount = 90;
    const cityGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const cityMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const cityLights = new THREE.InstancedMesh(cityGeo, cityMat, cityLightCount);
    cityLights.frustumCulled = false;
    const citySeeds = Array.from({ length: cityLightCount }, (_, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      return {
        x: side * (5.5 + Math.random() * 14),
        z: -Math.random() * terrainDepth * 1.4,
        scale: 0.6 + Math.random() * 1.3,
        warmth: Math.random(),
      };
    });
    citySeeds.forEach((c, i) => {
      _dummy.position.set(c.x, -5.6, c.z);
      _dummy.scale.setScalar(c.scale);
      _dummy.updateMatrix();
      cityLights.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.08 + c.warmth * 0.06, 0.9, 0.65);
      cityLights.setColorAt(i, _color);
    });
    cityLights.instanceMatrix.needsUpdate = true;
    if (cityLights.instanceColor) cityLights.instanceColor.needsUpdate = true;
    cityLights.computeBoundingSphere();
    scene.add(cityLights);

    // Volumetric 3D Cloud Clusters (InstancedMesh)
    const cloudClusterCount = 24;
    const puffsPerCluster = 4;
    const totalPuffs = cloudClusterCount * puffsPerCluster;
    const puffGeo = new THREE.IcosahedronGeometry(1.15, 2);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.92,
      metalness: 0.02,
      transparent: true,
      opacity: 0.78,
    });
    const cloudsMesh = new THREE.InstancedMesh(puffGeo, puffMat, totalPuffs);
    cloudsMesh.frustumCulled = false;

    const cloudData = Array.from({ length: cloudClusterCount }, (_, ci) => {
      const clusterX = (Math.random() - 0.5) * 68;
      const clusterY = 2.5 + Math.random() * 13;
      const clusterZ = -8 - Math.random() * 105;
      const speed = 0.6 + Math.random() * 0.8;
      const puffs = Array.from({ length: puffsPerCluster }, (__, pi) => ({
        ox: (pi - 1.5) * (0.9 + Math.random() * 0.6),
        oy: (Math.random() - 0.5) * 0.7,
        oz: (Math.random() - 0.5) * 1.1,
        sx: 1.1 + Math.random() * 1.4,
        sy: 0.55 + Math.random() * 0.45,
        sz: 0.9 + Math.random() * 1.0,
      }));
      return { x: clusterX, y: clusterY, z: clusterZ, speed, puffs, id: ci };
    });
    cloudsMesh.computeBoundingSphere();
    scene.add(cloudsMesh);

    // 3D Speed Streaks / Wind Particles (InstancedMesh)
    const streakCount = 55;
    const streakGeo = new THREE.BoxGeometry(0.025, 0.025, 2.6);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    const streaksMesh = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    streaksMesh.frustumCulled = false;
    const streakData = Array.from({ length: streakCount }, () => ({
      x: (Math.random() - 0.5) * 28,
      y: -2 + Math.random() * 12,
      z: -Math.random() * 70,
      speed: 18 + Math.random() * 20,
    }));
    streaksMesh.computeBoundingSphere();
    scene.add(streaksMesh);

    // 3D Rain Streaks (InstancedMesh)
    const rainCount = 160;
    const rainGeo = new THREE.BoxGeometry(0.018, 0.95, 0.018);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainMesh.frustumCulled = false;
    const rainData = Array.from({ length: rainCount }, () => ({
      x: (Math.random() - 0.5) * 32,
      y: Math.random() * 20 - 4,
      z: 6 - Math.random() * 44,
      speed: 24 + Math.random() * 12,
    }));
    rainMesh.computeBoundingSphere();
    scene.add(rainMesh);

    // Mode-specific composite 3D Hero Vehicles
    const airliner: VehicleHandles = createAirlinerGroup();
    const train: VehicleHandles = createTrainGroup();
    const bus: VehicleHandles = createBusGroup();

    const vehicleStage = new THREE.Group();
    vehicleStage.add(airliner.root, train.root, bus.root);
    scene.add(vehicleStage);

    // Pointer parallax state
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerX = nx;
      pointerY = ny;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    onResize();
    window.addEventListener('resize', onResize);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Damped state variables
    let camX = 0;
    let camY = 3.0;
    let camZ = 11.2;
    let camFov = 52;
    let vehicleRoll = 0;
    let vehiclePitch = 0;
    let terrainOffset = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    const hr = new Date().getHours();
    const baseHourFactor = (() => {
      // Map local hour to 0 (night) .. 1 (bright midday)
      const rad = ((hr - 6) / 24) * Math.PI * 2;
      return THREE.MathUtils.clamp(Math.sin(rad) * 0.5 + 0.5, 0.08, 1.0);
    })();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.08);

      const {
        mode: curMode,
        weather: curWeather,
        progress: curProgress,
        isActive: curActive,
        isPaused: curPaused,
      } = propsRef.current;

      const motionScale = reduceMotion ? 0 : curPaused ? 0.12 : curActive ? 1.35 : 0.72;
      elapsed += dt * motionScale;

      // Smooth time-of-day progression across journey
      const progShift = curActive ? curProgress * 0.42 : Math.sin(elapsed * 0.03) * 0.08;
      const daylight = THREE.MathUtils.clamp(baseHourFactor + progShift * 0.5, 0.06, 1.0);
      const twilight = Math.exp(-Math.pow((daylight - 0.36) / 0.17, 2));
      const isRain = curWeather === 'rain';
      const isCloudy = curWeather === 'cloudy';

      // Sun arc direction
      const sunElev = THREE.MathUtils.lerp(-0.14, 0.62, daylight);
      _sunDir.set(Math.sin(elapsed * 0.04) * 0.35 + 0.35, sunElev, -0.88).normalize();
      skyMat.uniforms.uTime.value = elapsed;
      skyMat.uniforms.uDaylight.value = daylight;
      skyMat.uniforms.uTwilight.value = twilight;
      skyMat.uniforms.uRain.value = isRain ? 1.0 : 0.0;
      skyMat.uniforms.uCloudy.value = isCloudy ? 1.0 : 0.0;
      skyMat.uniforms.uSunDir.value.copy(_sunDir);

      // Dynamic lighting & fog matched to sky
      sunLight.position.copy(_sunDir).multiplyScalar(32);
      sunLight.intensity = THREE.MathUtils.lerp(0.45, 2.2, daylight) * (isRain ? 0.55 : 1.0);
      sunLight.color.setHSL(
        THREE.MathUtils.lerp(0.62, 0.09, twilight * 0.9 + (1 - daylight) * 0.2),
        THREE.MathUtils.lerp(0.18, 0.85, twilight),
        THREE.MathUtils.lerp(0.75, 0.92, daylight)
      );
      hemiLight.intensity = THREE.MathUtils.lerp(0.35, 0.85, daylight);

      _fogColor.setRGB(
        THREE.MathUtils.lerp(0.04, 0.38, daylight) + twilight * 0.28,
        THREE.MathUtils.lerp(0.07, 0.55, daylight) + twilight * 0.12,
        THREE.MathUtils.lerp(0.15, 0.78, daylight)
      );
      if (isRain || isCloudy) {
        _fogColor.lerp(_cloudColor.setHex(0x162032), isRain ? 0.65 : 0.35);
      }
      fog.color.copy(_fogColor);
      fog.density = isRain ? 0.017 : isCloudy ? 0.0135 : 0.0095;

      // Toggle active 3D hero vehicle & position in atmospheric viewport
      airliner.root.visible = curMode === 'flight';
      train.root.visible = curMode === 'train';
      bus.root.visible = curMode === 'bus';

      // Scroll terrain forward
      const worldSpeed =
        (curMode === 'flight' ? 14 : curMode === 'train' ? 20 : 13) * motionScale;
      terrainOffset = (terrainOffset + dt * worldSpeed) % terrainDepth;
      terrainA.position.z = -18 + terrainOffset;
      terrainB.position.z = -18 + terrainOffset - terrainDepth;

      // Scroll valley city lights & adjust visibility at dusk/night
      const nightGlow = THREE.MathUtils.clamp(1.15 - daylight * 1.35, 0.12, 1.0);
      cityMat.color.setRGB(1.0 * nightGlow, 0.88 * nightGlow, 0.54 * nightGlow);
      for (let i = 0; i < cityLightCount; i++) {
        const c = citySeeds[i];
        c.z += dt * worldSpeed;
        if (c.z > 14) c.z -= terrainDepth * 1.4;
        _dummy.position.set(c.x, -5.6, c.z);
        _dummy.scale.setScalar(c.scale * (0.7 + 0.3 * nightGlow));
        _dummy.updateMatrix();
        cityLights.setMatrixAt(i, _dummy.matrix);
      }
      cityLights.instanceMatrix.needsUpdate = true;

      // Animate 3D volumetric cloud clusters
      const cloudBrightness = isRain ? 0.28 : isCloudy ? 0.58 : THREE.MathUtils.lerp(0.26, 0.96, daylight);
      puffMat.color.setRGB(
        cloudBrightness + twilight * 0.22,
        cloudBrightness + twilight * 0.08,
        cloudBrightness + (1 - daylight) * 0.08
      );
      puffMat.opacity = isCloudy || isRain ? 0.86 : 0.7;

      let puffIdx = 0;
      for (let ci = 0; ci < cloudClusterCount; ci++) {
        const cl = cloudData[ci];
        cl.z += dt * (worldSpeed * 0.48 + cl.speed * 2.5);
        if (cl.z > 18) {
          cl.z = -105;
          cl.x = (Math.random() - 0.5) * 68;
        }
        const yOff = curMode === 'flight' ? -1.8 : 4.2;
        for (let pi = 0; pi < puffsPerCluster; pi++) {
          const p = cl.puffs[pi];
          _dummy.position.set(cl.x + p.ox, cl.y + yOff + p.oy, cl.z + p.oz);
          _dummy.rotation.set(0, ci * 0.4 + pi * 0.7, 0);
          _dummy.scale.set(p.sx, p.sy, p.sz);
          _dummy.updateMatrix();
          cloudsMesh.setMatrixAt(puffIdx++, _dummy.matrix);
        }
      }
      cloudsMesh.instanceMatrix.needsUpdate = true;

      // Animate speed streaks
      streakMat.opacity = curActive && !curPaused ? 0.34 : 0.14;
      for (let i = 0; i < streakCount; i++) {
        const s = streakData[i];
        s.z += dt * s.speed * (curActive ? 1.5 : 0.75) * (reduceMotion ? 0 : 1);
        if (s.z > 14) {
          s.z = -70;
          s.x = (Math.random() - 0.5) * 28;
          s.y = -2 + Math.random() * 12;
        }
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, curActive ? 1.35 : 0.8);
        _dummy.updateMatrix();
        streaksMesh.setMatrixAt(i, _dummy.matrix);
      }
      streaksMesh.instanceMatrix.needsUpdate = true;

      // Animate 3D rain streaks
      rainMesh.visible = isRain;
      if (isRain) {
        for (let i = 0; i < rainCount; i++) {
          const r = rainData[i];
          r.y -= dt * r.speed;
          r.x -= dt * 3.8;
          if (r.y < -6) {
            r.y = 15;
            r.x = (Math.random() - 0.5) * 32;
          }
          _dummy.position.set(r.x, r.y, r.z);
          _dummy.rotation.set(0, 0, -0.22);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Hero vehicle choreography & strobes
      const targetStageY = curMode === 'flight' ? 1.35 : -2.65;
      const targetStageX = curMode === 'flight' ? 2.6 : 2.3;
      const targetRoll =
        curMode === 'flight'
          ? Math.sin(elapsed * 0.75) * 0.085 - pointerX * 0.06
          : Math.sin(elapsed * 1.4) * 0.012;
      const targetPitch =
        curMode === 'flight'
          ? Math.cos(elapsed * 0.9) * 0.035 + (curActive && curProgress < 0.12 ? 0.14 : curProgress > 0.88 ? -0.1 : 0)
          : 0;

      vehicleRoll = THREE.MathUtils.damp(vehicleRoll, targetRoll, 4.5, dt);
      vehiclePitch = THREE.MathUtils.damp(vehiclePitch, targetPitch, 4.5, dt);

      vehicleStage.position.set(
        targetStageX + Math.sin(elapsed * 0.55) * (curMode === 'flight' ? 0.45 : 0.08),
        targetStageY + Math.cos(elapsed * 0.9) * (curMode === 'flight' ? 0.28 : 0.04),
        curMode === 'flight' ? 0.5 : 1.2
      );
      vehicleStage.rotation.set(vehiclePitch, -0.58, vehicleRoll);

      // Blink navigation strobes on aircraft
      if (curMode === 'flight') {
        const pulse = Math.sin(elapsed * 6.0) > 0.65 ? 1.45 : 0.55;
        airliner.strobes.forEach((s) => s.scale.setScalar(pulse));
      } else {
        const activeHandles = curMode === 'train' ? train : bus;
        activeHandles.wheels.forEach((w) => {
          w.rotation.x += dt * worldSpeed * 0.7;
        });
      }

      // Smooth exponential camera damping + pointer parallax
      const targetCamX = (curMode === 'flight' ? -0.8 : -1.1) + pointerX * 0.85;
      const targetCamY = (curMode === 'flight' ? 2.75 : 0.45) - pointerY * 0.45;
      const targetCamZ = curMode === 'flight' ? 10.6 : 9.4;
      const targetFov = curActive && !curPaused ? 56 : 50;

      camX = THREE.MathUtils.damp(camX, targetCamX, 3.2, dt);
      camY = THREE.MathUtils.damp(camY, targetCamY, 3.2, dt);
      camZ = THREE.MathUtils.damp(camZ, targetCamZ, 3.2, dt);
      camFov = THREE.MathUtils.damp(camFov, targetFov, 2.8, dt);

      camera.position.set(camX, camY, camZ);
      if (Math.abs(camera.fov - camFov) > 0.05) {
        camera.fov = camFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(0.7, curMode === 'flight' ? 1.0 : -1.5, -6);

      renderer.render(scene, camera);

      if (!reduceMotion) {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      }
    };

    if (reduceMotion) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (contextLost) {
    return null;
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={className ?? 'pointer-events-none fixed inset-0 z-0 h-full w-full'}
    />
  );
};
