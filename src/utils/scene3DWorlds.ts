import * as THREE from 'three';

export type WorldTheme =
  | 'classroom'
  | 'cafe'
  | 'office'
  | 'home'
  | 'bedroom'
  | 'kitchen-dining'
  | 'market'
  | 'village'
  | 'angkor-temple'
  | 'royal-palace'
  | 'magic-forest'
  | 'action-arena'
  | 'park'
  | 'city'
  | 'hospital'
  | 'beach'
  | 'river-pond'
  | 'temple-pagoda'
  | 'mountain-forest'
  | 'horror-interior'
  | 'horror-forest'
  | 'studio';

export interface StageAnchor {
  x: number;
  y: number;
  z: number;
  rotY: number;
  seated?: boolean;
}

export interface WorldStageAnchors {
  standPrimary: StageAnchor;
  standSecondary: StageAnchor;
  seatPrimary?: StageAnchor;
  seatSecondary?: StageAnchor;
  bedSpot?: StageAnchor;
  boardSpot?: StageAnchor;
  doorSpot?: StageAnchor;
  walkStart: { x: number; z: number };
  walkEnd: { x: number; z: number };
  /** Default camera elevation boost for scenic worlds */
  defaultCamY?: number;
}

export interface BuiltWorld {
  theme: WorldTheme;
  group: THREE.Group;
  skyColor: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  anchors: WorldStageAnchors;
  supportsSitting: boolean;
  update: (globalTime: number, slideElapsed: number) => void;
}

export function resolveWorldTheme(sceneId: string): WorldTheme {
  switch (sceneId) {
    case 'classroom-library':
      return 'classroom';
    case 'cozy-cafe':
      return 'cafe';
    case 'office-work':
      return 'office';
    case 'home-living':
      return 'home';
    case 'bedroom':
      return 'bedroom';
    case 'kitchen-dining':
      return 'kitchen-dining';
    case 'market-street':
      return 'market';
    case 'khmer-village':
    case 'sunrise-countryside':
      return 'village';
    case 'angkor-temple':
      return 'angkor-temple';
    case 'royal-palace':
      return 'royal-palace';
    case 'magic-forest':
      return 'magic-forest';
    case 'action-arena':
      return 'action-arena';
    case 'park-garden':
      return 'park';
    case 'city-street':
    case 'modern-city':
      return 'city';
    case 'hospital-room':
      return 'hospital';
    case 'ocean-sunset':
      return 'beach';
    case 'river-pond':
      return 'river-pond';
    case 'temple-pagoda':
      return 'temple-pagoda';
    case 'mountain-forest':
      return 'mountain-forest';
    case 'old-hotel':
    case 'lobby-midnight':
    case 'door-room-7':
    case 'empty-room':
    case 'mirror-ghost':
    case 'mirror-morning':
      return 'horror-interior';
    case 'storm-night':
    case 'misty-forest':
    case 'blood-eclipse':
      return 'horror-forest';
    default:
      return 'studio';
  }
}

// ===== PROCEDURAL CANVAS TEXTURES (ZERO 404s, SRGBColorSpace) =====

function makeWoodTexture(baseHex: string, grainHex: string, planks = 6): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, 512, plankH);

    // Organic wood fibers
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.25;
    for (let g = 0; g < 9; g++) {
      ctx.lineWidth = 1 + (g % 2);
      ctx.beginPath();
      const gy = y + ((g + 0.5) / 9) * plankH;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + (g % 2 ? 4 : -4), 340, gy + (g % 2 ? -3 : 3), 512, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Plank seam
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y, 512, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeChalkboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 128, 30, 256, 128, 300);
  grad.addColorStop(0, '#1e4234');
  grad.addColorStop(1, '#122920');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle chalk dust smudge
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.beginPath();
  ctx.ellipse(260, 128, 180, 75, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chalk lesson lines & simple geometry diagram
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('មេរៀនថ្ងៃនេះ', 42, 62);

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 76);
  ctx.lineTo(220, 76);
  ctx.stroke();

  ctx.font = '20px sans-serif';
  ctx.fillText('១. ការខិតខំប្រឹងប្រែង', 42, 118);
  ctx.fillText('២. វិន័យ និងពេលវេលា', 42, 156);
  ctx.fillText('៣. គោលដៅជីវិត', 42, 194);

  // Chalk triangle & circle diagram on right side
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
  ctx.beginPath();
  ctx.moveTo(355, 190);
  ctx.lineTo(415, 86);
  ctx.lineTo(465, 190);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
  ctx.beginPath();
  ctx.arc(395, 148, 28, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrickTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4a3028';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 6;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const tones = ['#7c4434', '#8b4e3c', '#6e3a2c', '#945642'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = tones[(r * 7 + col * 3 + 12) % tones.length];
      ctx.fillRect(col * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeDoorNumberTexture(numStr: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#291a12';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 216, 216);
  ctx.fillStyle = '#f3d08a';
  ctx.font = 'bold 148px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 128, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3d6b35';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 197 + 41) % 512;
    const y = (i * 313 + 73) % 512;
    ctx.fillStyle = i % 3 === 0 ? '#4d8242' : i % 3 === 1 ? '#2f5729' : '#659648';
    ctx.fillRect(x, y, 4, 9);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function makeRoadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#25272d';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle asphalt grain
  for (let i = 0; i < 1000; i++) {
    const x = (i * 131 + 17) % 512;
    const y = (i * 257 + 29) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 3, 3);
  }
  // Dashed yellow center lane
  ctx.fillStyle = '#facc15';
  for (let x = 20; x < 512; x += 110) {
    ctx.fillRect(x, 246, 62, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

function makeTileTexture(c1: string, c2: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

// ===== CINEMATIC PBR TEXTURES FOR KHMER TEMPLE, ROYAL PALACE, FANTASY, ACTION & SKY DOMES =====

function makeSandstoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e6c54';
  ctx.fillRect(0, 0, 512, 512);

  // Ancient carved Angkor laterite/sandstone masonry courses
  const rows = 8;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const tones = ['#9c876a', '#8c775c', '#a89274', '#7f6c52', '#948063'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      ctx.fillStyle = tones[(r * 5 + col * 3 + 16) % tones.length];
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Subtle bevel highlight & shadow for depth
      ctx.fillStyle = 'rgba(255, 242, 214, 0.14)';
      ctx.fillRect(x + 2, y + 2, colW - 4, 4);
      ctx.fillStyle = 'rgba(32, 24, 16, 0.24)';
      ctx.fillRect(x + 2, y + rowH - 6, colW - 4, 4);

      // Carved Khmer lotus relief motif on alternating blocks
      if ((r + col) % 2 === 0) {
        ctx.strokeStyle = 'rgba(62, 46, 28, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 12, y + 12, colW - 24, rowH - 24);
      }
    }
  }

  // Weathering grain & subtle temple moss flecks
  for (let i = 0; i < 1400; i++) {
    const x = (i * 199 + 29) % 512;
    const y = (i * 353 + 67) % 512;
    ctx.fillStyle =
      i % 7 === 0
        ? 'rgba(72, 102, 54, 0.22)'
        : i % 2 === 0
        ? 'rgba(255, 240, 210, 0.06)'
        : 'rgba(25, 18, 12, 0.1)';
    ctx.fillRect(x, y, 4, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeRoyalBrocadeWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#4c0f1d');
  grad.addColorStop(0.5, '#681527');
  grad.addColorStop(1, '#3d0b16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Ornate Khmer Kbach golden diamond lattice
  ctx.strokeStyle = 'rgba(244, 196, 78, 0.24)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let y = 0; y <= 512; y += step) {
    for (let x = 0; x <= 512; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 24);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x, y + 24);
      ctx.lineTo(x - 24, y);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(251, 211, 108, 0.2)';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gilded horizontal cornice & dado frieze bands
  ctx.fillStyle = 'rgba(244, 196, 78, 0.55)';
  ctx.fillRect(0, 24, 512, 10);
  ctx.fillRect(0, 474, 512, 14);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
  ctx.fillRect(0, 40, 512, 3);
  ctx.fillRect(0, 464, 512, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makeMagicForestFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#152538';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1500; i++) {
    const x = (i * 173 + 31) % 512;
    const y = (i * 293 + 59) % 512;
    ctx.fillStyle =
      i % 9 === 0
        ? 'rgba(56, 189, 248, 0.22)'
        : i % 5 === 0
        ? 'rgba(168, 85, 247, 0.16)'
        : i % 2 === 0
        ? '#1e3a4c'
        : '#102030';
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 5), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function makeCanyonRockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#47362e';
  ctx.fillRect(0, 0, 512, 512);

  // Stratified volcanic rock slabs & glowing cracks
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(92, 68, 56, 0.45)' : 'rgba(38, 28, 24, 0.38)';
    ctx.fillRect(0, y, 512, 26);
  }
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const sx = (i * 97) % 512;
    const sy = (i * 149) % 512;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 38, sy + 24);
    ctx.lineTo(sx + 68, sy + 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makeSkyDomeTexture(
  topHex: string,
  midHex: string,
  horizonHex: string,
  groundHex: string,
  withStars = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.32, midHex);
  grad.addColorStop(0.52, horizonHex);
  grad.addColorStop(0.62, groundHex);
  grad.addColorStop(1.0, groundHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft sun/horizon atmospheric glow band
  const glow = ctx.createRadialGradient(256, 252, 16, 256, 252, 195);
  glow.addColorStop(0, 'rgba(255, 244, 214, 0.34)');
  glow.addColorStop(0.55, 'rgba(255, 220, 175, 0.12)');
  glow.addColorStop(1, 'rgba(255, 220, 175, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 340);

  if (withStars) {
    for (let i = 0; i < 160; i++) {
      const sx = (i * 197 + 13) % 512;
      const sy = (i * 89 + 7) % 210;
      const r = i % 7 === 0 ? 1.8 : 1.0;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.42 + (i % 5) * 0.11})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFluffyCloud(colorHex: number, emissiveHex: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.25,
    roughness: 0.92,
    metalness: 0,
  });
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 1.05],
    [-0.95, -0.12, 0.1, 0.78],
    [0.95, -0.1, -0.08, 0.82],
    [-0.42, 0.35, -0.1, 0.72],
    [0.45, 0.28, 0.12, 0.68],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.scale.set(1.18, 0.68, 0.88);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function buildLotusFlower(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.65 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.18,
    roughness: 0.42,
  });
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 14), padMat);
  pad.position.y = 0.015;
  g.add(pad);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), petalMat);
    petal.scale.set(0.62, 1.25, 0.42);
    petal.position.set(Math.cos(a) * 0.075, 0.075, Math.sin(a) * 0.075);
    petal.rotation.y = -a;
    petal.rotation.z = 0.45;
    g.add(petal);
  }
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), centerMat);
  bud.position.y = 0.08;
  g.add(bud);

  g.position.set(x, 0.02, z);
  return g;
}

function addVolumetricLightBeam(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotZ: number,
  colorHex: number,
  opacity = 0.095,
  radiusBottom = 1.9,
  height = 8.5
) {
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(radiusBottom, height, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beam.position.set(x, y, z);
  beam.rotation.z = rotZ;
  group.add(beam);
  return beam;
}

function addCinematicBackdrop(
  group: THREE.Group,
  opts: {
    top: string;
    mid: string;
    horizon: string;
    ground: string;
    stars?: boolean;
    clouds?: { color: number; emissive: number; count: number };
    mountains?: { color: number; count: number; radius: number; maxH: number };
    particles?: { color: number; count: number; rise?: boolean };
  }
): (t: number) => void {
  const skyTex = makeSkyDomeTexture(opts.top, opts.mid, opts.horizon, opts.ground, opts.stars);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(42, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  group.add(skyDome);

  const cloudNodes: { node: THREE.Group; baseX: number; speed: number; baseY: number }[] = [];
  if (opts.clouds) {
    for (let i = 0; i < opts.clouds.count; i++) {
      const cl = buildFluffyCloud(
        opts.clouds.color,
        opts.clouds.emissive,
        1.25 + (i % 3) * 0.45
      );
      const bx = -16 + (i / Math.max(1, opts.clouds.count - 1)) * 32;
      const by = 6.2 + (i % 3) * 1.4;
      const bz = -18 - (i % 3) * 4.5;
      cl.position.set(bx, by, bz);
      group.add(cl);
      cloudNodes.push({ node: cl, baseX: bx, speed: 0.18 + (i % 3) * 0.08, baseY: by });
    }
  }

  if (opts.mountains) {
    const mMat = new THREE.MeshStandardMaterial({
      color: opts.mountains.color,
      roughness: 0.96,
      metalness: 0,
    });
    for (let i = 0; i < opts.mountains.count; i++) {
      const a = Math.PI * 0.12 + (i / Math.max(1, opts.mountains.count - 1)) * Math.PI * 0.76;
      const mh = opts.mountains.maxH * (0.55 + ((i * 23) % 10) * 0.05);
      const mr = mh * (0.95 + (i % 3) * 0.25);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), mMat);
      peak.position.set(
        Math.cos(a) * opts.mountains.radius,
        mh * 0.42 - 0.3,
        -Math.sin(a) * opts.mountains.radius
      );
      peak.rotation.y = i * 0.9;
      group.add(peak);
    }
  }

  const motes: { mesh: THREE.Mesh; seed: number; baseX: number; baseY: number; baseZ: number }[] = [];
  if (opts.particles) {
    const pGeo = new THREE.SphereGeometry(0.032, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({
      color: opts.particles.color,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < opts.particles.count; i++) {
      const m = new THREE.Mesh(pGeo, pMat);
      const bx = ((i * 37) % 100) / 100 * 7.2 - 3.6;
      const by = 0.4 + ((i * 53) % 100) / 100 * 3.1;
      const bz = -0.3 - ((i * 29) % 100) / 100 * 6.2;
      m.position.set(bx, by, bz);
      group.add(m);
      motes.push({ mesh: m, seed: i * 1.17, baseX: bx, baseY: by, baseZ: bz });
    }
  }

  const rise = Boolean(opts.particles?.rise);
  return (t: number) => {
    for (const c of cloudNodes) {
      c.node.position.x = ((c.baseX + t * c.speed + 20) % 40) - 20;
      c.node.position.y = c.baseY + Math.sin(t * 0.4 + c.baseX) * 0.14;
    }
    for (const p of motes) {
      if (rise) {
        p.mesh.position.y = 0.25 + ((p.baseY + t * 0.65) % 3.6);
        p.mesh.position.x = p.baseX + Math.sin(t * 1.3 + p.seed) * 0.32;
      } else {
        p.mesh.position.y = p.baseY + Math.sin(t * 0.8 + p.seed) * 0.22;
        p.mesh.position.x = p.baseX + Math.cos(t * 0.55 + p.seed) * 0.26;
      }
    }
  };
}

// ===== SHARED COMPOSITE 3D PROP BUILDERS (3-12 PARTS EACH, GROUNDED AT y=0) =====

function buildChair(woodMat: THREE.Material, cushionMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.45, 8);
  const legPos: [number, number][] = [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.225, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.46), cushionMat);
  seat.position.y = 0.46;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Backrest posts + panel at -Z so seated actor faces +Z
  const postGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8);
  for (const px of [-0.19, 0.19]) {
    const p = new THREE.Mesh(postGeo, woodMat);
    p.position.set(px, 0.72, -0.21);
    p.castShadow = true;
    g.add(p);
  }
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.045), cushionMat);
  backPanel.position.set(0, 0.82, -0.21);
  backPanel.castShadow = true;
  g.add(backPanel);

  return g;
}

function buildWoodenDesk(
  woodMat: THREE.Material,
  metalMat: THREE.Material,
  w = 1.15,
  d = 0.64,
  h = 0.74
): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, d), woodMat);
  top.position.y = h;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.09, d - 0.12), woodMat);
  apron.position.y = h - 0.07;
  g.add(apron);

  const legGeo = new THREE.BoxGeometry(0.05, h - 0.02, 0.05);
  const dx = w / 2 - 0.06;
  const dz = d / 2 - 0.06;
  for (const [lx, lz] of [
    [-dx, -dz],
    [dx, -dz],
    [-dx, dz],
    [dx, dz],
  ]) {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lx, (h - 0.02) / 2, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

function buildOpenBook(coverHex: number): THREE.Group {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: coverHex, roughness: 0.75 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xf8f5eb, roughness: 0.9 });

  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.24), pageMat);
  leftPage.position.set(-0.095, 0.016, 0);
  leftPage.rotation.z = 0.08;
  g.add(leftPage);

  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.24), pageMat);
  rightPage.position.set(0.095, 0.016, 0);
  rightPage.rotation.z = -0.08;
  g.add(rightPage);

  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.01, 0.26), coverMat);
  cover.position.y = 0.005;
  g.add(cover);
  return g;
}

function buildCoffeeMug(ceramicHex = 0xf8fafc): { group: THREE.Group; steamMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const cupMat = new THREE.MeshStandardMaterial({
    color: ceramicHex,
    roughness: 0.22,
    metalness: 0.05,
  });
  const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x3b1f12, roughness: 0.12 });

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.065, 0.014, 16), cupMat);
  saucer.position.y = 0.007;
  g.add(saucer);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.1, 16), cupMat);
  body.position.y = 0.06;
  body.castShadow = true;
  g.add(body);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14), cupMat);
  handle.position.set(0.054, 0.064, 0);
  g.add(handle);

  const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.046, 14), coffeeMat);
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.104;
  g.add(liquid);

  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const steamMesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), steamMat);
  steamMesh.scale.set(0.7, 1.8, 0.7);
  steamMesh.position.y = 0.19;
  g.add(steamMesh);

  return { group: g, steamMesh };
}

function buildLaptop(): THREE.Group {
  const g = new THREE.Group();
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.72,
  });
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    roughness: 0.15,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.28), aluMat);
  base.position.y = 0.009;
  base.castShadow = true;
  g.add(base);

  const keys = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.006, 0.14), keyMat);
  keys.position.set(0, 0.02, -0.02);
  g.add(keys);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.018, -0.135);
  lidPivot.rotation.x = -0.3;
  g.add(lidPivot);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.27, 0.012), aluMat);
  lid.position.set(0, 0.135, 0);
  lid.castShadow = true;
  lidPivot.add(lid);

  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.23), screenMat);
  display.position.set(0, 0.138, 0.008);
  lidPivot.add(display);

  return g;
}

function buildPottedPlant(): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x9a4b32, roughness: 0.78 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x2c1e15, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.58 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.34, 14), potMat);
  pot.position.y = 0.17;
  pot.castShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 16), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.34;
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), soilMat);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.33;
  g.add(soil);

  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 6), leafMat);
    leaf.position.set(Math.cos(ang) * 0.14, 0.54 + (i % 2) * 0.12, Math.sin(ang) * 0.14);
    leaf.rotation.z = -Math.cos(ang) * 0.45;
    leaf.rotation.x = Math.sin(ang) * 0.45;
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

function buildKhmerPalmTree(height = 5.4, lean = 0.14): { group: THREE.Group; crown: THREE.Group } {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2e6f3e, roughness: 0.62 });
  const fruitMat = new THREE.MeshStandardMaterial({ color: 0x432818, roughness: 0.48 });

  // Segmented slightly curved palm trunk
  const segs = 6;
  let curX = 0;
  let curY = 0;
  const segH = height / segs;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const rBot = 0.24 - t * 0.1;
    const rTop = 0.22 - (t + 1 / segs) * 0.09;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.06, 10), trunkMat);
    seg.position.set(curX + lean * t * 0.45, curY + segH * 0.5, 0);
    seg.rotation.z = -lean * 0.16 * (t + 0.3);
    seg.castShadow = true;
    g.add(seg);
    curX += lean * 0.18 * (t + 0.2);
    curY += segH;
  }

  const crown = new THREE.Group();
  crown.position.set(curX + lean * 0.3, curY, 0);
  g.add(crown);

  // Palm sugar fruits cluster
  for (let f = 0; f < 4; f++) {
    const fa = (f / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), fruitMat);
    nut.position.set(Math.cos(fa) * 0.18, -0.14, Math.sin(fa) * 0.18);
    crown.add(nut);
  }

  // Layered fan palm fronds
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = a;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.75, 5), frondMat);
    frond.scale.set(1.0, 1.0, 0.22);
    frond.rotation.z = -1.18 - (i % 2) * 0.24;
    frond.position.set(0.82, 0.12 - (i % 2) * 0.18, 0);
    frond.castShadow = true;
    frondPivot.add(frond);
    crown.add(frondPivot);
  }
  return { group: g, crown };
}

function buildShadeTree(scale = 1.0, foliageHex = 0x2d6a4f): { group: THREE.Group; canopy: THREE.Group } {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x523929, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.72 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 10), barkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  g.add(trunk);

  const canopy = new THREE.Group();
  canopy.position.y = 2.55;
  g.add(canopy);

  const puffs: [number, number, number, number][] = [
    [0, 0.35, 0, 1.15],
    [-0.72, -0.05, 0.35, 0.85],
    [0.75, 0.0, -0.28, 0.9],
    [0.18, 0.85, 0.25, 0.78],
    [-0.35, 0.1, -0.68, 0.8],
  ];
  for (const [px, py, pz, pr] of puffs) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 1), leafMat);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    canopy.add(puff);
  }

  g.scale.setScalar(scale);
  return { group: g, canopy };
}

function buildBookshelf(woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.38), woodMat);
  frame.position.y = 1.2;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  const bookColors = [0xb91c1c, 0x1d4ed8, 0x0f766e, 0xd97706, 0x7c3aed, 0x334155];
  for (let row = 0; row < 4; row++) {
    const shelfY = 0.42 + row * 0.52;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.4), woodMat);
    shelf.position.set(0, shelfY, 0.02);
    g.add(shelf);

    for (let b = 0; b < 7; b++) {
      const bh = 0.28 + ((row * 3 + b) % 3) * 0.045;
      const bMat = new THREE.MeshStandardMaterial({
        color: bookColors[(row * 5 + b) % bookColors.length],
        roughness: 0.72,
      });
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.12, bh, 0.24), bMat);
      book.position.set(-0.54 + b * 0.175, shelfY + 0.02 + bh / 2, 0.08);
      g.add(book);
    }
  }
  return g;
}

// ===== 12 CINEMATIC 3D MOVIE WORLDS =====

function buildClassroomWorld(): BuiltWorld {
  const group = new THREE.Group();
  const woodFloorTex = makeWoodTexture('#7c573a', '#4a301e', 8);
  woodFloorTex.repeat.set(4, 4);
  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.62 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xeee5d5, roughness: 0.88 });
  const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.58 });
  const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0xb67e48, roughness: 0.54 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 });
  const chairCushionMat = new THREE.MeshStandardMaterial({ color: 0x996436, roughness: 0.68 });

  // Floor & walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.25), wallMat);
  backWall.position.set(0, 2.6, -3.2);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 12), wallMat);
  leftWall.position.set(-5.2, 2.6, 1.5);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 12), wallMat);
  rightWall.position.set(5.2, 2.6, 1.5);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Sunlit Classroom Window on left wall
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfde68a,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  for (const wz of [-1.2, 1.1]) {
    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 1.5), winGlowMat);
    winPane.position.set(-5.05, 2.2, wz);
    group.add(winPane);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.02, 0.08), trimWoodMat);
    frame.position.set(-5.03, 2.2, wz);
    group.add(frame);
  }

  // Hero Green Chalkboard with Khmer lesson text & chalk ledge
  const boardTex = makeChalkboardTexture();
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.75),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 })
  );
  boardFace.position.set(-0.35, 1.95, -3.02);
  group.add(boardFace);

  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.92, 0.09), trimWoodMat);
  boardFrame.position.set(-0.35, 1.95, -3.07);
  group.add(boardFrame);

  const chalkTray = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.07, 0.18), trimWoodMat);
  chalkTray.position.set(-0.35, 1.01, -2.96);
  group.add(chalkTray);

  // Tall Library Bookshelf on right side of back wall
  const shelf = buildBookshelf(trimWoodMat);
  shelf.position.set(2.95, 0, -2.82);
  group.add(shelf);

  // Teacher's Podium on left-front near chalkboard
  const podium = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.06, 0.48), trimWoodMat);
  podium.position.set(-1.75, 0.53, -1.7);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Hero Front Student Desk + Chair (Primary seated study spot)
  const studentDesk = buildWoodenDesk(deskWoodMat, metalMat, 1.25, 0.64, 0.74);
  studentDesk.position.set(0.0, 0, 0.42);
  group.add(studentDesk);

  const openBook = buildOpenBook(0x1d4ed8);
  openBook.position.set(0.0, 0.77, 0.36);
  group.add(openBook);

  const studentChair = buildChair(trimWoodMat, chairCushionMat);
  studentChair.position.set(0.0, 0, -0.05);
  group.add(studentChair);

  // Second Student Desk + Chair next to it (for two-shot classroom study/dialogue!)
  const desk2 = buildWoodenDesk(deskWoodMat, metalMat, 1.12, 0.6, 0.74);
  desk2.position.set(-1.55, 0, 0.55);
  group.add(desk2);
  const book2 = buildOpenBook(0x0f766e);
  book2.position.set(-1.55, 0.77, 0.5);
  group.add(book2);
  const chair2 = buildChair(trimWoodMat, chairCushionMat);
  chair2.position.set(-1.55, 0, 0.08);
  group.add(chair2);

  // Third Background Desk
  const desk3 = buildWoodenDesk(deskWoodMat, metalMat, 1.12, 0.6, 0.74);
  desk3.position.set(1.65, 0, 0.6);
  group.add(desk3);
  const chair3 = buildChair(trimWoodMat, chairCushionMat);
  chair3.position.set(1.65, 0, 0.14);
  group.add(chair3);

  return {
    theme: 'classroom',
    group,
    skyColor: 0xdfd3bf,
    fogColor: 0xdfd3bf,
    fogNear: 12,
    fogFar: 26,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.45, y: 0, z: -1.45, rotY: 0.25 },
      standSecondary: { x: 0.72, y: 0, z: -1.2, rotY: -0.55 },
      seatPrimary: { x: 0.0, y: 0, z: -0.02, rotY: 0.0, seated: true },
      seatSecondary: { x: -1.55, y: 0, z: 0.1, rotY: 0.28, seated: true },
      boardSpot: { x: -0.65, y: 0, z: -2.05, rotY: 0.35 },
      walkStart: { x: -2.4, z: -0.8 },
      walkEnd: { x: 0.25, z: -1.35 },
    },
    update: () => {},
  };
}

function buildCafeWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorTex = makeWoodTexture('#69452c', '#3d2415', 8);
  floorTex.repeat.set(4, 4);
  const brickTex = makeBrickTexture();

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xeadbc8, roughness: 0.86 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1e, roughness: 0.52 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.32, metalness: 0.75 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.74 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.25), brickMat);
  backWall.position.set(0, 2.6, -3.4);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 12), creamWallMat);
  leftWall.position.set(-4.8, 2.6, 1.2);
  group.add(leftWall);

  // Espresso Bar Counter in background
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.02, 0.76), darkWoodMat);
  counter.position.set(0.8, 0.51, -2.55);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const espressoMachine = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.48, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2, metalness: 0.88 })
  );
  espressoMachine.position.set(1.4, 1.26, -2.55);
  group.add(espressoMachine);

  // Warm glowing pendant lamps overhead
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  for (const lx of [-1.2, 0.0, 1.35]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.5, 6), metalMat);
    cord.position.set(lx, 3.65, -0.35);
    group.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 14, 1, true), metalMat);
    shade.position.set(lx, 2.86, -0.35);
    group.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), bulbMat);
    bulb.position.set(lx, 2.74, -0.35);
    group.add(bulb);
  }

  // Hero Center Round Café Table + 2 Facing Chairs + Steaming Coffee Cups!
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 24), darkWoodMat);
  tableTop.position.set(0, 0.74, -0.15);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  const tablePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.72, 12), metalMat);
  tablePedestal.position.set(0, 0.36, -0.15);
  group.add(tablePedestal);

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 16), metalMat);
  tableBase.position.set(0, 0.02, -0.15);
  group.add(tableBase);

  const chairLeft = buildChair(darkWoodMat, cushionMat);
  chairLeft.position.set(-0.82, 0, -0.2);
  chairLeft.rotation.y = Math.PI / 2 - 0.18;
  group.add(chairLeft);

  const chairRight = buildChair(darkWoodMat, cushionMat);
  chairRight.position.set(0.82, 0, -0.2);
  chairRight.rotation.y = -Math.PI / 2 + 0.18;
  group.add(chairRight);

  const mug1 = buildCoffeeMug(0xfef3c7);
  mug1.group.position.set(-0.24, 0.77, -0.1);
  group.add(mug1.group);

  const mug2 = buildCoffeeMug(0xf1f5f9);
  mug2.group.position.set(0.24, 0.77, -0.16);
  group.add(mug2.group);

  // Potted café plant
  const plant = buildPottedPlant();
  plant.position.set(-2.45, 0, -2.55);
  group.add(plant);

  return {
    theme: 'cafe',
    group,
    skyColor: 0x3b261a,
    fogColor: 0x3b261a,
    fogNear: 10,
    fogFar: 24,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.35, y: 0, z: -1.1, rotY: 0.25 },
      standSecondary: { x: 0.75, y: 0, z: -1.0, rotY: -0.5 },
      seatPrimary: { x: -0.78, y: 0, z: -0.2, rotY: Math.PI / 2 - 0.18, seated: true },
      seatSecondary: { x: 0.78, y: 0, z: -0.2, rotY: -Math.PI / 2 + 0.18, seated: true },
      walkStart: { x: -2.4, z: -1.35 },
      walkEnd: { x: -0.3, z: -1.0 },
    },
    update: (t) => {
      mug1.steamMesh.position.y = 0.18 + ((t * 0.22) % 0.16);
      (mug1.steamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.28 * (1 - ((t * 0.22) % 0.16) / 0.16);
      mug2.steamMesh.position.y = 0.18 + (((t + 0.4) * 0.22) % 0.16);
      (mug2.steamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.28 * (1 - (((t + 0.4) * 0.22) % 0.16) / 0.16);
    },
  };
}

function buildOfficeWorld(): BuiltWorld {
  const group = new THREE.Group();
  const tileTex = makeTileTexture('#cbd5e1', '#b8c4d4');
  const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.45 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });
  const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.48 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.72 });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.25), wallMat);
  backWall.position.set(0, 2.6, -3.2);
  group.add(backWall);

  // Large Panoramic Office Window with bright sky glow
  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.4),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    })
  );
  windowGlass.position.set(-0.6, 2.2, -3.05);
  group.add(windowGlass);

  // Executive Desk + Laptop + Brass Lamp + Chair
  const desk = buildWoodenDesk(deskWoodMat, steelMat, 1.75, 0.82, 0.74);
  desk.position.set(0, 0, 0.32);
  group.add(desk);

  const laptop = buildLaptop();
  laptop.position.set(0, 0.77, 0.28);
  laptop.rotation.y = Math.PI; // Faces seated actor at z = -0.25 looking toward +Z!
  group.add(laptop);

  const mug = buildCoffeeMug(0xe2e8f0);
  mug.group.position.set(0.55, 0.77, 0.22);
  group.add(mug.group);

  // Warm Desk Lamp
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 14), steelMat);
  lampBase.position.set(-0.66, 0.785, 0.42);
  group.add(lampBase);
  const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8), steelMat);
  lampArm.position.set(-0.66, 1.0, 0.42);
  lampArm.rotation.z = -0.22;
  group.add(lampArm);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.4,
      roughness: 0.3,
      metalness: 0.5,
    })
  );
  lampShade.position.set(-0.56, 1.18, 0.42);
  lampShade.rotation.z = -0.45;
  group.add(lampShade);

  const officeChair = buildChair(steelMat, chairMat);
  officeChair.position.set(0, 0, -0.22);
  group.add(officeChair);

  const shelf = buildBookshelf(deskWoodMat);
  shelf.position.set(2.8, 0, -2.75);
  group.add(shelf);

  const plant = buildPottedPlant();
  plant.position.set(-2.6, 0, -2.3);
  group.add(plant);

  return {
    theme: 'office',
    group,
    skyColor: 0xcbd5e1,
    fogColor: 0xcbd5e1,
    fogNear: 12,
    fogFar: 26,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.4, y: 0, z: -1.25, rotY: 0.2 },
      standSecondary: { x: 1.05, y: 0, z: -0.95, rotY: -0.6 },
      seatPrimary: { x: 0.0, y: 0, z: -0.2, rotY: 0.0, seated: true },
      seatSecondary: { x: 1.15, y: 0, z: -0.45, rotY: -0.6, seated: false },
      walkStart: { x: -2.2, z: -1.4 },
      walkEnd: { x: 0.2, z: -1.1 },
    },
    update: (t) => {
      mug.steamMesh.position.y = 0.18 + ((t * 0.2) % 0.14);
    },
  };
}

function buildHomeLivingWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorTex = makeWoodTexture('#8a5d3b', '#52341e', 8);
  floorTex.repeat.set(4, 4);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.88 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.54 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Woven Living Room Rug (offset y = 0.02 to prevent Z-fighting)
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 2.7),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.94 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.02, -0.35);
  rug.receiveShadow = true;
  group.add(rug);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.25), wallMat);
  backWall.position.set(0, 2.6, -3.1);
  group.add(backWall);

  // Framed golden Angkor/sunset wall artwork
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.06), woodMat);
  artFrame.position.set(0, 2.25, -2.94);
  group.add(artFrame);
  const artCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.9),
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.22,
      roughness: 0.65,
    })
  );
  artCanvas.position.set(0, 2.25, -2.9);
  group.add(artCanvas);

  // Hero 3-Seater Living Room Sofa (seat height y = 0.46)
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, 0.84), sofaMat);
  sofaSeat.position.set(0, 0.29, -1.12);
  sofaSeat.castShadow = true;
  sofaSeat.receiveShadow = true;
  group.add(sofaSeat);

  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.68, 0.24), sofaMat);
  sofaBack.position.set(0, 0.72, -1.44);
  sofaBack.castShadow = true;
  group.add(sofaBack);

  for (const ax of [-1.22, 1.22]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.86), sofaMat);
    arm.position.set(ax, 0.42, -1.12);
    arm.castShadow = true;
    group.add(arm);
  }
  const pillowL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.14), pillowMat);
  pillowL.position.set(-0.92, 0.6, -1.24);
  pillowL.rotation.z = 0.18;
  group.add(pillowL);

  const pillowR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.14), pillowMat);
  pillowR.position.set(0.92, 0.6, -1.24);
  pillowR.rotation.z = -0.18;
  group.add(pillowR);

  // Low Wooden Coffee Table in front of sofa + Teapot & Cups
  const coffeeTable = buildWoodenDesk(woodMat, woodMat, 1.35, 0.62, 0.42);
  coffeeTable.position.set(0, 0, 0.08);
  group.add(coffeeTable);

  const tea1 = buildCoffeeMug(0xfef3c7);
  tea1.group.position.set(-0.28, 0.45, 0.05);
  group.add(tea1.group);
  const tea2 = buildCoffeeMug(0xfef3c7);
  tea2.group.position.set(0.26, 0.45, 0.1);
  group.add(tea2.group);

  // Warm Floor Lamp beside sofa
  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.03, 1.75, 10),
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.3, metalness: 0.75 })
  );
  lampPole.position.set(-1.78, 0.88, -1.25);
  group.add(lampPole);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 0.34, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.5,
    })
  );
  lampShade.position.set(-1.78, 1.82, -1.25);
  group.add(lampShade);

  const plant = buildPottedPlant();
  plant.position.set(1.95, 0, -1.55);
  group.add(plant);

  return {
    theme: 'home',
    group,
    skyColor: 0x3a2a1e,
    fogColor: 0x3a2a1e,
    fogNear: 12,
    fogFar: 26,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.35, y: 0, z: -0.45, rotY: 0.18 },
      standSecondary: { x: 0.72, y: 0, z: -0.45, rotY: -0.35 },
      seatPrimary: { x: -0.52, y: 0, z: -1.02, rotY: 0.22, seated: true },
      seatSecondary: { x: 0.52, y: 0, z: -1.02, rotY: -0.22, seated: true },
      walkStart: { x: -2.2, z: -0.25 },
      walkEnd: { x: 0.1, z: -0.35 },
    },
    update: (t) => {
      tea1.steamMesh.position.y = 0.18 + ((t * 0.18) % 0.14);
      tea2.steamMesh.position.y = 0.18 + (((t + 0.5) * 0.18) % 0.14);
    },
  };
}

function buildVillageWorld(): BuiltWorld {
  const group = new THREE.Group();
  const grassTex = makeGrassTexture();
  const groundMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0xa47b53, roughness: 0.94 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.84 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.72 });

  // Extended open rolling countryside terrain (zero indoor box walls!)
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), groundMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Curved village dirt path (offset y = 0.025)
  const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 26), dirtMat);
  pathMesh.rotation.x = -Math.PI / 2;
  pathMesh.position.set(0, 0.025, -4);
  pathMesh.receiveShadow = true;
  group.add(pathMesh);

  // Glowing golden rising sun in horizon sky
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  sunOrb.position.set(5.5, 5.8, -22);
  group.add(sunOrb);

  // Iconic Traditional Cambodian Wooden Stilt House (ផ្ទះខ្មែរ) in mid-background!
  const house = new THREE.Group();
  house.position.set(-4.2, 0, -6.2);
  house.rotation.y = 0.42;
  const stiltGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.85, 8);
  for (const [sx, sz] of [
    [-1.4, -1.1],
    [1.4, -1.1],
    [-1.4, 1.1],
    [1.4, 1.1],
  ]) {
    const stilt = new THREE.Mesh(stiltGeo, woodMat);
    stilt.position.set(sx, 0.92, sz);
    stilt.castShadow = true;
    house.add(stilt);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 2.8), woodMat);
  deck.position.y = 1.85;
  deck.castShadow = true;
  house.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 2.4), woodMat);
  cabin.position.y = 2.72;
  cabin.castShadow = true;
  house.add(cabin);

  // Warm lit window on stilt house
  const hWin = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.65),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
    })
  );
  hWin.position.set(0, 2.75, 1.22);
  house.add(hWin);

  // Pitched Terracotta Roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.65, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.35;
  roof.castShadow = true;
  house.add(roof);
  group.add(house);

  // Village Wooden Fence along left edge of path
  for (let f = 0; f < 6; f++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.92, 6), woodMat);
    post.position.set(-1.9, 0.46, -1.2 - f * 1.4);
    post.castShadow = true;
    group.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 7.2), woodMat);
  rail.position.set(-1.9, 0.72, -4.7);
  group.add(rail);

  // Golden Cambodian Rice Paddy Terraces (វាលស្រែ) stretching into the distance
  const paddyMat = new THREE.MeshStandardMaterial({ color: 0xa3b843, roughness: 0.88 });
  const paddyGoldMat = new THREE.MeshStandardMaterial({ color: 0xca9d36, roughness: 0.85 });
  const paddyLeft = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), paddyMat);
  paddyLeft.rotation.x = -Math.PI / 2;
  paddyLeft.position.set(-10.5, 0.02, -9.5);
  paddyLeft.receiveShadow = true;
  group.add(paddyLeft);

  const paddyRight = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), paddyGoldMat);
  paddyRight.rotation.x = -Math.PI / 2;
  paddyRight.position.set(10.8, 0.02, -10.5);
  paddyRight.receiveShadow = true;
  group.add(paddyRight);

  // Shimmering Lotus Pond on right side of path
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 24),
    new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.14,
      metalness: 0.32,
    })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(4.1, 0.03, -4.8);
  group.add(pond);

  const lotusPadMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const lotusBloomMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
  for (let l = 0; l < 5; l++) {
    const lx = 3.2 + (l % 3) * 0.85;
    const lz = -4.2 - Math.floor(l / 3) * 1.1;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 12), lotusPadMat);
    pad.position.set(lx, 0.05, lz);
    group.add(pad);
    if (l % 2 === 0) {
      const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 6), lotusBloomMat);
      bloom.rotation.x = Math.PI;
      bloom.position.set(lx, 0.14, lz);
      group.add(bloom);
    }
  }

  // Iconic Swaying Cambodian Sugar Palm Trees (ដើមត្នោត)
  const palms: THREE.Group[] = [];
  const palmSpecs: [number, number, number, number][] = [
    [-3.8, -3.2, 5.4, 0.22],
    [3.4, -7.2, 6.1, -0.25],
    [5.8, -3.6, 4.9, -0.18],
    [-6.6, -8.5, 6.4, 0.2],
  ];
  for (const [px, pz, ph, lean] of palmSpecs) {
    const p = buildKhmerPalmTree(ph, lean);
    p.group.position.set(px, 0, pz);
    group.add(p.group);
    palms.push(p.crown);
  }

  return {
    theme: 'village',
    group,
    skyColor: 0xf3c68f,
    fogColor: 0xf0c28a,
    fogNear: 11,
    fogFar: 32,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.25, y: 0, z: -0.5, rotY: 0.14 },
      standSecondary: { x: 0.68, y: 0, z: -0.55, rotY: -0.45 },
      walkStart: { x: -0.3, z: -4.2 },
      walkEnd: { x: 0.15, z: 0.15 },
    },
    update: (t) => {
      palms.forEach((crown, i) => {
        crown.rotation.z = Math.sin(t * 1.15 + i * 1.4) * 0.055;
        crown.rotation.x = Math.cos(t * 0.9 + i) * 0.035;
      });
    },
  };
}

function buildParkWorld(): BuiltWorld {
  const group = new THREE.Group();
  const grassTex = makeGrassTexture();
  const groundMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xb6aca0, roughness: 0.85 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.64 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.34, metalness: 0.72 });

  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), groundMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  const walkway = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 26), pathMat);
  walkway.rotation.x = -Math.PI / 2;
  walkway.position.set(0, 0.025, -2);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Hero 3D Wooden & Wrought-Iron Park Bench (seat height y = 0.46)
  const bench = new THREE.Group();
  bench.position.set(0, 0, -1.15);
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.07, 0.52), benchWoodMat);
  benchSeat.position.y = 0.46;
  benchSeat.castShadow = true;
  benchSeat.receiveShadow = true;
  bench.add(benchSeat);

  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.42, 0.06), benchWoodMat);
  benchBack.position.set(0, 0.76, -0.24);
  benchBack.rotation.x = -0.14;
  benchBack.castShadow = true;
  bench.add(benchBack);

  for (const bx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.48), ironMat);
    leg.position.set(bx, 0.23, 0);
    leg.castShadow = true;
    bench.add(leg);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.46), ironMat);
    arm.position.set(bx, 0.56, 0);
    bench.add(arm);
  }
  group.add(bench);

  // Vintage Park Lamp Post
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 3.2, 10), ironMat);
  lampPost.position.set(2.05, 1.6, -1.6);
  lampPost.castShadow = true;
  group.add(lampPost);
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.95,
    })
  );
  lantern.position.set(2.05, 3.3, -1.6);
  group.add(lantern);

  // Lush swaying park trees
  const canopies: THREE.Group[] = [];
  const treeSpecs: [number, number, number, number][] = [
    [-3.2, -3.4, 1.25, 0x2d6a4f],
    [3.6, -4.2, 1.35, 0x40916c],
    [-4.6, -7.8, 1.5, 0x1b4332],
    [4.4, -8.8, 1.4, 0x2d6a4f],
    [0.2, -9.2, 1.55, 0x52b788],
  ];
  for (const [tx, tz, sc, col] of treeSpecs) {
    const tr = buildShadeTree(sc, col);
    tr.group.position.set(tx, 0, tz);
    group.add(tr.group);
    canopies.push(tr.canopy);
  }

  // Romantic Flowering Blossom Arch behind the bench + floating pink petals!
  const archMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 });
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 8, 24, Math.PI), archMat);
  archRing.position.set(0, 1.35, -1.55);
  group.add(archRing);

  const petals: THREE.Mesh[] = [];
  const petalGeo = new THREE.CircleGeometry(0.055, 6);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xfbcfe8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.82,
  });
  for (let p = 0; p < 16; p++) {
    const pm = new THREE.Mesh(petalGeo, petalMat);
    pm.position.set(((p * 17) % 7) - 3.2, 0.6 + (p % 5) * 0.65, -2.5 + (p % 4) * 0.9);
    group.add(pm);
    petals.push(pm);
  }

  return {
    theme: 'park',
    group,
    skyColor: 0xbadff5,
    fogColor: 0xc2e2f5,
    fogNear: 12,
    fogFar: 32,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.35, y: 0, z: -0.2, rotY: 0.15 },
      standSecondary: { x: 0.65, y: 0, z: -0.25, rotY: -0.4 },
      seatPrimary: { x: -0.44, y: 0, z: -1.1, rotY: 0.18, seated: true },
      seatSecondary: { x: 0.44, y: 0, z: -1.1, rotY: -0.18, seated: true },
      walkStart: { x: -0.2, z: -3.8 },
      walkEnd: { x: 0.1, z: 0.2 },
    },
    update: (t) => {
      canopies.forEach((c, idx) => {
        c.rotation.z = Math.sin(t * 0.9 + idx * 1.1) * 0.035;
      });
      petals.forEach((pm, idx) => {
        pm.position.y = 3.2 - ((t * 0.45 + idx * 0.37) % 3.0);
        pm.position.x = Math.sin(t * 0.9 + idx * 1.3) * 2.6;
        pm.rotation.set(t * 1.4 + idx, t * 1.1, idx);
      });
    },
  };
}

function buildCityWorld(): BuiltWorld {
  const group = new THREE.Group();
  const roadTex = makeRoadTexture();
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 54),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Foreground raised sidewalk where characters walk/act
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(36, 0.1, 4.2), sidewalkMat);
  sidewalk.position.set(0, -0.045, 0.2);
  sidewalk.receiveShadow = true;
  group.add(sidewalk);

  // Asphalt road behind characters
  const road = new THREE.Mesh(new THREE.PlaneGeometry(42, 5.2), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, -4.4);
  road.receiveShadow = true;
  group.add(road);

  // City Buildings skyline across the street
  const bldgColors = [0x475569, 0x334155, 0x64748b, 0x3b485c];
  const litWinMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.7,
  });
  for (let i = 0; i < 7; i++) {
    const bx = -11 + i * 3.7;
    const bh = 4.8 + ((i * 23) % 5) * 1.3;
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, bh, 3.2),
      new THREE.MeshStandardMaterial({ color: bldgColors[i % bldgColors.length], roughness: 0.82 })
    );
    bldg.position.set(bx, bh / 2, -9.2);
    group.add(bldg);

    // Lit window strips
    for (let wy = 1.4; wy < bh - 0.8; wy += 1.05) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42), litWinMat);
      strip.position.set(bx, wy, -7.58);
      group.add(strip);
    }
  }

  // Streetlamps along curb
  for (const sx of [-3.6, 2.8]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.6, 8), ironMat);
    pole.position.set(sx, 1.8, -1.75);
    group.add(pole);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.1, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.2 })
    );
    bulb.position.set(sx, 3.55, -1.95);
    group.add(bulb);
  }

  // Animated 3D City Car gliding along the background road!
  const carGroup = new THREE.Group();
  const carBodyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.24,
    metalness: 0.55,
  });
  const carGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.88 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 1.15), carBodyMat);
  chassis.position.y = 0.46;
  chassis.castShadow = true;
  carGroup.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.44, 1.0), carGlassMat);
  cabin.position.set(-0.1, 0.9, 0);
  carGroup.add(cabin);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.75, 0.56],
    [0.75, 0.56],
    [-0.75, -0.56],
    [0.75, -0.56],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.24, wz);
    carGroup.add(w);
  }
  carGroup.position.set(-6, 0, -4.4);
  group.add(carGroup);

  return {
    theme: 'city',
    group,
    skyColor: 0x8db6d8,
    fogColor: 0x99bddb,
    fogNear: 12,
    fogFar: 34,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.3, y: 0, z: -0.1, rotY: 0.16 },
      standSecondary: { x: 0.68, y: 0, z: -0.15, rotY: -0.45 },
      walkStart: { x: -2.6, z: -0.1 },
      walkEnd: { x: 0.65, z: -0.1 },
    },
    update: (t) => {
      carGroup.position.x = -12 + ((t * 3.4) % 24);
    },
  };
}

function buildHospitalWorld(): BuiltWorld {
  const group = new THREE.Group();
  const tileTex = makeTileTexture('#e2f1f5', '#d2e7ee');
  const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.42 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xeaf6f6, roughness: 0.85 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.78 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.86 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.0, 0.25), wallMat);
  backWall.position.set(0, 2.5, -3.0);
  group.add(backWall);

  // 3D Hospital Bed
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.05), metalMat);
  bedFrame.position.set(-0.6, 0.56, -1.65);
  bedFrame.castShadow = true;
  group.add(bedFrame);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 0.98), sheetMat);
  mattress.position.set(-0.6, 0.74, -1.65);
  group.add(mattress);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 1.0), blanketMat);
  blanket.position.set(-0.28, 0.75, -1.65);
  group.add(blanket);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.68), sheetMat);
  pillow.position.set(-1.35, 0.9, -1.65);
  group.add(pillow);

  for (const [bx, bz] of [
    [-1.6, -2.1],
    [0.4, -2.1],
    [-1.6, -1.2],
    [0.4, -1.2],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 8), metalMat);
    leg.position.set(bx, 0.28, bz);
    group.add(leg);
  }

  // Rolling IV Stand
  const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.95, 8), metalMat);
  ivPole.position.set(0.85, 0.98, -1.75);
  group.add(ivPole);
  const ivBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.22, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.8, roughness: 0.2 })
  );
  ivBag.position.set(0.75, 1.76, -1.75);
  group.add(ivBag);

  // Vital Signs Monitor
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.42), wallMat);
  stand.position.set(-1.95, 0.48, -1.75);
  group.add(stand);
  const monitorScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.3, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    })
  );
  monitorScreen.position.set(-1.95, 1.12, -1.72);
  group.add(monitorScreen);

  // Visitor Chair
  const visitorChair = buildChair(metalMat, blanketMat);
  visitorChair.position.set(0.55, 0, -0.55);
  visitorChair.rotation.y = -0.35;
  group.add(visitorChair);

  return {
    theme: 'hospital',
    group,
    skyColor: 0xdbeafe,
    fogColor: 0xdbeafe,
    fogNear: 12,
    fogFar: 26,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.25, y: 0, z: -0.45, rotY: 0.18 },
      standSecondary: { x: 0.65, y: 0, z: -0.5, rotY: -0.4 },
      seatPrimary: { x: 0.55, y: 0, z: -0.52, rotY: -0.35, seated: true },
      seatSecondary: { x: -0.45, y: 0, z: -0.55, rotY: 0.45, seated: false },
      walkStart: { x: -2.0, z: -0.35 },
      walkEnd: { x: 0.1, z: -0.45 },
    },
    update: (t) => {
      const pulse = 0.35 + Math.pow(Math.max(0, Math.sin(t * 4.2)), 6) * 0.55;
      (monitorScreen.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
    },
  };
}

function buildBeachWorld(): BuiltWorld {
  const group = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6c896, roughness: 0.94 });
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    roughness: 0.16,
    metalness: 0.38,
  });

  const beach = new THREE.Mesh(new THREE.PlaneGeometry(56, 22), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, 0, 5.5);
  beach.receiveShadow = true;
  group.add(beach);

  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.02, -22);
  group.add(ocean);

  const foamLine = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 0.75),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.55 })
  );
  foamLine.rotation.x = -Math.PI / 2;
  foamLine.position.set(0, 0.03, -5.2);
  group.add(foamLine);

  // Glowing sunset sun on horizon
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfb923c })
  );
  sun.position.set(0, 3.2, -26);
  group.add(sun);

  // Leaning Coconut Palms
  const palmL = buildKhmerPalmTree(5.0, 0.32);
  palmL.group.position.set(-3.8, 0, -2.5);
  group.add(palmL.group);

  const palmR = buildKhmerPalmTree(4.6, -0.28);
  palmR.group.position.set(4.1, 0, -3.2);
  group.add(palmR.group);

  return {
    theme: 'beach',
    group,
    skyColor: 0xe7976b,
    fogColor: 0xe29267,
    fogNear: 12,
    fogFar: 36,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.35, y: 0, z: -0.4, rotY: 0.16 },
      standSecondary: { x: 0.62, y: 0, z: -0.45, rotY: -0.42 },
      walkStart: { x: -2.4, z: -0.8 },
      walkEnd: { x: 0.45, z: -0.4 },
    },
    update: (t) => {
      foamLine.position.z = -5.2 + Math.sin(t * 1.4) * 0.45;
      palmL.crown.rotation.z = Math.sin(t * 1.2) * 0.06;
      palmR.crown.rotation.z = Math.cos(t * 1.1) * 0.06;
    },
  };
}

function buildHorrorInteriorWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorTex = makeWoodTexture('#2e1d16', '#160d09', 8);
  floorTex.repeat.set(4, 4);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x5c111b, roughness: 0.96 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x262120, roughness: 0.9 });
  const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.66 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.25, metalness: 0.85 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const runner = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 10), carpetMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.02, 0.5);
  runner.receiveShadow = true;
  group.add(runner);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 4.8, 0.25), wallMat);
  backWall.position.set(0, 2.4, -2.7);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.8, 12), wallMat);
  leftWall.position.set(-3.4, 2.4, 1.5);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.8, 12), wallMat);
  rightWall.position.set(3.4, 2.4, 1.5);
  group.add(rightWall);

  // Iconic Room 7 Wooden Door with Brass Plaque & Eerie Light Under Crack!
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.38, 0.16), doorWoodMat);
  doorFrame.position.set(0, 1.19, -2.56);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.24, 0.12), doorWoodMat);
  doorPanel.position.set(0, 1.14, -2.52);
  doorPanel.castShadow = true;
  group.add(doorPanel);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), brassMat);
  knob.position.set(0.44, 1.06, -2.42);
  group.add(knob);

  const numTex = makeDoorNumberTexture('7');
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.26),
    new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.4 })
  );
  plaque.position.set(0, 1.68, -2.45);
  group.add(plaque);

  const underLight = new THREE.Mesh(
    new THREE.PlaneGeometry(1.14, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  underLight.position.set(0, 0.04, -2.45);
  group.add(underLight);

  // Flickering Vintage Wall Sconces
  const sconceMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  for (const sx of [-1.45, 1.45]) {
    const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), sconceMat);
    sconce.position.set(sx, 2.05, -2.48);
    group.add(sconce);
  }

  // Tall Antique Mirror on right side
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.85, 0.08), brassMat);
  mirrorFrame.position.set(2.25, 1.15, -2.2);
  mirrorFrame.rotation.y = -0.35;
  group.add(mirrorFrame);
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 1.68),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.06, metalness: 0.94 })
  );
  mirrorGlass.position.set(2.22, 1.15, -2.14);
  mirrorGlass.rotation.y = -0.35;
  group.add(mirrorGlass);

  // Vintage Side Table on left
  const sideTable = buildWoodenDesk(doorWoodMat, doorWoodMat, 0.72, 0.48, 0.72);
  sideTable.position.set(-2.15, 0, -2.0);
  group.add(sideTable);

  return {
    theme: 'horror-interior',
    group,
    skyColor: 0x0b0b10,
    fogColor: 0x0d0c12,
    fogNear: 5,
    fogFar: 18,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.25, y: 0, z: -0.7, rotY: 0.14 },
      standSecondary: { x: 0.75, y: 0, z: -0.85, rotY: -0.45 },
      doorSpot: { x: -0.1, y: 0, z: -1.78, rotY: Math.PI - 0.35 },
      walkStart: { x: -0.15, z: -2.0 },
      walkEnd: { x: 0.1, z: 0.25 },
    },
    update: (t) => {
      const flicker = Math.sin(t * 17.3) * Math.sin(t * 7.7) > 0.68 ? 0.25 : 1.25;
      sconceMat.emissiveIntensity = flicker;
    },
  };
}

function buildHorrorForestWorld(): BuiltWorld {
  const group = new THREE.Group();
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x151e1c, roughness: 0.96 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.94 });

  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), groundMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 28), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.025, -4);
  group.add(path);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe })
  );
  moon.position.set(1.5, 6.5, -24);
  group.add(moon);

  const treeSpecs: [number, number, number][] = [
    [-2.8, -3.5, 1.35],
    [3.1, -4.2, 1.4],
    [-4.2, -7.2, 1.6],
    [4.4, -7.8, 1.5],
    [-1.8, -10.2, 1.7],
    [2.6, -11.0, 1.6],
  ];
  for (const [tx, tz, sc] of treeSpecs) {
    const t = buildShadeTree(sc, 0x0f1f1c);
    t.group.position.set(tx, 0, tz);
    group.add(t.group);
  }

  // Animated ground mist layers
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), mistMat);
  mistPlane.rotation.x = -Math.PI / 2;
  mistPlane.position.set(0, 0.22, -4);
  group.add(mistPlane);

  return {
    theme: 'horror-forest',
    group,
    skyColor: 0x09111f,
    fogColor: 0x0c1626,
    fogNear: 5,
    fogFar: 22,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.25, y: 0, z: -0.5, rotY: 0.15 },
      standSecondary: { x: 0.72, y: 0, z: -0.65, rotY: -0.45 },
      walkStart: { x: -0.2, z: -4.0 },
      walkEnd: { x: 0.15, z: 0.25 },
    },
    update: (t) => {
      mistPlane.position.x = Math.sin(t * 0.35) * 1.4;
    },
  };
}

function buildStudioWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.28,
    metalness: 0.35,
  });
  const stageMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Circular broadcast presenter stage
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.85, 0.12, 36), stageMat);
  dais.position.set(0, -0.06, -0.5);
  dais.receiveShadow = true;
  group.add(dais);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.032, 8, 48), accentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.01, -0.5);
  group.add(ring);

  // Curved background studio architectural light panels
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  for (let i = -2; i <= 2; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.72, 3.4, 0.08), panelMat);
    p.position.set(i * 1.45, 1.7, -3.6 - Math.abs(i) * 0.25);
    p.rotation.y = -i * 0.16;
    group.add(p);
  }

  return {
    theme: 'studio',
    group,
    skyColor: 0x0b1220,
    fogColor: 0x0b1220,
    fogNear: 9,
    fogFar: 26,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.35, y: 0, z: -0.5, rotY: 0.16 },
      standSecondary: { x: 0.72, y: 0, z: -0.55, rotY: -0.42 },
      walkStart: { x: -2.0, z: -0.55 },
      walkEnd: { x: 0.1, z: -0.5 },
    },
    update: (t) => {
      accentMat.emissiveIntensity = 0.72 + Math.sin(t * 2.0) * 0.22;
    },
  };
}

// ===== 4 NEW GENRE WORLDS: ANGKOR TEMPLE, ROYAL PALACE, MAGIC FOREST, ACTION ARENA =====

function buildKhmerPrasatTower(stoneMat: THREE.Material, mossMat: THREE.Material, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const tiers = [
    { w: 2.3, h: 1.5, y: 0.75 },
    { w: 1.85, h: 1.1, y: 2.05 },
    { w: 1.42, h: 0.9, y: 3.05 },
    { w: 1.02, h: 0.72, y: 3.86 },
    { w: 0.68, h: 0.56, y: 4.5 },
  ];
  for (const t of tiers) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), stoneMat);
    block.position.y = t.y;
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);
    // Decorative lotus cornice rim on each tier
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.16, 0.14, t.w + 0.16), mossMat);
    cornice.position.y = t.y + t.h * 0.5;
    g.add(cornice);
  }
  // Crown lotus bud spire
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 8), stoneMat);
  spire.position.y = 5.25;
  g.add(spire);
  // Central dark temple doorway
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.35, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 })
  );
  door.position.set(0, 0.68, 1.12);
  g.add(door);

  g.scale.setScalar(scale);
  return g;
}

function buildAngkorTempleWorld(): BuiltWorld {
  const group = new THREE.Group();
  const grassTex = makeGrassTexture();
  const sandstoneTex = makeSandstoneTexture();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    color: 0xc2ab8a,
    roughness: 0.84,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    color: 0x8a7860,
    roughness: 0.9,
  });
  const mossStoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    color: 0x70805a,
    roughness: 0.85,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    roughness: 0.24,
    metalness: 0.82,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c6e7f,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.9,
  });

  // Open lush Cambodian jungle lawn extending to sunset horizon
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(68, 68),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Twin Reflective Angkor Lotus Ponds flanking the sacred causeway!
  for (const side of [-1, 1]) {
    const pond = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 12.0), waterMat);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(side * 5.6, 0.025, -4.6);
    pond.receiveShadow = true;
    group.add(pond);

    const bank = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 12.4), darkStoneMat);
    bank.position.set(side * 5.6, -0.055, -4.6);
    group.add(bank);

    // Floating pink Cambodian lotus blossoms
    group.add(buildLotusFlower(side * 3.8, -2.1));
    group.add(buildLotusFlower(side * 4.9, -4.5));
    group.add(buildLotusFlower(side * 3.5, -6.2));
  }

  // Ancient carved sandstone causeway leading up to the temple
  const causeway = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 18), stoneMat);
  causeway.position.set(0, 0.04, -3.5);
  causeway.receiveShadow = true;
  group.add(causeway);

  // Naga Stone Balustrades flanking the causeway
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 12.5), darkStoneMat);
    rail.position.set(side * 1.82, 0.3, -4.5);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);

    // Sculpted 7-headed Naga fan hood at the entrance
    const nagaHood = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.34, 1.18, 12), stoneMat);
    nagaHood.scale.set(1.12, 1.0, 0.36);
    nagaHood.position.set(side * 1.82, 0.84, 1.75);
    nagaHood.castShadow = true;
    group.add(nagaHood);

    const nagaCrown = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.54, 7), goldAccentMat);
    nagaCrown.position.set(side * 1.82, 1.54, 1.75);
    group.add(nagaCrown);
  }

  // Stepped Temple Terrace + Iconic 3-Tower Angkor Wat Silhouette!
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.92, 4.8), darkStoneMat);
  terrace.position.set(0, 0.46, -10.8);
  terrace.receiveShadow = true;
  group.add(terrace);

  const centerPrasat = buildKhmerPrasatTower(stoneMat, mossStoneMat, 1.22);
  centerPrasat.position.set(0, 0.92, -11.0);
  group.add(centerPrasat);

  const leftPrasat = buildKhmerPrasatTower(stoneMat, mossStoneMat, 0.88);
  leftPrasat.position.set(-3.55, 0.92, -10.8);
  group.add(leftPrasat);

  const rightPrasat = buildKhmerPrasatTower(stoneMat, mossStoneMat, 0.88);
  rightPrasat.position.set(3.55, 0.92, -10.8);
  group.add(rightPrasat);

  // Warm Golden Sunset Sun + Soft Halo + Volumetric Sunbeams behind Angkor spires!
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
  );
  sunOrb.position.set(4.2, 5.4, -27);
  group.add(sunOrb);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      fog: false,
      depthWrite: false,
    })
  );
  sunHalo.position.copy(sunOrb.position);
  group.add(sunHalo);

  addVolumetricLightBeam(group, 1.8, 3.6, -7.2, 0.34, 0xfde68a, 0.085, 2.4, 9.5);
  addVolumetricLightBeam(group, -1.6, 3.4, -6.5, 0.28, 0xfdba74, 0.065, 1.9, 8.8);

  // Swaying Cambodian Sugar Palms & Jungle Trees framing the temple
  const palms: THREE.Group[] = [];
  for (const [px, pz, ph, lean] of [
    [-4.9, -4.8, 5.6, 0.22],
    [5.1, -5.6, 5.8, -0.24],
    [-7.2, -9.5, 6.2, 0.16],
    [7.0, -9.2, 6.0, -0.18],
  ] as [number, number, number, number][]) {
    const p = buildKhmerPalmTree(ph, lean);
    p.group.position.set(px, 0, pz);
    group.add(p.group);
    palms.push(p.crown);
  }

  return {
    theme: 'angkor-temple',
    group,
    skyColor: 0xe6a667,
    fogColor: 0xdf9e63,
    fogNear: 14,
    fogFar: 40,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.35, y: 0.08, z: -0.8, rotY: 0.18 },
      standSecondary: { x: 0.68, y: 0.08, z: -0.85, rotY: -0.45 },
      walkStart: { x: -0.2, z: -4.8 },
      walkEnd: { x: 0.1, z: 0.2 },
    },
    update: (t) => {
      palms.forEach((crown, i) => {
        crown.rotation.z = Math.sin(t * 1.1 + i * 1.3) * 0.05;
      });
    },
  };
}

function buildRoyalPalaceWorld(): BuiltWorld {
  const group = new THREE.Group();
  const tileTex = makeTileTexture('#f3e5c8', '#e3d0a8');
  const brocadeWallTex = makeRoyalBrocadeWallTexture();
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: tileTex,
    roughness: 0.26,
    metalness: 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
  });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.9 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.2, metalness: 0.88 });
  const wallMat = new THREE.MeshStandardMaterial({ map: brocadeWallTex, roughness: 0.68 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.62 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Royal Crimson & Gold Carpet Runner
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 12), carpetMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.02, -0.5);
  runner.receiveShadow = true;
  group.add(runner);

  for (const gx of [-1.18, 1.18]) {
    const goldBorder = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 12), goldMat);
    goldBorder.rotation.x = -Math.PI / 2;
    goldBorder.position.set(gx, 0.025, -0.5);
    group.add(goldBorder);
  }

  // Ornate Brocade Back & Side Palace Walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.4, 0.3), wallMat);
  backWall.position.set(0, 3.2, -3.7);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Golden Khmer Arch Backdrop Frame behind the Throne
  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.12, 10, 28, Math.PI), goldMat);
  archFrame.position.set(0, 2.2, -3.45);
  group.add(archFrame);

  // Ornate Gilded Khmer Palace Columns with Lotus Capitals
  for (const [cx, cz] of [
    [-3.1, -2.5],
    [3.1, -2.5],
    [-3.4, -0.3],
    [3.4, -0.3],
  ]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.4, 16), creamMat);
    col.position.set(cx, 2.7, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.24, 0.44, 14), goldMat);
    cap.position.set(cx, 4.95, cz);
    group.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 18), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 1.4, cz);
    group.add(ring);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.35, 14), goldMat);
    base.position.set(cx, 0.175, cz);
    group.add(base);
  }

  // Stepped Royal Dais + Golden Khmer Spire Throne (ព្រះទីនាំង) with Ruby Cushion
  const dais = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.9), carpetMat);
  dais.position.set(0, 0.12, -1.65);
  dais.receiveShadow = true;
  group.add(dais);

  const daisRim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.06, 1.96), goldMat);
  daisRim.position.set(0, 0.24, -1.65);
  group.add(daisRim);

  const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.46, 0.8), goldMat);
  throneSeat.position.set(0, 0.47, -1.78);
  throneSeat.castShadow = true;
  group.add(throneSeat);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.66), carpetMat);
  cushion.position.set(0, 0.74, -1.76);
  group.add(cushion);

  const throneBack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.42, 0.16), goldMat);
  throneBack.position.set(0, 1.35, -2.12);
  throneBack.castShadow = true;
  group.add(throneBack);

  // Iconic Multi-Tiered Khmer Pointed Royal Spire above throne
  const spireBase = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.72, 8), goldMat);
  spireBase.position.set(0, 2.38, -2.12);
  group.add(spireBase);
  const spireTip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 8), goldMat);
  spireTip.position.set(0, 2.98, -2.12);
  group.add(spireTip);

  // Warm Glowing Multi-Tier Palace Chandeliers + Golden Light Shafts
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  for (const lx of [-1.85, 1.85]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8), goldMat);
    chain.position.set(lx, 4.0, -1.2);
    group.add(chain);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 20), goldMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(lx, 3.25, -1.2);
    group.add(hoop);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), glowMat);
    orb.position.set(lx, 3.25, -1.2);
    group.add(orb);
    addVolumetricLightBeam(group, lx, 1.85, -1.2, 0, 0xfde68a, 0.06, 1.25, 3.4);
  }

  return {
    theme: 'royal-palace',
    group,
    skyColor: 0x3b121b,
    fogColor: 0x3b121b,
    fogNear: 11,
    fogFar: 26,
    supportsSitting: true,
    anchors: {
      standPrimary: { x: -0.35, y: 0.02, z: -0.35, rotY: 0.18 },
      standSecondary: { x: 0.72, y: 0.02, z: -0.45, rotY: -0.45 },
      seatPrimary: { x: 0, y: 0.24, z: -1.72, rotY: 0, seated: true },
      seatSecondary: { x: 0.95, y: 0.02, z: -0.65, rotY: -0.58, seated: false },
      walkStart: { x: 0, z: 1.6 },
      walkEnd: { x: 0, z: -0.45 },
    },
    update: (t) => {
      glowMat.emissiveIntensity = 1.25 + Math.sin(t * 2.2) * 0.22;
    },
  };
}

function buildMagicForestWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorTex = makeMagicForestFloorTexture();
  const groundMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.86 });
  const pathMat = new THREE.MeshStandardMaterial({
    color: 0x2e4a66,
    emissive: 0x0e7490,
    emissiveIntensity: 0.14,
    roughness: 0.72,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.25,
    roughness: 0.12,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0xa21caf,
    emissiveIntensity: 0.72,
    roughness: 0.36,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 });

  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), groundMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  const clearingPath = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), pathMat);
  clearingPath.rotation.x = -Math.PI / 2;
  clearingPath.position.set(0, 0.025, -1.2);
  clearingPath.receiveShadow = true;
  group.add(clearingPath);

  // Enchanted Glowing Moon + Halo + Moonlight Shafts
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xf3e8ff, fog: false })
  );
  moon.position.set(-2.5, 6.2, -25);
  group.add(moon);
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.2,
      fog: false,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moon.position);
  group.add(moonHalo);

  addVolumetricLightBeam(group, -0.8, 3.8, -3.5, -0.22, 0x67e8f9, 0.075, 2.2, 8.8);
  addVolumetricLightBeam(group, 1.4, 3.6, -5.2, -0.18, 0xe879f9, 0.06, 2.0, 8.5);

  // Enchanted glowing trees
  const canopies: THREE.Group[] = [];
  for (const [tx, tz, sc, col] of [
    [-3.4, -3.5, 1.35, 0x312e81],
    [3.5, -4.0, 1.4, 0x1e3a8a],
    [-4.8, -7.8, 1.6, 0x4c1d95],
    [4.6, -8.2, 1.55, 0x115e59],
    [0.2, -9.8, 1.65, 0x3b0764],
  ] as [number, number, number, number][]) {
    const tr = buildShadeTree(sc, col);
    tr.group.position.set(tx, 0, tz);
    group.add(tr.group);
    canopies.push(tr.canopy);
  }

  // Giant Bioluminescent Fantasy Mushrooms & Glowing Crystal Clusters
  for (const [mx, mz, mh] of [
    [-2.1, -2.1, 0.72],
    [2.3, -2.4, 0.85],
    [-1.6, -4.6, 0.95],
    [2.8, -5.2, 0.65],
  ]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, mh, 12), stemMat);
    stem.position.set(mx, mh / 2, mz);
    stem.castShadow = true;
    group.add(stem);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat
    );
    cap.position.set(mx, mh - 0.04, mz);
    cap.castShadow = true;
    group.add(cap);
  }

  for (const [cx, cz, ch] of [
    [-2.6, -0.8, 0.75],
    [2.5, -1.1, 0.88],
    [0.0, -5.8, 1.35],
  ]) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
    crystal.scale.set(0.7, ch * 2.2, 0.7);
    crystal.position.set(cx, ch * 0.6, cz);
    crystal.rotation.z = cx > 0 ? -0.18 : 0.18;
    group.add(crystal);
  }

  // Floating Animated Fireflies / Magic Orbs
  const orbs: THREE.Mesh[] = [];
  const orbGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < 20; i++) {
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.set(((i * 19) % 7) - 3.2, 0.6 + (i % 5) * 0.55, -0.5 - (i % 6) * 1.1);
    group.add(orb);
    orbs.push(orb);
  }

  return {
    theme: 'magic-forest',
    group,
    skyColor: 0x161233,
    fogColor: 0x1e1845,
    fogNear: 8,
    fogFar: 28,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.32, y: 0, z: -0.6, rotY: 0.18 },
      standSecondary: { x: 0.72, y: 0, z: -0.65, rotY: -0.45 },
      walkStart: { x: -0.25, z: -4.2 },
      walkEnd: { x: 0.1, z: 0.15 },
    },
    update: (t) => {
      canopies.forEach((c, i) => {
        c.rotation.z = Math.sin(t * 0.8 + i) * 0.035;
      });
      orbs.forEach((o, i) => {
        o.position.y = 0.55 + ((t * 0.4 + i * 0.43) % 2.8);
        o.position.x = Math.sin(t * 0.75 + i * 1.7) * 3.1;
      });
    },
  };
}

function buildActionArenaWorld(): BuiltWorld {
  const group = new THREE.Group();
  const rockTex = makeCanyonRockTexture();
  const sandstoneTex = makeSandstoneTexture();
  const earthMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.92 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    color: 0x78716c,
    roughness: 0.86,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    color: 0x574238,
    roughness: 0.9,
  });
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf97316,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(66, 66), earthMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Carved Stone Battle Platform with Glowing Rune Rim
  const arenaRing = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 4.05, 0.14, 24), stoneMat);
  arenaRing.position.set(0, 0.07, -0.8);
  arenaRing.receiveShadow = true;
  group.add(arenaRing);

  const arenaGlowRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.68, 0.04, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.48 })
  );
  arenaGlowRim.rotation.x = Math.PI / 2;
  arenaGlowRim.position.set(0, 0.145, -0.8);
  group.add(arenaGlowRim);

  // Ancient Broken Stone Pillars & Blazing Battle Braziers
  const flames: THREE.Mesh[] = [];
  for (const [px, pz, ph] of [
    [-2.9, -2.8, 2.4],
    [2.9, -2.8, 2.8],
    [-4.2, -5.8, 3.6],
    [4.4, -6.2, 3.2],
  ]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, ph, 12), stoneMat);
    pillar.position.set(px, ph / 2, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
  }

  for (const bx of [-2.2, 2.2]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.18, 0.78, 12), cliffMat);
    bowl.position.set(bx, 0.39, -2.0);
    bowl.castShadow = true;
    group.add(bowl);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 10), fireMat);
    flame.position.set(bx, 1.04, -2.0);
    group.add(flame);
    flames.push(flame);
  }

  // Dramatic Canyon Cliffs bordering the distant horizon
  for (let i = 0; i < 7; i++) {
    const cx = -14 + i * 4.7;
    const ch = 4.2 + ((i * 17) % 4) * 1.4;
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), cliffMat);
    cliff.scale.set(1.3, ch / 2.4, 1.1);
    cliff.position.set(cx, ch * 0.45, -13.5 - (i % 2) * 3.0);
    group.add(cliff);
  }

  return {
    theme: 'action-arena',
    group,
    skyColor: 0x7c2d12,
    fogColor: 0x6b2713,
    fogNear: 11,
    fogFar: 35,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.58, y: 0.14, z: -0.5, rotY: 0.42 },
      standSecondary: { x: 0.68, y: 0.14, z: -0.65, rotY: -0.52 },
      walkStart: { x: -2.6, z: -0.6 },
      walkEnd: { x: 0.65, z: -0.5 },
    },
    update: (t) => {
      flames.forEach((fl, i) => {
        fl.scale.set(1 + Math.sin(t * 14 + i) * 0.14, 1 + Math.cos(t * 17 + i) * 0.22, 1);
      });
    },
  };
}

// ===== COZY 3D BEDROOM WORLD (Real wooden bed, mattress, fluffy pillow, alarm clock, sunlit window!) =====
function buildBedroomWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorTex = makeWoodTexture('#8a5a36', '#5e381d', 8);
  floorTex.repeat.set(4, 4);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.65 });
  const bedWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.52 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.82 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.75 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 });

  // Warm wooden bedroom floor & walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), wallMat);
  backWall.position.set(0, 2.6, -2.55);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.2), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-4.2, 2.6, 1.5);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.2), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(4.2, 2.6, 1.5);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Baseboard trim
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.16, 0.06), trimMat);
  baseboard.position.set(0, 0.08, -2.52);
  group.add(baseboard);

  // Soft bedroom rug in front of bed
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.025, 1.45), rugMat);
  rug.position.set(0.05, 0.014, -0.15);
  rug.receiveShadow = true;
  group.add(rug);

  // Sunlit Morning Window on back wall with curtains & morning glow
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.45),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  winGlow.position.set(0.35, 2.35, -2.51);
  group.add(winGlow);

  const winFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.09), trimMat);
  winFrameTop.position.set(0.35, 3.08, -2.48);
  group.add(winFrameTop);
  const winFrameBot = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, 0.12), trimMat);
  winFrameBot.position.set(0.35, 1.62, -2.47);
  group.add(winFrameBot);
  const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.45, 0.08), trimMat);
  winMullionV.position.set(0.35, 2.35, -2.48);
  group.add(winMullionV);
  const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.08), trimMat);
  winMullionH.position.set(0.35, 2.35, -2.48);
  group.add(winMullionH);

  for (const cx of [-0.62, 1.32]) {
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.72, 10), curtainMat);
    curtain.scale.set(1, 1, 0.4);
    curtain.position.set(cx, 2.32, -2.42);
    curtain.castShadow = true;
    group.add(curtain);
  }

  // ===== HERO 3D WOODEN BED (oriented horizontally along X so camera sees full sleeping actor & blanket!) =====
  const bed = new THREE.Group();
  bed.position.set(0.05, 0, -1.25);

  // Bed frame base
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.24, 1.24), bedWoodMat);
  bedFrame.position.y = 0.34;
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  bed.add(bedFrame);

  // 4 Sturdy wooden bed legs
  for (const [lx, lz] of [
    [-1.04, -0.54],
    [1.04, -0.54],
    [-1.04, 0.54],
    [1.04, 0.54],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.11), bedWoodMat);
    leg.position.set(lx, 0.18, lz);
    leg.castShadow = true;
    bed.add(leg);
  }

  // Tall carved headboard on left (-X) & lower footboard on right (+X)
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.18, 1.28), bedWoodMat);
  headboard.position.set(-1.12, 0.62, 0);
  headboard.castShadow = true;
  headboard.receiveShadow = true;
  bed.add(headboard);

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 1.26), bedWoodMat);
  footboard.position.set(1.11, 0.38, 0);
  footboard.castShadow = true;
  bed.add(footboard);

  // Plush white mattress + fitted sky-blue sheet (top surface at y = 0.62)
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.16), mattressMat);
  mattress.position.y = 0.52;
  mattress.receiveShadow = true;
  bed.add(mattress);

  const sheetTop = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.05, 1.18), sheetMat);
  sheetTop.position.y = 0.61;
  sheetTop.receiveShadow = true;
  bed.add(sheetTop);

  // Big fluffy white pillow on the left side (-X) right under the sleeper's head!
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), pillowMat);
  pillow.scale.set(0.82, 0.42, 1.38);
  pillow.position.set(-0.76, 0.69, 0);
  pillow.castShadow = true;
  pillow.receiveShadow = true;
  bed.add(pillow);

  group.add(bed);

  // Bedside Nightstand on far left with glowing warm bedside lamp & ringing alarm clock!
  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.52), bedWoodMat);
  nightstand.position.set(-1.62, 0.31, -1.52);
  nightstand.castShadow = true;
  nightstand.receiveShadow = true;
  group.add(nightstand);

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.6 })
  );
  lampBase.position.set(-1.68, 0.73, -1.58);
  group.add(lampBase);

  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.24, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.85,
    })
  );
  lampShade.position.set(-1.68, 0.94, -1.58);
  group.add(lampShade);

  // Classic Red Alarm Clock on nightstand (wiggles slightly!)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-1.44, 0.72, -1.36);
  const clockBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.055, 16),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 })
  );
  clockBody.rotation.x = Math.PI / 2;
  clockGroup.add(clockBody);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.072, 16),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  clockFace.position.z = 0.03;
  clockGroup.add(clockFace);
  group.add(clockGroup);

  // Wooden Wardrobe on far right
  const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.3, 0.65), bedWoodMat);
  wardrobe.position.set(2.55, 1.15, -2.05);
  wardrobe.castShadow = true;
  wardrobe.receiveShadow = true;
  group.add(wardrobe);

  return {
    theme: 'bedroom',
    group,
    skyColor: 0x3b2c20,
    fogColor: 0x3b2c20,
    fogNear: 9,
    fogFar: 22,
    supportsSitting: true,
    anchors: {
      bedSpot: { x: 0.05, y: 0.64, z: -1.18, rotY: 0 },
      seatPrimary: { x: 0.05, y: 0.1, z: -0.58, rotY: 0.06, seated: true },
      seatSecondary: { x: 0.72, y: 0.1, z: -0.58, rotY: -0.22, seated: true },
      standPrimary: { x: -0.28, y: 0, z: -0.1, rotY: 0.15 },
      standSecondary: { x: -1.12, y: 0, z: -0.25, rotY: 0.55 },
      walkStart: { x: 2.0, z: 0.2 },
      walkEnd: { x: -0.25, z: -0.1 },
    },
    update: (t) => {
      clockGroup.rotation.z = Math.sin(t * 14) * 0.06;
    },
  };
}

// ===== 3D FAMILY KITCHEN & DINING ROOM (Dining table, chairs, rice bowls, stove & steaming cooking pot!) =====
function buildKitchenDiningWorld(): BuiltWorld {
  const group = new THREE.Group();
  const floorTex = makeTileTexture('#e7e0d2', '#d6cbb8');
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.52 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfaf3e3, roughness: 0.86 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.58 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.15 });
  const potMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.78 });
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), wallMat);
  backWall.position.set(0, 2.6, -2.9);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Back Kitchen Counter + Stove + Steaming Cooking Pot
  const counter = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.86, 0.78), woodMat);
  counter.position.set(0, 0.43, -2.48);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.06, 0.84), counterTopMat);
  counterTop.position.set(0, 0.89, -2.48);
  group.add(counterTop);

  // Stove burner & steaming pot centered on back counter
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.24, 18), potMat);
  pot.position.set(0, 1.04, -2.42);
  pot.castShadow = true;
  group.add(pot);

  const steamPuff = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32 })
  );
  steamPuff.position.set(0, 1.32, -2.42);
  group.add(steamPuff);

  // Upper wooden kitchen shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.34), woodMat);
  shelf.position.set(0, 2.05, -2.7);
  group.add(shelf);

  // Hero Family Dining Table in center foreground
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 1.05), woodMat);
  tableTop.position.set(0, 0.76, -0.82);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  for (const [tx, tz] of [
    [-0.82, -0.42],
    [0.82, -0.42],
    [-0.82, 0.42],
    [0.82, 0.42],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), woodMat);
    leg.position.set(tx, 0.38, -0.82 + tz);
    leg.castShadow = true;
    group.add(leg);
  }

  // Rice bowls & serving dish on table
  for (const bx of [-0.45, 0.45]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.07, 14), bowlMat);
    bowl.position.set(bx, 0.835, -0.82);
    group.add(bowl);
    const rice = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.9 })
    );
    rice.position.set(bx, 0.85, -0.82);
    group.add(rice);
  }
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.04, 16), bowlMat);
  dish.position.set(0, 0.82, -0.82);
  group.add(dish);

  // 2 Wooden Dining Chairs
  for (const [cx, rot] of [
    [-1.12, Math.PI / 2],
    [1.12, -Math.PI / 2],
  ]) {
    const chair = new THREE.Group();
    chair.position.set(cx, 0, -0.82);
    chair.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), woodMat);
    seat.position.y = 0.46;
    chair.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.06), woodMat);
    back.position.set(0, 0.72, -0.2);
    chair.add(back);
    for (const [lx, lz] of [
      [-0.19, -0.19],
      [0.19, -0.19],
      [-0.19, 0.19],
      [0.19, 0.19],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), woodMat);
      leg.position.set(lx, 0.23, lz);
      chair.add(leg);
    }
    group.add(chair);
  }

  return {
    theme: 'kitchen-dining',
    group,
    skyColor: 0x4a3524,
    fogColor: 0x4a3524,
    fogNear: 10,
    fogFar: 24,
    supportsSitting: true,
    anchors: {
      seatPrimary: { x: -1.04, y: 0, z: -0.82, rotY: 1.32, seated: true },
      seatSecondary: { x: 1.04, y: 0, z: -0.82, rotY: -1.32, seated: true },
      standPrimary: { x: -0.15, y: 0, z: -1.82, rotY: 0.18 },
      standSecondary: { x: 0.92, y: 0, z: -1.55, rotY: -0.52 },
      walkStart: { x: -2.2, z: 0.15 },
      walkEnd: { x: 0.1, z: -1.65 },
    },
    update: (t) => {
      steamPuff.position.y = 1.24 + ((t * 0.25) % 0.35);
      steamPuff.scale.setScalar(0.85 + Math.sin(t * 2.5) * 0.2);
    },
  };
}

// ===== 3D CAMBODIAN MARKET STREET (Colorful striped awning stalls, woven baskets & tropical produce!) =====
function buildMarketWorld(): BuiltWorld {
  const group = new THREE.Group();
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x9c8266, roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.78 });
  const basketMat = new THREE.MeshStandardMaterial({ color: 0xc29356, roughness: 0.88 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), roadMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const awningColors = [0xdc2626, 0x0284c7, 0xd97706, 0x16a34a];
  const fruitColors = [0xfacc15, 0xf97316, 0x22c55e, 0xef4444];

  const buildStall = (x: number, z: number, rotY: number, colorIdx: number) => {
    const stall = new THREE.Group();
    stall.position.set(x, 0, z);
    stall.rotation.y = rotY;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 0.88), woodMat);
    counter.position.y = 0.425;
    counter.castShadow = true;
    counter.receiveShadow = true;
    stall.add(counter);

    for (const [px, pz] of [
      [-0.95, -0.38],
      [0.95, -0.38],
      [-0.95, 0.38],
      [0.95, 0.38],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.35, 8), woodMat);
      pole.position.set(px, 1.18, pz);
      stall.add(pole);
    }

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.08, 1.25),
      new THREE.MeshStandardMaterial({
        color: awningColors[colorIdx % awningColors.length],
        roughness: 0.65,
      })
    );
    awning.position.set(0, 2.35, 0.06);
    awning.rotation.x = 0.18;
    awning.castShadow = true;
    stall.add(awning);

    // 3 Woven produce baskets filled with colorful 3D fruits!
    for (let b = 0; b < 3; b++) {
      const bx = -0.62 + b * 0.62;
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.22, 12), basketMat);
      basket.position.set(bx, 0.96, 0.06);
      stall.add(basket);
      const fruitPile = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshStandardMaterial({
          color: fruitColors[(colorIdx + b) % fruitColors.length],
          roughness: 0.45,
        })
      );
      fruitPile.scale.set(1, 0.65, 1);
      fruitPile.position.set(bx, 1.09, 0.06);
      stall.add(fruitPile);
    }

    group.add(stall);
  };

  buildStall(-2.55, -2.6, 0.42, 0);
  buildStall(2.55, -2.6, -0.42, 1);
  buildStall(-3.1, -5.8, 0.25, 2);
  buildStall(3.1, -5.8, -0.25, 3);

  const palm = buildKhmerPalmTree(5.4, 0.16);
  palm.group.position.set(-4.6, 0, -7.8);
  group.add(palm.group);

  return {
    theme: 'market',
    group,
    skyColor: 0x93c5fd,
    fogColor: 0xfde68a,
    fogNear: 12,
    fogFar: 32,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.32, y: 0, z: -0.55, rotY: 0.18 },
      standSecondary: { x: 0.72, y: 0, z: -0.6, rotY: -0.45 },
      // Profile/diagonal traverse across the market stage (not toward
      // camera) so legs/basket read clearly while walking.
      walkStart: { x: -2.7, z: -0.85 },
      walkEnd: { x: 0.95, z: -0.4 },
    },
    update: (t) => {
      palm.crown.rotation.z = Math.sin(t * 1.1) * 0.05;
    },
  };
}

function buildRiverPondWorld(): BuiltWorld {
  const group = new THREE.Group();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d8b3e, roughness: 0.92 });
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x9c7b52, roughness: 0.9 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.14,
    metalness: 0.35,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: makeWoodTexture('#7c4d25', '#4a2b12', 6),
    roughness: 0.78,
  });

  // Foreground grassy riverbank
  const bank = new THREE.Mesh(new THREE.PlaneGeometry(54, 18), grassMat);
  bank.rotation.x = -Math.PI / 2;
  bank.position.set(0, 0, 5.8);
  bank.receiveShadow = true;
  group.add(bank);

  const shore = new THREE.Mesh(new THREE.BoxGeometry(54, 0.18, 2.2), bankMat);
  shore.position.set(0, -0.06, -2.8);
  shore.receiveShadow = true;
  group.add(shore);

  // Shimmering river water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 28), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.14, -14.5);
  group.add(water);

  // Opposite lush bank
  const farBank = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), grassMat);
  farBank.rotation.x = -Math.PI / 2;
  farBank.position.set(0, 0.05, -24);
  group.add(farBank);

  // Wooden Cambodian pier extending into river
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 3.8), woodMat);
  pierDeck.position.set(-0.2, 0.12, -3.5);
  pierDeck.receiveShadow = true;
  pierDeck.castShadow = true;
  group.add(pierDeck);
  for (const px of [-1.05, 0.65]) {
    for (const pz of [-2.2, -3.6, -5.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 10), woodMat);
      post.position.set(px, -0.18, pz);
      group.add(post);
    }
  }

  // Moored wooden Cambodian sampan boat bobbing gently on river
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.28, 2.4, 10, 1, false, 0, Math.PI),
    woodMat
  );
  hull.rotation.z = Math.PI / 2;
  hull.rotation.x = Math.PI;
  hull.position.y = 0.2;
  const seat1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.72), woodMat);
  seat1.position.set(-0.4, 0.18, 0);
  const seat2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.72), woodMat);
  seat2.position.set(0.4, 0.18, 0);
  boat.add(hull, seat1, seat2);
  boat.position.set(2.35, -0.06, -5.2);
  boat.rotation.y = -0.35;
  group.add(boat);

  // Floating lotus pads & pink lotus flowers
  const padMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
  const lotusPos: [number, number][] = [
    [-2.4, -4.4],
    [-1.8, -5.6],
    [1.4, -4.1],
    [3.5, -4.8],
    [-3.1, -6.2],
  ];
  for (const [lx, lz] of lotusPos) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 14), padMat);
    pad.position.set(lx, -0.1, lz);
    const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 7), lotusMat);
    bloom.rotation.x = Math.PI;
    bloom.position.set(lx, -0.01, lz);
    group.add(pad, bloom);
  }

  const palmL = buildKhmerPalmTree(5.2, 0.28);
  palmL.group.position.set(-3.9, 0, -2.2);
  const palmR = buildKhmerPalmTree(4.8, -0.25);
  palmR.group.position.set(4.1, 0, -2.5);
  group.add(palmL.group, palmR.group);

  return {
    theme: 'river-pond',
    group,
    skyColor: 0x60a5fa,
    fogColor: 0xbae6fd,
    fogNear: 14,
    fogFar: 38,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.35, y: 0, z: -0.75, rotY: 0.15 },
      standSecondary: { x: 0.72, y: 0, z: -0.8, rotY: -0.42 },
      walkStart: { x: -2.4, z: -0.8 },
      walkEnd: { x: 0.4, z: -0.6 },
    },
    update: (t) => {
      boat.position.y = -0.06 + Math.sin(t * 1.8) * 0.045;
      boat.rotation.z = Math.sin(t * 1.4) * 0.05;
      palmL.crown.rotation.z = Math.sin(t * 1.1) * 0.06;
      palmR.crown.rotation.z = Math.cos(t * 1.0) * 0.06;
    },
  };
}

function buildTemplePagodaWorld(): BuiltWorld {
  const group = new THREE.Group();
  const stoneTex = makeTileTexture('#dfd5c3', '#c8bba4');
  stoneTex.repeat.set(6, 6);
  const courtMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef9ec, roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.1 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), courtMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Traditional Khmer Vihear Pagoda Hall in background
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.6, 4.6), wallMat);
  base.position.set(0, 0.3, -6.2);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.7, 3.8), wallMat);
  hall.position.set(0, 1.95, -6.2);
  hall.castShadow = true;
  group.add(hall);

  // Golden pillars along pagoda front veranda
  for (let i = -2; i <= 2; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.65, 12), goldMat);
    col.position.set(i * 1.35, 1.92, -4.15);
    col.castShadow = true;
    group.add(col);
  }

  // Tiered crimson-and-gold Khmer pagoda roof
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.5, 4), roofMat);
  roof1.rotation.y = Math.PI / 4;
  roof1.position.set(0, 4.0, -6.2);
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 4), roofMat);
  roof2.rotation.y = Math.PI / 4;
  roof2.position.set(0, 5.05, -6.2);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 8), goldMat);
  spire.position.set(0, 6.25, -6.2);
  group.add(roof1, roof2, spire);

  // Golden Cambodian Chedi Stupa on right side
  const stupaPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.85, 0),
    new THREE.Vector2(0.75, 0.55),
    new THREE.Vector2(0.58, 1.1),
    new THREE.Vector2(0.32, 1.75),
    new THREE.Vector2(0.14, 2.6),
    new THREE.Vector2(0.02, 3.4),
  ];
  const stupa = new THREE.Mesh(new THREE.LatheGeometry(stupaPts, 16), goldMat);
  stupa.position.set(4.1, 0, -4.5);
  stupa.castShadow = true;
  group.add(stupa);

  // Sacred incense burner pot in courtyard
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 0.72, 14), goldMat);
  burner.position.set(-2.35, 0.36, -2.8);
  group.add(burner);

  const treeL = buildShadeTree(1.25, 0x2f6f3e);
  treeL.group.position.set(-4.5, 0, -4.6);
  group.add(treeL.group);

  return {
    theme: 'temple-pagoda',
    group,
    skyColor: 0x93c5fd,
    fogColor: 0xfef3c7,
    fogNear: 14,
    fogFar: 36,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.25, y: 0, z: -0.7, rotY: 0.12 },
      standSecondary: { x: 0.78, y: 0, z: -0.75, rotY: -0.45 },
      walkStart: { x: -0.25, z: -3.2 },
      walkEnd: { x: 0.1, z: 0.2 },
    },
    update: () => {},
  };
}

function buildMountainForestWorld(): BuiltWorld {
  const group = new THREE.Group();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.92 });
  const trailMat = new THREE.MeshStandardMaterial({ color: 0xa17c55, roughness: 0.94 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.25,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
  });

  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), grassMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  const trail = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 24), trailMat);
  trail.rotation.x = -Math.PI / 2;
  trail.position.set(0, 0.02, -3.5);
  group.add(trail);

  // Scenic rocky cliff & sparkling waterfall in the back right
  const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.6, 1), rockMat);
  cliff.scale.set(1.4, 1.35, 0.9);
  cliff.position.set(4.5, 2.2, -9.5);
  group.add(cliff);

  const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.4), waterMat);
  waterfall.position.set(3.5, 2.1, -6.6);
  waterfall.rotation.y = -0.35;
  group.add(waterfall);

  // Lush tropical shade trees flanking the trail
  const specs: [number, number, number, number][] = [
    [-3.4, -3.2, 1.35, 0x2d6a33],
    [3.8, -3.6, 1.3, 0x367d3d],
    [-4.8, -6.8, 1.6, 0x1f5c28],
    [1.8, -8.5, 1.45, 0x2a6f35],
    [-2.0, -9.2, 1.5, 0x33783b],
  ];
  for (const [x, z, sc, col] of specs) {
    const t = buildShadeTree(sc, col);
    t.group.position.set(x, 0, z);
    group.add(t.group);
  }

  // Mossy boulders & wildflowers
  for (const [bx, bz, s] of [
    [-2.2, -2.1, 0.55],
    [2.3, -2.6, 0.65],
    [-2.8, -4.6, 0.72],
  ] as [number, number, number][]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.scale.set(1.3, 0.75, 1.0);
    rock.position.set(bx, s * 0.35, bz);
    rock.castShadow = true;
    group.add(rock);
  }

  return {
    theme: 'mountain-forest',
    group,
    skyColor: 0x7dd3fc,
    fogColor: 0xd1fae5,
    fogNear: 13,
    fogFar: 36,
    supportsSitting: false,
    anchors: {
      standPrimary: { x: -0.3, y: 0, z: -0.65, rotY: 0.16 },
      standSecondary: { x: 0.74, y: 0, z: -0.7, rotY: -0.44 },
      walkStart: { x: -0.25, z: -4.2 },
      walkEnd: { x: 0.18, z: 0.25 },
    },
    update: (t) => {
      waterfall.material.emissiveIntensity = 0.2 + Math.sin(t * 6.5) * 0.1;
    },
  };
}

// ===== WORLD MANAGER (LAZY-BUILT & CACHED FOR INSTANT SCENE SWITCHING) =====

export class World3DManager {
  private worlds: Map<WorldTheme, BuiltWorld> = new Map();
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public activate(sceneId: string): BuiltWorld {
    const theme = resolveWorldTheme(sceneId);
    let active = this.worlds.get(theme);
    if (!active) {
      active = this.buildWorld(theme);
      this.enhanceWorldAtmosphere(active);
      this.scene.add(active.group);
      this.worlds.set(theme, active);
    }

    for (const [k, w] of this.worlds.entries()) {
      w.group.visible = k === theme;
    }

    return active;
  }

  public hideAll() {
    for (const w of this.worlds.values()) {
      w.group.visible = false;
    }
  }

  // Universally elevates EVERY 3D world with multi-stop Sky Domes, fluffy 3D clouds, horizon mountain ridges, and atmospheric particles!
  private enhanceWorldAtmosphere(world: BuiltWorld) {
    const origUpdate = world.update;
    let extraUpdate: ((t: number) => void) | null = null;

    switch (world.theme) {
      case 'angkor-temple':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#2e1e54',
          mid: '#c25b3a',
          horizon: '#f7b267',
          ground: '#6a4a35',
          clouds: { color: 0xfed7aa, emissive: 0xfb923c, count: 6 },
          mountains: { color: 0x3b4d38, count: 10, radius: 26, maxH: 5.5 },
          particles: { color: 0xfef08a, count: 18 },
        });
        break;
      case 'village':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#2563eb',
          mid: '#60a5fa',
          horizon: '#fde68a',
          ground: '#4d7c3f',
          clouds: { color: 0xffffff, emissive: 0xfef3c7, count: 6 },
          mountains: { color: 0x3f6249, count: 9, radius: 27, maxH: 5.2 },
          particles: { color: 0xfef9c3, count: 16 },
        });
        break;
      case 'park':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#38bdf8',
          mid: '#93c5fd',
          horizon: '#fbcfe8',
          ground: '#3f7d46',
          clouds: { color: 0xfff1f2, emissive: 0xfbcfe8, count: 5 },
          mountains: { color: 0x4b745d, count: 8, radius: 26, maxH: 4.5 },
          particles: { color: 0xf9a8d4, count: 14 },
        });
        break;
      case 'beach':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#312e81',
          mid: '#db2777',
          horizon: '#fdba74',
          ground: '#1e3a5f',
          clouds: { color: 0xfecdd3, emissive: 0xfb923c, count: 6 },
          particles: { color: 0xfef08a, count: 14 },
        });
        break;
      case 'city':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#1d4ed8',
          mid: '#60a5fa',
          horizon: '#fed7aa',
          ground: '#334155',
          clouds: { color: 0xf8fafc, emissive: 0xe0f2fe, count: 5 },
        });
        break;
      case 'magic-forest':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#090720',
          mid: '#2e1065',
          horizon: '#0e7490',
          ground: '#0f172a',
          stars: true,
          clouds: { color: 0x6d28d9, emissive: 0x38bdf8, count: 4 },
          mountains: { color: 0x1e1b4b, count: 9, radius: 25, maxH: 6.5 },
          particles: { color: 0x67e8f9, count: 22, rise: true },
        });
        break;
      case 'action-arena':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#1c1018',
          mid: '#9a3412',
          horizon: '#fb923c',
          ground: '#3b241d',
          clouds: { color: 0x7c2d12, emissive: 0xea580c, count: 6 },
          mountains: { color: 0x2c1d18, count: 10, radius: 26, maxH: 7.2 },
          particles: { color: 0xfb923c, count: 26, rise: true },
        });
        break;
      case 'horror-forest':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#020617',
          mid: '#0f172a',
          horizon: '#1e293b',
          ground: '#090d16',
          stars: true,
          clouds: { color: 0x1e293b, emissive: 0x334155, count: 5 },
          mountains: { color: 0x0b1220, count: 8, radius: 24, maxH: 6.0 },
          particles: { color: 0x94a3b8, count: 18 },
        });
        break;
      case 'royal-palace':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#2a0a12',
          mid: '#4c1120',
          horizon: '#6b1829',
          ground: '#2a0a12',
          particles: { color: 0xfde68a, count: 16 },
        });
        break;
      case 'classroom':
      case 'cafe':
      case 'home':
      case 'bedroom':
      case 'kitchen-dining':
        addVolumetricLightBeam(world.group, -0.8, 2.2, -1.4, 0.25, 0xfef3c7, 0.06, 1.4, 5.2);
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#1e293b',
          mid: '#334155',
          horizon: '#475569',
          ground: '#1e293b',
          particles: { color: 0xfef9c3, count: 10 },
        });
        break;
      case 'market':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#2563eb',
          mid: '#60a5fa',
          horizon: '#fde68a',
          ground: '#8c6d4f',
          clouds: { color: 0xffffff, emissive: 0xfef3c7, count: 5 },
          mountains: { color: 0x4b6b4f, count: 8, radius: 26, maxH: 4.6 },
          particles: { color: 0xfef9c3, count: 12 },
        });
        break;
      case 'river-pond':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#0284c7',
          mid: '#38bdf8',
          horizon: '#bae6fd',
          ground: '#2d6a3e',
          clouds: { color: 0xffffff, emissive: 0xe0f2fe, count: 6 },
          mountains: { color: 0x2f6853, count: 9, radius: 28, maxH: 5.0 },
          particles: { color: 0xfef9c3, count: 14 },
        });
        break;
      case 'temple-pagoda':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#1d4ed8',
          mid: '#60a5fa',
          horizon: '#fde68a',
          ground: '#a38d6d',
          clouds: { color: 0xfffbeb, emissive: 0xfde68a, count: 5 },
          mountains: { color: 0x47684b, count: 8, radius: 27, maxH: 4.8 },
          particles: { color: 0xfef08a, count: 16 },
        });
        break;
      case 'mountain-forest':
        extraUpdate = addCinematicBackdrop(world.group, {
          top: '#0ea5e9',
          mid: '#7dd3fc',
          horizon: '#bbf7d0',
          ground: '#2d6a33',
          clouds: { color: 0xffffff, emissive: 0xe0f2fe, count: 6 },
          mountains: { color: 0x1e5631, count: 11, radius: 27, maxH: 7.4 },
          particles: { color: 0xfef9c3, count: 18 },
        });
        break;
      default:
        break;
    }

    if (extraUpdate) {
      const runExtra = extraUpdate;
      world.update = (globalTime: number, slideElapsed: number) => {
        origUpdate(globalTime, slideElapsed);
        runExtra(globalTime);
      };
    }
  }

  private buildWorld(theme: WorldTheme): BuiltWorld {
    switch (theme) {
      case 'classroom':
        return buildClassroomWorld();
      case 'cafe':
        return buildCafeWorld();
      case 'office':
        return buildOfficeWorld();
      case 'home':
        return buildHomeLivingWorld();
      case 'bedroom':
        return buildBedroomWorld();
      case 'kitchen-dining':
        return buildKitchenDiningWorld();
      case 'market':
        return buildMarketWorld();
      case 'village':
        return buildVillageWorld();
      case 'angkor-temple':
        return buildAngkorTempleWorld();
      case 'royal-palace':
        return buildRoyalPalaceWorld();
      case 'magic-forest':
        return buildMagicForestWorld();
      case 'action-arena':
        return buildActionArenaWorld();
      case 'park':
        return buildParkWorld();
      case 'city':
        return buildCityWorld();
      case 'hospital':
        return buildHospitalWorld();
      case 'beach':
        return buildBeachWorld();
      case 'river-pond':
        return buildRiverPondWorld();
      case 'temple-pagoda':
        return buildTemplePagodaWorld();
      case 'mountain-forest':
        return buildMountainForestWorld();
      case 'horror-interior':
        return buildHorrorInteriorWorld();
      case 'horror-forest':
        return buildHorrorForestWorld();
      case 'studio':
      default:
        return buildStudioWorld();
    }
  }

  public dispose() {
    for (const w of this.worlds.values()) {
      w.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else if (mat) {
            const stdMat = mat as THREE.MeshStandardMaterial;
            stdMat.map?.dispose();
            mat.dispose();
          }
        }
      });
      this.scene.remove(w.group);
    }
    this.worlds.clear();
  }
}
