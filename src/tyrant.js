import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { TYRANT_SKILLS, TYRANT_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stdMat } from './modelParts.js';
import { slab, burst, part, joint, useBulk, clearBody, finishBody } from './blockBody.js';
import { trapezoid } from './indicators.js';
import { lineHazard, shapeHazard } from './hazards.js';

// ========================================================
// TƯỚNG 3: THIÊN CUNG BẠO QUÂN (sát thủ, chạy nhanh gấp 1.5 lần)
//  Z - Phi Giáo          : phi giáo ánh sáng; trúng thì tốc biến tới mục tiêu
//                          và được phi thêm 1 lần nữa trong thời gian ngắn
//  X - Thánh Vực         : vòng sáng lớn tại chỗ; đứng trong vòng thì miễn mọi
//                          khống chế và tăng sát thương
//  C - Mặt Trời Phán Xét : mặt trời vàng hiện sau lưng, nạp năng lượng rồi bắn
//                          tia tử nhiệt thẳng theo hướng ngắm
// Đạn / hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

// Đồ trắng + vàng (phe đỏ ngả cam để phân biệt)
const TYRANT_PALETTES = {
  blue: { torso: 0xfbf8ef, legs: 0xf0c03c, accent: 0xffd54a, accentEmissive: 0x664400, skin: 0xf5cd30 },
  red: { torso: 0xfff0e8, legs: 0xf0a030, accent: 0xffa020, accentEmissive: 0x662200, skin: 0xf5cd30 }
};
const HAIR = 0xf3dc98; // tóc hơi ngả vàng

const GOLD = 0xffd54a;
const LIGHT = 0xfff6d0;
const SAPPHIRE = 0x5aa0ff; // xanh ngọc bích (skin Shine Emperor Aris)
const SUN_MIN = 0.3;  // bán kính mặt trời lúc mới hiện
const SUN_MAX = 2.6;  // bán kính khi nạp đầy

const sphereGeo = new THREE.SphereGeometry(1, 24, 18);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); // cao 1, dọc trục Y
const circleGeo = new THREE.CircleGeometry(1, 64);
const ringGeo = new THREE.RingGeometry(0.94, 1, 64);
const fxBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const featherGeo = new THREE.OctahedronGeometry(1, 0);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

// Ngọn giáo ánh sáng (dọc trục +Z, mũi ở +Z) - dùng cho giáo đang bay
function makeFlyingSpear(look) {
  const g = new THREE.Group();
  const body = buildSpear(null, look);
  body.position.z = -1.8; // tâm giáo về giữa thân
  g.add(body);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5.6, 10, 1, true), glowMat(GOLD, 0.35));
  glow.rotation.x = Math.PI / 2;
  g.add(glow);
  return g;
}

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !spearGeos.has(o.geometry) && o.geometry !== sphereGeo && o.geometry !== cylGeo && o.geometry !== circleGeo && o.geometry !== ringGeo && o.geometry !== fxBoxGeo && o.geometry !== featherGeo) {
      o.geometry.dispose();
    }
    if (o.material) o.material.dispose();
  });
}

// ---------- THÂN GHÉP KHỐI (19/12/2026) ----------
// Sát thủ ánh sáng: cao, mảnh, chân dài, thân trên để trần, dưới nhiều lớp tà trắng vàng dài tới cổ chân, không mặt.
// Đứng nghiêng người thủ giáo, chạy thì đổ hẳn người về trước, sải chân dài.
const SWIFT = {
  stand: { thigh: [-0.42, 0.22], knee: [0.5, 0.22], pitch: 0.02, armOut: 0.14, elbow: [-0.5, -0.95], spread: 0.1 },
  run: { base: -0.28, swing: 0.88, knee: 1.6, pitch: 0.16, roll: 0, elbow: -0.95, spread: 0.02, bob: 0.12 },
  cast: 0.16
};
const LEG = { thigh: 1.6, shin: 1.6, foot: 0.28, hipY: -0.25 };

// Huy hiệu mặt trời: 3 miếng vuông mỏng xoay chồng nhau thành sao 12 cánh, mặt hướng +Z
const sunBadge = (size, t = 0.08) => Array.from({ length: 3 }, (_, i) =>
  slab(size, size, t + i * 0.012, { top: (t + i * 0.012) / 2, rot: (i * Math.PI) / 6 }).rotateX(Math.PI / 2));

// Skin đổi qua skin.block: { skin, hair, trim, wrap, tail: màu; robe: mặc áo kín (không để trần); train: tà sau rộng; spear: màu giáo }
function buildSolvaBody(c) {
  const P = c.palette, look = c.skin?.block ?? {};
  const pants = c.leftThigh.material, skin = c.leftArm.children[0].material;
  const gold = stdMat(c, P.accent, { roughness: 0.65 });                                  // vải vàng
  const trim = stdMat(c, look.trim ?? 0xe0992a, { metalness: 0.35, roughness: 0.4 });                  // viền vàng sẫm
  const wrap = stdMat(c, look.wrap ?? 0xfffdf6, { roughness: 0.75 });                                  // vải quấn trắng
  const tail = look.tail ? stdMat(c, look.tail, { roughness: 0.7 }) : gold;               // vải 4 tà chéo
  const hair = stdMat(c, look.hair ?? HAIR, { roughness: 0.6 });
  const sun = stdMat(c, 0xff8c1a, { emissive: 0xff6a00, emissiveIntensity: 0.9, roughness: 0.3 });
  const tan = look.skin ?? 0xe9b184;
  c.head.material.color.setHex(tan); // da ngăm ấm: tách khỏi vải vàng
  skin.color.setHex(tan);
  if (!look.robe) c.torso.material.color.setHex(tan); // thân trên để trần
  Object.assign(c.torso.material, { roughness: 0.6, metalness: 0 });
  clearBody(c);

  // THÂN: 1 tấm vát xoay 4 lần, eo thon; hông xoè nhẹ
  useBulk({ x: 1.08, z: 0.8 });
  c.torso.geometry = mergeGeometries([
    ...burst(4, 1.55, 0.54, 1.85, { k: 0.5, top: 1.7 }),
    ...burst(4, 0.76, 0.32, 0.34, { k: 1.25, top: -0.1 })
  ]);
  part(c.torso, trim, burst(4, 0.94, 0.39, 0.1, { top: 0.12 }));
  part(c.torso, gold, burst(4, 0.98, 0.41, 0.2, { top: 0.02 }));       // đai vải
  // Cơ ngực, cơ bụng phía trước; bả vai & sống lưng phía sau (cho thân có bề dày khi nhìn nghiêng)
  const body = c.torso.material;
  const chest = joint(c.torso, 0, 1.12, 0.5), back = joint(c.torso, 0, 1.12, -0.5);
  chest.rotation.x = 0.16;
  back.rotation.x = -0.16;
  useBulk({ x: 1, z: 1 });
  part(chest, body, [-1, 1].flatMap((s) => [
    slab(0.6, 0.3, 0.52, { k: 0.8, kt: 0.75, top: 0.42, rot: s * 0.2, x: s * 0.33 }),
    ...(look.robe ? [] : [0, 1, 2]).map((i) => slab(0.27 - i * 0.02, 0.16, 0.24, { k: 0.9, kt: 0.8, top: -0.18 - i * 0.26, x: s * 0.155, z: -0.02 }))
  ]));
  part(back, body, [-1, 1].flatMap((s) => [
    slab(0.56, 0.28, 0.7, { k: 0.55, kt: 0.6, top: 0.44, rot: -s * 0.2, x: s * 0.36 }),
    slab(0.22, 0.14, 0.85, { k: 0.8, top: -0.2, x: s * 0.13 })
  ]));
  // Vòng cổ vàng đeo mặt trời
  useBulk({ x: 1.08, z: 0.95 });
  part(c.torso, trim, burst(4, 0.98, 0.41, 0.13, { k: 1.12, top: 1.8 }));
  part(c.torso, skin, burst(2, 0.5, 0.5, 0.4, { top: 2.0 }));
  useBulk({ x: 1, z: 1 });
  if (!look.robe) {
    part(chest, trim, sunBadge(0.42, 0.1)).position.set(0, 0.3, 0.2);
    part(chest, sun, sunBadge(0.22, 0.1)).position.set(0, 0.3, 0.26);
  }

  // ĐẦU: không mặt; tóc là các tấm lệch nhau vuốt ra sau
  c.head.scale.setScalar(0.56);
  c.head.position.set(0, 2.16, 0.04);
  useBulk({ x: 1, z: 1 });
  part(c.head, hair, [
    slab(1.4, 1.4, 0.34, { k: 1.02, top: 0.86 }), slab(1.15, 1.1, 0.26, { k: 1.2, kt: 1.2, top: 1.06, rot: 0.25, z: -0.05 }),
    slab(1.42, 0.34, 1.25, { k: 0.75, top: 0.75, z: -0.58 }),
    ...[-1, 1].map((s) => slab(0.2, 0.8, 0.95, { k: 0.8, kt: 0.5, top: 0.72, x: s * 0.64, z: -0.02 }))
  ]);
  for (const [x, y, z, rx, rz, h] of [[-0.36, 0.72, 0.66, 0.12, 0.45, 0.5], [0.08, 0.74, 0.69, 0.1, -0.3, 0.62], [0.46, 0.72, 0.64, 0.12, -0.6, 0.48], // mái
    [-0.38, 0.95, -0.5, 1.25, 0.25, 0.95], [0.36, 0.98, -0.5, 1.35, -0.25, 1.05], [0, 0.6, -0.62, 0.95, 0, 1.05], [-0.3, 0.2, -0.64, 0.6, 0.15, 0.95], [0.32, 0.22, -0.64, 0.65, -0.15, 0.9]]) {                              // lọn vuốt sau
    const lock = part(c.head, hair, [slab(z < 0 ? 0.62 : 0.4, z < 0 ? 0.42 : 0.2, h, { k: 0.25, kt: 0.4 })]);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, 0, rz);
  }

  const elbows = [], feet = [];
  [['left', -1], ['right', 1]].forEach(([n, s]) => {
    // TAY: để trần, vòng vàng ở bắp tay, bao cổ tay vàng
    const sh = c[n + 'Shoulder'], arm = c[n + 'Arm'];
    sh.position.set(s * 0.98, 1.34, 0);
    useBulk({ x: 1, z: 1.12 });
    arm.geometry = mergeGeometries([
      slab(0.5, 0.56, 0.62, { top: 0.26, x: -s * 0.16 }),
      ...burst(2, 0.46, 0.4, 1.1, { k: 0.82, kt: 0.82, top: 0.08, x: s * 0.1 })
    ]);
    part(sh, body, burst(2, 0.58, 0.5, 0.52, { k: 0.85, kt: 0.85, top: 0.34, rot: s * 0.2, x: s * 0.08 })); // cơ vai
    part(sh, trim, burst(4, 0.62, 0.26, 0.14, { top: -0.3, x: s * 0.1 }));                                     // vòng bắp tay
    const el = joint(arm, s * 0.1, -0.98);
    part(el, body, burst(2, 0.42, 0.36, 0.3, { top: 0.12 }));
    part(el, gold, burst(4, 0.5, 0.21, 0.42, { k: 0.82, kt: 0.82, top: -0.12 }));                              // bao cổ tay
    part(el, trim, [...burst(4, 0.55, 0.23, 0.07, { top: -0.1 }), ...burst(4, 0.48, 0.2, 0.07, { top: -0.48 })]);
    part(el, wrap, burst(2, 0.36, 0.3, 0.3, { top: -0.44 }));
    part(el, skin, [slab(0.42, 0.46, 0.36, { k: 0.85, kt: 0.85, top: -0.68 })]);
    elbows.push(el);

    // CHÂN: quần vải phồng ở đùi, ống chân quấn trắng ôm gọn
    const hip = c[n + 'Hip'], knee = c[n + 'Knee'];
    hip.position.set(s * 0.34, LEG.hipY, 0);
    useBulk({ x: 1, z: 1.12 });
    c[n + 'Thigh'].geometry = mergeGeometries(burst(4, 0.62, 0.26, LEG.thigh + 0.14, { k: 0.86, kt: 0.86, top: 0.06 }));
    knee.position.set(0, -LEG.thigh, 0);
    c[n + 'Shin'].geometry = mergeGeometries(burst(4, 0.56, 0.24, 0.62, { k: 0.8, kt: 0.8, top: 0.1 }));
    part(knee, wrap, [...burst(4, 0.42, 0.18, LEG.shin - 0.4, { k: 0.74, kt: 0.74, top: -0.4 }), slab(0.28, 0.26, 0.75, { k: 0.5, kt: 0.2, top: -0.5, z: -0.12 })]);
    part(knee, trim, [...burst(4, 0.5, 0.21, 0.09, { top: -0.48 }), ...burst(4, 0.4, 0.17, 0.07, { top: -1.12 })]);
    const foot = joint(knee, 0, -LEG.shin);
    part(foot, wrap, [slab(0.38, 0.46, 0.34, { k: 1.1, kt: 1.15, top: 0.06 })]);
    part(foot, gold, [slab(0.34, 0.56, 0.17, { k: 1.15, top: -0.11, z: 0.38 })]);
    feet.push(foot);
  });

  // TÀ ÁO NHIỀU LỚP quanh hông: 1 lớp ngắn cố định, 4 tà chéo tới quá gối, tà trước & sau 2 khúc dài tới cổ chân.
  // yaw: hướng tà quay ra; leg: chân nâng tà này lên (2: cả hai chân)
  useBulk({ x: 1.08, z: 0.95 });
  part(c.torso, gold, burst(4, 0.9, 0.37, 0.5, { k: 1.4, kt: 1.4, top: -0.04 }));
  part(c.torso, trim, burst(4, 1.27, 0.525, 0.07, { top: -0.5 }));
  useBulk({ x: 1, z: 1 });
  part(c.torso, trim, sunBadge(0.36, 0.1)).position.set(0, -0.08, 0.52); // khoá đai mặt trời
  const panel = (yaw, r, w, h, mat, edge, leg, low) => {
    const base = joint(c.torso, Math.sin(yaw) * r, -0.14, Math.cos(yaw) * r * 0.9);
    base.rotation.y = yaw;
    const up = joint(base, 0, 0);
    const cloth = (g, wTop, k, hem) => {
      part(g, edge, [slab(wTop + 0.1, 0.05, h + 0.03, { k }), ...(hem ? [slab((wTop + 0.1) * k, 0.12, 0.1, { top: -h + 0.08 })] : [])]);
      part(g, mat, [slab(wTop, 0.09, h + 0.02, { k })]);
    };
    cloth(up, w, 1.2, !low);
    const lo = low ? joint(up, 0, -h) : null;
    if (lo) cloth(lo, w * 1.2, 1.15, true);
    return { up, lo, yaw, leg };
  };
  c.cloth = [
    panel(0, 0.5, 0.5, 1.55, wrap, trim, 2, true),
    panel(Math.PI, 0.5, look.train ? 0.95 : 0.62, 1.55, wrap, trim, 2, true),
    ...[-1, 1].flatMap((s, i) => [panel(s * 0.95, 0.5, 0.5, 1.75, tail, trim, i), panel(s * 2.2, 0.5, 0.56, 2.0, tail, trim, i)])
  ];
  finishBody(c, { elbows, feet, dim: LEG, style: SWIFT, barLift: 2.25 }); // thanh máu nằm trên quả cầu
  c.blockBody.chest = chest; // skin gắn đồ lên mặt ngực
}

// Tà áo: rủ theo trọng lực, chân đá về phía nào thì đẩy tà phía đó lên, chạy thì tà sau tung ra.
// Góc tính trong hệ trục của thân: > 0 là hất ra ngoài.
function swayCloth(c, k) {
  const t = c.animTime, pitch = c.torso.rotation.x, run = c.isMoving || c.isDashing;
  const thigh = [c.leftHip.rotation.x, c.rightHip.rotation.x];
  const shin = [thigh[0] + c.leftKnee.rotation.x, thigh[1] + c.rightKnee.rotation.x];
  const push = (a, leg, cos) => (leg === 2 ? Math.max(-a[0] * cos, -a[1] * cos) : -a[leg] * cos);
  c.cloth.forEach(({ up, lo, yaw, leg }, i) => {
    const cos = Math.cos(yaw), wave = Math.sin(t * (run ? 10 : 1.8) + i * 1.1) * (run ? 0.06 : 0.02);
    const hang = pitch * cos + (run && cos < 0 ? 0.3 : 0) + (c.clothFlare ?? 0) + wave;
    const a = Math.min(1.35, Math.max(hang + 0.08, push(thigh, leg, cos) + 0.06));
    up.rotation.x = THREE.MathUtils.lerp(up.rotation.x, -a, k);
    if (!lo) return;
    const b = Math.max(hang, Math.min(0.9, push(shin, leg, cos)));
    lo.rotation.x = THREE.MathUtils.lerp(lo.rotation.x, a - b, k);
  });
}

// ---------- GIÁO MẶT TRỜI (ghép khối) ----------
// Dựng dọc trục đứng rồi ngả cho mũi hướng +Z. at(z): chỗ đặt theo chiều dài giáo, tay nắm ở z = 0.
let spearParts = null;
const spearGeos = new Set(); // dùng chung cho mọi cây giáo: không được dispose
function buildSpear(owner, look = {}) {
  if (!spearParts) {
    useBulk({ x: 1, z: 1 });
    const at = (z) => ({ top: -z });
    const ring = (z, w, h) => burst(2, w, w, h, at(z));
    const side = (s, w, h, z, x, tilt) => slab(w, 0.1, h, { k: 0.12, top: 0 }).rotateZ(s * tilt).translate(s * x, -z, 0);
    const flat = (geos) => { const g = mergeGeometries(geos.flat()).rotateX(-Math.PI / 2); spearGeos.add(g); return g; };
    spearParts = {
      shaft: flat([burst(2, 0.15, 0.15, 5.2, at(-1.8))]),
      dark: flat([[-0.42, -0.2, 0.02, 0.24].map((z) => ring(z, 0.2, 0.14)), ring(-1.15, 0.2, 0.3), ring(1.5, 0.2, 0.1), ring(1.7, 0.2, 0.1)].flat()),
      gold: flat([
        ring(-1.75, 0.26, 0.16), slab(0.26, 0.26, 0.5, { k: 0.08, kt: 0.08 }).rotateX(Math.PI).translate(0, 1.72, 0), // đốc nhọn
        ring(1.6, 0.25, 0.1), ring(2.75, 0.26, 0.14), burst(2, 0.2, 0.2, 0.5, { k: 1.5, kt: 1.5, top: -2.9 }),         // cổ giáo
        sunBadge(0.66, 0.16).map((g) => g.translate(0, -3.5, 0)),                                                       // mặt trời
        slab(0.3, 0.12, 0.42, { k: 2.3, top: -3.7 }), slab(0.69, 0.12, 1.45, { k: 0.04, top: -4.12 }),                 // lưỡi chính
        ...[-1, 1].flatMap((s) => [side(s, 0.2, 0.85, 3.5, 0.3, 0.75), side(s, 0.17, 0.75, 3.85, 0.72, -0.12)])        // 2 ngạnh cong
      ]),
      glow: flat([sunBadge(0.34, 0.24).map((g) => g.translate(0, -3.5, 0)), slab(0.14, 0.18, 0.4, { k: 1.8, top: -3.75 }), slab(0.25, 0.18, 1.15, { k: 0.05, top: -4.14 })])
    };
  }
  const g = new THREE.Group();
  const mats = {
    shaft: new THREE.MeshStandardMaterial({ color: look.shaft ?? 0xfff3d6, emissive: 0x6a5520, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: look.dark ?? 0x9a4a1c, roughness: 0.8 }),
    gold: new THREE.MeshStandardMaterial({ color: GOLD, emissive: 0x8a5a00, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 }),
    glow: new THREE.MeshBasicMaterial({ color: look.glow ?? 0xfffbe0 })
  };
  for (const n in mats) {
    const m = new THREE.Mesh(spearParts[n], mats[n]);
    m.castShadow = true;
    g.add(m);
    owner?.materials.push(mats[n]);
  }
  return g;
}

// Hướng giáo trong hệ trục của thân: mũi theo dir, mặt lưỡi quay theo face
const spearQuat = (dir, face) => {
  const z = new THREE.Vector3(...dir).normalize(), x = new THREE.Vector3(...face).cross(z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
};
const SPEAR_BACK = spearQuat([0.72, -0.69, 0.04], [0, 0, -1]); // chéo sau lưng: tay ở hông phải, mũi chúc xuống, đuôi nhô trên vai trái
const SPEAR_UP = spearQuat([0, 1, 0.08], [0, 0, -1]);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _h = new THREE.Quaternion();

export class SunTyrant extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Solva',
      ...opts,
      kit: TYRANT_SKILLS,
      stats: TYRANT_STATS,
      championId: 'tyrant',
      palette: TYRANT_PALETTES[team] || TYRANT_PALETTES.blue
    });

    this.spears = [];          // giáo đang bay
    this.zRecastTimer = 0;     // > 0: được phi giáo lần 2
    this.sanctuary = null;     // Thánh Vực đang tồn tại
    this.sun = null;           // mặt trời đang nạp / đang bắn
    this.effects = [];         // hiệu ứng tạm thời: { timer, duration, tick(t), dispose() }
    this.immuneFlashCd = 0;
    this.radiance = 0;         // nội tại Hào Quang: số bậc đang tụ (số thực 0..maxLevel)
    this.radianceIdle = 0;     // thời gian từ lúc thôi tụ
    this.gathering = false;    // đang giữ chuột tụ sáng (do điều khiển đặt)
  }

  // ---------- NỘI TẠI: HÀO QUANG (giữ chuột để tụ sáng) ----------
  get radianceMax() {
    return TYRANT_SKILLS.PASSIVE.maxLevel;
  }

  // Bậc sáng 0..4
  get radianceLevel() {
    return Math.floor(this.radiance + 1e-9);
  }

  // Đủ bậc tối đa: chiêu C kế tiếp được siêu buff
  get isEmpowered() {
    return this.radiance >= this.radianceMax - 1e-9;
  }

  // Điều khiển gọi: true khi đang giữ chuột trái quá ngưỡng
  setGathering(on) {
    this.gathering = !!on;
  }

  // Có đang thực sự tụ được không (còn hành động được, không đang ra chiêu)
  get isGathering() {
    return this.gathering && this.canAct && !this.isBusy && !this.isPunching;
  }

  // Đang tụ thì phải đứng yên
  applyMovement(moveDir, hasInput, sprint, dt) {
    super.applyMovement(moveDir, hasInput && !this.isGathering, sprint, dt);
  }

  // Đang tụ mà bị trúng đòn: mất bậc Hào Quang
  takeDamage(amount, kind = 'taken', source = null) {
    const gathering = this.isGathering;
    const actual = super.takeDamage(amount, kind, source);
    if (gathering && actual > 0 && !this.isDead && this.radiance > 0) {
      this.radiance = Math.max(0, this.radiance - TYRANT_SKILLS.PASSIVE.hitLossLevels);
      this.spawnRingFlash(this.position.clone(), 2.5, 0.25);
    }
    return actual;
  }

  // Sát thương tia C hiện tại (Thánh Vực + Hào Quang)
  beamDamage() {
    const base = this.dmg(TYRANT_SKILLS.C.damage);
    return this.isEmpowered ? Math.round(base * TYRANT_SKILLS.PASSIVE.ultMultiplier) : base;
  }

  updateRadiance(dt) {
    const P = TYRANT_SKILLS.PASSIVE;
    if (this.isGathering) {
      const before = this.radianceLevel;
      const wasFull = this.isEmpowered;
      this.radiance = Math.min(this.radianceMax, this.radiance + dt / P.secondsPerLevel);
      this.radianceIdle = 0;
      if (this.radianceLevel > before) this.spawnRingFlash(this.position.clone(), 2 + this.radianceLevel, 0.35);
      if (this.shine) this.shineGather(dt);
      if (!wasFull && this.isEmpowered) soundFX.playStunChime();
    } else {
      this.radianceIdle += dt;
      if (this.radiance > 0 && this.radianceIdle > P.decayDelay) {
        this.radiance = Math.max(0, this.radiance - P.decayPerSecond * dt);
      }
    }
    // Người càng sáng theo hào quang; đủ bậc thì rực lên nhấp nháy
    const k = this.radiance / this.radianceMax;
    const pulse = this.isEmpowered ? 0.75 + 0.25 * Math.sin(this.animTime * 10) : 1;
    for (const m of this.glowMats) m.emissiveIntensity = 0.9 * k * pulse;
    this.aura.visible = k > 0.01;
    this.aura.material.opacity = 0.32 * k * pulse;
    this.aura.scale.setScalar(2.4 + 1.2 * k * pulse);
  }

  // ---------- MÔ HÌNH: thân ghép khối + quả cầu cam trên đầu + giáo mặt trời ----------
  buildModel() {
    super.buildModel();
    buildSolvaBody(this);

    // Quả cầu cam phát sáng lơ lửng trên đỉnh đầu
    this.headOrb = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({
      color: 0xff8c1a, emissive: 0xff6a00, emissiveIntensity: 0.9, roughness: 0.3
    }));
    this.materials.push(this.headOrb.material);
    this.headOrbY = 1.95;
    this.headOrb.scale.setScalar(0.38);
    this.headOrb.position.y = this.headOrbY;
    const orbGlow = new THREE.Mesh(sphereGeo, glowMat(0xffa040, 0.35));
    orbGlow.scale.setScalar(1.7);
    this.headOrb.add(orbGlow);
    this.head.add(this.headOrb);

    // Giáo trên tay phải: bình thường vác chéo sau lưng, ra đòn thì vung ra trước (xem poseSpear)
    this.handSpear = new THREE.Group();
    this.handSpear.add(buildSpear(this, this.skin?.block?.spear));
    this.blockBody.elbows[1].add(this.handSpear);
    this.spearBack = 1;   // 1: đang vác sau lưng, 0: đang chĩa ra trước
    this.spearReady = 0;  // còn bao lâu nữa mới thu giáo về lưng

    // Hào quang: thân người phát sáng vàng (emissive) + quầng sáng bao quanh
    this.glowMats = this.materials.slice(0, 4); // đầu, thân, chân, da của lớp gốc
    for (const m of this.glowMats) {
      m.emissive = new THREE.Color(GOLD);
      m.emissiveIntensity = 0;
    }
    this.aura = new THREE.Mesh(sphereGeo, glowMat(GOLD, 0));
    this.aura.position.y = 3.0;
    this.aura.visible = false;
    this.group.add(this.aura);
  }

  // ---------- CẦM GIÁO ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (!this.handSpear) return;
    // Quả cầu cam nhấp nhô nhẹ, sáng rực hơn khi Hào Quang lên bậc
    this.headOrb.position.y = this.headOrbY + Math.sin(this.animTime * 3) * 0.07;
    this.headOrb.material.emissiveIntensity = 0.9 + 0.5 * (this.radiance / this.radianceMax);
    swayCloth(this, Math.min(1, 12 * dt));

    const el = this.blockBody.elbows, L = THREE.MathUtils.lerp;
    const punching = this.isPunching && this.punchTimer > 0;
    const active = punching || this.isGathering || this.isBlocking || this.castPoseTimer > 0 || (this.sun && !this.sun.fired) || this.spears.length > 0;
    // Đánh xong còn thủ giáo một lúc rồi mới thu về lưng (đánh liên tiếp không bị giật qua lại)
    this.spearReady = active ? 0.8 : Math.max(0, this.spearReady - dt);
    const out = this.spearReady > 0;
    this.spearBack = L(this.spearBack, out ? 0 : 1, Math.min(1, (out ? 40 : 9) * dt));

    let thrust = 0;
    if (punching) {
      // Co khuỷu lấy đà rồi duỗi thẳng tay đâm, tay trái co sau hông
      thrust = Math.sin((1 - this.punchTimer / 0.22) * Math.PI);
      this.rightShoulder.rotation.x = -0.35 - 1.1 * thrust;
      this.leftShoulder.rotation.x = L(this.leftShoulder.rotation.x, 0.3, Math.min(1, 20 * dt));
      el[1].rotation.x = -1.2 * (1 - thrust);
      el[0].rotation.x = -1.1;
    } else if (this.isGathering) {
      // Tụ sáng: giơ cao giáo lên trời
      const k = Math.min(1, 14 * dt);
      this.rightShoulder.rotation.x = L(this.rightShoulder.rotation.x, -2.9, k);
      this.leftShoulder.rotation.x = L(this.leftShoulder.rotation.x, -0.6, k);
      el[1].rotation.x = L(el[1].rotation.x, 0, k);
    } else if (!out) {
      // Vác giáo: tay phải đưa ra sau hông, giữ yên kể cả khi chạy
      const k = this.spearBack;
      this.rightShoulder.rotation.x = L(this.rightShoulder.rotation.x, 0.56, k);
      this.rightShoulder.rotation.z = L(this.rightShoulder.rotation.z, 0.16, k);
      el[1].rotation.x = L(el[1].rotation.x, -0.1, k);
    }
    this.poseSpear(thrust);
  }

  // Đặt hướng giáo theo hệ trục của thân rồi đổi sang hệ trục của bàn tay (tay xoay kiểu gì giáo vẫn đúng hướng).
  // up (0..1): dựng đứng giáo lên trời (hoạt cảnh của skin)
  poseSpear(thrust = 0, up = 0) {
    const k = this.spearBack * (1 - up);
    _m.makeRotationX(-0.12 - this.torso.rotation.x);          // chĩa ra trước, nằm ngang, mũi hơi chếch lên
    const q = _q.setFromRotationMatrix(_m);
    if (up > 0) q.slerp(SPEAR_UP, up);
    q.slerp(SPEAR_BACK, k);
    const hand = _h.copy(this.rightShoulder.quaternion).multiply(this.blockBody.elbows[1].quaternion).invert();
    this.handSpear.quaternion.copy(hand).multiply(q);
    // Vác sau lưng thì nắm gần mũi (lưỡi không chạm đất); đâm thì giáo phóng ra trước; giơ lên trời thì nắm sát mũi
    this.handSpear.position.set(0, 0, 1.6 * thrust - 2.1 * k - 2 * up).applyQuaternion(this.handSpear.quaternion);
    this.handSpear.position.y -= 0.86;
  }

  // Đánh thường: đâm giáo (logic trúng của lớp gốc) + hiệu ứng chém
  punch(vfx, targets) {
    const starting = this.canAct && !this.isPunching && !this.isDashing && !this.isLeaping && this.attackCooldown <= 0;
    const combo = this.comboIndex;
    const hit = super.punch(vfx, targets);
    if (starting) {
      this.spawnSlash(combo === 3);
      if (this.shine) this.shineSlash(combo === 3);
    }
    return hit;
  }

  // Vệt chém hình lưỡi liềm + vệt đâm thẳng phía trước
  spawnSlash(finisher) {
    const reach = TYRANT_SKILLS.M1.reach;
    const group = new THREE.Group();
    group.position.set(this.position.x, this.position.y + 2.4, this.position.z);
    group.rotation.y = this.facingAngle;
    // Nghiêng chéo, đổi chiều theo nhịp combo cho cảm giác vung qua lại
    group.rotation.z = (this.comboIndex % 2 === 0 ? 1 : -1) * 0.35;

    const arcLen = finisher ? 2.8 : 2.1;
    const outerR = reach * (finisher ? 1.35 : 1.15);
    const arcGeo = new THREE.RingGeometry(reach * 0.5, outerR, 32, 1, -Math.PI / 2 - arcLen / 2, arcLen);
    // Vàng đặc (không cộng sáng) để nổi trên nền sàn xanh
    const arc = new THREE.Mesh(arcGeo, new THREE.MeshBasicMaterial({
      color: GOLD, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide
    }));
    arc.rotation.x = -Math.PI / 2; // nằm ngang, cung hướng về phía trước (+Z)
    group.add(arc);
    // Viền sáng trắng ở mép ngoài lưỡi chém
    const edgeGeo = new THREE.RingGeometry(outerR - 0.45, outerR, 32, 1, -Math.PI / 2 - arcLen / 2, arcLen);
    const edge = new THREE.Mesh(edgeGeo, glowMat(0xffffff, 1.0));
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.02;
    group.add(edge);

    const streakGeo = new THREE.PlaneGeometry(finisher ? 0.9 : 0.6, reach + 1.5);
    streakGeo.translate(0, (reach + 1.5) / 2, 0);
    const streak = new THREE.Mesh(streakGeo, glowMat(LIGHT, 0.9));
    streak.rotation.x = Math.PI / 2; // trải về phía trước (+Z)
    group.add(streak);
    this.scene.add(group);

    const dur = finisher ? 0.3 : 0.22;
    this.addEffect(dur, (k) => {
      const s = 0.8 + 0.35 * k;
      arc.scale.set(s, s, 1);
      edge.scale.set(s, s, 1);
      const fade = 1 - k * k; // giữ sáng lâu rồi tắt nhanh
      arc.material.opacity = 0.75 * fade;
      edge.material.opacity = fade;
      streak.scale.y = 0.6 + 0.6 * k;
      streak.material.opacity = 0.9 * (1 - k) * (1 - k);
    }, () => {
      this.scene.remove(group);
      disposeTree(group);
    });
  }

  // ---------- TRẠNG THÁI ----------
  get isBusy() {
    return super.isBusy || !!(this.sun && !this.sun.fired);
  }

  // Đang đứng trong Thánh Vực của mình
  get inSanctuary() {
    const s = this.sanctuary;
    return !!(s && !this.isDead && horizontalDistance(this.position, s.center) <= TYRANT_SKILLS.X.radius);
  }

  get isUnstoppable() {
    return this.inSanctuary;
  }

  get damageMultiplier() {
    return this.inSanctuary ? 1 + TYRANT_SKILLS.X.damageBonus : 1;
  }

  dmg(base) {
    return Math.round(base * this.damageMultiplier);
  }

  // Lần phi giáo thứ 2: không tính hồi chiêu, tốn ít năng lượng
  getCooldown(key) {
    if (key === 'Z' && this.zRecastTimer > 0) return 0;
    return super.getCooldown(key);
  }

  hasManaFor(key) {
    if (key === 'Z' && this.zRecastTimer > 0) return this.mana.current >= TYRANT_SKILLS.Z.recastManaCost;
    return super.hasManaFor(key);
  }

  // ---------- MIỄN KHỐNG CHẾ TRONG THÁNH VỰC ----------
  showImmune() {
    if (this.immuneFlashCd > 0) return;
    this.immuneFlashCd = 0.3;
    this.spawnRingFlash(this.position.clone(), 2.2, 0.3);
  }

  applyStun(duration, vfx = null) {
    if (this.isUnstoppable) { this.showImmune(); return; }
    super.applyStun(duration, vfx);
  }

  pullTowards(targetPos, duration, stunDuration, vfx = null) {
    if (this.isUnstoppable) { this.showImmune(); return; }
    super.pullTowards(targetPos, duration, stunDuration, vfx);
  }

  knockback(dir, force, upVelocity = 0) {
    if (this.isUnstoppable) return;
    super.knockback(dir, force, upVelocity);
  }

  knockup(upVelocity, stunDuration, vfx = null) {
    if (this.isUnstoppable) { this.showImmune(); return; }
    super.knockup(upVelocity, stunDuration, vfx);
  }

  // Bị khống chế: huỷ tia đang nạp (không hoàn hồi chiêu)
  cancelActions() {
    super.cancelActions();
    if (this.sun && !this.sun.fired) this.removeSun();
  }

  die(killer = null) {
    super.die(killer);
    this.zRecastTimer = 0;
    this.radiance = 0;
    if (this.sun && !this.sun.fired) this.removeSun();
  }

  respawn() {
    super.respawn();
    this.zRecastTimer = 0;
    this.radiance = 0;
    this.removeSanctuary();
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castSpear(aimPoint, vfx, camera);
    if (key === 'X') return this.castSanctuary(vfx, camera);
    if (key === 'C') return this.castSunBeam(aimPoint, vfx, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSpear(aim, vfx, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSanctuary(vfx, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSunBeam(aim, vfx, camera); }

  // ---------- Z: PHI GIÁO ----------
  castSpear(aim, vfx, camera) {
    const cfg = TYRANT_SKILLS.Z;
    let isRecast = false;
    if (this.zRecastTimer > 0) {
      if (!this.canCast('Z')) return false;
      this.mana.spend(cfg.recastManaCost);
      this.zRecastTimer = 0;
      isRecast = true;
    } else if (!this.beginCast('Z')) {
      return false;
    }

    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.15;

    const mesh = makeFlyingSpear(this.skin?.block?.spear);
    mesh.position.copy(this.position).addScaledVector(dir, 1.0);
    mesh.position.y = 2.6;
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    if (this.shine) this.dressShineSpear(mesh, isRecast);
    if (isRecast) mesh.scale.setScalar(1.8); // giáo siêu xa: to hơn hẳn
    this.scene.add(mesh);
    // Lần phi 2: giáo siêu xa, nhanh, đau, không tốc biến
    this.spears.push({
      mesh, dir, traveled: 0, isRecast,
      range: isRecast ? cfg.superRange : cfg.range,
      speed: isRecast ? cfg.superSpeed : cfg.speed,
      hitRadius: isRecast ? cfg.superHitRadius : cfg.hitRadius,
      damage: isRecast ? cfg.superDamage : cfg.damage
    });
    if (isRecast) camera?.addShake?.(0.2);
    this.handSpear.visible = false;

    soundFX.playPullWhoosh();
    camera?.addShake?.(0.1);
    return true;
  }

  updateSpear(s, i, dt, vfx, targets, camera) {
    const cfg = TYRANT_SKILLS.Z;
    const step = s.speed * dt;
    s.mesh.position.addScaledVector(s.dir, step);
    s.traveled += step;
    s.trailCd = (s.trailCd ?? 0) - dt;
    if (s.trailCd <= 0) {
      s.trailCd = 0.02;
      this.spawnMote(s.mesh.position.clone().addScaledVector(s.dir, -1.5), s.isRecast ? 0xffa21f : GOLD, s.isRecast ? 0.45 : 0.25, 0.3, 0.3);
      if (this.shine) this.shineSpearTrail(s);
    }

    for (const target of this.getSkillTargets(targets)) {
      if (this.world && !this.world.canSee(this.team, target)) continue;
      const r = target.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(s.mesh.position, target.position) > s.hitRadius + r) continue;

      target.takeDamage(this.dmg(s.damage), 'skill', this);
      soundFX.playHitImpact(true);
      if (vfx) vfx.spawnHitSparks(s.mesh.position.clone());
      this.spawnRingFlash(target.position.clone(), s.isRecast ? 3.2 : 2.0, 0.3);
      this.spawnCrossFlare(target.position.clone().setY(2.8), s.isRecast ? 5 : 3, s.isRecast ? 0.4 : 0.28);
      if (this.shine) this.shineSpearHit(target.position.clone(), s.isRecast);

      if (!s.isRecast) {
        // Lần phi đầu: tốc biến tới mục tiêu (nếu còn hành động được và không bị giam) + được phi lần 2
        if (!this.isDead && this.canAct && !this.isMobilityLocked) this.blinkTo(target, vfx, camera);
        if (!this.isDead) this.zRecastTimer = cfg.recastWindow;
      } else {
        camera?.addShake?.(0.3); // giáo siêu xa: không tốc biến
      }

      this.removeSpear(i);
      return;
    }
    if (s.traveled >= s.range) this.removeSpear(i);
  }

  blinkTo(target, vfx, camera) {
    const cfg = TYRANT_SKILLS.Z;
    if (vfx) vfx.spawnDashGhost(this.root);
    this.spawnRingFlash(this.position.clone(), 1.6, 0.25);
    this.spawnFeathers(this.position, 6);

    // Đứng trước mặt mục tiêu (phía mình), cách tâm blinkOffset
    const back = new THREE.Vector3(this.position.x - target.position.x, 0, this.position.z - target.position.z);
    if (back.lengthSq() < 0.01) back.set(-Math.sin(this.facingAngle), 0, -Math.cos(this.facingAngle));
    back.normalize();
    const p = target.position.clone().addScaledVector(back, cfg.blinkOffset);
    p.y = 0;
    this.world?.clampToBounds(p, this.hitRadius);
    if (this.shine) this.shineBlink(this.position.clone(), p.clone());

    this.isDashing = false;
    this.isLeaping = false;
    this.isGrounded = true;
    this.jumpVelocity = 0;
    this.position.copy(p);
    this.group.position.copy(p);
    this.faceTowards(target.position);
    this.spawnRingFlash(p.clone(), 2.4, 0.3);
    this.spawnFeathers(p, 8);

    soundFX.playDash();
    camera?.addShake?.(0.15);
  }

  removeSpear(i) {
    const s = this.spears[i];
    this.scene.remove(s.mesh);
    disposeTree(s.mesh);
    this.spears.splice(i, 1);
    if (this.spears.length === 0 && this.handSpear) this.handSpear.visible = true;
  }

  // ---------- X: THÁNH VỰC ----------
  castSanctuary(vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = TYRANT_SKILLS.X;
    this.removeSanctuary();

    const center = this.position.clone().setY(0);
    const group = new THREE.Group();
    group.position.set(center.x, 0.05, center.z);

    const floor = new THREE.Mesh(circleGeo, glowMat(GOLD, 0.18));
    floor.rotation.x = -Math.PI / 2;
    floor.scale.setScalar(cfg.radius);
    group.add(floor);
    const edge = new THREE.Mesh(ringGeo, glowMat(LIGHT, 0.85));
    edge.rotation.x = -Math.PI / 2;
    edge.scale.setScalar(cfg.radius);
    group.add(edge);
    const inner = new THREE.Mesh(ringGeo, glowMat(GOLD, 0.5));
    inner.rotation.x = -Math.PI / 2;
    group.add(inner);
    // Bức tường sáng mờ quanh mép vòng
    const wall = new THREE.Mesh(cylGeo, glowMat(GOLD, 0.12));
    wall.scale.set(cfg.radius, 3.0, cfg.radius);
    wall.position.y = 1.5;
    group.add(wall);
    // Ấn mặt trời ở giữa: vòng + 12 tia, xoay chậm
    const glyph = new THREE.Group();
    const glyphRing = new THREE.Mesh(ringGeo, glowMat(LIGHT, 0.7));
    glyphRing.rotation.x = -Math.PI / 2;
    glyphRing.scale.setScalar(cfg.radius * 0.28);
    glyph.add(glyphRing);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const ray = new THREE.Mesh(fxBoxGeo, glowMat(GOLD, 0.6));
      const len = i % 2 ? cfg.radius * 0.18 : cfg.radius * 0.3;
      ray.scale.set(0.25, 0.02, len);
      ray.position.set(Math.sin(a) * (cfg.radius * 0.3 + len / 2), 0.01, Math.cos(a) * (cfg.radius * 0.3 + len / 2));
      ray.rotation.y = a;
      glyph.add(ray);
    }
    group.add(glyph);
    // 8 cột sáng quanh mép vòng
    const pillars = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pl = new THREE.Mesh(cylGeo, glowMat(LIGHT, 0.4));
      pl.scale.set(0.45, 7, 0.45);
      pl.position.set(Math.sin(a) * cfg.radius, 3.5, Math.cos(a) * cfg.radius);
      group.add(pl);
      pillars.push(pl);
    }
    this.scene.add(group);

    // trapped: đơn vị địch bị giam -> vòng xích sáng dưới chân
    this.sanctuary = { center, timer: cfg.duration, group, floor, edge, inner, wall, glyph, pillars, moteCd: 0, trapped: new Map() };
    if (this.shine) this.dressShineSanctuary(this.sanctuary);
    this.spawnFeathers(this.position, 10);
    this.updateCage();
    this.castPoseTimer = 0.2;

    soundFX.playEarthStomp();
    camera?.addShake?.(0.2);
    return true;
  }

  updateSanctuary(dt) {
    const s = this.sanctuary;
    if (!s) return;
    const cfg = TYRANT_SKILLS.X;
    s.timer -= dt;
    const life = s.timer / cfg.duration;
    // Vòng trong toả ra liên tục, sắp hết thì nhấp nháy
    const wave = (this.animTime * 0.8) % 1;
    s.inner.scale.setScalar(cfg.radius * wave);
    s.inner.material.opacity = 0.5 * (1 - wave);
    const blink = s.timer < 0.8 ? 0.5 + 0.5 * Math.sin(this.animTime * 30) : 1;
    s.floor.material.opacity = (0.12 + 0.06 * Math.sin(this.animTime * 4)) * blink;
    s.edge.material.opacity = 0.85 * blink;
    s.wall.material.opacity = 0.12 * blink;
    s.glyph.rotation.y += dt * 0.6;
    if (s.shine) this.updateShineSanctuary(s, dt, blink);
    s.pillars.forEach((pl, i) => {
      pl.material.opacity = (0.25 + 0.2 * Math.sin(this.animTime * 5 + i)) * blink;
      pl.scale.y = 7 * Math.min(1, (cfg.duration - s.timer) * 6); // mọc lên lúc mới bật
      pl.position.y = pl.scale.y / 2;
    });
    s.moteCd -= dt;
    if (s.moteCd <= 0) {
      s.moteCd = 0.05;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * cfg.radius;
      this.spawnMote(new THREE.Vector3(s.center.x + Math.sin(a) * r, 0.3, s.center.z + Math.cos(a) * r), Math.random() < 0.5 ? GOLD : LIGHT, 0.18, 3, 0.9);
    }
    if (life <= 0) { this.removeSanctuary(); return; }
    this.updateCage();
  }

  // GIAM: tướng địch (và hình nhân) ở trong vòng thì không ra được, chiêu di chuyển mất tác dụng.
  // Ai bước vào vòng khi Thánh Vực còn hiệu lực cũng bị giam luôn.
  updateCage() {
    const s = this.sanctuary;
    if (!s || !this.world) return;
    const R = TYRANT_SKILLS.X.radius;
    for (const u of this.world.enemiesOf(this.team)) {
      if (u.isStructure || u.isMinion || u.isDead) continue;
      if (!s.trapped.has(u) && horizontalDistance(u.position, s.center) <= R) {
        const mark = new THREE.Mesh(ringGeo, glowMat(GOLD, 0.9));
        mark.rotation.x = -Math.PI / 2;
        mark.scale.setScalar(1.8);
        this.scene.add(mark);
        s.trapped.set(u, mark);
      }
    }
    for (const [u, mark] of s.trapped) {
      if (u.isDead) {
        this.scene.remove(mark);
        mark.material.dispose();
        s.trapped.delete(u);
        continue;
      }
      u.lockMobility?.(0.2);
      // Bị đẩy ra mép thì kéo lại vào trong
      const r = u.hitRadius ?? CHAMPION.hitRadius;
      const off = new THREE.Vector3(u.position.x - s.center.x, 0, u.position.z - s.center.z);
      const maxD = R - r;
      if (off.length() > maxD) {
        off.setLength(maxD);
        u.position.x = s.center.x + off.x;
        u.position.z = s.center.z + off.z;
      }
      mark.position.set(u.position.x, 0.1, u.position.z);
      mark.material.opacity = 0.6 + 0.3 * Math.sin(this.animTime * 12);
    }
  }

  removeSanctuary() {
    const s = this.sanctuary;
    if (!s) return;
    for (const mark of s.trapped.values()) {
      this.scene.remove(mark);
      mark.material.dispose();
    }
    this.scene.remove(s.group);
    disposeTree(s.group);
    this.sanctuary = null;
  }

  // ---------- C: MẶT TRỜI PHÁN XÉT ----------
  castSunBeam(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = TYRANT_SKILLS.C;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = cfg.chargeTime + 0.15; // đứng yên trong lúc nạp

    // Mặt trời sau lưng, trên cao
    const sunPos = this.position.clone().addScaledVector(dir, -3.5);
    sunPos.y = 9.0;
    const sunGroup = new THREE.Group();
    sunGroup.position.copy(sunPos);
    const core = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    sunGroup.add(core);
    const halo = new THREE.Mesh(sphereGeo, glowMat(0xffb300, 0.55));
    halo.scale.setScalar(1.45);
    sunGroup.add(halo);
    const outer = new THREE.Mesh(sphereGeo, glowMat(0xff8c00, 0.22));
    outer.scale.setScalar(2.1);
    sunGroup.add(outer);
    const corona = new THREE.Mesh(ringGeo, glowMat(GOLD, 0.8));
    corona.scale.setScalar(2.6);
    sunGroup.add(corona);
    // Tia gai toả quanh mặt trời (xoay khi nạp)
    const spikes = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sp = new THREE.Mesh(fxBoxGeo, glowMat(i % 2 ? GOLD : LIGHT, 0.75));
      sp.scale.set(0.18, i % 2 ? 1.4 : 2.1, 0.05);
      sp.position.set(Math.sin(a) * 2.6, Math.cos(a) * 2.6, 0);
      sp.rotation.z = -a;
      spikes.add(sp);
    }
    sunGroup.add(spikes);
    sunGroup.scale.setScalar(0.2);
    this.scene.add(sunGroup);
    corona.lookAt(sunPos.clone().add(dir)); // vành sáng vuông góc với hướng bắn

    // Vệt báo trước trên mặt đất hình loa (đúng vùng tia sẽ quét)
    const telegraph = new THREE.Mesh(new THREE.ShapeGeometry(trapezoid(cfg.widthNear, cfg.widthFar, cfg.length)), glowMat(GOLD, 0.15));
    telegraph.rotation.order = 'YXZ';
    telegraph.rotation.y = Math.atan2(dir.x, dir.z);
    telegraph.rotation.x = Math.PI / 2;
    telegraph.position.set(this.position.x, 0.06, this.position.z);
    this.scene.add(telegraph);

    this.sun = { dir, origin: this.position.clone().setY(0), timer: 0, fired: false, sunGroup, corona, spikes, telegraph };
    if (this.shine) this.dressShineSun(this.sun);

    soundFX.playLeapLaunch();
    camera?.addShake?.(0.15);
    return true;
  }

  // Chiêu né được: giáo đang bay, vệt Mặt Trời Phán Xét đang nạp
  dodgeHazards() {
    const cfg = TYRANT_SKILLS;
    const list = this.spears.map(s => lineHazard(s, s.mesh.position, s.dir, s.range - s.traveled, s.hitRadius, s.speed));
    const s = this.sun;
    if (s && !s.fired) {
      list.push(shapeHazard(s, (pos, r) => this.inBeam(s.origin, s.dir, pos, r), cfg.C.chargeTime - s.timer, true));
    }
    return list;
  }

  // Vị trí pos (bán kính thân r) có nằm trong vùng tia hình loa không
  inBeam(origin, dir, pos, r) {
    const cfg = TYRANT_SKILLS.C;
    const to = new THREE.Vector3(pos.x - origin.x, 0, pos.z - origin.z);
    const along = to.dot(dir);
    if (along < -r || along > cfg.length + r) return false;
    const k = THREE.MathUtils.clamp(along / cfg.length, 0, 1);
    const half = (cfg.widthNear + (cfg.widthFar - cfg.widthNear) * k) / 2;
    const lateral = Math.abs(to.x * dir.z - to.z * dir.x);
    return lateral <= half + r;
  }

  updateSun(dt, vfx, targets, camera) {
    const s = this.sun;
    if (!s || s.fired) return;
    const cfg = TYRANT_SKILLS.C;
    s.timer += dt;
    const t = Math.min(1, s.timer / cfg.chargeTime);
    s.sunGroup.scale.setScalar(SUN_MIN + (SUN_MAX - SUN_MIN) * t * t);
    s.corona.rotateZ(dt * 6);
    // Tia gai luôn quay mặt về camera (nhìn từ cạnh chỉ thấy 1 vạch), xoay tròn
    s.spikeAngle = (s.spikeAngle || 0) - dt * 3;
    if (this.camera) s.spikes.quaternion.copy(this.camera.quaternion);
    s.spikes.rotateZ(s.spikeAngle);
    s.telegraph.material.opacity = 0.12 + 0.25 * t + 0.08 * Math.sin(this.animTime * 25);
    if (s.shine) this.updateShineSun(s, dt);

    // Kẻ địch đứng trong vệt sáng lúc nạp: chậm & không lướt được (ra khỏi vệt thì hết ngay)
    for (const u of this.getSkillTargets(targets)) {
      if (!this.inBeam(s.origin, s.dir, u.position, u.hitRadius ?? CHAMPION.hitRadius)) continue;
      u.applySlow?.(cfg.chargeSlow, 0.12);
      if (cfg.chargeLock) u.lockMobility?.(0.12);
    }

    if (t >= 1) this.fireBeam(vfx, targets, camera);
  }

  fireBeam(vfx, targets, camera) {
    const s = this.sun;
    const cfg = TYRANT_SKILLS.C;
    s.fired = true;

    // Đủ Hào Quang: siêu buff sát thương, dùng hết hào quang
    const empowered = this.isEmpowered;
    const damage = this.beamDamage();
    if (empowered) this.radiance = 0;
    this.onBeamFire?.(empowered); // giao diện: đủ Thiên Quang thì hiện chữ "THIÊN VƯƠNG PHÁN QUYẾT!"

    // Sát thương 1 lần: vùng hình loa phía trước
    for (const target of this.getSkillTargets(targets)) {
      if (!this.inBeam(s.origin, s.dir, target.position, target.hitRadius ?? CHAMPION.hitRadius)) continue;
      target.takeDamage(damage, 'ult', this);
      if (vfx) vfx.spawnHitSparks(target.position.clone().setY(2.5));
    }

    // Tia sáng hình loa khổng lồ: nhỏ ở mặt trời, toả to dần tới cuối đường bắn
    const from = s.sunGroup.position.clone();
    const to = s.origin.clone().addScaledVector(s.dir, cfg.length).setY(1.2);
    const seg = to.clone().sub(from);
    const len = seg.length();
    const mid = from.clone().addScaledVector(seg, 0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.clone().normalize());

    // Hình nón cụt: đáy trên (+Y, phía cuối tia) to, đáy dưới (phía mặt trời) nhỏ
    const farR = cfg.widthFar / 2, nearR = cfg.widthNear / 2;
    const coneGeo = new THREE.CylinderGeometry(1, nearR / farR, 1, 24, 1, true);
    const beamCore = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide }));
    const beamGlow = new THREE.Mesh(coneGeo, glowMat(empowered ? 0xff9d00 : GOLD, 0.6));
    // Lõi trắng bên trong (siêu buff: lõi dày hơn, quầng cam rực); quầng ngoài khớp vùng trúng
    const coreR = farR * (empowered ? 0.55 : 0.35);
    for (const [m, rad] of [[beamCore, coreR], [beamGlow, farR]]) {
      m.position.copy(mid);
      m.quaternion.copy(quat);
      m.scale.set(rad, len, rad);
      this.scene.add(m);
    }
    // Sóng xung kích ở gốc, chớp sáng ở cuối tia, hạt sáng dọc tia
    this.spawnRingFlash(s.origin.clone(), empowered ? 9 : 6, 0.45);
    this.spawnCrossFlare(to.clone().setY(3), empowered ? 9 : 6, 0.45);
    for (let i = 0; i < (empowered ? 30 : 18); i++) {
      const k = Math.random();
      const half = (cfg.widthNear + (cfg.widthFar - cfg.widthNear) * k) / 2;
      const p = s.origin.clone().addScaledVector(s.dir, cfg.length * k)
        .add(new THREE.Vector3(s.dir.z, 0, -s.dir.x).multiplyScalar((Math.random() - 0.5) * 2 * half));
      p.y = 0.5 + Math.random() * 2;
      this.spawnMote(p, Math.random() < 0.5 ? GOLD : LIGHT, 0.3 + Math.random() * 0.3, 3, 0.6);
    }
    if (s.shine) this.shineBeam(from, s.origin.clone(), s.dir.clone(), empowered);
    // Vệt cháy trên mặt đất
    const scorch = s.telegraph;
    scorch.material.color.setHex(LIGHT);
    scorch.material.opacity = 0.7;

    const sunGroup = s.sunGroup;
    this.sun = null;
    this.addEffect(cfg.beamDuration, (k) => {
      const fade = 1 - k;
      beamCore.material.opacity = fade;
      beamGlow.material.opacity = 0.6 * fade;
      const w = 1 + 0.3 * Math.sin(k * Math.PI);
      beamCore.scale.x = beamCore.scale.z = coreR * w;
      scorch.material.opacity = 0.7 * fade;
      sunGroup.scale.setScalar(SUN_MAX * (1 - k * 0.9));
    }, () => {
      for (const m of [beamCore, beamGlow, scorch, sunGroup]) {
        this.scene.remove(m);
        disposeTree(m);
      }
    });

    soundFX.playGroundSlamImpact();
    soundFX.playEarthStomp();
    if (empowered) soundFX.playFierceRoar();
    camera?.addShake?.(empowered ? 1.0 : 0.7);
  }

  removeSun() {
    const s = this.sun;
    if (!s) return;
    this.scene.remove(s.sunGroup);
    this.scene.remove(s.telegraph);
    disposeTree(s.sunGroup);
    disposeTree(s.telegraph);
    this.sun = null;
  }

  // ---------- HIỆU ỨNG ----------
  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  // Đốm sáng vàng bay chậm rồi tan (vệt giáo, Thánh Vực, tia)
  spawnMote(pos, color = GOLD, size = 0.25, rise = 1.5, life = 0.45) {
    const m = new THREE.Mesh(sphereGeo, glowMat(color, 0.85));
    m.position.copy(pos);
    m.scale.setScalar(size);
    this.scene.add(m);
    const y0 = pos.y;
    this.addEffect(life, (k) => {
      m.position.y = y0 + rise * k;
      m.scale.setScalar(size * (1 - 0.7 * k));
      m.material.opacity = 0.85 * (1 - k);
    }, () => { this.scene.remove(m); m.material.dispose(); });
  }

  // Chớp sáng hình chữ thập (trúng giáo / cuối tia)
  spawnCrossFlare(pos, size = 3, duration = 0.3) {
    const g = new THREE.Group();
    g.position.copy(pos);
    const bars = [];
    for (const [w, h] of [[size, 0.25], [0.25, size * 1.4]]) {
      const b = new THREE.Mesh(fxBoxGeo, glowMat(LIGHT, 1));
      b.scale.set(w, h, 0.05);
      g.add(b);
      bars.push(b);
    }
    const core = new THREE.Mesh(sphereGeo, glowMat(GOLD, 0.9));
    core.scale.setScalar(size * 0.18);
    g.add(core);
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      // luôn quay về camera
      const cam = this.camera;
      if (cam) g.quaternion.copy(cam.quaternion);
      g.scale.setScalar(0.6 + 0.8 * Math.sqrt(k));
      g.rotation.z += 0.05;
      for (const b of bars) b.material.opacity = 1 - k;
      core.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(g); g.traverse(o => o.material?.dispose()); });
  }

  // Lông vũ ánh sáng rơi lả tả (tốc biến)
  spawnFeathers(pos, n = 8) {
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(featherGeo, glowMat(i % 2 ? GOLD : LIGHT, 0.9));
      f.scale.set(0.12, 0.04, 0.5);
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * 1.5;
      f.position.set(pos.x + Math.sin(a) * r, 1 + Math.random() * 3, pos.z + Math.cos(a) * r);
      f.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(f);
      const y0 = f.position.y;
      const spin = (Math.random() - 0.5) * 0.3;
      this.addEffect(0.8, (k) => {
        f.position.y = y0 - k * 1.2;
        f.rotation.y += spin;
        f.rotation.x += spin * 0.6;
        f.material.opacity = 0.9 * (1 - k);
      }, () => { this.scene.remove(f); f.material.dispose(); });
    }
  }

  // Vòng sáng loang trên mặt đất
  spawnRingFlash(pos, radius, duration) {
    const ring = new THREE.Mesh(ringGeo, glowMat(LIGHT, 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.08, pos.z);
    ring.scale.setScalar(0.3);
    this.scene.add(ring);
    this.addEffect(duration, (k) => {
      ring.scale.setScalar(0.3 + radius * Math.sqrt(k));
      ring.material.opacity = 0.9 * (1 - k);
    }, () => {
      this.scene.remove(ring);
      ring.material.dispose();
    });
  }

  // ========================================================
  // HIỆU ỨNG RIÊNG SKIN SHINE EMPEROR ARIS (người dùng: "chiêu siêu đẹp")
  // Chỉ là hình ảnh: sát thương / tầm / hồi chiêu y như bản gốc.
  // Chủ đề: vàng ròng + trắng ánh sáng + xanh ngọc bích (ngọc trên vương miện / giáo), vòng mặt trời có tia,
  // cột sáng từ trời giáng xuống, ánh sáng tự bay về phía ngài.
  // ========================================================
  get shine() {
    return this.skin?.fx === 'shine';
  }

  // Vòng mặt trời có tia (giống 2 vòng sau đầu Aris). Dựng đứng trong mặt phẳng XY.
  makeSunHalo(radius, rays = 16, color = GOLD, opacity = 0.85) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(radius, Math.max(0.03, radius * 0.035), 6, 64), glowMat(color, opacity)));
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const len = radius * (i % 2 ? 0.2 : 0.38);
      const r = new THREE.Mesh(fxBoxGeo, glowMat(i % 2 ? color : LIGHT, opacity));
      r.scale.set(Math.min(0.12, radius * 0.035), len, 0.02);
      r.position.set(Math.sin(a) * (radius * 1.08 + len / 2), Math.cos(a) * (radius * 1.08 + len / 2), 0);
      r.rotation.z = -a;
      g.add(r);
    }
    return g;
  }

  // Cột sáng từ trời giáng xuống
  spawnSkyPillar(pos, radius = 1.2, duration = 0.6) {
    const outer = new THREE.Mesh(cylGeo, glowMat(LIGHT, 0.7));
    const core = new THREE.Mesh(cylGeo, glowMat(0xffffff, 0.95));
    for (const m of [outer, core]) { m.position.set(pos.x, 15, pos.z); this.scene.add(m); }
    this.addEffect(duration, (k) => {
      const grow = Math.min(1, k / 0.12);
      outer.scale.set(radius * (0.3 + 0.7 * grow) * (1 + 0.4 * k), 30 * grow, radius * (0.3 + 0.7 * grow) * (1 + 0.4 * k));
      core.scale.set(radius * 0.32 * (1 - k * 0.8), 30 * grow, radius * 0.32 * (1 - k * 0.8));
      outer.material.opacity = 0.65 * (1 - k);
      core.material.opacity = 0.95 * (1 - k * k);
    }, () => { for (const m of [outer, core]) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Tia nắng toả tròn trên mặt đất
  spawnSunburst(pos, radius, duration = 0.5, n = 16) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.12, pos.z);
    const spin = Math.random() * Math.PI;
    const rays = [];
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * Math.PI * 2;
      const m = new THREE.Mesh(fxBoxGeo, glowMat(i % 2 ? GOLD : LIGHT, 0.95));
      m.rotation.y = a;
      g.add(m);
      rays.push({ m, a, len: radius * (i % 2 ? 0.65 : 1) });
    }
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      const e = Math.sqrt(k);
      for (const r of rays) {
        const L = r.len * e;
        r.m.scale.set(0.08 + 0.3 * (1 - k), 0.02, Math.max(0.01, L * 0.7));
        const c = 0.4 + L * 0.5;
        r.m.position.set(Math.sin(r.a) * c, 0, Math.cos(r.a) * c);
        r.m.material.opacity = 0.95 * (1 - k);
      }
    }, () => { this.scene.remove(g); g.traverse(o => o.material?.dispose()); });
  }

  // Vòng mặt trời dựng đứng bùng ra (luôn quay mặt về camera)
  spawnHaloBurst(pos, radius, duration = 0.5) {
    const h = this.makeSunHalo(1, 16, GOLD, 0.9);
    h.position.copy(pos);
    this.scene.add(h);
    const mats = [];
    h.traverse(o => o.material && mats.push(o.material));
    this.addEffect(duration, (k) => {
      if (this.camera) h.quaternion.copy(this.camera.quaternion);
      h.rotateZ(k * 3);
      h.scale.setScalar(0.2 + radius * (1 - (1 - k) * (1 - k)));
      for (const m of mats) m.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(h); disposeTree(h); });
  }

  // Đốm sáng bay VỀ một điểm (ánh sáng tự tìm đến ngài). getTarget() -> Vector3
  spawnInflow(from, getTarget, color = GOLD, size = 0.16, life = 0.5) {
    const m = new THREE.Mesh(featherGeo, glowMat(color, 0));
    m.scale.setScalar(size);
    m.position.copy(from);
    this.scene.add(m);
    this.addEffect(life, (k) => {
      const e = k * k * (3 - 2 * k);
      m.position.lerpVectors(from, getTarget(), e);
      m.rotation.y += 0.3;
      m.material.opacity = 0.95 * Math.sin(k * Math.PI);
    }, () => { this.scene.remove(m); m.material.dispose(); });
  }

  // Lấp lánh 4 cánh nhỏ (quay về camera)
  spawnSparkle(pos, size = 0.6, life = 0.35, color = LIGHT) {
    const g = new THREE.Group();
    g.position.copy(pos);
    for (const [w, h] of [[size, size * 0.12], [size * 0.12, size * 1.4]]) {
      const b = new THREE.Mesh(fxBoxGeo, glowMat(color, 1));
      b.scale.set(w, h, 0.02);
      g.add(b);
    }
    this.scene.add(g);
    this.addEffect(life, (k) => {
      if (this.camera) g.quaternion.copy(this.camera.quaternion);
      g.scale.setScalar(Math.sin(k * Math.PI) * 1.2);
      g.children.forEach(b => { b.material.opacity = 1 - k; });
    }, () => { this.scene.remove(g); g.traverse(o => o.material?.dispose()); });
  }

  // Đánh thường: thêm lưỡi chém xanh ngọc bên trong, lấp lánh dọc mép; đòn cuối có tia nắng + vòng mặt trời
  shineSlash(finisher) {
    const reach = TYRANT_SKILLS.M1.reach;
    const g = new THREE.Group();
    g.position.set(this.position.x, this.position.y + 2.5, this.position.z);
    g.rotation.y = this.facingAngle;
    g.rotation.z = (this.comboIndex % 2 === 0 ? -1 : 1) * 0.3;
    const arcLen = finisher ? 3.0 : 2.3;
    const geo = new THREE.RingGeometry(reach * 0.35, reach * 0.62, 32, 1, -Math.PI / 2 - arcLen / 2, arcLen);
    const arc = new THREE.Mesh(geo, glowMat(SAPPHIRE, 0.8));
    arc.rotation.x = -Math.PI / 2;
    g.add(arc);
    this.scene.add(g);
    this.addEffect(finisher ? 0.32 : 0.24, (k) => {
      arc.scale.set(0.8 + 0.5 * k, 0.8 + 0.5 * k, 1);
      arc.material.opacity = 0.8 * (1 - k * k);
    }, () => { this.scene.remove(g); disposeTree(g); });
    // Lấp lánh dọc mép lưỡi chém
    const f = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    const side = new THREE.Vector3(f.z, 0, -f.x);
    for (let i = 0; i < (finisher ? 7 : 4); i++) {
      const t = (Math.random() - 0.5) * 1.6;
      const p = this.position.clone().addScaledVector(f, reach * (0.9 + 0.3 * Math.random()) * Math.cos(t)).addScaledVector(side, reach * Math.sin(t));
      p.y = 2 + Math.random() * 1.2;
      this.spawnSparkle(p, 0.5 + Math.random() * 0.4, 0.3 + Math.random() * 0.15, Math.random() < 0.3 ? SAPPHIRE : LIGHT);
    }
    if (finisher) {
      const front = this.position.clone().addScaledVector(f, reach);
      this.spawnSunburst(front, 4, 0.4, 12);
      this.spawnHaloBurst(front.clone().setY(2.6), 2.2, 0.4);
    }
  }

  // Giáo bay: cánh vàng, ngọc xanh, vòng mặt trời quay quanh thân giáo
  dressShineSpear(mesh, isRecast) {
    const goldM = new THREE.MeshBasicMaterial({ color: 0xffd76a });
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.5, 4), goldM.clone());
      wing.position.set(s * 0.55, 0, 2.2);
      wing.rotation.set(Math.PI / 2, 0, s * -1.05);
      mesh.add(wing);
    }
    goldM.dispose();
    const orb = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: SAPPHIRE }));
    orb.scale.setScalar(0.3);
    orb.position.z = 2.35;
    mesh.add(orb);
    const halo = this.makeSunHalo(0.75, 12, GOLD, 0.9);
    halo.position.z = 1.2;           // vòng nằm vuông góc thân giáo (mặt phẳng XY, giáo dọc +Z)
    mesh.add(halo);
    const tail = new THREE.Mesh(cylGeo, glowMat(LIGHT, 0.4)); // đuôi sao chổi phía sau
    tail.rotation.x = Math.PI / 2;
    tail.scale.set(0.4, isRecast ? 6 : 4, 0.4);
    tail.position.z = -(isRecast ? 5 : 4);
    mesh.add(tail);
    mesh.userData.shineHalo = halo;
  }

  // Vệt giáo bay: lông vũ & đốm xanh ngọc bay ngược
  shineSpearTrail(s) {
    s.mesh.userData.shineHalo?.rotateZ(0.35);
    const back = s.mesh.position.clone().addScaledVector(s.dir, -2.2);
    if (Math.random() < 0.5) this.spawnMote(back.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8)), SAPPHIRE, 0.18, 0.4, 0.35);
    if (Math.random() < 0.35) this.spawnSparkle(back, 0.6, 0.3);
  }

  // Giáo trúng: cột sáng giáng xuống mục tiêu, tia nắng, vòng mặt trời bùng ra
  shineSpearHit(pos, isRecast) {
    this.spawnSkyPillar(pos, isRecast ? 2 : 1.3, isRecast ? 0.8 : 0.55);
    this.spawnSunburst(pos, isRecast ? 7 : 4.5, 0.5, isRecast ? 20 : 14);
    this.spawnHaloBurst(pos.clone().setY(2.8), isRecast ? 4.5 : 2.8, 0.45);
  }

  // Tốc biến: tan thành lông vũ ở chỗ cũ, hiện ra trong cột sáng ở chỗ mới
  shineBlink(from, to) {
    this.spawnFeathers(from, 10);
    this.spawnSkyPillar(to, 1.1, 0.5);
    this.spawnHaloBurst(to.clone().setY(3.2), 2.2, 0.4);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.spawnInflow(new THREE.Vector3(to.x + Math.sin(a) * 4, 1 + Math.random() * 4, to.z + Math.cos(a) * 4), () => to.clone().setY(3), i % 3 ? GOLD : SAPPHIRE, 0.16, 0.35);
    }
  }

  // Thánh Vực: vòng hào quang hoàng gia trên sàn (24 tia, xoay ngược), vòng ngọc bích,
  // vòng mặt trời khổng lồ lơ lửng trên cao, vòm sáng mờ. Lúc bật: cột sáng giáng lên Aris + tia nắng toả.
  dressShineSanctuary(s) {
    const R = TYRANT_SKILLS.X.radius;
    const floorHalo = this.makeSunHalo(R * 0.72, 24, GOLD, 0.28);
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.y = 0.04;
    s.group.add(floorHalo);
    const sapRing = new THREE.Mesh(ringGeo, glowMat(SAPPHIRE, 0.45));
    sapRing.rotation.x = -Math.PI / 2;
    sapRing.scale.setScalar(R * 0.5);
    sapRing.position.y = 0.05;
    s.group.add(sapRing);
    const sky = this.makeSunHalo(2.2, 16, GOLD, 0.55);
    sky.position.y = 9.5;
    s.group.add(sky);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glowMat(LIGHT, 0.07));
    dome.scale.set(R, R * 0.55, R);
    s.group.add(dome);
    s.shine = { floorHalo, sapRing, sky, dome, cd: 0 };
    this.spawnSkyPillar(this.position, 2.2, 0.8);
    this.spawnSunburst(this.position, R * 1.1, 0.6, 24);
    this.spawnHaloBurst(this.position.clone().setY(4), 5, 0.6);
  }

  updateShineSanctuary(s, dt, blink) {
    const sh = s.shine;
    if (!sh) return;
    sh.floorHalo.rotateZ(-dt * 0.5);
    sh.sapRing.scale.setScalar(TYRANT_SKILLS.X.radius * (0.5 + 0.04 * Math.sin(this.animTime * 3)));
    sh.sapRing.material.opacity = 0.45 * blink;
    if (this.camera) sh.sky.quaternion.copy(this.camera.quaternion);
    sh.sky.rotateZ(this.animTime * 0.9);
    sh.sky.scale.setScalar(Math.min(1, (TYRANT_SKILLS.X.duration - s.timer) * 3));
    sh.dome.material.opacity = (0.05 + 0.03 * Math.sin(this.animTime * 2.5)) * blink;
    // Đốm sáng trên trời rơi chậm vào vòng
    sh.cd -= dt;
    if (sh.cd <= 0) {
      sh.cd = 0.07;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * TYRANT_SKILLS.X.radius * 0.9;
      const p = new THREE.Vector3(s.center.x + Math.sin(a) * r, 0.2, s.center.z + Math.cos(a) * r);
      this.spawnInflow(p.clone().setY(9), () => p, Math.random() < 0.25 ? SAPPHIRE : LIGHT, 0.14, 0.9);
    }
  }

  // Mặt Trời Phán Xét: vòng mặt trời ngoài 16 tia quay ngược, lõi ngọc bích; lúc nạp ánh sáng đổ về mặt trời
  dressShineSun(s) {
    const outer = this.makeSunHalo(2.0, 16, GOLD, 0.45);
    s.sunGroup.add(outer);
    const sap = new THREE.Mesh(sphereGeo, glowMat(SAPPHIRE, 0.45));
    sap.scale.setScalar(0.65);
    s.sunGroup.add(sap);
    s.shine = { outer, cd: 0 };
    this.spawnSkyPillar(this.position, 1.4, 0.5);
  }

  updateShineSun(s, dt) {
    const sh = s.shine;
    if (!sh) return;
    if (this.camera) sh.outer.quaternion.copy(this.camera.quaternion);
    sh.spin = (sh.spin || 0) + dt * 2;
    sh.outer.rotateZ(sh.spin);
    sh.cd -= dt;
    if (sh.cd <= 0) {
      sh.cd = 0.025;
      const c = s.sunGroup.position;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), r = 9 + Math.random() * 4;
      const from = new THREE.Vector3(c.x + Math.sin(ph) * Math.cos(th) * r, Math.max(0.5, c.y + Math.cos(ph) * r * 0.7), c.z + Math.sin(ph) * Math.sin(th) * r);
      this.spawnInflow(from, () => c, Math.random() < 0.25 ? SAPPHIRE : (Math.random() < 0.5 ? GOLD : LIGHT), 0.2, 0.45);
    }
  }

  // Bắn tia: thêm các tia thần thánh mảnh quanh tia chính, chuỗi vòng sáng chạy dọc đường bắn,
  // tia nắng ở gốc, vòng mặt trời khổng lồ ở cuối tia, lông vũ ánh sáng rơi dọc vệt
  shineBeam(from, origin, dir, empowered) {
    const cfg = TYRANT_SKILLS.C;
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    const rays = [];
    for (let i = 0; i < (empowered ? 9 : 6); i++) {
      const k = 0.35 + Math.random() * 0.65;
      const half = (cfg.widthNear + (cfg.widthFar - cfg.widthNear) * k) / 2;
      const to = origin.clone().addScaledVector(dir, cfg.length * k).addScaledVector(side, (Math.random() - 0.5) * 2 * half).setY(0.3);
      const seg = to.clone().sub(from);
      const m = new THREE.Mesh(cylGeo, glowMat(i % 3 ? LIGHT : SAPPHIRE, 0.8));
      m.position.copy(from).addScaledVector(seg, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.clone().normalize());
      m.scale.set(0.12, seg.length(), 0.12);
      this.scene.add(m);
      rays.push(m);
      this.spawnSparkle(to.clone().setY(1), 1.2, 0.4);
    }
    this.addEffect(cfg.beamDuration * 0.9, (k) => {
      for (const m of rays) { m.material.opacity = 0.8 * (1 - k); m.scale.x = m.scale.z = 0.12 + 0.25 * Math.sin(k * Math.PI); }
    }, () => { for (const m of rays) { this.scene.remove(m); m.material.dispose(); } });
    // Vòng sáng chạy dọc đường bắn
    for (let i = 1; i <= 4; i++) {
      const k = i / 4;
      const p = origin.clone().addScaledVector(dir, cfg.length * k);
      this.addEffect(i * 0.045, () => {}, () => this.spawnRingFlash(p, (cfg.widthNear + (cfg.widthFar - cfg.widthNear) * k) * 0.7, 0.35));
    }
    this.spawnSunburst(origin, empowered ? 11 : 8, 0.6, 24);
    const end = origin.clone().addScaledVector(dir, cfg.length).setY(3.5);
    this.spawnHaloBurst(end, empowered ? 9 : 6.5, 0.7);
    this.spawnSkyPillar(end.clone().setY(0), empowered ? 3.2 : 2.4, 0.7);
    for (let i = 0; i < (empowered ? 14 : 9); i++) {
      const p = origin.clone().addScaledVector(dir, cfg.length * Math.random()).addScaledVector(side, (Math.random() - 0.5) * cfg.widthFar * 0.8);
      this.spawnFeathers(p, 1);
    }
  }

  // Tụ Hào Quang (giữ chuột): ánh sáng từ xung quanh bay về ngực
  shineGather(dt) {
    this.shineGatherCd = (this.shineGatherCd ?? 0) - dt;
    if (this.shineGatherCd > 0) return;
    this.shineGatherCd = this.isEmpowered ? 0.05 : 0.09;
    const a = Math.random() * Math.PI * 2, r = 3.5 + Math.random() * 2;
    const from = new THREE.Vector3(this.position.x + Math.sin(a) * r, 1 + Math.random() * 4.5, this.position.z + Math.cos(a) * r);
    this.spawnInflow(from, () => this.position.clone().setY(3.4), Math.random() < 0.25 ? SAPPHIRE : GOLD, 0.15, 0.5);
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    if (vfx?.camera) this.camera = vfx.camera; // camera thật (để chớp sáng quay mặt về người xem) - tướng nào cũng có vfx
    if (this.zRecastTimer > 0) this.zRecastTimer = Math.max(0, this.zRecastTimer - dt);
    if (this.immuneFlashCd > 0) this.immuneFlashCd -= dt;
    this.updateRadiance(dt);

    for (let i = this.spears.length - 1; i >= 0; i--) {
      this.updateSpear(this.spears[i], i, dt, vfx, targets, camera);
    }
    this.updateSanctuary(dt);
    if (!this.isDead) this.updateSun(dt, vfx, targets, camera);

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
}
