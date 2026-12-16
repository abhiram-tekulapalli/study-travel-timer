import * as THREE from 'three';

export interface VehicleHandles {
  root: THREE.Group;
  strobes: THREE.Mesh[];
  contrails: THREE.Mesh[];
  wheels: THREE.Object3D[];
}

export function createAirlinerGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const contrails: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf1ff,
    metalness: 0.35,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const liveryMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    metalness: 0.4,
    roughness: 0.35,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    metalness: 0.5,
    roughness: 0.25,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1526,
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.3,
  });

  // 1. Primary silhouette: tapered fuselage using LatheGeometry
  const points: THREE.Vector2[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = tail, 1 = nose
    let r = 0.34;
    if (t < 0.22) {
      r = 0.05 + 0.29 * Math.pow(t / 0.22, 0.72);
    } else if (t > 0.78) {
      const n = (1 - t) / 0.22;
      r = 0.02 + 0.32 * Math.pow(n, 0.55);
    }
    const y = (t - 0.5) * 4.4;
    points.push(new THREE.Vector2(r, y));
  }
  const fuselageGeo = new THREE.LatheGeometry(points, 24);
  fuselageGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, bodyMat);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  root.add(fuselage);

  // 2. Belly fairing & blue livery spine stripe
  const stripeGeo = new THREE.CylinderGeometry(0.346, 0.346, 2.3, 18, 1, true, -0.35, 0.7);
  stripeGeo.rotateX(Math.PI / 2);
  const stripe = new THREE.Mesh(stripeGeo, liveryMat);
  stripe.position.set(0, 0.02, 0.05);
  root.add(stripe);

  // 3. Cockpit windshield visor
  const cockpitGeo = new THREE.BoxGeometry(0.42, 0.16, 0.42);
  const cockpit = new THREE.Mesh(cockpitGeo, glassMat);
  cockpit.position.set(0, 0.14, 1.56);
  cockpit.rotation.x = 0.28;
  root.add(cockpit);

  // 4. Swept main wings (ExtrudeGeometry with bevel)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.45);
  wingShape.lineTo(2.35, -0.75);
  wingShape.lineTo(2.35, -1.02);
  wingShape.lineTo(0, -0.35);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, bodyMat);
  rightWing.position.set(0.18, -0.05, 0.2);
  rightWing.rotation.z = 0.05; // slight dihedral
  rightWing.castShadow = true;
  root.add(rightWing);

  const leftWingGeo = wingGeo.clone();
  leftWingGeo.scale(-1, 1, 1);
  const leftWing = new THREE.Mesh(leftWingGeo, bodyMat);
  leftWing.position.set(-0.18, -0.05, 0.2);
  leftWing.rotation.z = -0.05;
  leftWing.castShadow = true;
  root.add(leftWing);

  // 5. Upturned winglets
  const wingletGeo = new THREE.BoxGeometry(0.04, 0.34, 0.24);
  const rightWinglet = new THREE.Mesh(wingletGeo, liveryMat);
  rightWinglet.position.set(2.5, 0.18, -0.72);
  rightWinglet.rotation.z = -0.22;
  rightWinglet.rotation.y = -0.2;
  root.add(rightWinglet);

  const leftWinglet = new THREE.Mesh(wingletGeo, liveryMat);
  leftWinglet.position.set(-2.5, 0.18, -0.72);
  leftWinglet.rotation.z = 0.22;
  leftWinglet.rotation.y = 0.2;
  root.add(leftWinglet);

  // 6. Vertical tail fin + horizontal stabilizers
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.85, 0);
  tailShape.lineTo(0.32, 0.92);
  tailShape.lineTo(-0.08, 0.92);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  tailGeo.rotateY(Math.PI / 2);
  const tailFin = new THREE.Mesh(tailGeo, liveryMat);
  tailFin.position.set(-0.022, 0.2, -1.35);
  tailFin.castShadow = true;
  root.add(tailFin);

  const hStabGeo = new THREE.BoxGeometry(1.55, 0.04, 0.36);
  const hStab = new THREE.Mesh(hStabGeo, bodyMat);
  hStab.position.set(0, 0.08, -1.85);
  root.add(hStab);

  // 7. Twin turbofan nacelles & glowing intake rings
  const nacelleGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.72, 16);
  nacelleGeo.rotateX(Math.PI / 2);
  const intakeRingGeo = new THREE.TorusGeometry(0.145, 0.018, 8, 20);
  const exhaustGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
  });

  [-0.95, 0.95].forEach((x) => {
    const nacelle = new THREE.Mesh(nacelleGeo, darkMetalMat);
    nacelle.position.set(x, -0.18, 0.15);
    nacelle.castShadow = true;
    root.add(nacelle);

    const ring = new THREE.Mesh(intakeRingGeo, accentMat);
    ring.position.set(x, -0.18, 0.51);
    root.add(ring);

    const glow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 12), exhaustGlowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x, -0.18, -0.45);
    root.add(glow);
  });

  // 8. Wingtip navigation strobes + tail beacon
  const strobeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const portStrobe = new THREE.Mesh(
    strobeGeo,
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  portStrobe.position.set(-2.52, 0.32, -0.74);
  root.add(portStrobe);
  strobes.push(portStrobe);

  const starStrobe = new THREE.Mesh(
    strobeGeo,
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  starStrobe.position.set(2.52, 0.32, -0.74);
  root.add(starStrobe);
  strobes.push(starStrobe);

  const tailStrobe = new THREE.Mesh(
    strobeGeo,
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  tailStrobe.position.set(0, 1.12, -1.96);
  root.add(tailStrobe);
  strobes.push(tailStrobe);

  // 9. Contrail ribbons
  const contrailGeo = new THREE.PlaneGeometry(0.08, 7.5);
  contrailGeo.rotateX(-Math.PI / 2);
  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  [-2.48, 2.48].forEach((x) => {
    const trail = new THREE.Mesh(contrailGeo, contrailMat);
    trail.position.set(x, 0.28, -4.55);
    root.add(trail);
    contrails.push(trail);
  });

  return { root, strobes, contrails, wheels: [] };
}

export function createTrainGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.45,
    roughness: 0.25,
    clearcoat: 0.8,
  });

  const liveryMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    metalness: 0.35,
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
    emissiveIntensity: 0.9,
    roughness: 0.1,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x09111f,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  // 1. Elevated viaduct track bed + rails
  const bedGeo = new THREE.BoxGeometry(2.2, 0.32, 34);
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.15 });
  const bed = new THREE.Mesh(bedGeo, bedMat);
  bed.position.set(0, -0.58, -4);
  bed.receiveShadow = true;
  root.add(bed);

  const railGeo = new THREE.BoxGeometry(0.08, 0.09, 34);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });
  [-0.55, 0.55].forEach((x) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(x, -0.39, -4);
    root.add(rail);
  });

  // 2. Locomotive + passenger car bodies
  const carPositions = [1.5, -2.0, -5.5];
  carPositions.forEach((z, idx) => {
    const carLen = idx === 0 ? 3.2 : 3.25;
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, carLen), bodyMat);
    car.position.set(0, 0.15, z);
    car.castShadow = true;
    root.add(car);

    // Emerald transit stripe
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.16, carLen + 0.01), liveryMat);
    band.position.set(0, -0.05, z);
    root.add(band);

    // Illuminated window strip
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.2, carLen * 0.82), windowGlowMat);
    winStrip.position.set(0, 0.24, z);
    root.add(winStrip);

    // Roof pod
    const roofPod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, carLen * 0.72), darkChassisMat);
    roofPod.position.set(0, 0.61, z);
    root.add(roofPod);

    // Bogies / wheels
    const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    [-1.0, 1.0].forEach((wz) => {
      [-0.48, 0.48].forEach((wx) => {
        const w = new THREE.Mesh(wheelGeo, darkChassisMat);
        w.position.set(wx, -0.26, z + wz);
        root.add(w);
        wheels.push(w);
      });
    });
  });

  // 3. Aerodynamic sloped locomotive nose
  const noseGeo = new THREE.ConeGeometry(0.56, 1.35, 4);
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.rotateX(Math.PI / 2);
  noseGeo.scale(1.18, 0.88, 1);
  const nose = new THREE.Mesh(noseGeo, bodyMat);
  nose.position.set(0, 0.06, 3.65);
  root.add(nose);

  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.46), glassMat);
  cabGlass.position.set(0, 0.27, 3.18);
  cabGlass.rotation.x = 0.45;
  root.add(cabGlass);

  // Twin headlights
  const lampGeo = new THREE.SphereGeometry(0.075, 10, 10);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-0.28, 0.28].forEach((x) => {
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(x, -0.05, 3.88);
    root.add(lamp);
    strobes.push(lamp);
  });

  return { root, strobes, contrails: [], wheels };
}

export function createBusGroup(): VehicleHandles {
  const root = new THREE.Group();
  const strobes: THREE.Mesh[] = [];
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    metalness: 0.35,
    roughness: 0.28,
    clearcoat: 0.85,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.6,
    roughness: 0.4,
  });

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.15,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x09111f,
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  // 1. Highway deck & dashed lane divider
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.16, 36),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 })
  );
  road.position.set(0, -0.52, -4);
  road.receiveShadow = true;
  root.add(road);

  const shoulderGeo = new THREE.BoxGeometry(0.08, 0.04, 36);
  const shoulderMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65 });
  [-1.55, 1.55].forEach((x) => {
    const s = new THREE.Mesh(shoulderGeo, shoulderMat);
    s.position.set(x, -0.43, -4);
    root.add(s);
  });

  // 2. Touring coach body
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.54, 3.65), bodyMat);
  lowerBody.position.set(0, 0.0, 0);
  lowerBody.castShadow = true;
  root.add(lowerBody);

  const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.42, 3.56), glassMat);
  upperGlass.position.set(0, 0.44, 0);
  root.add(upperGlass);

  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 3.0), windowGlowMat);
  sideWindows.position.set(0, 0.42, -0.1);
  root.add(sideWindows);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 3.5), bodyMat);
  roofCap.position.set(0, 0.7, -0.02);
  root.add(roofCap);

  const acPod = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 1.4), trimMat);
  acPod.position.set(0, 0.81, -0.2);
  root.add(acPod);

  // 3. Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  [-1.15, 1.05].forEach((z) => {
    [-0.58, 0.58].forEach((x) => {
      const wheel = new THREE.Mesh(wheelGeo, trimMat);
      wheel.position.set(x, -0.25, z);
      root.add(wheel);
      wheels.push(wheel);
    });
  });

  // 4. Headlights & rear brake light bar
  const headGeo = new THREE.SphereGeometry(0.075, 10, 10);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  [-0.42, 0.42].forEach((x) => {
    const h = new THREE.Mesh(headGeo, headMat);
    h.position.set(x, -0.08, 1.84);
    root.add(h);
    strobes.push(h);
  });

  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.07, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  tailBar.position.set(0, -0.04, -1.84);
  root.add(tailBar);
  strobes.push(tailBar);

  return { root, strobes, contrails: [], wheels };
}

/**
 * Deterministic 2D ridge noise for seamless scrolling 3D mountain terrain.
 */
export function terrainHeightAt(x: number, z: number): number {
  const valley = Math.min(1, Math.pow(Math.abs(x) / 14, 1.35));
  const ridge1 = Math.sin(x * 0.14 + 0.7) * Math.cos(z * 0.12) * 3.8;
  const ridge2 = Math.sin(x * 0.31 - z * 0.24) * 1.8;
  const ridge3 = Math.cos(x * 0.62 + z * 0.51) * 0.65;
  const raw = (ridge1 + ridge2 + ridge3 + 3.2) * (0.35 + 0.95 * valley);
  return Math.max(-1.2, raw);
}

export function createTerrainChunk(width: number, depth: number, segX: number, segZ: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(0x0b1628);
  const cMid = new THREE.Color(0x1b2d47);
  const cPeak = new THREE.Color(0x64748b);
  const cWork = new THREE.Color();

  // Periodically tile Z over `depth` so two chunks loop seamlessly
  const periodZ = (Math.PI * 2) / 0.12;
  void periodZ;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Use periodic trig in Z matched to chunk depth so seams align seamlessly
    const zPhase = (z / depth) * Math.PI * 2;
    const valley = Math.min(1, Math.pow(Math.abs(x) / 13, 1.3));
    const h =
      (Math.sin(x * 0.16) * Math.cos(zPhase * 2) * 3.6 +
        Math.sin(x * 0.34 - zPhase * 4) * 1.6 +
        Math.cos(x * 0.55 + zPhase * 6) * 0.6 +
        2.8) *
      (0.28 + 0.95 * valley);

    const y = Math.max(-1.0, h);
    pos.setY(i, y);

    if (y < 1.8) {
      cWork.copy(cLow).lerp(cMid, Math.max(0, y / 1.8));
    } else {
      cWork.copy(cMid).lerp(cPeak, Math.min(1, (y - 1.8) / 4.2));
    }
    colors[i * 3] = cWork.r;
    colors[i * 3 + 1] = cWork.g;
    colors[i * 3 + 2] = cWork.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.12,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
