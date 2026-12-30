import * as THREE from 'three';
import { GuardRole, GuardTier, VehicleKind, WildlifeKind } from '../types/game';
import { ProceduralMaterialSet } from './proceduralMaterials';

function addContactShadow(group: THREE.Group, mats: ProceduralMaterialSet, rx: number, rz: number): void {
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(rx, rz), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);
}

function addWarmGlowHalo(group: THREE.Group, mats: ProceduralMaterialSet, x: number, y: number, z: number, scale = 1.6): void {
  const sprite = new THREE.Sprite(mats.glowSprite);
  sprite.position.set(x, y, z);
  sprite.scale.set(scale, scale, 1);
  group.add(sprite);
}

export function buildGuardhouse(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.34, 5.5), mats.stone);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  group.add(plinth);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.7, 2.85, 0.32), mats.concrete);
  backWall.position.set(0, 1.74, -2.35);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.85, 4.7), mats.concrete);
  leftWall.position.set(-3.19, 1.74, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.85, 4.7), mats.concrete);
  rightWall.position.set(3.19, 1.74, 0);
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.85, 0.32), mats.concrete);
  frontLeft.position.set(-2.22, 1.74, 2.35);
  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.15, 0.32), mats.concrete);
  frontRight.position.set(2.22, 0.88, 2.35);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.56, 0.36), mats.concrete);
  lintel.position.set(0, 2.88, 2.35);

  [backWall, leftWall, rightWall, frontLeft, frontRight, lintel].forEach((m) => {
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
  });

  const barMat = new THREE.MeshStandardMaterial({ color: 0x242826, roughness: 0.45, metalness: 0.78 });
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.18, 6), barMat);
    bar.position.set(2.2 + i * 0.32, 2.02, 2.36);
    group.add(bar);
  }
  const warmPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.12),
    new THREE.MeshBasicMaterial({ color: 0xffb357, transparent: true, opacity: 0.35 })
  );
  warmPane.position.set(2.2, 2.02, 2.15);
  group.add(warmPane);

  const postGeo = new THREE.CylinderGeometry(0.095, 0.115, 3.05, 8);
  for (const px of [-3.15, -0.8, 3.15]) {
    const post = new THREE.Mesh(postGeo, mats.wood);
    post.position.set(px, 1.62, 2.85);
    post.castShadow = castShadow;
    group.add(post);
  }
  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.18, 0.2), mats.wood);
  frontBeam.position.set(0, 3.12, 2.85);
  group.add(frontBeam);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.16, 6.4), mats.corrugatedRoof);
  roof.position.set(0, 3.34, 0.2);
  roof.rotation.x = 0.08;
  roof.castShadow = castShadow;
  roof.receiveShadow = true;
  group.add(roof);

  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 0.12), barMat);
  signFrame.position.set(0, 3.92, 2.95);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 0.98), mats.signboard);
  signFace.position.set(0, 3.92, 3.02);
  group.add(signFrame, signFace);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 2.8, 8), barMat);
  mast.position.set(-2.3, 4.7, -1.6);
  const crossArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), barMat);
  crossArm.rotation.z = Math.PI / 2;
  crossArm.position.set(-2.3, 5.75, -1.6);
  group.add(mast, crossArm);

  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.88), mats.wood);
  desk.position.set(-1.5, 0.72, -1.65);
  group.add(desk);

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 8), mats.sandbag);
      bag.rotation.z = Math.PI / 2;
      bag.position.set(1.1 + col * 0.68 + (row % 2) * 0.2, 0.22 + row * 0.26, 3.1);
      bag.castShadow = castShadow;
      bag.receiveShadow = true;
      group.add(bag);
    }
  }

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd076,
    emissive: 0xff9f2e,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 10), lanternMat);
  lantern.position.set(1.2, 2.75, 2.85);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 10), barMat);
  lanternCap.position.set(1.2, 2.94, 2.85);
  group.add(lantern, lanternCap);
  addWarmGlowHalo(group, mats, 1.2, 2.75, 2.85, 2.3);

  addContactShadow(group, mats, 8.6, 6.8);
  return group;
}

export function buildVillageHut(mats: ProceduralMaterialSet, isMedical: boolean, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 5.0), mats.stone);
  base.position.y = 0.14;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.5, 4.4), mats.concrete);
  walls.position.y = 1.5;
  walls.castShadow = castShadow;
  walls.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.45, 4), isMedical ? mats.corrugatedRoof : mats.tarp);
  roof.position.y = 3.45;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = castShadow;

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.14), mats.wood);
  door.position.set(0, 1.28, 2.22);
  group.add(base, walls, roof, door);

  if (isMedical) {
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xe04838 });
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.08), crossMat);
    hBar.position.set(0, 2.35, 2.25);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.08), crossMat);
    vBar.position.set(0, 2.35, 2.25);
    group.add(hBar, vBar);
    addWarmGlowHalo(group, mats, 0, 2.6, 2.6, 2.4);
  }
  addContactShadow(group, mats, 7.2, 6.2);
  return group;
}

export function buildRailCar(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 3.1, 2.95),
    new THREE.MeshStandardMaterial({ color: 0x6b3a2c, roughness: 0.78, metalness: 0.24 })
  );
  body.position.y = 2.0;
  body.castShadow = castShadow;
  body.receiveShadow = true;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.45, 2.8), mats.railSteel);
  chassis.position.y = 0.55;
  group.add(body, chassis);

  for (const wx of [-5.2, -3.8, 3.8, 5.2]) {
    for (const wz of [-1.05, 1.05]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), mats.railSteel);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.42, wz);
      group.add(wheel);
    }
  }
  addContactShadow(group, mats, 14.5, 3.8);
  return group;
}

export function buildFreightTruck(
  mats: ProceduralMaterialSet,
  castShadow: boolean
): { group: THREE.Group; beaconMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1b1f1d, roughness: 0.48, metalness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x8b928e, roughness: 0.28, metalness: 0.86 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffc45c,
    emissiveIntensity: 3.2,
    roughness: 0.15,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.42, 2.25), chassisMat);
  chassis.position.set(0, 0.74, 0);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 2.52), chromeMat);
  frontBumper.position.set(-4.52, 0.72, 0);
  group.add(chassis, frontBumper);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.95, 2.42), mats.truckBody);
  cab.position.set(-2.6, 1.85, 0);
  cab.castShadow = castShadow;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.22, 2.28), mats.truckBody);
  hood.position.set(-3.95, 1.48, 0);
  hood.castShadow = castShadow;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 1.45), chromeMat);
  grille.position.set(-4.56, 1.45, 0);
  group.add(cab, hood, grille);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffd282,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const hz of [-0.88, 0.88]) {
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), headlightMat);
    bulb.rotation.z = Math.PI / 2;
    bulb.position.set(-4.56, 1.28, hz);
    group.add(bulb);
    addWarmGlowHalo(group, mats, -4.65, 1.28, hz, 1.4);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7.5, 14, 1, true), beamMat);
    cone.rotation.z = -Math.PI / 2;
    cone.position.set(-8.3, 1.15, hz);
    group.add(cone);
  }

  const glassMat = new THREE.MeshStandardMaterial({ color: 0x16242b, roughness: 0.08, metalness: 0.9 });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 2.15), glassMat);
  windshield.position.set(-3.64, 2.3, 0);
  windshield.rotation.z = -0.2;
  group.add(windshield);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.55, 2.55), mats.wood);
  bed.position.set(1.3, 1.22, 0);
  bed.castShadow = castShadow;
  const tarpShape = new THREE.Shape();
  tarpShape.moveTo(-1.26, 0);
  tarpShape.lineTo(-1.26, 1.35);
  tarpShape.quadraticCurveTo(0, 1.9, 1.26, 1.35);
  tarpShape.lineTo(1.26, 0);
  tarpShape.closePath();
  const tarpGeo = new THREE.ExtrudeGeometry(tarpShape, {
    depth: 5.15,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  tarpGeo.rotateY(Math.PI / 2);
  tarpGeo.translate(-1.28, 1.48, 0);
  const tarpMesh = new THREE.Mesh(tarpGeo, mats.tarp);
  tarpMesh.castShadow = castShadow;
  group.add(bed, tarpMesh);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151716, roughness: 0.9, metalness: 0.05 });
  const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.44, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.47, 10);
  rimGeo.rotateX(Math.PI / 2);

  for (const wx of [-3.3, 0.85, 2.75]) {
    for (const wz of [-1.18, 1.18]) {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.position.set(wx, 0.56, wz);
      tire.castShadow = castShadow;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      rim.position.set(wx, 0.56, wz);
      group.add(tire, rim);
    }
  }

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xe58a3c,
    emissive: 0xd96b27,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });
  const node = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.34), beaconMat);
  node.position.set(2.1, 1.12, 1.34);
  group.add(node);

  addContactShadow(group, mats, 9.6, 3.6);
  return { group, beaconMat };
}

export function buildVehicle(kind: VehicleKind, mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x262b28, roughness: 0.42, metalness: 0.78 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161716, roughness: 0.9 });

  if (kind === 'jeep') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 4.1), mats.truckBody);
    body.position.y = 0.82;
    body.castShadow = castShadow;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.35), mats.truckBody);
    hood.position.set(0, 0.92, -1.45);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.75, 2.2), mats.tarp);
    canopy.position.set(0, 1.6, 0.55);
    const frameL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), metal);
    frameL.position.set(-0.92, 1.5, -0.55);
    const frameR = frameL.clone();
    frameR.position.x = 0.92;
    group.add(body, hood, canopy, frameL, frameR);

    for (const wz of [-1.35, 1.35]) {
      for (const wx of [-1.05, 1.05]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 12), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.44, wz);
        group.add(w);
      }
    }
    addContactShadow(group, mats, 2.8, 4.6);
  } else if (kind === 'motorbike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 1.55), metal);
    frame.position.y = 0.62;
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.55), mats.fuelDrum);
    tank.position.set(0, 0.88, -0.2);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.65), mats.sandbag);
    seat.position.set(0, 0.84, 0.35);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6), metal);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.02, -0.58);
    group.add(frame, tank, seat, handlebar);

    for (const wz of [-0.72, 0.72]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.34, wz);
      group.add(w);
    }
    addContactShadow(group, mats, 0.9, 2.0);
  } else {
    // River Motor Boat
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 4.4), mats.wood);
    hull.position.y = 0.32;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.35, 4), mats.wood);
    bow.rotation.x = -Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.set(0, 0.34, -2.55);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.44), metal);
    engine.position.set(0, 0.56, 2.2);
    group.add(hull, bow, engine);
  }
  return group;
}

export function buildWatchtower(
  mats: ProceduralMaterialSet,
  castShadow: boolean
): { group: THREE.Group; searchlightPivot: THREE.Group } {
  const group = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.11, 0.15, 5.4, 8);
  const offsets: [number, number][] = [
    [-1.15, -1.15],
    [1.15, -1.15],
    [-1.15, 1.15],
    [1.15, 1.15],
  ];
  for (const [ox, oz] of offsets) {
    const leg = new THREE.Mesh(legGeo, mats.wood);
    leg.position.set(ox, 2.7, oz);
    leg.castShadow = castShadow;
    group.add(leg);
  }

  const braceGeo = new THREE.BoxGeometry(2.6, 0.08, 0.08);
  for (const sideZ of [-1.15, 1.15]) {
    const b1 = new THREE.Mesh(braceGeo, mats.wood);
    b1.position.set(0, 1.6, sideZ);
    b1.rotation.z = 0.72;
    const b2 = new THREE.Mesh(braceGeo, mats.wood);
    b2.position.set(0, 1.6, sideZ);
    b2.rotation.z = -0.72;
    group.add(b1, b2);
  }

  for (let r = 0; r < 7; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6), mats.wood);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(-1.18, 0.55 + r * 0.42, 0);
    group.add(rung);
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 3.0), mats.wood);
  deck.position.y = 3.25;
  deck.castShadow = castShadow;
  deck.receiveShadow = true;
  group.add(deck);

  const railMat = mats.corrugatedRoof;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.12), railMat);
  r1.position.set(0, 3.76, 1.44);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.12), railMat);
  r2.position.set(0, 3.76, -1.44);
  const r3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 3.0), railMat);
  r3.position.set(-1.44, 3.76, 0);
  const r4 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 3.0), railMat);
  r4.position.set(1.44, 3.76, 0);
  group.add(r1, r2, r3, r4);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.45, 1.25, 4), mats.corrugatedRoof);
  roof.position.y = 5.82;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = castShadow;
  group.add(roof);

  const searchlightPivot = new THREE.Group();
  searchlightPivot.position.set(-1.3, 4.3, 0);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x262b28, roughness: 0.4, metalness: 0.8 });
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.36, 12), housingMat);
  housing.rotation.z = Math.PI / 2;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
  lens.rotation.y = -Math.PI / 2;
  lens.position.x = -0.19;

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 22, 16, 1, true), coneMat);
  cone.position.set(-11, -1.9, 0);
  cone.rotation.z = -Math.PI / 2 - 0.18;

  searchlightPivot.add(housing, lens, cone);
  addWarmGlowHalo(searchlightPivot, mats, -0.22, 0, 0, 1.6);
  group.add(searchlightPivot);

  addContactShadow(group, mats, 3.8, 3.8);
  return { group, searchlightPivot };
}

export function buildCanalBridge(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3a322d, roughness: 0.55, metalness: 0.72 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.48, 27.5), mats.asphalt);
  deck.position.set(0, 0.26, 42.2);
  deck.receiveShadow = true;
  deck.castShadow = castShadow;
  group.add(deck);

  for (const sx of [-4.6, 4.6]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 27.5), mats.stone);
    curb.position.set(sx, 0.42, 42.2);
    group.add(curb);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 27.2), ironMat);
    topRail.position.set(sx, 1.48, 42.2);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 27.2), ironMat);
    midRail.position.set(sx, 1.05, 42.2);
    group.add(topRail, midRail);

    for (let pz = 30; pz <= 54; pz += 4.8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.14), ironMat);
      post.position.set(sx, 1.0, pz);
      post.castShadow = castShadow;
      group.add(post);
    }
  }

  for (const pz of [34.5, 42.2, 49.5]) {
    for (const px of [-3.9, 3.9]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 1.9), mats.stone);
      pier.position.set(px, -1.25, pz);
      pier.castShadow = castShadow;
      pier.receiveShadow = true;
      group.add(pier);
    }
  }

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd584,
    emissive: 0xffaa38,
    emissiveIntensity: 2.6,
  });
  for (const [lx, lz] of [
    [-4.6, 33.5],
    [4.6, 45.5],
  ] as [number, number][]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), ironMat);
    pole.position.set(lx, 2.2, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bulbMat);
    bulb.position.set(lx, 3.95, lz);
    group.add(pole, bulb);
    addWarmGlowHalo(group, mats, lx, 3.95, lz, 2.5);
  }
  return group;
}

export function buildGhatSteps(mats: ProceduralMaterialSet): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 1.1), mats.stone);
    step.position.set(0, -i * 0.34, i * 0.9);
    step.receiveShadow = true;
    group.add(step);
  }
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), mats.stone);
  pillarL.position.set(-3.1, 0.55, -0.2);
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), mats.stone);
  pillarR.position.set(3.1, 0.55, -0.2);
  group.add(pillarL, pillarR);
  return group;
}

export function buildLampPost(mats: ProceduralMaterialSet): THREE.Group {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x262a28, roughness: 0.45, metalness: 0.78 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), metal);
  pole.position.y = 2.2;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), metal);
  arm.position.set(0.38, 4.25, 0);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe096, emissive: 0xffaa3c, emissiveIntensity: 3.0 })
  );
  lamp.position.set(0.74, 4.12, 0);
  group.add(pole, arm, lamp);
  addWarmGlowHalo(group, mats, 0.74, 4.12, 0, 2.6);
  addContactShadow(group, mats, 1.1, 1.1);
  return group;
}

export function buildFuelDrum(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.05, 14), mats.fuelDrum);
  body.position.y = 0.525;
  body.castShadow = castShadow;
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.4 });
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.386, 0.386, 0.16, 14), stripeMat);
  stripe.position.y = 0.56;
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x222523, roughness: 0.5, metalness: 0.7 });
  for (const ry of [0.22, 0.85]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.022, 6, 16), bandMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    group.add(ring);
  }
  group.add(body, stripe);
  addContactShadow(group, mats, 1.1, 1.1);
  return group;
}

export function buildBreakableCrate(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 1.1), mats.crateWood);
  box.position.y = 0.475;
  box.castShadow = castShadow;
  box.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 1.14), mats.wood);
  band.position.y = 0.5;
  group.add(box, band);
  addContactShadow(group, mats, 1.4, 1.4);
  return group;
}

export function buildAlarmBox(
  mats: ProceduralMaterialSet,
  castShadow: boolean
): { group: THREE.Group; wireMesh: THREE.Mesh; beaconMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x5d6763, roughness: 0.38, metalness: 0.82 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.25, 10), mats.concrete);
  base.position.y = 0.125;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 3.2, 10), metalMat);
  pole.position.y = 1.65;
  pole.castShadow = castShadow;

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.34), metalMat);
  box.position.set(0, 1.48, 0.17);
  box.castShadow = castShadow;

  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.09, 0.38, 12), metalMat);
  horn.rotation.x = Math.PI / 2;
  horn.position.set(0, 2.86, 0.2);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xe5a93c,
    emissive: 0xe5a93c,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), beaconMat);
  beacon.position.set(0, 3.3, 0);

  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 1.18, 0.26),
    new THREE.Vector3(0.35, 0.86, 0.3),
    new THREE.Vector3(0.14, 0.56, 0.14),
  ]);
  const wireMesh = new THREE.Mesh(
    new THREE.TubeGeometry(wireCurve, 12, 0.032, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xe04838, roughness: 0.5, metalness: 0.15 })
  );

  group.add(base, pole, box, horn, beacon, wireMesh);
  addContactShadow(group, mats, 1.3, 1.3);
  return { group, wireMesh, beaconMat };
}

export function buildOutpostFlag(
  mats: ProceduralMaterialSet,
  castShadow: boolean
): { group: THREE.Group; flagMesh: THREE.Mesh; flagMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.36, 12), mats.stone);
  base.position.y = 0.18;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa29c, roughness: 0.28, metalness: 0.88 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 5.6, 10), poleMat);
  pole.position.y = 2.8;
  pole.castShadow = castShadow;

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), poleMat);
  finial.position.y = 5.64;

  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xc24034,
    roughness: 0.82,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.02, 10, 4), flagMat);
  flagMesh.position.set(0.92, 4.9, 0);
  flagMesh.castShadow = castShadow;

  group.add(base, pole, finial, flagMesh);
  addContactShadow(group, mats, 2.3, 2.3);
  return { group, flagMesh, flagMat };
}

export function buildGuardModel(
  tier: GuardTier,
  role: GuardRole,
  mats: ProceduralMaterialSet,
  castShadow: boolean
): {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torsoGroup: THREE.Group;
  coneMesh: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const palette = {
    SPO: { vest: 0x8d4534, shirt: 0x5b5848, pants: 0x3b3d34, helmet: 0x573428 },
    POLICE: { vest: 0x2c4b7a, shirt: 0x425b78, pants: 0x283240, helmet: 0x203554 },
    PARAMILITARY: { vest: 0x3b5235, shirt: 0x4b5c42, pants: 0x2c3629, helmet: 0x283226 },
    NAXAL: { vest: 0x363d28, shirt: 0x494d38, pants: 0x2c2e22, helmet: 0x282b20 },
    SYNDICATE: { vest: 0x5c3c2e, shirt: 0x34383b, pants: 0x1e2124, helmet: 0x222528 },
    ARMY: { vest: 0x48583c, shirt: 0x566446, pants: 0x37422c, helmet: 0x3b472f },
  }[tier];

  const bootMat = new THREE.MeshStandardMaterial({ color: 0x171816, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.88 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.82 });
  const vestMat = new THREE.MeshStandardMaterial({
    color: role === 'medic' ? 0xe0e5e1 : role === 'warlord' ? 0x8c2824 : palette.vest,
    roughness: 0.58,
    metalness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa47858, roughness: 0.7 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: palette.helmet, roughness: 0.4, metalness: 0.48 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1d2021, roughness: 0.34, metalness: 0.84 });

  const makeLeg = (lx: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.56, 4, 8), pantsMat);
    thigh.position.y = -0.36;
    thigh.castShadow = castShadow;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.3), bootMat);
    boot.position.set(0, -0.77, 0.04);
    legPivot.add(thigh, boot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  group.add(leftLeg, rightLeg);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.9, 0);
  group.add(torsoGroup);

  const shirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.44, 6, 10), shirtMat);
  shirt.position.y = 0.34;
  shirt.scale.set(1.12, 1.0, 0.72);
  shirt.castShadow = castShadow;

  const vestScale = role === 'heavy' || role === 'warlord' ? 1.24 : 1.0;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.48 * vestScale, 0.56, 0.34 * vestScale), vestMat);
  vest.position.y = 0.36;
  vest.castShadow = castShadow;

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), pantsMat);
  pack.position.set(0, 0.38, -0.22);

  if (role === 'officer') {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.65, 6), gunMat);
    antenna.position.set(0.12, 0.82, -0.22);
    torsoGroup.add(antenna);
  }
  if (role === 'medic') {
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xd9382e });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), crossMat);
    c1.position.set(0, 0.38, 0.2);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.04), crossMat);
    c2.position.set(0, 0.38, 0.2);
    torsoGroup.add(c1, c2);
  }

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 4, 6), shirtMat);
  armL.position.set(-0.24, 0.36, 0.18);
  armL.rotation.set(1.05, 0, -0.32);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 4, 6), shirtMat);
  armR.position.set(0.24, 0.34, 0.18);
  armR.rotation.set(1.1, 0, 0.18);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), skinMat);
  head.position.y = 0.85;
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.195, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmet.position.y = 0.88;
  helmet.castShadow = castShadow;
  const goggle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.08), gunMat);
  goggle.position.set(0, 0.91, 0.16);

  const rifleLen = role === 'sniper' ? 0.85 : 0.46;
  const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.54), gunMat);
  rifleBody.position.set(0.16, 0.34, 0.42);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, rifleLen, 6), gunMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.16, 0.36, 0.65 + rifleLen * 0.4);

  torsoGroup.add(shirt, vest, pack, armL, armR, head, helmet, goggle, rifleBody, barrel);

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xe5c86b,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coneGeo = new THREE.CircleGeometry(1, 18, Math.PI / 2 - 0.55, 1.1);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.position.y = 0.035;
  group.add(coneMesh);

  addContactShadow(group, mats, 1.2, 1.2);
  return { group, leftLeg, rightLeg, torsoGroup, coneMesh, coneMat };
}

export function buildWildlife(kind: WildlifeKind, mats: ProceduralMaterialSet): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'boar') {
    const fur = new THREE.MeshStandardMaterial({ color: 0x3b2d24, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.58, 4, 8), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.45;
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.28, 8), fur);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.42, 0.52);
    group.add(body, snout);
    addContactShadow(group, mats, 1.0, 1.2);
  } else if (kind === 'wolf') {
    const fur = new THREE.MeshStandardMaterial({ color: 0x5c5b57, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.68, 4, 8), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 6), fur);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.68, 0.54);
    group.add(body, head);
    addContactShadow(group, mats, 0.9, 1.2);
  } else if (kind === 'snake') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x4c5e2c, roughness: 0.5 });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.3, 0.06, -0.3),
      new THREE.Vector3(0.2, 0.06, -0.1),
      new THREE.Vector3(-0.15, 0.06, 0.2),
      new THREE.Vector3(0.15, 0.14, 0.45),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.055, 6, false), mat);
    group.add(tube);
  } else {
    // Bird
    const feather = new THREE.MeshStandardMaterial({ color: 0x2f3538, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), feather);
    body.scale.set(0.8, 0.8, 1.6);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.14), feather);
    wingL.position.set(-0.2, 0.02, 0);
    const wingR = wingL.clone();
    wingR.position.x = 0.2;
    group.add(body, wingL, wingR);
  }
  return group;
}

function createDisplacedCanopyMesh(radius: number, mat: THREE.Material, castShadow: boolean): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 1 + Math.sin(vx * 3.1 + vy * 2.3) * 0.16 + Math.cos(vz * 3.7) * 0.14;
    pos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildSalTree(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 2.0, 0.06),
    new THREE.Vector3(-0.08, 4.2, -0.05),
    new THREE.Vector3(0.05, 5.8, 0.08),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 8, 0.3, 8, false), mats.bark);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  group.add(trunk);

  for (let r = 0; r < 3; r++) {
    const ang = (r * Math.PI * 2) / 3 + 0.4;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.45, 6), mats.bark);
    root.position.set(Math.cos(ang) * 0.28, 0.55, Math.sin(ang) * 0.28);
    root.rotation.set(Math.sin(ang) * 0.35, 0, -Math.cos(ang) * 0.35);
    group.add(root);
  }

  const crowns: [number, number, number, number][] = [
    [0, 6.2, 0, 2.35],
    [-1.45, 5.3, 0.9, 1.65],
    [1.35, 5.5, -0.75, 1.75],
    [0.35, 7.1, 0.55, 1.5],
  ];
  for (const [cx, cy, cz, r] of crowns) {
    const canopy = createDisplacedCanopyMesh(r, mats.foliage, castShadow);
    canopy.position.set(cx, cy, cz);
    group.add(canopy);
  }
  addContactShadow(group, mats, 4.8, 4.8);
  return group;
}

export function buildMahuaTree(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.54, 4.4, 8), mats.darkBark);
  trunk.position.y = 2.2;
  trunk.castShadow = castShadow;
  group.add(trunk);

  const crowns: [number, number, number, number][] = [
    [0, 5.0, 0, 2.8],
    [-1.9, 4.5, 0.8, 2.0],
    [1.8, 4.6, -0.7, 2.1],
    [0.2, 5.4, 1.4, 1.8],
  ];
  for (const [cx, cy, cz, r] of crowns) {
    const canopy = createDisplacedCanopyMesh(r, mats.mahuaFoliage, castShadow);
    canopy.position.set(cx, cy, cz);
    group.add(canopy);
  }
  addContactShadow(group, mats, 5.4, 5.4);
  return group;
}

export function buildPalmTree(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.4, 3.2, 0.2),
    new THREE.Vector3(0.9, 6.8, 0.3),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.18, 7, false), mats.bark);
  trunk.castShadow = castShadow;
  group.add(trunk);

  for (let i = 0; i < 7; i++) {
    const ang = (i * Math.PI * 2) / 7;
    const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 2.6, 2, 4), mats.palmFrond);
    frond.position.set(0.9 + Math.cos(ang) * 1.15, 6.65, 0.3 + Math.sin(ang) * 1.15);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -ang + Math.PI / 2;
    frond.rotation.x = 1.15;
    group.add(frond);
  }
  addContactShadow(group, mats, 3.2, 3.2);
  return group;
}

export function buildBambooCluster(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const stalkOffsets: [number, number, number, number, number][] = [
    [0, 0, 0.07, 0.05, 6.4],
    [0.28, -0.2, -0.1, 0.08, 5.8],
    [-0.24, 0.22, 0.11, -0.06, 6.1],
    [0.16, 0.32, -0.06, -0.1, 5.3],
  ];
  for (const [x, z, rx, rz, h] of stalkOffsets) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0, z),
      new THREE.Vector3(x + rx * 2.2, h * 0.5, z + rz * 2.2),
      new THREE.Vector3(x + rx * 6.5, h, z + rz * 6.5),
    ]);
    const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.065, 6, false), mats.bamboo);
    stalk.castShadow = castShadow;
    group.add(stalk);

    const crown = createDisplacedCanopyMesh(0.85, mats.foliage, false);
    crown.position.set(x + rx * 6.5, h, z + rz * 6.5);
    crown.scale.set(1.2, 0.55, 1.2);
    group.add(crown);
  }
  addContactShadow(group, mats, 2.8, 2.8);
  return group;
}

export function buildFernBush(mats: ProceduralMaterialSet): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.95), mats.palmFrond);
    leaf.position.set(Math.cos(a) * 0.26, 0.38, Math.sin(a) * 0.26);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -a;
    leaf.rotation.x = 0.72;
    group.add(leaf);
  }
  return group;
}

export function buildFallenLog(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 3.8, 8), mats.bark);
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.22;
  log.castShadow = castShadow;
  group.add(log);
  addContactShadow(group, mats, 4.0, 1.1);
  return group;
}

export function buildBarrier(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, 0);
  shape.lineTo(0.34, 0);
  shape.lineTo(0.24, 0.24);
  shape.lineTo(0.14, 0.96);
  shape.lineTo(-0.14, 0.96);
  shape.lineTo(-0.24, 0.24);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
  geo.rotateY(Math.PI / 2);
  geo.translate(-1.7, 0, 0);
  const body = new THREE.Mesh(geo, mats.concrete);
  body.castShadow = castShadow;
  body.receiveShadow = true;

  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd4942a, roughness: 0.55 });
  const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.34), stripeMat);
  stripe1.position.set(-0.95, 0.72, 0);
  const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.34), stripeMat);
  stripe2.position.set(0.95, 0.72, 0);

  group.add(body, stripe1, stripe2);
  addContactShadow(group, mats, 3.8, 1.3);
  return group;
}

export function buildSupplyCrate(mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.88), mats.wood);
  crate.position.y = 0.39;
  crate.castShadow = castShadow;
  crate.receiveShadow = true;

  const strapMat = new THREE.MeshStandardMaterial({ color: 0x353b37, roughness: 0.42, metalness: 0.8 });
  const strap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.91), strapMat);
  strap.position.y = 0.62;

  const herbAccent = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0x52c474, emissive: 0x26633a, emissiveIntensity: 1.1, roughness: 0.35 })
  );
  herbAccent.position.set(0.24, 0.9, 0);

  group.add(crate, strap, herbAccent);
  addContactShadow(group, mats, 1.6, 1.3);
  return group;
}

export function buildEscortNpc(isJournalist: boolean, mats: ProceduralMaterialSet, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({
    color: isJournalist ? 0x3b6078 : 0xd4a559,
    roughness: 0.85,
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0x9c6e4e, roughness: 0.72 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x2a2f2d, roughness: 0.85 });

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.54, 4, 6), pants);
  legL.position.set(-0.12, 0.38, 0);
  const legR = legL.clone();
  legR.position.x = 0.12;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), cloth);
  torso.position.y = 1.05;
  torso.castShadow = castShadow;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), skin);
  head.position.y = 1.5;

  if (isJournalist) {
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.36, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x243b4a, roughness: 0.7 })
    );
    vest.position.y = 1.04;
    group.add(vest);
  }
  group.add(legL, legR, torso, head);
  addContactShadow(group, mats, 1.1, 1.1);
  return group;
}

function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;

  // Radial fiery glow
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 118);
  grad.addColorStop(0, 'rgba(255,255,245,1)');
  grad.addColorStop(0.22, 'rgba(255,220,115,0.92)');
  grad.addColorStop(0.5, 'rgba(255,128,32,0.48)');
  grad.addColorStop(1, 'rgba(255,80,10,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Sharp jagged 8-point supersonic muzzle flash spikes
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.rotate((Math.PI * 2) / 8);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(122, 0);
    ctx.lineTo(0, 14);
    ctx.closePath();
    const sg = ctx.createLinearGradient(0, 0, 122, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0.95)');
    sg.addColorStop(0.45, 'rgba(255,190,70,0.75)');
    sg.addColorStop(1, 'rgba(255,95,20,0)');
    ctx.fillStyle = sg;
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFirstPersonViewmodel(): {
  group: THREE.Group;
  weaponPivot: THREE.Group;
  carbineGroup: THREE.Group;
  akGroup: THREE.Group;
  shotgunGroup: THREE.Group;
  sniperGroup: THREE.Group;
  flamethrowerGroup: THREE.Group;
  launcherGroup: THREE.Group;
  sidearmGroup: THREE.Group;
  bowGroup: THREE.Group;
  macheteGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  muzzleFlashGroup: THREE.Group;
  muzzleLight: THREE.PointLight;
} {
  const group = new THREE.Group();
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.23, -0.2, -0.44);
  group.add(weaponPivot);

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x222726, roughness: 0.32, metalness: 0.86 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x161918, roughness: 0.42, metalness: 0.82 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x2d2b26, roughness: 0.72, metalness: 0.14 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x6b3e24, roughness: 0.65, metalness: 0.05 });
  const fuelRed = new THREE.MeshStandardMaterial({ color: 0xb8352a, roughness: 0.45, metalness: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29842, roughness: 0.35, metalness: 0.85 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4c36, roughness: 0.7, metalness: 0.15 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3b4434, roughness: 0.86 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e211f, roughness: 0.78 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc2cac7, roughness: 0.22, metalness: 0.92 });
  const sightGlow = new THREE.MeshStandardMaterial({
    color: 0x5ce082,
    emissive: 0x4fb36d,
    emissiveIntensity: 2.0,
  });

  // Visible First-Person Arms & Gloved Hands
  const leftArm = new THREE.Group();
  const lForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.28, 4, 8), sleeveMat);
  lForearm.rotation.set(Math.PI / 2 - 0.18, 0, -0.45);
  lForearm.position.set(-0.14, -0.075, -0.04);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.08), gloveMat);
  lHand.position.set(-0.02, -0.02, -0.21);
  leftArm.add(lForearm, lHand);

  const rightArm = new THREE.Group();
  const rForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.26, 4, 8), sleeveMat);
  rForearm.rotation.set(Math.PI / 2 - 0.12, 0, 0.25);
  rForearm.position.set(0.08, -0.09, 0.16);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.06, 0.075), gloveMat);
  rHand.position.set(0, -0.055, 0.04);
  rightArm.add(rForearm, rHand);
  weaponPivot.add(leftArm, rightArm);

  // 1. M4 Carbine
  const carbineGroup = new THREE.Group();
  const cRec = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.082, 0.44), gunMetal);
  const cHand = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.066, 0.26), polymer);
  cHand.position.set(0, 0, -0.2);
  const cBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.34, 10), darkMetal);
  cBarrel.rotation.x = Math.PI / 2;
  cBarrel.position.set(0, 0.015, -0.4);
  const cOptic = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.074), gunMetal);
  cOptic.position.set(0, 0.074, 0.02);
  const cDot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), sightGlow);
  cDot.position.set(0, 0.074, 0.03);
  carbineGroup.add(cRec, cHand, cBarrel, cOptic, cDot);

  // 2. AK-47 Frontier
  const akGroup = new THREE.Group();
  const aRec = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.084, 0.44), darkMetal);
  const aWood = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.25), walnut);
  aWood.position.set(0, 0, -0.2);
  const aBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.38, 10), gunMetal);
  aBarrel.rotation.x = Math.PI / 2;
  aBarrel.position.set(0, 0.015, -0.42);
  const aMag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.19, 0.068), darkMetal);
  aMag.position.set(0, -0.11, -0.06);
  aMag.rotation.x = 0.32;
  akGroup.add(aRec, aWood, aBarrel, aMag);
  akGroup.visible = false;

  // 3. BY15 Pump Shotgun
  const shotgunGroup = new THREE.Group();
  const sRec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.38), gunMetal);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.52, 10), darkMetal);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.025, -0.36);
  const sPump = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.19, 10), walnut);
  sPump.rotation.x = Math.PI / 2;
  sPump.position.set(0, -0.012, -0.26);
  shotgunGroup.add(sRec, sBarrel, sPump);
  shotgunGroup.visible = false;

  // 4. DLQ-33 Heavy Sniper Rifle
  const sniperGroup = new THREE.Group();
  const snRec = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.085, 0.52), oliveMat);
  const snBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.021, 0.62, 10), darkMetal);
  snBarrel.rotation.x = Math.PI / 2;
  snBarrel.position.set(0, 0.02, -0.52);
  const snBrake = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.034, 0.08), gunMetal);
  snBrake.position.set(0, 0.02, -0.82);
  const snScope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.021, 0.28, 12), darkMetal);
  snScope.rotation.x = Math.PI / 2;
  snScope.position.set(0, 0.085, -0.06);
  const snBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), gunMetal);
  snBolt.rotation.z = Math.PI / 2;
  snBolt.position.set(0.055, 0.03, 0.02);
  sniperGroup.add(snRec, snBarrel, snBrake, snScope, snBolt);
  sniperGroup.visible = false;

  // 5. M2 Flamethrower
  const flamethrowerGroup = new THREE.Group();
  const flBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.42), darkMetal);
  const flTankL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.24, 10), fuelRed);
  flTankL.rotation.x = Math.PI / 2;
  flTankL.position.set(-0.045, -0.04, -0.14);
  const flNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.48, 10), brassMat);
  flNozzle.rotation.x = Math.PI / 2;
  flNozzle.position.set(0, 0.01, -0.44);
  const flPilot = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x6ce0ff })
  );
  flPilot.position.set(0, 0.03, -0.69);
  flamethrowerGroup.add(flBody, flTankL, flNozzle, flPilot);
  flamethrowerGroup.visible = false;

  // 6. RPG-7 Rocket Launcher
  const launcherGroup = new THREE.Group();
  const rpTube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.78, 12), oliveMat);
  rpTube.rotation.x = Math.PI / 2;
  rpTube.position.set(0, 0.04, -0.2);
  const rpShield = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.28, 12), walnut);
  rpShield.rotation.x = Math.PI / 2;
  rpShield.position.set(0, 0.04, -0.12);
  const rpWarhead = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.26, 12), oliveMat);
  rpWarhead.rotation.x = -Math.PI / 2;
  rpWarhead.position.set(0, 0.04, -0.68);
  launcherGroup.add(rpTube, rpShield, rpWarhead);
  launcherGroup.visible = false;

  // 7. Suppressed Pistol
  const sidearmGroup = new THREE.Group();
  const spSlide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.052, 0.24), gunMetal);
  spSlide.position.set(0, 0.03, -0.06);
  const spGrip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.058), polymer);
  spGrip.position.set(0, -0.04, 0.03);
  spGrip.rotation.x = 0.2;
  const spCan = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), darkMetal);
  spCan.rotation.x = Math.PI / 2;
  spCan.position.set(0, 0.032, -0.28);
  sidearmGroup.add(spSlide, spGrip, spCan);
  sidearmGroup.visible = false;

  // 8. Hunter Recurve Bow + Arrow
  const bowGroup = new THREE.Group();
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.32, -0.14),
    new THREE.Vector3(-0.02, 0.04, -0.24),
    new THREE.Vector3(-0.08, -0.28, -0.14),
  ]);
  const bowLimb = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 12, 0.016, 6, false), walnut);
  const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.56, 6), walnut);
  arrowShaft.rotation.x = Math.PI / 2;
  arrowShaft.position.set(0, 0.02, -0.32);
  bowGroup.add(bowLimb, arrowShaft);
  bowGroup.visible = false;

  // 9. Machete / Combat Knife
  const macheteGroup = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.14, 8), walnut);
  handle.position.set(0, -0.02, -0.02);
  handle.rotation.x = 0.35;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.38), bladeMat);
  blade.position.set(0, 0.06, -0.24);
  blade.rotation.x = -0.35;
  macheteGroup.add(handle, blade);
  macheteGroup.visible = false;

  // Multi-Plane Starburst Textured Muzzle Flash + Dynamic PointLight
  const flashTex = createMuzzleFlashTexture();
  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const muzzleFlashGroup = new THREE.Group();
  const starFront = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), flashMat);
  const starCross1 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.22), flashMat);
  starCross1.rotation.y = Math.PI / 2;
  starCross1.position.z = -0.12;
  const starCross2 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.22), flashMat);
  starCross2.rotation.y = Math.PI / 2;
  starCross2.rotation.x = Math.PI / 2;
  starCross2.position.z = -0.12;
  muzzleFlashGroup.add(starFront, starCross1, starCross2);
  muzzleFlashGroup.position.set(0, 0.02, -0.62);
  muzzleFlashGroup.visible = false;

  const muzzleLight = new THREE.PointLight(0xffb44c, 0, 14, 2);
  muzzleLight.position.set(0, 0.06, -0.68);
  weaponPivot.add(muzzleLight);

  weaponPivot.add(
    carbineGroup,
    akGroup,
    shotgunGroup,
    sniperGroup,
    flamethrowerGroup,
    launcherGroup,
    sidearmGroup,
    bowGroup,
    macheteGroup,
    muzzleFlashGroup
  );

  return {
    group,
    weaponPivot,
    carbineGroup,
    akGroup,
    shotgunGroup,
    sniperGroup,
    flamethrowerGroup,
    launcherGroup,
    sidearmGroup,
    bowGroup,
    macheteGroup,
    leftArm,
    rightArm,
    muzzleFlashGroup,
    muzzleLight,
  };
}

export function buildLootDrop(kind: 'ammo' | 'medkit' | 'armor' | 'arrow' | 'hide'): THREE.Group {
  const group = new THREE.Group();
  const color =
    kind === 'ammo'
      ? 0xe5a93c
      : kind === 'medkit'
        ? 0x4fb36d
        : kind === 'armor'
          ? 0x58b8c9
          : kind === 'arrow'
            ? 0xd99b52
            : 0xa6744e;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.72,
    roughness: 0.3,
    metalness: 0.35,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.36), mat);
  box.position.y = 0.28;
  group.add(box);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.46, 18),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  return group;
}
