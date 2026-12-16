import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AirportRunwayHandles,
  CorridorHandles,
  createAirlinerGroup,
  createAirportRunwayGroup,
  createBusCorridor,
  createBusGroup,
  createBusTerminalGroup,
  createFlightTerrainChunk,
  createTrainCorridor,
  createTrainGroup,
  createTrainStationGroup,
  StationTerminalHandles,
  updatePlaceSignboard,
  VehicleHandles,
} from './sky3d/worldBuilders';
import { JourneyPhase, TravelMode } from '../types';

interface Sky3DProps {
  mode: TravelMode;
  weather?: 'clear' | 'rain' | 'cloudy';
  progress?: number;
  phase?: JourneyPhase;
  fromCode?: string;
  fromName?: string;
  toCode?: string;
  toName?: string;
  isActive?: boolean;
  isPaused?: boolean;
  className?: string;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  precision lowp float;
  varying vec3 vWorldDir;
  uniform float uDaylight;
  uniform float uTwilight;
  uniform float uRain;
  uniform float uCloudy;
  uniform vec3 uSunDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float up = max(dir.y, 0.0);

    vec3 nightTop = vec3(0.012, 0.022, 0.058);
    vec3 nightHoriz = vec3(0.038, 0.064, 0.135);

    vec3 twiTop = vec3(0.085, 0.105, 0.25);
    vec3 twiHoriz = vec3(0.86, 0.41, 0.22);

    vec3 dayTop = vec3(0.07, 0.27, 0.58);
    vec3 dayHoriz = vec3(0.45, 0.72, 0.94);

    vec3 topCol = mix(nightTop, dayTop, uDaylight);
    topCol = mix(topCol, twiTop, uTwilight * 0.85);

    vec3 horizCol = mix(nightHoriz, dayHoriz, uDaylight);
    horizCol = mix(horizCol, twiHoriz, uTwilight);

    float storm = clamp(uRain * 0.75 + uCloudy * 0.4, 0.0, 0.85);
    vec3 stormTop = mix(vec3(0.02, 0.03, 0.06), vec3(0.09, 0.13, 0.20), uDaylight);
    vec3 stormHoriz = mix(vec3(0.05, 0.07, 0.12), vec3(0.18, 0.24, 0.33), uDaylight);
    topCol = mix(topCol, stormTop, storm);
    horizCol = mix(horizCol, stormHoriz, storm);

    vec3 col = mix(horizCol, topCol, sqrt(up));

    float sunCos = max(dot(dir, uSunDir), 0.0);
    float corona = pow(sunCos, 6.0) * (0.12 + 0.34 * uTwilight + 0.12 * uDaylight) * (1.0 - storm * 0.85);
    float disc = smoothstep(0.9982, 0.9994, sunCos) * (1.0 - storm * 0.9);
    vec3 bodyTint = mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.82, 0.56), clamp(uDaylight + uTwilight, 0.0, 1.0));
    col += bodyTint * (corona + disc * mix(0.75, 1.35, clamp(uDaylight + uTwilight, 0.0, 1.0)));

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Zero-GC reusable math objects
const _dummy = new THREE.Object3D();
const _sunDir = new THREE.Vector3();
const _fogColor = new THREE.Color();
const _stormFog = new THREE.Color(0x0b1220);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function getLocalSkyState(date: Date): { daylight: number; twilight: number } {
  const h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

  let daylight = 0;
  let twilight = 0;

  if (h >= 5.0 && h < 6.75) {
    daylight = smoothstep(5.0, 6.75, h) * 0.65;
    twilight = Math.sin(THREE.MathUtils.clamp((h - 5.0) / 1.75, 0, 1) * Math.PI);
  } else if (h >= 6.75 && h < 17.25) {
    const mid = (h - 6.75) / 10.5;
    daylight = 0.65 + 0.35 * Math.sin(mid * Math.PI);
    twilight = 0;
  } else if (h >= 17.25 && h < 19.75) {
    daylight = (1 - smoothstep(17.25, 19.75, h)) * 0.65;
    twilight = Math.sin(THREE.MathUtils.clamp((h - 17.25) / 2.5, 0, 1) * Math.PI);
  } else {
    daylight = 0;
    twilight = 0;
  }

  return { daylight, twilight };
}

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
  phase = 'idle',
  fromCode = 'DEL',
  fromName = 'New Delhi',
  toCode = 'BOM',
  toName = 'Mumbai',
  isActive = false,
  isPaused = false,
  className,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    mode,
    weather,
    progress,
    phase,
    fromCode,
    fromName,
    toCode,
    toName,
    isActive,
    isPaused,
  });
  propsRef.current = {
    mode,
    weather,
    progress,
    phase,
    fromCode,
    fromName,
    toCode,
    toName,
    isActive,
    isPaused,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let isMobileViewport = container.clientWidth < 768 || isCoarsePointer;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileViewport,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    const updatePixelRatio = () => {
      const targetRatio = isSoftwareGl || isMobileViewport ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
      renderer.setPixelRatio(targetRatio);
    };

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    updatePixelRatio();
    renderer.shadowMap.enabled = false;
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

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x091124, 0.011);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(
      50,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      220
    );

    const hemiLight = new THREE.HemisphereLight(0x8ec5fc, 0x0b1220, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.7);
    sunLight.position.set(16, 18, -14);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.6);
    rimLight.position.set(-10, 6, 14);
    scene.add(rimLight);

    // 1. Featherweight Atmospheric Sky Dome
    const skyGeo = new THREE.SphereGeometry(155, 20, 14);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uDaylight: { value: 0 },
        uTwilight: { value: 0 },
        uRain: { value: 0 },
        uCloudy: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.35, 0.3, -0.85) },
      },
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Lightweight 3D Starfield Points
    const starCount = 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      const r = 135;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 1.15,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 2. FLIGHT-ONLY World (Cruise Alpine Terrain + Airport Runway Stage)
    const flightWorld = new THREE.Group();
    const terrainDepth = 96;
    const terrainA = createFlightTerrainChunk(104, terrainDepth, 22, 18);
    const terrainB = createFlightTerrainChunk(104, terrainDepth, 22, 18);
    terrainA.position.set(0, -10.5, -18);
    terrainB.position.set(0, -10.5, -18 - terrainDepth);
    flightWorld.add(terrainA, terrainB);

    const cityLightCount = 44;
    const cityGeo = new THREE.SphereGeometry(0.11, 4, 4);
    const cityMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const cityLights = new THREE.InstancedMesh(cityGeo, cityMat, cityLightCount);
    cityLights.frustumCulled = false;
    const citySeeds = Array.from({ length: cityLightCount }, (_, i) => ({
      x: (i % 2 === 0 ? 1 : -1) * (4 + Math.random() * 14),
      z: -Math.random() * terrainDepth * 1.4,
      scale: 0.6 + Math.random() * 1.1,
    }));
    cityLights.computeBoundingSphere();
    flightWorld.add(cityLights);
    scene.add(flightWorld);

    const airportRunway: AirportRunwayHandles = createAirportRunwayGroup(maxAniso);
    airportRunway.root.visible = false;
    const flightRunwayStage = new THREE.Group();
    flightRunwayStage.rotation.y = -0.32;
    flightRunwayStage.add(airportRunway.root);

    // Sky Clouds
    const cloudClusterCount = 12;
    const puffsPerCluster = 2;
    const puffGeo = new THREE.IcosahedronGeometry(1.15, 1);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.66,
    });
    const cloudsMesh = new THREE.InstancedMesh(puffGeo, puffMat, cloudClusterCount * puffsPerCluster);
    cloudsMesh.frustumCulled = false;
    const cloudData = Array.from({ length: cloudClusterCount }, (_, ci) => ({
      x: (Math.random() - 0.5) * 60,
      y: Math.random() * 6.5,
      z: -12 - Math.random() * 96,
      speed: 0.6 + Math.random() * 0.6,
      puffs: Array.from({ length: puffsPerCluster }, (__, pi) => ({
        ox: (pi - 0.5) * 1.35,
        oy: (Math.random() - 0.5) * 0.45,
        oz: (Math.random() - 0.5) * 0.8,
        sx: 1.35 + Math.random() * 1.0,
        sy: 0.52 + Math.random() * 0.3,
        sz: 0.95 + Math.random() * 0.7,
      })),
      id: ci,
    }));
    cloudsMesh.computeBoundingSphere();
    scene.add(cloudsMesh);

    // 3. TRAIN & BUS Corridors + Station/Terminal Stages + Hero Vehicles
    const trainCorridor: CorridorHandles = createTrainCorridor();
    const trainStation: StationTerminalHandles = createTrainStationGroup(maxAniso);
    trainStation.root.visible = false;

    const busCorridor: CorridorHandles = createBusCorridor();
    const busTerminal: StationTerminalHandles = createBusTerminalGroup(maxAniso);
    busTerminal.root.visible = false;

    const airliner: VehicleHandles = createAirlinerGroup();
    const train: VehicleHandles = createTrainGroup();
    const bus: VehicleHandles = createBusGroup();

    // Put airliner inside flightRunwayStage during takeoff/landing? Better: keep airliner in flightStage
    // so cruise yaw (-0.56) and runway alignment share clean world space!
    flightRunwayStage.add(airliner.root);

    const trainStage = new THREE.Group();
    trainStage.rotation.y = -0.35;
    trainStage.add(trainCorridor.root, trainStation.root, train.root);

    const busStage = new THREE.Group();
    busStage.rotation.y = -0.35;
    busStage.add(busCorridor.root, busTerminal.root, bus.root);

    scene.add(flightRunwayStage, trainStage, busStage);

    // Wind streaks & Rain
    const streakCount = 24;
    const streakGeo = new THREE.BoxGeometry(0.022, 0.022, 2.2);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const streaksMesh = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    streaksMesh.frustumCulled = false;
    const streakData = Array.from({ length: streakCount }, () => ({
      x: (Math.random() - 0.5) * 24,
      y: 0.5 + Math.random() * 9,
      z: -Math.random() * 64,
      speed: 18 + Math.random() * 16,
    }));
    streaksMesh.computeBoundingSphere();
    scene.add(streaksMesh);

    const rainCount = 72;
    const rainGeo = new THREE.BoxGeometry(0.016, 0.85, 0.016);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    rainMesh.frustumCulled = false;
    const rainData = Array.from({ length: rainCount }, () => ({
      x: (Math.random() - 0.5) * 28,
      y: Math.random() * 18 - 2,
      z: 6 - Math.random() * 40,
      speed: 22 + Math.random() * 10,
    }));
    rainMesh.computeBoundingSphere();
    scene.add(rainMesh);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (isCoarsePointer) return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let viewAspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      viewAspect = w / h;
      isMobileViewport = w < 768 || isCoarsePointer;
      updatePixelRatio();
      camera.aspect = viewAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    onResize();
    window.addEventListener('resize', onResize);

    let camX = -0.8;
    let camY = 2.4;
    let camZ = 10.2;
    let camFov = 50;
    let lookX = 0.6;
    let lookY = 1.2;
    let vehicleRoll = 0;
    let vehiclePitch = 0;
    let terrainOffset = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    // Phase choreography clock
    let trackedPhase: JourneyPhase = propsRef.current.phase ?? 'idle';
    let phaseElapsed = 0;
    let lastSignSignature = '';

    // Station / bay / runway scrolling Z anchors
    let stationZ = 0;
    let busBayZ = 0;
    let runwaySignZ = -2.5;

    let skyState = getLocalSkyState(new Date());
    let lastClockSync = performance.now();

    const syncSignboards = (curMode: TravelMode, curPhase: JourneyPhase, fCode: string, fName: string, tCode: string, tName: string) => {
      const isArrival = curPhase === 'arriving';
      const role = isArrival ? 'ARRIVAL · DESTINATION' : 'DEPARTURE · ORIGIN';
      const code = isArrival ? tCode : fCode;
      const name = isArrival ? tName : fName;
      const sig = `${curMode}|${role}|${code}|${name}`;
      if (sig === lastSignSignature) return;
      lastSignSignature = sig;

      if (curMode === 'flight') {
        updatePlaceSignboard(airportRunway.signboard, 'flight', role, code, name);
      } else if (curMode === 'train') {
        updatePlaceSignboard(trainStation.signboard, 'train', role, code, name);
      } else {
        updatePlaceSignboard(busTerminal.signboard, 'bus', role, code, name);
      }
    };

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

    const scheduleNext = () => {
      if (disposed || reduceMotion || document.hidden) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      if (now - lastClockSync > 10000) {
        skyState = getLocalSkyState(new Date());
        lastClockSync = now;
      }

      const {
        mode: curMode,
        weather: curWeather,
        progress: curProgress,
        phase: curPhase = 'idle',
        fromCode: fCode = 'DEL',
        fromName: fName = 'New Delhi',
        toCode: tCode = 'BOM',
        toName: tName = 'Mumbai',
        isActive: curActive,
        isPaused: curPaused,
      } = propsRef.current;

      if (curPhase !== trackedPhase) {
        trackedPhase = curPhase;
        phaseElapsed = 0;
        if (curPhase === 'departing') {
          stationZ = 0;
          busBayZ = 0;
          runwaySignZ = -2.5;
        } else if (curPhase === 'arriving') {
          stationZ = 42;
          busBayZ = 38;
          runwaySignZ = 24;
        }
      }
      phaseElapsed += dt;

      syncSignboards(curMode, curPhase, fCode, fName, tCode, tName);

      const isDeparting = curPhase === 'departing';
      const isArriving = curPhase === 'arriving';
      const depT = isDeparting ? THREE.MathUtils.clamp(phaseElapsed / 4.8, 0, 1) : 1;
      const arrT = isArriving ? THREE.MathUtils.clamp(phaseElapsed / 4.0, 0, 1) : 0;

      // Adaptive mobile particle scaling
      const activeCloudClusters = isMobileViewport ? 7 : cloudClusterCount;
      const activeStreaks = isMobileViewport ? 12 : streakCount;
      const activeRain = isMobileViewport ? 36 : rainCount;
      const activeCityLights = isMobileViewport ? 22 : cityLightCount;

      cloudsMesh.count = activeCloudClusters * puffsPerCluster;
      streaksMesh.count = activeStreaks;
      rainMesh.count = activeRain;
      cityLights.count = activeCityLights;

      let phaseMotionScale = curPaused ? 0.12 : curActive ? 1.25 : 0.78;
      if (isDeparting) {
        phaseMotionScale = 0.06 + Math.pow(depT, 1.55) * 1.45;
      } else if (isArriving) {
        phaseMotionScale = Math.max(0.05, 1.25 * (1 - Math.pow(arrT, 1.35)));
      }
      const motionScale = reduceMotion ? 0 : phaseMotionScale;
      elapsed += dt * motionScale;

      const { daylight, twilight } = skyState;
      const isRain = curWeather === 'rain';
      const isCloudy = curWeather === 'cloudy';
      const nightFactor = smoothstep(0.35, 0.0, daylight);

      const bodyElev = daylight > 0.05 ? THREE.MathUtils.lerp(-0.08, 0.62, daylight) : 0.34;
      _sunDir.set(0.32, bodyElev, -0.88).normalize();
      skyMat.uniforms.uDaylight.value = daylight;
      skyMat.uniforms.uTwilight.value = twilight;
      skyMat.uniforms.uRain.value = isRain ? 1.0 : 0.0;
      skyMat.uniforms.uCloudy.value = isCloudy ? 1.0 : 0.0;
      skyMat.uniforms.uSunDir.value.copy(_sunDir);

      starField.visible = nightFactor > 0.03 && !isRain;
      starMat.opacity = nightFactor * (isCloudy ? 0.35 : 0.95);
      starField.rotation.y += dt * 0.004;

      sunLight.position.copy(_sunDir).multiplyScalar(28);
      sunLight.intensity = THREE.MathUtils.lerp(0.38, 2.0, daylight) * (isRain ? 0.55 : 1.0);
      sunLight.color.setHSL(
        THREE.MathUtils.lerp(0.61, 0.09, twilight * 0.9 + nightFactor * 0.05),
        THREE.MathUtils.lerp(0.22, 0.85, twilight),
        THREE.MathUtils.lerp(0.65, 0.94, daylight)
      );
      hemiLight.intensity = THREE.MathUtils.lerp(0.28, 0.85, daylight);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(0.9, 1.12, daylight);

      _fogColor.setRGB(
        THREE.MathUtils.lerp(0.025, 0.38, daylight) + twilight * 0.25,
        THREE.MathUtils.lerp(0.045, 0.55, daylight) + twilight * 0.11,
        THREE.MathUtils.lerp(0.11, 0.78, daylight)
      );
      if (isRain || isCloudy) {
        _fogColor.lerp(_stormFog, isRain ? 0.65 : 0.35);
      }
      fog.color.copy(_fogColor);
      fog.density = isRain ? 0.016 : isCloudy ? 0.013 : 0.0095;

      const isFlight = curMode === 'flight';
      const isTrain = curMode === 'train';
      const isBus = curMode === 'bus';

      flightRunwayStage.visible = isFlight;
      flightWorld.visible = isFlight && !(isDeparting && depT < 0.65) && !(isArriving && arrT > 0.35);
      trainStage.visible = isTrain;
      busStage.visible = isBus;

      const worldSpeed = (isFlight ? 14 : isTrain ? 22 : 16) * motionScale;

      if (isFlight) {
        const showRunway = isDeparting || isArriving;
        airportRunway.root.visible = showRunway;

        if (flightWorld.visible) {
          terrainOffset = (terrainOffset + dt * worldSpeed) % terrainDepth;
          terrainA.position.z = -18 - terrainOffset;
          terrainB.position.z = -18 - terrainOffset + terrainDepth;

          const cityGlow = Math.max(0.08, nightFactor);
          cityMat.color.setRGB(1.0 * cityGlow, 0.85 * cityGlow, 0.5 * cityGlow);
          for (let i = 0; i < activeCityLights; i++) {
            const c = citySeeds[i];
            c.z -= dt * worldSpeed;
            if (c.z < -terrainDepth * 1.3) c.z += terrainDepth * 1.4;
            _dummy.position.set(c.x, -9.8, c.z);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(c.scale * (0.65 + 0.35 * nightFactor));
            _dummy.updateMatrix();
            cityLights.setMatrixAt(i, _dummy.matrix);
          }
          cityLights.instanceMatrix.needsUpdate = true;
        }

        if (showRunway) {
          const runwayRollSpeed = isDeparting
            ? 2.2 + Math.pow(depT, 1.7) * 32
            : Math.max(1.2, 26 * (1 - Math.pow(arrT, 1.3)));

          for (let i = 0; i < airportRunway.dashZ.length; i++) {
            airportRunway.dashZ[i] -= dt * runwayRollSpeed;
            if (airportRunway.dashZ[i] < 28 - airportRunway.runwayLength) {
              airportRunway.dashZ[i] += airportRunway.runwayLength;
            }
            _dummy.position.set(0, 0.01, airportRunway.dashZ[i]);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            airportRunway.dashes.setMatrixAt(i, _dummy.matrix);
          }
          airportRunway.dashes.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < airportRunway.lightZ.length; i++) {
            airportRunway.lightZ[i] -= dt * runwayRollSpeed;
            if (airportRunway.lightZ[i] < 28 - airportRunway.runwayLength) {
              airportRunway.lightZ[i] += airportRunway.runwayLength;
            }
            const side = i % 2 === 0 ? -3.45 : 3.45;
            _dummy.position.set(side, 0.09, airportRunway.lightZ[i]);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            airportRunway.edgeLights.setMatrixAt(i, _dummy.matrix);
          }
          airportRunway.edgeLights.instanceMatrix.needsUpdate = true;

          if (isDeparting) {
            runwaySignZ = Math.max(-24, -2.5 - Math.pow(Math.max(0, depT - 0.16), 1.4) * 30);
            airportRunway.signboard.root.position.set(-4.65, 0, runwaySignZ);
            const dropY = depT > 0.5 ? -smoothstep(0.5, 0.96, depT) * 10.5 : 0;
            airportRunway.root.position.set(0, dropY, 0);
          } else {
            runwaySignZ = THREE.MathUtils.lerp(24, -1.6, smoothstep(0.25, 0.95, arrT));
            airportRunway.signboard.root.position.set(-4.65, 0, runwaySignZ);
            const riseY = -10.5 * (1 - smoothstep(0.0, 0.48, arrT));
            airportRunway.root.position.set(0, riseY, 0);
          }
        }

        // Airliner pose across departing / cruising / arriving
        let planeX = 2.0 + Math.sin(elapsed * 0.55) * 0.45;
        let planeY = 1.4 + Math.cos(elapsed * 0.9) * 0.25;
        let planeYaw = -0.56;
        let targetPitch = Math.cos(elapsed * 0.9) * 0.03;
        let targetRoll = Math.sin(elapsed * 0.75) * 0.09 - pointerX * 0.06;

        if (isDeparting) {
          planeX = THREE.MathUtils.lerp(0, 1.4, smoothstep(0.6, 1.0, depT));
          planeYaw = THREE.MathUtils.lerp(0.0, -0.35, smoothstep(0.6, 1.0, depT));
          const climbPhase = smoothstep(0.45, 0.95, depT);
          planeY = THREE.MathUtils.lerp(0.49, 2.05, climbPhase);
          targetPitch =
            depT < 0.42
              ? 0.01
              : depT < 0.76
                ? -smoothstep(0.42, 0.65, depT) * 0.24 // nose tilts up (+Z forward -> negative rotation.x raises nose!)
                : THREE.MathUtils.lerp(-0.24, -0.06, smoothstep(0.76, 1.0, depT));
          targetRoll = smoothstep(0.68, 1.0, depT) * 0.06;
          if (airliner.gearGroup) {
            airliner.gearGroup.visible = depT < 0.74;
          }
        } else if (isArriving) {
          planeX = THREE.MathUtils.lerp(0.9, 0, smoothstep(0.0, 0.45, arrT));
          planeYaw = THREE.MathUtils.lerp(-0.22, 0, smoothstep(0.0, 0.45, arrT));
          const descPhase = smoothstep(0.0, 0.56, arrT);
          planeY = THREE.MathUtils.lerp(2.25, 0.49, descPhase);
          targetPitch =
            arrT < 0.38
              ? 0.14 // gentle nose-down descent
              : arrT < 0.62
                ? THREE.MathUtils.lerp(0.14, -0.09, smoothstep(0.38, 0.56, arrT)) // flare before touchdown
                : THREE.MathUtils.lerp(-0.09, 0, smoothstep(0.62, 0.85, arrT));
          targetRoll = 0;
          if (airliner.gearGroup) {
            airliner.gearGroup.visible = arrT > 0.12;
          }
        } else {
          if (airliner.gearGroup) {
            airliner.gearGroup.visible = false;
          }
          if (curActive && curProgress < 0.12) targetPitch -= 0.08;
          else if (curProgress > 0.88) targetPitch += 0.07;
        }

        vehicleRoll = THREE.MathUtils.damp(vehicleRoll, targetRoll, 4.5, dt);
        vehiclePitch = THREE.MathUtils.damp(vehiclePitch, targetPitch, 4.5, dt);

        airliner.root.position.set(planeX, planeY, 0.4);
        airliner.root.rotation.set(vehiclePitch, planeYaw, vehicleRoll);

        const exhaustScale = isDeparting ? 0.9 + depT * 0.65 : isArriving ? 0.6 : 1.0;
        airliner.exhausts?.forEach((ex) => {
          ex.scale.set(exhaustScale, exhaustScale, exhaustScale);
        });

        const pulse = Math.sin(elapsed * 6.0) > 0.65 ? 1.45 : 0.55;
        airliner.strobes.forEach((s) => s.scale.setScalar(pulse));
      }

      if (
        isTrain &&
        trainCorridor.sleepers &&
        trainCorridor.sleeperZ &&
        trainCorridor.poles &&
        trainCorridor.poleZ &&
        trainCorridor.trees &&
        trainCorridor.treeData
      ) {
        const len = trainCorridor.trackLength;
        for (let i = 0; i < trainCorridor.sleeperZ.length; i++) {
          trainCorridor.sleeperZ[i] -= dt * worldSpeed;
          if (trainCorridor.sleeperZ[i] < 12 - len) trainCorridor.sleeperZ[i] += len;
          _dummy.position.set(0, -0.01, trainCorridor.sleeperZ[i]);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          trainCorridor.sleepers.setMatrixAt(i, _dummy.matrix);
        }
        trainCorridor.sleepers.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < trainCorridor.poleZ.length; i++) {
          trainCorridor.poleZ[i] -= dt * worldSpeed;
          if (trainCorridor.poleZ[i] < 12 - len) trainCorridor.poleZ[i] += len;
          _dummy.position.set(-1.65, 1.55, trainCorridor.poleZ[i]);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          trainCorridor.poles.setMatrixAt(i, _dummy.matrix);
        }
        trainCorridor.poles.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < trainCorridor.treeData.length; i++) {
          const t = trainCorridor.treeData[i];
          t.z -= dt * worldSpeed;
          if (t.z < 12 - len) t.z += len;
          _dummy.position.set(t.x, 1.3 * t.s, t.z);
          _dummy.rotation.set(0, i, 0);
          _dummy.scale.setScalar(t.s);
          _dummy.updateMatrix();
          trainCorridor.trees.setMatrixAt(i, _dummy.matrix);
        }
        trainCorridor.trees.instanceMatrix.needsUpdate = true;

        if (isDeparting) {
          trainStation.root.visible = true;
          stationZ -= dt * worldSpeed * 0.92;
          trainStation.root.position.set(0, 0, stationZ);
        } else if (isArriving) {
          trainStation.root.visible = true;
          stationZ = THREE.MathUtils.lerp(42, 0, smoothstep(0.05, 0.96, arrT));
          trainStation.root.position.set(0, 0, stationZ);
        } else {
          trainStation.root.visible = false;
        }

        const rumble = isDeparting ? depT : isArriving ? 1 - arrT : 1;
        train.root.position.set(0, 0.05 + Math.sin(elapsed * 11) * 0.012 * rumble, 0.5);
        train.root.rotation.set(0, 0, Math.sin(elapsed * 2.2) * 0.01 * rumble);
        train.wheels.forEach((w) => {
          w.rotation.x += dt * worldSpeed * 0.85;
        });
      }

      if (
        isBus &&
        busCorridor.dashes &&
        busCorridor.dashZ &&
        busCorridor.poles &&
        busCorridor.lamps &&
        busCorridor.lampZ &&
        busCorridor.trees &&
        busCorridor.treeData
      ) {
        const len = busCorridor.trackLength;
        for (let i = 0; i < busCorridor.dashZ.length; i++) {
          busCorridor.dashZ[i] -= dt * worldSpeed;
          if (busCorridor.dashZ[i] < 12 - len) busCorridor.dashZ[i] += len;
          _dummy.position.set(0, 0.006, busCorridor.dashZ[i]);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          busCorridor.dashes.setMatrixAt(i, _dummy.matrix);
        }
        busCorridor.dashes.instanceMatrix.needsUpdate = true;

        if (busCorridor.lampBulbMat) {
          const lampGlow = 0.25 + 0.75 * nightFactor;
          busCorridor.lampBulbMat.color.setRGB(1.0 * lampGlow, 0.9 * lampGlow, 0.55 * lampGlow);
        }

        for (let i = 0; i < busCorridor.lampZ.length; i++) {
          busCorridor.lampZ[i] -= dt * worldSpeed;
          if (busCorridor.lampZ[i] < 12 - len) busCorridor.lampZ[i] += len;
          _dummy.position.set(3.2, 1.78, busCorridor.lampZ[i]);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          busCorridor.poles.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(2.95, 3.55, busCorridor.lampZ[i]);
          _dummy.scale.setScalar(0.8 + 0.4 * nightFactor);
          _dummy.updateMatrix();
          busCorridor.lamps.setMatrixAt(i, _dummy.matrix);
        }
        busCorridor.poles.instanceMatrix.needsUpdate = true;
        busCorridor.lamps.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < busCorridor.treeData.length; i++) {
          const t = busCorridor.treeData[i];
          t.z -= dt * worldSpeed;
          if (t.z < 12 - len) t.z += len;
          _dummy.position.set(t.x, 1.4 * t.s, t.z);
          _dummy.rotation.set(0, i, 0);
          _dummy.scale.setScalar(t.s);
          _dummy.updateMatrix();
          busCorridor.trees.setMatrixAt(i, _dummy.matrix);
        }
        busCorridor.trees.instanceMatrix.needsUpdate = true;

        let busX = 1.15;
        let busSteerYaw = 0;
        if (isDeparting) {
          busTerminal.root.visible = true;
          busBayZ -= dt * worldSpeed * 0.9;
          busTerminal.root.position.set(0, 0, busBayZ);
          const pullOut = smoothstep(0.18, 0.72, depT);
          busX = THREE.MathUtils.lerp(1.95, 1.15, pullOut);
          busSteerYaw = Math.sin(pullOut * Math.PI) * 0.14;
        } else if (isArriving) {
          busTerminal.root.visible = true;
          busBayZ = THREE.MathUtils.lerp(38, 0, smoothstep(0.05, 0.96, arrT));
          busTerminal.root.position.set(0, 0, busBayZ);
          const pullIn = smoothstep(0.5, 0.95, arrT);
          busX = THREE.MathUtils.lerp(1.15, 1.95, pullIn);
          busSteerYaw = -Math.sin(pullIn * Math.PI) * 0.14;
        } else {
          busTerminal.root.visible = false;
        }

        const roadBounce = isDeparting ? depT : isArriving ? 1 - arrT : 1;
        bus.root.position.set(busX, Math.abs(Math.sin(elapsed * 8)) * 0.015 * roadBounce, 0.8);
        bus.root.rotation.set(0, busSteerYaw, 0);
        bus.wheels.forEach((w) => {
          w.rotation.x += dt * worldSpeed * 0.75;
        });
      }

      const cloudBright = isRain
        ? THREE.MathUtils.lerp(0.1, 0.28, daylight)
        : isCloudy
          ? THREE.MathUtils.lerp(0.14, 0.56, daylight)
          : THREE.MathUtils.lerp(0.1, 0.94, daylight);
      puffMat.color.setRGB(
        cloudBright + twilight * 0.24,
        cloudBright + twilight * 0.08,
        cloudBright + nightFactor * 0.04
      );
      puffMat.opacity = isCloudy || isRain ? 0.8 : isFlight ? 0.72 : 0.48;

      let puffIdx = 0;
      for (let ci = 0; ci < activeCloudClusters; ci++) {
        const cl = cloudData[ci];
        cl.z -= dt * (worldSpeed * (isFlight ? 0.45 : 0.16) + cl.speed * 1.5);
        if (cl.z < -96) {
          cl.z = 16;
          cl.x = (Math.random() - 0.5) * 60;
        }
        const yBase = isFlight ? (isDeparting && depT < 0.7 ? 2.4 : -2.4) : 8.5;
        for (let pi = 0; pi < puffsPerCluster; pi++) {
          const p = cl.puffs[pi];
          _dummy.position.set(cl.x + p.ox, cl.y + yBase + p.oy, cl.z + p.oz);
          _dummy.rotation.set(0, ci * 0.4 + pi * 0.7, 0);
          _dummy.scale.set(p.sx, p.sy, p.sz);
          _dummy.updateMatrix();
          cloudsMesh.setMatrixAt(puffIdx++, _dummy.matrix);
        }
      }
      cloudsMesh.instanceMatrix.needsUpdate = true;

      streakMat.opacity = curActive && !curPaused ? 0.3 : 0.14;
      for (let i = 0; i < activeStreaks; i++) {
        const s = streakData[i];
        s.z -= dt * s.speed * (curActive || isDeparting ? 1.35 : 0.65) * (reduceMotion ? 0 : 1);
        if (s.z < -64) {
          s.z = 14;
          s.x = (Math.random() - 0.5) * 24;
          s.y = 0.5 + Math.random() * 9;
        }
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, curActive ? 1.3 : 0.8);
        _dummy.updateMatrix();
        streaksMesh.setMatrixAt(i, _dummy.matrix);
      }
      streaksMesh.instanceMatrix.needsUpdate = true;

      rainMesh.visible = isRain;
      if (isRain) {
        for (let i = 0; i < activeRain; i++) {
          const r = rainData[i];
          r.y -= dt * r.speed;
          r.x -= dt * 3.5;
          if (r.y < -2) {
            r.y = 16;
            r.x = (Math.random() - 0.5) * 28;
          }
          _dummy.position.set(r.x, r.y, r.z);
          _dummy.rotation.set(0, 0, -0.2);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Portrait / narrow mobile camera compensation so full wings/carriages/signs fit cleanly
      const portraitPullback = viewAspect < 0.85 ? THREE.MathUtils.clamp((0.85 - viewAspect) * 6.5, 0, 3.6) : 0;
      const portraitFovBoost = viewAspect < 0.85 ? 6 : 0;

      let targetCamX = (isFlight ? -0.9 : -3.4) + pointerX * 0.65;
      let targetCamY = (isFlight ? 2.55 : isTrain ? 2.15 : 2.05) - pointerY * 0.35;
      let targetCamZ = (isFlight ? 10.2 : 8.8) + portraitPullback;
      let targetLookX = isFlight ? 0.55 : 0.45;
      let targetLookY = isFlight ? 1.1 : 0.75;
      let targetFov = (curActive && !curPaused ? 53 : 49) + portraitFovBoost;

      if (isFlight && (isDeparting || isArriving)) {
        targetCamX = -3.6 - portraitPullback * 0.4;
        targetCamY = 2.35;
        targetCamZ = 10.4 + portraitPullback;
        targetLookX = -0.35;
        targetLookY = isDeparting ? THREE.MathUtils.lerp(0.85, 1.45, depT) : THREE.MathUtils.lerp(1.4, 0.85, arrT);
        targetFov = (isDeparting ? 50 + depT * 5 : 53 - arrT * 4) + portraitFovBoost;
      } else if ((isTrain || isBus) && (isDeparting || isArriving)) {
        targetCamX = -4.2 - portraitPullback * 0.35;
        targetCamY = 2.35;
        targetCamZ = 9.8 + portraitPullback;
        targetLookX = 0.65;
        targetLookY = 0.95;
      }

      camX = THREE.MathUtils.damp(camX, targetCamX, 3.6, dt);
      camY = THREE.MathUtils.damp(camY, targetCamY, 3.6, dt);
      camZ = THREE.MathUtils.damp(camZ, targetCamZ, 3.6, dt);
      lookX = THREE.MathUtils.damp(lookX, targetLookX, 3.6, dt);
      lookY = THREE.MathUtils.damp(lookY, targetLookY, 3.6, dt);
      camFov = THREE.MathUtils.damp(camFov, targetFov, 2.8, dt);

      camera.position.set(camX, camY, camZ);
      if (Math.abs(camera.fov - camFov) > 0.05) {
        camera.fov = camFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(lookX, lookY, -3.5);

      renderer.render(scene, camera);
      scheduleNext();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      } else if (!disposed && !reduceMotion) {
        lastTime = performance.now();
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (reduceMotion) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      [airportRunway.signboard.texture, trainStation.signboard.texture, busTerminal.signboard.texture].forEach((t) =>
        t.dispose()
      );

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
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
