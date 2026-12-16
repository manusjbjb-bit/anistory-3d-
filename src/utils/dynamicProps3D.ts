import * as THREE from 'three';
import type {
  CartoonVfxType,
  CustomPropBlueprint,
  DynamicPropType,
  WeatherFxType,
} from '../types/studio';

export interface DynamicPropRig {
  props: Partial<Record<DynamicPropType, THREE.Group>>;
  hideAll: () => void;
  showProp: (prop: DynamicPropType, t: number) => void;
  showCustomProp: (blueprint: CustomPropBlueprint | undefined, t: number) => void;
  dispose: () => void;
}

export interface CartoonVfxRig {
  effects: Partial<Record<CartoonVfxType, THREE.Group>>;
  hideAll: () => void;
  update: (vfx: CartoonVfxType, t: number) => void;
}

export interface SceneWeatherSystem {
  group: THREE.Group;
  update: (weather: WeatherFxType, globalTime: number) => void;
  dispose: () => void;
}

function makeMat(
  color: number,
  roughness = 0.55,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function buildFlowerBouquet(): THREE.Group {
  const g = new THREE.Group();
  // Kraft paper cone wrapper
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.24, 14, 1, true),
    makeMat(0xf5d0a9, 0.85, 0, { side: THREE.DoubleSide })
  );
  cone.rotation.x = Math.PI;
  cone.position.y = 0.06;
  g.add(cone);

  // Red silk ribbon around stem
  const ribbon = new THREE.Mesh(
    new THREE.TorusGeometry(0.048, 0.014, 8, 16),
    makeMat(0xe11d48, 0.35, 0.08)
  );
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = 0.02;
  g.add(ribbon);

  // Green leaves collar
  const leafMat = makeMat(0x16a34a, 0.65, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), leafMat);
    leaf.scale.set(1.3, 0.4, 0.7);
    leaf.position.set(Math.cos(a) * 0.085, 0.16, Math.sin(a) * 0.085);
    leaf.rotation.y = -a;
    g.add(leaf);
  }

  // 5 colorful roses/lotus blossoms
  const flowerColors = [0xf43f5e, 0xfb7185, 0xfbbf24, 0xec4899, 0xfda4af];
  const offsets: [number, number, number][] = [
    [0, 0.21, 0],
    [0.055, 0.19, 0.03],
    [-0.055, 0.19, 0.03],
    [0.035, 0.19, -0.05],
    [-0.04, 0.19, -0.045],
  ];
  offsets.forEach(([x, y, z], i) => {
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.038, 1),
      makeMat(flowerColors[i], 0.45, 0.04)
    );
    bloom.position.set(x, y, z);
    g.add(bloom);
  });

  g.position.set(0, -0.04, 0.08);
  g.rotation.x = 0.42;
  return g;
}

function buildGiftBox(): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.18, 0.22),
    makeMat(0xdc2626, 0.42, 0.08)
  );
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(0.236, 0.045, 0.236),
    makeMat(0xb91c1c, 0.38, 0.1)
  );
  lid.position.y = 0.095;
  const goldMat = makeMat(0xfbbf24, 0.25, 0.65);
  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.242, 0.22, 0.034), goldMat);
  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.22, 0.242), goldMat);
  const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 8, 14), goldMat);
  bowL.position.set(-0.035, 0.14, 0);
  bowL.rotation.z = 0.4;
  const bowR = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 8, 14), goldMat);
  bowR.position.set(0.035, 0.14, 0);
  bowR.rotation.z = -0.4;
  g.add(box, lid, rib1, rib2, bowL, bowR);
  g.position.set(-0.08, -0.05, 0.14);
  return g;
}

function buildMoneyBag(): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.09, 0.01),
    new THREE.Vector2(0.115, 0.08),
    new THREE.Vector2(0.095, 0.15),
    new THREE.Vector2(0.042, 0.19),
    new THREE.Vector2(0.068, 0.23),
    new THREE.Vector2(0.035, 0.245),
  ];
  const sack = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 16),
    makeMat(0xc2955d, 0.88, 0.02)
  );
  const tie = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.012, 8, 16),
    makeMat(0xb45309, 0.7, 0.08)
  );
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 0.185;
  const coinMat = makeMat(0xfacc15, 0.2, 0.85, { emissive: 0x713f12, emissiveIntensity: 0.25 });
  for (let i = 0; i < 3; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 12), coinMat);
    coin.position.set((i - 1) * 0.025, 0.235 + (i % 2) * 0.01, 0.01);
    coin.rotation.z = (i - 1) * 0.3;
    g.add(coin);
  }
  g.add(sack, tie);
  g.position.set(0, -0.2, 0.04);
  return g;
}

function buildWaterBucket(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.085, 0.22, 16),
    makeMat(0x8d5b34, 0.78, 0.06)
  );
  body.position.y = -0.14;
  const hoop1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.112, 0.009, 8, 18),
    makeMat(0x52525b, 0.35, 0.75)
  );
  hoop1.rotation.x = Math.PI / 2;
  hoop1.position.y = -0.07;
  const hoop2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.009, 8, 18),
    makeMat(0x52525b, 0.35, 0.75)
  );
  hoop2.rotation.x = Math.PI / 2;
  hoop2.position.y = -0.19;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.106, 16),
    makeMat(0x38bdf8, 0.12, 0.15, { transparent: true, opacity: 0.88 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.05;
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.008, 8, 18, Math.PI),
    makeMat(0x71717a, 0.3, 0.8)
  );
  handle.position.y = -0.04;
  g.add(body, hoop1, hoop2, water, handle);
  g.position.set(0, -0.06, 0.03);
  return g;
}

function buildUmbrella(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.92, 10),
    makeMat(0x3f3f46, 0.35, 0.75)
  );
  shaft.position.y = 0.42;
  const grip = new THREE.Mesh(
    new THREE.TorusGeometry(0.04, 0.013, 8, 14, Math.PI),
    makeMat(0x78350f, 0.6, 0.05)
  );
  grip.rotation.z = Math.PI;
  grip.position.set(0.04, -0.04, 0);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
    makeMat(0x0284c7, 0.45, 0.05, { side: THREE.DoubleSide })
  );
  canopy.position.y = 0.4;
  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(0.545, 0.014, 6, 12),
    makeMat(0xfef08a, 0.4, 0.08)
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.505;
  const finial = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.08, 8),
    makeMat(0xd4d4d8, 0.25, 0.85)
  );
  finial.position.y = 0.98;
  g.add(shaft, grip, canopy, trim, finial);
  g.position.set(0, -0.02, 0.04);
  g.rotation.x = 0.25;
  return g;
}

function buildLantern(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.007, 8, 14),
    makeMat(0x78350f, 0.4, 0.6)
  );
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.06, 6),
    makeMat(0x7c2d12, 0.55, 0.2)
  );
  cap.position.y = -0.06;
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.065, 0.15, 6),
    makeMat(0xfef08a, 0.2, 0.05, {
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.92,
    })
  );
  glass.position.y = -0.16;
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.09, 0.032, 6),
    makeMat(0x7c2d12, 0.55, 0.2)
  );
  base.position.y = -0.25;
  g.add(ring, cap, glass, base);
  g.position.set(0, -0.04, 0.07);
  return g;
}

function buildMedicineBottle(): THREE.Group {
  const g = new THREE.Group();
  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.11, 14),
    makeMat(0xb45309, 0.22, 0.08, { transparent: true, opacity: 0.9 })
  );
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.028, 12),
    makeMat(0xf8fafc, 0.35, 0.05)
  );
  cap.position.y = 0.068;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.055, 14, 1, true, -1.0, 2.0),
    makeMat(0xf8fafc, 0.65, 0)
  );
  const crossH = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.008, 0.006),
    makeMat(0xdc2626, 0.4, 0)
  );
  crossH.position.set(0, 0, 0.041);
  const crossV = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.026, 0.006),
    makeMat(0xdc2626, 0.4, 0)
  );
  crossV.position.set(0, 0, 0.041);
  g.add(bottle, cap, label, crossH, crossV);
  g.position.set(0, -0.02, 0.05);
  return g;
}

function buildLetter(): THREE.Group {
  const g = new THREE.Group();
  const env = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.12, 0.012),
    makeMat(0xfef3c7, 0.78, 0)
  );
  const seal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.008, 12),
    makeMat(0xdc2626, 0.35, 0.12)
  );
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, 0, 0.008);
  g.add(env, seal);
  g.position.set(0, -0.02, 0.07);
  g.rotation.x = -0.35;
  return g;
}

function buildGuitar(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = makeMat(0xc27834, 0.42, 0.08);
  const darkWood = makeMat(0x451a03, 0.55, 0.05);
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 18), woodMat);
  lower.rotation.x = Math.PI / 2;
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 18), woodMat);
  upper.rotation.x = Math.PI / 2;
  upper.position.set(-0.14, 0.04, 0);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), darkWood);
  hole.position.set(-0.04, 0.01, 0.037);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.044, 0.028), darkWood);
  neck.position.set(-0.38, 0.09, 0.01);
  neck.rotation.z = -0.18;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.062, 0.026), woodMat);
  head.position.set(-0.6, 0.13, 0.01);
  head.rotation.z = -0.18;
  g.add(lower, upper, hole, neck, head);
  g.position.set(-0.16, 0.06, 0.14);
  g.rotation.z = -0.15;
  return g;
}

function buildFishingRod(): THREE.Group {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.015, 1.35, 8),
    makeMat(0xa16207, 0.6, 0.05)
  );
  rod.position.set(0, 0.62, 0.18);
  rod.rotation.x = 0.65;
  const reel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.026, 12),
    makeMat(0x52525b, 0.3, 0.8)
  );
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0.03, 0.12, 0.06);
  const line = new THREE.Mesh(
    new THREE.CylinderGeometry(0.002, 0.002, 0.72, 6),
    makeMat(0xe2e8f0, 0.4, 0.2)
  );
  line.position.set(0, 0.72, 0.58);
  const bobber = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 10, 8),
    makeMat(0xef4444, 0.25, 0.08)
  );
  bobber.position.set(0, 0.36, 0.58);
  g.add(rod, reel, line, bobber);
  return g;
}

function buildTrophy(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = makeMat(0xfbbf24, 0.2, 0.88, { emissive: 0x78350f, emissiveIntensity: 0.22 });
  const cupPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.055, 0.0),
    new THREE.Vector2(0.045, 0.035),
    new THREE.Vector2(0.018, 0.06),
    new THREE.Vector2(0.02, 0.11),
    new THREE.Vector2(0.085, 0.16),
    new THREE.Vector2(0.095, 0.25),
    new THREE.Vector2(0.082, 0.25),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 16), goldMat);
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.04, 0.11),
    makeMat(0x27272a, 0.35, 0.25)
  );
  base.position.y = -0.02;
  const hL = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 12), goldMat);
  hL.position.set(-0.088, 0.2, 0);
  const hR = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 12), goldMat);
  hR.position.set(0.088, 0.2, 0);
  g.add(base, cup, hL, hR);
  g.position.set(0, 0.04, 0.06);
  return g;
}

function buildAxe(): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.02, 0.68, 10),
    makeMat(0x7c4a21, 0.72, 0.04)
  );
  handle.position.y = 0.28;
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.11, 0.024),
    makeMat(0x94a3b8, 0.24, 0.85)
  );
  blade.position.set(0.06, 0.56, 0);
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.115, 0.012),
    makeMat(0xe2e8f0, 0.15, 0.92)
  );
  edge.position.set(0.145, 0.56, 0);
  g.add(handle, blade, edge);
  g.rotation.x = 0.35;
  return g;
}

function buildFlashlight(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.02, 0.18, 12),
    makeMat(0x27272a, 0.35, 0.72)
  );
  body.rotation.x = Math.PI / 2;
  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.024, 0.048, 12),
    makeMat(0x52525b, 0.25, 0.82)
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.z = 0.1;
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.032, 12),
    makeMat(0xfef9c3, 0.1, 0, { emissive: 0xfef08a, emissiveIntensity: 2.2 })
  );
  lens.position.z = 0.126;
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 1.35, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.z = 0.8;
  g.add(body, bezel, lens, beam);
  g.position.set(0, -0.02, 0.06);
  return g;
}

function buildBall(): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 14),
    makeMat(0xf8fafc, 0.35, 0.05)
  );
  const patchMat = makeMat(0x18181b, 0.42, 0.08);
  const dirs: [number, number, number][] = [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const [dx, dy, dz] of dirs) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), patchMat);
    p.position.set(dx * 0.085, dy * 0.085, dz * 0.085);
    g.add(p);
  }
  g.add(sphere);
  g.position.set(0, -0.02, 0.12);
  return g;
}

function buildCookingPot(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = makeMat(0xcbd5e1, 0.28, 0.78);
  const rimMat = makeMat(0xe2e8f0, 0.22, 0.85);
  const handleMat = makeMat(0x27272a, 0.55, 0.2);

  // Main aluminum/steel pot body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.128, 0.175, 22), metalMat);
  body.position.y = 0.01;
  g.add(body);

  // Flared top rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.011, 10, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.096;
  g.add(rim);

  // Subtle decorative horizontal band
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.139, 0.006, 8, 22),
    makeMat(0x94a3b8, 0.3, 0.75)
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.04;
  g.add(band);

  // Left & Right side loop handles
  const hL = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.01, 8, 14, Math.PI), handleMat);
  hL.position.set(-0.145, 0.055, 0);
  hL.rotation.z = Math.PI / 2;
  g.add(hL);

  const hR = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.01, 8, 14, Math.PI), handleMat);
  hR.position.set(0.145, 0.055, 0);
  hR.rotation.z = -Math.PI / 2;
  g.add(hR);

  // Fluffy cooked white rice visible inside the pot
  const rice = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    makeMat(0xfefce8, 0.88, 0.0)
  );
  rice.scale.set(1, 0.48, 1);
  rice.position.y = 0.072;
  g.add(rice);

  // Slightly ajar tilted metal lid with black top knob
  const lidGroup = new THREE.Group();
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.148, 0.026, 20), rimMat);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), handleMat);
  knob.position.y = 0.028;
  lidGroup.add(lid, knob);
  lidGroup.position.set(-0.045, 0.128, -0.025);
  lidGroup.rotation.set(-0.22, 0, 0.28);
  g.add(lidGroup);

  // Rising animated translucent white steam puffs
  const steamGroup = new THREE.Group();
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.036 + (i % 2) * 0.012, 10, 8), steamMat);
    puff.position.set(Math.sin(i * 1.6) * 0.055, 0.14 + i * 0.06, Math.cos(i * 1.4) * 0.04);
    steamGroup.add(puff);
    puffs.push(puff);
  }
  g.add(steamGroup);
  g.userData.steamPuffs = puffs;

  // Positioned so when attached to leftHandGroup and left arm bends forward, pot rests clearly in front of torso
  g.position.set(0.15, -0.03, 0.12);
  g.rotation.set(0.15, 0.1, 0);
  return g;
}

function buildKettle(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat(0xd4d4d8, 0.22, 0.85);
  const handleMat = makeMat(0x18181b, 0.5, 0.15);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.112, 0.15, 18), bodyMat);
  body.position.y = -0.05;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.084, 0.02, 16), bodyMat);
  lid.position.y = 0.032;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), handleMat);
  knob.position.y = 0.052;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.026, 0.13, 10), bodyMat);
  spout.position.set(0.105, -0.02, 0.01);
  spout.rotation.z = -0.82;
  const archHandle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 16, Math.PI), handleMat);
  archHandle.position.y = 0.02;

  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), steamMat);
    puff.position.set(0.155 + i * 0.018, 0.03 + i * 0.05, 0.01);
    g.add(puff);
    puffs.push(puff);
  }
  g.userData.steamPuffs = puffs;
  g.add(body, lid, knob, spout, archHandle);
  g.position.set(0, -0.08, 0.06);
  return g;
}

function parseHexColor(hex: string | undefined, fallback = 0x94a3b8): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function disposeGroupTree(grp: THREE.Group): void {
  grp.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else {
      mesh.material?.dispose();
    }
  });
}

function buildCustomPropGroup(blueprint: CustomPropBlueprint): THREE.Group {
  const g = new THREE.Group();
  const safeParts = Array.isArray(blueprint.parts) ? blueprint.parts.slice(0, 10) : [];

  for (const part of safeParts) {
    const sx = clampNum(part.scale?.[0] ?? 0.12, 0.015, 0.85);
    const sy = clampNum(part.scale?.[1] ?? 0.12, 0.015, 0.85);
    const sz = clampNum(part.scale?.[2] ?? 0.12, 0.015, 0.85);
    let geo: THREE.BufferGeometry;
    switch (part.shape) {
      case 'cylinder':
        geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
        break;
      case 'sphere':
        geo = new THREE.SphereGeometry(0.5, 14, 10);
        break;
      case 'cone':
        geo = new THREE.ConeGeometry(0.5, 1, 14);
        break;
      case 'torus':
        geo = new THREE.TorusGeometry(0.45, 0.14, 8, 18);
        break;
      case 'box':
      default:
        geo = new THREE.BoxGeometry(1, 1, 1);
        break;
    }

    const mat = makeMat(
      parseHexColor(part.color, 0x94a3b8),
      clampNum(part.roughness ?? 0.45, 0.05, 1),
      clampNum(part.metalness ?? 0.15, 0, 1),
      part.emissive
        ? { emissive: parseHexColor(part.emissive, 0x000000), emissiveIntensity: 0.9 }
        : undefined
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(
      clampNum(part.pos?.[0] ?? 0, -0.45, 0.45),
      clampNum(part.pos?.[1] ?? 0, -0.45, 0.45),
      clampNum(part.pos?.[2] ?? 0, -0.45, 0.45)
    );
    if (part.rot) {
      mesh.rotation.set(
        clampNum(part.rot[0] ?? 0, -Math.PI, Math.PI),
        clampNum(part.rot[1] ?? 0, -Math.PI, Math.PI),
        clampNum(part.rot[2] ?? 0, -Math.PI, Math.PI)
      );
    }
    mesh.castShadow = true;
    g.add(mesh);
  }

  if (blueprint.hasSteam) {
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), steamMat);
      puff.position.set(Math.sin(i * 1.7) * 0.04, 0.12 + i * 0.055, Math.cos(i * 1.3) * 0.03);
      g.add(puff);
      puffs.push(puff);
    }
    g.userData.steamPuffs = puffs;
  }

  g.position.set(
    blueprint.attachTo === 'both-hands' ? 0.12 : 0,
    -0.02,
    0.09
  );
  return g;
}

export function createDynamicPropRig(
  rightHandGroup: THREE.Group,
  leftHandGroup: THREE.Group
): DynamicPropRig {
  const props: Partial<Record<DynamicPropType, THREE.Group>> = {
    'cooking-pot': buildCookingPot(),
    kettle: buildKettle(),
    'flower-bouquet': buildFlowerBouquet(),
    'gift-box': buildGiftBox(),
    'money-bag': buildMoneyBag(),
    'water-bucket': buildWaterBucket(),
    umbrella: buildUmbrella(),
    lantern: buildLantern(),
    'medicine-bottle': buildMedicineBottle(),
    letter: buildLetter(),
    guitar: buildGuitar(),
    'fishing-rod': buildFishingRod(),
    trophy: buildTrophy(),
    axe: buildAxe(),
    flashlight: buildFlashlight(),
    ball: buildBall(),
  };

  for (const [key, grp] of Object.entries(props)) {
    if (!grp) continue;
    grp.visible = false;
    grp.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
      }
    });
    if (key === 'water-bucket' || key === 'ball' || key === 'cooking-pot') {
      leftHandGroup.add(grp);
    } else {
      rightHandGroup.add(grp);
    }
  }

  let customPropKey = '';
  let customPropGroup: THREE.Group | null = null;
  let customPropParent: THREE.Group | null = null;

  const animateSteam = (grp: THREE.Group, t: number, baseY: number) => {
    const puffs = grp.userData.steamPuffs as THREE.Mesh[] | undefined;
    if (!puffs || puffs.length === 0) return;
    puffs.forEach((puff, idx) => {
      const cycle = (t * 0.55 + idx * 0.24) % 1;
      puff.position.y = baseY + cycle * 0.28;
      puff.position.x = Math.sin(t * 2.1 + idx * 1.9) * 0.045;
      const scale = 0.55 + Math.sin(cycle * Math.PI) * 0.95;
      puff.scale.setScalar(scale);
    });
  };

  return {
    props,
    hideAll() {
      for (const grp of Object.values(props)) {
        if (grp) grp.visible = false;
      }
      if (customPropGroup) {
        customPropGroup.visible = false;
      }
    },
    showProp(prop: DynamicPropType, t: number) {
      const grp = props[prop];
      if (!grp) return;
      grp.visible = true;
      if (prop === 'lantern') {
        grp.rotation.z = Math.sin(t * 2.4) * 0.08;
      } else if (prop === 'trophy') {
        grp.rotation.y = Math.sin(t * 2.0) * 0.25;
      } else if (prop === 'ball') {
        grp.rotation.x = t * 1.4;
      } else if (prop === 'cooking-pot') {
        animateSteam(grp, t, 0.13);
      } else if (prop === 'kettle') {
        animateSteam(grp, t, 0.03);
      }
    },
    showCustomProp(blueprint: CustomPropBlueprint | undefined, t: number) {
      if (!blueprint || !Array.isArray(blueprint.parts) || blueprint.parts.length === 0) {
        if (customPropGroup) customPropGroup.visible = false;
        return;
      }
      const nextKey = JSON.stringify(blueprint);
      if (nextKey !== customPropKey || !customPropGroup) {
        if (customPropGroup && customPropParent) {
          customPropParent.remove(customPropGroup);
          disposeGroupTree(customPropGroup);
        }
        customPropGroup = buildCustomPropGroup(blueprint);
        customPropParent =
          blueprint.attachTo === 'left-hand' || blueprint.attachTo === 'both-hands'
            ? leftHandGroup
            : rightHandGroup;
        customPropParent.add(customPropGroup);
        customPropKey = nextKey;
      }
      customPropGroup.visible = true;
      animateSteam(customPropGroup, t, 0.12);
    },
    dispose() {
      if (customPropGroup && customPropParent) {
        customPropParent.remove(customPropGroup);
        disposeGroupTree(customPropGroup);
        customPropGroup = null;
        customPropParent = null;
        customPropKey = '';
      }
    },
  };
}

export function createCartoonVfxRig(
  headGroup: THREE.Group,
  rootGroup: THREE.Group
): CartoonVfxRig {
  const effects: Partial<Record<CartoonVfxType, THREE.Group>> = {};

  // 1. Anger mark (red pulsing cartoon cross-vein near forehead)
  const anger = new THREE.Group();
  const redEm = makeMat(0xef4444, 0.25, 0.05, { emissive: 0xdc2626, emissiveIntensity: 0.9 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 10, Math.PI * 0.55), redEm);
    arc.position.set(Math.cos(a) * 0.042, Math.sin(a) * 0.042, 0);
    arc.rotation.z = a + Math.PI * 0.72;
    anger.add(arc);
  }
  anger.position.set(0.22, 0.34, 0.14);
  headGroup.add(anger);
  effects['anger-mark'] = anger;

  // 2. Sweat drop (glossy cyan cartoon teardrop)
  const sweat = new THREE.Group();
  const cyanMat = makeMat(0x38bdf8, 0.1, 0.05, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.92,
  });
  const sDrop = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), cyanMat);
  const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 10), cyanMat);
  sTip.position.y = 0.036;
  sweat.add(sDrop, sTip);
  sweat.position.set(-0.23, 0.28, 0.12);
  headGroup.add(sweat);
  effects['sweat-drop'] = sweat;

  // 3. Sparkles (5 orbiting golden 3D star diamonds)
  const sparkles = new THREE.Group();
  const goldStarMat = makeMat(0xfef08a, 0.15, 0.6, { emissive: 0xf59e0b, emissiveIntensity: 1.3 });
  for (let i = 0; i < 5; i++) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), goldStarMat);
    const a = (i / 5) * Math.PI * 2;
    star.position.set(Math.cos(a) * 0.32, 0.38 + (i % 2) * 0.1, Math.sin(a) * 0.22);
    sparkles.add(star);
  }
  headGroup.add(sparkles);
  effects.sparkles = sparkles;

  // 4. Question mark (?)
  const question = new THREE.Group();
  const qMat = makeMat(0xfbbf24, 0.2, 0.3, { emissive: 0xd97706, emissiveIntensity: 0.85 });
  const qHook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 14, Math.PI * 1.35), qMat);
  qHook.rotation.z = -0.3;
  qHook.position.y = 0.08;
  const qStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.045, 8), qMat);
  qStem.position.y = 0.02;
  const qDot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), qMat);
  qDot.position.y = -0.028;
  question.add(qHook, qStem, qDot);
  question.position.set(0.24, 0.44, 0.06);
  headGroup.add(question);
  effects['question-mark'] = question;

  // 5. Exclamation mark (!)
  const excl = new THREE.Group();
  const eMat = makeMat(0xf43f5e, 0.2, 0.2, { emissive: 0xe11d48, emissiveIntensity: 1.0 });
  const eBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.013, 0.12, 10), eMat);
  eBar.position.y = 0.07;
  const eDot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), eMat);
  eDot.position.y = -0.02;
  excl.add(eBar, eDot);
  excl.position.set(0.24, 0.44, 0.06);
  headGroup.add(excl);
  effects.exclamation = excl;

  // 6. Music notes
  const music = new THREE.Group();
  const noteColors = [0x38bdf8, 0xf472b6, 0xfbbf24];
  for (let i = 0; i < 3; i++) {
    const nGrp = new THREE.Group();
    const nMat = makeMat(noteColors[i], 0.25, 0.15, { emissive: noteColors[i], emissiveIntensity: 0.6 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), nMat);
    head.scale.set(1.2, 0.9, 0.7);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.095, 6), nMat);
    stem.position.set(0.022, 0.045, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.008), nMat);
    flag.position.set(0.04, 0.085, 0);
    nGrp.add(head, stem, flag);
    nGrp.position.set((i - 1) * 0.22, 0.42 + (i % 2) * 0.08, 0.06);
    music.add(nGrp);
  }
  headGroup.add(music);
  effects['music-notes'] = music;

  // 7. Magic Aura (swirling glowing arcane rings around actor)
  const aura = new THREE.Group();
  const auraMat = makeMat(0x818cf8, 0.15, 0.2, {
    emissive: 0x6366f1,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.65,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.016, 8, 28), auraMat);
  ring1.rotation.x = Math.PI / 2;
  ring1.position.y = 0.2;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 8, 24), auraMat);
  ring2.rotation.x = Math.PI / 2 + 0.3;
  ring2.position.y = 0.95;
  aura.add(ring1, ring2);
  rootGroup.add(aura);
  effects['magic-aura'] = aura;

  // 8. Fire Sparks (rising glowing orange-gold battle embers)
  const sparks = new THREE.Group();
  const fireMat = makeMat(0xfb923c, 0.2, 0.1, { emissive: 0xea580c, emissiveIntensity: 1.8 });
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), fireMat);
    const a = (i / 8) * Math.PI * 2;
    sp.position.set(Math.cos(a) * 0.48, 0.4 + (i % 4) * 0.28, Math.sin(a) * 0.42);
    sparks.add(sp);
  }
  rootGroup.add(sparks);
  effects['fire-sparks'] = sparks;

  for (const grp of Object.values(effects)) {
    if (grp) grp.visible = false;
  }

  return {
    effects,
    hideAll() {
      for (const grp of Object.values(effects)) {
        if (grp) grp.visible = false;
      }
    },
    update(vfx: CartoonVfxType, t: number) {
      const grp = effects[vfx];
      if (!grp) return;
      grp.visible = true;
      if (vfx === 'anger-mark') {
        const s = 0.9 + Math.abs(Math.sin(t * 7.5)) * 0.32;
        grp.scale.setScalar(s);
      } else if (vfx === 'sweat-drop') {
        grp.position.y = 0.3 - ((t * 0.12) % 0.12);
      } else if (vfx === 'sparkles') {
        grp.rotation.y = t * 1.8;
        grp.children.forEach((c, idx) => {
          const s = 0.75 + 0.45 * Math.sin(t * 5 + idx * 1.3);
          c.scale.setScalar(s);
        });
      } else if (vfx === 'question-mark' || vfx === 'exclamation') {
        grp.position.y = 0.45 + Math.sin(t * 4.5) * 0.04;
        grp.rotation.y = Math.sin(t * 2.2) * 0.25;
      } else if (vfx === 'music-notes') {
        grp.children.forEach((c, idx) => {
          c.position.y = 0.42 + ((t * 0.25 + idx * 0.33) % 0.35);
          c.rotation.z = Math.sin(t * 3.5 + idx) * 0.2;
        });
      } else if (vfx === 'magic-aura') {
        grp.rotation.y = t * 1.6;
        grp.children[1].rotation.z = t * 1.2;
      } else if (vfx === 'fire-sparks') {
        grp.rotation.y = t * 1.4;
        grp.children.forEach((c, idx) => {
          c.position.y = 0.25 + ((t * 0.85 + idx * 0.22) % 1.45);
        });
      }
    },
  };
}

export function createWeatherSystem(scene: THREE.Scene): SceneWeatherSystem {
  const group = new THREE.Group();
  group.name = 'WeatherSystem';
  scene.add(group);

  // 1. Rain streaks (instanced thin translucent lines)
  const rainCount = 240;
  const rainGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.36, 4);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xcbe4ff,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.visible = false;
  rainMesh.frustumCulled = false;
  group.add(rainMesh);

  // 2. Falling pink/white flower petals
  const petalCount = 85;
  const petalGeo = new THREE.CircleGeometry(0.042, 6);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xf9a8d4,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petalMesh.visible = false;
  petalMesh.frustumCulled = false;
  group.add(petalMesh);

  // 3. Glowing golden fireflies
  const fireflyCount = 64;
  const fireflyGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const fireflyMesh = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflyMesh.visible = false;
  fireflyMesh.frustumCulled = false;
  group.add(fireflyMesh);

  // 4. Falling snow
  const snowCount = 160;
  const snowGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const snowMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  snowMesh.visible = false;
  snowMesh.frustumCulled = false;
  group.add(snowMesh);

  const dummy = new THREE.Object3D();

  return {
    group,
    update(weather: WeatherFxType, globalTime: number) {
      rainMesh.visible = weather === 'rain';
      petalMesh.visible = weather === 'petals';
      fireflyMesh.visible = weather === 'fireflies';
      snowMesh.visible = weather === 'snow';

      if (weather === 'rain') {
        for (let i = 0; i < rainCount; i++) {
          const seed = i * 1.6180339;
          const x = (((seed * 7.3) % 10) - 5) * 1.05;
          const z = (((seed * 4.7) % 8) - 4.5);
          const y = 5.5 - (((globalTime * 7.8 + seed * 3.1) % 6.2));
          dummy.position.set(x - y * 0.08, y, z);
          dummy.rotation.set(0, 0, -0.14);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      } else if (weather === 'petals') {
        for (let i = 0; i < petalCount; i++) {
          const seed = i * 2.317;
          const x = (((seed * 5.9 + globalTime * 0.38) % 9) - 4.5) + Math.sin(globalTime * 1.6 + i) * 0.35;
          const z = ((seed * 3.7) % 6) - 3.2;
          const y = 4.6 - ((globalTime * 0.72 + seed * 2.1) % 4.8);
          dummy.position.set(x, y, z);
          dummy.rotation.set(globalTime * 1.4 + i, globalTime * 1.9 + i, Math.sin(globalTime + i));
          dummy.scale.set(1.2, 0.7, 1);
          dummy.updateMatrix();
          petalMesh.setMatrixAt(i, dummy.matrix);
        }
        petalMesh.instanceMatrix.needsUpdate = true;
      } else if (weather === 'fireflies') {
        for (let i = 0; i < fireflyCount; i++) {
          const seed = i * 3.14159;
          const x = Math.sin(globalTime * 0.45 + seed * 2.1) * 3.8;
          const y = 0.45 + Math.abs(Math.sin(globalTime * 0.7 + seed)) * 2.4;
          const z = Math.cos(globalTime * 0.38 + seed * 1.7) * 2.6 - 0.6;
          const pulse = 0.55 + 0.65 * Math.abs(Math.sin(globalTime * 2.8 + i));
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(pulse);
          dummy.updateMatrix();
          fireflyMesh.setMatrixAt(i, dummy.matrix);
        }
        fireflyMesh.instanceMatrix.needsUpdate = true;
      } else if (weather === 'snow') {
        for (let i = 0; i < snowCount; i++) {
          const seed = i * 1.917;
          const x = (((seed * 6.3) % 10) - 5) + Math.sin(globalTime * 1.1 + i) * 0.32;
          const z = ((seed * 4.1) % 7) - 3.5;
          const y = 5.0 - ((globalTime * 0.95 + seed * 2.5) % 5.2);
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.75 + (i % 3) * 0.25);
          dummy.updateMatrix();
          snowMesh.setMatrixAt(i, dummy.matrix);
        }
        snowMesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      rainGeo.dispose();
      rainMat.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      fireflyGeo.dispose();
      fireflyMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      scene.remove(group);
    },
  };
}
