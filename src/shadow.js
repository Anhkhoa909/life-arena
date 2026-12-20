import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { SHADOW_SKILLS, SHADOW_STATS, CHAMPION, TOWER } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stdMat } from './modelParts.js';
import { slab, burst, part, joint, useBulk, clearBody, finishBody, clothPanel, swayCloth } from './blockBody.js';

// ========================================================
// TƯỚNG 10: ẢNH SÁT · NGUYỆT ẢNH PHI TIÊU (xạ thủ phi tiêu, ý tưởng của người dùng, 27/11/2026)
//  Đánh thường - Nguyệt Tiêu    : phi phi tiêu tầm xa
//  2 DẠNG TRĂNG (C đổi qua lại):
//    🌑 Trăng Khuất (bóng tối)   : sát thương x1.5; tiêu bay chậm, trúng tướng cắm Ảnh Ấn (đủ 3 ấn thì nổ);
//                                  Z quạt to hơn
//    🌕 Trăng Tròn (ánh sáng)    : sát thương x1.0, +20% tốc chạy; tiêu bay nhanh, xuyên lính;
//                                  Z tốc biến xa hơn; X làm chậm
//  Z - Ảnh Bộ Tán Tiêu          : tốc biến lên trước, phi liên tục nhiều loạt phi tiêu hình quạt lớn
//  X - Nguyệt Luân Toàn Tiêu    : lướt tới ngắn, xoay nhiều vòng phi tiêu liên tục quanh người
//  C - Nguyệt Biến              : đổi dạng trăng
// Máy khách chơi qua mạng (isPuppet) chỉ vẽ: không gây sát thương, không cắm ấn (ấn & dạng trăng theo chủ phòng).
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

// Phe Xanh: áo chàm, viền xanh trăng; phe Đỏ: áo tím mận, viền hồng
const SHADOW_PALETTES = {
  blue: { torso: 0x2a2f5a, legs: 0x171a33, accent: 0x7fd8ff, accentEmissive: 0x0b3a55, skin: 0xf5cd30, hood: 0x1d2142 },
  red: { torso: 0x4a1f3a, legs: 0x22101e, accent: 0xff7aa8, accentEmissive: 0x55102c, skin: 0xf5cd30, hood: 0x2e1226 }
};

const DARK = 0x8a6bff;      // tím bóng tối (Trăng Khuất)
const DARK_DEEP = 0x3a1f8f;
const MOON = 0xfff1c2;      // vàng trăng (Trăng Tròn)
const SILVER = 0xe6ecff;

// Phi tiêu 4 cánh, nằm ngang
const starShape = new THREE.Shape();
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const r = i % 2 === 0 ? 1 : 0.3;
  if (i === 0) starShape.moveTo(Math.sin(a) * r, Math.cos(a) * r);
  else starShape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
}
starShape.closePath();
const starGeo = new THREE.ShapeGeometry(starShape);
starGeo.rotateX(-Math.PI / 2);

// Trăng khuyết: phần giữa vòng tròn lớn và vòng tròn lệch sang phải
const crescentShape = new THREE.Shape();
crescentShape.absarc(0, 0, 1, 1.12, Math.PI * 2 - 1.12, false);
crescentShape.absarc(0.45, 0, 0.9, Math.PI * 2 - 1.586, 1.586, true);
const crescentGeo = new THREE.ShapeGeometry(crescentShape, 24);

const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const circleGeo = new THREE.CircleGeometry(1, 48);
const sphereGeo = new THREE.SphereGeometry(1, 12, 8);
const SHARED = new Set([starGeo, crescentGeo, ringGeo, circleGeo, sphereGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

function disposeTree(obj) {
  const mats = new Set();
  obj.traverse(o => {
    if (o.geometry && !SHARED.has(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material && !o.material.userData.shared) mats.add(o.material);
  });
  for (const m of mats) m.dispose();
}

function flatMesh(geo, mat, y = 0.06) {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}

// ---------- THÂN GHÉP KHỐI (20/12/2026) ----------
// Ninja ánh trăng: gọn, khom người thủ thế, mũ trùm sâu chỉ thấy bóng tối (không mặt), khăn quàng 2 đuôi dài,
// đại phi tiêu 4 cánh đeo sau lưng. Chạy thì đổ người sát về trước.
const NINJA = {
  stand: { thigh: [-0.75, 0.35], knee: [1.0, 0.4], pitch: 0.16, armOut: 0.14, elbow: [-1.5, -0.8], spread: 0.15 },
  run: { base: -0.32, swing: 0.88, knee: 1.6, pitch: 0.26, roll: 0, elbow: -1.0, spread: 0.02, bob: 0.1 },
  cast: 0.2
};
const LEG = { thigh: 1.5, shin: 1.5, foot: 0.28, hipY: -0.25 };
// Trăng Tròn: quần áo trắng (skin đổi qua skin.block.full)
const FULL_LOOK = { torso: 0xf4f6ff, legs: 0xdfe4f2, hood: 0xffffff };

// Dải vải nhiều khúc nối nhau (đuôi khăn): trả về các khớp từ gốc tới ngọn
function ribbon(parent, mat, x, y, z, w, h, n) {
  const joints = [];
  for (let i = 0, g = parent; i < n; i++) {
    g = i ? joint(g, 0, -h) : joint(g, x, y, z);
    part(g, mat, [slab(w * (1 + i * 0.14), 0.08, h + 0.04, { k: 1.14 })]);
    joints.push(g);
  }
  return joints;
}

// Skin đổi qua skin.block: { full: màu dạng Trăng Tròn, coat: áo khoác dài, noStar: bỏ đại phi tiêu sau lưng }
function buildSelyxBody(c) {
  const P = c.palette, look = c.skin?.block ?? {};
  const top = c.torso.material, pants = c.leftThigh.material;
  const hood = stdMat(c, P.hood, { roughness: 0.75 });
  const cloth = stdMat(c, P.torso, { roughness: 0.75, side: THREE.DoubleSide }); // lớp áo ngoài, tà áo
  const wrap = stdMat(c, P.legs, { roughness: 0.8 });                            // vải quấn tay chân, khăn che mặt
  const accent = stdMat(c, P.accent, { emissive: P.accentEmissive, roughness: 0.45 });
  const steel = stdMat(c, 0xb4bed6, { roughness: 0.3, metalness: 0.5 });
  const dark = stdMat(c, 0x3c4260, { roughness: 0.4, metalness: 0.45 });
  c.head.material.color.setHex(0x0b0a14); // trong mũ trùm chỉ có bóng tối
  Object.assign(top, { roughness: 0.75, metalness: 0 });
  clearBody(c);

  // THÂN: 1 tấm vát xoay 4 lần, eo thon
  useBulk({ x: 1, z: 0.8 });
  c.torso.geometry = mergeGeometries([
    ...burst(4, 1.5, 0.52, 1.8, { k: 0.52, top: 1.65 }),
    ...burst(4, 0.76, 0.32, 0.34, { k: 1.25, top: -0.1 })
  ]);
  // Vạt áo bắt chéo trước ngực, viền màu phe
  const chest = joint(c.torso, 0, 0.95, 0.5);
  chest.rotation.x = 0.16;
  useBulk({ x: 1, z: 1 });
  for (const s of [1, -1]) {
    const flap = joint(chest, s * 0.17, 0.1, s * 0.025 - 0.02);
    flap.rotation.z = -s * 0.36;
    part(flap, cloth, [slab(0.56, 0.16, 1.1, { k: 0.8, top: 0.5 })]);
    part(flap, accent, [slab(0.09, 0.19, s > 0 ? 1.08 : 0.6, { top: 0.49, x: -s * 0.25 })]);
  }
  // Đai lưng: dải màu phe, túi phi tiêu 2 bên hông
  useBulk({ x: 1, z: 0.86 });
  part(c.torso, wrap, burst(4, 1.0, 0.42, 0.44, { top: 0.2 }));
  part(c.torso, accent, burst(4, 1.05, 0.44, 0.13, { top: 0.05 }));
  useBulk({ x: 1, z: 1 });
  part(c.torso, dark, [-1, 1].map((s) => slab(0.2, 0.42, 0.42, { k: 0.85, top: -0.1, x: s * 0.6, z: 0.05 })));
  part(c.torso, steel, [-1, 1].map((s) => slab(0.23, 0.45, 0.1, { top: -0.08, x: s * 0.6, z: 0.05 })));

  // KHĂN QUÀNG: 2 vòng dày lệch nhau quanh cổ, 2 đuôi dài bay sau lưng
  useBulk({ x: 1.05, z: 0.95 });
  part(c.torso, accent, burst(4, 1.12, 0.46, 0.3, { k: 1.15, top: 1.9 }));
  part(c.torso, accent, burst(4, 1.1, 0.46, 0.5, { top: 1.8, rot: 0.1 })); // lõi khăn: không hở cổ
  part(c.torso, accent, burst(4, 1.4, 0.58, 0.28, { k: 0.97, top: 1.68, rot: 0.2 }));
  useBulk({ x: 1, z: 1 });
  c.scarfTails = [ribbon(c.torso, accent, -0.5, 1.7, -0.42, 0.32, 0.74, 4), ribbon(c.torso, accent, -0.28, 1.68, -0.5, 0.28, 0.62, 3)];

  // ĐẠI PHI TIÊU 4 cánh đeo chéo sau lưng
  if (!look.noStar) {
    const big = c.backStar = joint(c.torso, 0.06, 0.8, -0.62);
    big.rotation.set(-0.14, 0, Math.PI / 4);
    for (let i = 0; i < 4; i++) {
      const arm = joint(big, 0, 0);
      arm.rotation.z = (i * Math.PI) / 2;
      part(arm, steel, [slab(0.07, 0.07, 1.22, { k: 7, top: 1.36 })]);             // cánh nhọn
      part(arm, dark, [slab(0.04, 0.11, 0.9, { k: 7, top: 1.04 })]);               // sống cánh sẫm
    }
    part(big, accent, Array.from({ length: 4 }, (_, i) => slab(0.42, 0.2, 0.174, { top: 0.087 }).rotateZ((i * Math.PI) / 4)));
  }

  // ĐẦU: mũ trùm sâu nhô ra trước, chóp vuốt ra sau, khăn che nửa dưới
  c.head.scale.setScalar(0.57);
  c.head.position.set(0, 2.22, 0.06);
  const H = c.head;
  part(H, hood, [
    slab(1.1, 1.2, 0.36, { k: 1.38, kt: 1.32, top: 0.9, z: -0.02 }),
    slab(1.54, 0.4, 1.4, { k: 0.82, top: 0.58, z: -0.6 }),
    ...[-1, 1].map((s) => slab(0.24, 1.5, 1.3, { kt: 0.72, top: 0.58, x: s * 0.68, z: 0.06 }))
  ]);
  const brim = part(H, hood, [slab(1.5, 0.3, 0.34, { k: 0.94, kt: 0.7, top: 0.17 })]);
  brim.position.set(0, 0.5, 0.72);
  brim.rotation.x = -0.3;
  const tip = part(H, hood, [slab(0.22, 0.2, 1.05, { k: 4.6, kt: 4.2, top: 1.0 })]);
  tip.position.set(0, 0.54, -0.3);
  tip.rotation.x = -1.05;
  part(H, wrap, [slab(1.24, 0.24, 0.6, { k: 0.78, kt: 0.6, top: -0.12, z: 0.66 }), slab(0.5, 0.2, 0.42, { k: 0.4, top: -0.16, z: 0.76 })]);
  // Phù hiệu trăng khuyết trên vành mũ (đổi màu theo dạng trăng)
  c.moonBadge = new THREE.Mesh(crescentGeo, steel);
  c.moonBadge.scale.setScalar(0.24);
  c.moonBadge.position.set(-0.06, 0.74, 0.84);
  c.moonBadge.rotation.x = -0.12;
  H.add(c.moonBadge);

  const elbows = [], feet = [];
  [['left', -1], ['right', 1]].forEach(([n, s]) => {
    // TAY: giáp vai nhỏ 2 lớp, cẳng tay quấn vải, bao cổ tay thép
    const sh = c[n + 'Shoulder'], arm = c[n + 'Arm'];
    sh.position.set(s * 0.95, 1.28, 0);
    useBulk({ x: 1, z: 1.12 });
    arm.geometry = mergeGeometries([
      slab(0.5, 0.54, 0.6, { top: 0.26, x: -s * 0.16 }),
      ...burst(2, 0.44, 0.38, 1.08, { k: 0.8, kt: 0.8, top: 0.08, x: s * 0.1 })
    ]);
    part(sh, dark, [slab(0.4, 0.54, 0.18, { k: 1.35, kt: 1.15, top: 0.36, x: s * 0.07 }), slab(0.48, 0.55, 0.18, { k: 1.2, kt: 1.1, top: 0.16, x: s * 0.11 })]);
    part(sh, accent, [slab(0.59, 0.62, 0.05, { top: 0.0, x: s * 0.11 })]);
    const el = joint(arm, s * 0.1, -0.96);
    part(el, wrap, burst(2, 0.38, 0.33, 0.78, { k: 0.88, kt: 0.88, top: 0.12 }));
    part(el, dark, burst(4, 0.47, 0.2, 0.36, { k: 0.86, kt: 0.86, top: -0.18 }));
    part(el, accent, [...burst(4, 0.5, 0.21, 0.07, { top: -0.12 }), ...burst(4, 0.43, 0.18, 0.06, { top: -0.54 })]);
    part(el, wrap, [slab(0.38, 0.42, 0.34, { k: 0.85, kt: 0.85, top: -0.64 })]);
    elbows.push(el);

    // CHÂN: quần phồng túm ở gối, ống chân quấn vải, giày vải tách mũi
    const hip = c[n + 'Hip'], knee = c[n + 'Knee'];
    hip.position.set(s * 0.34, LEG.hipY, 0);
    c[n + 'Thigh'].geometry = mergeGeometries(burst(4, 0.64, 0.27, LEG.thigh + 0.12, { k: 0.88, kt: 0.88, top: 0.06 }));
    knee.position.set(0, -LEG.thigh, 0);
    c[n + 'Shin'].geometry = mergeGeometries(burst(4, 0.58, 0.25, 0.5, { k: 0.72, kt: 0.72, top: 0.12 }));
    part(knee, wrap, [...burst(4, 0.42, 0.18, LEG.shin - 0.3, { k: 0.76, kt: 0.76, top: -0.3 }), slab(0.27, 0.26, 0.72, { k: 0.5, kt: 0.2, top: -0.4, z: -0.12 })]);
    part(knee, accent, [...burst(4, 0.47, 0.195, 0.07, { top: -0.4 }), ...burst(4, 0.4, 0.165, 0.06, { top: -1.12 })]);
    part(knee, dark, [slab(0.3, 0.1, 0.62, { k: 0.6, top: -0.46, z: 0.2 })]); // nẹp ống chân
    const foot = joint(knee, 0, -LEG.shin);
    part(foot, wrap, [
      slab(0.36, 0.46, 0.34, { k: 1.1, kt: 1.15, top: 0.06 }),
      slab(0.23, 0.46, 0.18, { k: 1.1, top: -0.1, x: s * 0.08, z: 0.36 }), slab(0.12, 0.4, 0.17, { k: 1.1, top: -0.11, x: -s * 0.14, z: 0.34 })
    ]);
    feet.push(foot);
  });

  // TÀ ÁO: ngắn tới giữa đùi; áo khoác của skin thì dài quá gối
  const panel = (...a) => clothPanel(c, ...a);
  c.cloth = look.coat
    ? [panel(Math.PI, 0.5, 0.85, 1.3, cloth, accent, 2, true), ...[-1, 1].flatMap((s, i) => [
        panel(s * 0.75, 0.5, 0.5, 1.2, cloth, accent, i, true), panel(s * 1.95, 0.5, 0.7, 1.25, cloth, accent, i, true)])]
    : [panel(0, 0.5, 0.42, 1.25, cloth, accent, 2), panel(Math.PI, 0.5, 0.62, 1.3, cloth, accent, 2),
        ...[-1, 1].flatMap((s, i) => [panel(s * 1.0, 0.5, 0.46, 0.85, cloth, accent, i), panel(s * 2.1, 0.5, 0.5, 1.0, cloth, accent, i)])];
  finishBody(c, { elbows, feet, dim: LEG, style: NINJA });
  c.blockBody.chest = chest;

  // Quần áo đổi màu theo dạng trăng (người dùng): Trăng Khuất màu tối theo phe, Trăng Tròn TRẮNG.
  // Viền / khăn màu phe giữ nguyên để vẫn nhận ra phe.
  const W = look.full ?? FULL_LOOK;
  c.outfit = [
    { mat: top, dark: P.torso, full: W.torso },
    { mat: cloth, dark: P.hood, full: W.hood },
    { mat: hood, dark: P.hood, full: W.hood },
    { mat: pants, dark: P.legs, full: W.legs },
    { mat: wrap, dark: P.legs, full: W.legs }
  ];
}

export class MoonShadow extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Selyx',
      ...opts,
      kit: SHADOW_SKILLS,
      stats: SHADOW_STATS,
      championId: 'shadow',
      palette: SHADOW_PALETTES[team] || SHADOW_PALETTES.blue
    });
    this.autoFire = true;      // máy tính: giữ chuột trái = phi liên tục
    this.form = 'dark';        // 'dark' (Trăng Khuất) | 'full' (Trăng Tròn)
    this.shots = [];           // phi tiêu đang bay (đánh thường)
    this.volleys = [];         // Z / X đang phi liên tục: { key, wave, timer, ... }
    this.blades = [];          // phi tiêu của Z / X đang bay
    this.marks = new Map();    // Ảnh Ấn: mục tiêu -> { count, timer, group, meshes[] }
    this.effects = [];         // hiệu ứng tạm: { timer, duration, delay, tick(k), dispose() }
    this.applyFormLook();
  }

  // ---------- MÔ HÌNH: thân ghép khối + phi tiêu trên 2 tay ----------
  buildModel() {
    super.buildModel();
    // Vật liệu phi tiêu dùng chung (không đưa vào this.materials để khỏi mờ theo bụi cỏ)
    this.starMats = { dark: new THREE.MeshBasicMaterial({ color: DARK, side: THREE.DoubleSide }), full: new THREE.MeshBasicMaterial({ color: MOON, side: THREE.DoubleSide }) };
    for (const m of Object.values(this.starMats)) m.userData.shared = true;
    buildSelyxBody(this);

    // Phi tiêu kẹp trong bàn tay (xoay tròn): tay trước (trái) co lên trước mặt để phi
    const [left, right] = this.blockBody.elbows;
    this.handStar = new THREE.Mesh(starGeo, this.starMats.dark);
    this.frontStar = new THREE.Mesh(starGeo, this.starMats.dark);
    for (const [star, el] of [[this.handStar, right], [this.frontStar, left]]) {
      star.scale.setScalar(0.52);
      star.position.set(0, -1.0, 0.26);
      star.rotation.x = Math.PI / 2;
      el.add(star);
    }
  }

  // Đổi hình theo dạng trăng: màu quần áo, màu phi tiêu trên tay
  applyFormLook() {
    if (!this.outfit) return;
    const full = this.isFullMoon;
    for (const o of this.outfit) o.mat.color.setHex(full ? o.full : o.dark);
    this.handStar.material = this.frontStar.material = this.moonBadge.material = full ? this.starMats.full : this.starMats.dark;
  }

  // ---------- DẠNG TRĂNG ----------
  get isFullMoon() {
    return this.form === 'full';
  }

  setForm(form) {
    if (form !== 'dark' && form !== 'full') return;
    this.form = form;
    this.applyFormLook();
  }

  get damageMultiplier() {
    const M = SHADOW_SKILLS.MOON;
    return this.isFullMoon ? M.fullDamage : M.darkDamage;
  }

  get moveSpeedMultiplier() {
    return this.isFullMoon ? 1 + SHADOW_SKILLS.MOON.fullSpeedBonus : 1;
  }

  dmg(base) {
    return Math.round(base * this.damageMultiplier);
  }

  // Z ở dạng Trăng Tròn có vùng chỉ báo riêng (tốc biến xa hơn, quạt nhỏ hơn)
  isRecast(key) {
    return key === 'Z' && this.isFullMoon;
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  foes(targets) {
    return this.getSkillTargets(targets).filter(u => !u.isStructure && !u.isDead);
  }

  addEffect(duration, tick, dispose, delay = 0) {
    this.effects.push({ timer: 0, duration, delay, tick, dispose });
  }

  // Tốc biến tức thời theo hướng (bị giam thì đứng nguyên). Trả về true nếu có dịch chuyển.
  blink(dir, dist) {
    if (this.isMobilityLocked || dist <= 0) return false;
    const from = this.position.clone().setY(0);
    const dest = from.clone().addScaledVector(dir, dist);
    this.world?.clampToBounds(dest, this.hitRadius);
    this.isDashing = false;
    this.isGrounded = true;
    this.jumpVelocity = 0;
    this.position.copy(dest);
    this.group.position.copy(dest);
    this.spawnAfterimage(from, dest);
    return true;
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castFan(aimPoint, vfx, targets, camera);
    if (key === 'X') return this.castWheel(aimPoint, vfx, targets, camera);
    if (key === 'C') return this.castMoonShift(camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  // ---------- ĐÁNH THƯỜNG: NGUYỆT TIÊU ----------
  // Bay thẳng theo hướng nhìn; hỗ trợ ngắm như Tiễn Nữ.
  // Trăng Khuất: bay chậm, trúng mục tiêu đầu tiên. Trăng Tròn: bay nhanh, xuyên qua lính (trúng tất cả), dừng ở tướng / trụ.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = SHADOW_SKILLS.M1;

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

    const full = this.isFullMoon;
    const finisher = this.comboIndex === 3;
    const mesh = new THREE.Mesh(this.shotGeo ?? starGeo, full ? this.starMats.full : this.starMats.dark);
    mesh.scale.setScalar(finisher ? 0.62 : 0.45);
    const muzzle = 1.2;
    mesh.position.copy(this.position).addScaledVector(dir, muzzle).setY(2.8);
    this.scene.add(mesh);
    this.shots.push({
      mesh, dir: dir.clone(), traveled: 0, maxTravel: cfg.range - muzzle,
      speed: full ? cfg.speedFull : cfg.speedDark, full, pierced: new Set(), trailCd: 0,
      damage: this.dmg(finisher ? cfg.finisherDamage : cfg.damage), kind: finisher ? 'crit' : 'basic'
    });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateShot(s, i, dt, vfx, targets) {
    const cfg = SHADOW_SKILLS.M1;
    const step = Math.min(s.speed * dt, s.maxTravel - s.traveled);
    const from = s.mesh.position.clone();
    s.mesh.position.addScaledVector(s.dir, step);
    s.mesh.rotation.y += dt * 30;
    s.trailCd -= dt;
    if (s.trailCd <= 0) {
      s.trailCd = s.full ? 0.02 : 0.03;
      this.spawnMote(s.mesh.position.clone().addScaledVector(s.dir, -0.5), s.full ? MOON : DARK, s.full ? 0.14 : 0.2, 0.25);
    }

    // Xét va chạm theo cả đoạn bay trong khung hình, theo thứ tự gần -> xa
    const hits = [];
    for (const t of this.getAttackTargets(targets)) {
      if (s.pierced.has(t)) continue;
      if (t.isStructure && s.traveled > TOWER.siegeReach) continue; // không bắn trụ từ ngoài tầm trụ
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      const along = THREE.MathUtils.clamp((t.position.x - from.x) * s.dir.x + (t.position.z - from.z) * s.dir.z, 0, step);
      const px = from.x + s.dir.x * along - t.position.x;
      const pz = from.z + s.dir.z * along - t.position.z;
      if (Math.hypot(px, pz) > cfg.hitRadius + r) continue;
      hits.push({ t, along });
    }
    hits.sort((a, b) => a.along - b.along);
    s.traveled += step;
    for (const { t, along } of hits) {
      const at = from.clone().addScaledVector(s.dir, along);
      t.takeDamage(s.damage, s.kind, this);
      soundFX.playHitImpact(s.kind === 'crit');
      if (vfx) vfx.spawnHitSparks(at.clone());
      this.spawnSpark(at, s.full ? MOON : DARK, s.kind === 'crit' ? 1.4 : 0.9);
      // Trăng Tròn: xuyên lính, bay tiếp
      if (s.full && t.isMinion) { s.pierced.add(t); continue; }
      if (!s.full && !t.isDead) this.addMark(t);
      this.removeShot(i);
      return;
    }
    if (s.traveled >= s.maxTravel - 1e-6) this.removeShot(i);
  }

  removeShot(i) {
    this.scene.remove(this.shots[i].mesh);
    this.shots.splice(i, 1);
  }

  // ---------- NỘI TẠI: ẢNH ẤN (chỉ Trăng Khuất) ----------
  marksOn(target) {
    return this.marks.get(target)?.count ?? 0;
  }

  get totalMarks() {
    let n = 0;
    for (const m of this.marks.values()) n += m.count;
    return n;
  }

  // Phi tiêu Trăng Khuất trúng tướng: cắm 1 ấn; đủ marksNeeded thì nổ thêm sát thương & xoá ấn
  addMark(target) {
    if (this.isPuppet) return;
    if (!(target.isChampion || target.isDummy) || target.isDead || !target.group) return;
    const P = SHADOW_SKILLS.PASSIVE;
    const n = this.marksOn(target) + 1;
    if (n >= P.marksNeeded) {
      this.clearMarks(target);
      this.spawnMarkBurst(target.position.clone());
      target.takeDamage(this.dmg(P.burstDamage), 'skill', this);
      return;
    }
    this.setMarks(target, n);
  }

  // Đặt số ấn trên mục tiêu (máy khách: theo chủ phòng)
  setMarks(target, n) {
    if (!target?.group) return;
    let m = this.marks.get(target);
    if (n <= 0) { if (m) this.clearMarks(target); return; }
    if (!m) {
      const group = new THREE.Group();
      group.position.y = 5.4;
      target.group.add(group);
      m = { count: 0, timer: 0, group, meshes: [] };
      this.marks.set(target, m);
    }
    m.count = n;
    m.timer = SHADOW_SKILLS.PASSIVE.duration;
    while (m.meshes.length < n) {
      const c = new THREE.Mesh(this.markGeo ?? crescentGeo, glowMat(this.markColor ?? DARK, 0.95)); // skin có thể đổi hình ấn
      c.scale.setScalar(0.42);
      m.group.add(c);
      m.meshes.push(c);
      this.spawnMote(target.position.clone().setY(5.4), DARK, 0.5, 0.3);
    }
    while (m.meshes.length > n) {
      const c = m.meshes.pop();
      m.group.remove(c);
      c.material.dispose();
    }
    // Rải đều quanh đầu, mặt trăng quay ra ngoài
    m.meshes.forEach((c, k) => {
      const a = (k / Math.max(1, n)) * Math.PI * 2;
      c.position.set(Math.sin(a) * 0.8, 0, Math.cos(a) * 0.8);
      c.rotation.y = a;
    });
  }

  clearMarks(target) {
    const m = this.marks.get(target);
    if (!m) return;
    m.group.parent?.remove(m.group);
    for (const c of m.meshes) c.material.dispose();
    this.marks.delete(target);
  }

  clearAllMarks() {
    for (const t of [...this.marks.keys()]) this.clearMarks(t);
  }

  updateMarks(dt) {
    for (const [t, m] of this.marks) {
      m.timer -= dt;
      if (t.isDead || m.timer <= 0) { this.clearMarks(t); continue; }
      m.group.rotation.y += dt * 2.5;
      // Nhấp nháy khi sắp tan
      const blink = m.timer < 0.8 ? 0.5 + 0.5 * Math.sin(this.animTime * 25) : 1;
      for (const c of m.meshes) c.material.opacity = 0.95 * blink;
    }
  }

  die(killer = null) {
    super.die(killer);
    this.clearAllMarks();
  }

  respawn() {
    super.respawn();
    this.clearAllMarks();
  }

  // ---------- Z: ẢNH BỘ TÁN TIÊU ----------
  castFan(aim, vfx, targets, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = SHADOW_SKILLS.Z;
    const full = this.isFullMoon;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.blink(dir, full ? cfg.blinkFull : cfg.blinkDark);

    const length = full ? cfg.fanLengthFull : cfg.fanLengthDark;
    const angle = full ? cfg.fanAngleFull : cfg.fanAngleDark;
    // Phi liên tục từng loạt theo hình quạt (updateVolleys tung từng loạt từ chỗ đứng hiện tại)
    this.volleys.push({ key: 'Z', dir: dir.clone(), full, length, angle, wave: 0, timer: 0, targets });
    this.spawnFanFlash(this.position.clone().setY(0), dir, length, angle, full, cfg.waves * cfg.waveInterval + length / cfg.bladeSpeed);
    this.castPoseTimer = 0.18;
    soundFX.playDash();
    soundFX.playPunchWhoosh(3);
    camera?.addShake?.(0.15);
    return true;
  }

  // ---------- PHI LIÊN TỤC (Z quạt, X vòng): tung từng loạt, mỗi phi tiêu bay thật ----------
  updateVolleys(dt) {
    for (let i = this.volleys.length - 1; i >= 0; i--) {
      const v = this.volleys[i];
      const cfg = SHADOW_SKILLS[v.key];
      if (this.isDead) { this.volleys.splice(i, 1); continue; }
      v.timer += dt;
      while (v.wave < cfg.waves && v.timer >= v.wave * cfg.waveInterval) {
        this.emitWave(v);
        v.wave++;
      }
      if (v.wave >= cfg.waves) this.volleys.splice(i, 1);
    }
  }

  emitWave(v) {
    const cfg = SHADOW_SKILLS[v.key];
    const origin = this.position.clone().setY(2.6);
    const hitSet = new Set(); // mỗi loạt trúng 1 mục tiêu tối đa 1 lần
    const damage = this.dmg(cfg.damagePerWave);
    const slow = v.key === 'X' && v.full;
    // Động tác: mỗi loạt phi bằng tay trước; X còn xoay người 1 vòng mỗi loạt
    this.throwTimer = 0.14;
    if (v.key === 'X') this.spinTimer = cfg.waveInterval;
    if (v.key === 'Z') {
      const n = v.full ? cfg.perWaveFull : cfg.perWaveDark;
      const yaw = Math.atan2(v.dir.x, v.dir.z);
      const step = v.angle / (n - 1);
      const off = v.wave % 2 ? step * 0.5 : 0; // loạt lẻ lệch nửa khe -> phủ kín quạt
      for (let k = 0; k < n; k++) {
        const a = yaw - v.angle / 2 + step * k + off;
        if (a > yaw + v.angle / 2 + 1e-6) continue;
        this.spawnBlade(origin, a, v.length, cfg, damage, hitSet, false, v.full, v.targets);
      }
      soundFX.playPunchWhoosh(v.wave % 4);
    } else {
      const n = cfg.perWave;
      const base = this.facingAngle + v.wave * (Math.PI / n); // mỗi vòng lệch nửa khe
      for (let k = 0; k < n; k++) {
        this.spawnBlade(origin, base + (k / n) * Math.PI * 2, cfg.radius, cfg, damage, hitSet, slow, v.full, v.targets);
      }
      this.spawnRing(this.position, 2.5, v.full ? MOON : DARK, 0.2);
      soundFX.playPunchWhoosh(v.wave % 4);
    }
  }

  spawnBlade(origin, ang, maxTravel, cfg, damage, hitSet, slow, full, targets) {
    const mesh = new THREE.Mesh(this.shotGeo ?? starGeo, full ? this.starMats.full : this.starMats.dark);
    mesh.scale.setScalar(0.5);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.blades.push({
      mesh, dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), traveled: 0, maxTravel,
      speed: cfg.bladeSpeed, hitRadius: cfg.hitRadius, damage, hitSet, slow, full, targets, trailCd: Math.random() * 0.05
    });
  }

  // Phi tiêu xuyên qua mục tiêu, trúng mọi kẻ địch trên đường (mỗi loạt 1 lần / mục tiêu)
  updateBlade(b, i, dt, targets) {
    const X = SHADOW_SKILLS.X;
    const step = Math.min(b.speed * dt, b.maxTravel - b.traveled);
    const from = b.mesh.position.clone();
    b.mesh.position.addScaledVector(b.dir, step);
    b.mesh.rotation.y += dt * 28;
    b.trailCd -= dt;
    if (b.trailCd <= 0) {
      b.trailCd = 0.06;
      this.spawnMote(b.mesh.position.clone(), b.full ? MOON : DARK, 0.16, 0.2);
    }
    for (const t of this.foes(targets ?? b.targets)) {
      if (b.hitSet.has(t)) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      const along = THREE.MathUtils.clamp((t.position.x - from.x) * b.dir.x + (t.position.z - from.z) * b.dir.z, 0, step);
      const px = from.x + b.dir.x * along - t.position.x;
      const pz = from.z + b.dir.z * along - t.position.z;
      if (Math.hypot(px, pz) > b.hitRadius + r) continue;
      b.hitSet.add(t);
      t.takeDamage(b.damage, 'skill', this);
      if (b.slow && !t.isDead) t.applySlow?.(X.slow, X.slowDuration);
      this.spawnSpark(from.clone().addScaledVector(b.dir, along), b.full ? MOON : DARK, 0.9);
    }
    b.traveled += step;
    if (b.traveled >= b.maxTravel - 1e-6) {
      this.scene.remove(b.mesh);
      this.blades.splice(i, 1);
    }
  }

  // ---------- X: NGUYỆT LUÂN TOÀN TIÊU ----------
  castWheel(aim, vfx, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = SHADOW_SKILLS.X;
    const full = this.isFullMoon;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.blink(dir, cfg.dashDistance);

    // Xoay vòng phi liên tục quanh người (vòng theo chỗ đứng hiện tại, vẫn chạy được)
    this.volleys.push({ key: 'X', full, wave: 0, timer: 0, targets });
    this.spawnWheelFlash(full, cfg.waves * cfg.waveInterval + cfg.radius / cfg.bladeSpeed);
    this.castPoseTimer = 0.15;
    soundFX.playDash();
    camera?.addShake?.(0.12);
    return true;
  }

  // ---------- C: NGUYỆT BIẾN ----------
  castMoonShift(camera) {
    if (!this.beginCast('C')) return false;
    this.setForm(this.isFullMoon ? 'dark' : 'full');
    this.spawnMoonFlash();
    this.castPoseTimer = 0.12;
    soundFX.playLeapLaunch();
    camera?.addShake?.(0.08);
    return true;
  }

  // ---------- HIỆU ỨNG ----------
  // Đốm sáng mờ dần
  spawnMote(pos, color, size = 0.2, life = 0.25, vel = null) {
    const m = new THREE.Mesh(sphereGeo, glowMat(color, 0.7));
    m.position.copy(pos);
    m.scale.setScalar(size);
    this.scene.add(m);
    const p0 = pos.clone();
    this.addEffect(life, (k) => {
      if (vel) m.position.set(p0.x + vel.x * k * life, p0.y + vel.y * k * life, p0.z + vel.z * k * life);
      m.scale.setScalar(size * (1 - 0.6 * k));
      m.material.opacity = 0.7 * (1 - k);
    }, () => { this.scene.remove(m); m.material.dispose(); });
  }

  // Chớp sáng hình sao 4 cánh khi trúng
  spawnSpark(pos, color, size = 1) {
    const s = new THREE.Mesh(starGeo, glowMat(color, 0.95));
    s.rotation.x = Math.PI / 2;
    s.position.copy(pos);
    this.scene.add(s);
    this.addEffect(0.22, (k) => {
      s.scale.setScalar(size * (0.4 + 1.2 * k));
      s.rotation.z += 0.2;
      s.material.opacity = 0.95 * (1 - k);
    }, () => { this.scene.remove(s); s.material.dispose(); });
  }

  spawnRing(pos, radius, color, duration = 0.3, y = 0.08) {
    const ring = flatMesh(ringGeo, glowMat(color, 0.9), y);
    ring.position.x = pos.x;
    ring.position.z = pos.z;
    ring.scale.setScalar(0.3);
    this.scene.add(ring);
    this.addEffect(duration, (k) => {
      ring.scale.setScalar(0.3 + radius * Math.sqrt(k));
      ring.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(ring); ring.material.dispose(); });
  }

  // Tốc biến: chuỗi bóng mờ từ chỗ cũ tới chỗ mới + vòng ở 2 đầu
  spawnAfterimage(from, to) {
    const color = this.isFullMoon ? MOON : DARK;
    const seg = to.clone().sub(from);
    const n = Math.max(3, Math.round(seg.length() * 1.5));
    for (let i = 0; i <= n; i++) {
      const p = from.clone().addScaledVector(seg, i / n);
      for (const y of [1.6, 2.8, 4.0]) this.spawnMote(p.clone().setY(y), color, 0.35 - 0.05 * (y - 1.6), 0.3 + 0.15 * (i / n));
    }
    // Bóng người mờ ở chỗ cũ
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.6, 0.9), glowMat(this.isFullMoon ? MOON : DARK_DEEP, 0.45));
    ghost.position.set(from.x, 2.4, from.z);
    ghost.rotation.y = this.currentYaw;
    this.scene.add(ghost);
    this.addEffect(0.35, (k) => {
      ghost.material.opacity = 0.45 * (1 - k);
      ghost.scale.y = 1 + 0.3 * k;
    }, () => { this.scene.remove(ghost); ghost.geometry.dispose(); ghost.material.dispose(); });
    this.spawnRing(from, 1.6, color, 0.25);
    this.spawnRing(to, 2.2, color, 0.3);
  }

  // Z: vùng quạt mờ trên đất trong lúc phi (báo vùng phi tiêu sẽ bay qua)
  spawnFanFlash(origin, dir, length, angle, full, duration) {
    const color = full ? MOON : DARK;
    const holder = new THREE.Group();
    holder.position.set(origin.x, 0, origin.z);
    holder.rotation.y = Math.atan2(dir.x, dir.z);
    const start = -Math.PI / 2 - angle / 2; // tâm quạt hướng về +Z (như vùng chỉ báo 'sector')
    const fill = flatMesh(new THREE.CircleGeometry(length, 40, start, angle), glowMat(full ? MOON : DARK_DEEP, 0.25));
    const edge = flatMesh(new THREE.RingGeometry(length - 0.35, length, 40, 1, start, angle), glowMat(color, 0.8), 0.08);
    holder.add(fill, edge);
    this.scene.add(holder);
    this.addEffect(duration, (k) => {
      const fade = k < 0.75 ? 1 : (1 - k) / 0.25;
      fill.material.opacity = (0.18 + 0.07 * Math.sin(k * 40)) * fade;
      edge.material.opacity = 0.8 * fade;
    }, () => { this.scene.remove(holder); disposeTree(holder); });
  }

  // X: vòng mờ dưới chân theo người trong lúc xoay phi tiêu
  spawnWheelFlash(full, duration) {
    const cfg = SHADOW_SKILLS.X;
    const color = full ? MOON : DARK;
    const disc = flatMesh(circleGeo, glowMat(full ? MOON : DARK_DEEP, 0.22));
    const edge = flatMesh(ringGeo, glowMat(color, 0.7), 0.08);
    this.scene.add(disc, edge);
    this.addEffect(duration, (k) => {
      const c = this.position;
      const fade = k < 0.75 ? 1 : (1 - k) / 0.25;
      disc.position.set(c.x, 0.06, c.z);
      edge.position.set(c.x, 0.08, c.z);
      disc.scale.setScalar(cfg.radius);
      edge.scale.setScalar(cfg.radius);
      edge.rotation.z += 0.1;
      disc.material.opacity = 0.22 * fade;
      edge.material.opacity = 0.7 * fade;
    }, () => {
      for (const m of [disc, edge]) { this.scene.remove(m); m.material.dispose(); }
    });
  }

  // C: vòng ánh trăng toả ra + vầng trăng lớn mọc lên rồi tan
  spawnMoonFlash() {
    const full = this.isFullMoon; // dạng MỚI
    const color = full ? MOON : DARK;
    const r = SHADOW_SKILLS.C.flashRadius;
    this.spawnRing(this.position, r, color, 0.4);
    this.spawnRing(this.position, r * 0.6, SILVER, 0.3, 0.1);
    const big = new THREE.Mesh(full ? circleGeo : crescentGeo, glowMat(color, 0.85));
    this.scene.add(big);
    this.addEffect(0.6, (k) => {
      big.position.set(this.position.x, 5 + 2.5 * k, this.position.z);
      big.lookAt(big.position.x, big.position.y, big.position.z + 1);
      big.scale.setScalar(1 + 1.6 * k);
      big.material.opacity = 0.85 * (1 - k);
    }, () => { this.scene.remove(big); big.material.dispose(); });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const p = new THREE.Vector3(this.position.x + Math.sin(a) * 1.2, 0.6, this.position.z + Math.cos(a) * 1.2);
      this.spawnMote(p, color, 0.22, 0.55, new THREE.Vector3(Math.sin(a) * 3, 9, Math.cos(a) * 3));
    }
  }

  // Ảnh Ấn nổ: quả cầu bóng tối co lại rồi bung ra
  spawnMarkBurst(pos) {
    const orb = new THREE.Mesh(sphereGeo, glowMat(DARK, 0.8));
    orb.position.set(pos.x, 2.8, pos.z);
    this.scene.add(orb);
    this.addEffect(0.35, (k) => {
      const s = k < 0.4 ? 1.8 * (1 - k / 0.4) + 0.4 : 0.4 + 3.2 * (k - 0.4) / 0.6;
      orb.scale.setScalar(s);
      orb.material.opacity = k < 0.4 ? 0.8 : 0.8 * (1 - (k - 0.4) / 0.6);
    }, () => { this.scene.remove(orb); orb.material.dispose(); });
    this.spawnRing(pos, 3, DARK, 0.35);
    this.spawnSpark(pos.clone().setY(3), DARK, 2.2);
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    for (let i = this.shots.length - 1; i >= 0; i--) this.updateShot(this.shots[i], i, dt, vfx, targets);
    this.updateVolleys(dt);
    for (let i = this.blades.length - 1; i >= 0; i--) this.updateBlade(this.blades[i], i, dt, targets);
    this.updateMarks(dt);

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      if (e.delay > 0) { e.delay -= dt; continue; }
      e.timer += dt;
      const k = Math.min(1, e.timer / e.duration);
      e.tick(k);
      if (k >= 1) {
        e.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  // ---------- TƯ THẾ: vung tay phi tiêu, khăn quàng bay theo nhịp chạy ----------
  // Tay trước (trái) luôn co lên trước mặt cầm phi tiêu; tay phải phi. Z: 2 tay vung luân phiên mỗi loạt,
  // X: xoay người 1 vòng mỗi loạt, C: giơ 2 tay.
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (!this.handStar) return;
    if (this.throwTimer > 0) this.throwTimer = Math.max(0, this.throwTimer - dt);
    if (this.spinTimer > 0) this.spinTimer = Math.max(0, this.spinTimer - dt);
    if (this.isDead) return;

    const punching = this.isPunching && this.punchTimer > 0;
    const skillThrow = this.throwTimer > 0;
    // PHI BẰNG TAY TRƯỚC đang co (người dùng): giật ngược lên qua vai, khuỷu gập hết cỡ,
    // rồi quất mạnh ra trước, khuỷu duỗi thẳng, tay mở ra ngoài lúc buông phi tiêu
    const flick = (t, dur) => {
      const p = 1 - t / dur;
      if (p < 0.3) return { x: -1.0 - (p / 0.3) * 1.5, z: 0.25, el: -1.5 - (p / 0.3) * 0.5 };
      const q = (p - 0.3) / 0.7;
      const e = 1 - (1 - q) * (1 - q);
      return { x: -2.5 + e * 1.0, z: 0.25 * (1 - e), el: -2.0 * (1 - e) };
    };
    const el = this.blockBody.elbows;
    const k = Math.min(1, 25 * dt);

    // Tay phải: để tự nhiên (chạy vung theo nhịp), giơ lên khi niệm chiêu
    if (this.castPoseTimer > 0 && !punching && !skillThrow) this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -2.3, k);

    // Tay trước: luôn co lên trước mặt cầm phi tiêu; đánh thường / mỗi loạt chiêu thì phi bằng tay này
    let leftThrow = false;
    if (punching || skillThrow) {
      const f = punching ? flick(this.punchTimer, 0.22) : flick(this.throwTimer, 0.14);
      this.leftShoulder.rotation.x = f.x;
      this.leftShoulder.rotation.z = f.z;
      this.frontPose = f.x;
      this.frontElbow = el[0].rotation.x = f.el;
      // Tay kia vung ra sau lấy đà
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, 0.55, k);
      el[1].rotation.x = THREE.MathUtils.lerp(el[1].rotation.x, -0.7, k);
      leftThrow = true;
    } else {
      this.frontPose = THREE.MathUtils.lerp(this.frontPose ?? -0.8, this.castPoseTimer > 0 ? -2.6 : -0.8, k);
      this.frontElbow = THREE.MathUtils.lerp(this.frontElbow ?? -1.6, this.castPoseTimer > 0 ? -0.4 : -1.6, k);
      el[0].rotation.x = this.frontElbow;
      this.leftShoulder.rotation.x = this.frontPose;
      this.leftShoulder.rotation.z = 0.3; // hơi khép vào trước ngực
    }

    // X: xoay người theo từng vòng phi tiêu
    if (this.spinTimer > 0) this.root.rotation.y += (1 - this.spinTimer / SHADOW_SKILLS.X.waveInterval) * Math.PI * 2;

    this.handStar.visible = false; // chỉ tay trước cầm phi tiêu
    this.frontStar.rotation.y += dt * (leftThrow ? 30 : 6);
    this.frontStar.visible = !leftThrow;
    swayCloth(this, Math.min(1, 12 * dt));
    // Khăn quàng: từng khúc lượn sóng trễ dần về ngọn; chạy thì bay gần ngang, đứng yên rủ xuống
    const run = this.isMoving || this.isDashing, pitch = this.torso.rotation.x;
    this.scarfTails.forEach((tail, i) => tail.forEach((g, n) => {
      const wave = Math.sin(this.animTime * (run ? 11 : 2) - n * 0.9 + i * 1.7) * (run ? 0.16 : 0.05);
      const rest = n ? (run ? 0.06 : -0.05) : (run ? 1.05 : 0.42) - pitch; // gốc: bù độ nghiêng của thân
      g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, rest + wave, Math.min(1, 10 * dt));
      if (!n) g.rotation.z = (i ? 1 : -1) * 0.16;
    }));
  }

  // ---------- CHƠI QUA MẠNG ----------
  // Dạng trăng lúc tung chiêu: máy khách diễn lại Z / X đúng dạng, C đổi đúng chiều
  netCastState() {
    return { fm: this.isFullMoon ? 1 : 0 };
  }

  applyNetCastState(v) {
    if (v && 'fm' in v) this.setForm(v.fm ? 'full' : 'dark');
  }

  netExt(opp) {
    return { fm: this.isFullMoon ? 1 : 0, mk: opp ? this.marksOn(opp) : 0 };
  }

  applyNetExt(ext, opp) {
    const form = ext.fm ? 'full' : 'dark';
    if (form !== this.form) this.setForm(form);
    if (opp) this.setMarks(opp, ext.mk ?? 0);
  }
}
