import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { ARCHER_SKILLS, ARCHER_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { shapeHazard } from './hazards.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stdMat } from './modelParts.js';
import { slab, burst, part, joint, useBulk, clearBody, finishBody, clothPanel, swayCloth, ribbon } from './blockBody.js';

// ========================================================
// TƯỚNG 5: PHONG LINH TIỄN NỮ (xạ thủ, ý tưởng của người dùng)
//  Nội tại - Tên Cắm         : mỗi phát bắn trúng tướng cắm lại 1 mũi tên trên người (tối đa 6)
//  Z - Phong Tiễn Trận       : vùng gió tại chỗ; đứng trong vùng bắn nhanh hơn & đau hơn
//  X - Câu Hồn Tiễn          : giật tên đang cắm -> kéo đối thủ về phía mình, làm chậm
//  C - Lùi Bước Tiễn Vũ      : tốc biến lùi về sau, mưa tên phủ vùng phía trước
// Đạn / hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const ARCHER_PALETTES = {
  blue: { torso: 0x2f8f5b, legs: 0x1d3b2a, accent: 0x9dffb0, accentEmissive: 0x0d4420, skin: 0xf5cd30 },
  red: { torso: 0x9a2f52, legs: 0x3b1d2a, accent: 0xffb0c8, accentEmissive: 0x44101f, skin: 0xf5cd30 }
};

const WIND = 0x9dffd0;
const HAIR = 0x4a2a14;

// Hình học dùng chung (không dispose theo từng mũi tên)
const shaftGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6);
shaftGeo.rotateX(Math.PI / 2);                      // dọc trục Z, mũi ở +Z
const tipGeo = new THREE.ConeGeometry(0.16, 0.5, 6);
tipGeo.rotateX(Math.PI / 2);
tipGeo.translate(0, 0, 1.3);
const fletchGeo = new THREE.BoxGeometry(0.04, 0.32, 0.5);
fletchGeo.translate(0, 0, -0.95);
const circleGeo = new THREE.CircleGeometry(1, 64);
const ringGeo = new THREE.RingGeometry(0.94, 1, 64);
const arcGeo = new THREE.RingGeometry(0.55, 0.62, 32, 1, 0, Math.PI * 0.6); // vệt gió cong
// Lá (hình thoi dẹt) & đốm gió
const leafShape = new THREE.Shape();
leafShape.moveTo(0, -0.5); leafShape.quadraticCurveTo(0.32, 0, 0, 0.5); leafShape.quadraticCurveTo(-0.32, 0, 0, -0.5);
const leafGeo = new THREE.ShapeGeometry(leafShape);
const moteGeo = new THREE.SphereGeometry(1, 8, 6);
const LEAF_COLORS = [0x5fd06a, 0x8ee86a, 0x3fae6a, 0xc8f27a];
const SHARED_GEOS = new Set([shaftGeo, tipGeo, fletchGeo, circleGeo, ringGeo, arcGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !SHARED_GEOS.has(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material && !o.material.userData.shared) o.material.dispose();
  });
}

// ---------- THÂN GHÉP KHỐI (20/12/2026) ----------
// Tiễn nữ của gió: mảnh, eo thon, chân dài, không mặt. Người dùng chốt kiểu pha: thân & tay chân là khối tổng
// (tấm vát xoay chồng), váy & phụ kiện là khối ngang xếp tầng.
const ARCHER = {
  stand: { thigh: [-0.34, 0.2], knee: [0.36, 0.2], pitch: -0.08, armOut: 0.16, elbow: [-0.55, -0.45], spread: 0.08 },
  run: { base: -0.24, swing: 0.8, knee: 1.5, pitch: 0.06, roll: 0, elbow: -1.2, spread: 0.0, bob: 0.12 },
  cast: 0.12
};
// Mặc đầm dài (skin Ca Sĩ Nhà Leonidas): đứng thẳng, hai tay giang khỏi váy, bước chạy ngắn & êm
const LADY = {
  stand: { thigh: [-0.14, 0.1], knee: [0.16, 0.08], pitch: -0.1, armOut: 0.36, elbow: [-0.5, -0.7], spread: 0.04 },
  run: { base: -0.14, swing: 0.5, knee: 0.8, pitch: 0.0, roll: 0, elbow: -0.9, spread: 0.0, bob: 0.07 },
  cast: 0.06
};
const LEG = { thigh: 1.5, shin: 1.55, foot: 0.28, hipY: -0.25 };
const UPPER = 0.96, FORE = 0.8;         // bắp tay, cẳng tay tới giữa bàn tay
const AIM_YAW = 0.45;                   // người xoay nghiêng khi giương cung
const STRING_Z = -0.5, DRAW = 0.8;      // dây cung nghỉ ở sau tay nắm bao xa, kéo thêm bao xa
const BOW_TIP = 1.62;

// ĐẦM DẠ HỘI (look.gown: { velvet, fold, silk, lace }): hình chuông 3 khúc nối nhau dài tới gót, nếp gấp dọc,
// xẻ trước lộ lụa ngà thêu vàng, gấu ren, đuôi váy kéo lê. Khúc dưới treo vào khúc trên nên đung đưa liền một mảng.
function buildGown(c, G, gold) {
  const velvet = stdMat(c, G.velvet, { roughness: 0.6 }), fold = stdMat(c, G.fold, { roughness: 0.8 });
  const silk = stdMat(c, G.silk, { roughness: 0.45 }), lace = stdMat(c, G.lace, { roughness: 0.7 });
  const BZ = 0.92;
  // [độ cao so với khúc trên, chiều cao, rộng trên, rộng dưới]
  const rows = [[-0.02, 1.0, 0.86, 1.8], [-0.98, 1.08, 1.78, 2.44], [-1.06, 1.16, 2.42, 2.9]];
  let parent = c.torso;
  c.skirtTiers = rows.map(([y, h, w0, w1], i) => {
    const g = parent = joint(parent, 0, y);
    const s = w1 / w0;
    useBulk({ x: 1, z: BZ });
    part(g, fold, burst(4, w0 * 0.96, w0 * 0.4, h, { k: s, kt: s }));                       // thân chuông
    part(g, velvet, burst(8, w0 * 1.02, w0 * 0.11, h + 0.01, { k: s, kt: s, rot: Math.PI / 16 })); // 16 nếp gấp dọc
    // Dải đặt dọc mặt trước / sau theo độ dốc của váy: x = lệch ngang ở đầu trên, dx = lệch thêm ở gấu
    const slope = Math.atan(((w1 - w0) / 2) * BZ / h), len = h / Math.cos(slope);
    const strip = (w, t, o, lift) => slab(w, t, len + 0.02, o).rotateX(-slope).translate(0, 0, (w0 / 2) * BZ + lift);
    useBulk({ x: 1, z: 1 });
    const pw = 0.3 + i * 0.3, pk = (pw + 0.3) / pw;                                         // lụa ngà loe dần xuống
    part(g, silk, [strip(pw, 0.14, { k: pk }, 0.03)]);
    part(g, gold, [-1, 1].map((q) => slab(0.09, 0.1, Math.hypot(len, 0.15) + 0.02).rotateZ(q * Math.atan(0.15 / len)).translate(q * pw / 2, 0, 0).rotateX(-slope).translate(0, 0, (w0 / 2) * BZ + 0.09)));
    // Hoa văn thêu vàng hình thoi trên lụa
    part(g, gold, [0.3, 0.72].flatMap((f) => [0.2 + i * 0.05, 0.1].map((d, n) => slab(d, 0.05, d).translate(0, d / 2, 0).rotateZ(Math.PI / 4).translate(n ? 0 : 0, -len * f - (n ? d + 0.12 : 0), 0.08).rotateX(-slope).translate(0, 0, (w0 / 2) * BZ + 0.04))));
    return g;
  });
  // Vạt ngắn quanh eo, nhọn phía trước
  const [hip, , low] = c.skirtTiers;
  useBulk({ x: 1, z: BZ });
  part(hip, velvet, burst(4, 0.94, 0.39, 0.4, { k: 1.5, kt: 1.5, top: 0.04 }));
  part(hip, gold, burst(4, 1.42, 0.59, 0.05, { k: 1.03, kt: 1.03, top: -0.34 }));
  // Gấu: viền vàng + 2 lớp ren
  part(low, gold, burst(8, 3.0, 0.6, 0.09, { top: -1.05 }));
  part(low, lace, [...burst(8, 2.88, 0.5, 0.14, { k: 1.03, kt: 1.03, top: -1.12 }), ...burst(8, 2.94, 0.36, 0.12, { k: 1.03, kt: 1.03, top: -1.2, rot: 0.2 })]);
  // Đuôi váy kéo lê phía sau: 2 khúc, khúc trên ôm theo váy, khúc dưới trải ra sàn; có nếp gấp, viền vàng
  useBulk({ x: 1, z: 1 });
  const train = joint(low, 0, -0.12, -1.06), sweep = joint(train, 0, -0.85);
  c.gownTrain = [train, sweep];
  for (const [g, w, h, k, hem] of [[train, 1.25, 0.85, 1.25, false], [sweep, 1.5625, 0.95, 1.35, true]]) {
    part(g, gold, [slab(w + 0.14, 0.07, h + 0.03, { k }), ...(hem ? [slab((w + 0.14) * k, 0.16, 0.1, { top: -h + 0.07 })] : [])]);
    part(g, fold, [slab(w, 0.13, h + 0.02, { k })]);
    part(g, velvet, [-0.4, -0.2, 0, 0.2, 0.4].map((f) => slab(w * 0.13, 0.2, h + 0.02, { k }).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, -w * f * (k - 1) / h, 0, 0, 0)).translate(w * f, 0, 0)));
  }
  // Nơ to sau eo: 2 cánh, 2 dải, nút vàng
  const bow = joint(hip, 0, -0.22, -0.66);
  for (const q of [-1, 1]) {
    part(bow, velvet, [slab(0.2, 0.2, 0.62, { k: 2.6, kt: 1.3 }).rotateZ(q * 1.42), slab(0.22, 0.1, 0.95, { k: 1.9 }).rotateX(0.5).rotateZ(q * 0.3)]);
    part(bow, gold, [slab(0.5, 0.24, 0.06, { top: -0.6 }).rotateZ(q * 1.42), slab(0.42, 0.12, 0.06, { top: -0.92 }).rotateX(0.5).rotateZ(q * 0.3)]);
  }
  part(bow, gold, [slab(0.26, 0.3, 0.26, { top: 0.13 })]);
  c.cloth = [];
  // Váy chấm gót che kín chân: ẩn chân để sải bước không chọc thủng váy
  c.leftHip.visible = c.rightHip.visible = false;
}

// Skin đổi qua skin.block: { skin, hair, skirt: [màu từng tầng], gown: đầm dạ hội (buildGown), boot, glove, metal, wood, tail: màu tà sau }
function buildVenyaBody(c) {
  const P = c.palette, look = c.skin?.block ?? {};
  const top = c.torso.material, pants = c.leftThigh.material, skin = c.leftArm.children[0].material;
  const accent = stdMat(c, P.accent, { emissive: P.accentEmissive, roughness: 0.45 });
  const tiers = (look.skirt ?? [P.torso, P.legs, P.torso]).map((col) => stdMat(c, col, { roughness: 0.75 }));
  const boot = stdMat(c, look.boot ?? 0x5b3b22, { roughness: 0.8 });
  const glove = stdMat(c, look.glove ?? 0x5b3b22, { roughness: 0.8 });
  const metal = stdMat(c, look.metal ?? 0xd9c489, { metalness: 0.4, roughness: 0.35 });
  const wood = stdMat(c, look.wood ?? 0x9a6532, { roughness: 0.5 });
  const hair = stdMat(c, look.hair ?? HAIR, { roughness: 0.65 });
  const tail = stdMat(c, look.tail ?? P.legs, { roughness: 0.75 });
  const tan = look.skin ?? 0xf0c49a;
  c.head.material.color.setHex(tan);
  skin.color.setHex(tan);
  Object.assign(top, { roughness: 0.7, metalness: 0 });
  Object.assign(pants, { roughness: 0.75 });
  clearBody(c);

  // THÂN: khối tổng, eo rất thon
  useBulk({ x: 1, z: 0.78 });
  c.torso.geometry = mergeGeometries([
    ...burst(4, 1.26, 0.45, 1.62, { k: 0.5, top: 1.5 }),
    ...burst(4, 0.64, 0.27, 0.4, { k: 1.4, top: 0.02 })
  ]);
  const chest = joint(c.torso, 0, 0.98, 0.42);
  chest.rotation.x = 0.16;
  useBulk({ x: 1, z: 1 });
  part(chest, top, [-1, 1].map((s) => slab(0.4, 0.24, 0.4, { k: 0.66, kt: 0.45, top: 0.28, rot: s * 0.3, x: s * 0.2, z: -0.03 })));
  part(chest, metal, [slab(0.12, 0.1, 1.0, { k: 0.5, top: 0.22, z: 0.12 })]);
  // Cổ, cổ áo, đai lưng: các vòng ngang
  useBulk({ x: 1, z: 0.9 });
  part(c.torso, skin, burst(2, 0.42, 0.42, 0.5, { top: 1.92 }));
  part(c.torso, accent, burst(4, 0.82, 0.34, 0.12, { k: 1.15, top: 1.58 }));
  part(c.torso, boot, burst(4, 0.8, 0.33, 0.24, { top: 0.2 }));
  part(c.torso, metal, [...burst(4, 0.85, 0.35, 0.07, { top: 0.22 }), ...burst(4, 0.88, 0.36, 0.07, { top: 0.01 })]);

  // VÁY: khối ngang xếp tầng, tầng dưới rộng hơn tầng trên, mỗi tầng một viền; đung đưa trễ dần xuống dưới
  useBulk({ x: 1.05, z: 0.95 });
  const rows = [[0.9, 0.0, 0.42, 1.5], [1.16, -0.32, 0.42, 1.42], [1.42, -0.64, 0.44, 1.28]];
  if (look.gown) buildGown(c, look.gown, metal);
  else c.skirtTiers = rows.map(([w, y, h, k], i) => {
    const g = joint(c.torso, 0, y);
    part(g, tiers[i % tiers.length], burst(4, w, w * 0.414, h, { k, kt: k }));
    part(g, accent, burst(4, w * k * 1.01, w * k * 0.418, 0.08, { k: 1.03, kt: 1.03, top: -h + 0.06 }));
    return g;
  });
  // 2 tà gió dài phía sau
  useBulk({ x: 1, z: 1 });
  c.cloth ??= [-1, 1].map((s, i) => clothPanel(c, Math.PI - s * 0.42, 0.4, 0.36, 1.15, tail, accent, i, true));

  // ĐẦU: không mặt; tóc mái chéo, đuôi ngựa cao nhiều đốt, kẹp tóc hình lá
  c.head.scale.setScalar(0.54);
  c.head.position.set(0, 2.1, 0.03);
  const H = c.head;
  part(H, hair, [
    slab(1.2, 1.2, 0.34, { k: 1.16, kt: 1.16, top: 0.92 }),
    slab(1.42, 0.36, 1.15, { k: 0.8, top: 0.62, z: -0.56 }),
    ...[-1, 1].map((s) => slab(0.18, 0.95, 1.0, { k: 0.8, kt: 0.5, top: 0.64, x: s * 0.64, z: -0.05 })),
    ...[-1, 1].map((s) => slab(0.2, 0.2, 1.35, { k: 0.3, kt: 0.4, top: 0.6, x: s * 0.62, z: 0.5 })) // 2 lọn dài trước tai
  ]);
  for (const [x, rz, h] of [[-0.42, 0.42, 0.5], [-0.08, 0.5, 0.62], [0.3, -0.5, 0.56]]) {
    const lock = part(H, hair, [slab(0.5, 0.16, h, { k: 0.2, top: 0.1 })]);
    lock.position.set(x, 0.6, 0.66);
    lock.rotation.z = rz;
  }
  for (const r of [0.5, 1.1]) { // kẹp lá bên phải
    const leaf = part(H, accent, [slab(0.06, 0.26, 0.62, { kt: 0.1, top: 0.62 }), slab(0.06, 0.12, 0.2, { kt: 2.1, top: 0.8 })]);
    leaf.position.set(0.74, 0.32, 0.1);
    leaf.rotation.x = -r;
  }
  c.ponytail = joint(H, 0, 0.72, -0.62);
  part(c.ponytail, metal, burst(4, 0.48, 0.2, 0.22, { top: 0.11 }).map((g) => g.rotateX(0.9)));
  c.hairTail = ribbon(c.ponytail, hair, 0, 0, -0.12, 0.46, 0.62, 4);
  c.hairTail.forEach((g, i) => { // mỗi đốt thêm một khối dày cho tóc đầy đặn, thon dần về ngọn
    part(g, hair, [slab(0.62 - i * 0.1, 0.42 - i * 0.07, 0.68, { k: i === 3 ? 0.15 : 0.84, kt: i === 3 ? 0.3 : 0.84, top: 0.04 })]);
  });

  const elbows = [], feet = [];
  [['left', -1], ['right', 1]].forEach(([n, s]) => {
    // TAY: vai trần, găng dài, vòng ngang ở bắp tay & cổ tay
    const sh = c[n + 'Shoulder'], arm = c[n + 'Arm'];
    sh.position.set(s * 0.78, 1.24, 0);
    useBulk({ x: 1, z: 1.08 });
    arm.geometry = mergeGeometries([
      slab(0.4, 0.44, 0.46, { top: 0.2, x: -s * 0.12 }),
      ...burst(2, 0.36, 0.32, 0.62, { k: 0.95, kt: 0.95, top: 0.14 })
    ]);
    part(sh, skin, burst(2, 0.31, 0.28, 0.66, { k: 0.88, kt: 0.88, top: -0.4 }));
    part(sh, accent, burst(4, 0.42, 0.175, 0.09, { top: -0.44 }));
    const el = joint(arm, 0, -UPPER);
    part(el, glove, burst(4, 0.4, 0.17, 0.7, { k: 0.74, kt: 0.74, top: 0.08 }));
    part(el, metal, [...burst(4, 0.45, 0.19, 0.08, { top: 0.1 }), ...burst(4, 0.36, 0.15, 0.07, { top: -0.5 })]);
    part(el, skin, [slab(0.3, 0.34, 0.32, { k: 0.85, kt: 0.85, top: -0.6 })]);
    elbows.push(el);

    // CHÂN: quần bó, bốt cao tới gối có miệng loe, vòng ngang
    const hip = c[n + 'Hip'], knee = c[n + 'Knee'];
    hip.position.set(s * 0.28, LEG.hipY, 0);
    c[n + 'Thigh'].geometry = mergeGeometries(burst(4, 0.54, 0.225, LEG.thigh + 0.1, { k: 0.7, kt: 0.7, top: 0.04 }));
    knee.position.set(0, -LEG.thigh, 0);
    c[n + 'Shin'].geometry = mergeGeometries(burst(4, 0.38, 0.16, 0.5, { top: 0.1 }));
    part(knee, boot, [...burst(4, 0.46, 0.19, LEG.shin - 0.06, { k: 0.66, kt: 0.66, top: -0.06 }), slab(0.26, 0.24, 0.7, { k: 0.5, kt: 0.2, top: -0.3, z: -0.12 })]);
    part(knee, metal, [...burst(4, 0.54, 0.225, 0.1, { k: 0.94, kt: 0.94, top: -0.02 }), ...burst(4, 0.38, 0.16, 0.06, { top: -1.16 })]);
    const cap = part(knee, metal, [slab(0.26, 0.1, 0.4, { k: 0.2, kt: 0.6 })]); // giáp gối hình lá
    cap.position.set(0, 0.16, 0.22);
    const foot = joint(knee, 0, -LEG.shin);
    part(foot, boot, [slab(0.31, 0.4, 0.34, { k: 1.1, kt: 1.15, top: 0.06 }), slab(0.28, 0.5, 0.17, { k: 1.1, top: -0.11, z: 0.34 })]);
    feet.push(foot);
  });

  // GIÁP VAI TRÁI (tay cầm cung): 3 lá xếp tầng
  for (let i = 0; i < (look.gown ? 0 : 3); i++) {
    const leaf = part(c.leftShoulder, i % 2 ? metal : accent, [slab(0.12, 0.62 - i * 0.04, 0.2, { kt: 1.15, top: 0.1 }), slab(0.11, 0.7 - i * 0.04, 0.42, { kt: 0.15, top: -0.08 })]);
    leaf.position.set(-0.1 - i * 0.07, 0.24 - i * 0.16, 0);
    leaf.rotation.z = -0.75 + i * 0.16;
  }

  // ỐNG TÊN chéo sau lưng phải
  const quiver = c.quiver = joint(c.torso, 0.2, 0.78, -0.58);
  quiver.rotation.set(-0.1, 0, -0.5);
  if (look.gown) { quiver.scale.setScalar(0.78); quiver.position.y = 0.9; } // gọn lại, không đâm vào nơ
  part(quiver, boot, burst(4, 0.5, 0.21, 1.6, { k: 0.8, kt: 0.8, top: 0.7 }));
  part(quiver, metal, [...burst(4, 0.58, 0.24, 0.12, { top: 0.74 }), ...burst(4, 0.5, 0.21, 0.08, { top: -0.1 }), ...burst(4, 0.46, 0.19, 0.12, { k: 0.6, kt: 0.6, top: -0.86 })]);
  for (const [x, z, h] of [[-0.12, 0.05, 1.2], [0.06, -0.08, 1.34], [0.12, 0.1, 1.12]]) {
    part(quiver, wood, [slab(0.05, 0.05, 0.6, { top: h, x, z })]);
    part(quiver, accent, [slab(0.2, 0.04, 0.34, { k: 0.8, top: h + 0.04, x, z }), slab(0.04, 0.2, 0.34, { kt: 0.8, top: h + 0.04, x, z })]);
  }

  // CUNG cong 2 nhịp dựng dọc trục Y, lưng cung hướng +Z. Tay nắm ở gốc toạ độ.
  c.bowPivot = joint(elbows[0], 0, -FORE);
  const limb = (y0, z0, y1, z1, w, t) => { // một đoạn cánh cung từ điểm này tới điểm kia
    const dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dy, dz);
    return slab(w, t, len + 0.06, { k: 1.2, kt: 1.15, top: len + 0.03 }).rotateX(Math.atan2(dz, dy)).translate(0, y0, z0);
  };
  const arms = [];
  for (const s of [1, -1]) {
    const g = [limb(0.2, 0, 0.75, 0.04, 0.2, 0.17), limb(0.72, 0.04, 1.25, -0.2, 0.16, 0.14), limb(1.22, -0.18, 1.52, -0.48, 0.12, 0.11), limb(1.5, -0.46, 1.78, -0.42, 0.09, 0.09)];
    arms.push(...(s > 0 ? g : g.map((x) => x.rotateZ(Math.PI)))); // cánh dưới: cánh trên quay nửa vòng quanh trục Z
  }
  part(c.bowPivot, wood, arms);
  part(c.bowPivot, boot, burst(2, 0.17, 0.17, 0.46, { top: 0.23 }));
  part(c.bowPivot, metal, [0.3, -0.22, 0.8, -0.72].map((y) => slab(0.25, 0.23, 0.08, { top: y, z: Math.abs(y) > 0.5 ? 0.03 : 0 })));
  for (const s of [1, -1]) { // 2 lá ở cánh cung
    const leaf = part(c.bowPivot, accent, [slab(0.05, 0.22, 0.42, { kt: 0.1, top: 0.42 })]);
    leaf.position.set(0, s * 0.5, 0.1);
    leaf.rotation.x = s > 0 ? 0.6 : Math.PI - 0.6;
  }
  // Dây cung: 2 nửa nối từ 2 đầu cung tới chỗ tay kéo (poseBow đặt lại mỗi khung hình)
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
  c.materials.push(stringMat);
  c.bowStrings = [1, -1].map(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1, 0.035).translate(0, 0.5, 0), stringMat);
    c.bowPivot.add(m);
    return m;
  });

  finishBody(c, { elbows, feet, dim: LEG, style: look.gown ? LADY : ARCHER });
  c.blockBody.chest = chest; // skin gắn đồ lên mặt ngực
}

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4(), _e1 = new THREE.Euler();
const DOWN = new THREE.Vector3(0, -1, 0);
const POLE = new THREE.Vector3(0.75, 0.25, -0.6); // khuỷu tay phải chĩa ra ngoài & ra sau khi kéo dây

// Gập tay cho bàn tay chạm điểm target (hệ trục thân): trả về góc khuỷu, ghi hướng vai vào outQ
function reach(target, shoulder, outQ) {
  const d = _v3.copy(target).sub(shoulder);
  const len = THREE.MathUtils.clamp(d.length(), 0.5, (UPPER + FORE) * 0.995);
  d.normalize();
  const along = (UPPER * UPPER + len * len - FORE * FORE) / (2 * len);
  const side = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
  const pole = _v4.copy(POLE).addScaledVector(d, -POLE.dot(d)).normalize();
  const up = _v5.copy(d).multiplyScalar(along).addScaledVector(pole, side).normalize(); // hướng bắp tay
  const fore = d.multiplyScalar(len).addScaledVector(up, -UPPER);                       // cẳng tay
  const z = pole.copy(fore).addScaledVector(up, -fore.dot(up)).normalize();
  const y = up.negate();
  const x = fore.crossVectors(y, z);
  outQ.setFromRotationMatrix(_m1.makeBasis(x, y, z));
  return -Math.acos(THREE.MathUtils.clamp((len * len - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE), -1, 1));
}

export class WindArcher extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Venya',
      ...opts,
      kit: ARCHER_SKILLS,
      stats: ARCHER_STATS,
      championId: 'archer',
      palette: ARCHER_PALETTES[team] || ARCHER_PALETTES.blue
    });

    this.autoFire = true;      // máy tính: giữ chuột trái = bắn liên tục
    this.arrows = [];          // tên đang bay (đánh thường)
    this.marks = new Map();    // Tên Cắm: mục tiêu -> { count, timer, meshes[] }
    this.zone = null;          // Phong Tiễn Trận đang tồn tại
    this.rains = [];           // mưa tên đang rơi
    this.effects = [];         // hiệu ứng tạm thời: { timer, duration, tick(k), dispose() }
  }

  // ---------- MÔ HÌNH: tóc đuôi ngựa, váy, ống tên, cung ----------
  buildModel() {
    super.buildModel();
    buildVenyaBody(this);
    this.aim = 0;        // 0: buông cung, 1: đang giương
    this.bowReady = 0;   // còn bao lâu nữa mới hạ cung
    this.skyAim = 0;     // chiêu C: ngắm lên trời
    this.drawTotal = 0.5;

    // Vật liệu mũi tên dùng chung (không đưa vào this.materials để khỏi bị mờ theo bụi cỏ)
    this.arrowMats = {
      shaft: new THREE.MeshBasicMaterial({ color: 0xe8d6b0 }),
      tip: new THREE.MeshBasicMaterial({ color: 0xdfe8ff }),
      fletch: new THREE.MeshBasicMaterial({ color: this.palette.accent })
    };
    for (const m of Object.values(this.arrowMats)) m.userData.shared = true;
    // Mũi tên đang lắp trên dây
    this.nocked = new THREE.Group();
    this.nocked.add(new THREE.Mesh(shaftGeo, this.arrowMats.shaft), new THREE.Mesh(tipGeo, this.arrowMats.tip), new THREE.Mesh(fletchGeo, this.arrowMats.fletch));
    this.bowPivot.add(this.nocked);
    this.poseBow(0, 0);
  }

  // Buông cung thì cầm bên hông; bắn / tung chiêu thì xoay người, tay trái giương cung, tay phải kéo dây.
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (!this.bowPivot) return;
    const L = THREE.MathUtils.lerp;
    // Váy: từng tầng đung đưa trễ dần; sải chân thì váy xoè theo bước
    const run = this.isMoving || this.isDashing, pitch = this.torso.rotation.x;
    const stride = Math.max(Math.abs(this.leftHip.rotation.x), Math.abs(this.rightHip.rotation.x));
    if (this.gownTrain) {
      // Đầm dài: rủ thẳng xuống dù người nghiêng, chạy thì cả chuông váy lùa ra sau, gợn từ trên xuống
      this.skirtTiers.forEach((g, i) => {
        const t = this.animTime * (run ? 7 : 1.5) - i * 0.9, k = Math.min(1, (12 - i * 3) * dt);
        g.rotation.x = L(g.rotation.x, (i ? 0 : -pitch * 0.85) + (run ? 0.07 : 0) + Math.sin(t) * (run ? 0.025 : 0.008), k);
        g.rotation.z = L(g.rotation.z, Math.cos(t) * (run ? 0.03 : 0.01), k);
      });
      const hip = this.skirtTiers[0];
      hip.scale.z = L(hip.scale.z, 1 + Math.min(0.25, stride * 0.3), Math.min(1, 10 * dt));
      this.gownTrain.forEach((g, i) => {
        const wave = Math.sin(this.animTime * (run ? 8 : 1.4) - i * 1.1) * (run ? 0.07 : 0.015);
        g.rotation.x = L(g.rotation.x, (i ? (run ? 0.42 : 0.66) : (run ? 0.52 : 0.4)) + wave, Math.min(1, 8 * dt));
      });
    } else this.skirtTiers.forEach((g, i) => {
      const f = (i + 1) / 3, t = this.animTime * (run ? 9 : 1.8) - i * 0.8;
      const k = Math.min(1, (14 - i * 3) * dt);
      g.rotation.x = L(g.rotation.x, (run ? 0.16 * f : 0) - pitch * 0.5 * f + Math.sin(t) * (run ? 0.05 : 0.015) * f, k);
      g.rotation.z = L(g.rotation.z, Math.cos(t) * (run ? 0.06 : 0.015) * f, k);
      g.scale.z = L(g.scale.z, 1 + Math.min(0.5, stride * 0.45) * f, k);
    });
    swayCloth(this, Math.min(1, 12 * dt));
    this.hairTail.forEach((g, i) => {
      const wave = Math.sin(this.animTime * (run ? 10 : 1.9) - i * 0.8) * (run ? 0.13 : 0.04);
      g.rotation.x = L(g.rotation.x, (i ? (run ? 0.04 : -0.16) : (run ? 1.0 : 0.75) - pitch) + wave, Math.min(1, 10 * dt));
    });

    if (this.skyAim > 0) this.skyAim = Math.max(0, this.skyAim - dt);
    const shooting = this.isPunching && this.punchTimer > 0;
    if (shooting && this.punchTimer > (this.lastPunch ?? 0)) this.drawTotal = Math.max(0.05, this.attackCooldown);
    this.lastPunch = shooting ? this.punchTimer : 0;
    const active = (shooting || this.castPoseTimer > 0 || this.skyAim > 0) && !this.isDead;
    this.bowReady = active ? 0.7 : Math.max(0, this.bowReady - dt); // bắn xong còn giương một lúc
    const up = this.bowReady > 0 && !this.isDead && !this.isBlocking && !this.isLeaping;
    this.aim = L(this.aim, up ? 1 : 0, Math.min(1, (up ? 35 : 9) * dt));
    if (this.aim < 0.002) this.aim = 0;
    this.elev = L(this.elev ?? 0, this.skyAim > 0 ? 0.8 : 0, Math.min(1, 20 * dt));
    // Nhịp bắn theo hồi chiêu đòn thường: buông dây -> tay với lên -> lắp tên kéo lại
    this.poseBow(this.aim, 1 - THREE.MathUtils.clamp(this.attackCooldown / this.drawTotal, 0, 1));
  }

  // aim: mức giương cung; cycle (0..1): vừa buông tên -> kéo căng dây
  poseBow(aim, cycle) {
    const T = this.torso, el = this.blockBody.elbows, LS = this.leftShoulder, RS = this.rightShoulder, elev = this.elev ?? 0;
    const hand = cycle < 0.2 ? 1 : cycle < 0.45 ? 1 - ((cycle - 0.2) / 0.25) * 0.6 : 0.4 + 0.6 * Math.min(1, (cycle - 0.45) / 0.4);
    const held = cycle >= 0.45 && aim > 0.5; // tay đang giữ dây
    const pull = held ? hand * DRAW * aim : 0;

    // Xoay người; đầu và hông xoay ngược lại để vẫn nhìn & chạy thẳng
    const yaw = AIM_YAW * aim;
    T.rotation.y = yaw;
    this.head.rotation.y = -yaw;
    const legs = yaw * (this.isMoving ? 1 : 0.4);
    this.leftHip.rotation.y -= legs;
    this.rightHip.rotation.y -= legs;
    const inv = _q1.copy(T.quaternion).invert();

    // Tay trái duỗi thẳng về phía trước
    const dir = _v1.set(0.24, Math.sin(elev), Math.cos(elev)).normalize().applyQuaternion(inv);
    if (aim) LS.quaternion.slerp(_q2.setFromUnitVectors(DOWN, dir), aim);
    else LS.rotation.x = LS.rotation.x * 0.45 - 0.1; // chạy thì tay cầm cung ít vung
    el[0].rotation.x = THREE.MathUtils.lerp(el[0].rotation.x, -0.04, aim);

    // Cung giữ hướng riêng, không phụ thuộc tay: bên hông thì ngả ra trước, ngắm thì dựng đứng
    const bowQ = _q2.setFromEuler(_e1.set(0.5, 0, this.gownTrain ? -0.5 : 0.12)).slerp(_q3.setFromEuler(_e1.set(-elev, 0, -0.1)), aim).premultiply(inv);
    const armQ = _q3.copy(LS.quaternion).multiply(el[0].quaternion);
    this.bowPivot.quaternion.copy(_q4.copy(armQ).invert()).multiply(bowQ);

    // Dây cung & tên
    const nock = STRING_Z - pull;
    this.bowStrings.forEach((m, i) => {
      const s = i ? -1 : 1, dy = -s * BOW_TIP, dz = nock + 0.46;
      m.position.set(0, s * BOW_TIP, -0.46);
      m.scale.y = Math.hypot(dy, dz);
      m.rotation.x = Math.atan2(dz, dy);
    });
    this.nocked.visible = held;
    this.nocked.position.z = nock + 1.1;

    // Tay phải nắm đúng chỗ dây (hoặc giữ ở má lúc vừa buông)
    if (aim > 0) {
      const at = _v2.set(0, -FORE, 0).applyQuaternion(armQ).add(_v1.set(0, -UPPER, 0).applyQuaternion(LS.quaternion)).add(LS.position);
      at.add(_v1.set(0, 0, STRING_Z - hand * DRAW).applyQuaternion(bowQ));
      const bend = reach(at, RS.position, _q4);
      RS.quaternion.slerp(_q4, aim);
      el[1].rotation.x = THREE.MathUtils.lerp(el[1].rotation.x, bend, aim);
    }
  }

  // ---------- TRẠNG THÁI ----------
  get inZone() {
    const z = this.zone;
    return !!(z && !this.isDead && horizontalDistance(this.position, z.center) <= ARCHER_SKILLS.Z.radius);
  }

  get damageMultiplier() {
    return this.inZone ? 1 + ARCHER_SKILLS.Z.damageBonus : 1;
  }

  get attackSpeedMultiplier() {
    return this.inZone ? 1 + ARCHER_SKILLS.Z.attackSpeedBonus : 1;
  }

  get attackInterval() {
    return ARCHER_SKILLS.M1.interval / this.attackSpeedMultiplier;
  }

  dmg(base) {
    return Math.round(base * this.damageMultiplier);
  }

  // Số tên đang cắm trên một mục tiêu
  marksOn(target) {
    return this.marks.get(target)?.count ?? 0;
  }

  get totalMarks() {
    let n = 0;
    for (const m of this.marks.values()) n += m.count;
    return n;
  }

  // Kẻ địch có tên cắm, còn sống, trong tầm giật
  pullableTargets() {
    const list = [];
    for (const [t, m] of this.marks) {
      if (t.isDead || m.count <= 0) continue;
      if (horizontalDistance(t.position, this.position) > ARCHER_SKILLS.X.range + (t.hitRadius ?? 1)) continue;
      list.push(t);
    }
    return list;
  }

  // X không có tên nào để giật (trong tầm) thì không dùng được
  isSkillBlocked(key) {
    return key === 'X' && this.pullableTargets().length === 0;
  }

  canCast(key) {
    if (this.replaying) return true;
    if (this.isSkillBlocked(key)) return false;
    return super.canCast(key);
  }

  // Máy khách (chơi qua mạng): đặt số tên đang cắm trên mục tiêu theo chủ phòng
  setMarks(target, n) {
    if (!target) return;
    const cur = this.marksOn(target);
    if (n <= 0) { if (cur) this.clearMarks(target); return; }
    if (n > cur) this.addMarks(target, n - cur);
    else if (n < cur) { this.clearMarks(target); this.addMarks(target, n); }
    const m = this.marks.get(target);
    if (m) m.timer = ARCHER_SKILLS.PASSIVE.duration; // chủ phòng quyết định lúc rơi
  }

  die(killer = null) {
    super.die(killer);
    this.clearAllMarks();
  }

  respawn() {
    super.respawn();
    this.clearAllMarks();
    this.removeZone();
  }

  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  // ---------- MÀU HIỆU ỨNG (skin đổi được qua skin.fxColors) ----------
  get fxWind() { return this.skin?.fxColors?.wind ?? WIND; }
  get fxLeaves() { return this.skin?.fxColors?.leaves ?? LEAF_COLORS; }
  get fxArc() { return this.skin?.fxColors?.arc ?? 0xffffff; }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castZone(camera);
    if (key === 'X') return this.castPull(vfx, camera);
    if (key === 'C') return this.castRain(aimPoint, targets, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  // ---------- MŨI TÊN ----------
  makeArrow(scale = 1) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(shaftGeo, this.arrowMats.shaft));
    g.add(new THREE.Mesh(tipGeo, this.arrowMats.tip));
    g.add(new THREE.Mesh(fletchGeo, this.arrowMats.fletch));
    this.arrowExtra?.(g); // skin gắn thêm đồ lên mũi tên (VD lá cờ)
    g.scale.setScalar(scale);
    return g;
  }

  // ---------- ĐÁNH THƯỜNG: BẮN TÊN ----------
  // Bay thẳng theo hướng đang nhìn, trúng kẻ địch đầu tiên (kể cả trụ).
  // Hỗ trợ ngắm: có địch trong tầm lệch ít so với hướng ngắm thì bắn thẳng vào nó.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = ARCHER_SKILLS.M1;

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

    const isFinisher = this.comboIndex === 3;
    const mesh = this.makeArrow(isFinisher ? 1.35 : 1);
    const muzzle = 1.3; // tên xuất phát trước người -> quãng bay trừ đi để tầm tính từ tâm người
    mesh.position.copy(this.position).addScaledVector(dir, muzzle);
    mesh.position.y = 2.9;
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(mesh);
    this.arrows.push({
      mesh, dir: dir.clone(), traveled: 0, maxTravel: cfg.range - muzzle,
      damage: this.dmg(isFinisher ? cfg.finisherDamage : cfg.damage),
      kind: isFinisher ? 'crit' : 'basic'
    });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = this.attackInterval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateArrow(a, i, dt, vfx, targets) {
    const cfg = ARCHER_SKILLS.M1;
    const step = Math.min(cfg.speed * dt, a.maxTravel - a.traveled);
    const from = a.mesh.position.clone();
    a.mesh.position.addScaledVector(a.dir, step);
    a.traveled += step;
    a.trailCd = (a.trailCd ?? 0) - dt;
    if (a.trailCd <= 0) { a.trailCd = 0.025; this.spawnWindMote(a.mesh.position.clone().addScaledVector(a.dir, -0.8), a.kind === 'crit' ? 0.26 : 0.16); }

    // Xét va chạm theo cả đoạn bay trong khung hình (FPS thấp tên bay xa mỗi khung -> không xuyên qua người)
    let hit = null;
    let hitAlong = Infinity;
    for (const t of this.getAttackTargets(targets)) {
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      const along = THREE.MathUtils.clamp((t.position.x - from.x) * a.dir.x + (t.position.z - from.z) * a.dir.z, 0, step);
      const px = from.x + a.dir.x * along - t.position.x;
      const pz = from.z + a.dir.z * along - t.position.z;
      if (Math.hypot(px, pz) > cfg.hitRadius + r || along >= hitAlong) continue;
      hit = t;
      hitAlong = along;
    }
    if (hit) {
      const t = hit;
      a.mesh.position.copy(from).addScaledVector(a.dir, hitAlong);
      t.takeDamage(a.damage, a.kind, this);
      if (!t.isDead) this.addMarks(t, 1);
      soundFX.playHitImpact(a.kind === 'crit');
      if (vfx) vfx.spawnHitSparks(a.mesh.position.clone());
      this.spawnLeaves(a.mesh.position.clone(), a.kind === 'crit' ? 6 : 3, 1.6, 0.6);
      this.removeArrow(i);
      return;
    }
    if (a.traveled >= a.maxTravel) this.removeArrow(i);
  }

  removeArrow(i) {
    this.scene.remove(this.arrows[i].mesh);
    this.arrows.splice(i, 1);
  }

  // ---------- NỘI TẠI: TÊN CẮM ----------
  // Chỉ cắm lên tướng (và hình nhân tập ở sảnh)
  addMarks(target, n) {
    if (!(target.isChampion || target.isDummy) || target.isDead || !target.group) return;
    const P = ARCHER_SKILLS.PASSIVE;
    let m = this.marks.get(target);
    if (!m) {
      m = { count: 0, timer: 0, meshes: [] };
      this.marks.set(target, m);
    }
    m.count = Math.min(P.maxArrows, m.count + n);
    m.timer = P.duration;
    // Mũi tên cắm trên người: rải quanh thân, đuôi chĩa ra ngoài
    while (m.meshes.length < m.count) {
      const k = m.meshes.length;
      const arrow = this.makeArrow(0.7);
      const ang = k * 2.4 + Math.random() * 0.5;      // rải đều quanh người
      const r = (target.hitRadius ?? 1.1) + 0.5;
      arrow.position.set(Math.sin(ang) * r, 2.3 + (k % 3) * 0.55, Math.cos(ang) * r);
      arrow.rotation.order = 'YXZ';
      arrow.rotation.y = ang + Math.PI;               // mũi chĩa vào thân
      arrow.rotation.x = -0.25 + Math.random() * 0.2; // hơi chúc xuống
      target.group.add(arrow);
      m.meshes.push(arrow);
    }
  }

  clearMarks(target) {
    const m = this.marks.get(target);
    if (!m) return;
    for (const a of m.meshes) a.parent?.remove(a);
    this.marks.delete(target);
  }

  clearAllMarks() {
    for (const t of [...this.marks.keys()]) this.clearMarks(t);
  }

  updateMarks(dt) {
    for (const [t, m] of this.marks) {
      m.timer -= dt;
      if (t.isDead || m.timer <= 0) this.clearMarks(t);
    }
  }

  // ---------- Z: PHONG TIỄN TRẬN ----------
  castZone(camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = ARCHER_SKILLS.Z;
    this.removeZone();

    const center = this.position.clone().setY(0);
    const group = new THREE.Group();
    group.position.set(center.x, 0.05, center.z);
    const floor = new THREE.Mesh(circleGeo, glowMat(this.fxWind, 0.14));
    floor.rotation.x = -Math.PI / 2;
    floor.scale.setScalar(cfg.radius);
    group.add(floor);
    const edge = new THREE.Mesh(ringGeo, glowMat(this.fxWind, 0.85));
    edge.rotation.x = -Math.PI / 2;
    edge.scale.setScalar(cfg.radius);
    group.add(edge);
    // Các vệt gió cong xoay vòng
    const swirl = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const arc = new THREE.Mesh(arcGeo, glowMat(this.fxArc, 0.55));
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = (i / 6) * Math.PI * 2;
      arc.scale.setScalar(cfg.radius * (0.45 + (i % 3) * 0.22));
      arc.position.y = 0.02 + i * 0.002;
      swirl.add(arc);
    }
    group.add(swirl);
    // Lá bay vòng quanh vùng gió ở nhiều độ cao
    const orbit = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const leaf = new THREE.Mesh(leafGeo, new THREE.MeshBasicMaterial({ color: this.fxLeaves[i % this.fxLeaves.length], transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      const a = (i / 14) * Math.PI * 2;
      const r = cfg.radius * (0.35 + (i % 4) * 0.18);
      leaf.position.set(Math.sin(a) * r, 0.6 + (i % 5) * 0.7, Math.cos(a) * r);
      leaf.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      leaf.scale.setScalar(1.1);
      orbit.add(leaf);
    }
    group.add(orbit);
    // 2 lớp xoáy gió trên cao
    const upper = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const arc = new THREE.Mesh(arcGeo, glowMat(this.fxWind, 0.35));
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = (i / 4) * Math.PI * 2;
      arc.scale.setScalar(cfg.radius * (0.4 + (i % 2) * 0.25));
      arc.position.y = 1.5 + (i % 2) * 1.5;
      upper.add(arc);
    }
    group.add(upper);
    this.scene.add(group);

    this.zone = { center, timer: cfg.duration, group, floor, edge, swirl, orbit, upper };
    this.spawnLeaves(center.clone().setY(1), 10, cfg.radius * 0.6, 0.9);
    this.castPoseTimer = 0.15;
    this.spawnRingFlash(center.clone(), cfg.radius, 0.35);
    soundFX.playDash();
    camera?.addShake?.(0.1);
    return true;
  }

  updateZone(dt) {
    const z = this.zone;
    if (!z) return;
    z.timer -= dt;
    if (z.timer <= 0) { this.removeZone(); return; }
    z.swirl.rotation.y += dt * 2.5;
    z.orbit.rotation.y += dt * 1.8;
    z.orbit.children.forEach((l, i) => { l.rotation.x += dt * 3; l.position.y += Math.sin(this.animTime * 3 + i) * 0.01; });
    z.upper.rotation.y -= dt * 3.2;
    const blink = z.timer < 0.7 ? 0.5 + 0.5 * Math.sin(this.animTime * 30) : 1;
    z.floor.material.opacity = (0.1 + 0.05 * Math.sin(this.animTime * 5)) * blink;
    z.edge.material.opacity = 0.85 * blink;
  }

  removeZone() {
    const z = this.zone;
    if (!z) return;
    this.scene.remove(z.group);
    disposeTree(z.group);
    this.zone = null;
  }

  // ---------- X: CÂU HỒN TIỄN ----------
  castPull(vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = ARCHER_SKILLS.X;
    this.castPoseTimer = 0.2;

    for (const t of this.pullableTargets()) {
      const n = this.marksOn(t);
      const from = t.position.clone();
      t.takeDamage(this.dmg(cfg.damagePerArrow * n), 'skill', this);
      this.spawnReturningArrows(from, n);
      this.spawnSoulChain(this.position, from, 0.35);
      this.spawnLeaves(from.clone().setY(2.5), 4 + n, 1.8, 0.6);
      this.clearMarks(t);
      if (t.isDead) continue;

      // Kéo về phía Tiễn Nữ: mỗi mũi pullPerArrow mét, không gần hơn minDistance.
      // Đang bị Hộ Vệ cõng thì không giật xuống được.
      if (!t.carriedBy && t.pullTowards) {
        const toMe = new THREE.Vector3(this.position.x - t.position.x, 0, this.position.z - t.position.z);
        const dist = toMe.length();
        const pullDist = Math.min(n * cfg.pullPerArrow, Math.max(0, dist - cfg.minDistance));
        if (pullDist > 0.05) {
          const dest = t.position.clone().addScaledVector(toMe.normalize(), pullDist);
          dest.y = 0;
          this.world?.clampToBounds(dest, t.hitRadius ?? 1);
          t.pullTowards(dest, 0.12 + 0.03 * n, 0, vfx);
        }
      }
      t.applySlow?.(cfg.slow, cfg.slowDuration);
      this.spawnRingFlash(t.position.clone(), 2.2, 0.3);
    }

    soundFX.playPullWhoosh();
    camera?.addShake?.(0.15);
    return true;
  }

  // Hiệu ứng: các mũi tên bị giật bay ngược về tay Tiễn Nữ
  spawnReturningArrows(from, n) {
    const shots = [];
    for (let i = 0; i < n; i++) {
      const a = this.makeArrow(0.8);
      a.position.set(from.x + (Math.random() - 0.5) * 1.2, 2.3 + Math.random() * 1.2, from.z + (Math.random() - 0.5) * 1.2);
      this.scene.add(a);
      shots.push({ mesh: a, start: a.position.clone() });
    }
    this.addEffect(0.22, (k) => {
      const end = this.position.clone().setY(2.8);
      for (const s of shots) {
        s.mesh.position.lerpVectors(s.start, end, k * k);
        s.mesh.lookAt(end.x, s.mesh.position.y, end.z);
        s.mesh.rotateY(Math.PI); // đuôi tên bay trước (bị giật ngược)
        if (Math.random() < 0.5) this.spawnWindMote(s.mesh.position.clone(), 0.2, 0.2);
      }
    }, () => {
      for (const s of shots) this.scene.remove(s.mesh);
    });
  }

  // ---------- C: LÙI BƯỚC TIỄN VŨ ----------
  castRain(aim, targets, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = ARCHER_SKILLS.C;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));

    // Tốc biến lùi (bị giam trong Thánh Vực thì đứng nguyên, mưa tên vẫn rơi)
    if (!this.isMobilityLocked) {
      this.spawnRingFlash(this.position.clone(), 1.8, 0.25);
      const dest = this.position.clone().addScaledVector(dir, -cfg.blinkDistance);
      dest.y = 0;
      this.world?.clampToBounds(dest, this.hitRadius);
      this.isDashing = false;
      this.isGrounded = true;
      this.jumpVelocity = 0;
      this.position.copy(dest);
      this.group.position.copy(dest);
      this.spawnRingFlash(dest.clone(), 2.4, 0.3);
    }
    this.castPoseTimer = 0.3;
    this.skyAim = 0.45; // giương cung lên trời

    // Vùng mưa: chữ nhật phía trước chỗ đứng mới
    const origin = this.position.clone().setY(0).addScaledVector(dir, cfg.rainOffset);
    const telegraph = new THREE.Mesh(new THREE.PlaneGeometry(cfg.rainWidth, cfg.rainLength), glowMat(this.fxWind, 0.18));
    telegraph.geometry.translate(0, cfg.rainLength / 2, 0);
    telegraph.rotation.order = 'YXZ';
    telegraph.rotation.y = Math.atan2(dir.x, dir.z);
    telegraph.rotation.x = Math.PI / 2;
    telegraph.position.set(origin.x, 0.06, origin.z);
    this.scene.add(telegraph);

    this.rains.push({ origin, dir, timer: 0, wave: 0, telegraph, targets });

    soundFX.playDash();
    soundFX.playLeapLaunch();
    camera?.addShake?.(0.2);
    return true;
  }

  // Chiêu né được: vùng mưa tên (còn đợt chưa rơi)
  dodgeHazards() {
    const cfg = ARCHER_SKILLS.C;
    return this.rains.map(rain => shapeHazard(
      rain,
      (pos, r) => this.inRain(rain, pos, r),
      cfg.firstWaveDelay + rain.wave * cfg.waveInterval - rain.timer
    ));
  }

  inRain(rain, pos, r) {
    const cfg = ARCHER_SKILLS.C;
    const side = new THREE.Vector3(rain.dir.z, 0, -rain.dir.x);
    const to = new THREE.Vector3(pos.x - rain.origin.x, 0, pos.z - rain.origin.z);
    const along = to.dot(rain.dir);
    const lateral = Math.abs(to.dot(side));
    return along >= -r && along <= cfg.rainLength + r && lateral <= cfg.rainWidth / 2 + r;
  }

  updateRain(rain, i, dt, vfx, targets, camera) {
    const cfg = ARCHER_SKILLS.C;
    rain.timer += dt;
    rain.telegraph.material.opacity = 0.14 + 0.08 * Math.sin(this.animTime * 20);
    const nextAt = cfg.firstWaveDelay + rain.wave * cfg.waveInterval;
    if (rain.timer >= nextAt) {
      rain.wave++;
      const list = targets ?? rain.targets;
      for (const t of this.getSkillTargets(list)) {
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (!this.inRain(rain, t.position, r)) continue;
        t.takeDamage(this.dmg(cfg.damagePerWave), 'ult', this);
        if (!t.isDead) this.addMarks(t, cfg.arrowsPerWave);
      }
      this.spawnFallingArrows(rain);
      soundFX.playGroundSlamImpact();
      camera?.addShake?.(0.12);
    }
    if (rain.wave >= cfg.waves) {
      // Chờ đợt tên cuối rơi xong rồi xoá vệt báo
      const tele = rain.telegraph;
      this.rains.splice(i, 1);
      this.addEffect(0.3, (k) => { tele.material.opacity = 0.2 * (1 - k); }, () => {
        this.scene.remove(tele);
        disposeTree(tele);
      });
    }
  }

  // Mỗi đợt: một loạt tên cắm xuống khắp vùng
  spawnFallingArrows(rain) {
    const cfg = ARCHER_SKILLS.C;
    const side = new THREE.Vector3(rain.dir.z, 0, -rain.dir.x);
    const drops = [];
    for (let i = 0; i < 16; i++) {
      const along = Math.random() * cfg.rainLength;
      const lat = (Math.random() - 0.5) * cfg.rainWidth;
      const ground = rain.origin.clone().addScaledVector(rain.dir, along).addScaledVector(side, lat);
      const a = this.makeArrow(1.1);
      a.rotation.x = Math.PI / 2; // mũi chĩa thẳng xuống
      a.position.set(ground.x, 14 + Math.random() * 4, ground.z);
      this.scene.add(a);
      drops.push({ mesh: a, y0: a.position.y });
    }
    this.addEffect(0.45, (k) => {
      const fall = Math.min(1, k / 0.55); // rơi trong ~0.25s rồi cắm lại trên đất
      for (const d of drops) {
        d.mesh.position.y = THREE.MathUtils.lerp(d.y0, 0.9, fall * fall);
        if (fall < 1 && Math.random() < 0.35) this.spawnWindMote(d.mesh.position.clone().setY(d.mesh.position.y + 1.2), 0.2, 0.18);
        if (fall >= 1 && !d.landed) {
          d.landed = true;
          const g = d.mesh.position.clone().setY(0.3);
          this.spawnWindMote(g, 0.6, 0.3);
          if (Math.random() < 0.4) this.spawnLeaves(g, 2, 1.2, 0.5);
        }
      }
    }, () => {
      for (const d of drops) this.scene.remove(d.mesh);
    });
  }

  // ---------- HIỆU ỨNG ----------
  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  // Lá xanh bay lả tả (bung ra từ pos)
  spawnLeaves(pos, n = 6, spread = 2, life = 0.8) {
    for (let i = 0; i < n; i++) {
      const leaf = new THREE.Mesh(leafGeo, new THREE.MeshBasicMaterial({ color: this.fxLeaves[i % this.fxLeaves.length], transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
      leaf.scale.setScalar(0.9 + Math.random() * 0.5);
      leaf.position.copy(pos);
      leaf.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(leaf);
      const a = Math.random() * Math.PI * 2;
      const v = spread * (0.6 + Math.random() * 0.8);
      const vx = Math.sin(a) * v, vz = Math.cos(a) * v, vy = 1.5 + Math.random() * 2;
      const spin = (Math.random() - 0.5) * 0.4;
      const p0 = pos.clone();
      this.addEffect(life, (k) => {
        leaf.position.set(p0.x + vx * k, p0.y + vy * k - 2.5 * k * k, p0.z + vz * k);
        leaf.rotation.x += spin;
        leaf.rotation.z += spin * 0.7;
        leaf.material.opacity = 0.95 * (1 - k * k);
      }, () => { this.scene.remove(leaf); leaf.material.dispose(); });
    }
  }

  // Đốm gió mờ (vệt sau tên)
  spawnWindMote(pos, size = 0.18, life = 0.22) {
    const m = new THREE.Mesh(moteGeo, glowMat(this.fxWind, 0.6));
    m.position.copy(pos);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.addEffect(life, (k) => {
      m.scale.setScalar(size * (1 - 0.6 * k));
      m.material.opacity = 0.6 * (1 - k);
    }, () => { this.scene.remove(m); m.material.dispose(); });
  }

  // Sợi xích hồn xanh nối 2 điểm (Câu Hồn Tiễn)
  spawnSoulChain(from, to, duration = 0.3) {
    const a = from.clone().setY(2.6), b = to.clone().setY(2.8);
    const seg = b.clone().sub(a);
    const len = Math.max(0.1, seg.length());
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), glowMat(this.fxWind, 0.9));
    beam.position.copy(a).addScaledVector(seg, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.clone().normalize());
    beam.scale.y = len;
    this.scene.add(beam);
    // Các mắt xích sáng chạy dọc sợi
    const links = [];
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(moteGeo, glowMat(this.fxArc, 0.9));
      l.scale.setScalar(0.22);
      this.scene.add(l);
      links.push(l);
    }
    this.addEffect(duration, (k) => {
      beam.material.opacity = 0.9 * (1 - k);
      beam.scale.x = beam.scale.z = 1 + Math.sin(k * 30) * 0.3;
      links.forEach((l, i) => {
        const t = ((i / links.length) + k * 2) % 1; // chạy từ mục tiêu về tay
        l.position.lerpVectors(a, b, 1 - t);
        l.material.opacity = 0.9 * (1 - k);
      });
    }, () => {
      this.scene.remove(beam); beam.geometry.dispose(); beam.material.dispose();
      for (const l of links) { this.scene.remove(l); l.material.dispose(); }
    });
  }

  spawnRingFlash(pos, radius, duration) {
    const ring = new THREE.Mesh(ringGeo, glowMat(this.fxWind, 0.9));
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

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    for (let i = this.arrows.length - 1; i >= 0; i--) this.updateArrow(this.arrows[i], i, dt, vfx, targets);
    for (let i = this.rains.length - 1; i >= 0; i--) this.updateRain(this.rains[i], i, dt, vfx, targets, camera);
    this.updateMarks(dt);
    this.updateZone(dt);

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
