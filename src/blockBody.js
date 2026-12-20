import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { markEdges, stdMat } from './modelParts.js';

// ========================================================
// THÂN GHÉP KHỐI (người dùng tự vẽ mẫu, 19/12/2026)
// Ý tưởng: lấy vài khối cơ bản, xoay / lặp / cho cắt qua nhau -> một khối tổng phức tạp.
// Viên gạch chính là "tấm vát" (hộp thon về một đầu); thân = 1 tấm xoay 4 lần (0, 45, 90, 135 độ).
// Khối nào cử động cùng nhau và cùng màu thì gộp làm một mesh; qua khớp thì tách.
// Khung giữ nguyên tên khớp cũ (torso, leftShoulder, leftKnee...) nên hoạt ảnh & chiêu cũ vẫn chạy,
// thêm khớp mới: khuỷu tay và cổ chân (champ.blockBody).
// ========================================================

// Cỡ từng phần, tách 2 chiều: x = bề ngang (nhìn từ trước), z = bề dày (trước ra sau). Không đổi chiều cao.
const BULK = { torso: { x: 1.1, z: 0.825 }, arm: { x: 1.1, z: 1.32 }, leg: { x: 1.1, z: 1.32 } };
const HEAD = 0.57; // cỡ đầu so với đầu hộp cũ
let bulk = BULK.torso; // đang dựng phần nào thì lấy số của phần đó
// Gọi trước khi dựng một phần: tên phần của Terro ('torso', 'arm', 'leg') hoặc cỡ riêng { x, z } của tướng khác
export const useBulk = (v) => { bulk = typeof v === 'string' ? BULK[v] : v; };

// Tấm vát: rộng w, dày t, cao h, đầu dưới thon còn k lần; mặt trên ở độ cao top; xoay quanh trục đứng
export function slab(w, t, h, { k = 1, kt = 1, top = 0, rot = 0, x = 0, z = 0 } = {}) {
  const g = markEdges(new THREE.BoxGeometry(w, h, t));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const low = p.getY(i) < 0;
    p.setXYZ(i, p.getX(i) * (low ? k : 1), p.getY(i) + top - h / 2, p.getZ(i) * (low ? kt : 1));
  }
  g.rotateY(rot).translate(x, 0, z).scale(bulk.x, 1, bulk.z); // kéo giãn sau khi xoay: cả chùm tấm dẹt đều
  g.computeVertexNormals();
  return g;
}

// Chùm n tấm xoay đều quanh trục. Mỗi tấm lệch cao độ một chút để các mặt trùng nhau không nhấp nháy.
export function burst(n, w, t, h, o = {}) {
  return Array.from({ length: n }, (_, i) => slab(w, t, h, { ...o, top: (o.top ?? 0) - i * 0.006, rot: (o.rot ?? 0) + (i * Math.PI) / n }));
}

export function part(parent, mat, geos) {
  const m = new THREE.Mesh(mergeGeometries(geos.flat()), mat);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export const joint = (parent, x, y, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

const THIGH = 1.5, SHIN = 1.5, FOOT = 0.3, HIP_Y = -0.3; // chân dài 3.3, hơn nửa chiều cao

// DÁNG ĐỨNG & DÁNG CHẠY của từng tướng (góc tính bằng rad; mảng = [trái, phải])
const FIGHTER = {
  // Thế võ sĩ (người dùng chê chân chụm "hèn"): dạng chân, chân trái bước lên trước, lưng thẳng, tay hơi giang
  stand: { thigh: [-0.3, 0.02], knee: [0.34, 0.2], pitch: -0.1, armOut: 0.1, elbow: [-0.45, -0.35], spread: 0.17 },
  run: { base: -0.2, swing: 0.72, knee: 1.4, pitch: 0, roll: 0, elbow: -1.35, spread: 0.03, bob: 0.1 },
  cast: 0.2 // dạng chân khi tung chiêu
};

// Dọn thân hộp cũ: bỏ đồ trang trí, giữ đầu và các khớp, đưa tay chân về gốc khớp
export function clearBody(c) {
  const keep = new Set([c.head, c.leftShoulder, c.rightShoulder, c.leftHip, c.rightHip]);
  for (const o of [...c.torso.children]) if (!keep.has(o)) c.torso.remove(o);
  for (const n of ['left', 'right']) {
    c[n + 'Arm'].clear();
    for (const p of ['Arm', 'Thigh', 'Shin']) c[n + p].position.set(0, 0, 0);
  }
}

// Khai báo số đo chân & dáng đi sau khi dựng xong. dim: { thigh, shin, foot, hipY }
export function finishBody(c, { elbows, feet, dim, style = FIGHTER, barLift }) {
  const rise = dim.thigh + dim.shin + dim.foot - 2.7; // người cao / thấp hơn thân hộp cũ bao nhiêu
  c.blockBody = { elbows, feet, dim, style, rise, elbowTarget: [0, 0] };
  c.barLift = barLift ?? rise; // thanh máu & sao choáng theo chiều cao mới
  c.status.starHeight += c.barLift;
}

// Mặt trước của thân ở độ cao y (thân thon dần xuống eo) và độ nghiêng của nó: để gắn đồ lên ngực
export const chestZ = (y) => 0.9 * BULK.torso.z * (1 - 0.51 * (1.75 - y) / 1.95);
export const CHEST_TILT = 0.192;

// Màu từng phần; skin ghi đè bằng skin.block (mỗi mục: [màu, tuỳ chọn vật liệu])
const COLORS = {
  metal: [0x8a93a6, { metalness: 0.6, roughness: 0.35 }],   // giáp vai, giáp gối, khoá đai, đốt ngón tay
  glove: [0x3a4150, { metalness: 0.5, roughness: 0.45 }],   // găng loe
  fist: null,                                               // nắm đấm (null: cùng màu găng)
  belt: [0x3a4150, { metalness: 0.5, roughness: 0.45 }],
  boot: [0x4a3423, { roughness: 0.8 }],
  sleeve: null                                              // cẳng tay (null: màu da)
};

// Thay thân hộp cũ của tướng bằng thân ghép khối. Gọi cuối buildModel, trước khi gắn mặt & tóc.
export function buildBlockBody(c) {
  const cloth = c.torso.material, legs = c.leftThigh.material, skin = c.leftArm.children[0].material;
  const P = c.palette;
  const look = c.skin?.block ?? {};
  const pick = (k, fallback) => { const v = look[k] ?? COLORS[k]; return v ? stdMat(c, v[0], v[1]) : fallback; };
  legs.color.setHex(look.legs ?? (c.team === 'red' ? 0x7d4a56 : 0x4d6089)); // quần sáng hơn bảng màu gốc: khỏi chìm vào nền tối trong trận
  const metal = pick('metal'), glove = pick('glove'), belt = pick('belt');
  const fist = pick('fist', glove), sleeve = pick('sleeve', skin);
  const glow = stdMat(c, P.accent, { emissive: P.accent, emissiveIntensity: 0.9 });
  const boot = pick('boot');

  clearBody(c);

  // THÂN: 1 tấm vát x 4; hông: tấm đó lật ngược
  bulk = BULK.torso;
  c.torso.geometry = mergeGeometries([
    ...burst(4, 1.8, 0.61, 1.95, { k: 0.49, top: 1.75 }),
    ...burst(4, 0.8, 0.34, 0.32, { k: 1.2, top: -0.16 })
  ]);
  part(c.torso, belt, burst(4, 1.04, 0.42, 0.22, { top: -0.06 }));      // đai
  part(c.torso, metal, [slab(0.34, 0.1, 0.28, { k: 0.6, top: -0.03, z: 0.54 })]);
  if (!c.skin) {
    const crest = part(c.torso, glow, [slab(0.42, 0.06, 0.46, { k: 0.15 })]); // phù hiệu nêm trên mảng ngực
    crest.position.set(0, 1.4, 0.705);
    crest.rotation.x = CHEST_TILT;
  }

  c.head.scale.setScalar(HEAD);
  c.head.position.y = 1.72 + HEAD * 0.625;

  const elbows = [], feet = [];
  [['left', -1], ['right', 1]].forEach(([n, s]) => {
    // TAY
    bulk = BULK.arm;
    const sh = c[n + 'Shoulder'], arm = c[n + 'Arm'];
    sh.position.set(s * 1.14, 1.33, 0);
    arm.geometry = mergeGeometries([
      slab(0.61, 0.61, 0.72, { top: 0.3, x: -s * 0.22 }),                 // khối vai cắm vào thân
      slab(0.52, 0.54, 1.1, { k: 0.8, kt: 0.8, top: 0.06, x: s * 0.12 }) // bắp tay
    ]);
    part(sh, metal, [slab(0.5, 0.74, 0.2, { k: 1.35, kt: 1.12, top: 0.42, x: s * 0.08 }), slab(0.34, 0.5, 0.14, { k: 1.3, top: 0.52, x: s * 0.04 })]);
    part(sh, glow, [slab(0.7, 0.85, 0.06, { top: 0.22, x: s * 0.08 })]);
    const el = joint(arm, s * 0.12 * bulk.x, -0.98);
    part(el, sleeve, burst(2, 0.42, 0.3, 0.5, { k: 0.95, top: 0.08 }));
    part(el, glove, burst(4, 0.48, 0.2, 0.55, { k: 1.4, top: -0.22 }));  // găng loe
    part(el, fist, [slab(0.56, 0.58, 0.4, { k: 0.85, kt: 0.85, top: -0.74 })]);
    part(el, glow, burst(4, 0.6, 0.25, 0.08, { top: -0.38 }));
    if (!look.plainFist) part(el, metal, [slab(0.46, 0.14, 0.16, { top: -0.86, z: 0.29 })]);  // đốt ngón tay
    elbows.push(el);

    // CHÂN
    bulk = BULK.leg;
    const hip = c[n + 'Hip'], knee = c[n + 'Knee'];
    hip.position.set(s * 0.4, HIP_Y, 0);
    c[n + 'Thigh'].geometry = mergeGeometries(burst(4, 0.64, 0.28, THIGH + 0.12, { k: 0.72, kt: 0.72, top: 0.06 }));
    knee.position.set(0, -THIGH, 0);
    c[n + 'Shin'].geometry = mergeGeometries([
      ...burst(4, 0.48, 0.21, SHIN, { k: 0.72, kt: 0.72, top: 0.08 }),
      slab(0.34, 0.3, SHIN * 0.6, { k: 0.5, kt: 0.2, top: -0.08, z: -0.14 })     // bắp chân
    ]);
    const cap = part(knee, metal, [slab(0.36, 0.14, 0.42, { k: 0.3, kt: 0.6 })]); // giáp gối hình nêm
    cap.position.set(0, 0.2, 0.25 * bulk.z);
    part(knee, boot, burst(4, 0.56, 0.23, 0.66, { k: 0.8, kt: 0.8, top: -SHIN + 0.66 }));
    const foot = joint(knee, 0, -SHIN);
    part(foot, boot, [slab(0.44, 0.5, 0.36, { k: 1.1, kt: 1.15, top: 0.06 }), slab(0.4, 0.5, 0.2, { k: 1.15, top: -0.1, z: 0.42 })]);
    feet.push(foot);
  });
  finishBody(c, { elbows, feet, dim: { thigh: THIGH, shin: SHIN, foot: FOOT, hipY: HIP_Y } });
}

// Tư thế mục tiêu cho thân mới. T: các góc mục tiêu mà updateAnimations vừa tính (sửa tại chỗ).
export function poseBlockBody(c, T) {
  const B = c.blockBody, { stand, run, cast } = B.style;
  const planted = c.isGrounded && !c.isLeaping;
  const special = c.isStomping || c.isRoaring || c.isDashing || c.isCharging || c.castPoseTimer > 0;
  B.toe = [0, 0];
  B.spread = c.isLeaping ? 0.12 : cast; // dạng chân (rad): tung chiêu thì đứng tấn rộng
  let el = [-0.28, -0.28]; // khuỷu hơi co khi đứng yên
  if (planted && c.isMoving && !special) {
    // Bước chạy: chân đưa ra trước thì gối gập gọn lại, chạm đất thì gần thẳng
    [0, Math.PI].forEach((off, i) => {
      const f = c.runCycle + off, swing = Math.max(0, Math.cos(f + 0.5));
      T.thigh[i] = run.base - run.swing * Math.sin(f);
      T.knee[i] = 0.25 + run.knee * swing;
      B.toe[i] = 0.55 * swing;
    });
    el = [run.elbow, run.elbow];
    B.spread = run.spread;
    T.pitch += run.pitch + (B.lean ?? 0); // lean: tướng tự cúi thêm (Rokka cõng người)
    T.roll += run.roll * Math.sin(c.runCycle);
  } else if (planted && !special) {
    for (let i = 0; i < 2; i++) { T.thigh[i] += stand.thigh[i]; T.knee[i] += stand.knee[i]; }
    T.pitch += stand.pitch;
    T.armZ[0] -= stand.armOut; T.armZ[1] += stand.armOut;
    B.spread = stand.spread;
    el = [...stand.elbow];
  }
  // Thân cúi / ngửa thì chân vẫn đứng vững trên đất
  if (planted && !c.isDashing && !c.isCharging) for (let i = 0; i < 2; i++) T.thigh[i] -= T.pitch;
  if (c.isLeaping) el = [-0.5, -0.5];
  if (c.isRoaring) el = [-1.1, -1.1];
  if (c.isBlocking) el = [-1.5, -1.5];
  if (c.isPunching && !c.isLeaping) {
    const right = c.comboIndex === 1 || c.comboIndex === 3;
    const ext = Math.sin(THREE.MathUtils.clamp(1 - c.punchTimer / 0.22, 0, 1) * Math.PI);
    el = [-1.7, -1.7];                        // tay kia thủ thế
    el[right ? 1 : 0] = -1.7 * (1 - ext);     // tay đấm duỗi thẳng
  }
  B.elbowTarget = el;
}

// Sau khi các khớp đã nội suy: xoay khuỷu, cổ chân, rồi hạ / nâng người cho bàn chân vừa chạm đất
export function settleBlockBody(c, k) {
  const B = c.blockBody, p = c.torso.rotation.x, { thigh, shin, foot, hipY } = B.dim;
  const bob = c.isMoving ? Math.abs(Math.cos(c.runCycle)) * B.style.run.bob : Math.sin(c.animTime * 2.2) * 0.015;
  let down = 0;
  B.open = THREE.MathUtils.lerp(B.open ?? 0, B.spread ?? 0, k);
  [[c.leftHip, c.leftKnee], [c.rightHip, c.rightKnee]].forEach(([hip, knee], i) => {
    B.elbows[i].rotation.x = THREE.MathUtils.lerp(B.elbows[i].rotation.x, B.elbowTarget[i], k);
    const a = p + hip.rotation.x, b = a + knee.rotation.x;
    const flat = c.isGrounded && !c.isLeaping ? -b + (B.toe?.[i] ?? 0) : 0.35;
    B.feet[i].rotation.x = THREE.MathUtils.lerp(B.feet[i].rotation.x, flat, k);
    // Dạng chân sang bên, gối & mũi chân mở ra; bàn chân xoay ngược lại để vẫn áp phẳng mặt đất
    const s = i ? 1 : -1;
    hip.rotation.y = s * B.open * 1.3;
    hip.rotation.z = s * B.open;
    B.feet[i].rotation.z = -s * B.open;
    down = Math.max(down, (thigh * Math.cos(a) + shin * Math.cos(b)) * Math.cos(B.open) + foot);
  });
  // Đang chạy: sải chân rộng nhất là lúc cả người bay qua, không hụp xuống theo chân
  if (c.isMoving && !c.isStomping) down = Math.max(down, (thigh + shin + foot) * 0.933);
  if (c.isGrounded && !c.isLeaping) c.torso.position.y = down - hipY * Math.cos(p) + bob;
}

// ---------- TÀ ÁO (Solva, Selyx...) ----------
// Một tà quanh hông: yaw = hướng quay ra, leg = chân nâng tà này lên (2: cả hai chân), low = thêm khúc dưới.
// Gom các tà vào c.cloth rồi gọi swayCloth mỗi khung hình.
export function clothPanel(c, yaw, r, w, h, mat, edge, leg, low) {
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
}

// Tà áo: rủ theo trọng lực, chân đá về phía nào thì đẩy tà phía đó lên, chạy thì tà sau tung ra.
// Góc tính trong hệ trục của thân: > 0 là hất ra ngoài.
export function swayCloth(c, k) {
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

// Dải vải nhiều khúc nối nhau (đuôi khăn, tóc đuôi ngựa): trả về các khớp từ gốc tới ngọn
export function ribbon(parent, mat, x, y, z, w, h, n) {
  const joints = [];
  for (let i = 0, g = parent; i < n; i++) {
    g = i ? joint(g, 0, -h) : joint(g, x, y, z);
    part(g, mat, [slab(w * (1 + i * 0.14), 0.08, h + 0.04, { k: 1.14 })]);
    joints.push(g);
  }
  return joints;
}
