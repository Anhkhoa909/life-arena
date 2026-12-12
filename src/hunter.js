import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { HUNTER_SKILLS, HUNTER_STATS, CHAMPION, TOWER } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace, addBoots } from './modelParts.js';
import { shapeHazard } from './hazards.js';

// ========================================================
// TƯỚNG 13: KIRRA · LIỆP QUỶ SƯ (quà thắng trận cuối Đại Tiệc Thiên Tài, 11/12/2026)
// Đấu sĩ săn đuổi: roi xích ngọc lục bảo + yêu thú đêm NUE luôn chạy cạnh (khác Fera: thú chỉ hiện lúc tung chiêu).
//  Đánh thường - Roi Xích   : quất tầm trung, trúng kẻ địch đầu tiên trên đường roi
//  Nội tại Dấu Săn          : đòn trúng tướng địch để dấu; đủ 3 dấu thì Nue tự vồ (sát thương + chậm).
//                             Kẻ mang dấu bị lộ vị trí, kể cả trong bụi
//  Z - Vồ Mồi               : Nue lao theo hướng ngắm, trúng thì ghìm chân; bấm lại: Xích Kéo - Kirra quăng roi kéo mình tới
//  X - Giật Mặt Nạ          : quất roi hình quạt; kẻ trúng không nhận được hiệu ứng có lợi mới (character.applyMaskBreak)
//  C - Cuộc Săn Đêm         : vòng săn: địch bị lộ, Kirra nhanh hơn, Nue to ra, đòn để 2 dấu (vồ nhanh gấp đôi);
//                             hết giờ Nue vồ cả vùng hình loa trước mặt: sát thương cố định + trói chân (không cần dấu)
// Nue không phải đơn vị riêng (không bị chọn làm mục tiêu): chỉ là hình + vị trí để vẽ chiêu.
// Máy khách chơi qua mạng (isPuppet) chỉ vẽ: không gây sát thương / khống chế / dấu; dấu & lượt vồ theo netExt.
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const K = HUNTER_SKILLS;

// Áo da săn xanh rêu sẫm, viền màu phe; roi & mắt báo luôn ngọc lục bảo (dấu hiệu riêng của tướng)
const HUNTER_PALETTES = {
  blue: { torso: 0x24372f, legs: 0x1a2420, accent: 0x3a8dff, accentEmissive: 0x0a2f66, skin: 0xf5cd30, hair: 0x15161c, fur: 0x5a4636 },
  red: { torso: 0x2f2a26, legs: 0x221a18, accent: 0xff4d5e, accentEmissive: 0x661018, skin: 0xf5cd30, hair: 0x15161c, fur: 0x5a4636 }
};

const EMERALD = 0x2fd68a;
const EMERALD_HOT = 0xa8ffd6;
const NUE_EYE_RED = 0xff3b3b;
// Nue: đen tuyền như bóng đêm (chỉ khác độ bóng để vẫn tách được hình khối)
const NUE_BLACK = 0x0b0b10;
const NUE_SHEEN = 0x1c1c28;
const NUE_SPIKE = 0x14141c;
const NUE_SCALE = 2.0;   // thần thú: thân to cỡ Kirra, vòng gai cao tới đầu Kirra (1.6 -> 2.0, người dùng 12/12)
const NUE_SIDE = 4.2;    // đứng cách Kirra sang phải (gai vai xoè rộng)
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const circleGeo = new THREE.CircleGeometry(1, 48);
const linkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.34);
const shardGeo = new THREE.OctahedronGeometry(1, 0);
const spikeGeo = new THREE.ConeGeometry(1, 1, 3);
const taperGeo = new THREE.CylinderGeometry(0.4, 1, 1, 3);  // lăng trụ tam giác thon, không đỉnh (sừng, mào)
const muzzleGeo = new THREE.CylinderGeometry(0.55, 1, 1, 3); // mõm Nue
const thinRingGeo = new THREE.RingGeometry(0.97, 1, 96); // viền vòng săn (vòng to, viền mảnh)
const SHARED = new Set([ringGeo, circleGeo, linkGeo, shardGeo, spikeGeo, thinRingGeo, taperGeo, muzzleGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
}
function solidMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}
function disposeTree(obj) {
  const mats = new Set();
  obj.traverse(o => {
    if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose();
    if (o.material) mats.add(o.material);
  });
  for (const m of mats) m.dispose();
}
// Vùng vồ cuối của C: hình thang trên mặt đất, hẹp ở Kirra, toả rộng ra xa (trục +Z cục bộ sau flatMesh)
function leapConeGeo() {
  const c = HUNTER_SKILLS.C;
  const n = c.leapWidthNear / 2, f = c.leapWidthFar / 2, L = c.leapLength;
  const s = new THREE.Shape();
  s.moveTo(-n, 0); s.lineTo(n, 0); s.lineTo(f, -L); s.lineTo(-f, -L); s.closePath();
  return new THREE.ShapeGeometry(s);
}
function flatMesh(geo, mat, y = 0.06) {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}

export class KirraHunter extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Kirra',
      ...opts,
      kit: HUNTER_SKILLS,
      stats: HUNTER_STATS,
      championId: 'hunter',
      palette: HUNTER_PALETTES[team] || HUNTER_PALETTES.blue
    });
    this.marks = new Map();   // kẻ địch -> { n, timer } (Dấu Săn)
    this.markFx = new Map();  // kẻ địch -> nhóm hình dấu trên đầu
    this.zRecast = null;      // { target, timer }: được Xích Kéo
    this.pull = null;         // { target, timer }: đang bị roi kéo tới mục tiêu
    this.hunt = null;         // { center, timer, group, ... }: vòng Cuộc Săn Đêm
    this.pounceQueue = [];    // { target, damage } chờ Nue vồ
    this.pounceCount = 0;     // số lần Nue đã vồ (máy khách so để vẽ cú vồ)
    this.effects = [];
    this.buildNue();
  }

  // ---------- MÔ HÌNH KIRRA: tóc đen buộc đuôi ngựa cao, áo da săn, vai lông thú, mặt nạ quỷ đeo hông, roi xích ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const hairMat = stdMat(this, P.hair, { roughness: 0.5 });
    const coatMat = stdMat(this, P.torso, { roughness: 0.75 });
    const legMat = stdMat(this, P.legs, { roughness: 0.75 });
    const furMat = stdMat(this, P.fur, { roughness: 0.95 });
    const accentMat = stdMat(this, P.accent, { emissive: P.accentEmissive, roughness: 0.4 });
    const emeraldMat = stdMat(this, EMERALD, { emissive: 0x0a5a34, roughness: 0.3, metalness: 0.4 });
    const steelMat = stdMat(this, 0xb8c4c0, { roughness: 0.3, metalness: 0.6 });
    const maskMat = stdMat(this, 0xf2ece0, { roughness: 0.4 });

    addFace(this, this.head, { eye: 0x0f5a3a, brow: 0x111116, mood: 'fierce', eyeGlow: EMERALD });

    // Tóc: đỉnh + mái lệch + 2 bên, đuôi ngựa cao buông sau lưng (lắc theo nhịp chạy)
    box(this.head, hairMat, 1.4, 0.32, 1.4, 0, 0.73, 0);
    box(this.head, hairMat, 0.9, 0.24, 0.16, -0.24, 0.5, 0.63);
    for (const s of [-1, 1]) box(this.head, hairMat, 0.14, 0.9, 1.2, s * 0.66, 0.2, -0.05);
    box(this.head, hairMat, 1.4, 1.0, 0.24, 0, 0.25, -0.6);
    box(this.head, accentMat, 0.36, 0.2, 0.36, 0, 0.85, -0.55); // dây buộc tóc màu phe
    this.ponytail = new THREE.Group();
    this.ponytail.position.set(0, 0.8, -0.7);
    this.head.add(this.ponytail);
    for (let i = 0; i < 4; i++) box(this.ponytail, hairMat, 0.4 - i * 0.06, 0.5, 0.36, 0, -0.1 - i * 0.45, -0.12 - i * 0.05);

    // Áo da: vạt áo dài sau lưng (xẻ đôi), thắt lưng da + khoá ngọc, đai chéo ngực
    box(this.torso, coatMat, 2.06, 2.06, 1.06, 0, 0, 0);
    for (const s of [-1, 1]) {
      const tail = box(this.torso, coatMat, 0.9, 1.6, 0.1, s * 0.5, -1.65, -0.5);
      tail.rotation.x = 0.12;
    }
    box(this.torso, legMat, 2.1, 0.28, 1.1, 0, -0.8, 0);
    box(this.torso, emeraldMat, 0.34, 0.34, 0.08, 0, -0.8, 0.56);
    const strap = box(this.torso, legMat, 0.24, 2.6, 0.08, 0, 0.05, 0.55);
    strap.rotation.z = 0.7;
    box(this.torso, accentMat, 2.1, 0.16, 1.1, 0, 0.98, 0); // cổ áo màu phe
    // Vai lông thú (nhà Venkai) - nhìn từ camera cao vẫn thấy rõ
    box(this.torso, furMat, 2.5, 0.42, 1.3, 0, 1.0, 0);
    for (const s of [-1, 1]) box(this.torso, furMat, 0.7, 0.36, 1.25, s * 1.15, 0.85, 0);
    // Mặt nạ quỷ đã giật được đeo bên hông trái
    const mask = new THREE.Group();
    mask.position.set(-1.08, -1.0, 0.2);
    mask.rotation.y = -0.5;
    this.torso.add(mask);
    box(mask, maskMat, 0.12, 0.62, 0.5, 0, 0, 0);
    for (const s of [-1, 1]) box(mask, solidMat(0x111111), 0.14, 0.1, 0.12, 0.01, 0.1, s * 0.13);
    box(mask, emeraldMat, 0.14, 0.24, 0.06, 0.01, -0.16, 0);

    // Găng da + bao cổ tay thép
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, legMat, 1.04, 0.5, 1.04, 0, -0.75, 0);
      box(arm, steelMat, 1.06, 0.12, 1.06, 0, -0.48, 0);
    }
    addBoots(this, legMat);

    // Roi xích: cán ở tay phải, cuộn xích treo bên hông phải (lúc quất thì vẽ dây roi riêng)
    this.whipHandle = new THREE.Group();
    this.whipHandle.position.set(0, -1.05, 0.2);
    this.rightArm.add(this.whipHandle);
    box(this.whipHandle, legMat, 0.2, 0.6, 0.2, 0, -0.15, 0.1);
    box(this.whipHandle, emeraldMat, 0.26, 0.12, 0.26, 0, -0.48, 0.1);
    this.coil = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.09, 6, 16), emeraldMat);
    this.coil.position.set(1.15, -0.95, 0.1);
    this.coil.rotation.y = Math.PI / 2;
    this.torso.add(this.coil);
  }

  // ---------- NUE: yêu thú đêm dạng khối, đen tuyền ----------
  // Thân thú chắc, chân hổ to có vuốt, đuôi là con rắn (đầu rắn ở cuối), vòng gai lăng trụ tam giác xoè quanh cổ.
  // Toàn thân đen; chỉ mắt (+ mắt rắn) sáng ngọc lục bảo. Dựng ở cỡ gốc rồi phóng NUE_SCALE.
  buildNue() {
    const g = new THREE.Group();
    const rig = new THREE.Group();
    rig.scale.setScalar(NUE_SCALE);
    g.add(rig);
    const fur = stdMat(this, NUE_BLACK, { roughness: 0.7 });
    const sheen = stdMat(this, NUE_SHEEN, { roughness: 0.35, metalness: 0.35, flatShading: true });
    // Gai: đen bóng kim loại; ánh ngọc (emissive) bật lên trong Cuộc Săn Đêm
    const spike = stdMat(this, NUE_SPIKE, { roughness: 0.55, metalness: 0.2, emissive: EMERALD, emissiveIntensity: 0, flatShading: true });
    // Mắt (+ mắt, lưỡi rắn): phe Đỏ đỏ rực để phân biệt Nue địch (đã bỏ vòng cổ màu phe), phe Xanh ngọc lục bảo
    const eye = new THREE.MeshBasicMaterial({ color: this.team === 'red' ? NUE_EYE_RED : EMERALD_HOT });
    this.materials.push(eye);

    // Gai hình chóp tam giác (ConeGeometry 3 cạnh): đặt từ điểm gốc base, hướng dir, dài len, dày r
    // (geo = taperGeo: lăng trụ tam giác thon, không mũi nhọn)
    const addSpike = (parent, base, dir, len, r, geo = spikeGeo, mat = spike) => {
      const m = new THREE.Mesh(geo, mat);
      const d = dir.clone().normalize();
      m.quaternion.setFromUnitVectors(UP, d);
      m.scale.set(r, len, r);
      m.position.copy(base).addScaledVector(d, len / 2);
      parent.add(m);
      return m;
    };

    // Thân thần thú: vạm vỡ, ngực / vai u to (12/12 người dùng: thân to cỡ Kirra)
    const body = new THREE.Group();
    body.position.y = 1.6;                                // chân dài hơn -> thân nâng cao (1.15 -> 1.6)
    rig.add(body);
    // Thân dài 3 khúc kiểu mèo lớn (người dùng 12/12): ngực to -> eo thon, bụng thót lên -> hông vừa
    box(body, fur, 1.3, 1.05, 1.3, 0, 0, 0.25);           // thân trước
    box(body, fur, 1.0, 0.82, 0.95, 0, 0.1, -0.85);       // eo thon
    box(body, fur, 1.12, 0.92, 0.8, 0, 0.07, -1.6);       // hông
    box(body, sheen, 0.7, 0.1, 2.6, 0, 0.55, -0.65);      // sống lưng bóng
    box(body, fur, 1.5, 1.2, 0.95, 0, 0.12, 0.75);        // ngực / vai u
    // Bờm kiểu sư tử (người dùng 12/12): khối lăng trụ tam giác thon không đỉnh, xếp KÍN vòng tròn quanh mặt
    // (cả dưới cằm), toả đều ra từ giữa mặt, ngả nhẹ về sau. 5 lớp so le: ngoài dài, giữa, trong sát mặt,
    // lớp đỡ phía sau và vòng ngắn ôm mặt để không hở. Phía dưới ngắn hơn chút cho khỏi chạm đất.
    const mane = new THREE.Group();
    mane.position.set(0, 0.4, 1.3);
    body.add(mane);
    const ring = (n, offset, base, z, lenTop, lenBot, r) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + offset) / n) * Math.PI * 2;
        const out = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
        const len = lenBot + (lenTop - lenBot) * (0.5 + 0.5 * Math.cos(a));
        addSpike(mane, out.clone().multiplyScalar(base).setZ(z), out.clone().add(new THREE.Vector3(0, 0, -0.4)), len, r, taperGeo);
      }
    };
    ring(22, 0, 0.62, -0.05, 1.15, 0.8, 0.26);
    ring(22, 0.5, 0.5, -0.3, 0.9, 0.65, 0.24);
    ring(18, 0.25, 0.4, 0.05, 0.6, 0.45, 0.2);
    ring(20, 0.75, 0.45, -0.6, 0.7, 0.5, 0.2);
    ring(14, 0, 0.3, 0.15, 0.38, 0.3, 0.16);
    // 10 gai dọc sống lưng, nhỏ dần về đuôi
    for (let i = 0; i < 10; i++) {
      addSpike(body, new THREE.Vector3(0, 0.56, 0.35 - i * 0.24), new THREE.Vector3(0, 1, -0.5), 0.62 - i * 0.035, 0.17);
    }
    // Gai vai 2 bên
    for (const s of [-1, 1]) {
      addSpike(body, new THREE.Vector3(s * 0.7, 0.45, 0.75), new THREE.Vector3(s, 0.9, -0.5), 0.6, 0.18);
    }

    // Đầu yêu thú (12/12 người dùng: đầu cũ hộp sọ + mõm hộp nhìn giống chó; bỏ nanh vì "như cụ móm"):
    // sọ rộng và dẹt, mõm là khối lăng trụ tam giác thon (mặt trên phẳng, cạnh nhọn chúc xuống),
    // gờ mày xếch giận dữ, 2 cặp sừng lăng trụ thon vuốt ra sau thay tai, mào lăng trụ trên đỉnh đầu
    const head = new THREE.Group();
    head.position.set(0, 0.42, 1.55);
    body.add(head);
    box(head, fur, 0.95, 0.5, 0.72, 0, 0.02, 0);
    const muzzle = new THREE.Mesh(muzzleGeo, sheen);
    muzzle.rotation.x = Math.PI / 2;                     // trục lăng trụ quay ra trước, đầu nhỏ ở mũi
    muzzle.scale.set(0.36, 0.62, 0.36);
    muzzle.position.set(0, -0.06, 0.6);
    head.add(muzzle);
    // Hàm dưới: bản lề ở sau mõm (há ra khi gầm / vồ)
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.3, 0.32);
    head.add(jaw);
    box(jaw, fur, 0.38, 0.08, 0.48, 0, 0, 0.24);
    for (const s of [-1, 1]) {
      const e = box(head, eye, 0.24, 0.08, 0.05, s * 0.23, 0.06, 0.37);
      e.rotation.z = s * 0.3;
      const brow = box(head, sheen, 0.34, 0.09, 0.14, s * 0.22, 0.17, 0.37);
      brow.rotation.z = s * 0.42;                        // đầu trong chúc xuống: mặt giận dữ
      // Sừng chính mọc chếch lên trước, cong ra ngoài (vuốt ra sau thì bị bờm che mất)
      addSpike(head, new THREE.Vector3(s * 0.3, 0.24, 0.12), new THREE.Vector3(s * 0.4, 1, 0.25), 0.95, 0.13, taperGeo);
      addSpike(head, new THREE.Vector3(s * 0.48, 0.05, 0.05), new THREE.Vector3(s * 1, 0.35, 0.1), 0.42, 0.09, taperGeo);
    }
    for (let i = 0; i < 3; i++) {
      addSpike(head, new THREE.Vector3(0, 0.26, 0.15 - i * 0.2), new THREE.Vector3(0, 0.6, -1), 0.38 - i * 0.06, 0.09, taperGeo);
    }

    // Chân hổ to, dài (người dùng 12/12): đùi lực lưỡng, cẳng dày, bàn chân bè có 3 vuốt.
    // Khớp háng 1.0 -> 1.45 theo thân nâng; cẳng dài thêm để bàn chân vẫn chạm đất (đáy bàn chân = -1.45)
    const legs = [];
    for (const [x, z] of [[-0.52, 0.72], [0.52, 0.72], [-0.5, -1.55], [0.5, -1.55]]) {
      const hip = new THREE.Group();
      hip.position.set(x, 1.45, z);
      rig.add(hip);
      box(hip, fur, 0.6, 0.7, 0.66, 0, -0.25, 0);         // đùi
      box(hip, fur, 0.48, 0.75, 0.52, 0, -0.92, 0.03);    // cẳng dài
      box(hip, sheen, 0.68, 0.2, 0.78, 0, -1.35, 0.1);    // bàn chân
      for (const cx of [-0.22, 0, 0.22]) addSpike(hip, new THREE.Vector3(cx, -1.37, 0.46), new THREE.Vector3(0, -0.3, 1), 0.22, 0.07);
      legs.push(hip);
    }

    // Đuôi rắn: 7 đốt nhỏ dần, cong lên; đốt cuối là đầu rắn (mắt + lưỡi chẻ ngọc lục bảo)
    const tail = new THREE.Group();
    tail.position.set(0, 0.25, -2.0);
    body.add(tail);
    let seg = tail;
    const tailSegs = [];
    for (let i = 0; i < 7; i++) {
      const piece = new THREE.Group();
      piece.position.z = i === 0 ? 0 : -0.34;
      piece.rotation.x = 0.2;
      seg.add(piece);
      const w = 0.34 - i * 0.022;
      box(piece, i % 2 ? sheen : fur, w, w, 0.38, 0, 0, -0.17);
      tailSegs.push(piece);
      seg = piece;
    }
    const snake = new THREE.Group();
    snake.position.z = -0.4;
    snake.rotation.x = -0.9; // đầu rắn ngóc lên, nhìn về phía trước
    seg.add(snake);
    box(snake, sheen, 0.32, 0.22, 0.42, 0, 0, -0.18);
    for (const s of [-1, 1]) box(snake, eye, 0.05, 0.05, 0.05, s * 0.1, 0.07, -0.24);
    const tongue = box(snake, eye, 0.03, 0.02, 0.2, 0, -0.04, -0.42);
    tailSegs.push(snake);

    this.scene.add(g);
    const side = this.sideVec();
    g.position.copy(this.position).addScaledVector(side, NUE_SIDE);
    this.nue = {
      group: g, rig, body, head, jaw, legs, tailSegs, tongue, spikeMat: spike,
      state: 'follow', pos: g.position.clone(), vel: new THREE.Vector3(),
      phase: 0, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), target: null, dir: new THREE.Vector3(),
      traveled: 0, roar: 0, bite: 0, hit: null, grow: 0
    };
  }

  // ---------- TIỆN ÍCH ----------
  forwardVec() { return new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle)); }
  sideVec() { return new THREE.Vector3(-Math.cos(this.facingAngle), 0, Math.sin(this.facingAngle)); }

  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.copy(this.forwardVec());
    return dir.normalize();
  }

  addEffect(duration, tick, dispose, delay = 0) {
    this.effects.push({ timer: 0, duration, delay, tick, dispose });
  }

  foes(targets) {
    return this.getSkillTargets(targets).filter(u => !u.isStructure && !u.isDead);
  }

  // Gây thêm sát thương lên Noxa (thân xác quỷ Vocalt)
  damageAgainst(target) {
    return target?.championId === 'vampire' ? 1 + K.PASSIVE.vsNoxa : 1;
  }

  dmgTo(target, base) {
    return Math.round(base * this.damageMultiplier * this.damageAgainst(target));
  }

  // Cuộc Săn Đêm: Kirra nhanh hơn
  get moveSpeedMultiplier() {
    return this.hunt && !this.isDead ? 1 + K.C.speedBonus : 1;
  }

  get isBusy() {
    return super.isBusy || !!this.pull;
  }

  get ignoreCollision() {
    return super.ignoreCollision || !!this.pull;
  }

  // Z ở dạng Xích Kéo: còn thời gian, mục tiêu còn sống, trong tầm roi và thấy được
  isRecast(key) {
    const r = this.zRecast;
    if (key !== 'Z' || !r || r.timer <= 0 || !r.target || r.target.isDead) return false;
    if (this.world && !this.world.canSee(this.team, r.target)) return false;
    return horizontalDistance(this.position, r.target.position) <= K.Z.recastRange;
  }

  // Xích Kéo: không tính hồi chiêu, không tốn năng lượng
  getCooldown(key) {
    if (this.isRecast(key)) return 0;
    return super.getCooldown(key);
  }

  hasManaFor(key) {
    if (this.isRecast(key)) return true;
    return super.hasManaFor(key);
  }

  recastCost() { return 0; }

  // Ô Z sáng khi được Xích Kéo; ô C hiện tổng số dấu đang có trên kẻ địch
  get zEmpowered() { return this.isRecast('Z'); }
  get totalMarks() {
    let n = 0;
    for (const [u, m] of this.marks) if (!u.isDead && m.timer > 0) n += m.n;
    return n;
  }
  get stackSlot() { return 'C'; }
  get isEmpowered() { return !!this.hunt; }

  marksOn(u) {
    const m = this.marks.get(u);
    return m && m.timer > 0 && !u.isDead ? m.n : 0;
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.isRecast('Z') ? this.castPull(targets, camera) : this.castLunge(aimPoint, vfx, targets, camera);
    if (key === 'X') return this.castMaskRip(aimPoint, vfx, targets, camera);
    if (key === 'C') return this.castHunt(aimPoint, vfx, targets, camera);
    return false;
  }

  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  cancelActions() {
    super.cancelActions();
    this.pull = null;
  }

  die(killer = null) {
    super.die(killer);
    this.pull = null;
    this.zRecast = null;
    this.endHunt(false);
    this.pounceQueue = [];
  }

  respawn() {
    super.respawn();
    const s = this.nue;
    s.state = 'follow';
    s.target = null;
    s.pos.copy(this.position).addScaledVector(this.sideVec(), NUE_SIDE);
  }

  // ---------- NỘI TẠI: DẤU SĂN ----------
  // Để n dấu lên tướng địch u (đang Cuộc Săn Đêm: mỗi đòn để marksPerHit dấu). Đủ marksToPounce: Nue tự vồ.
  addMarks(u, n = 1) {
    if (this.isPuppet || !u || !u.isChampion || u.isDead || u.team === this.team) return;
    const P = K.PASSIVE;
    const m = this.marks.get(u) ?? { n: 0, timer: 0 };
    if (m.timer <= 0) m.n = 0;
    m.n += this.hunt ? n * K.C.marksPerHit : n;
    m.timer = P.markDuration;
    this.marks.set(u, m);
    if (m.n >= P.marksToPounce) this.queuePounce(u, P.pounceDamage, false);
  }

  queuePounce(u, damage, stun) {
    this.marks.delete(u);
    if (!this.pounceQueue.some(p => p.target === u)) this.pounceQueue.push({ target: u, damage, stun });
  }

  updateMarks(dt) {
    for (const [u, m] of this.marks) {
      if (u.isDead || (m.timer -= dt) <= 0) { this.marks.delete(u); continue; }
      // Kẻ mang dấu bị lộ vị trí, kể cả trong bụi
      if (!this.isPuppet) this.world?.reveal(u, 0.25);
    }
    // Hình dấu: các mảnh ngọc lục bảo xoay quanh trên đầu kẻ bị đánh dấu (1 mảnh / dấu)
    for (const [u, fx] of this.markFx) {
      if (!this.marks.has(u)) { this.scene.remove(fx.group); disposeTree(fx.group); this.markFx.delete(u); }
    }
    for (const [u, m] of this.marks) {
      let fx = this.markFx.get(u);
      if (!fx) {
        const group = new THREE.Group();
        const shards = [];
        for (let i = 0; i < K.PASSIVE.marksToPounce + 1; i++) {
          const s = new THREE.Mesh(shardGeo, solidMat(EMERALD, 0.95));
          s.scale.set(0.16, 0.3, 0.16);
          group.add(s);
          shards.push(s);
        }
        const ring = flatMesh(ringGeo, glowMat(EMERALD, 0.5), 0);
        ring.scale.setScalar(0.85);
        group.add(ring);
        this.scene.add(group);
        fx = { group, shards, ring };
        this.markFx.set(u, fx);
      }
      fx.group.visible = !this.world || this.world.canSee(this.team, u) || u.team === this.team;
      fx.group.position.set(u.position.x, u.position.y + 5.3, u.position.z);
      fx.group.rotation.y += dt * 2.5;
      const full = m.n >= K.PASSIVE.marksToPounce;
      fx.shards.forEach((s, i) => {
        s.visible = i < m.n;
        const a = (i / Math.max(1, m.n)) * Math.PI * 2;
        s.position.set(Math.sin(a) * 0.7, 0.1 * Math.sin(this.animTime * 6 + i), Math.cos(a) * 0.7);
        s.material.color.setHex(full ? EMERALD_HOT : EMERALD);
      });
      fx.ring.material.opacity = full ? 0.5 + 0.4 * Math.abs(Math.sin(this.animTime * 10)) : 0.35;
    }
  }

  // ---------- ĐÁNH THƯỜNG: ROI XÍCH ----------
  // Quất ngay theo hướng nhìn (hỗ trợ ngắm như Campa): trúng kẻ địch đầu tiên trên đường roi (kể cả trụ trong tầm công thành)
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = K.M1;
    const dir = this.forwardVec();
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

    // Có mục tiêu ngắm (hỗ trợ ngắm) thì roi quấn thẳng vào nó, như cú đấm của Terro (lính đứng giữa không đỡ đòn);
    // không có thì trúng kẻ địch đầu tiên trên đường roi
    let hit = best && !(best.isStructure && horizontalDistance(this.position, best.position) > TOWER.siegeReach) ? best : null;
    let hitAlong = hit ? horizontalDistance(this.position, hit.position) : Infinity;
    for (const t of hit ? [] : this.getAttackTargets(targets)) {
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      const x = t.position.x - this.position.x, z = t.position.z - this.position.z;
      const along = x * dir.x + z * dir.z;
      const lat = Math.abs(x * dir.z - z * dir.x);
      if (along < -r || along > cfg.range + r || lat > cfg.width + r) continue;
      if (t.isStructure && along > TOWER.siegeReach) continue; // không quất trụ từ ngoài tầm trụ
      if (along < hitAlong) { hitAlong = along; hit = t; }
    }
    const finisher = this.comboIndex === 3;
    const reach = hit ? Math.max(1.5, hitAlong) : cfg.range;
    this.spawnWhip(dir, reach, finisher);
    if (hit && !this.isPuppet) {
      hit.takeDamage(this.dmgTo(hit, finisher ? cfg.finisherDamage : cfg.damage), finisher ? 'crit' : 'basic', this);
      this.addMarks(hit, 1);
    }
    if (hit) {
      soundFX.playHitImpact(finisher);
      if (vfx) vfx.spawnHitSparks(hit.position.clone().setY(2.4));
    }

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    this.whipPose = 0.22;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  // Dây roi xích: các mắt xích xếp theo đường cong từ tay ra, vụt ra rồi tan
  spawnWhip(dir, reach, big = false) {
    const g = new THREE.Group();
    const n = Math.max(6, Math.round(reach / 0.42));
    const links = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.Mesh(linkGeo, solidMat(i % 2 ? EMERALD : 0x1f8a5a, 0.95));
      if (big) l.scale.setScalar(1.3);
      g.add(l);
      links.push(l);
    }
    const tip = new THREE.Mesh(shardGeo, glowMat(EMERALD_HOT, 0.9));
    tip.scale.setScalar(big ? 0.45 : 0.32);
    g.add(tip);
    this.scene.add(g);
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    const start = this.position.clone().addScaledVector(side, -0.9).addScaledVector(dir, 0.6);
    const yaw = Math.atan2(dir.x, dir.z);
    this.addEffect(0.26, (k) => {
      const out = Math.min(1, k / 0.45);              // vụt ra
      const len = reach * out;
      const sway = (1 - out) * 1.6;                   // lúc đầu cong, duỗi thẳng khi chạm
      links.forEach((l, i) => {
        const f = (i + 1) / n;
        l.position.copy(start).addScaledVector(dir, len * f).addScaledVector(side, Math.sin(f * Math.PI) * sway);
        l.position.y = 2.5 - 0.9 * f + Math.sin(f * Math.PI) * 0.6 * (1 - out);
        l.rotation.y = yaw;
        l.material.opacity = 0.95 * (1 - Math.max(0, k - 0.6) / 0.4);
      });
      tip.position.copy(links[n - 1].position);
      tip.rotation.y += 0.4;
      tip.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // Dây xích thẳng nối 2 điểm (Xích Kéo), cập nhật mỗi khung hình bằng getter
  spawnChainLine(getFrom, getTo, life) {
    const g = new THREE.Group();
    const links = [];
    for (let i = 0; i < 24; i++) {
      const l = new THREE.Mesh(linkGeo, solidMat(i % 2 ? EMERALD : 0x1f8a5a, 0.95));
      g.add(l);
      links.push(l);
    }
    this.scene.add(g);
    this.addEffect(life, (k) => {
      const a = getFrom(), b = getTo();
      const len = Math.max(0.1, horizontalDistance(a, b));
      const n = Math.min(links.length, Math.max(2, Math.round(len / 0.45)));
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      links.forEach((l, i) => {
        l.visible = i < n;
        const f = (i + 1) / n;
        l.position.set(a.x + (b.x - a.x) * f, 2.3, a.z + (b.z - a.z) * f);
        l.rotation.y = yaw;
        l.material.opacity = 0.95 * (1 - k * k);
      });
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // ---------- Z: VỒ MỒI ----------
  castLunge(aim, vfx, targets, camera) {
    if (!this.beginCast('Z')) return false;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.15;
    const s = this.nue;
    s.state = 'lunge';
    s.dir.copy(dir);
    s.pos.copy(this.position).addScaledVector(dir, 0.8).setY(0);
    s.traveled = 0;
    s.hit = null;
    s.lungeTargets = targets;
    this.zRecast = null;
    soundFX.playFierceRoar();
    soundFX.playDash();
    camera?.addShake?.(0.06);
    return true;
  }

  // Nue đang lao: trúng kẻ địch đầu tiên thì cắn + ghìm chân
  updateLunge(dt, vfx) {
    const s = this.nue;
    const step = K.Z.speed * dt;
    s.pos.addScaledVector(s.dir, step);
    s.traveled += step;
    s.ghostCd = (s.ghostCd ?? 0) - dt;
    if (s.ghostCd <= 0) { s.ghostCd = 0.04; this.spawnMote(s.pos.clone().setY(1.3), EMERALD, 0.14, 0.3); }
    for (const u of this.foes(s.lungeTargets)) {
      if (horizontalDistance(s.pos, u.position) > K.Z.hitRadius + (u.hitRadius ?? CHAMPION.hitRadius)) continue;
      s.hit = u;
      break;
    }
    if (s.hit) {
      const u = s.hit;
      if (!this.isPuppet) {
        u.takeDamage(this.dmgTo(u, K.Z.damage), 'skill', this);
        if (!u.isDead) u.applyRoot?.(K.Z.root);
        this.addMarks(u, 1);
        if (u.isChampion && !u.isDead) this.zRecast = { target: u, timer: K.Z.recastWindow };
      }
      this.spawnRootFx(u, K.Z.root);
      if (vfx) vfx.spawnHitSparks(u.position.clone().setY(1.6));
      soundFX.playHitImpact(true);
      s.state = 'bite';
      s.bite = 0.25;
      s.target = u;
      return;
    }
    if (s.traveled >= K.Z.range) s.state = 'return';
  }

  // Vòng xích ngọc dưới chân kẻ bị ghìm
  spawnRootFx(u, duration) {
    const ring = flatMesh(ringGeo, glowMat(EMERALD, 0.9), 0.1);
    const ring2 = flatMesh(ringGeo, solidMat(0x1f8a5a, 0.7), 0.09);
    this.scene.add(ring, ring2);
    this.addEffect(duration, (k) => {
      for (const r of [ring, ring2]) { r.position.x = u.position.x; r.position.z = u.position.z; }
      ring.scale.setScalar(1.3 + 0.1 * Math.sin(this.animTime * 12));
      ring2.scale.setScalar(1.05);
      ring.rotation.z += 0.08;
      ring.material.opacity = 0.9 * (1 - k * k);
      ring2.material.opacity = 0.7 * (1 - k * k);
    }, () => { for (const r of [ring, ring2]) { this.scene.remove(r); r.material.dispose(); } });
  }

  // Z lần 2: XÍCH KÉO - quăng roi kéo mình tới mục tiêu
  castPull(targets, camera) {
    const t = this.zRecast?.target;
    if (!t || (!this.replaying && !this.canAct)) return false;
    if (!this.replaying && (this.isBusy || this.isParalyzed)) return false;
    this.zRecast = null;
    this.faceTowards(t.position);
    this.pull = { target: t, timer: 0.7, targets };
    this.spawnChainLine(() => this.position, () => t.position, 0.45);
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.08);
    return true;
  }

  updatePull(dt, vfx) {
    const p = this.pull;
    const t = p.target;
    p.timer -= dt;
    if (t.isDead || p.timer <= 0) { this.pull = null; return; }
    const d = horizontalDistance(this.position, t.position);
    const stop = K.Z.pullStop + (t.hitRadius ?? CHAMPION.hitRadius) * 0.5;
    if (!this.isPuppet && !this.isMobilityLocked) {
      const step = Math.min(K.Z.pullSpeed * dt, Math.max(0, d - stop));
      const dir = new THREE.Vector3(t.position.x - this.position.x, 0, t.position.z - this.position.z).normalize();
      this.position.addScaledVector(dir, step);
      this.faceTowards(t.position);
    }
    if (Math.random() < 0.5 && vfx) vfx.spawnDashGhost(this.root, EMERALD);
    if (d <= stop + 0.05 || this.isMobilityLocked) {
      this.pull = null;
      if (!this.isPuppet && !this.isMobilityLocked) {
        t.takeDamage(this.dmgTo(t, K.Z.pullDamage), 'skill', this);
        this.addMarks(t, 1);
      }
      this.spawnClaw(t.position.clone(), 1.4);
      soundFX.playHitImpact(false);
    }
  }

  // ---------- X: GIẬT MẶT NẠ ----------
  castMaskRip(aim, vfx, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = K.X;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.2 + cfg.sweepTime;
    this.whipPose = 0.3;
    // Roi thẳng, dài, quét trọn 1 vòng 360° rất nhanh bắt đầu từ hướng ngắm (người dùng 12/12: quạt cũ quá ngắn).
    // Roi quét qua ai thì người đó mới dính đòn (mỗi người 1 lần).
    const yaw0 = Math.atan2(dir.x, dir.z);
    const pending = [];
    for (const u of this.foes(targets)) {
      const r = u.hitRadius ?? CHAMPION.hitRadius;
      const dx = u.position.x - this.position.x, dz = u.position.z - this.position.z;
      if (Math.hypot(dx, dz) > cfg.length + r) continue;
      let rel = Math.atan2(dx, dz) - yaw0;
      rel = ((rel % TAU) + TAU) % TAU;
      pending.push({ u, rel });
    }
    const hit = (u) => {
      if (u.isDead) return;
      if (!this.isPuppet) {
        u.takeDamage(this.dmgTo(u, cfg.damage), 'skill', this);
        if (!u.isDead) u.applyMaskBreak?.(cfg.maskBreak);
        this.addMarks(u, 1);
      }
      if (u.isChampion) this.spawnBrokenMask(u, cfg.maskBreak);
      if (vfx) vfx.spawnHitSparks(u.position.clone().setY(2.4));
      soundFX.playHitImpact(true);
    };
    this.spawnSpinWhip(yaw0, cfg.length, cfg.sweepTime, (swept) => {
      for (let i = pending.length - 1; i >= 0; i--) {
        if (pending[i].rel <= swept) { hit(pending[i].u); pending.splice(i, 1); }
      }
    });
    soundFX.playPunchWhoosh(3);
    camera?.addShake?.(0.12);
    return true;
  }

  // Roi xích thẳng quay 1 vòng quanh Kirra trong sweep giây, để lại vệt quét trên đất.
  // onSweep(góc đã quét, rad) gọi mỗi khung hình để xét trúng.
  spawnSpinWhip(yaw0, length, sweep, onSweep) {
    const g = new THREE.Group();
    const n = Math.max(8, Math.round(length / 0.42));
    const links = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.Mesh(linkGeo, solidMat(i % 2 ? EMERALD : 0x1f8a5a, 0.95));
      l.scale.setScalar(1.3);
      g.add(l);
      links.push(l);
    }
    const tip = new THREE.Mesh(shardGeo, glowMat(EMERALD_HOT, 0.9));
    tip.scale.setScalar(0.45);
    g.add(tip);
    // Vệt quét: 24 lát quạt, lát nào roi đi qua thì sáng lên rồi mờ dần
    const SLICES = 24, step = TAU / SLICES;
    const trail = new THREE.Group();
    trail.position.set(this.position.x, 0, this.position.z);
    trail.rotation.y = yaw0;
    const slices = [];
    for (let i = 0; i < SLICES; i++) {
      const m = flatMesh(new THREE.CircleGeometry(length, 2, -Math.PI / 2 + i * step, step), glowMat(EMERALD, 0), 0.08);
      trail.add(m);
      slices.push({ m, at: -1 });
    }
    this.scene.add(g, trail);
    const fade = 0.3;
    const life = sweep + fade;
    this.addEffect(life, (k) => {
      const t = k * life;
      const swept = Math.min(TAU, (t / sweep) * TAU);
      onSweep(swept);
      const done = t >= sweep;
      // Roi: từ tay Kirra duỗi thẳng ra, chúc nhẹ xuống ở đầu
      const yaw = yaw0 + swept;
      const d = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const fadeK = done ? 1 - (t - sweep) / fade : 1;
      links.forEach((l, i) => {
        const f = (i + 1) / n;
        l.position.set(this.position.x, 0, this.position.z).addScaledVector(d, 0.6 + (length - 0.6) * f);
        l.position.y = 2.4 - 1.0 * f;
        l.rotation.y = yaw;
        l.material.opacity = 0.95 * fadeK;
      });
      tip.position.copy(links[n - 1].position);
      tip.rotation.y += 0.5;
      tip.material.opacity = 0.9 * fadeK;
      slices.forEach((s, i) => {
        if (s.at < 0 && swept >= i * step) s.at = t;
        if (s.at >= 0) s.m.material.opacity = 0.4 * Math.max(0, 1 - (t - s.at) / (sweep + fade * 0.6));
      });
    }, () => { this.scene.remove(g, trail); disposeTree(g); disposeTree(trail); });
  }

  // Mặt nạ vỡ đôi lơ lửng trên đầu kẻ trúng X trong suốt thời gian bị giật
  spawnBrokenMask(u, duration) {
    const g = new THREE.Group();
    const white = solidMat(0xf2ece0, 0.95);
    const dark = solidMat(0x111111, 0.95);
    const halves = [];
    for (const s of [-1, 1]) {
      const h = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.7, 0.1), white);
      plate.position.x = s * 0.21;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), dark);
      eye.position.set(s * 0.2, 0.1, 0.02);
      h.add(plate, eye);
      g.add(h);
      halves.push({ h, s });
    }
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.12), glowMat(EMERALD_HOT, 0.9));
    g.add(crack);
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      g.visible = !this.world || this.world.canSee(this.team, u);
      g.position.set(u.position.x, u.position.y + 6.4, u.position.z);
      const open = Math.min(1, k * 6);
      for (const { h, s } of halves) { h.position.x = s * 0.18 * open; h.rotation.z = -s * 0.35 * open; }
      g.rotation.y = this.animTime * 1.5;
      const fade = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
      white.opacity = dark.opacity = 0.95 * fade;
      crack.material.opacity = 0.9 * fade * (0.6 + 0.4 * Math.sin(this.animTime * 14));
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // ---------- C: CUỘC SĂN ĐÊM ----------
  castHunt(aim, vfx, targets, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = K.C;
    this.castPoseTimer = 0.25;
    this.endHunt(false);
    const center = this.position.clone().setY(0);
    const group = new THREE.Group();
    group.position.copy(center);
    const floor = flatMesh(circleGeo, solidMat(0x06140e, 0), 0.04);
    floor.scale.setScalar(cfg.radius);
    const edge = flatMesh(thinRingGeo, glowMat(EMERALD, 0), 0.08);
    edge.scale.setScalar(cfg.radius);
    // 12 vuốt cào quanh mép vòng
    const claws = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const c = new THREE.Group();
      c.position.set(Math.sin(a) * cfg.radius * 0.9, 0.09, Math.cos(a) * cfg.radius * 0.9);
      c.rotation.y = a;
      for (let j = -1; j <= 1; j++) {
        const mark = flatMesh(new THREE.PlaneGeometry(0.16, 1.1), glowMat(EMERALD, 0), 0);
        mark.position.x = j * 0.32;
        c.add(mark);
      }
      claws.add(c);
    }
    group.add(floor, edge, claws);
    this.scene.add(group);
    this.hunt = { center, timer: 0, group, floor, edge, claws, targets, moteCd: 0 };
    this.spawnClaw(center.clone(), 3);
    soundFX.playFierceRoar();
    camera?.addShake?.(0.18);
    return true;
  }

  updateHunt(dt) {
    const h = this.hunt;
    const cfg = K.C;
    h.timer += dt;
    const appear = Math.min(1, h.timer / 0.3);
    const fade = Math.min(1, Math.max(0, (cfg.duration - h.timer) / 0.4));
    const v = appear * fade;
    h.floor.material.opacity = 0.28 * v;
    h.edge.material.opacity = (0.7 + 0.2 * Math.sin(this.animTime * 5)) * v;
    h.claws.rotation.y -= dt * 0.25;
    h.claws.traverse(o => { if (o.material) o.material.opacity = 0.8 * v; });
    // Kẻ địch trong vòng săn bị lộ
    if (!this.isPuppet) {
      for (const u of this.foes(h.targets)) {
        if (horizontalDistance(u.position, h.center) <= cfg.radius + (u.hitRadius ?? CHAMPION.hitRadius)) this.world?.reveal(u, 0.25);
      }
    }
    h.moteCd -= dt;
    if (h.moteCd <= 0) {
      h.moteCd = 0.07;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * cfg.radius;
      this.spawnMote(new THREE.Vector3(h.center.x + Math.sin(a) * r, 0.3, h.center.z + Math.cos(a) * r), EMERALD, 0.1, 0.8, new THREE.Vector3(0, 2.5, 0));
      // Khói đen bốc quanh Nue (Nue hiện ra trong mây đen lúc nửa đêm)
      const s = this.nue;
      this.spawnMote(new THREE.Vector3(s.pos.x + (Math.random() - 0.5) * 3, 0.6 + Math.random() * 2, s.pos.z + (Math.random() - 0.5) * 3), 0x050508, 0.45, 0.9, new THREE.Vector3(0, 1.6, 0));
    }
    // Báo trước cú vồ cuối: leapWarn giây cuối hiện vùng hình loa, CHỐT vị trí + hướng lúc bắt đầu báo
    // (như tia của Solva: chạy ngang ra khỏi vùng là né được)
    const left = cfg.duration - h.timer;
    if (left <= cfg.leapWarn && !this.isDead) {
      if (!h.tele) {
        h.leapAim = this.leapDir(h);
        h.leapOrigin = this.position.clone().setY(0);
        h.tele = new THREE.Group();
        h.teleFill = flatMesh(leapConeGeo(), glowMat(EMERALD, 0), 0.07);
        h.tele.add(h.teleFill);
        h.tele.position.copy(h.leapOrigin);
        h.tele.rotation.y = Math.atan2(h.leapAim.x, h.leapAim.z);
        this.scene.add(h.tele);
      }
      h.teleFill.material.opacity = 0.15 + 0.3 * (1 - left / cfg.leapWarn);
    }
    if (h.timer >= cfg.duration) this.endHunt(true);
  }

  // Hướng cú vồ cuối: tướng địch gần nhất trong tầm vồ mà Kirra thấy được; không có thì hướng đang nhìn
  leapDir(h) {
    const cfg = K.C;
    let best = null, bestD = cfg.leapLength + 2;
    for (const u of this.foes(h.targets)) {
      if (!u.isChampion || (this.world && !this.world.canSee(this.team, u))) continue;
      const d = horizontalDistance(this.position, u.position);
      if (d < bestD) { bestD = d; best = u; }
    }
    if (best) h.leapTarget = best;
    else if (h.leapTarget && (h.leapTarget.isDead || horizontalDistance(this.position, h.leapTarget.position) > bestD)) h.leapTarget = null;
    return h.leapTarget ? this.forwardTo(h.leapTarget.position) : this.forwardVec();
  }

  // Chiêu né được (cho bot): vùng vồ cuối của C khi đã hiện báo trước
  dodgeHazards() {
    const list = [];
    const h = this.hunt;
    if (h?.leapAim) list.push(shapeHazard(h, (pos, r) => this.inLeap(h.leapOrigin, h.leapAim, pos, r), K.C.duration - h.timer, true));
    return list;
  }

  // Vị trí pos (bán kính thân r) có trong vùng vồ hình loa không (giống tia Thiên Vương Phán Quyết của Solva)
  inLeap(origin, dir, pos, r) {
    const cfg = K.C;
    const tx = pos.x - origin.x, tz = pos.z - origin.z;
    const along = tx * dir.x + tz * dir.z;
    if (along < -r || along > cfg.leapLength + r) return false;
    const k = THREE.MathUtils.clamp(along / cfg.leapLength, 0, 1);
    const half = (cfg.leapWidthNear + (cfg.leapWidthFar - cfg.leapWidthNear) * k) / 2;
    return Math.abs(tx * dir.z - tz * dir.x) <= half + r;
  }

  // Hết vòng săn: roar = Nue gầm rồi vồ cả vùng hình loa trước mặt (sát thương cố định + trói chân, không cần dấu)
  endHunt(roar) {
    const h = this.hunt;
    if (!h) return;
    this.hunt = null;
    const cfg = K.C;
    if (roar && !this.isDead) {
      const dir = h.leapAim ?? this.leapDir(h);
      const origin = h.leapOrigin ?? this.position.clone().setY(0);
      this.faceTowards(this.position.clone().add(dir));
      let far = 10;
      for (const u of this.foes(h.targets)) {
        if (!this.inLeap(origin, dir, u.position, u.hitRadius ?? CHAMPION.hitRadius)) continue;
        if (!this.isPuppet) {
          u.takeDamage(this.dmgTo(u, cfg.leapDamage), 'ult', this);
          if (!u.isDead) u.applyRoot?.(cfg.leapRoot);
        }
        if (u.isChampion) this.spawnRootFx(u, cfg.leapRoot);
        if (u === h.leapTarget) far = horizontalDistance(origin, u.position);
      }
      // Nue nhảy vọt theo hướng vồ, vùng loa loé sáng rồi tắt
      const s = this.nue;
      s.state = 'leap';
      s.t = 0;
      s.from.copy(s.pos);
      s.to.copy(origin).addScaledVector(dir, Math.min(cfg.leapLength * 0.7, Math.max(4, far)));
      s.roar = 0.6;
      this.spawnLeapFlash(origin, dir);
      soundFX.playFierceRoar();
    }
    if (h.tele) { this.scene.remove(h.tele); disposeTree(h.tele); }
    this.scene.remove(h.group);
    disposeTree(h.group);
  }

  spawnLeapFlash(origin, dir) {
    const g = new THREE.Group();
    const fill = flatMesh(leapConeGeo(), glowMat(EMERALD_HOT, 0.7), 0.08);
    const dark = flatMesh(leapConeGeo(), solidMat(0x020204, 0.55), 0.06);
    g.add(dark, fill);
    g.position.set(origin.x, 0, origin.z);
    g.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(g);
    for (let i = 1; i <= 4; i++) this.spawnClaw(origin.clone().addScaledVector(dir, K.C.leapLength * i / 5), 1.5 + i * 0.5);
    this.addEffect(0.5, (k) => {
      fill.material.opacity = 0.7 * (1 - k);
      dark.material.opacity = 0.55 * (1 - k);
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // ---------- NUE: đi theo / lao / cắn / vồ / nhảy vồ cuối C / về ----------
  updateNue(dt, vfx) {
    const s = this.nue;
    const prev = s.pos.clone();
    if (s.roar > 0) s.roar -= dt;

    // Hàng chờ vồ: Nue đang rảnh thì nhảy tới mục tiêu kế tiếp
    if ((s.state === 'follow' || s.state === 'return') && this.pounceQueue.length && !this.isDead) {
      const p = this.pounceQueue.shift();
      if (!p.target.isDead) {
        s.state = 'pounce';
        s.t = 0;
        s.from.copy(s.pos);
        s.target = p.target;
        s.pounce = p;
        this.pounceCount++;
      }
    }

    if (s.state === 'lunge') this.updateLunge(dt, vfx);
    else if (s.state === 'bite') {
      s.bite -= dt;
      if (s.target) s.pos.lerp(new THREE.Vector3(s.target.position.x, 0, s.target.position.z), Math.min(1, dt * 10));
      if (s.bite <= 0) s.state = 'return';
    } else if (s.state === 'pounce') {
      const T = 0.32;
      s.t += dt;
      const k = Math.min(1, s.t / T);
      const tp = s.target.position;
      s.pos.set(s.from.x + (tp.x - s.from.x) * k, 0, s.from.z + (tp.z - s.from.z) * k);
      s.lift = 2.6 * 4 * k * (1 - k);
      if (k >= 1) {
        const u = s.target, p = s.pounce;
        if (!this.isPuppet && !u.isDead) {
          u.takeDamage(this.dmgTo(u, p.damage), 'skill', this);
          if (!u.isDead) u.applySlow(K.PASSIVE.pounceSlow, K.PASSIVE.pounceSlowDuration);
        }
        this.spawnClaw(u.position.clone(), 1.6);
        if (vfx) vfx.spawnHitSparks(u.position.clone().setY(1.6));
        soundFX.playHitImpact(true);
        s.lift = 0;
        s.state = 'bite';
        s.bite = 0.2;
      }
    } else if (s.state === 'leap') {
      // Cú vồ cuối của C: nhảy vọt cao theo hướng vồ (sát thương đã tính lúc phát động)
      const T = 0.4;
      s.t += dt;
      const k = Math.min(1, s.t / T);
      s.pos.set(s.from.x + (s.to.x - s.from.x) * k, 0, s.from.z + (s.to.z - s.from.z) * k);
      s.lift = 4.0 * 4 * k * (1 - k);
      if (k >= 1) {
        s.lift = 0;
        this.spawnClaw(s.pos.clone(), 3.2);
        soundFX.playHitImpact(true);
        s.state = 'bite';
        s.target = null;
        s.bite = 0.25;
      }
    } else {
      // follow / return: chạy tới chỗ cạnh Kirra (lùi sau một chút). Đi bên trái hay phải tuỳ bên nào gần Nue hơn
      // (người dùng 12/12: cố định bên phải thì Kirra đổi hướng là Nue chạy vòng qua người). Chỉ đổi bên khi bên kia
      // gần hơn hẳn, để không giật qua lại.
      const slot = (sd) => this.position.clone().addScaledVector(this.sideVec(), NUE_SIDE * sd).addScaledVector(this.forwardVec(), -0.8).setY(0);
      s.side = s.side || 1;
      if (horizontalDistance(s.pos, slot(-s.side)) + 1.5 < horizontalDistance(s.pos, slot(s.side))) s.side = -s.side;
      let want = slot(s.side);
      // Kirra đứng yên (chỉ xoay hướng ngắm): Nue đứng nguyên, trừ khi bị bỏ xa hoặc đứng đè lên Kirra
      if (s.state === 'follow' && !this.isMoving) {
        const fromK = horizontalDistance(s.pos, this.position);
        if (fromK > NUE_SIDE * 0.7 && fromK < NUE_SIDE * 1.6) want = s.pos.clone();
      }
      const d = horizontalDistance(s.pos, want);
      const speed = s.state === 'return' ? 30 : Math.max(this.runSpeed * this.moveSpeedMultiplier * 1.15, d * 4);
      if (d > 0.05) {
        const step = Math.min(d, speed * dt);
        s.pos.add(new THREE.Vector3(want.x - s.pos.x, 0, want.z - s.pos.z).normalize().multiplyScalar(step));
      }
      if (d > 25) s.pos.copy(want); // Kirra hồi sinh / bị kéo xa: về ngay
      if (s.state === 'return' && d < 0.8) s.state = 'follow';
    }

    // Vẽ: hướng theo chiều chạy, chân bước theo tốc độ, đuôi vẫy
    const g = s.group;
    const mv = new THREE.Vector3(s.pos.x - prev.x, 0, s.pos.z - prev.z);
    const sp = mv.length() / Math.max(dt, 1e-4);
    if (sp > 0.6) s.yaw = Math.atan2(mv.x, mv.z);
    else if (s.state === 'follow') s.yaw = this.currentYaw;
    let dy = (s.yaw ?? 0) - g.rotation.y;
    while (dy < -Math.PI) dy += Math.PI * 2;
    while (dy > Math.PI) dy -= Math.PI * 2;
    g.rotation.y += dy * Math.min(1, dt * 14);
    g.position.set(s.pos.x, (s.lift ?? 0), s.pos.z);
    s.phase += dt * Math.min(22, sp * 1.2);
    const run = Math.min(1, sp / 6);
    s.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(s.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.9 * run; });
    const lunging = s.state === 'pounce' || s.state === 'lunge' || s.state === 'leap';
    s.body.rotation.x = lunging ? -0.25 : Math.sin(s.phase * 2) * 0.04 * run;
    // Đuôi rắn uốn lượn như sóng, lưỡi chẻ thè ra thụt vào
    s.tailSegs.forEach((t, i) => { t.rotation.y = Math.sin(this.animTime * 3.2 - i * 0.7) * 0.32; });
    s.tongue.visible = Math.sin(this.animTime * 7) > 0.3;
    s.jaw.rotation.x = s.roar > 0 || s.state === 'bite' || lunging ? 0.6 : 0;
    s.head.rotation.x = s.roar > 0 ? -0.5 : 0;
    // Cuộc Săn Đêm: Nue to dần thêm C.growth, gai rực ánh ngọc
    s.grow = THREE.MathUtils.clamp(s.grow + (this.hunt ? dt : -dt) / 0.35, 0, 1);
    s.spikeMat.emissiveIntensity = 0.9 * s.grow * (0.75 + 0.25 * Math.sin(this.animTime * 8));
    const sc = (1 + K.C.growth * s.grow) * (s.roar > 0 ? 1 + 0.08 * Math.sin(this.animTime * 40) : 1);
    g.scale.setScalar(sc);
    // Đồng bộ hiện / ẩn theo chủ (bụi cỏ, sương mù chiến trường)
    g.visible = this.group.visible;
  }

  // ---------- HIỆU ỨNG ----------
  // 3 vết cào ngọc lục bảo toả ra trên đất
  spawnClaw(pos, size) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.12, pos.z);
    g.rotation.y = Math.random() * Math.PI;
    const mats = [];
    for (let j = -1; j <= 1; j++) {
      const m = glowMat(EMERALD_HOT, 0.95);
      mats.push(m);
      const mark = flatMesh(new THREE.PlaneGeometry(0.22 * size, 1.7 * size), m, 0);
      mark.position.x = j * 0.45 * size;
      mark.rotation.z = 0.25;
      g.add(mark);
    }
    this.scene.add(g);
    this.addEffect(0.45, (k) => {
      g.scale.setScalar(0.7 + 0.5 * Math.sqrt(k));
      for (const m of mats) m.opacity = 0.95 * (1 - k);
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  spawnMote(pos, color, size, life, vel = null) {
    const d = new THREE.Mesh(shardGeo, solidMat(color, 0.9));
    d.scale.setScalar(size);
    d.position.copy(pos);
    this.scene.add(d);
    const v = vel ? vel.clone() : null;
    let last = 0;
    this.addEffect(life, (k) => {
      const step = (k - last) * life;
      last = k;
      if (v) d.position.addScaledVector(v, step);
      d.scale.setScalar(size * (1 - 0.5 * k));
      d.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(d); d.material.dispose(); });
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    if (this.zRecast && (this.zRecast.timer -= dt) <= 0) this.zRecast = null;
    if (this.pull) this.updatePull(dt, vfx);
    if (this.hunt) this.updateHunt(dt);
    this.updateMarks(dt);
    this.updateNue(dt, vfx);
    if (this.whipPose > 0) this.whipPose = Math.max(0, this.whipPose - dt);
    if (this.coil) this.coil.visible = !(this.whipPose > 0);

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

  // ---------- TƯ THẾ: vung roi ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (this.whipPose > 0) {
      const k = Math.min(1, 25 * dt);
      const swing = this.whipPose > 0.12 ? -2.8 : -0.6;
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, swing, k);
    } else if (this.castPoseTimer > 0) {
      const k = Math.min(1, 20 * dt);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -1.6, k);
    }
    if (this.ponytail) this.ponytail.rotation.x = 0.15 + (this.isMoving ? 0.25 + 0.1 * Math.sin(this.animTime * 14) : 0.05 * Math.sin(this.animTime * 2));
  }

  // ---------- CHƠI QUA MẠNG ----------
  // Lúc tung chiêu: Z là Vồ Mồi hay Xích Kéo
  netCastState() {
    return { zx: this.isRecast('Z') ? 1 : 0 };
  }

  applyNetCastState(v, key) {
    if (!v || key !== 'Z') return;
    if (!v.zx) { this.zRecast = null; return; }
    if (!this.zRecast) {
      // Máy khách: mục tiêu là kẻ địch gần nhất
      const foes = this.world ? this.world.units.filter(u => u.isChampion && u.team !== this.team && !u.isDead) : [];
      foes.sort((a, b) => horizontalDistance(a.position, this.position) - horizontalDistance(b.position, this.position));
      if (foes[0]) this.zRecast = { target: foes[0], timer: 0.5 };
    }
  }

  // Trạng thái riêng theo từng kẻ địch: số dấu, còn được Xích Kéo không; chung: vòng săn còn bao lâu, số lần vồ
  netExt(opp) {
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      m: this.marksOn(opp),
      zr: this.zRecast && this.zRecast.target === opp ? r2(this.zRecast.timer) : 0,
      pc: this.pounceCount
    };
  }

  applyNetExt(ext, opp) {
    if (!opp) return;
    if (ext.m > 0) this.marks.set(opp, { n: ext.m, timer: 0.5 });
    else this.marks.delete(opp);
    if (ext.zr > 0) this.zRecast = { target: opp, timer: ext.zr };
    else if (this.zRecast?.target === opp) this.zRecast = null;
    // Chủ phòng vừa cho Nue vồ: máy khách vẽ cú vồ lên đối thủ
    if (ext.pc > (this.netPounces ?? ext.pc)) this.pounceQueue.push({ target: opp, damage: 0, stun: false });
    this.netPounces = Math.max(this.netPounces ?? 0, ext.pc);
  }
}
