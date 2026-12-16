import * as THREE from 'three';
import { TravelMode } from '../../types';

export interface VehicleHandles {
  root: THREE.Group;
  strobes: THREE.Mesh[];
  wheels: THREE.Object3D[];
  gearGroup?: THREE.Group;
  exhausts?: THREE.Mesh[];
}

export interface CorridorHandles {
  root: THREE.Group;
  sleepers?: THREE.InstancedMesh;
  sleeperZ?: Float32Array;
  poles?: THREE.InstancedMesh;
  poleZ?: Float32Array;
  dashes?: THREE.InstancedMesh;
  dashZ?: Float32Array;
  lamps?: THREE.InstancedMesh;
  lampZ?: Float32Array;
  lampBulbMat?: THREE.MeshBasicMaterial;
  trees?: THREE.InstancedMesh;
  treeData?: Array<{ x: number; z: number; s: number }>;
  trackLength: number;
}

export interface SignboardHandles {
  root: THREE.Group;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  accentMat: THREE.MeshBasicMaterial;
}

export interface AirportRunwayHandles {
  root: THREE.Group;
  dashes: THREE.InstancedMesh;
  dashZ: Float32Array;
  edgeLights: THREE.InstancedMesh;
  lightZ: Float32Array;
  signboard: SignboardHandles;
  runwayLength: number;
}

export interface StationTerminalHandles {
  root: THREE.Group;
  signboard: SignboardHandles;
}

export function createPlaceSignboard(maxAnisotropy = 4): SignboardHandles {
  const root = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.32,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.5,
    roughness: 0.4,
  });

  const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const postGeo = new THREE.BoxGeometry(0.11, 1.9, 0.11);
  [-1.18, 1.18].forEach((px) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, 0.95, 0);
    root.add(post);
  });

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.56, 0.14), bezelMat);
  bezel.position.set(0, 1.98, 0);
  root.add(bezel);

  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.08, 0.18), accentMat);
  ledBar.position.set(0, 2.74, 0.01);
  root.add(ledBar);

  const faceGeo = new THREE.PlaneGeometry(3.04, 1.4);
  const faceMat = new THREE.MeshBasicMaterial({ map: texture });
  const faceFront = new THREE.Mesh(faceGeo, faceMat);
  faceFront.position.set(0, 1.98, 0.075);
  root.add(faceFront);

  const faceBack = new THREE.Mesh(faceGeo, faceMat);
  faceBack.position.set(0, 1.98, -0.075);
  faceBack.rotation.y = Math.PI;
  root.add(faceBack);

  return { root, canvas, texture, accentMat };
}

export function updatePlaceSignboard(
  handles: SignboardHandles,
  mode: TravelMode,
  roleText: string,
  code: string,
  cityName: string
) {
  const { canvas, texture, accentMat } = handles;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette =
    mode === 'train'
      ? { bg: '#061a14', band: '#059669', accent: '#34d399', accentHex: 0x34d399, sub: '#a7f3d0' }
      : mode === 'bus'
        ? { bg: '#1c1206', band: '#d97706', accent: '#fbbf24', accentHex: 0xfbbf24, sub: '#fde68a' }
        : { bg: '#081326', band: '#2563eb', accent: '#38bdf8', accentHex: 0x38bdf8, sub: '#bae6fd' };

  accentMat.color.setHex(palette.accentHex);

  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle frame & top status band
  ctx.fillStyle = palette.band;
  ctx.fillRect(0, 0, w, 54);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Header label
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roleText.toUpperCase(), w / 2, 29);

  // Primary hub code / short name
  const displayCode = code.trim() || 'HUB';
  const sameAsCity = displayCode.toLowerCase() === cityName.trim().toLowerCase();

  if (sameAsCity) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 54px "Outfit", system-ui, sans-serif';
    ctx.fillText(cityName.toUpperCase(), w / 2, 138, w - 48);

    ctx.fillStyle = palette.sub;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(mode === 'bus' ? 'EXPRESS BAY' : 'TERMINAL', w / 2, 206);
  } else {
    ctx.fillStyle = palette.accent;
    ctx.font = '800 72px "JetBrains Mono", monospace';
    ctx.fillText(displayCode.toUpperCase(), w / 2, 126, w - 48);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px "Outfit", system-ui, sans-serif';
    ctx.fillText(cityName.toUpperCase(), w / 2, 202, w - 48);
  }

  texture.needsUpdate = true;
}

export function createAirlinerGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const exhausts: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xeef4ff,
    metalness: 0.45,
    roughness: 0.22,
  });

  const liveryMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    metalness: 0.4,
    roughness: 0.32,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    metalness: 0.5,
    roughness: 0.25,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1528,
    metalness: 0.85,
    roughness: 0.1,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.82,
    roughness: 0.32,
  });

  const points: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let r = 0.32;
    if (t < 0.22) {
      r = 0.045 + 0.275 * Math.pow(t / 0.22, 0.72);
    } else if (t > 0.78) {
      const n = (1 - t) / 0.22;
      r = 0.02 + 0.3 * Math.pow(n, 0.55);
    }
    points.push(new THREE.Vector2(r, (t - 0.5) * 4.2));
  }
  const fuselageGeo = new THREE.LatheGeometry(points, 16);
  fuselageGeo.rotateX(Math.PI / 2);
  root.add(new THREE.Mesh(fuselageGeo, bodyMat));

  const stripeGeo = new THREE.CylinderGeometry(0.326, 0.326, 2.2, 14, 1, true, -0.35, 0.7);
  stripeGeo.rotateX(Math.PI / 2);
  const stripe = new THREE.Mesh(stripeGeo, liveryMat);
  stripe.position.set(0, 0.02, 0.05);
  root.add(stripe);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.4), glassMat);
  cockpit.position.set(0, 0.13, 1.48);
  cockpit.rotation.x = 0.28;
  root.add(cockpit);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.42);
  wingShape.lineTo(2.25, -0.72);
  wingShape.lineTo(2.25, -0.98);
  wingShape.lineTo(0, -0.32);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.045,
    bevelEnabled: false,
  });
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, bodyMat);
  rightWing.position.set(0.16, -0.04, 0.18);
  rightWing.rotation.z = 0.045;
  root.add(rightWing);

  const leftWingGeo = wingGeo.clone();
  leftWingGeo.scale(-1, 1, 1);
  const leftWing = new THREE.Mesh(leftWingGeo, bodyMat);
  leftWing.position.set(-0.16, -0.04, 0.18);
  leftWing.rotation.z = -0.045;
  root.add(leftWing);

  const wingletGeo = new THREE.BoxGeometry(0.038, 0.3, 0.22);
  const rWinglet = new THREE.Mesh(wingletGeo, liveryMat);
  rWinglet.position.set(2.38, 0.16, -0.7);
  rWinglet.rotation.set(0, -0.18, -0.22);
  root.add(rWinglet);

  const lWinglet = new THREE.Mesh(wingletGeo, liveryMat);
  lWinglet.position.set(-2.38, 0.16, -0.7);
  lWinglet.rotation.set(0, 0.18, 0.22);
  root.add(lWinglet);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.8, 0);
  tailShape.lineTo(0.3, 0.88);
  tailShape.lineTo(-0.08, 0.88);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.04,
    bevelEnabled: false,
  });
  tailGeo.rotateY(Math.PI / 2);
  const tailFin = new THREE.Mesh(tailGeo, liveryMat);
  tailFin.position.set(-0.02, 0.18, -1.28);
  root.add(tailFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.036, 0.34), bodyMat);
  hStab.position.set(0, 0.07, -1.78);
  root.add(hStab);

  const nacelleGeo = new THREE.CylinderGeometry(0.15, 0.13, 0.68, 12);
  nacelleGeo.rotateX(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.135, 0.016, 6, 14);
  const exhaustMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });

  [-0.9, 0.9].forEach((x) => {
    const nacelle = new THREE.Mesh(nacelleGeo, darkMetalMat);
    nacelle.position.set(x, -0.16, 0.14);
    root.add(nacelle);

    const ring = new THREE.Mesh(ringGeo, accentMat);
    ring.position.set(x, -0.16, 0.48);
    root.add(ring);

    const glow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 8), exhaustMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x, -0.16, -0.42);
    root.add(glow);
    exhausts.push(glow);
  });

  // Retractable landing gear struts for runway takeoff & touchdown
  const gearGroup = new THREE.Group();
  const strutGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.24, 6);
  const tireGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10);
  tireGeo.rotateZ(Math.PI / 2);
  [
    [0, 1.05],
    [-0.45, -0.25],
    [0.45, -0.25],
  ].forEach(([gx, gz]) => {
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(gx, -0.34, gz);
    gearGroup.add(strut);

    const tire = new THREE.Mesh(tireGeo, darkMetalMat);
    tire.position.set(gx, -0.45, gz);
    gearGroup.add(tire);
  });
  gearGroup.visible = false;
  root.add(gearGroup);

  const strobeGeo = new THREE.SphereGeometry(0.052, 6, 6);
  const port = new THREE.Mesh(strobeGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  port.position.set(-2.4, 0.3, -0.72);
  root.add(port);
  strobes.push(port);

  const star = new THREE.Mesh(strobeGeo, new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  star.position.set(2.4, 0.3, -0.72);
  root.add(star);
  strobes.push(star);

  const tailStrobe = new THREE.Mesh(strobeGeo, new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  tailStrobe.position.set(0, 1.06, -1.86);
  root.add(tailStrobe);
  strobes.push(tailStrobe);

  const contrailGeo = new THREE.PlaneGeometry(0.07, 7.0);
  contrailGeo.rotateX(-Math.PI / 2);
  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [-2.38, 2.38].forEach((x) => {
    const trail = new THREE.Mesh(contrailGeo, contrailMat);
    trail.position.set(x, 0.26, -4.25);
    root.add(trail);
  });

  return { root, strobes, wheels: [], gearGroup, exhausts };
}

export function createTrainGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.48,
    roughness: 0.24,
  });

  const liveryMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    metalness: 0.3,
    roughness: 0.35,
  });

  const darkChassisMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.7,
    roughness: 0.4,
  });

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.1,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1528,
    metalness: 0.85,
    roughness: 0.1,
  });

  const carPositions = [1.5, -2.0, -5.5];
  const wheelGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10);
  wheelGeo.rotateZ(Math.PI / 2);

  carPositions.forEach((z, idx) => {
    const carLen = idx === 0 ? 3.2 : 3.25;
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.82, carLen), bodyMat);
    car.position.set(0, 0.56, z);
    root.add(car);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, carLen + 0.01), liveryMat);
    band.position.set(0, 0.36, z);
    root.add(band);

    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.2, carLen * 0.82), windowGlowMat);
    winStrip.position.set(0, 0.65, z);
    root.add(winStrip);

    const roofPod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, carLen * 0.7), darkChassisMat);
    roofPod.position.set(0, 1.01, z);
    root.add(roofPod);

    [-1.0, 1.0].forEach((wz) => {
      [-0.48, 0.48].forEach((wx) => {
        const w = new THREE.Mesh(wheelGeo, darkChassisMat);
        w.position.set(wx, 0.14, z + wz);
        root.add(w);
        wheels.push(w);
      });
    });
  });

  const noseGeo = new THREE.ConeGeometry(0.56, 1.35, 4);
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.rotateX(Math.PI / 2);
  noseGeo.scale(1.18, 0.88, 1);
  const nose = new THREE.Mesh(noseGeo, bodyMat);
  nose.position.set(0, 0.47, 3.65);
  root.add(nose);

  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.23, 0.45), glassMat);
  cabGlass.position.set(0, 0.68, 3.18);
  cabGlass.rotation.x = 0.45;
  root.add(cabGlass);

  const lampGeo = new THREE.SphereGeometry(0.072, 6, 6);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-0.28, 0.28].forEach((x) => {
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(x, 0.36, 3.88);
    root.add(lamp);
    strobes.push(lamp);
  });

  return { root, strobes, wheels };
}

export function createBusGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.35,
    roughness: 0.26,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.6,
    roughness: 0.4,
  });

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1528,
    metalness: 0.85,
    roughness: 0.1,
  });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.54, 3.65), bodyMat);
  lowerBody.position.set(0, 0.47, 0);
  root.add(lowerBody);

  const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.42, 3.56), glassMat);
  upperGlass.position.set(0, 0.91, 0);
  root.add(upperGlass);

  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 3.0), windowGlowMat);
  sideWindows.position.set(0, 0.89, -0.1);
  root.add(sideWindows);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 3.5), bodyMat);
  roofCap.position.set(0, 1.17, -0.02);
  root.add(roofCap);

  const acPod = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 1.4), trimMat);
  acPod.position.set(0, 1.28, -0.2);
  root.add(acPod);

  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [-1.15, 1.05].forEach((z) => {
    [-0.58, 0.58].forEach((x) => {
      const wheel = new THREE.Mesh(wheelGeo, trimMat);
      wheel.position.set(x, 0.22, z);
      root.add(wheel);
      wheels.push(wheel);
    });
  });

  const headGeo = new THREE.SphereGeometry(0.075, 6, 6);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  [-0.42, 0.42].forEach((x) => {
    const h = new THREE.Mesh(headGeo, headMat);
    h.position.set(x, 0.39, 1.84);
    root.add(h);
    strobes.push(h);
  });

  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.07, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  tailBar.position.set(0, 0.42, -1.84);
  root.add(tailBar);
  strobes.push(tailBar);

  return { root, strobes, wheels };
}

/**
 * Flight-mode airport runway + control tower + dynamic 3D place signboard for takeoff & landing.
 */
export function createAirportRunwayGroup(maxAnisotropy = 4): AirportRunwayHandles {
  const root = new THREE.Group();
  const runwayLength = 120;

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(90, runwayLength),
    new THREE.MeshStandardMaterial({ color: 0x0b1622, roughness: 0.96, metalness: 0.04 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, -0.05, -26);
  root.add(apron);

  const tarmac = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.08, runwayLength),
    new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.85, metalness: 0.08 })
  );
  tarmac.position.set(0, -0.04, -26);
  root.add(tarmac);

  // Runway shoulder yellow stripes
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 });
  const edgeGeo = new THREE.BoxGeometry(0.12, 0.02, runwayLength);
  [-3.35, 3.35].forEach((x) => {
    const line = new THREE.Mesh(edgeGeo, edgeMat);
    line.position.set(x, 0.01, -26);
    root.add(line);
  });

  // Runway centerline dashes
  const dashCount = 20;
  const dashGeo = new THREE.BoxGeometry(0.16, 0.015, 2.2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  dashes.frustumCulled = false;
  const dashZ = new Float32Array(dashCount);
  for (let i = 0; i < dashCount; i++) {
    dashZ[i] = 28 - (i / dashCount) * runwayLength;
  }
  root.add(dashes);

  // Illuminated runway edge & approach lights
  const lightCount = 24;
  const lightGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const edgeLights = new THREE.InstancedMesh(lightGeo, lightMat, lightCount);
  edgeLights.frustumCulled = false;
  const lightZ = new Float32Array(lightCount);
  for (let i = 0; i < lightCount; i++) {
    const pairIdx = Math.floor(i / 2);
    lightZ[i] = 28 - (pairIdx / (lightCount / 2)) * runwayLength;
  }
  root.add(edgeLights);

  // Control tower silhouette alongside runway
  const towerGroup = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.45 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 5.2, 8), towerMat);
  shaft.position.set(0, 2.6, 0);
  towerGroup.add(shaft);

  const cab = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 0.85, 0.95, 8),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 })
  );
  cab.position.set(0, 5.4, 0);
  towerGroup.add(cab);

  const cabGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.08, 0.88, 0.35, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  cabGlow.position.set(0, 5.38, 0);
  towerGroup.add(cabGlow);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  beacon.position.set(0, 6.25, 0);
  towerGroup.add(beacon);

  towerGroup.position.set(7.4, 0, -14);
  root.add(towerGroup);

  // Runway origin/destination signboard positioned clearly on left side facing camera
  const signboard = createPlaceSignboard(maxAnisotropy);
  signboard.root.position.set(-4.65, 0, -2.5);
  signboard.root.rotation.y = 0.25;
  root.add(signboard.root);

  return { root, dashes, dashZ, edgeLights, lightZ, signboard, runwayLength };
}

/**
 * Train-mode station platform canopy + warm lamps + dynamic station signboard.
 */
export function createTrainStationGroup(maxAnisotropy = 4): StationTerminalHandles {
  const root = new THREE.Group();

  const platformMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 22), platformMat);
  deck.position.set(2.55, 0.04, -1.5);
  root.add(deck);

  const yellowLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.02, 22),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  yellowLine.position.set(0.92, 0.26, -1.5);
  root.add(yellowLine);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 20), roofMat);
  roof.position.set(2.65, 2.75, -1.5);
  roof.rotation.z = -0.06;
  root.add(roof);

  const pillarGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.55, 8);
  [-8.5, -3.5, 1.5, 6.5].forEach((pz) => {
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(2.65, 1.48, pz);
    root.add(pillar);
  });

  const lightStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.06, 18),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  lightStrip.position.set(1.85, 2.66, -1.5);
  root.add(lightStrip);

  const signboard = createPlaceSignboard(maxAnisotropy);
  signboard.root.position.set(2.25, 0.25, 3.6);
  signboard.root.rotation.y = -0.52;
  signboard.root.scale.setScalar(0.88);
  root.add(signboard.root);

  return { root, signboard };
}

/**
 * Bus-mode express terminal shelter + curb + dynamic bay signboard.
 */
export function createBusTerminalGroup(maxAnisotropy = 4): StationTerminalHandles {
  const root = new THREE.Group();

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, metalness: 0.1 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });

  const bayApron = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 15), curbMat);
  bayApron.position.set(4.1, 0.04, 0.2);
  root.add(bayApron);

  const shelterBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.1, 9.5),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.65 })
  );
  shelterBack.position.set(4.95, 1.12, 0.2);
  root.add(shelterBack);

  const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 10), canopyMat);
  shelterRoof.position.set(4.1, 2.25, 0.2);
  root.add(shelterRoof);

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 9.8),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  fascia.position.set(3.04, 2.24, 0.2);
  root.add(fascia);

  const signboard = createPlaceSignboard(maxAnisotropy);
  signboard.root.position.set(3.6, 0.11, 4.4);
  signboard.root.rotation.y = -0.58;
  signboard.root.scale.setScalar(0.86);
  root.add(signboard.root);

  return { root, signboard };
}

/**
 * Flight-mode distant alpine terrain far beneath the clouds.
 */
export function createFlightTerrainChunk(width: number, depth: number, segX: number, segZ: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(0x0a1526);
  const cMid = new THREE.Color(0x1b2d47);
  const cPeak = new THREE.Color(0x64748b);
  const cWork = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const zPhase = (z / depth) * Math.PI * 2;
    const valley = Math.min(1, Math.pow(Math.abs(x) / 14, 1.2));
    const h =
      (Math.sin(x * 0.15) * Math.cos(zPhase * 2) * 3.4 +
        Math.sin(x * 0.32 - zPhase * 4) * 1.5 +
        2.6) *
      (0.3 + 0.9 * valley);

    const y = Math.max(-1.0, h);
    pos.setY(i, y);

    if (y < 1.8) cWork.copy(cLow).lerp(cMid, Math.max(0, y / 1.8));
    else cWork.copy(cMid).lerp(cPeak, Math.min(1, (y - 1.8) / 4.0));

    colors[i * 3] = cWork.r;
    colors[i * 3 + 1] = cWork.g;
    colors[i * 3 + 2] = cWork.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    })
  );
}

/**
 * Train-mode dedicated railway corridor.
 */
export function createTrainCorridor(): CorridorHandles {
  const root = new THREE.Group();
  const trackLength = 96;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(140, trackLength),
    new THREE.MeshStandardMaterial({ color: 0x0f1f1c, roughness: 0.95, metalness: 0.04 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.18, -trackLength * 0.35);
  root.add(ground);

  const ridgeGeo = new THREE.ConeGeometry(8, 7, 5);
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x16292d, roughness: 0.9, flatShading: true });
  [-24, 24, -30, 28].forEach((rx, i) => {
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.scale.set(1.8, 0.7 + (i % 2) * 0.5, 3.2);
    ridge.position.set(rx, 1.8, -14 - i * 18);
    root.add(ridge);
  });

  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.18, trackLength),
    new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.95 })
  );
  ballast.position.set(0, -0.09, -trackLength * 0.35);
  root.add(ballast);

  const railGeo = new THREE.BoxGeometry(0.075, 0.08, trackLength);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.22 });
  [-0.52, 0.52].forEach((x) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(x, 0.04, -trackLength * 0.35);
    root.add(rail);
  });

  const sleeperCount = 40;
  const sleeperGeo = new THREE.BoxGeometry(1.45, 0.06, 0.22);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.9 });
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  sleepers.frustumCulled = false;
  const sleeperZ = new Float32Array(sleeperCount);
  for (let i = 0; i < sleeperCount; i++) {
    sleeperZ[i] = 12 - (i / sleeperCount) * trackLength;
  }
  root.add(sleepers);

  const poleCount = 8;
  const poleGeo = new THREE.BoxGeometry(0.12, 3.4, 0.12);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
  poles.frustumCulled = false;
  const poleZ = new Float32Array(poleCount);
  for (let i = 0; i < poleCount; i++) {
    poleZ[i] = 12 - (i / poleCount) * trackLength;
  }
  root.add(poles);

  const treeCount = 24;
  const treeGeo = new THREE.ConeGeometry(0.85, 3.2, 5);
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x133329, roughness: 0.9, flatShading: true });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
  trees.frustumCulled = false;
  const treeData = Array.from({ length: treeCount }, (_, i) => ({
    x: (i % 2 === 0 ? -1 : 1) * (7.5 + Math.random() * 11),
    z: 12 - Math.random() * trackLength,
    s: 0.7 + Math.random() * 0.75,
  }));
  root.add(trees);

  return { root, sleepers, sleeperZ, poles, poleZ, trees, treeData, trackLength };
}

/**
 * Bus-mode dedicated scenic coastal highway.
 */
export function createBusCorridor(): CorridorHandles {
  const root = new THREE.Group();
  const trackLength = 96;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(140, trackLength),
    new THREE.MeshStandardMaterial({ color: 0x111a26, roughness: 0.92, metalness: 0.08 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.05, -trackLength * 0.35);
  root.add(ground);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(55, trackLength),
    new THREE.MeshStandardMaterial({
      color: 0x071d36,
      metalness: 0.75,
      roughness: 0.22,
    })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-34, -0.02, -trackLength * 0.35);
  root.add(sea);

  const road = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.06, trackLength),
    new THREE.MeshStandardMaterial({ color: 0x181f2c, roughness: 0.85, metalness: 0.08 })
  );
  road.position.set(0, -0.03, -trackLength * 0.35);
  root.add(road);

  const shoulderGeo = new THREE.BoxGeometry(0.1, 0.02, trackLength);
  const shoulderMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 });
  [-2.5, 2.5].forEach((x) => {
    const s = new THREE.Mesh(shoulderGeo, shoulderMat);
    s.position.set(x, 0.005, -trackLength * 0.35);
    root.add(s);
  });

  const railGeo = new THREE.BoxGeometry(0.08, 0.35, trackLength);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.35 });
  const leftRail = new THREE.Mesh(railGeo, railMat);
  leftRail.position.set(-2.95, 0.18, -trackLength * 0.35);
  root.add(leftRail);

  const dashCount = 18;
  const dashGeo = new THREE.BoxGeometry(0.14, 0.015, 1.5);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  dashes.frustumCulled = false;
  const dashZ = new Float32Array(dashCount);
  for (let i = 0; i < dashCount; i++) {
    dashZ[i] = 12 - (i / dashCount) * trackLength;
  }
  root.add(dashes);

  const lampCount = 8;
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  poles.frustumCulled = false;

  const bulbGeo = new THREE.SphereGeometry(0.15, 6, 6);
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const lamps = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampCount);
  lamps.frustumCulled = false;

  const lampZ = new Float32Array(lampCount);
  for (let i = 0; i < lampCount; i++) {
    lampZ[i] = 12 - (i / lampCount) * trackLength;
  }
  root.add(poles, lamps);

  const treeCount = 20;
  const treeGeo = new THREE.ConeGeometry(0.9, 3.0, 5);
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x162b24, roughness: 0.9, flatShading: true });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
  trees.frustumCulled = false;
  const treeData = Array.from({ length: treeCount }, () => ({
    x: 8.0 + Math.random() * 14,
    z: 12 - Math.random() * trackLength,
    s: 0.7 + Math.random() * 0.8,
  }));
  root.add(trees);

  return { root, dashes, dashZ, poles, poleZ: lampZ, lamps, lampZ, lampBulbMat, trees, treeData, trackLength };
}
