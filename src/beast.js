import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { BEAST_SKILLS, BEAST_STATS, CHAMPION, TOWER } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stdMat } from './modelParts.js';
import { slab, burst, part as meld, joint, useBulk, clearBody, finishBody, clothPanel, swayCloth, ribbon } from './blockBody.js';
import { lineHazard, shapeHazard } from './hazards.js';

// ========================================================
// TƯỚNG 7: VẠN THÚ · NGỰ LINH PHÁP SƯ (gọi linh thú, ý tưởng người dùng, 2500 máu)
//  Đánh thường - Linh Vũ        : phóng lông vũ tầm xa
//  Z - Kim Bằng Kích            : đại bàng lao thẳng từ sau lưng ra trước, sát thương diện rộng
//                                 + TÊ LIỆT (vẫn đi được, không đánh / không dùng chiêu)
//  X - Lang Nha Táp             : sói lao từ sau lưng lên táp, hất kẻ địch văng ra xa
//  C - Tam Đầu Long Diễm        : 3 đầu hydra trồi lên sau lưng, phóng tia quét từ trái sang phải
//  Nội tại Thú Hồn              : đánh trúng tướng địch thì người đen dần (3 bậc), bậc 3: x1.5 sát thương
// Thú chỉ hiện ra trong lúc tung chiêu rồi tan. Hiệu ứng KHÔNG gắn đèn (tránh khựng hình).
// ========================================================

// Phe Xanh: áo nâu rêu viền tím; phe Đỏ: áo nâu đỏ viền cam. Lông thú trắng xám.
const BEAST_PALETTES = {
  blue: { torso: 0x4a3f5c, legs: 0x2a2433, accent: 0xb98cff, accentEmissive: 0x3d1f6e, skin: 0xf5cd30, fur: 0xd9d4cc },
  red: { torso: 0x5c3a32, legs: 0x33211c, accent: 0xff9a4a, accentEmissive: 0x6e3510, skin: 0xf5cd30, fur: 0xd9d0c4 }
};

const EAGLE_GOLD = 0xffc94a;
const WOLF_BLUE = 0x9fd8ff;
const HYDRA_GREEN = 0x6dff9a;
const BEAM_CORE = 0xeaffe0;
const DARK = new THREE.Color(0x0b0710);

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 40);
const featherGeo = new THREE.OctahedronGeometry(1, 0);
const SHARED = new Set([boxGeo, ringGeo, featherGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

function solidMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}

function part(parent, mat, w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function disposeTree(obj) {
  const mats = new Set();
  obj.traverse(o => {
    if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose();
    if (o.material) mats.add(o.material);
  });
  for (const m of mats) m.dispose();
}

// Góc lệch a - b đưa về (-PI, PI]
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

// ---------- THÂN GHÉP KHỐI (20/12/2026) ----------
// Pháp sư bộ tộc mang dấu 3 linh thú: mũ trùm da đầu sói & áo choàng lông, vai lông vũ đại bàng, vai vảy hydra.
// Thân & tay chân là khối tổng (tấm vát xoay chồng), váy & lông thú là khối ngang xếp tầng. Không mặt.
const SHAMAN = {
  stand: { thigh: [-0.3, 0.2], knee: [0.4, 0.26], pitch: 0.02, armOut: 0.12, elbow: [-0.5, -0.75], spread: 0.12 },
  run: { base: -0.22, swing: 0.7, knee: 1.35, pitch: 0.12, roll: 0, elbow: -1.0, spread: 0.02, bob: 0.1 },
  cast: 0.18
};
const LEG = { thigh: 1.4, shin: 1.4, foot: 0.28, hipY: -0.25 };
const HAND = 0.82; // khuỷu tới bàn tay

// Vòng lông thú: n túm nhọn xoè quanh trục đứng, gốc ở bán kính r, dài h, chĩa ra góc tilt
function tufts(n, r, y, w, h, tilt, flat = 0.82) {
  return Array.from({ length: n }, (_, i) =>
    slab(w, w * 0.45, h * (i % 2 ? 0.86 : 1), { k: 0.22, kt: 0.4 }).rotateX(-tilt).translate(0, y - (i % 2) * 0.02, r).rotateY((i / n) * Math.PI * 2).scale(1, 1, flat));
}

function buildFeraBody(c) {
  const P = c.palette;
  const top = c.torso.material, skin = c.leftArm.children[0].material;
  const robe = stdMat(c, P.torso, { roughness: 0.85, side: THREE.DoubleSide });
  const fur = stdMat(c, P.fur, { roughness: 0.95 });
  const pelt = stdMat(c, 0x6e6470, { roughness: 0.95 });          // da sói xám sẫm
  const leather = stdMat(c, 0x6b4630, { roughness: 0.85 });
  const accent = stdMat(c, P.accent, { emissive: P.accentEmissive, roughness: 0.4 });
  const wood = stdMat(c, 0x7a5434, { roughness: 0.8 });
  const bone = stdMat(c, 0xf1ead8, { roughness: 0.6 });
  const gold = stdMat(c, EAGLE_GOLD, { roughness: 0.55 });
  const scale = stdMat(c, 0x3f7d5c, { roughness: 0.4, metalness: 0.25 });
  const nose = stdMat(c, 0x1c171c, { roughness: 0.5 });
  const tan = 0xd9a06f;
  c.head.material.color.setHex(tan);
  skin.color.setHex(tan);
  Object.assign(top, { roughness: 0.85, metalness: 0 });
  clearBody(c);

  // THÂN: khối tổng; áo chéo, dây da, vòng cổ nanh thú
  useBulk({ x: 1, z: 0.82 });
  c.torso.geometry = mergeGeometries([
    ...burst(4, 1.42, 0.5, 1.68, { k: 0.58, top: 1.5 }),
    ...burst(4, 0.78, 0.32, 0.36, { k: 1.3, top: -0.04 })
  ]);
  const chest = joint(c.torso, 0, 0.85, 0.5);
  chest.rotation.x = 0.14;
  useBulk({ x: 1, z: 1 });
  for (const s of [1, -1]) {
    const flap = joint(chest, s * 0.16, 0.05, s * 0.02 - 0.03);
    flap.rotation.z = -s * 0.36;
    meld(flap, s > 0 ? robe : leather, [slab(0.54, 0.16, 1.05, { k: 0.8, top: 0.5 })]);
    if (s > 0) meld(flap, accent, [slab(0.08, 0.19, 1.04, { top: 0.49, x: -0.25 })]);
  }
  meld(chest, bone, [-2, -1, 0, 1, 2].map((i) => slab(0.11, 0.09, 0.34 - Math.abs(i) * 0.05, { k: 0.2, kt: 0.4 }).rotateZ(i * 0.12).translate(i * 0.17, 0.3 + Math.abs(i) * 0.07, 0.16)));

  // KHĂN LÔNG 2 tầng quanh vai
  meld(c.torso, pelt, tufts(16, 0.56, 1.62, 0.42, 0.62, 0.75));
  meld(c.torso, fur, [...tufts(14, 0.4, 1.78, 0.4, 0.52, 0.85), ...burst(4, 0.9, 0.38, 0.22, { k: 1.1, top: 1.84 })]);

  // VÁY: tầng da viền lông, tầng vải viền màu phe, rồi 4 tà dài
  c.skirtTiers = [[0.98, 0.04, 0.5, 1.42, leather], [1.2, -0.34, 0.72, 1.45, robe]].map(([w, y, h, k, mat], i) => {
    const g = joint(c.torso, 0, y);
    useBulk({ x: 1.02, z: 0.92 });
    meld(g, mat, burst(4, w, w * 0.414, h, { k, kt: k }));
    if (i) meld(g, accent, burst(4, w * k * 1.01, w * k * 0.418, 0.09, { k: 1.03, kt: 1.03, top: -h + 0.07 }));
    useBulk({ x: 1, z: 1 });
    if (!i) meld(g, fur, tufts(14, w * k * 0.46, -h + 0.14, 0.36, 0.34, 0.42, 0.92));
    return g;
  });
  c.cloth = [clothPanel(c, 0, 0.42, 0.44, 1.15, robe, accent, 2, true), clothPanel(c, Math.PI, 0.42, 0.6, 1.15, robe, accent, 2, true),
    ...[-1, 1].map((s, i) => clothPanel(c, s * 1.5, 0.42, 0.5, 1.0, leather, accent, i, true))];
  // Đai: dải màu phe + 3 ngọc Thú Hồn (sáng dần theo bậc)
  useBulk({ x: 1, z: 0.9 });
  meld(c.torso, leather, burst(4, 0.98, 0.41, 0.3, { top: 0.22 }));
  meld(c.torso, accent, burst(4, 1.02, 0.425, 0.08, { top: 0.1 }));
  useBulk({ x: 1, z: 1 });
  c.gemLit = new THREE.MeshBasicMaterial({ color: P.accent });
  c.gemOff = stdMat(c, 0x2a2430, { roughness: 0.3 });
  c.gemLit.userData.soul = c.gemOff.userData.soul = true; // không tối đi theo người
  c.materials.push(c.gemLit);
  c.soulGems = [-1, 0, 1].map((s) => {
    const z = 0.5 - Math.abs(s) * 0.06;
    meld(c.torso, bone, [slab(0.25, 0.1, 0.25, { top: 0.125 }).rotateZ(Math.PI / 4).translate(s * 0.27, 0.06, z)]);
    const g = meld(c.torso, c.gemOff, [slab(0.17, 0.1, 0.17, { top: 0.085 }).rotateZ(Math.PI / 4)]);
    g.position.set(s * 0.27, 0.06, z + 0.04);
    return g;
  });

  // ÁO CHOÀNG DA SÓI sau lưng: 4 khúc, mép túm lông
  c.peltCape = ribbon(c.torso, pelt, 0, 1.45, -0.56, 1.05, 0.62, 4);
  c.peltCape.forEach((g, i) => {
    const w = 1.05 * (1 + i * 0.14);
    meld(g, pelt, [-1, 1].flatMap((s) => [0.1, 0.4].map((y) => slab(0.3, 0.1, 0.42, { k: 0.2 }).rotateZ(s * 0.6).translate(s * w * 0.5, -y, 0))));
    meld(g, fur, [slab(w * 0.22, 0.12, 0.66, { k: 1.1, z: -0.03 })]); // sọc lông sáng giữa lưng
    if (i === 3) meld(g, pelt, [-2, -1, 0, 1, 2].map((s) => slab(0.36, 0.1, 0.46, { k: 0.2, top: -0.56, x: s * 0.27 })));
  });

  // ĐẦU: mũ trùm nguyên da đầu sói (mõm nhô trước trán, nanh, 2 tai), bờm rủ 2 bên má
  c.head.scale.setScalar(0.56);
  c.head.position.set(0, 2.2, 0.06);
  const H = c.head;
  meld(H, pelt, [
    slab(1.1, 1.2, 0.46, { k: 1.36, kt: 1.28, top: 1.06, z: -0.04 }),
    slab(1.5, 0.42, 1.5, { k: 0.86, top: 0.64, z: -0.58 }),
    ...[-1, 1].map((s) => slab(0.26, 1.35, 1.15, { k: 0.6, kt: 0.66, top: 0.64, x: s * 0.68, z: -0.02 })),
    slab(0.98, 0.46, 0.86, { k: 0.56, kt: 0.62 }).rotateX(-1.36).translate(0, 0.86, 0.36),                    // mõm
    ...[-1, 1].map((s) => slab(0.4, 0.2, 0.5, { k: 0.4 }).rotateX(-1.1).rotateZ(s * 0.3).translate(s * 0.3, 1.06, 0.3)) // gò mày
  ]);
  meld(H, nose, [slab(0.32, 0.2, 0.2, { k: 0.7, top: 0.82, z: 1.2 })]);
  meld(H, bone, [[0.2, 1.06, 0.34], [0.31, 0.84, 0.24], [0.38, 0.66, 0.2]].flatMap(([x, z, h]) => [-1, 1].map((s) => slab(0.11, 0.11, h, { k: 0.15, kt: 0.15, top: 0.64, x: s * x, z }))));
  for (const s of [-1, 1]) {
    const ear = joint(H, s * 0.44, 0.92, -0.16);
    ear.rotation.set(-0.15, -s * 0.2, -s * 0.22);
    meld(ear, pelt, [slab(0.07, 0.07, 0.72, { k: 6.4, kt: 2.6, top: 0.72 })]);
    meld(ear, accent, [slab(0.04, 0.05, 0.44, { k: 6, top: 0.5, z: 0.08 })]);
    meld(H, fur, [slab(0.34, 0.3, 0.95, { k: 0.2, kt: 0.4, top: 0.4, x: s * 0.72, z: 0.46 }), slab(0.3, 0.3, 0.8, { k: 0.2, kt: 0.4, top: 0.36, x: s * 0.82, z: 0.12 })]);
  }
  meld(H, fur, [0, 1, 2, 3].map((i) => slab(0.34, 0.2, 0.62, { k: 0.2 }).rotateX(0.95 + i * 0.12).translate(0, 1.06 - i * 0.3, -0.3 - i * 0.13))); // bờm sống lưng

  const elbows = [], feet = [];
  [['left', -1], ['right', 1]].forEach(([n, s]) => {
    // TAY: tay áo loe ngang khuỷu viền lông, cẳng tay quấn da, vòng xương
    const sh = c[n + 'Shoulder'], arm = c[n + 'Arm'];
    sh.position.set(s * 0.9, 1.22, 0);
    useBulk({ x: 1, z: 1.1 });
    arm.geometry = mergeGeometries([
      slab(0.46, 0.5, 0.5, { top: 0.22, x: -s * 0.14 }),
      ...burst(4, 0.48, 0.2, 1.0, { k: 1.35, kt: 1.35, top: 0.14 })
    ]);
    useBulk({ x: 1, z: 1 });
    meld(sh, accent, burst(4, 0.66, 0.275, 0.08, { top: -0.72 }));
    meld(sh, fur, tufts(9, 0.22, -0.74, 0.26, 0.3, 0.25, 1));
    const el = joint(arm, 0, -0.94);
    meld(el, leather, burst(4, 0.38, 0.16, 0.72, { k: 0.86, kt: 0.86, top: 0.1 }));
    meld(el, bone, [...burst(4, 0.42, 0.175, 0.07, { top: -0.3 }), ...burst(4, 0.41, 0.17, 0.07, { top: -0.48 })]);
    meld(el, skin, [slab(0.36, 0.4, 0.34, { k: 0.85, kt: 0.85, top: -0.62 })]);
    elbows.push(el);

    // CHÂN: quần vải, ống quấn da, ủng lông có vuốt
    const hip = c[n + 'Hip'], knee = c[n + 'Knee'];
    hip.position.set(s * 0.32, LEG.hipY, 0);
    c[n + 'Thigh'].geometry = mergeGeometries(burst(4, 0.56, 0.23, LEG.thigh - 0.1, { k: 0.86, kt: 0.86, top: -0.16 }));
    knee.position.set(0, -LEG.thigh, 0);
    c[n + 'Shin'].geometry = mergeGeometries(burst(4, 0.48, 0.2, 0.6, { k: 0.9, kt: 0.9, top: 0.1 }));
    meld(knee, leather, burst(4, 0.5, 0.21, LEG.shin - 0.3, { k: 0.84, kt: 0.84, top: -0.3 }));
    meld(knee, fur, tufts(9, 0.16, -0.22, 0.28, 0.42, 0.3, 1));
    meld(knee, accent, burst(4, 0.49, 0.205, 0.07, { top: -0.95 }));
    const foot = joint(knee, 0, -LEG.shin);
    meld(foot, leather, [slab(0.42, 0.5, 0.36, { k: 1.1, kt: 1.15, top: 0.08 }), slab(0.4, 0.46, 0.2, { k: 1.12, top: -0.08, z: 0.38 })]);
    meld(foot, bone, [-1, 0, 1].map((q) => slab(0.08, 0.2, 0.12, { kt: 1.2, top: -0.14, x: q * 0.14, z: 0.66 })));
    feet.push(foot);
  });

  // VAI ĐẠI BÀNG (trái): lông vũ xoè ra ngoài, xen kẽ vàng & kem
  for (let i = 0; i < 7; i++) {
    const f = joint(c.leftShoulder, -0.12, 0.3 - (i % 2) * 0.1, 0);
    f.rotation.set(0, (i - 3) * 0.3, -1.12 + (i % 2) * 0.22);
    meld(f, i % 2 ? fur : gold, [slab(0.07, 0.26, 0.62, { kt: 1.2 }), slab(0.06, 0.31, 0.3, { kt: 0.15, top: -0.6 })]);
    meld(f, bone, [slab(0.1, 0.04, 0.8)]);
  }
  // VAI HYDRA (phải): 3 lớp vảy xếp tầng, gai xương
  for (let i = 0; i < 3; i++) {
    const g = joint(c.rightShoulder, 0.02 + i * 0.1, 0.36 - i * 0.16, 0);
    g.rotation.z = 0.3 + i * 0.22;
    meld(g, scale, [-1, 0, 1].map((q) => slab(0.5, 0.3, 0.14, { k: 1.1, kt: 0.7, x: 0.08, z: q * 0.25 })));
    meld(g, bone, [slab(0.04, 0.06, 0.3, { k: 4, kt: 3, top: 0.26, x: 0.16 })]);
  }

  // GẬY: thân gỗ vặn, 3 vuốt cong ôm ngọc linh hồn, lông vũ buộc dưới đầu gậy. Tay nắm ở gốc toạ độ.
  c.staff = joint(elbows[1], 0, -HAND);
  meld(c.staff, wood, Array.from({ length: 7 }, (_, i) => slab(0.17, 0.17, 0.66, { k: i === 6 ? 0.5 : 0.92, kt: i === 6 ? 0.5 : 0.92, top: 1.85 - i * 0.62, rot: i * 0.5, x: (i % 2 ? 1 : -1) * 0.025 })));
  meld(c.staff, leather, burst(2, 0.23, 0.23, 0.5, { top: 0.25 }));
  meld(c.staff, accent, [1.5, 0.42, -0.4].flatMap((y) => burst(2, 0.25, 0.25, 0.08, { top: y })));
  for (let i = 0; i < 3; i++) {
    const a = joint(c.staff, 0, 1.78);
    a.rotation.y = (i / 3) * Math.PI * 2;
    meld(a, wood, [slab(0.14, 0.16, 0.42, { k: 0.9, top: 0.4 }).rotateX(0.75)]);
    meld(a, bone, [slab(0.11, 0.13, 0.44, { k: 1.2, top: 0.42 }).translate(0, 0.28, 0.3), slab(0.03, 0.04, 0.36, { k: 3.6, kt: 3.2, top: 0.34 }).rotateX(-0.62).translate(0, 0.68, 0.3)]);
  }
  for (const [q, h] of [[-1, 0.62], [1, 0.78]]) {
    const f = joint(c.staff, q * 0.1, 1.46);
    f.rotation.z = q * 0.22;
    meld(f, q > 0 ? gold : fur, [slab(0.16, 0.04, h * 0.7, { k: 1.3 }), slab(0.21, 0.04, h * 0.35, { k: 0.15, top: -h * 0.68 })]);
  }
  c.staffGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), c.gemLit);
  c.staffGem.position.y = 2.32;
  c.staff.add(c.staffGem);

  finishBody(c, { elbows, feet, dim: LEG, style: SHAMAN });
  c.blockBody.chest = chest; // skin gắn đồ lên mặt ngực
}

const _v = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const DOWN = new THREE.Vector3(0, -1, 0);

export class BeastMage extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Fera',
      ...opts,
      kit: BEAST_SKILLS,
      stats: BEAST_STATS,
      championId: 'beast',
      palette: BEAST_PALETTES[team] || BEAST_PALETTES.blue
    });

    this.feathers = [];     // lông vũ đang bay (đánh thường)
    this.eagles = [];       // đại bàng đang bay (Z)
    this.wolves = [];       // sói đang chạy (X)
    this.hydra = null;      // tia hydra đang phóng (C)
    this.effects = [];      // hiệu ứng tạm: { timer, duration, tick(k), dispose() }
    this.soulStacks = 0;    // nội tại Thú Hồn
    this.soulTimer = 0;
    this.baseColors = null; // màu gốc của vật liệu (để làm tối người theo bậc Thú Hồn)
    this.darkLevel = -1;
  }

  // ---------- MÔ HÌNH: thân ghép khối + gậy ngọc linh hồn ----------
  buildModel() {
    super.buildModel();
    buildFeraBody(this);

    // Hắc khí bao quanh người khi Thú Hồn đủ bậc
    this.aura = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), solidMat(0x1a0d26, 0));
    this.aura.position.y = 3.0;
    this.aura.scale.setScalar(2.8);
    this.aura.visible = false;
    this.group.add(this.aura);
  }

  // ---------- NỘI TẠI: THÚ HỒN ----------
  get isFullSoul() {
    return this.soulStacks >= BEAST_SKILLS.PASSIVE.maxStacks;
  }

  get damageMultiplier() {
    return this.isFullSoul ? BEAST_SKILLS.PASSIVE.fullMultiplier : 1;
  }

  // Số bậc Thú Hồn hiện ở góc ô chiêu C
  get stackCount() {
    return this.soulStacks;
  }

  get stackSlot() {
    return 'C';
  }

  // Trúng tướng địch (hoặc hình nhân luyện tập): +1 bậc, làm mới thời gian
  onHitEnemy(target) {
    if (this.isPuppet || !target || !(target.isChampion || target.isDummy)) return;
    const P = BEAST_SKILLS.PASSIVE;
    this.soulStacks = Math.min(P.maxStacks, this.soulStacks + 1);
    this.soulTimer = P.duration;
  }

  // Gây sát thương có tính nội tại; trả về lượng máu thực sự trừ được
  strike(target, base, kind) {
    const actual = target.takeDamage(Math.round(base * this.damageMultiplier), kind, this);
    this.onHitEnemy(target);
    return actual;
  }

  // Người tối dần theo bậc (đổi màu vật liệu - không biên dịch lại shader)
  updateDarken() {
    if (!this.baseColors) this.baseColors = this.materials.map(m => m.color ? m.color.clone() : null);
    const level = this.isDead ? 0 : this.soulStacks;
    if (level === this.darkLevel) return;
    this.darkLevel = level;
    const k = level * BEAST_SKILLS.PASSIVE.darkenPerStack;
    this.materials.forEach((m, i) => {
      const base = this.baseColors[i];
      if (base && m.color && !m.userData.soul) m.color.copy(base).lerp(DARK, k);
    });
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castEagle(aimPoint, vfx, camera);
    if (key === 'X') return this.castWolf(aimPoint, vfx, camera);
    if (key === 'C') return this.castHydra(aimPoint, vfx, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  get isBusy() {
    return super.isBusy || !!this.hydra;
  }

  // Bị khống chế: tắt tia hydra đang phóng
  cancelActions() {
    super.cancelActions();
    if (this.hydra) this.cancelHydra();
  }

  die(killer = null) {
    super.die(killer);
    if (this.hydra) this.cancelHydra();
    this.soulStacks = 0;
    this.soulTimer = 0;
  }

  respawn() {
    super.respawn();
    this.soulStacks = 0;
    this.soulTimer = 0;
  }

  // ---------- ĐÁNH THƯỜNG: LINH VŨ ----------
  // Bay thẳng theo hướng nhìn, trúng kẻ địch đầu tiên (kể cả trụ). Hỗ trợ ngắm như Pháp Sư.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = BEAST_SKILLS.M1;

    const dir = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    let best = null;
    let bestAngle = cfg.aimAssist;
    for (const t of this.getAttackTargets(targets)) {
      if (this.world && !this.world.canSee(this.team, t)) continue;
      const to = new THREE.Vector3(t.position.x - this.position.x, 0, t.position.z - this.position.z);
      const d = to.length();
      if (d - (t.hitRadius ?? 1) > cfg.range || d < 0.01) continue;
      const ang = Math.acos(THREE.MathUtils.clamp(dir.dot(to.normalize()), -1, 1));
      if (ang < bestAngle) { bestAngle = ang; best = t; }
    }
    if (best) {
      dir.set(best.position.x - this.position.x, 0, best.position.z - this.position.z).normalize();
      this.faceTowards(best.position);
    }

    const finisher = this.comboIndex === 3;
    const mesh = new THREE.Mesh(featherGeo, new THREE.MeshBasicMaterial({ color: finisher ? EAGLE_GOLD : this.palette.accent }));
    mesh.scale.set(0.16, 0.16, finisher ? 0.95 : 0.7);
    mesh.position.copy(this.position).addScaledVector(dir, 1.2).setY(2.6);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(mesh);
    this.feathers.push({ mesh, dir, traveled: 0, damage: finisher ? cfg.finisherDamage : cfg.damage, kind: finisher ? 'crit' : 'basic' });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateFeathers(dt, vfx, targets) {
    const cfg = BEAST_SKILLS.M1;
    for (let i = this.feathers.length - 1; i >= 0; i--) {
      const f = this.feathers[i];
      const step = cfg.speed * dt;
      f.mesh.position.addScaledVector(f.dir, step);
      f.traveled += step;
      let done = f.traveled >= cfg.range - 1.2; // bắn ra từ trước mặt 1.2m: tầm tính từ người
      for (const t of this.getAttackTargets(targets)) {
        if (t.isStructure && f.traveled > TOWER.siegeReach) continue; // không bắn trụ từ ngoài tầm trụ
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (horizontalDistance(f.mesh.position, t.position) > cfg.hitRadius + r) continue;
        this.strike(t, f.damage, f.kind);
        soundFX.playHitImpact(f.kind === 'crit');
        if (vfx) vfx.spawnHitSparks(f.mesh.position.clone());
        done = true;
        break;
      }
      if (done) {
        this.scene.remove(f.mesh);
        f.mesh.material.dispose();
        this.feathers.splice(i, 1);
      }
    }
  }

  // ---------- VÒNG PHÉP TRIỆU HỒI dưới chân (mỗi lần gọi linh thú) ----------
  spawnSummonCircle(pos, color, duration = 0.6, radius = 2.6) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.07, pos.z);
    const outer = new THREE.Mesh(ringGeo, glowMat(color, 0.9));
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 6), glowMat(color, 0.8));
    inner.rotation.x = -Math.PI / 2;
    const runes = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = part(runes, glowMat(color, 0.85), 0.1, 0.02, 0.32, Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78);
      r.rotation.y = a;
    }
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 32), solidMat(color, 0.12));
    floor.rotation.x = -Math.PI / 2;
    g.add(floor, outer, inner, runes);
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      const grow = Math.min(1, k * 5);
      g.scale.setScalar(radius * (0.3 + 0.7 * grow));
      runes.rotation.y += 0.08;
      inner.rotation.z -= 0.06;
      const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      outer.material.opacity = 0.9 * fade;
      inner.material.opacity = 0.8 * fade;
      floor.material.opacity = 0.12 * fade;
      runes.children.forEach(r => { r.material.opacity = 0.85 * fade; });
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // ---------- Z: KIM BẰNG KÍCH - đại bàng vàng khổng lồ ----------
  buildEagle() {
    const g = new THREE.Group();
    const body = solidMat(0x5e3512);
    const dark = solidMat(0x3b210a);
    const white = solidMat(0xfbf7ea);
    const beak = solidMat(0xffb81f);
    const gold = glowMat(EAGLE_GOLD, 0.85);
    const eye = solidMat(0xff3b1f);

    // Thân thuôn, ngực sáng
    part(g, body, 1.2, 1.0, 2.6, 0, 0, 0);
    part(g, solidMat(0x8a5a2a), 1.0, 0.6, 1.6, 0, -0.35, 0.4);
    // Đầu trắng, mỏ quặp vàng, mắt đỏ, mày dữ
    const head = new THREE.Group();
    head.position.set(0, 0.45, 1.55);
    g.add(head);
    part(head, white, 0.9, 0.85, 0.95, 0, 0, 0);
    part(head, beak, 0.36, 0.32, 0.6, 0, -0.05, 0.7);
    const hook = part(head, beak, 0.3, 0.3, 0.25, 0, -0.25, 0.92);
    hook.rotation.x = 0.6;
    for (const s of [-1, 1]) {
      part(head, eye, 0.12, 0.12, 0.08, s * 0.3, 0.12, 0.45);
      const brow = part(head, dark, 0.3, 0.08, 0.1, s * 0.28, 0.25, 0.46);
      brow.rotation.z = s * -0.35;
    }

    // Cánh: 3 đốt (trong - giữa - ngoài) + lông chính toả ở đầu cánh, viền vàng phát sáng
    const wings = [];
    for (const s of [-1, 1]) {
      const root = new THREE.Group();
      root.position.set(s * 0.55, 0.25, 0.2);
      g.add(root);
      part(root, body, 1.6, 0.14, 1.4, s * 0.8, 0, 0);
      const mid = new THREE.Group();
      mid.position.set(s * 1.6, 0, 0);
      root.add(mid);
      part(mid, body, 1.6, 0.12, 1.25, s * 0.8, 0, -0.05);
      part(mid, gold, 1.6, 0.13, 0.18, s * 0.8, 0.01, 0.6);
      const tip = new THREE.Group();
      tip.position.set(s * 1.6, 0, 0);
      mid.add(tip);
      for (let i = 0; i < 5; i++) {
        const f = part(tip, i % 2 ? dark : body, 1.5, 0.1, 0.28, s * 0.7, 0, 0.35 - i * 0.28);
        f.rotation.y = s * (0.15 - i * 0.12);
        const fg = part(tip, gold, 0.4, 0.11, 0.2, s * 1.35, 0.005, 0.35 - i * 0.28);
        fg.rotation.y = f.rotation.y;
      }
      wings.push({ root, mid, tip, s });
    }

    // Đuôi xoè hình quạt
    for (let i = -2; i <= 2; i++) {
      const t = part(g, i % 2 ? dark : white, 0.3, 0.1, 1.3, i * 0.2, 0.05, -1.75);
      t.rotation.y = i * 0.18;
    }
    // Móng vàng chĩa xuống
    for (const s of [-1, 1]) part(g, beak, 0.2, 0.45, 0.2, s * 0.3, -0.7, 0.3);

    // Quầng sáng vàng bao quanh + vệt sáng phía sau
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), glowMat(EAGLE_GOLD, 0.18));
    aura.scale.set(2.2, 1.0, 2.4);
    g.add(aura);
    const trail = new THREE.Mesh(boxGeo, glowMat(EAGLE_GOLD, 0.3));
    trail.scale.set(BEAST_SKILLS.Z.hitRadius * 2, 0.06, 4);
    trail.position.set(0, -0.5, -3.4);
    g.add(trail);

    g.scale.setScalar(1.35);
    return { group: g, wings };
  }

  castEagle(aim, vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.2;

    const origin = this.position.clone().addScaledVector(dir, -1.5).setY(0);
    const { group, wings } = this.buildEagle();
    group.rotation.y = Math.atan2(dir.x, dir.z);
    group.position.copy(origin).setY(5);
    this.scene.add(group);
    this.eagles.push({ group, wings, dir, origin, traveled: 0, hit: new Set(), time: 0, featherCd: 0 });
    this.spawnSummonCircle(this.position, EAGLE_GOLD);

    soundFX.playPullWhoosh();
    soundFX.playDash();
    camera?.addShake?.(0.1);
    return true;
  }

  // Lông vũ vàng rơi lả tả sau đường bay
  spawnFeatherDrop(pos) {
    const f = new THREE.Mesh(featherGeo, glowMat(Math.random() < 0.5 ? EAGLE_GOLD : 0xfff1c2, 0.9));
    f.scale.set(0.12, 0.04, 0.45);
    f.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5), (Math.random() - 0.5) * 1.5));
    f.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    this.scene.add(f);
    const spin = (Math.random() - 0.5) * 0.4;
    this.addEffect(0.7, (k) => {
      f.position.y -= 0.04;
      f.rotation.y += spin;
      f.rotation.z += spin * 0.5;
      f.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(f); f.material.dispose(); });
  }

  updateEagles(dt, vfx, targets) {
    const cfg = BEAST_SKILLS.Z;
    const total = cfg.range + 1.5;
    for (let i = this.eagles.length - 1; i >= 0; i--) {
      const e = this.eagles[i];
      e.time += dt;
      e.traveled = Math.min(total, e.traveled + cfg.speed * dt);
      const p = e.origin.clone().addScaledVector(e.dir, e.traveled);
      // Sà xuống thấp khi lướt qua mục tiêu rồi vút lên ở cuối đường bay
      const k = e.traveled / total;
      const dive = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2); // 0 -> 1 trong 60% đầu đường bay
      const climb = Math.max(0, k - 0.8) / 0.2;                  // 20% cuối: vút lên
      e.group.position.set(p.x, 5 - 2.4 * dive + 3.5 * climb, p.z);
      e.group.rotation.x = -0.25 * dive + 0.5 * climb; // chúi đầu khi sà, ngóc lên khi vút
      // Vỗ cánh: đốt trong vỗ mạnh, đốt ngoài trễ pha (cánh mềm)
      const flap = Math.sin(e.time * 16);
      for (const w of e.wings) {
        w.root.rotation.z = w.s * flap * 0.5;
        w.mid.rotation.z = w.s * Math.sin(e.time * 16 - 0.6) * 0.35;
        w.tip.rotation.z = w.s * Math.sin(e.time * 16 - 1.2) * 0.3;
      }
      e.featherCd -= dt;
      if (e.featherCd <= 0) { e.featherCd = 0.06; this.spawnFeatherDrop(e.group.position); }

      if (e.traveled >= 1.5) {
        for (const t of this.getSkillTargets(targets)) {
          if (e.hit.has(t) || t.isStructure) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(p, t.position) > cfg.hitRadius + r) continue;
          e.hit.add(t);
          this.strike(t, cfg.damage, 'skill');
          if (!t.isDead) t.applyParalyze?.(cfg.paralyze);
          this.spawnClawSlash(t.position, EAGLE_GOLD, Math.atan2(e.dir.x, e.dir.z));
          if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.8));
          soundFX.playStunChime();
        }
      }
      if (e.traveled >= total) {
        this.scene.remove(e.group);
        disposeTree(e.group);
        this.eagles.splice(i, 1);
      }
    }
  }

  // 3 vệt cào sáng chéo trên người trúng đòn
  spawnClawSlash(pos, color, yaw) {
    const g = new THREE.Group();
    g.position.set(pos.x, 2.8, pos.z);
    g.rotation.y = yaw + Math.PI / 2;
    const marks = [];
    for (const off of [-0.4, 0, 0.4]) {
      const m = new THREE.Mesh(boxGeo, glowMat(color, 1));
      m.scale.set(0.12, 2.4, 0.05);
      m.position.set(off, 0, 0.9);
      m.rotation.z = 0.6;
      g.add(m);
      marks.push(m);
    }
    this.scene.add(g);
    this.addEffect(0.3, (k) => {
      for (const m of marks) {
        m.scale.y = 2.4 * Math.min(1, k * 4);
        m.material.opacity = 1 - k * k;
      }
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // ---------- X: LANG NHA TÁP - sói linh hồn ----------
  buildWolf() {
    const g = new THREE.Group();
    const fur = solidMat(0x34506e, 0.95);
    const light = solidMat(0x9fc7e8, 0.95);
    const dark = solidMat(0x1b2a3c, 0.95);
    const glow = glowMat(WOLF_BLUE, 0.35);
    const eye = glowMat(0x7ff6ff, 1);
    const fang = solidMat(0xffffff);

    // Thân dài nằm ngang, ngực sâu, lưng hơi dốc về sau
    const body = new THREE.Group();
    body.position.y = 1.7;
    g.add(body);
    part(body, fur, 1.1, 1.05, 2.9, 0, 0, -0.1);
    part(body, light, 0.9, 0.5, 2.2, 0, -0.45, 0.1);         // bụng sáng
    part(body, fur, 1.25, 1.35, 1.0, 0, 0.12, 1.0);           // ngực / vai
    const mane = part(body, dark, 1.3, 0.5, 1.1, 0, 0.62, 0.85); // bờm gáy
    mane.rotation.x = -0.25;

    // Đầu: sọ + mõm dài nhọn, tai nhỏ nhọn dựng, mắt sáng
    const head = new THREE.Group();
    head.position.set(0, 0.55, 1.75);
    body.add(head);
    part(head, fur, 0.85, 0.75, 0.8, 0, 0, 0);
    part(head, light, 0.48, 0.38, 0.85, 0, -0.15, 0.75);      // mõm
    part(head, dark, 0.2, 0.16, 0.12, 0, -0.03, 1.18);        // mũi
    const jaw = part(head, light, 0.4, 0.14, 0.7, 0, -0.38, 0.65);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 4), fur);
      ear.position.set(s * 0.25, 0.55, -0.1);
      ear.rotation.z = s * -0.15;
      head.add(ear);
      part(head, eye, 0.14, 0.08, 0.06, s * 0.22, 0.12, 0.41);
      part(head, fang, 0.06, 0.16, 0.06, s * 0.14, -0.32, 1.0);
    }

    // 4 chân có khớp (đùi + cẳng) để chạy phi nước đại
    const legs = [];
    for (const [x, z, front] of [[-0.38, 1.0, 1], [0.38, 1.0, 1], [-0.38, -1.1, 0], [0.38, -1.1, 0]]) {
      const hip = new THREE.Group();
      hip.position.set(x, 1.35, z);
      g.add(hip);
      part(hip, fur, 0.32, 0.8, 0.38, 0, -0.35, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.75;
      hip.add(knee);
      part(knee, dark, 0.24, 0.65, 0.26, 0, -0.3, front ? 0.05 : -0.05);
      part(knee, dark, 0.3, 0.12, 0.4, 0, -0.62, 0.1);       // bàn chân
      legs.push({ hip, knee, front });
    }

    // Đuôi xù cong lên, nhiều đốt
    const tail = new THREE.Group();
    tail.position.set(0, 0.25, -1.55);
    body.add(tail);
    let seg = tail;
    for (let i = 0; i < 3; i++) {
      const piece = new THREE.Group();
      piece.position.z = i === 0 ? 0 : -0.5;
      piece.rotation.x = 0.35;
      seg.add(piece);
      part(piece, i === 2 ? light : fur, 0.42 - i * 0.06, 0.42 - i * 0.06, 0.6, 0, 0, -0.25);
      seg = piece;
    }

    // Linh khí xanh bao quanh
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), glow);
    aura.scale.set(1.2, 1.3, 2.4);
    aura.position.y = 1.7;
    g.add(aura);

    g.scale.setScalar(1.15);
    return { group: g, body, head, jaw, legs, tail, aura };
  }

  castWolf(aim, vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = BEAST_SKILLS.X;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.2;

    const origin = this.position.clone().setY(0); // mốc tính tầm (sói xuất phát sau lưng mốc này)
    const wolf = this.buildWolf();
    wolf.group.rotation.y = Math.atan2(dir.x, dir.z);
    wolf.group.position.copy(origin).addScaledVector(dir, -cfg.startBehind);
    this.scene.add(wolf.group);
    this.wolves.push({ ...wolf, dir, origin, along: -cfg.startBehind, hit: new Set(), time: 0, ghostCd: 0, biteT: 0 });
    this.spawnSummonCircle(origin.clone().addScaledVector(dir, -cfg.startBehind), WOLF_BLUE, 0.5, 2.2);

    soundFX.playFierceRoar();
    soundFX.playDash();
    camera?.addShake?.(0.1);
    return true;
  }

  // Bóng mờ của sói để lại sau lưng (chạy rất nhanh)
  spawnWolfGhost(w) {
    const ghost = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), glowMat(WOLF_BLUE, 0.25));
    ghost.scale.set(1.2, 1.1, 2.2);
    ghost.position.copy(w.group.position).setY(1.9);
    ghost.rotation.y = w.group.rotation.y;
    this.scene.add(ghost);
    this.addEffect(0.25, (k) => {
      ghost.material.opacity = 0.25 * (1 - k);
      ghost.scale.x = 1.2 * (1 - 0.5 * k);
    }, () => { this.scene.remove(ghost); disposeTree(ghost); });
  }

  updateWolves(dt, vfx, targets, camera) {
    const cfg = BEAST_SKILLS.X;
    for (let i = this.wolves.length - 1; i >= 0; i--) {
      const w = this.wolves[i];
      w.time += dt;
      w.along = Math.min(cfg.range, w.along + cfg.speed * dt);
      const p = w.origin.clone().addScaledVector(w.dir, w.along);
      // Phi nước đại: thân nhấp nhô & chúi, chân trước / sau đối pha, đuôi phất
      const ph = w.time * 20;
      w.group.position.set(p.x, Math.max(0, Math.sin(ph)) * 0.45, p.z);
      w.body.rotation.x = Math.sin(ph) * 0.12;
      for (const l of w.legs) {
        const a = Math.sin(ph + (l.front ? 0 : Math.PI));
        l.hip.rotation.x = a * 0.9;
        l.knee.rotation.x = (l.front ? -1 : 1) * Math.max(0, -a) * 0.9;
      }
      w.tail.rotation.y = Math.sin(ph * 0.5) * 0.4;
      // Táp: há mồm & chồm đầu tới khi vừa cắn trúng
      if (w.biteT > 0) w.biteT = Math.max(0, w.biteT - dt);
      w.jaw.rotation.x = w.biteT > 0 ? 0.7 : 0.15 + Math.abs(Math.sin(ph * 0.5)) * 0.15;
      w.head.rotation.x = w.biteT > 0 ? 0.35 : 0;
      w.aura.material.opacity = 0.28 + 0.1 * Math.sin(w.time * 30);
      w.ghostCd -= dt;
      if (w.ghostCd <= 0) { w.ghostCd = 0.05; this.spawnWolfGhost(w); }

      // Chỉ táp kẻ địch ở phía trước pháp sư (sói chạy ngang qua người mình thì chưa tính)
      if (w.along >= 0) {
        for (const t of this.getSkillTargets(targets)) {
          if (w.hit.has(t) || t.isStructure) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          const tx = t.position.x - w.origin.x, tz = t.position.z - w.origin.z;
          const tAlong = tx * w.dir.x + tz * w.dir.z;
          if (tAlong < -r || tAlong > w.along + 1.2) continue;
          if (Math.abs(tx * w.dir.z - tz * w.dir.x) > cfg.hitRadius + r) continue;
          w.hit.add(t);
          w.biteT = 0.2;
          this.strike(t, cfg.damage, 'skill');
          if (!t.isDead) t.knockback?.(w.dir, cfg.knockback, 4.0);
          this.spawnClawSlash(t.position, WOLF_BLUE, Math.atan2(w.dir.x, w.dir.z));
          if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
          soundFX.playHitImpact(true);
          camera?.addShake?.(0.15);
        }
      }
      if (w.along >= cfg.range) {
        this.spawnPoof(p, WOLF_BLUE);
        this.scene.remove(w.group);
        disposeTree(w.group);
        this.wolves.splice(i, 1);
      }
    }
  }

  // Làn khói tan khi linh thú biến mất
  spawnPoof(pos, color) {
    const ring = new THREE.Mesh(ringGeo, solidMat(color, 0.8));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.1, pos.z);
    this.scene.add(ring);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), glowMat(color, 0.4));
    puff.position.set(pos.x, 1.6, pos.z);
    this.scene.add(puff);
    this.addEffect(0.4, (k) => {
      ring.scale.setScalar(0.6 + 2.6 * Math.sqrt(k));
      ring.material.opacity = 0.8 * (1 - k);
      puff.scale.setScalar(0.8 + 1.8 * k);
      puff.material.opacity = 0.4 * (1 - k);
    }, () => {
      this.scene.remove(ring); ring.material.dispose();
      this.scene.remove(puff); disposeTree(puff);
    });
  }

  // ---------- C: TAM ĐẦU LONG DIỄM - 3 đầu hydra quét tia ----------
  // Góc tia thứ i ở thời điểm k (0..1): quét từ TRÁI (facing + nửa góc) sang PHẢI (facing - nửa góc).
  hydraAngle(h, i, k) {
    const cfg = BEAST_SKILLS.C;
    // Đầu 0 bên trái: tia lệch trái nhất; đầu 2 bên phải: tia lệch phải nhất
    return h.baseAngle + cfg.sweepAngle / 2 - k * cfg.sweepAngle + (1 - i) * cfg.headSpread;
  }

  // Một đầu hydra: cổ rắn cong nhiều đốt nhô từ mặt đất, đầu rồng có mào, hàm há, mắt vàng
  buildHydraHead() {
    const g = new THREE.Group();
    const scale = solidMat(0x1d5c3c);
    const scaleDark = solidMat(0x123a26);
    const belly = solidMat(0xa8e0a0);
    const eye = glowMat(0xfff27a, 1);
    const tooth = solidMat(0xffffff);
    const crest = glowMat(HYDRA_GREEN, 0.8);

    // Cổ: 14 đốt chồng lên nhau theo đường cong chữ S (cúi về sau rồi vươn tới trước) -> trông liền mạch
    const segs = [];
    const N = 14;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const r = 0.85 - t * 0.35;
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), i % 2 ? scale : scaleDark);
      m.scale.set(r, r * 0.9, r);
      g.add(m);
      const fin = part(g, crest, 0.08, i % 2 ? 0.25 : 0.4, 0.3, 0, 0, 0); // vây lưng phát sáng
      segs.push({ m, fin, t, r });
    }

    const head = new THREE.Group();
    g.add(head);
    part(head, scale, 1.1, 0.75, 1.5, 0, 0, 0.3);              // sọ
    part(head, scale, 0.8, 0.5, 0.9, 0, -0.05, 1.3);           // mõm trên
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.35, 0.4);
    head.add(jaw);
    part(jaw, belly, 0.75, 0.22, 1.5, 0, 0, 0.55);            // hàm dưới
    for (const s of [-1, 1]) {
      part(head, eye, 0.2, 0.14, 0.1, s * 0.42, 0.18, 0.85);
      for (let k = 0; k < 3; k++) part(head, tooth, 0.07, 0.18, 0.07, s * 0.3, -0.35, 0.9 + k * 0.28);
      const horn = part(head, scaleDark, 0.14, 0.7, 0.14, s * 0.35, 0.5, -0.2);
      horn.rotation.x = -0.9;
    }
    // Mào sáng sau gáy
    for (let k = 0; k < 3; k++) part(head, crest, 0.07, 0.4 - k * 0.08, 0.3, 0, 0.45, -0.1 - k * 0.3);
    // Ánh sáng trong miệng khi phóng
    const mouthGlow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), glowMat(HYDRA_GREEN, 0));
    mouthGlow.scale.setScalar(0.5);
    mouthGlow.position.set(0, -0.2, 1.7);
    head.add(mouthGlow);

    head.scale.setScalar(1.35);
    return { group: g, head, jaw, segs, mouthGlow };
  }

  // Xếp cổ hydra theo chiều cao vươn lên `rise` (0..1); trả về vị trí miệng (toạ độ cục bộ)
  poseHydraNeck(hd, rise, sway) {
    const H = 5.2 * rise;
    for (const s of hd.segs) {
      const t = s.t;
      // Cong chữ S: gốc ngả về sau, phần trên vươn tới trước
      const z = -0.9 * Math.sin(t * Math.PI) + 1.6 * t * t + Math.sin(sway + t * 3) * 0.15;
      const y = H * t - 0.4;
      s.m.position.set(Math.sin(sway * 0.7 + t * 2) * 0.12, y, z);
      s.fin.position.set(s.m.position.x, y + s.r * 0.85, z - 0.1);
    }
    hd.head.position.set(0, H - 0.1, 1.6 + Math.sin(sway) * 0.1);
  }

  castHydra(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = BEAST_SKILLS.C;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    const baseAngle = Math.atan2(dir.x, dir.z);
    // Bên TRÁI của hướng nhìn (bên phải = hướng nhìn × trục lên = (-dir.z, 0, dir.x))
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    const pos = this.position.clone().setY(0);

    // Vệt báo hình quạt trên mặt đất (nền mờ + viền)
    const tele = new THREE.Group();
    tele.position.set(pos.x, 0.06, pos.z);
    tele.rotation.y = baseAngle;
    const start = -Math.PI / 2 - cfg.sweepAngle / 2;
    const fan = new THREE.Mesh(new THREE.CircleGeometry(cfg.length, 48, start, cfg.sweepAngle), solidMat(HYDRA_GREEN, 0.16));
    fan.rotation.x = -Math.PI / 2;
    const edge = new THREE.Mesh(new THREE.RingGeometry(cfg.length - 0.35, cfg.length, 48, 1, start, cfg.sweepAngle), glowMat(HYDRA_GREEN, 0.7));
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.01;
    tele.add(fan, edge);
    this.scene.add(tele);
    this.spawnSummonCircle(pos, HYDRA_GREEN, cfg.windup + cfg.sweepTime, 3.6);

    // 3 đầu hydra trồi lên sau lưng: trái - giữa - phải
    const heads = [];
    for (let i = 0; i < 3; i++) {
      const h = this.buildHydraHead();
      const at = pos.clone().addScaledVector(side, (1 - i) * 2.8).addScaledVector(dir, -2.4 - (i === 1 ? 0.8 : 0));
      h.group.position.set(at.x, 0, at.z);
      h.group.rotation.y = baseAngle;
      this.poseHydraNeck(h, 0, 0);
      this.scene.add(h.group);
      // Tia: lõi trắng xanh + quầng lửa xanh lá + vòng xoáy ở miệng
      const beam = new THREE.Group();
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, cfg.length, 10, 1, true), solidMat(BEAM_CORE, 0.95));
      core.rotation.x = Math.PI / 2;
      core.position.z = cfg.length / 2;
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.7, cfg.beamHalfWidth * 1.3, cfg.length, 12, 1, true), glowMat(HYDRA_GREEN, 0.45));
      outer.rotation.x = Math.PI / 2;
      outer.position.z = cfg.length / 2;
      const ring = new THREE.Mesh(ringGeo, glowMat(BEAM_CORE, 0.8));
      ring.scale.setScalar(0.9);
      beam.add(core, outer, ring);
      beam.position.set(at.x, 3.0, at.z);
      beam.visible = false;
      this.scene.add(beam);
      heads.push({ ...h, at, beam, hit: new Set(), prevAngle: null });
    }

    this.hydra = { timer: 0, baseAngle, pos, tele, fan, edge, heads, fired: false };
    this.castPoseTimer = cfg.windup + cfg.sweepTime + 0.05;
    soundFX.playFierceRoar();
    soundFX.playEarthStomp();
    camera?.addShake?.(0.2);
    return true;
  }

  cancelHydra() {
    const h = this.hydra;
    if (!h) return;
    this.hydra = null;
    this.scene.remove(h.tele);
    disposeTree(h.tele);
    for (const hd of h.heads) {
      this.scene.remove(hd.group);
      this.scene.remove(hd.beam);
      disposeTree(hd.group);
      disposeTree(hd.beam);
      this.spawnPoof(hd.at, HYDRA_GREEN);
    }
    this.castPoseTimer = 0;
  }

  updateHydra(dt, vfx, targets, camera) {
    const h = this.hydra;
    if (!h) return;
    const cfg = BEAST_SKILLS.C;
    if (!this.canAct && !this.isPuppet) { this.cancelHydra(); return; }
    h.timer += dt;

    // Trồi lên (vươn cổ), lắc lư nhẹ
    const rise = Math.min(1, h.timer / cfg.windup);
    const ease = 1 - (1 - rise) * (1 - rise);
    h.heads.forEach((hd, i) => this.poseHydraNeck(hd, ease, h.timer * 6 + i * 1.7));
    const blink = 0.5 + 0.5 * Math.abs(Math.sin(h.timer * 14));
    h.fan.material.opacity = h.timer < cfg.windup ? 0.1 + 0.12 * blink : 0.08;
    h.edge.material.opacity = h.timer < cfg.windup ? 0.4 + 0.5 * blink : 0.35;

    if (h.timer < cfg.windup) {
      // Đầu hydra ngoảnh về góc bắt đầu quét, miệng tụ sáng dần
      h.heads.forEach((hd, i) => {
        hd.group.rotation.y = this.hydraAngle(h, i, 0);
        hd.jaw.rotation.x = 0.6 * rise;
        hd.mouthGlow.material.opacity = 0.8 * rise;
        hd.mouthGlow.scale.setScalar(0.3 + 0.5 * rise);
      });
      return;
    }

    const k = Math.min(1, (h.timer - cfg.windup) / cfg.sweepTime);
    if (!h.fired) { h.fired = true; camera?.addShake?.(0.3); soundFX.playGroundSlamImpact(); }
    h.heads.forEach((hd, i) => {
      const ang = this.hydraAngle(h, i, k);
      hd.group.rotation.y = ang;
      hd.jaw.rotation.x = 0.75;
      hd.head.rotation.x = 0.3;
      hd.mouthGlow.material.opacity = 0.9;
      hd.mouthGlow.scale.setScalar(0.7 + 0.15 * Math.sin(h.timer * 50));
      hd.beam.visible = true;
      hd.beam.rotation.y = ang;
      const flick = Math.sin(h.timer * 45 + i);
      hd.beam.children[1].material.opacity = 0.4 + 0.15 * flick;
      hd.beam.children[1].scale.set(1 + 0.12 * flick, 1, 1 + 0.12 * flick);
      hd.beam.children[2].rotation.z += 0.3;
      // Quét: mục tiêu nằm giữa góc khung trước và góc hiện tại (cộng bề rộng tia) thì trúng
      const prev = hd.prevAngle ?? this.hydraAngle(h, i, 0);
      hd.prevAngle = ang;
      for (const t of this.getSkillTargets(targets)) {
        if (hd.hit.has(t) || t.isStructure) continue;
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        const dx = t.position.x - hd.at.x, dz = t.position.z - hd.at.z;
        const dist = Math.hypot(dx, dz);
        if (dist > cfg.length + r) continue;
        const tol = dist > 0.01 ? Math.atan((cfg.beamHalfWidth + r) / dist) : Math.PI;
        const rel = wrapAngle(Math.atan2(dx, dz) - ang); // > 0: mục tiêu nằm bên trái tia hiện tại
        const swept = wrapAngle(prev - ang);              // tia đã quét qua (từ trái sang) bao nhiêu
        if (rel < -tol || rel > swept + tol) continue;
        hd.hit.add(t);
        this.strike(t, cfg.damage, 'ult');
        if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
        soundFX.playHitImpact(true);
      }
    });

    if (k >= 1) this.cancelHydra();
  }

  // Bot né tia hydra: vùng quạt còn chưa quét qua (vệt báo - phản xạ như người)
  dodgeHazards() {
    const list = [];
    const Z = BEAST_SKILLS.Z;
    const X = BEAST_SKILLS.X;
    for (const e of this.eagles) {
      const p = e.origin.clone().addScaledVector(e.dir, e.traveled);
      list.push(lineHazard(e, p, e.dir, Z.range + 1.5 - e.traveled, Z.hitRadius, Z.speed));
    }
    for (const w of this.wolves) {
      const p = w.origin.clone().addScaledVector(w.dir, w.along);
      list.push(lineHazard(w, p, w.dir, X.range - w.along, X.hitRadius, X.speed));
    }
    const h = this.hydra;
    if (h) {
      const cfg = BEAST_SKILLS.C;
      const left = h.baseAngle + cfg.sweepAngle / 2 + cfg.headSpread;
      const right = h.baseAngle - cfg.sweepAngle / 2 - cfg.headSpread;
      const hits = (pos, r) => {
        const dx = pos.x - h.pos.x, dz = pos.z - h.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > cfg.length + r + 2) return false;
        const a = Math.atan2(dx, dz);
        return wrapAngle(a - right) >= -0.15 && wrapAngle(left - a) >= -0.15;
      };
      const time = Math.max(0, cfg.windup - h.timer);
      list.push(shapeHazard(h, hits, time, true));
    }
    return list;
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    if (this.soulTimer > 0) {
      this.soulTimer = Math.max(0, this.soulTimer - dt);
      if (this.soulTimer <= 0) this.soulStacks = 0;
    }
    this.updateDarken();
    if (this.aura) {
      const on = this.isFullSoul && !this.isDead;
      this.aura.visible = on;
      if (on) {
        const pulse = 0.75 + 0.25 * Math.sin(this.animTime * 7);
        this.aura.material.opacity = 0.28 * pulse;
        this.aura.scale.setScalar(2.6 + 0.3 * pulse);
      }
    }
    if (this.staffGem) {
      this.staffGem.rotation.y += dt * 2;
      this.staffGem.scale.setScalar(1 + 0.25 * this.soulStacks + 0.1 * Math.sin(this.animTime * 5));
    }

    this.updateFeathers(dt, vfx, targets);
    this.updateEagles(dt, vfx, targets);
    this.updateWolves(dt, vfx, targets, camera);
    this.updateHydra(dt, vfx, targets, camera);

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.timer += dt;
      const k = Math.min(1, e.timer / e.duration);
      e.tick(k);
      if (k >= 1) {
        e.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  // ---------- TƯ THẾ: gậy luôn giữ hướng riêng, không phụ thuộc tay ----------
  // Đứng: chống gậy. Chạy: cắp gậy chĩa ra trước. Đánh thường: vung đầu gậy ra trước phóng lông vũ.
  // Z / X: giơ cao gậy. C: giơ gậy, tay trái chỉ theo 3 tia quét từ bên này sang bên kia.
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (!this.staff) return;
    const L = THREE.MathUtils.lerp, el = this.blockBody.elbows, RS = this.rightShoulder, LS = this.leftShoulder;
    const run = this.isMoving || this.isDashing, pitch = this.torso.rotation.x;

    // Váy, áo choàng
    const stride = Math.max(Math.abs(this.leftHip.rotation.x), Math.abs(this.rightHip.rotation.x));
    this.skirtTiers.forEach((g, i) => {
      const f = (i + 1) / 2, t = this.animTime * (run ? 9 : 1.8) - i * 0.8, k = Math.min(1, (14 - i * 3) * dt);
      g.rotation.x = L(g.rotation.x, (run ? 0.12 * f : 0) - pitch * 0.5 * f + Math.sin(t) * (run ? 0.04 : 0.012) * f, k);
      g.rotation.z = L(g.rotation.z, Math.cos(t) * (run ? 0.05 : 0.012) * f, k);
      g.scale.z = L(g.scale.z, 1 + Math.min(0.4, stride * 0.4) * f, k);
    });
    swayCloth(this, Math.min(1, 12 * dt));
    this.peltCape.forEach((g, i) => {
      const wave = Math.sin(this.animTime * (run ? 8 : 1.6) - i * 0.8) * (run ? 0.1 : 0.025);
      g.rotation.x = L(g.rotation.x, (i ? (run ? 0.05 : -0.04) : (run ? 0.72 : 0.3) - pitch) + wave, Math.min(1, 9 * dt));
    });

    // Ngọc Thú Hồn ở đai
    this.soulGems.forEach((g, i) => {
      const on = i < this.soulStacks && !this.isDead;
      g.material = on ? this.gemLit : this.gemOff;
      g.scale.setScalar(on ? 1.25 + 0.12 * Math.sin(this.animTime * 6 + i) : 1);
    });

    const punching = this.isPunching && this.punchTimer > 0;
    const casting = this.castPoseTimer > 0 || !!this.hydra;
    this.castHold = casting ? 0.3 : Math.max(0, (this.castHold ?? 0) - dt);       // chiêu ngắn: giữ gậy trên cao thêm chút
    this.swingHold = punching ? 0.3 : Math.max(0, (this.swingHold ?? 0) - dt);    // đánh liên tiếp không giật về

    // Mục tiêu: vai phải (x, z), khuỷu phải, độ ngả gậy (> 0: đầu gậy chúi ra trước)
    let T = run ? [-0.35 + 0.12 * Math.sin(this.runCycle), 0.2, -0.95, 1.0] : [-0.5, 0.22, -0.8, 0.04], speed = 12;
    if (punching) {
      const p = 1 - this.punchTimer / 0.22, e = p < 0.25 ? 0 : 1 - (1 - (p - 0.25) / 0.75) ** 2;
      T = [L(-1.2, -1.45, e), L(0.25, 0, e), L(-1.8, -0.1, e), L(-0.5, 1.3, e)];
      speed = 40;
    } else if (this.castHold > 0) {
      T = [-2.7, 0.12, -0.25, 0.1];
      speed = 20;
    } else if (this.swingHold > 0) T = [-1.25, 0.05, -0.45, 1.15];
    const st = (this.staffPose ??= [...T]), k = Math.min(1, speed * dt);
    for (let i = 0; i < 4; i++) st[i] = L(st[i], T[i], k);
    if (!this.isDead && !this.isLeaping && !this.isBlocking) {
      const fast = Math.min(1, 25 * dt);
      RS.rotation.set(st[0] - pitch, 0, st[1]);
      el[1].rotation.x = st[2];
      if (this.hydra) {
        // Tay trái chỉ theo tia (phía bên kia thân thì không vặn quá người)
        const cfg = BEAST_SKILLS.C, s = THREE.MathUtils.clamp((this.hydra.timer - cfg.windup) / cfg.sweepTime, 0, 1);
        const a = THREE.MathUtils.clamp(cfg.sweepAngle * (0.5 - s), -1.15, 0.5);
        _v.set(Math.sin(a), 0.1, Math.cos(a)).normalize().applyQuaternion(_q1.copy(this.torso.quaternion).invert());
        LS.quaternion.slerp(_q2.setFromUnitVectors(DOWN, _v), 0.5 + 0.5 * fast);
        el[0].rotation.x = L(el[0].rotation.x, -0.1, 0.6);
      } else if (this.castHold > 0) {
        LS.rotation.x = L(LS.rotation.x, -1.45, fast);
        el[0].rotation.x = L(el[0].rotation.x, -0.25, fast);
      } else if (punching) {
        LS.rotation.x = L(LS.rotation.x, 0.5, fast);
        el[0].rotation.x = L(el[0].rotation.x, -0.9, fast);
      }
    }
    // Hướng gậy trong hệ trục của người -> đổi sang hệ trục bàn tay
    _q1.copy(this.torso.quaternion).multiply(RS.quaternion).multiply(el[1].quaternion).invert();
    this.staff.quaternion.copy(_q1).multiply(_q2.setFromEuler(_e.set(st[3], 0, -0.05)));
  }

  // ---------- CHƠI QUA MẠNG ----------
  netExt() {
    return { ss: this.soulStacks, st: Math.round(this.soulTimer * 100) / 100 };
  }

  applyNetExt(ext) {
    this.soulStacks = ext.ss ?? 0;
    this.soulTimer = ext.st ?? 0;
  }
}
