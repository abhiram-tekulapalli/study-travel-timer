import * as THREE from 'three';

export interface VehicleHandles {
  root: THREE.Group;
  strobes: THREE.Mesh[];
  wheels: THREE.Object3D[];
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

export function createAirlinerGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];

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
    emissiveIntensity: 0.4,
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

  // Tapered fuselage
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

  // Livery spine & cockpit visor
  const stripeGeo = new THREE.CylinderGeometry(0.326, 0.326, 2.2, 14, 1, true, -0.35, 0.7);
  stripeGeo.rotateX(Math.PI / 2);
  const stripe = new THREE.Mesh(stripeGeo, liveryMat);
  stripe.position.set(0, 0.02, 0.05);
  root.add(stripe);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.4), glassMat);
  cockpit.position.set(0, 0.13, 1.48);
  cockpit.rotation.x = 0.28;
  root.add(cockpit);

  // Swept wings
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

  // Winglets
  const wingletGeo = new THREE.BoxGeometry(0.038, 0.3, 0.22);
  const rWinglet = new THREE.Mesh(wingletGeo, liveryMat);
  rWinglet.position.set(2.38, 0.16, -0.7);
  rWinglet.rotation.set(0, -0.18, -0.22);
  root.add(rWinglet);

  const lWinglet = new THREE.Mesh(wingletGeo, liveryMat);
  lWinglet.position.set(-2.38, 0.16, -0.7);
  lWinglet.rotation.set(0, 0.18, 0.22);
  root.add(lWinglet);

  // Tail fin & horizontal stabilizers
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

  // Twin engines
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
  });

  // Navigation strobes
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

  // Contrails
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

  return { root, strobes, wheels: [] };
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

  // Aerodynamic nose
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
    x: (i % 2 === 0 ? -1 : 1) * (6.5 + Math.random() * 11),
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
  [-2.95, 2.95].forEach((x) => {
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.set(x, 0.18, -trackLength * 0.35);
    root.add(r);
  });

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
    x: 6.5 + Math.random() * 14,
    z: 12 - Math.random() * trackLength,
    s: 0.7 + Math.random() * 0.8,
  }));
  root.add(trees);

  return { root, dashes, dashZ, poles, poleZ: lampZ, lamps, lampZ, lampBulbMat, trees, treeData, trackLength };
}
