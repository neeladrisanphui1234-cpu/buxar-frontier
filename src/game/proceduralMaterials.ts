import * as THREE from 'three';

/**
 * Deterministic terrain elevation across the expanded 260m x 260m Buxar Frontier map:
 * - Karmanasha Canal/River channel at z = 30..54 (swimmable depth -2.3m)
 * - Flat highways (z = -2..8 and north-south bridge axis x = -5..5)
 * - Northern Rail Line shelf (z = -86..-72)
 * - Village, Quarry, NGO Camp & Outpost plateaus smoothly blended into Sal/Mahua hills
 */
export function terrainHeightAt(x: number, z: number): number {
  // 1. Karmanasha Canal trough (z = 29.5 .. 54)
  if (z > 29.5 && z <= 56) {
    const mid = 42.2;
    const halfW = 12.7;
    const d = Math.abs(z - mid) / halfW;
    if (d < 1) {
      const smooth = 1 - d * d * (3 - 2 * d);
      const ripple = Math.sin(x * 0.11) * 0.14;
      return -2.35 * smooth + ripple * smooth;
    }
  }

  // 2. Keep key roads & central courtyard flat for vehicles & firefights
  const onMainHwy = Math.abs(z - 2.5) <= 6.5;
  const onNorthRoad = Math.abs(x) <= 6.0 && z >= -95 && z <= 32;
  const onWestRoad = Math.abs(x + 68) <= 5.5 && z >= -10 && z <= 88;
  const onRailLine = Math.abs(z + 80) <= 6.0;
  if (onMainHwy || onNorthRoad || onWestRoad || onRailLine) {
    return 0;
  }

  // 3. Level plateaus for Outposts, Village, NGO Camp & Farmland
  if (Math.abs(x) <= 35 && z >= -32 && z <= 29.5) return 0; // Checkpost
  if (x >= -88 && x <= -50 && z >= -16 && z <= 22) return 0.1; // Naya Tola Village
  if (x >= 54 && x <= 94 && z >= -16 && z <= 24) return 0.1; // Quarry Yard
  if (x >= -90 && x <= -50 && z >= 60 && z <= 96) return 1.2; // NGO Camp
  if (x >= 48 && x <= 88 && z >= 60 && z <= 94) return 1.1; // Canal Lock Battery
  if (x >= -36 && x <= 8 && z >= -74 && z <= -54) return 0.2; // Rail Depot

  // 4. South bank general gentle rise past z > 55
  if (z > 55) {
    const southT = Math.min(1, (z - 55) / 14);
    const wave = Math.sin(x * 0.055) * 0.55 + Math.cos(z * 0.06) * 0.45;
    return 1.1 * southT + wave * southT;
  }

  // 5. Rolling Sal & Mahua ridges outside flat zones
  const overX = Math.max(0, Math.abs(x) - 36);
  const overN = Math.max(0, -32 - z);
  const edgeDist = Math.hypot(overX, overN);
  const blend = Math.min(1, edgeDist / 22);
  const ridgeBoost = x > 42 && z < -30 ? 2.8 : 1.7;
  const hill =
    (Math.sin(x * 0.052 + 0.5) * Math.cos(z * 0.052 - 0.3) * 1.9 +
      Math.sin(x * 0.11 - z * 0.09) * 0.75 +
      ridgeBoost) *
    (blend * blend * (3 - 2 * blend));

  return Math.max(-0.2, hill);
}

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function buildNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCan, outCtx] = createCanvas(w);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const d = sample(x, y + 1);
      const nx = (l - r) * strength;
      const ny = (u - d) * strength;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return finalizeTexture(outCan, repeatX, repeatY, maxAnisotropy, false);
}

export interface ProceduralMaterialSet {
  terrain: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  corrugatedRoof: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  truckBody: THREE.MeshStandardMaterial;
  tarp: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  bark: THREE.MeshStandardMaterial;
  darkBark: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  mahuaFoliage: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  grassBlade: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  fuelDrum: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  railSteel: THREE.MeshStandardMaterial;
  signboard: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  glowSprite: THREE.SpriteMaterial;
  dispose: () => void;
}

export function createProceduralMaterials(maxAnisotropy: number, isMobile: boolean): ProceduralMaterialSet {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const texSize = isMobile ? 256 : 512;

  // 1. 3-Layer Terrain (Wet Mud + Lush Grass + Sal Leaf Litter) + Puddle Roughness Map
  const [tCan, tCtx] = createCanvas(texSize);
  const [thCan, thCtx] = createCanvas(texSize);
  const [trCan, trCtx] = createCanvas(texSize);
  tCtx.fillStyle = '#3c4527';
  tCtx.fillRect(0, 0, texSize, texSize);
  thCtx.fillStyle = '#808080';
  thCtx.fillRect(0, 0, texSize, texSize);
  trCtx.fillStyle = '#d4d4d4';
  trCtx.fillRect(0, 0, texSize, texSize);

  const blotches = isMobile ? 1100 : 3200;
  for (let i = 0; i < blotches; i++) {
    const x = Math.random() * texSize;
    const y = Math.random() * texSize;
    const r = 2 + Math.random() * 8;
    const pick = Math.random();
    if (pick > 0.65) {
      // Wet grass tuft
      tCtx.fillStyle = 'rgba(72, 92, 42, 0.36)';
      thCtx.fillStyle = 'rgba(175,175,175,0.32)';
    } else if (pick > 0.32) {
      // Dark alluvial mud
      tCtx.fillStyle = 'rgba(48, 38, 26, 0.35)';
      thCtx.fillStyle = 'rgba(92,92,92,0.3)';
    } else {
      // Dry golden-brown leaf litter
      tCtx.fillStyle = 'rgba(108, 86, 48, 0.28)';
      thCtx.fillStyle = 'rgba(195,195,195,0.28)';
    }
    tCtx.beginPath();
    tCtx.arc(x, y, r, 0, Math.PI * 2);
    tCtx.fill();
    thCtx.beginPath();
    thCtx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    thCtx.fill();
  }
  // Reflective rainwater puddles on terrain
  for (let p = 0; p < 4; p++) {
    const px = Math.random() * texSize;
    const py = Math.random() * texSize;
    const rx = texSize * (0.07 + Math.random() * 0.08);
    const ry = texSize * (0.05 + Math.random() * 0.06);
    const pGrad = trCtx.createRadialGradient(px, py, 2, px, py, rx);
    pGrad.addColorStop(0, 'rgba(16, 16, 16, 0.94)');
    pGrad.addColorStop(1, 'rgba(200, 200, 200, 0)');
    trCtx.fillStyle = pGrad;
    trCtx.beginPath();
    trCtx.ellipse(px, py, rx, ry, 0.4, 0, Math.PI * 2);
    trCtx.fill();
    tCtx.fillStyle = 'rgba(22, 26, 20, 0.38)';
    tCtx.beginPath();
    tCtx.ellipse(px, py, rx * 0.85, ry * 0.85, 0.4, 0, Math.PI * 2);
    tCtx.fill();
  }
  const terrainTex = finalizeTexture(tCan, 44, 44, maxAnisotropy, true);
  const terrainRough = finalizeTexture(trCan, 44, 44, maxAnisotropy, false);
  const terrainNorm = buildNormalFromHeight(thCan, 2.2, 44, 44, maxAnisotropy);
  textures.push(terrainTex, terrainRough, terrainNorm);

  // 2. Wet Cracked Monsoon Highway Asphalt with Puddle Roughness Map & Centerline
  const [aCan, aCtx] = createCanvas(texSize);
  const [arCan, arCtx] = createCanvas(texSize);
  aCtx.fillStyle = '#262a2b';
  aCtx.fillRect(0, 0, texSize, texSize);
  arCtx.fillStyle = '#9c9c9c';
  arCtx.fillRect(0, 0, texSize, texSize);

  const gritCount = isMobile ? 1200 : 3400;
  for (let i = 0; i < gritCount; i++) {
    const shade = 26 + Math.floor(Math.random() * 28);
    aCtx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 3}, 0.42)`;
    aCtx.fillRect(Math.random() * texSize, Math.random() * texSize, 2, 2);
  }
  for (let p = 0; p < 5; p++) {
    const px = Math.random() * texSize;
    const py = Math.random() * texSize;
    const rx = texSize * (0.08 + Math.random() * 0.14);
    const ry = texSize * (0.05 + Math.random() * 0.09);
    const pGrad = arCtx.createRadialGradient(px, py, 2, px, py, rx);
    pGrad.addColorStop(0, 'rgba(18, 18, 18, 0.94)');
    pGrad.addColorStop(1, 'rgba(150, 150, 150, 0)');
    arCtx.fillStyle = pGrad;
    arCtx.beginPath();
    arCtx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    arCtx.fill();

    aCtx.fillStyle = 'rgba(14, 18, 20, 0.42)';
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx * 0.9, ry * 0.9, 0.2, 0, Math.PI * 2);
    aCtx.fill();
  }
  aCtx.fillStyle = 'rgba(214, 174, 72, 0.58)';
  aCtx.fillRect(0, texSize * 0.485, texSize * 0.45, texSize * 0.03);
  aCtx.fillRect(texSize * 0.62, texSize * 0.485, texSize * 0.32, texSize * 0.03);

  const asphaltTex = finalizeTexture(aCan, 14, 1, maxAnisotropy, true);
  const asphaltRough = finalizeTexture(arCan, 14, 1, maxAnisotropy, false);
  const asphaltNorm = buildNormalFromHeight(arCan, 1.5, 14, 1, maxAnisotropy);
  textures.push(asphaltTex, asphaltRough, asphaltNorm);

  // 3. Weathered Plaster & Exposed Brick Concrete + Normal
  const [cCan, cCtx] = createCanvas(texSize);
  const [chCan, chCtx] = createCanvas(texSize);
  cCtx.fillStyle = '#8b8779';
  cCtx.fillRect(0, 0, texSize, texSize);
  chCtx.fillStyle = '#a0a0a0';
  chCtx.fillRect(0, 0, texSize, texSize);

  for (let i = 0; i < 1400; i++) {
    const g = 100 + Math.floor(Math.random() * 50);
    cCtx.fillStyle = `rgba(${g}, ${g - 4}, ${g - 12}, 0.28)`;
    cCtx.fillRect(Math.random() * texSize, Math.random() * texSize, 4, 4);
  }
  for (let p = 0; p < 4; p++) {
    const bx = Math.random() * (texSize - 70);
    const by = Math.random() * (texSize - 50);
    cCtx.fillStyle = 'rgba(128, 66, 46, 0.72)';
    cCtx.fillRect(bx, by, 54, 34);
    chCtx.fillStyle = '#585858';
    chCtx.fillRect(bx, by, 54, 34);
  }
  const mGrad = cCtx.createLinearGradient(0, texSize * 0.58, 0, texSize);
  mGrad.addColorStop(0, 'rgba(38, 48, 30, 0)');
  mGrad.addColorStop(1, 'rgba(32, 40, 24, 0.72)');
  cCtx.fillStyle = mGrad;
  cCtx.fillRect(0, texSize * 0.58, texSize, texSize * 0.42);
  const concreteTex = finalizeTexture(cCan, 2, 1.5, maxAnisotropy, true);
  const concreteNorm = buildNormalFromHeight(chCan, 2.0, 2, 1.5, maxAnisotropy);
  textures.push(concreteTex, concreteNorm);

  // 4. Masonry Stone Texture
  const [stCan, stCtx] = createCanvas(256);
  const [sthCan, sthCtx] = createCanvas(256);
  stCtx.fillStyle = '#5c5a52';
  stCtx.fillRect(0, 0, 256, 256);
  sthCtx.fillStyle = '#606060';
  sthCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const tone = 78 + Math.floor(Math.random() * 26);
      stCtx.fillStyle = `rgb(${tone + 6}, ${tone + 2}, ${tone - 5})`;
      stCtx.fillRect(x + 2, y + 2, 60, 28);
      sthCtx.fillStyle = '#c8c8c8';
      sthCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  const stoneTex = finalizeTexture(stCan, 4, 2, maxAnisotropy, true);
  const stoneNorm = buildNormalFromHeight(sthCan, 2.8, 4, 2, maxAnisotropy);
  textures.push(stoneTex, stoneNorm);

  // 5. Rusted Corrugated Tin Roof + Normal
  const [rCan, rCtx] = createCanvas(256);
  const [rhCan, rhCtx] = createCanvas(256);
  rCtx.fillStyle = '#555c5b';
  rCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const g = rCtx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, '#3a403f');
    g.addColorStop(0.5, '#6b7270');
    g.addColorStop(1, '#3a403f');
    rCtx.fillStyle = g;
    rCtx.fillRect(x, 0, 16, 256);

    const hg = rhCtx.createLinearGradient(x, 0, x + 16, 0);
    hg.addColorStop(0, '#303030');
    hg.addColorStop(0.5, '#e0e0e0');
    hg.addColorStop(1, '#303030');
    rhCtx.fillStyle = hg;
    rhCtx.fillRect(x, 0, 16, 256);

    rCtx.fillStyle = 'rgba(138, 76, 38, 0.42)';
    rCtx.fillRect(x + 4, Math.random() * 90, 9, 120);
  }
  const roofTex = finalizeTexture(rCan, 4, 2, maxAnisotropy, true);
  const roofNorm = buildNormalFromHeight(rhCan, 3.0, 4, 2, maxAnisotropy);
  textures.push(roofTex, roofNorm);

  // 6. Timber / Wood Planks
  const [wCan, wCtx] = createCanvas(256);
  wCtx.fillStyle = '#5e432c';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    wCtx.fillStyle = Math.random() > 0.5 ? 'rgba(38, 25, 16, 0.36)' : 'rgba(118, 86, 56, 0.25)';
    wCtx.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 3);
  }
  const woodTex = finalizeTexture(wCan, 2, 2, maxAnisotropy, true);
  const woodNorm = buildNormalFromHeight(wCan, 1.8, 2, 2, maxAnisotropy);
  textures.push(woodTex, woodNorm);

  // 7. Bark & Foliage Leaf Textures
  const [bCan, bCtx] = createCanvas(256);
  bCtx.fillStyle = '#473628';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    bCtx.fillStyle = Math.random() > 0.45 ? 'rgba(26, 20, 14, 0.5)' : 'rgba(92, 74, 52, 0.32)';
    bCtx.fillRect(Math.random() * 256, 0, 3 + Math.random() * 5, 256);
  }
  const barkTex = finalizeTexture(bCan, 2, 4, maxAnisotropy, true);
  const barkNorm = buildNormalFromHeight(bCan, 2.5, 2, 4, maxAnisotropy);
  textures.push(barkTex, barkNorm);

  const [fCan, fCtx] = createCanvas(256);
  fCtx.fillStyle = '#2d4b24';
  fCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const pick = Math.random();
    fCtx.fillStyle =
      pick > 0.68
        ? 'rgba(84, 118, 48, 0.55)'
        : pick > 0.3
          ? 'rgba(42, 74, 34, 0.55)'
          : 'rgba(25, 44, 21, 0.55)';
    fCtx.beginPath();
    fCtx.ellipse(Math.random() * 256, Math.random() * 256, 7, 13, Math.random() * Math.PI, 0, Math.PI * 2);
    fCtx.fill();
  }
  const foliageTex = finalizeTexture(fCan, 2, 2, maxAnisotropy, true);
  textures.push(foliageTex);

  // 8. Checkpost Signboard Texture
  const [sgCan, sgCtx] = createCanvas(512);
  sgCtx.fillStyle = '#1e2c22';
  sgCtx.fillRect(0, 0, 512, 256);
  sgCtx.strokeStyle = '#e5a93c';
  sgCtx.lineWidth = 10;
  sgCtx.strokeRect(12, 12, 488, 232);
  sgCtx.fillStyle = '#e5a93c';
  sgCtx.font = 'bold 34px sans-serif';
  sgCtx.textAlign = 'center';
  sgCtx.fillText('KARMANASHA CHECKPOST', 256, 92);
  sgCtx.fillStyle = '#e6ece7';
  sgCtx.font = 'bold 24px monospace';
  sgCtx.fillText('SECTOR 01 · BUXAR AXIS', 256, 146);
  sgCtx.fillStyle = '#d94a3d';
  sgCtx.font = 'bold 20px sans-serif';
  sgCtx.fillText('RESTRICTED FREIGHT CORRIDOR', 256, 198);
  const signTex = finalizeTexture(sgCan, 1, 1, maxAnisotropy, true);
  signTex.wrapS = THREE.ClampToEdgeWrapping;
  signTex.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(signTex);

  // 9. Sandbag & Glow / Contact Shadows
  const [sbCan, sbCtx] = createCanvas(128);
  sbCtx.fillStyle = '#7e7154';
  sbCtx.fillRect(0, 0, 128, 128);
  sbCtx.strokeStyle = 'rgba(48, 40, 26, 0.28)';
  for (let i = 0; i < 128; i += 6) {
    sbCtx.beginPath();
    sbCtx.moveTo(i, 0);
    sbCtx.lineTo(i, 128);
    sbCtx.moveTo(0, i);
    sbCtx.lineTo(128, i);
    sbCtx.stroke();
  }
  const sandbagTex = finalizeTexture(sbCan, 2, 1, maxAnisotropy, true);
  textures.push(sandbagTex);

  const [sCan, sCtx] = createCanvas(128);
  const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(4, 7, 5, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(4, 7, 5, 0.25)');
  sGrad.addColorStop(1, 'rgba(4, 7, 5, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(sCan);
  textures.push(shadowTex);

  const [gCan, gCtx] = createCanvas(128);
  const gGrad = gCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gGrad.addColorStop(0, 'rgba(255, 224, 160, 0.95)');
  gGrad.addColorStop(0.32, 'rgba(255, 175, 82, 0.45)');
  gGrad.addColorStop(0.7, 'rgba(235, 132, 48, 0.12)');
  gGrad.addColorStop(1, 'rgba(235, 132, 48, 0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(gCan);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(glowTex);

  // Materials
  const terrain = new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughnessMap: terrainRough,
    normalMap: terrainNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });

  const asphalt = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughnessMap: asphaltRough,
    normalMap: asphaltNorm,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: isMobile ? 0.55 : 0.72,
    metalness: 0.08,
  });

  const concrete = new THREE.MeshStandardMaterial({
    map: concreteTex,
    normalMap: concreteNorm,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.88,
    metalness: 0.04,
  });

  const stone = new THREE.MeshStandardMaterial({
    map: stoneTex,
    normalMap: stoneNorm,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.86,
    metalness: 0.05,
  });

  const corrugatedRoof = new THREE.MeshStandardMaterial({
    map: roofTex,
    normalMap: roofNorm,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.54,
    metalness: 0.56,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: woodTex,
    normalMap: woodNorm,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.84,
    metalness: 0.04,
  });

  const truckBody = new THREE.MeshStandardMaterial({
    color: 0x3b4f40,
    roughness: 0.36,
    metalness: 0.52,
  });

  const tarp = new THREE.MeshStandardMaterial({
    map: sandbagTex,
    color: 0x6f684e,
    roughness: 0.9,
    metalness: 0.02,
  });

  const water = new THREE.MeshPhysicalMaterial({
    color: 0x1d383d,
    roughness: isMobile ? 0.22 : 0.1,
    metalness: 0.25,
    clearcoat: isMobile ? 0.4 : 0.92,
    clearcoatRoughness: 0.1,
  });

  const bark = new THREE.MeshStandardMaterial({
    map: barkTex,
    normalMap: barkNorm,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.94,
    metalness: 0.02,
  });

  const darkBark = new THREE.MeshStandardMaterial({
    map: barkTex,
    color: 0x6c594b,
    roughness: 0.95,
    metalness: 0.02,
  });

  const foliage = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0x4b7039,
    roughness: 0.82,
    metalness: 0.02,
  });

  const mahuaFoliage = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0x6f7c38,
    roughness: 0.8,
    metalness: 0.02,
  });

  const palmFrond = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0x567f3a,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const bamboo = new THREE.MeshStandardMaterial({
    color: 0x627c3b,
    roughness: 0.48,
    metalness: 0.06,
  });

  const rock = new THREE.MeshStandardMaterial({
    map: stoneTex,
    normalMap: stoneNorm,
    color: 0x63655d,
    roughness: 0.9,
    metalness: 0.06,
  });

  const grassBlade = new THREE.MeshStandardMaterial({
    color: 0x6b8f42,
    roughness: 0.72,
    metalness: 0.02,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const sandbag = new THREE.MeshStandardMaterial({
    map: sandbagTex,
    roughness: 0.94,
    metalness: 0.02,
  });

  const fuelDrum = new THREE.MeshStandardMaterial({
    color: 0xab3226,
    roughness: 0.42,
    metalness: 0.56,
  });

  const crateWood = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0x9b7a52,
    roughness: 0.82,
    metalness: 0.05,
  });

  const railSteel = new THREE.MeshStandardMaterial({
    color: 0x4b4642,
    roughness: 0.42,
    metalness: 0.85,
  });

  const signboard = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.52,
    metalness: 0.28,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  const glowSprite = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.78,
  });

  materials.push(
    terrain,
    asphalt,
    concrete,
    stone,
    corrugatedRoof,
    wood,
    truckBody,
    tarp,
    water,
    bark,
    darkBark,
    foliage,
    mahuaFoliage,
    palmFrond,
    bamboo,
    rock,
    grassBlade,
    sandbag,
    fuelDrum,
    crateWood,
    railSteel,
    signboard,
    contactShadow,
    glowSprite
  );

  return {
    terrain,
    asphalt,
    concrete,
    stone,
    corrugatedRoof,
    wood,
    truckBody,
    tarp,
    water,
    bark,
    darkBark,
    foliage,
    mahuaFoliage,
    palmFrond,
    bamboo,
    rock,
    grassBlade,
    sandbag,
    fuelDrum,
    crateWood,
    railSteel,
    signboard,
    contactShadow,
    glowSprite,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
