import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, stdMat, addFace } from './modelParts.js';
import { slab, burst, part, useBulk, chestZ, CHEST_TILT } from './blockBody.js';
import { getRuby, addRuby } from './wallet.js';
import { FREE_ALL } from './devFree.js';

// ========================================================
// SKIN TƯỚNG (người dùng, 27/11/2026)
// Một skin = bảng màu ghi đè (palette) + đồ thêm vào mô hình (build) + hào quang (aura, tuỳ chọn).
// Truyền vào tướng qua opts.skin (RobloxCharacter áp dụng lúc dựng mô hình).
// Skin đã có & skin đang mặc lưu trên máy (localStorage).
// ========================================================

const GOLD = 0xffc83d;

// ---------- BẬC & NHÃN SKIN (người dùng, 10/12/2026: thay Thần Thoại / Sử Thi / Hiếm) ----------
// Bậc = mức đầu tư (mỗi skin đúng 1 bậc, Bậc 1 cao nhất; SS là bậc riêng trên Bậc 1):
//   SS : độc bản, chỉ nhận qua thành tựu khó nhất, không bao giờ bán; đủ mọi thứ của Bậc 1
//   1  : mô hình mới + hiệu ứng chiêu riêng + hào quang + hoạt cảnh riêng trên bệ (~3000 Ruby)
//   2  : mô hình mới + hiệu ứng chiêu đổi màu / biến tấu + hào quang (~1500 Ruby)
//   3  : chỉ đổi ngoại hình (~800 Ruby)
// Nhãn = cách có được (gắn thêm, nhiều nhãn được): tags: ['event', 'collab', 'limited'];
//   'limited' cần until: 'YYYY-MM-DD' (hết hạn thì thôi bán); 'new' tự gắn 7 ngày sau added: 'YYYY-MM-DD'
export const TIERS = {
  SS: { name: 'Bậc SS', short: 'SS', cls: 'ss' },
  1: { name: 'Bậc 1', short: '1', cls: 't1' },
  2: { name: 'Bậc 2', short: '2', cls: 't2' },
  3: { name: 'Bậc 3', short: '3', cls: 't3' }
};
export const TAGS = {
  limited: { icon: '🕒', name: 'Giới hạn' },
  event: { icon: '🎖', name: 'Sự kiện' },
  collab: { icon: '🤝', name: 'Hợp tác' },
  new: { icon: '✨', name: 'Mới' }
};
const DAY = 86400000;
const dateMs = (d) => new Date(`${d}T23:59:59`).getTime();
export const tierName = (s) => TIERS[s?.tier]?.name ?? '';
export const tierClass = (s) => `tier-${s ? TIERS[s.tier]?.cls ?? 't3' : 'base'}`;
// Còn bán không (skin giới hạn quá hạn thì thôi)
export const onSale = (s) => !!s?.price && !(s.until && Date.now() > dateMs(s.until));
// Số ngày còn bán của skin giới hạn (null: không giới hạn)
export const daysLeft = (s) => (s?.until ? Math.max(0, Math.ceil((dateMs(s.until) - Date.now()) / DAY)) : null);
// Nhãn đang hiện của skin (thêm 'new' trong 7 ngày đầu, bỏ 'limited' khi hết hạn)
export function skinTags(s) {
  if (!s) return [];
  const t = (s.tags ?? []).filter(k => k !== 'limited' || onSale(s));
  if (s.added && Date.now() - dateMs(s.added) < 7 * DAY) t.unshift('new');
  return t;
}
// Chip bậc + biểu tượng nhãn (HTML) để gắn lên góc thẻ
export function tierBadges(s) {
  if (!s) return '';
  const tags = skinTags(s).map(k => `<span class="tag-chip" title="${TAGS[k].name}">${TAGS[k].icon}</span>`).join('');
  return `<span class="skin-badges"><span class="tier-chip ${TIERS[s.tier]?.cls ?? 't3'}">${TIERS[s.tier]?.short ?? ''}</span>${tags}</span>`;
}

// Áo choàng sau lưng (lắc theo nhịp chạy: character.updateAnimations gọi skinFx.update)
// Thân ghép khối (Terro) truyền kích thước riêng; mặc định đo theo thân hộp 2 x 2 x 1
function addCape(champ, color, trim, { w = 2.2, len = 3.4, y = 0.95, z = -0.55, pin = 0.85 } = {}) {
  const capeMat = stdMat(champ, color, { roughness: 0.75, side: THREE.DoubleSide });
  const trimMat = stdMat(champ, trim, { emissive: trim, emissiveIntensity: 0.25, roughness: 0.4 });
  const pivot = new THREE.Group();
  pivot.position.set(0, y, z);
  champ.torso.add(pivot);
  box(pivot, capeMat, w, len, 0.08, 0, -len / 2, 0);
  box(pivot, trimMat, w + 0.04, 0.16, 0.1, 0, -len + 0.04, 0);
  for (const s of [-1, 1]) box(pivot, trimMat, 0.12, len, 0.1, s * w / 2, -len / 2, 0);
  // Ghim áo choàng 2 vai
  for (const s of [-1, 1]) box(champ.torso, trimMat, 0.36, 0.36, 0.2, s * pin, y - 0.1, z + 0.1);
  champ.skinCape = pivot;
  return pivot;
}

// Huy hiệu gia tộc Oriaris: khiên vàng có tháp nâu (giống LIFEQUEST)
function addOriarisCrest(champ, parent, y = 0.2, z = 0.53, scale = 1) {
  const gold = stdMat(champ, GOLD, { emissive: 0x6a4a00, roughness: 0.3, metalness: 0.5 });
  const brown = stdMat(champ, 0x6b3e1f, { roughness: 0.7 });
  const shield = new THREE.Group();
  shield.position.set(0, y, z);
  shield.scale.setScalar(scale);
  parent.add(shield);
  box(shield, gold, 0.9, 0.8, 0.06, 0, 0.05, 0);
  const tip = box(shield, gold, 0.6, 0.6, 0.06, 0, -0.35, 0);
  tip.rotation.z = Math.PI / 4;
  box(shield, brown, 0.22, 0.5, 0.08, 0, 0.0, 0.02);            // thân tháp
  for (const x of [-0.12, 0, 0.12]) box(shield, brown, 0.08, 0.1, 0.08, x, 0.3, 0.02); // răng cưa đỉnh tháp
  return shield;
}

// Xích sắt: chuỗi mắt xích xen kẽ 2 hướng dọc đoạn a -> b (toạ độ trong parent)
const UP = new THREE.Vector3(0, 1, 0);
const linkGeo = new THREE.TorusGeometry(0.13, 0.045, 6, 12);
linkGeo.scale(1, 1.55, 1);
function addChain(parent, mat, a, b, size = 1) {
  const g = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  dir.normalize();
  const n = Math.max(1, Math.round(len / (0.34 * size)));
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(linkGeo, mat);
    m.scale.setScalar(size);
    m.position.copy(a).addScaledVector(dir, ((i + 0.5) / n) * len);
    m.quaternion.copy(q);
    if (i % 2) m.rotateY(Math.PI / 2);
    g.add(m);
  }
  parent.add(g);
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Xích quấn quanh thân (vòng quanh eo ở độ cao y) - thân tướng 2 x 2 x 1
function wrapChain(champ, mat, y, size = 1) {
  const t = champ.torso, w = 1.06, d = 0.56;
  addChain(t, mat, V(-w, y, d), V(w, y, d), size);
  addChain(t, mat, V(w, y, d), V(w, y, -d), size);
  addChain(t, mat, V(w, y, -d), V(-w, y, -d), size);
  addChain(t, mat, V(-w, y, -d), V(-w, y, d), size);
}

// ---------- LÀM LẠI NGOẠI HÌNH TOÀN BỘ ----------
// Giấu MỌI đồ gốc của tướng (tóc, mũ, mặt, giáp, áo, giày, đồ trên tay...), chỉ giữ khung thân khối
// (đầu, thân, tay, chân), bàn tay và những vũ khí truyền vào keep (cung, cầu phép, phi tiêu...).
// Gọi đầu tiên trong build(); skin tự dựng lại mặt, tóc, quần áo.
function stripGear(champ, keep = []) {
  if (champ.blockBody) { // thân ghép khối đã tự dựng theo màu skin: chỉ giấu tóc gốc trên đầu
    for (const o of champ.head.children) o.visible = false;
    champ.skinTicks ??= [];
    return;
  }
  const body = new Set([champ.head, champ.leftShoulder, champ.rightShoulder, champ.leftHip, champ.rightHip,
    champ.leftArm, champ.rightArm, champ.leftKnee, champ.rightKnee, champ.leftThigh, champ.rightThigh,
    champ.leftShin, champ.rightShin, ...keep.filter(Boolean)]);
  const isHand = (o) => o.geometry?.parameters?.width === 1.02 && o.geometry.parameters.height === 0.45;
  for (const p of [champ.torso, champ.head, champ.leftShoulder, champ.rightShoulder, champ.leftArm, champ.rightArm,
    champ.leftHip, champ.rightHip, champ.leftKnee, champ.rightKnee, champ.leftThigh, champ.rightThigh, champ.leftShin, champ.rightShin]) {
    for (const o of p.children) if (!body.has(o) && !isHand(o)) o.visible = false;
  }
  champ.skinTicks ??= [];
}

// Vàng sáng (kim loại vừa phải + phát sáng nhẹ: quá bóng thì tối thành nâu đất)
const goldMat = (champ) => stdMat(champ, 0xffd34d, { emissive: 0x8a5a00, emissiveIntensity: 0.5, metalness: 0.35, roughness: 0.3 });

// Quân hậu đen (cờ vua): đế, thân thon, cổ, đầu tròn, vương miện gai nhỏ, ngọc tím
export function makeChessQueen(champ, mat, gem) {
  const q = new THREE.Group();
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; q.add(o); return o; };
  add(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 12), mat, -0.5);
  add(new THREE.CylinderGeometry(0.12, 0.26, 0.6, 12), mat, -0.15);
  add(new THREE.CylinderGeometry(0.2, 0.12, 0.12, 12), mat, 0.18);
  add(new THREE.SphereGeometry(0.17, 12, 8), mat, 0.35);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = add(new THREE.ConeGeometry(0.04, 0.16, 4), mat, 0.5);
    s.position.x = Math.sin(a) * 0.12;
    s.position.z = Math.cos(a) * 0.12;
  }
  add(new THREE.SphereGeometry(0.06, 8, 6), gem, 0.56);
  return q;
}

// Hào quang: đốm sáng tự bay về phía tướng (Aris: "ánh sáng cứ tìm đến mà chiếu vào ngài")
// outward: đốm sáng toả RA từ người (Vocalt: khí quỷ)
function makeAura(champ, color, outward = false) {
  const group = new THREE.Group();
  champ.group.add(group);
  // Đốm sáng nhỏ hình thoi lấp lánh (bản đầu là cầu trắng to -> thô)
  const geo = new THREE.OctahedronGeometry(0.07, 0);
  const motes = Array.from({ length: 18 }, (_, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(m);
    return { m, phase: i / 18, ang: (i * 2.399) % (Math.PI * 2), h: 0.8 + (i % 6) * 0.9 };
  });
  // Vòng sáng dưới chân
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.72, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  group.add(ring);
  let t = 0;
  return {
    update(dt) {
      t += dt;
      group.visible = !champ.isDead && champ.opacity > 0.5;
      for (const d of motes) {
        const k0 = (t * 0.35 + d.phase) % 1;          // 0: ở xa -> 1: chạm vào người
        const k = outward ? 1 - k0 : k0;
        const r = 4.0 * (1 - k) + 0.7;
        const a = d.ang + k * 1.6;
        d.m.position.set(Math.sin(a) * r, d.h + (3.4 - d.h) * k, Math.cos(a) * r);
        d.m.rotation.y += dt * 4;
        d.m.scale.setScalar(0.7 + 0.8 * Math.sin(k * Math.PI));
        d.m.material.opacity = 0.9 * Math.sin(k * Math.PI);     // hiện dần rồi tan vào người
      }
      ring.material.opacity = 0.18 + 0.12 * Math.sin(t * 2.2);
      ring.scale.setScalar(1 + 0.06 * Math.sin(t * 2.2));
    }
  };
}

// ---------- HOẠT CẢNH RIÊNG CỦA SKIN ARIS (bệ trưng bày màn hình chính, ~5.8s) ----------
// 1. Cúi đầu, hào quang tắt · 2. Đốm sáng khắp nơi đổ về ngực · 3. Giơ giáo lên trời, cột sáng giáng xuống, chớp trắng
// 4. Hai vòng mặt trời bùng ra (vòng ngoài quay cực nhanh rồi chậm dần), sóng vàng trên bệ · 5. Tên skin hiện ra, trở về đứng.
// ctx = { scene, camera, champ, ui: { flash(), title(on, text, sub) } }. update(dt) trả về true khi xong.
const lerp = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k));
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
function arisShowcase({ scene, camera, champ, ui }) {
  const DUR = 5.8;
  const camFrom = camera.position.clone();
  const camNear = new THREE.Vector3(0, 6.2, 21.5); // đủ xa để thấy trọn mũi giáo giơ cao
  const look = new THREE.Vector3(0, 3.4, 0);
  const lookNear = new THREE.Vector3(0, 5.3, 0);
  const halos = champ.skinSpin ?? [];
  const add = (o) => { scene.add(o); return o; };
  const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

  // Đốm sáng đổ về: xuất phát trên mặt cầu bán kính 7-10 quanh người
  const pGeo = new THREE.OctahedronGeometry(0.09, 0);
  const parts = Array.from({ length: 46 }, (_, i) => {
    const m = add(new THREE.Mesh(pGeo, glow(i % 3 ? 0xffe08a : 0xffffff, 0)));
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    const r = 7 + Math.random() * 3;
    return { m, from: new THREE.Vector3(Math.sin(ph) * Math.cos(th) * r, 3.4 + Math.cos(ph) * r * 0.6, Math.sin(ph) * Math.sin(th) * r), delay: Math.random() * 0.9, out: new THREE.Vector3() };
  });
  const core = new THREE.Vector3(0, 3.6, 0.4);
  // Cột sáng từ trời
  const pillar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 30, 24, 1, true), glow(0xfff2c0, 0)));
  pillar.position.y = 15;
  // Sóng vàng loang trên bệ
  const wave = add(new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 64), glow(0xffd76a, 0)));
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.55;
  // Quầng sáng ở ngực khi gom ánh sáng
  const orb = add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), glow(0xfff2c0, 0)));
  orb.position.copy(core);

  let t = 0, flashed = false, titled = false, untitled = false;
  for (const h of halos) h.obj.scale.setScalar(0.001);

  return {
    update(dt) {
      t += dt;
      // Camera: tiến lại gần lúc đầu, lùi về lúc cuối
      const camK = t < 1 ? ease(t / 1) : t > DUR - 1 ? 1 - ease((t - (DUR - 1)) / 1) : 1;
      camera.position.lerpVectors(camFrom, camNear, camK);
      camera.lookAt(new THREE.Vector3().lerpVectors(look, lookNear, camK));
      champ.root.rotation.y = 0;

      // Tư thế (đè lên hoạt ảnh đứng yên)
      const bow = t < 2.2 ? ease(t / 0.6) : 1 - ease((t - 2.2) / 0.4);
      champ.head.rotation.x = 0.45 * bow - 0.25 * (t > 2.3 && t < DUR - 0.8 ? ease((t - 2.3) / 0.4) : 0);
      const raise = t < 2.2 ? 0 : t < DUR - 0.9 ? ease((t - 2.2) / 0.45) : 1 - ease((t - (DUR - 0.9)) / 0.7);
      champ.rightShoulder.rotation.x = lerp(0.56, -3.05, raise);
      champ.rightShoulder.rotation.z = 0.16; // 0.56 / 0.16 / -0.1: tư thế vác giáo sau lưng (tyrant.js)
      champ.leftShoulder.rotation.x = lerp(0.1 * bow, -0.9, raise);
      champ.leftShoulder.rotation.z = lerp(-0.25 * bow, -0.9, raise);
      champ.blockBody.elbows[1].rotation.x = lerp(-0.1, 0, raise);
      champ.poseSpear(0, raise); // giơ giáo dựng đứng lên trời
      champ.clothFlare = 0.7 * (t > 2.6 && t < 3.6 ? Math.sin(((t - 2.6) / 1) * Math.PI) : 0); // tà áo tung lên khi cột sáng giáng

      // Đốm sáng đổ về ngực (0.3 -> 2.4s), bung ra khi vòng mặt trời bùng (2.7s)
      for (const p of parts) {
        if (t < 2.7) {
          const k = ease((t - 0.3 - p.delay) / 1.2);
          p.m.position.lerpVectors(p.from, core, k);
          p.m.material.opacity = t > 0.3 + p.delay ? (k < 1 ? 0.95 : 0) : 0;
          if (k >= 1) p.out.copy(p.from).sub(core).normalize().multiplyScalar(6 + Math.random() * 4);
        } else {
          const k = (t - 2.7) / 1.4;
          if (p.out.lengthSq() < 0.01) p.out.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).normalize().multiplyScalar(7);
          p.m.position.copy(core).addScaledVector(p.out, ease(k));
          p.m.material.opacity = k < 1 ? 0.9 * (1 - k) : 0;
        }
        p.m.rotation.y += dt * 6;
      }
      // Quầng ngực lớn dần khi gom sáng
      orb.material.opacity = t < 2.6 ? 0.55 * ease((t - 0.5) / 1.8) : Math.max(0, 0.55 * (1 - (t - 2.6) / 0.3));
      orb.scale.setScalar(0.4 + 1.2 * ease((t - 0.5) / 1.8));

      // Cột sáng giáng xuống (2.45 -> 3.4s) + chớp trắng
      const pk = t < 2.45 ? 0 : t < 2.65 ? (t - 2.45) / 0.2 : Math.max(0, 1 - (t - 2.65) / 0.8);
      pillar.material.opacity = 0.55 * pk;
      pillar.scale.set(1 + 0.5 * (1 - pk), 1, 1 + 0.5 * (1 - pk));
      if (!flashed && t >= 2.65) { flashed = true; ui.flash(); }

      // Hai vòng mặt trời bùng ra (vượt quá rồi co về), vòng ngoài quay cực nhanh rồi chậm dần
      const hk = t < 2.7 ? 0 : (t - 2.7) / 0.6;
      const s = hk <= 0 ? 0.001 : hk < 1 ? 1.35 * ease(hk) : lerp(1.35, 1, (hk - 1) / 0.6);
      for (const h of halos) {
        h.obj.scale.setScalar(Math.max(0.001, s));
        if (t > 2.7) h.obj.rotation.z += dt * h.speed * (1 + 9 * Math.max(0, 1 - (t - 2.7) / 1.8));
      }
      // Sóng vàng loang
      const wk = (t - 2.7) / 1.1;
      wave.material.opacity = wk > 0 && wk < 1 ? 0.9 * (1 - wk) : 0;
      wave.scale.setScalar(1 + 6 * ease(wk));

      // Tên skin
      if (!titled && t >= 3.1) { titled = true; ui.title(true, 'SHINE EMPEROR', 'Ánh sáng tự tìm đến ngài'); }
      if (!untitled && t >= DUR - 1.1) { untitled = true; ui.title(false); }

      if (t >= DUR) { this.dispose(); return true; }
      return false;
    },
    dispose() {
      for (const p of parts) { scene.remove(p.m); p.m.material.dispose(); }
      pGeo.dispose();
      for (const m of [pillar, wave, orb]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
      for (const h of halos) h.obj.scale.setScalar(1);
      champ.head.rotation.x = 0;
      champ.clothFlare = 0;
      camera.position.copy(camFrom);
      camera.lookAt(look);
      ui.title(false);
    }
  };
}

export const SKINS = {
  // Phần thưởng lớn nhất sự kiện Ngục Linh Hồn: giải phóng đủ 7 vị vua
  // Làm lại 27/11 (người dùng: "hoàng đế xấu quá"): bản đầu gần giống hệt Bạo Quân gốc (vốn trắng vàng).
  // Giờ: áo trắng ngọc + quần & tà xanh hoàng gia, tà sau rộng dài tới cổ chân, vương miện vàng nạm ngọc,
  // vầng hào quang sau đầu, giáp vai vàng, tóc bạch kim, giáo vàng có cánh; bỏ quả cầu cam trên đầu.
  'tyrant-aris': {
    id: 'tyrant-aris', champ: 'tyrant', name: 'Shine Emperor', tier: 'SS', tags: ['event', 'collab'],
    desc: 'Vị Hoàng đế, thuật gia mạnh nhất lịch sử. Ánh sáng tự tìm đến ngài.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng đủ 7 vị vua',
    palette: { torso: 0xf6f3ff, legs: 0x2b3f96, accent: 0xffcf4a, accentEmissive: 0x7a5200 },
    // Thân ghép khối của Solva (19/12/2026): áo ngọc kín người, 4 tà xanh hoàng gia, tà sau rộng như đuôi áo choàng
    block: {
      robe: true, train: true, skin: 0xf2c9a4, hair: 0xf4f8ff, trim: 0xffc93c, wrap: 0xfbf8ff, tail: 0x2746b0,
      spear: { shaft: 0xfffbe8, dark: 0x2746b0, glow: 0x8fc4ff }
    },
    build(champ) {
      // Vàng sáng (kim loại vừa phải: quá bóng thì không có cảnh phản chiếu -> tối thành nâu đất)
      const gold = stdMat(champ, 0xffd34d, { emissive: 0x8a5a00, emissiveIntensity: 0.55, metalness: 0.35, roughness: 0.3 });
      const pearl = stdMat(champ, 0xfbf8ff, { roughness: 0.45 });
      const royal = stdMat(champ, 0x2746b0, { roughness: 0.7 });
      const sapphire = stdMat(champ, 0x2f7bff, { emissive: 0x0a2a88, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.3 });

      champ.headOrb.visible = false; // vương miện thay quả cầu cam của bản gốc

      // Vương miện vàng: vành + chóp nhọn hình kim tự tháp quanh đầu (chóp giữa trán cao nhất) + ngọc xanh
      box(champ.head, gold, 1.5, 0.22, 1.5, 0, 0.9, 0);
      const spikeGeo = new THREE.ConeGeometry(0.17, 1, 4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const h = i === 0 ? 0.62 : i % 2 ? 0.32 : 0.44;
        const spike = new THREE.Mesh(spikeGeo, gold);
        spike.scale.set(1, h, 1);
        spike.position.set(Math.sin(a) * 0.66, 1.0 + h / 2, Math.cos(a) * 0.66);
        spike.rotation.y = Math.PI / 4;
        champ.head.add(spike);
      }
      box(champ.head, sapphire, 0.24, 0.2, 0.08, 0, 0.9, 0.76);
      const jewelTop = box(champ.head, sapphire, 0.15, 0.15, 0.15, 0, 1.36, 0.66);
      jewelTop.rotation.set(Math.PI / 4, 0, Math.PI / 4);

      // Vầng hào quang sau đầu (mảnh, xoay chậm) + quầng sáng mờ
      const haloMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const halo = new THREE.Group();
      halo.position.set(0, 0.55, -0.95);
      champ.head.add(halo);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.04, 6, 48), haloMat));
      for (let i = 0; i < 12; i++) { // tia sáng ngắn quanh vầng
        const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.05, i % 2 ? 0.2 : 0.34), haloMat);
        const a = (i / 12) * Math.PI * 2;
        ray.position.set(Math.sin(a) * 1.02, Math.cos(a) * 1.02, 0);
        ray.rotation.z = -a;
        halo.add(ray);
      }
      const haloGlow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32),
        new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      haloGlow.position.z = -0.02;
      halo.add(haloGlow);
      // Vòng mặt trời thứ 2 phía sau: to hơn, xoay ngược chiều & nhanh hơn (người dùng)
      const outerMat = haloMat.clone();
      outerMat.opacity = 0.6;
      const outer = new THREE.Group();
      halo.parent.add(outer);
      outer.position.copy(halo.position).setZ(halo.position.z - 0.12);
      outer.add(new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.035, 6, 64), outerMat));
      for (let i = 0; i < 16; i++) { // tia dài ngắn xen kẽ, hướng ra ngoài
        const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.05, i % 2 ? 0.26 : 0.5), outerMat);
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 ? 1.5 : 1.62;
        ray.position.set(Math.sin(a) * r, Math.cos(a) * r, 0);
        ray.rotation.z = -a;
        outer.add(ray);
      }
      champ.skinSpin = [{ obj: halo, speed: 0.8 }, { obj: outer, speed: -2.2 }];

      // Tóc trắng dựng ngược, tua tủa vuốt lên & hơi ngả ra sau, trồi qua vương miện
      const hairMat = stdMat(champ, 0xf4f8ff, { roughness: 0.5 });
      // Khối tóc dày bên trong vương miện + các mũi tóc cao vượt hẳn lên trên
      box(champ.head, hairMat, 1.2, 0.5, 1.2, 0, 1.15, -0.05);
      const hairGeo = new THREE.ConeGeometry(0.26, 1, 5);
      for (const [x, z, h, tx, tz] of [
        [0, 0.1, 1.55, -0.12, 0], [-0.3, 0.12, 1.3, -0.15, 0.32], [0.3, 0.12, 1.3, -0.15, -0.32],
        [0, -0.28, 1.45, -0.42, 0], [-0.32, -0.25, 1.2, -0.38, 0.4], [0.32, -0.25, 1.2, -0.38, -0.4],
        [-0.48, 0.3, 0.9, 0.05, 0.6], [0.48, 0.3, 0.9, 0.05, -0.6], [0, 0.42, 1.0, 0.22, 0],
        [-0.18, -0.5, 1.1, -0.7, 0.22], [0.18, -0.5, 1.1, -0.7, -0.22], [-0.5, -0.1, 0.95, -0.2, 0.75], [0.5, -0.1, 0.95, -0.2, -0.75]
      ]) {
        const spike = new THREE.Mesh(hairGeo, hairMat);
        spike.scale.set(1, h, 1);
        spike.position.set(x, 1.15 + h * 0.42, z);
        spike.rotation.set(tx, Math.PI / 4, tz);
        champ.head.add(spike);
      }
      // Mái tóc trắng rủ trước trán & 2 bên
      box(champ.head, hairMat, 1.4, 0.22, 0.18, 0, 0.55, 0.62);
      for (const [x, rz] of [[-0.42, 0.25], [0.05, -0.1], [0.42, -0.3]]) {
        const lock = box(champ.head, hairMat, 0.32, 0.36, 0.14, x, 0.42, 0.66);
        lock.rotation.z = rz;
      }

      // Giáp vai vàng 2 lớp + viền ngọc, ống tay xanh hoàng gia
      const T = champ.torso, { chest, elbows } = champ.blockBody;
      useBulk({ x: 1, z: 1.12 });
      [[champ.leftShoulder, -1], [champ.rightShoulder, 1]].forEach(([sh, s], i) => {
        part(sh, gold, [slab(0.62, 0.72, 0.2, { k: 1.35, kt: 1.2, top: 0.52, x: s * 0.1 }), slab(0.92, 0.92, 0.1, { top: 0.1, x: s * 0.14 })]);
        part(sh, pearl, [slab(0.82, 0.84, 0.24, { k: 1.12, kt: 1.06, top: 0.32, x: s * 0.12 })]);
        part(sh, sapphire, [slab(0.22, 0.22, 0.16, { k: 1.3, kt: 1.3, top: 0.64, x: s * 0.1, rot: 0.78 })]);
        part(elbows[i], royal, burst(4, 0.46, 0.19, 0.2, { k: 1.2, kt: 1.2, top: 0.12 }));
      });

      // Áo: dải xanh hoàng gia giữa ngực viền vàng, huy hiệu Oriaris, cổ áo lông trắng xoè
      useBulk({ x: 1, z: 1 });
      part(chest, gold, [slab(0.5, 0.1, 1.5, { k: 0.7, top: 0.5, z: 0.04 })]);
      part(chest, royal, [slab(0.38, 0.16, 1.5, { k: 0.7, top: 0.49, z: 0.04 })]);
      addOriarisCrest(champ, chest, 0.12, 0.26, 0.62);
      useBulk({ x: 1.08, z: 0.95 });
      part(T, pearl, [...burst(4, 1.12, 0.46, 0.3, { k: 1.3, kt: 1.3, top: 1.98 }), ...burst(4, 1.42, 0.59, 0.12, { top: 1.7 })]);
      // Khoá đai nạm ngọc
      useBulk({ x: 1, z: 1 });
      part(T, sapphire, [slab(0.2, 0.2, 0.24, { top: 0.04, rot: 0.78, z: 0.6 })]);
    },
    aura: 0xffe08a,
    fx: 'shine',            // chiêu có hiệu ứng riêng (tyrant.js: shineSlash / dressShineSpear / ...)
    showcase: arisShowcase
  },
  // ========================================================
  // LÀM LẠI 6 SKIN (người dùng: "skin chỉ là nhân vật thêm tí vào, muốn đổi gần hoàn toàn ngoại hình như Aris").
  // Mỗi skin: stripGear() giấu toàn bộ đồ gốc (tóc, mũ, giáp, áo, giày...), chỉ giữ thân khối, mặt, bàn tay
  // và vũ khí chính; rồi dựng lại từ đầu một bộ ngoại hình mới.
  // ========================================================

  // Phòng 7: Oriaris Gusest năm 20 tuổi - lãnh chúa trẻ, tổng chỉ huy kỵ sĩ: giáp bạc toàn thân, áo khoác đỏ
  // huy hiệu tháp vàng, tóc nâu vuốt gọn, vòng trán bạc nạm hồng ngọc, kiếm dài đeo hông, áo choàng đỏ.
  'brawler-gusest': {
    id: 'brawler-gusest', champ: 'brawler', name: 'Gusest · Kỵ Sĩ 20 Tuổi', tier: 3, tags: ['event', 'collab'],
    desc: 'Lãnh chúa trẻ, tổng chỉ huy đội kỵ sĩ 70 năm trước. Giáp bạc, áo khoác đỏ huy hiệu tháp vàng.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng vị vua thứ 7',
    palette: { torso: 0x8e1b22, legs: 0x3a2a20, skin: 0xf0c49a, accent: GOLD, accentEmissive: 0x6a4a00 },
    block: {
      legs: 0x6b4d3a, metal: [0xcfd6e2, { metalness: 0.55, roughness: 0.28 }], glove: [0x8f98a8, { metalness: 0.6, roughness: 0.35 }],
      fist: [0xcfd6e2, { metalness: 0.55, roughness: 0.28 }], belt: [0x4a2c1a, { roughness: 0.8 }], boot: [0x8f98a8, { metalness: 0.6, roughness: 0.35 }]
    },
    build(champ) {
      stripGear(champ);
      const silver = stdMat(champ, 0xcfd6e2, { metalness: 0.55, roughness: 0.28 });
      const gold = goldMat(champ);
      const red = stdMat(champ, 0x9a1a24, { roughness: 0.7 });
      const leather = stdMat(champ, 0x4a2c1a, { roughness: 0.8 });
      const hair = stdMat(champ, 0x5a3a20, { roughness: 0.75 });
      const ruby = stdMat(champ, 0xff2a3a, { emissive: 0xaa0010, emissiveIntensity: 0.8, roughness: 0.2 });
      const H = champ.head, T = champ.torso;
      // Tóc nâu vuốt gọn sang một bên + vòng trán bạc nạm hồng ngọc
      box(H, hair, 1.36, 0.3, 1.36, 0, 0.72, 0);
      box(H, hair, 1.36, 0.95, 0.3, 0, 0.25, -0.56);
      for (const s of [-1, 1]) box(H, hair, 0.16, 0.6, 1.0, s * 0.62, 0.35, -0.1);
      const sweep = box(H, hair, 1.0, 0.26, 0.22, 0.2, 0.55, 0.6);
      sweep.rotation.z = -0.22;
      const tuft = box(H, hair, 0.5, 0.3, 0.6, -0.35, 0.9, 0.2);
      tuft.rotation.z = 0.35;
      box(H, silver, 1.42, 0.1, 1.42, 0, 0.44, 0);
      box(H, ruby, 0.18, 0.18, 0.06, 0, 0.44, 0.73);

      // Giáp ngực bạc: cùng chùm tấm vát với thân, rộng hơn một chút; viền vàng ở mép dưới
      useBulk('torso');
      part(T, silver, burst(4, 1.88, 0.67, 0.94, { k: 0.765, top: 1.79 }));
      part(T, gold, burst(4, 1.47, 0.69, 0.07, { top: 0.88 }));
      const crest = addOriarisCrest(champ, T, 1.36, chestZ(1.36) + 0.06, 0.5);
      crest.rotation.x = CHEST_TILT;
      // Tà áo đỏ trước / sau dài tới cổ chân, viền vàng. 2 khúc, khớp ở ngang gối:
      // khúc trên bay theo đùi để chân không đâm xuyên, khúc dưới rủ xuống theo trọng lực
      const FLAP = 1.54;
      const flaps = [1, -1].map((d) => {
        const up = new THREE.Group(), low = new THREE.Group();
        up.position.set(0, -0.12, d * 0.47);
        low.position.y = -FLAP;
        T.add(up);
        up.add(low);
        const panel = (g, w, k) => {
          part(g, gold, [slab(w + 0.1, 0.05, FLAP + 0.03, { k })]);  // lớp viền: rộng hơn nhưng mỏng hơn lớp đỏ
          part(g, red, [slab(w, 0.1, FLAP + 0.03, { k })]);   // dày hơn viền: đỏ cả 2 mặt
        };
        panel(up, 0.6, 1.2);
        panel(low, 0.72, 1.2);
        part(low, gold, [slab(0.96, 0.13, 0.1, { top: -FLAP + 0.07 })]);
        return { up, low };
      });
      champ.skinTicks.push((dt, t) => {
        const a = champ.leftHip.rotation.x, b = champ.rightHip.rotation.x, k = Math.min(1, 18 * dt);
        const shin = Math.max(a + champ.leftKnee.rotation.x, b + champ.rightKnee.rotation.x);
        const pitch = T.rotation.x, sway = Math.sin(t * 1.7) * 0.02;
        const [f, r] = flaps;
        f.up.rotation.x = lerp(f.up.rotation.x, Math.min(a, b, 0) - 0.05, k);
        f.low.rotation.x = lerp(f.low.rotation.x, -f.up.rotation.x - pitch + sway, k);
        r.up.rotation.x = lerp(r.up.rotation.x, Math.max(a, b, 0) + 0.05, k);
        r.low.rotation.x = lerp(r.low.rotation.x, Math.min(0.6, Math.max(-pitch, shin - r.up.rotation.x)) + sway, k); // cẳng chân hất ra sau thì đẩy tà lên
      });
      // Giáp vai bạc thêm một lớp phủ xuống bắp tay
      useBulk('arm');
      for (const [sh, s] of [[champ.leftShoulder, -1], [champ.rightShoulder, 1]]) {
        part(sh, silver, [slab(0.62, 0.72, 0.26, { k: 1.12, kt: 1.08, top: 0.16, x: s * 0.12 })]);
        part(sh, gold, [slab(0.72, 0.8, 0.05, { top: -0.1, x: s * 0.12 })]);
      }
      // Kiếm dài đeo hông trái: vỏ da, chuôi vàng
      const sword = new THREE.Group();
      sword.position.set(-0.8, -0.2, 0.1);
      sword.rotation.set(0.6, 0, 0.1);
      sword.scale.setScalar(0.85);
      T.add(sword);
      box(sword, leather, 0.22, 2.2, 0.32, 0, -0.9, 0);
      box(sword, gold, 0.24, 0.12, 0.34, 0, -1.95, 0);
      box(sword, gold, 0.2, 0.12, 0.7, 0, 0.25, 0);
      box(sword, leather, 0.14, 0.55, 0.14, 0, 0.55, 0);
      box(sword, gold, 0.2, 0.2, 0.2, 0, 0.88, 0);
      // Áo choàng đỏ viền vàng
      addCape(champ, 0xa3161f, GOLD, { w: 1.7, len: 4.2, y: 1.7, z: -0.82, pin: 0.5 });
    }
  },

  // Phòng 1: bức tường đá cổ Oriaris biết đi (Chương 2 LIFEQUEST): thân xây đá đẽo vuông có mạch vữa,
  // đầu là tháp canh mái ngói nhọn, mắt là 2 khe bắn tên sáng vàng, miệng là cổng gỗ; 2 vai là pháo đài có lỗ châu mai,
  // nắm đấm là khối đá đai sắt, 2 ngọn đuốc cháy trên ngực, dây thường xuân, cờ nhỏ trên mái tháp.
  'golem-wall': {
    id: 'golem-wall', champ: 'golem', name: 'Tường Đá Cổ', tier: 3, tags: ['event'],
    desc: 'Bức tường đá cổ đã đứng che thành cổ suốt bao thế kỷ, nay tự đứng dậy. Tháp canh làm đầu, pháo đài làm vai.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng vị vua thứ 1',
    palette: { torso: 0x9a8670, legs: 0x7d6c58, skin: 0x9a8670, accent: 0xffc83d, accentEmissive: 0x7a5200 },
    block: { rock: 0xa8957c, dark: 0x6f5f4e, moss: 0x4f8a3a, fort: true, noCrack: true },
    build(champ) {
      stripGear(champ);
      const stone = stdMat(champ, 0xa8957c, { roughness: 0.95, flatShading: true });
      const dark = stdMat(champ, 0x857360, { roughness: 1, flatShading: true });
      const mortar = stdMat(champ, 0x3e342a, { roughness: 1 });
      const slate = stdMat(champ, 0x4a5568, { roughness: 0.7, flatShading: true });
      const iron = stdMat(champ, 0x34363c, { metalness: 0.6, roughness: 0.4 });
      const ivy = stdMat(champ, 0x4f8a3a, { roughness: 1 });
      const glow = stdMat(champ, 0xffc65a, { emissive: 0xffa020, emissiveIntensity: 1.2 });
      const gold = goldMat(champ);
      const H = champ.head, T = champ.torso;

      // Thân: mạch vữa chạy vòng quanh 3 tấm đá (thân thon dần xuống dưới) + mạch dọc so le ở mặt trước
      const B = champ.blockBody, chest = B.chest;
      useBulk({ x: 1, z: 0.74 });
      const ring = (y) => { const d = (2.4 - y) / 2.3; return burst(3, 3.0 * (1 - 0.38 * d) + 0.04, 1.3 * (1 - 0.15 * d) + 0.04, 0.05, { top: y, rot: Math.PI / 2 }); };
      part(T, mortar, [2.0, 1.5, 1.0, 0.5].map(ring));
      for (const [x, y] of [[-0.3, 0.8], [0.35, 0.8], [0.45, 0.3], [-0.45, 0.3], [-0.25, -0.2], [0.3, -0.2], [0, -0.7]]) box(chest, mortar, 0.05, 0.46, 0.06, x, y, -0.01);
      // Đầu: tháp canh - thân đá, sàn, lỗ châu mai, mái ngói nhọn, cờ
      box(H, stone, 1.5, 1.45, 1.5, 0, 0, 0, true);
      box(H, mortar, 1.53, 0.05, 1.53, 0, 0.25, 0);
      box(H, dark, 1.8, 0.22, 1.8, 0, 0.82, 0);
      for (const [x, z] of [[-0.72, -0.72], [0, -0.72], [0.72, -0.72], [-0.72, 0.72], [0, 0.72], [0.72, 0.72], [-0.72, 0], [0.72, 0]]) box(H, stone, 0.34, 0.36, 0.34, x, 1.1, z);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.5, 4), slate);
      roof.position.y = 1.95;
      roof.rotation.y = Math.PI / 4;
      H.add(roof);
      box(H, gold, 0.1, 0.5, 0.1, 0, 2.9, 0);
      const pennant = box(H, stdMat(champ, 0xb8862e, { side: THREE.DoubleSide }), 0.5, 0.26, 0.04, 0.28, 3.0, 0);
      (champ.skinTicks ??= []).push((dt, t) => { pennant.rotation.y = Math.sin(t * 3) * 0.4; });
      // Không mặt (người dùng chọn): bỏ 2 khe tên & cổng gỗ trước kia làm mắt, miệng
      // Vai: 2 pháo đài vuông có lỗ châu mai, khe tên sáng
      useBulk({ x: 1, z: 1 });
      const merlons = (r, y, size) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].filter((j) => i || j).map((j) => slab(size, size, size * 1.1, { top: y, x: i * r, z: j * r })));
      for (const sh of [champ.leftShoulder, champ.rightShoulder]) {
        part(sh, dark, [slab(1.75, 1.75, 0.2, { top: 0.86 })]);
        part(sh, stone, merlons(0.68, 1.2, 0.34));
        part(sh, mortar, [slab(1.52, 1.52, 0.05, { top: 0.2 })]);
        box(sh, glow, 0.12, 0.34, 0.05, 0, 0.4, 0.79);
      }
      // Lưng gù: bệ tường thành có lỗ châu mai
      part(B.hump, dark, [slab(1.75, 1.45, 0.2, { top: 1.2 })]);
      part(B.hump, stone, [-0.66, 0, 0.66].flatMap((x) => [slab(0.36, 0.34, 0.36, { top: 1.52, x, z: -0.5 }), slab(0.36, 0.34, 0.36, { top: 1.52, x, z: 0.5 })]));
      // Nắm đấm đai sắt, mạch vữa trên cột chân
      [-1, 1].forEach((s, i) => part(B.elbows[i], iron, [burst(3, 1.48, 0.87, 0.11, { top: -0.86, rot: s * 0.15 }), burst(3, 1.33, 0.79, 0.11, { top: -1.48, rot: s * 0.15 })]));
      for (const th of [champ.leftThigh, champ.rightThigh]) part(th, mortar, burst(3, 1.09, 0.67, 0.05, { top: -0.3 }));
      for (const shin of [champ.leftShin, champ.rightShin]) part(shin, mortar, burst(3, 1.12, 0.65, 0.05, { top: -0.4 }));
      // 2 ngọn đuốc hai bên ngực (lửa lập loè) + huy hiệu Oriaris giữa
      const flames = [];
      for (const s of [-1, 1]) {
        box(chest, iron, 0.14, 0.55, 0.14, s * 0.78, 0.25, 0.12);
        box(chest, iron, 0.26, 0.08, 0.26, s * 0.78, 0.52, 0.12);
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 6), glow);
        f.position.set(s * 0.78, 0.8, 0.12);
        chest.add(f);
        flames.push(f);
      }
      champ.skinTicks.push((dt, t) => flames.forEach((f, i) => { f.scale.set(1, 0.8 + 0.3 * Math.sin(t * 13 + i * 2), 1); }));
      addOriarisCrest(champ, chest, 0.2, 0.05, 0.85);
      champ.barLift += 1; // tháp canh cao hơn đầu thường
      // Dây thường xuân bò trên đá
      for (const [p, x, y, z, w, h] of [[chest, -0.42, -0.45, 0.03, 0.22, 0.8], [H, -0.55, -0.1, 0.76, 0.25, 0.7], [champ.leftShoulder, -0.45, 0.25, 0.79, 0.28, 0.6], [champ.rightShoulder, 0.4, 0.1, 0.78, 0.22, 0.7]]) {
        box(p, ivy, w, h, 0.05, x, y, z);
        box(p, ivy, w * 1.6, h * 0.25, 0.05, x + w * 0.2, y - h * 0.2, z + 0.01);
      }
    }
  },

  // Phòng 3: đồng phục trường chuyên thuật gia (LIFEQUEST): áo trắng cổ đứng khoanh cao viền vàng, tà chéo từ cổ
  // xuống sườn trái, cổ tay viền vàng, phù hiệu 3 chấm ngực phải, quần trắng (nam), không áo choàng.
  // Bỏ hẳn mũ phù thuỷ & áo choàng dài: tóc bạc cắt ngắn, kính một mắt dây vàng, áo đuôi tôm, cầu vai vàng,
  // găng trắng, quần trắng sọc vàng, ủng xanh đen; sách phép mở trang bay cạnh tay trái, vòng phù văn quanh cầu phép.
  'mage-royal': {
    id: 'mage-royal', champ: 'mage', name: 'Thuật Gia Hoàng Gia', tier: 3, tags: ['event'],
    desc: 'Đồng phục trắng viền vàng của trường chuyên thuật gia hoàng gia, phù hiệu 3 chấm. Sách phép luôn mở bên tay.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng vị vua thứ 3',
    palette: { torso: 0xfbfbff, legs: 0xf2f2f6, skin: 0xf6dcc6, accent: 0xffcf4a, accentEmissive: 0x7a5200 },
    build(champ) {
      stripGear(champ, [champ.handOrb]);
      const gold = goldMat(champ);
      const white = stdMat(champ, 0xfbfbff, { roughness: 0.55 });
      const hair = stdMat(champ, 0xe6ecf6, { roughness: 0.6 });
      const navy = stdMat(champ, 0x1d2a66, { roughness: 0.45 });
      const boot = stdMat(champ, 0x1a2036, { roughness: 0.35, metalness: 0.2 });
      const page = stdMat(champ, 0xfff8e6, { emissive: 0xfff0c0, emissiveIntensity: 0.35, side: THREE.DoubleSide });
      const rune = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      champ.materials.push(rune);
      const H = champ.head, T = champ.torso;
      // Mặt mới: mắt xanh dương điềm tĩnh, mày bạc
      addFace(champ, H, { eye: 0x2a5aa8, brow: 0xc8d0de, mouth: 0x9a4a3a, mood: 'calm' });

      // Tóc bạc ngắn rẽ ngôi, mái lệch + kính một mắt viền vàng có dây
      box(H, hair, 1.38, 0.32, 1.38, 0, 0.72, 0);
      box(H, hair, 1.38, 0.75, 0.3, 0, 0.32, -0.56);
      for (const s of [-1, 1]) box(H, hair, 0.16, 0.55, 1.05, s * 0.62, 0.38, -0.08);
      const fringe = box(H, hair, 0.95, 0.24, 0.2, -0.2, 0.52, 0.62);
      fringe.rotation.z = 0.16;
      const tuft = box(H, hair, 0.7, 0.24, 0.9, 0.25, 0.92, 0.05);
      tuft.rotation.z = -0.2;
      const mono = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 20), gold);
      mono.position.set(0.28, 0.04, 0.67);
      H.add(mono);
      const chainLine = box(H, gold, 0.03, 0.6, 0.03, 0.48, -0.25, 0.64);
      chainLine.rotation.z = 0.5;

      // Áo: cổ đứng cao viền vàng, tà chéo + hàng cúc vàng, phù hiệu 3 chấm, thắt lưng vàng mảnh
      box(T, white, 2.06, 2.04, 1.06, 0, 0, 0);
      box(T, white, 1.3, 0.55, 1.05, 0, 1.18, 0);
      box(T, gold, 1.34, 0.08, 1.09, 0, 1.46, 0);
      const flap = box(T, gold, 0.13, 2.1, 0.06, -0.32, 0.05, 0.55);
      flap.rotation.z = -0.42;
      for (let i = 0; i < 4; i++) box(T, gold, 0.12, 0.12, 0.06, -0.05 - i * 0.2, 0.7 - i * 0.45, 0.57);
      box(T, navy, 0.62, 0.3, 0.05, 0.55, 0.55, 0.55);
      for (const x of [-0.18, 0, 0.18]) box(T, gold, 0.1, 0.1, 0.05, 0.55 + x, 0.55, 0.58);
      box(T, gold, 2.08, 0.1, 1.08, 0, -0.78, 0);
      // Đuôi áo tôm 2 vạt sau lưng
      for (const s of [-1, 1]) {
        const tail = box(T, white, 0.85, 1.7, 0.07, s * 0.46, -1.6, -0.52);
        tail.rotation.x = 0.12;
        const trim = box(T, gold, 0.87, 0.08, 0.09, s * 0.46, -2.42, -0.62);
        trim.rotation.x = 0.12;
      }
      // Cầu vai vàng có tua
      for (const [sh, s] of [[champ.leftShoulder, -1], [champ.rightShoulder, 1]]) {
        box(sh, gold, 1.16, 0.14, 1.1, 0, 0.07, 0);
        for (const z of [-0.4, -0.2, 0, 0.2, 0.4]) box(sh, gold, 0.06, 0.32, 0.06, s * 0.55, -0.15, z);
      }
      // Cổ tay vàng + găng trắng
      for (const arm of [champ.leftArm, champ.rightArm]) {
        box(arm, gold, 1.12, 0.18, 1.12, 0, -0.52, 0);
        box(arm, white, 1.06, 0.5, 1.06, 0, -0.82, 0);
      }
      // Quần trắng sọc vàng 2 bên + ủng xanh đen bóng cao cổ
      for (const [th, s] of [[champ.leftThigh, -1], [champ.rightThigh, 1]]) box(th, gold, 0.04, 1.0, 0.2, s * 0.51, 0, 0);
      for (const [sh, s] of [[champ.leftShin, -1], [champ.rightShin, 1]]) {
        box(sh, boot, 1.08, 0.9, 1.08, 0, -0.1, 0);
        box(sh, boot, 1.02, 0.22, 0.42, 0, -0.42, 0.62);
        box(sh, gold, 1.1, 0.06, 1.1, 0, 0.33, 0);
        box(sh, gold, 0.04, 0.4, 0.2, s * 0.55, 0.6, 0);
      }

      // Sách phép bay cạnh tay trái: bìa xanh viền vàng, 2 trang sáng, 3 vòng phù văn quay quanh
      const book = new THREE.Group();
      book.position.set(-2.2, -0.2, 0.7);
      T.add(book);
      for (const s of [-1, 1]) {
        const half = new THREE.Group();
        half.rotation.y = s * 0.35;
        book.add(half);
        box(half, navy, 0.75, 1.0, 0.06, s * 0.38, 0, 0);
        box(half, page, 0.68, 0.92, 0.05, s * 0.36, 0, 0.05);
        box(half, gold, 0.06, 1.02, 0.08, s * 0.74, 0, 0);
      }
      const runes = [];
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.75 + i * 0.18, 0.02, 4, 40), rune);
        r.rotation.set(Math.PI / 2 + i * 0.5, i * 0.8, 0);
        book.add(r);
        runes.push(r);
      }
      // Vòng phù văn quanh cầu phép tay phải
      const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 4, 40), rune);
      if (champ.handOrb) { orbRing.position.copy(champ.handOrb.position); champ.rightArm.add(orbRing); }
      champ.skinTicks.push((dt, t) => {
        book.position.y = -0.2 + Math.sin(t * 2) * 0.15;
        book.rotation.y = 0.4 + Math.sin(t * 0.9) * 0.15;
        runes.forEach((r, i) => { r.rotation.z += dt * (0.8 + i * 0.5) * (i % 2 ? -1 : 1); });
        orbRing.rotation.x = Math.PI / 2 + Math.sin(t * 1.5) * 0.4;
        orbRing.rotation.z += dt * 2;
      });
    }
  },

  // Phòng 5: nữ kỵ sĩ mang cờ Oriaris: tóc vàng tết dài, vòng trán vàng cài lông vũ trắng, giáp ngực vàng,
  // giáp vai trái, váy giáp nhiều mảnh, ủng da cao; cung vàng ngọc đỏ, ống tên mới, cờ Oriaris sau lưng, tên gắn cờ.
  'archer-banner': {
    id: 'archer-banner', champ: 'archer', name: 'Người Mang Cờ Quyết Thắng', tier: 3, tags: ['event'],
    desc: 'Nữ kỵ sĩ giữ cờ của vương quốc. Lá cờ chưa từng rơi xuống đất, mỗi mũi tên đều mang theo một lá cờ nhỏ.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng vị vua thứ 5',
    palette: { torso: 0x6e3f1e, legs: 0x3e2a18, skin: 0xf8d6b8, accent: GOLD, accentEmissive: 0x6a4a00 },
    block: { skin: 0xf8d6b8, skirt: [0xb57a35, 0x5a3418, 0xb57a35], boot: 0x5a3418, glove: 0x5a3418, metal: 0xf0b83c, wood: 0xf0b83c, tail: 0xa8702e }, // thân ghép khối (archer.js)
    build(champ) {
      stripGear(champ);
      // Thân, váy xếp tầng, bốt, ống tên, cung vàng: thân ghép khối của Venya đã dựng theo bảng màu & block ở trên
      const gold = goldMat(champ);
      const bronze = stdMat(champ, 0xd8963a, { metalness: 0.45, roughness: 0.35, emissive: 0x3a2400, emissiveIntensity: 0.4 });
      const hair = stdMat(champ, 0xf5b443, { roughness: 0.6 });
      const white = stdMat(champ, 0xffffff, { roughness: 0.6 });
      const ruby = stdMat(champ, 0xff3a3a, { emissive: 0xaa0010, emissiveIntensity: 0.8 });
      const wood = stdMat(champ, 0x5a3a1c, { roughness: 0.6 });
      const cloth = stdMat(champ, 0x8a5428, { roughness: 0.8, side: THREE.DoubleSide });
      const H = champ.head, T = champ.torso, chest = champ.blockBody.chest;
      useBulk({ x: 1, z: 1 });

      // Tóc vàng dài, mái chéo, bím tóc nhiều đốt (đung đưa) + vòng trán vàng cài lông vũ trắng
      part(H, hair, [
        slab(1.2, 1.2, 0.34, { k: 1.16, kt: 1.16, top: 0.92 }),
        slab(1.44, 0.4, 1.55, { k: 0.8, top: 0.62, z: -0.54 }),
        ...[-1, 1].map((s) => slab(0.18, 1.0, 1.3, { k: 0.8, kt: 0.5, top: 0.64, x: s * 0.64, z: -0.02 }))
      ]);
      for (const [x, rz, h] of [[-0.36, 0.5, 0.6], [0.14, 0.6, 0.7], [0.46, -0.4, 0.5]]) {
        const lock = part(H, hair, [slab(0.5, 0.16, h, { k: 0.2, top: 0.1 })]);
        lock.position.set(x, 0.52, 0.66);
        lock.rotation.z = rz;
      }
      const braid = new THREE.Group();
      braid.position.set(0, -0.35, -0.72);
      H.add(braid);
      part(braid, hair, Array.from({ length: 6 }, (_, i) => slab(0.46 - i * 0.04, 0.4 - i * 0.04, 0.4, { k: 0.6, kt: 0.6, top: -i * 0.34, rot: (i % 2) * 0.78 })));
      part(braid, gold, [slab(0.3, 0.3, 0.14, { top: -2.02, rot: 0.4 })]);
      part(braid, hair, [slab(0.2, 0.2, 0.4, { k: 0.2, kt: 0.2, top: -2.14 })]);
      part(H, gold, [slab(1.46, 1.46, 0.12, { top: 0.6 }), slab(0.4, 0.1, 0.34, { k: 0.3, top: 0.72, z: 0.74 })]);
      part(H, ruby, [slab(0.16, 0.06, 0.16, { top: 0.64, z: 0.8 })]);
      for (const [rx, rz, h] of [[-0.35, -0.3, 1.25], [-0.75, -0.4, 0.95]]) {
        const plume = part(H, white, [slab(0.1, 0.34, h * 0.7, { kt: 1.1, top: h }), slab(0.1, 0.38, h * 0.35, { k: 0.5, kt: 0.2, top: h * 0.34 })]);
        plume.position.set(0.74, 0.5, 0.05);
        plume.rotation.set(rx, 0, rz);
      }
      champ.skinTicks.push((dt, t) => { braid.rotation.x = 0.1 + (champ.isMoving ? Math.sin(champ.runCycle * 2) * 0.2 + 0.3 : Math.sin(t * 1.6) * 0.05); });

      // Giáp ngực vàng đồng khắc huy hiệu Oriaris
      part(chest, bronze, [slab(1.06, 0.3, 0.6, { k: 0.8, top: 0.42, z: 0.08 }), slab(0.84, 0.26, 0.42, { k: 0.72, top: -0.16, z: 0.05 })]);
      part(chest, gold, [slab(1.1, 0.34, 0.07, { top: 0.44, z: 0.08 }), slab(0.88, 0.32, 0.07, { top: -0.14, z: 0.07 })]);
      addOriarisCrest(champ, chest, 0.16, 0.27, 0.42);
      // Giáp vai trái nhiều lớp phủ ngoài giáp lá; ngọc đỏ ở tay nắm cung
      part(champ.leftShoulder, bronze, [slab(0.5, 0.66, 0.2, { k: 1.35, kt: 1.15, top: 0.44, x: -0.08 }), slab(0.6, 0.68, 0.2, { k: 1.2, kt: 1.1, top: 0.2, x: -0.14 })]);
      part(champ.leftShoulder, gold, [slab(0.74, 0.78, 0.06, { top: 0.02, x: -0.14 })]);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), ruby);
      gem.position.set(0, 0, 0.14);
      champ.bowPivot.add(gem);

      // Cờ Oriaris sau lưng: xoè ngang, huy hiệu 2 mặt, phấp phới
      const pole = new THREE.Group();
      pole.position.set(-0.42, -0.2, -0.72);
      pole.rotation.z = 0.15;
      T.add(pole);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 6), wood);
      shaft.position.y = 2.3;
      pole.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 4), gold);
      tip.position.y = 4.8;
      pole.add(tip);
      const flag = new THREE.Group();
      flag.position.y = 4.45;
      pole.add(flag);
      box(flag, cloth, 1.9, 1.3, 0.06, -0.98, -0.65, 0);
      box(flag, gold, 1.94, 0.12, 0.08, -0.98, -0.02, 0);
      box(flag, gold, 1.94, 0.12, 0.08, -0.98, -1.28, 0);
      box(flag, gold, 0.12, 1.3, 0.08, -1.93, -0.65, 0);
      for (const ry of [0, Math.PI]) {
        const face = new THREE.Group();
        face.position.set(-0.98, -0.65, 0);
        face.rotation.y = ry;
        flag.add(face);
        addOriarisCrest(champ, face, 0, 0.05, 0.8);
      }
      champ.skinTicks.push((dt, t) => {
        flag.rotation.y = Math.sin(t * 2.6) * 0.3 + (champ.isMoving ? 0.35 : 0);
        flag.rotation.z = Math.sin(t * 3.7) * 0.04;
      });
      // Mũi tên: lông đuôi vàng + lá cờ nhỏ trên thân tên
      if (champ.arrowMats) {
        champ.arrowMats.fletch.color.setHex(GOLD);
        const flagGeo = new THREE.BoxGeometry(0.03, 0.3, 0.46);
        flagGeo.translate(0, 0.2, -0.45);
        flagGeo.userData.shared = true;
        const flagMat = new THREE.MeshBasicMaterial({ color: 0xc8862e });
        flagMat.userData.shared = true;
        champ.arrowExtra = (g) => g.add(new THREE.Mesh(flagGeo, flagMat));
      }
    }
  },

  // Cửa hàng Ngục (40 Linh Hồn Ấn): skin phản diện - VUA ĐEN của xứ quỷ trong giấc mơ bàn cờ.
  // Da xám tím, sừng quỷ cong, tóc đen dài ánh tím, vương miện quân vua đen có thập tự; giáp đen gai nhọn,
  // biểu tượng quân vua phát sáng tím trên ngực, móng pha lê tím, áo choàng rách tả tơi;
  // 7 QUÂN HẬU ĐEN (7 vị vua bị lừa) bay vòng quanh người; xích lủng lẳng cổ tay; khí quỷ toả ra.
  'vampire-vocalt': {
    id: 'vampire-vocalt', champ: 'vampire', name: 'Vua Đen Vocalt', tier: 2, tags: ['event'],
    desc: '"The emperor will come…" Vua đen trong giấc mơ bàn cờ. 7 quân hậu đen - 7 vị vua bị lừa - xoay quanh hắn.',
    source: 'Cửa hàng Ngục: 40 Linh Hồn Ấn',
    palette: { torso: 0x140c1c, legs: 0x0b0710, accent: 0xa64dff, accentEmissive: 0x3a0a66, lining: 0x2c1048, skin: 0xe4dcec },
    build(champ) {
      stripGear(champ);
      const armor = stdMat(champ, 0x1c1624, { metalness: 0.55, roughness: 0.3 });
      const black = stdMat(champ, 0x0c0910, { metalness: 0.4, roughness: 0.25 });
      const horn = stdMat(champ, 0x1a1420, { roughness: 0.4 });
      const hair = stdMat(champ, 0x120c18, { roughness: 0.35, metalness: 0.2 });
      const streak = stdMat(champ, 0x6a2cb0, { emissive: 0x3a0a66, emissiveIntensity: 0.6 });
      const gem = stdMat(champ, 0xb35cff, { emissive: 0x8a2cff, emissiveIntensity: 1.1 });
      const iron = stdMat(champ, 0x2a2530, { metalness: 0.6, roughness: 0.4 });
      const H = champ.head, T = champ.torso;
      // Mặt (làm lại: bản trước "xấu quá"): da trắng tái, MẶT NẠ ĐEN nửa trên có 2 cánh vểnh lên, khe mắt tím rực xếch
      // (sáng dần theo tầng Huyết Khát), ngọc tím giữa trán, viền tím; nửa dưới: môi tím sẫm nhếch mép, 1 nanh nhỏ, vân quỷ trên má.
      const mask = stdMat(champ, 0x0d0a12, { metalness: 0.5, roughness: 0.25 });
      const eyeGlow = stdMat(champ, 0xf0d0ff, { emissive: 0xb35cff, emissiveIntensity: 1.4 });
      const lip = stdMat(champ, 0x3a1446, { roughness: 0.5 });
      const fang = stdMat(champ, 0xf4f0f4, { roughness: 0.5 });
      champ.eyeMat = eyeGlow;
      box(H, mask, 1.3, 0.68, 0.08, 0, 0.2, 0.65);
      box(H, streak, 1.32, 0.05, 0.09, 0, -0.14, 0.655);
      for (const s of [-1, 1]) {
        const wing = box(H, mask, 0.42, 0.28, 0.08, s * 0.6, 0.46, 0.62);
        wing.rotation.z = s * -0.55;
        const e = box(H, eyeGlow, 0.34, 0.08, 0.04, s * 0.28, 0.13, 0.7);
        e.rotation.z = s * 0.22;
        const vein = box(H, streak, 0.04, 0.24, 0.02, s * 0.42, -0.28, 0.645);
        vein.rotation.z = s * 0.35;
      }
      const jewel = box(H, gem, 0.14, 0.14, 0.05, 0, 0.38, 0.7);
      jewel.rotation.z = Math.PI / 4;
      const smirk = box(H, lip, 0.32, 0.05, 0.03, 0.06, -0.33, 0.645);
      smirk.rotation.z = -0.15;
      box(H, fang, 0.05, 0.09, 0.03, -0.07, -0.39, 0.645);
      // Quầng Huyết Cuồng & khiên bất tử đổi sang tím quỷ
      champ.aura?.material.color.setHex(0x9a3cff);
      champ.shell?.material.color.setHex(0xc080ff);

      // Tóc đen dài rủ sau lưng, vệt tím
      box(H, hair, 1.38, 0.3, 1.38, 0, 0.72, 0);
      box(H, hair, 1.38, 2.2, 0.3, 0, -0.4, -0.6);
      for (const s of [-1, 1]) {
        box(H, hair, 0.16, 1.6, 1.0, s * 0.62, -0.1, -0.1);
        box(H, streak, 0.17, 1.2, 0.12, s * 0.62, -0.2, 0.35);
      }
      const peak = box(H, hair, 0.34, 0.34, 0.1, 0, 0.55, 0.62);
      peak.rotation.z = Math.PI / 4;
      // Sừng quỷ cong (3 đốt) 2 bên, chóp tím
      for (const s of [-1, 1]) {
        let px = s * 0.62, py = 0.55, pz = 0;
        for (let i = 0; i < 3; i++) {
          const c = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * 0.05, 0.55, 6), i === 2 ? gem : horn);
          const ang = s * (-0.9 + i * 0.55);
          c.position.set(px, py, pz);
          c.rotation.set(-0.3 - i * 0.2, 0, ang);
          H.add(c);
          px += -Math.sin(ang) * 0.42; py += Math.cos(ang) * 0.42; pz -= 0.12;
        }
      }
      // Vương miện quân vua đen
      box(H, black, 1.5, 0.24, 1.5, 0, 0.86, 0);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.5, 8), black);
      top.position.y = 1.2;
      H.add(top);
      box(H, black, 0.16, 0.7, 0.16, 0, 1.75, 0);
      box(H, black, 0.55, 0.16, 0.16, 0, 1.82, 0);
      box(H, gem, 0.2, 0.2, 0.08, 0, 0.86, 0.76);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const g = box(H, gem, 0.1, 0.1, 0.1, Math.sin(a) * 0.6, 1.36, Math.cos(a) * 0.6);
        g.rotation.set(Math.PI / 4, a, Math.PI / 4);
      }

      // Giáp đen + biểu tượng quân vua (thập tự) phát sáng tím trên ngực, vân nứt tím
      box(T, armor, 2.12, 2.04, 1.12, 0, 0, 0, true);
      box(T, gem, 0.16, 0.85, 0.05, 0, 0.3, 0.58);
      box(T, gem, 0.6, 0.16, 0.05, 0, 0.45, 0.58);
      for (const [x, y, r] of [[-0.6, -0.3, 0.6], [0.65, 0.1, -0.5], [-0.4, 0.6, -0.3]]) {
        const c = box(T, streak, 0.05, 0.5, 0.04, x, y, 0.57);
        c.rotation.z = r;
      }
      box(T, black, 2.14, 0.24, 1.14, 0, -0.82, 0);
      box(T, gem, 0.3, 0.3, 0.06, 0, -0.82, 0.59);
      // Váy giáp đen dài tới gối
      const fauld = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.4, 1.3, 8), black);
      fauld.position.y = -1.6;
      T.add(fauld);
      // Giáp vai gai nhọn
      for (const [sh, s] of [[champ.leftShoulder, -1], [champ.rightShoulder, 1]]) {
        box(sh, armor, 1.45, 0.45, 1.4, s * 0.05, 0.18, 0, true);
        box(sh, gem, 1.47, 0.06, 1.42, s * 0.05, -0.02, 0);
        for (const [x, z, h] of [[0, 0, 0.9], [0.35, -0.35, 0.6], [-0.35, -0.35, 0.6]]) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, h, 5), black);
          sp.position.set(s * (0.3 + x * 0.5), 0.4 + h / 2, z);
          sp.rotation.z = -s * 0.5;
          sh.add(sp);
        }
      }
      // Găng đen + móng pha lê tím dài
      for (const arm of [champ.leftArm, champ.rightArm]) {
        box(arm, armor, 1.12, 0.8, 1.12, 0, -0.55, 0);
        for (const x of [-0.3, 0, 0.3]) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.7, 4), gem);
          claw.position.set(x, -1.25, 0.35);
          claw.rotation.x = Math.PI - 0.5;
          arm.add(claw);
        }
        const hang = addChain(arm, iron, V(0, -0.7, 0.6), V(0, -2.1, 0.8), 0.85);
        const ph = arm === champ.leftArm ? 0 : 1.5;
        champ.skinTicks.push((dt, t) => { hang.rotation.x = Math.sin(t * 2 + ph) * 0.1; });
      }
      // Ủng giáp đen
      for (const shin of [champ.leftShin, champ.rightShin]) {
        box(shin, armor, 1.1, 0.9, 1.1, 0, -0.1, 0);
        box(shin, armor, 1.04, 0.22, 0.45, 0, -0.42, 0.64);
        box(shin, gem, 1.12, 0.05, 1.12, 0, 0.32, 0);
      }
      // Áo choàng đen rách tả tơi, dài, lót tím
      const cape = addCape(champ, 0x0d0a12, 0x6a2cb0);
      cape.scale.y = 1.2;
      for (let i = 0; i < 7; i++) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 3), black);
        shard.position.set(-0.95 + i * 0.32, -3.7 - (i % 2) * 0.2, 0);
        shard.rotation.z = Math.PI;
        cape.add(shard);
      }
      // 7 quân hậu đen bay vòng quanh (7 vị vua bị quỷ lừa)
      const ring = new THREE.Group();
      ring.position.y = 3.2;
      champ.root.add(ring);
      const queens = [];
      for (let i = 0; i < 7; i++) {
        const q = makeChessQueen(champ, black, gem);
        const a = (i / 7) * Math.PI * 2;
        q.position.set(Math.sin(a) * 2.5, 0, Math.cos(a) * 2.5);
        ring.add(q);
        queens.push(q);
      }
      champ.skinTicks.push((dt, t) => {
        ring.visible = !champ.isDead;
        ring.rotation.y += dt * 0.6;
        queens.forEach((q, i) => { q.position.y = Math.sin(t * 2 + i) * 0.25; q.rotation.y = -ring.rotation.y; });
      });
    },
    aura: 0x8a3cff,
    auraOut: true,
    fx: 'vocalt'           // chiêu có hiệu ứng riêng (vampire.js: sàn cờ, quân hậu, xích, cổng hư không)
  },

  // Cửa hàng Ngục (30 Linh Hồn Ấn): sứ giả của quỷ - mũ trùm nhọn, mặt nạ sứ trắng mắt đỏ có lỗ khoá,
  // áo khoác dài đen viền đỏ, khăn đỏ dài bay, ổ khoá to & chùm chìa khoá ở thắt lưng, xích chéo người.
  // Phi tiêu = 2 mắt xích lồng nhau, Ảnh Ấn thành ổ khoá đỏ. Trăng Tròn: áo đổi tím nhạt.
  'shadow-envoy': {
    id: 'shadow-envoy', champ: 'shadow', name: 'Sứ Giả Vocalt', tier: 3, tags: ['event'],
    desc: 'Kẻ mang xiềng xích của quỷ đi khắp thế gian, mặt nạ sứ có lỗ khoá. Ai trúng đủ 3 ổ khoá sẽ bị xích siết lại.',
    source: 'Cửa hàng Ngục: 30 Linh Hồn Ấn',
    palette: { torso: 0x1d1426, legs: 0x0f0a14, hood: 0x150e1c, skin: 0x1a1220, accent: 0xd02a4a, accentEmissive: 0x4a0612 },
    block: { coat: true, noStar: true, full: { torso: 0xebe3f5, legs: 0xd2c8e0, hood: 0xf4eefb } }, // thân ghép khối (shadow.js)
    build(champ) {
      stripGear(champ);
      // Thân, áo khoác dài, khăn đỏ 2 đuôi: thân ghép khối của Selyx đã dựng theo bảng màu & block ở trên
      const hood = stdMat(champ, 0x150e1c, { roughness: 0.75 });
      const porcelain = stdMat(champ, 0xeee8f0, { roughness: 0.25 });
      const eye = stdMat(champ, 0xff2a4a, { emissive: 0xff0030, emissiveIntensity: 1.2 });
      const iron = stdMat(champ, 0x5a5264, { metalness: 0.5, roughness: 0.35 });
      const brass = stdMat(champ, 0xc89a40, { metalness: 0.4, roughness: 0.35 });
      const H = champ.head, T = champ.torso, chest = champ.blockBody.chest;
      const at = (o, x, y, z, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); return o; };
      useBulk({ x: 1, z: 1 });

      // Mũ trùm chóp nhọn dài ngả ra sau
      part(H, hood, [
        slab(1.1, 1.2, 0.36, { k: 1.38, kt: 1.32, top: 0.9, z: -0.02 }),
        slab(1.54, 0.4, 1.5, { k: 0.82, top: 0.6, z: -0.6 }),
        ...[-1, 1].map((s) => slab(0.22, 1.5, 1.45, { kt: 0.72, top: 0.6, x: s * 0.7, z: 0.04 }))
      ]);
      at(part(H, hood, [slab(1.54, 0.3, 0.26, { k: 0.96, top: 0.13 })]), 0, 0.64, 0.7, -0.3);
      at(part(H, hood, [slab(0.12, 0.12, 1.7, { k: 8.5, kt: 8, top: 1.65 })]), 0, 0.6, -0.25, -0.85);
      // Mặt nạ sứ trắng thon về cằm: khe mắt đỏ xếch, lỗ khoá giữa, vết nứt
      part(H, porcelain, [slab(1.2, 0.2, 0.62, { top: 0.56, z: 0.66 }), slab(1.2, 0.2, 0.62, { k: 0.5, kt: 0.8, top: -0.06, z: 0.66 })]);
      for (const s of [-1, 1]) at(part(H, eye, [slab(0.36, 0.06, 0.08, { k: 0.8, top: 0.04 })]), s * 0.3, 0.16, 0.76, 0, s * 0.28);
      const kh = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), eye);
      kh.position.set(0, -0.14, 0.775);
      H.add(kh);
      part(H, eye, [slab(0.05, 0.04, 0.2, { k: 2, top: -0.18, z: 0.755 })]);
      at(part(H, stdMat(champ, 0x6a6070), [slab(0.03, 0.03, 0.4, { top: 0.2 })]), -0.36, 0.36, 0.755, 0, 0.4);

      // Xích chéo trước ngực, ổ khoá đồng to ở đai, chùm chìa khoá bên hông
      addChain(chest, iron, V(-0.62, 0.55, 0.2), V(0.5, -0.72, 0.12), 0.8);
      part(T, brass, [slab(0.56, 0.2, 0.46, { k: 0.9, top: 0.14, z: 0.56 })]);
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 16, Math.PI), iron);
      shackle.position.set(0, 0.14, 0.56);
      T.add(shackle);
      part(T, eye, [slab(0.07, 0.04, 0.2, { k: 1.8, top: 0.02, z: 0.67 })]);
      const keyRing = new THREE.Group();
      keyRing.position.set(0.74, -0.2, 0.3);
      T.add(keyRing);
      keyRing.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 16), brass));
      for (const r of [-0.3, 0.1, 0.45]) at(part(keyRing, brass, [slab(0.05, 0.05, 0.5, { top: -0.1 }), slab(0.16, 0.05, 0.06, { top: -0.5, x: 0.07 })]), 0, 0, 0, 0, r);
      // Chìa khoá ngục khổng lồ vác chéo sau lưng (thay đại phi tiêu)
      const key = new THREE.Group();
      at(key, 0.1, 0.75, -0.64, -0.14, -0.6);
      T.add(key);
      part(key, brass, [
        slab(0.15, 0.13, 2.1, { top: 0.75 }), slab(0.32, 0.2, 0.12, { top: 0.72 }), slab(0.26, 0.18, 0.08, { top: 0.48 }),
        slab(0.5, 0.11, 0.16, { top: -0.85, x: 0.26 }), slab(0.36, 0.11, 0.16, { top: -1.12, x: 0.2 })
      ]);
      part(key, brass, Array.from({ length: 8 }, (_, n) => slab(0.3, 0.13, 0.12, { top: 0.41 }).rotateZ((n * Math.PI) / 4))).position.y = 1.05;
      part(key, eye, [slab(0.2, 0.09, 0.2, { top: 0.1 }).rotateZ(Math.PI / 4)]).position.y = 1.05;
      // Lỗ khoá trên giáp vai trái
      part(champ.leftShoulder, eye, [slab(0.07, 0.05, 0.16, { k: 1.8, top: 0.3, x: -0.1, z: 0.34 })]);

      // Phi tiêu mắt xích, Ảnh Ấn ổ khoá
      champ.shotGeo = ENVOY_SHOT;
      champ.markGeo = LOCK_GEO;
      champ.markColor = 0xff3a5a;
      champ.handStar.geometry = champ.frontStar.geometry = ENVOY_SHOT;
      champ.starMats.dark.color.setHex(0xff3a5a);
      champ.starMats.full.color.setHex(0xf0e2ff);
      champ.outfit.push({ mat: hood, dark: 0x150e1c, full: 0xf4eefb }); // Trăng Tròn: mũ trùm cũng đổi tím nhạt
      champ.applyFormLook?.();
    }
  },

  // Cửa hàng (1500 Ruby, 10/12/2026): kỳ giông khoác HUYẾT GIÁP - giáp sắt đen nhiều lớp như vảy chồng,
  // mũ giáp đầu kỳ giông có khe mắt đỏ, mang thành gai sắt đầu than hồng, áo choàng ngắn rách.
  // Hoá rồng: giáp nứt toác, lộ dung nham bên trong. Hiệu ứng chiêu: than hồng + sắt, mực -> mảnh giáp vụn, tia lửa.
  // Giữ nguyên dáng kỳ giông (đầu bè, mang, đuôi) để nhìn vẫn biết là Hắc Giông.
  'axolotl-ironblood': {
    id: 'axolotl-ironblood', champ: 'axolotl', name: 'Huyết Giáp Cuồng Long', tier: 2, added: '2026-12-10',
    desc: 'Lớp giáp rèn từ sắt đen dưới đáy hồ máu. Khi cơn cuồng nộ trỗi dậy, giáp nứt toác và dung nham trào ra.',
    source: 'Mua bằng 1500 Ruby',
    price: 1500,
    palette: { torso: 0x1a191e, legs: 0x111014, skin: 0x1f1e25, accent: 0x5a1a10 },
    fxColors: { blood: 0xff5a1f, ink: 0x18171d, gloss: 0x3a3a46, edge: 0x4a1606, shards: true, spark: 0xffc65a },
    build(champ) {
      // Kim loại vừa phải (quá bóng thì tối đen, không thấy lớp vảy)
      const armor = stdMat(champ, 0x6a6674, { metalness: 0.4, roughness: 0.35 });
      const dark = stdMat(champ, 0x2e2c36, { metalness: 0.35, roughness: 0.45 });
      const ember = stdMat(champ, 0xff5a1f, { emissive: 0xff3a0a, emissiveIntensity: 0.9 });
      const lava = stdMat(champ, 0xff8a2a, { emissive: 0xff5a10, emissiveIntensity: 1.6 });
      const H = champ.head, T = champ.torso;
      champ.skinTicks ??= [];
      const cone = (parent, mat, r, h, x, y, z, rx = 0, rz = 0) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
        c.position.set(x, y, z);
        c.rotation.set(rx, 0, rz);
        parent.add(c);
        return c;
      };
      // Phần chỉ hiện khi hoá rồng (axolotl.js bật / tắt cùng sừng, gai lưng)
      const dragonOnly = (o) => { o.visible = false; champ.dragonParts?.push(o); return o; };

      // Mắt đỏ thẫm xuyên khe mũ; gân rồng thành dung nham
      champ.eyeMat?.color.setHex(0xff3020);
      champ.eyeMat?.emissive.setHex(0xff1a08);
      champ.veinMat?.color.setHex(0xff8a2a);
      champ.veinMat?.emissive.setHex(0xff5a10);

      // ----- MŨ GIÁP ĐẦU KỲ GIÔNG (đầu bè 1.75 x 0.95 x 1.45) -----
      box(H, armor, 1.9, 0.22, 1.6, 0, 0.5, 0, true);              // tấm đỉnh
      box(H, dark, 1.9, 0.22, 0.12, 0, 0.38, 0.8);                 // gờ trán (trên khe mắt)
      box(H, armor, 1.86, 0.4, 0.12, 0, -0.25, 0.8);               // che mõm (dưới khe mắt)
      for (const s of [-1, 1]) {
        const brow = box(H, dark, 0.55, 0.09, 0.1, s * 0.6, 0.27, 0.87);
        brow.rotation.z = s * 0.3;                                 // mày giáp xếch xuống -> dữ
        box(H, armor, 0.12, 0.7, 0.7, s * 0.95, 0.02, 0.42);       // má giáp
        for (let i = 0; i < 3; i++) box(H, dark, 0.3, 0.05, 0.13, s * (0.25 + i * 0.25), -0.3, 0.86); // khe thở
      }
      box(H, ember, 1.6, 0.03, 0.05, 0, -0.06, 0.865);             // viền than hồng mép dưới khe mắt
      // Mào gai sống đầu
      for (let i = 0; i < 4; i++) cone(H, i === 0 ? ember : dark, 0.13, 0.55 - i * 0.06, 0, 0.78, 0.5 - i * 0.36, -0.5);

      // ----- MANG -> GAI SẮT đầu than hồng -----
      for (const g of champ.gills ?? []) {
        g.children.forEach((m, i) => { if (i === 0) m.material = armor; else m.visible = false; });
        cone(g, armor, 0.12, 0.55, 0, 1.05, 0);
        cone(g, ember, 0.06, 0.22, 0, 1.36, 0);
      }

      // ----- THÂN: vảy giáp chồng lớp + đường nứt than hồng -----
      for (let r = 0; r < 4; r++) {
        const y = 0.72 - r * 0.48;
        const sc = box(T, r % 2 ? dark : armor, 1.85 - r * 0.1, 0.55, 0.12, 0, y, 0.58, true);
        sc.rotation.x = -0.2;                                      // mép dưới chìa ra như vảy
        if (r) box(T, ember, 1.5 - r * 0.1, 0.035, 0.05, 0, y + 0.25, 0.62);
      }
      for (let r = 0; r < 3; r++) {
        const bp = box(T, r % 2 ? dark : armor, 1.6, 0.5, 0.12, 0, 0.72 - r * 0.45, -0.58);
        bp.rotation.x = 0.2;
      }
      box(T, dark, 2.12, 0.26, 1.12, 0, -0.85, 0);                 // đai lưng
      box(T, ember, 0.34, 0.2, 0.06, 0, -0.85, 0.58);              // khoá đai than hồng
      // Dung nham lộ ra khi hoá rồng (các vết nứt lớn trên ngực, lưng)
      for (const [x, y, r, z] of [[-0.5, 0.45, 0.5, 0.66], [0.45, -0.1, -0.6, 0.66], [-0.2, -0.5, 0.2, 0.66], [0.3, 0.5, -0.4, -0.66], [-0.35, 0, 0.6, -0.66]]) {
        const c = box(T, lava, 0.09, 0.75, 0.05, x, y, z);
        c.rotation.z = r;
        dragonOnly(c);
      }

      // ----- VAI, TAY, CHÂN -----
      for (const [sh, s] of [[champ.leftShoulder, -1], [champ.rightShoulder, 1]]) {
        box(sh, armor, 1.42, 0.4, 1.36, s * 0.05, 0.22, 0, true);
        box(sh, dark, 1.28, 0.3, 1.22, s * 0.12, -0.14, 0);
        box(sh, ember, 1.3, 0.035, 1.24, s * 0.12, -0.3, 0);
        cone(sh, dark, 0.15, 0.8, s * 0.35, 0.8, 0, 0, -s * 0.5);
        cone(sh, dark, 0.11, 0.5, s * 0.15, 0.62, -0.4, -0.3, -s * 0.4);
        dragonOnly(box(sh, lava, 0.06, 0.06, 1.38, s * 0.05, 0.05, 0));
      }
      for (const arm of [champ.leftArm, champ.rightArm]) {
        box(arm, armor, 1.12, 0.8, 1.12, 0, -0.55, 0);
        box(arm, dark, 1.16, 0.16, 1.16, 0, -0.2, 0);
        for (const x of [-0.3, 0, 0.3]) cone(arm, dark, 0.07, 0.35, x, -1.05, 0.4, Math.PI - 0.5);
        dragonOnly(box(arm, lava, 1.14, 0.05, 1.14, 0, -0.42, 0));
      }
      for (const shin of [champ.leftShin, champ.rightShin]) {
        box(shin, armor, 1.12, 0.95, 1.12, 0, -0.08, 0);
        box(shin, dark, 0.55, 0.35, 0.2, 0, 0.32, 0.6);            // ốp gối
        cone(shin, dark, 0.1, 0.35, 0, 0.58, 0.66, -0.4);
        box(shin, ember, 1.14, 0.035, 1.14, 0, 0.36, 0);
      }

      // ----- ĐUÔI: mỗi đốt một tấm giáp + gờ than hồng -----
      (champ.tailSegs ?? []).forEach((seg, i) => {
        const sz = 0.75 - i * 0.12;
        box(seg, i % 2 ? dark : armor, sz + 0.12, 0.14, 0.62, 0, sz / 2 + 0.02, -0.3);
        box(seg, ember, sz + 0.13, 0.03, 0.05, 0, sz / 2 - 0.04, -0.6);
      });

      // ----- ÁO CHOÀNG NGẮN RÁCH (ngắn để không che đuôi) -----
      const cape = addCape(champ, 0x121115, 0x4a0c0a);
      cape.scale.y = 0.42;
      const rag = stdMat(champ, 0x121115, { roughness: 0.8, side: THREE.DoubleSide });
      for (let i = 0; i < 7; i++) cone(cape, rag, 0.17, 0.75, -0.95 + i * 0.32, -3.7 - (i % 2) * 0.35, 0, Math.PI);

      // Than hồng thở nhẹ; hoá rồng: dung nham sáng rực và phập phồng
      champ.skinTicks.push((dt, t) => {
        const rage = champ.isDragon;
        ember.emissiveIntensity = rage ? 1.6 + 0.6 * Math.abs(Math.sin(t * 7)) : 0.7 + 0.25 * Math.sin(t * 2.4);
        lava.emissiveIntensity = 1.5 + 0.8 * Math.abs(Math.sin(t * 6));
      });
    },
    aura: 0xff5a1f,
    auraOut: true
  },

  // ========================================================
  // HÒM ĐẠI TIỆC (sự kiện Đại Tiệc Thiên Tài, 11/12/2026): 4 skin quà sảnh, mỗi hòm chọn 1 (inventory.js)
  // ========================================================

  // Sảnh Leonidas: nữ ca sĩ nhà hát của gia tộc chủ tiệc - mặt nạ vàng nửa mặt cài hoa hồng, tóc đỏ rượu búi cao
  // cài hoa, váy nhung đỏ rượu nhiều tầng viền vàng, cổ áo xếp ly, hoa hồng trên ngực; cung vàng quấn dây hoa hồng,
  // nốt nhạc vàng bay quanh đầu.
  'archer-leonidas': {
    id: 'archer-leonidas', champ: 'archer', name: 'Ca Sĩ Nhà Leonidas', tier: 2, tags: ['event'], added: '2026-12-11',
    desc: 'Giọng ca của nhà hát Leonidas. Đêm khai tiệc, cô hát dưới chiếc mặt nạ vàng, và mũi tên nào cũng mang theo một cánh hồng.',
    source: 'Hòm Đại Tiệc (sự kiện Đại Tiệc Thiên Tài)',
    palette: { torso: 0x7a1230, legs: 0x4a0a1e, skin: 0xf8d6b8, accent: GOLD, accentEmissive: 0x6a4a00 },
    block: { skin: 0xf8d6b8, gown: { velvet: 0x96163c, fold: 0x560a20, silk: 0xfbeeda, lace: 0xfffaf2 }, boot: 0x4a0a1e, glove: 0xfff4f0, metal: 0xf0b83c, wood: 0xf0b83c, tail: 0x5a0c22 }, // thân ghép khối (archer.js)
    // Hiệu ứng chiêu: gió hồng, lá -> cánh hoa hồng, vệt xoáy & mắt xích vàng
    fxColors: { wind: 0xff7aa0, leaves: [0xff2d55, 0xff6a8a, 0xc8103a, 0xffd0dc], arc: 0xffd86a },
    build(champ) {
      stripGear(champ);
      // Thân, đầm dạ hội, găng ren, cung vàng: thân ghép khối của Venya đã dựng theo bảng màu & block ở trên
      const gold = goldMat(champ);
      const velvet = stdMat(champ, 0x9a1a3e, { roughness: 0.85 });
      const hair = stdMat(champ, 0x6a1020, { roughness: 0.55 });
      const lace = stdMat(champ, 0xfff4f0, { roughness: 0.7 });
      const rose = stdMat(champ, 0xff2d55, { emissive: 0x7a0018, emissiveIntensity: 0.45, roughness: 0.5 });
      const leaf = stdMat(champ, 0x2f7a3a, { roughness: 0.8 });
      const hole = stdMat(champ, 0x1a0a10);
      const H = champ.head, T = champ.torso, chest = champ.blockBody.chest;
      useBulk({ x: 1, z: 1 });
      // Hoa hồng: 3 lớp cánh vuông xoay chồng nhau, 2 lá
      const addRose = (parent, x, y, z, s = 1) => {
        const r = new THREE.Group();
        r.position.set(x, y, z);
        r.scale.setScalar(s);
        parent.add(r);
        part(r, rose, [0.36, 0.27, 0.17].map((w, i) => slab(w, w, 0.1, { k: 1.1, kt: 1.1, top: 0.06 + i * 0.07, rot: i * 0.6 }).rotateX(Math.PI / 2)));
        part(r, leaf, [-1, 1].map((sx) => slab(0.14, 0.05, 0.34, { k: 0.2, top: -0.1, z: -0.02 }).rotateZ(sx)));
        return r;
      };
      // Mặt nạ vàng nửa trên mặt: dải che mắt, 2 cánh vểnh ở thái dương, hoa hồng bên phải (không có mặt bên dưới)
      part(H, gold, [slab(1.22, 0.14, 0.36, { k: 0.9, top: 0.34, z: 0.64 }), slab(0.3, 0.16, 0.2, { k: 0.3, top: 0.0, z: 0.65 })]);
      for (const s of [-1, 1]) {
        const wing = part(H, gold, [slab(0.2, 0.08, 0.62, { k: 1.4, top: 0.5 }), slab(0.08, 0.07, 0.2, { k: 2.4, top: 0.68 })]);
        wing.position.set(s * 0.56, 0.2, 0.69);
        wing.rotation.z = -s * 0.75;
        const eye = part(H, hole, [slab(0.3, 0.04, 0.13, { k: 0.7, top: 0.065 })]); // lỗ mắt
        eye.position.set(s * 0.28, 0.17, 0.71);
        eye.rotation.z = s * 0.2;
      }
      addRose(H, 0.64, 0.5, 0.7, 1.1);
      // Tóc đỏ rượu búi cao xếp tầng, 2 lọn dài trước tai, vòng hoa hồng quanh búi
      part(H, hair, [
        slab(1.2, 1.2, 0.34, { k: 1.16, kt: 1.16, top: 0.9 }),
        slab(1.42, 0.36, 1.05, { k: 0.75, top: 0.62, z: -0.56 }),
        ...[-1, 1].flatMap((s) => [slab(0.18, 0.95, 1.0, { k: 0.8, kt: 0.5, top: 0.64, x: s * 0.64, z: -0.05 }), slab(0.18, 0.2, 1.45, { k: 0.3, kt: 0.4, top: 0.6, x: s * 0.64, z: 0.48 })]),
        ...[[0.95, 1.08], [0.82, 1.3], [0.56, 1.5]].flatMap(([w, top], i) => burst(2, w, w, 0.28, { k: 1.08, kt: 1.08, top, z: -0.2, rot: i * 0.3 }))
      ]);
      for (const [x, rz] of [[-0.3, 0.6], [0.3, -0.6]]) {
        const lock = part(H, hair, [slab(0.6, 0.14, 0.5, { k: 0.2, top: 0.1 })]);
        lock.position.set(x, 0.62, 0.64);
        lock.rotation.z = rz;
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.6;
        addRose(H, Math.sin(a) * 0.62, 0.98, -0.2 + Math.cos(a) * 0.62, 0.8).rotation.y = a;
      }
      // Vương miện nhỏ: 5 chóp vàng nạm ngọc đỏ ôm chân búi tóc
      const ruby = stdMat(champ, 0xff2a3a, { emissive: 0xaa0010, emissiveIntensity: 0.8, roughness: 0.2 });
      part(H, gold, [slab(1.2, 0.1, 0.12, { top: 0.96, z: 0.5 }), ...[-2, -1, 0, 1, 2].map((n) => slab(0.05, 0.06, 0.5 - Math.abs(n) * 0.11, { k: 4, top: 1.4 - Math.abs(n) * 0.11, x: n * 0.23, z: 0.5 }))]);
      part(H, ruby, [-2, 0, 2].map((n) => slab(0.12, 0.06, 0.14, { top: 1.04, x: n * 0.23, z: 0.55 })));

      // Áo trễ vai: vai & ngực trên để trần, viền ren vòng quanh, corset đan dây vàng
      champ.leftArm.material = champ.rightArm.material = H.material;
      useBulk({ x: 1, z: 0.8 });
      part(T, H.material, burst(4, 1.3, 0.48, 0.34, { k: 0.9, kt: 0.95, top: 1.52 }));
      part(T, lace, [...burst(8, 1.36, 0.22, 0.12, { k: 1.04, top: 1.28 }), ...burst(8, 1.34, 0.16, 0.12, { k: 1.04, top: 1.2, rot: 0.2 })]);
      part(T, gold, burst(4, 1.26, 0.47, 0.05, { top: 1.1 }));
      useBulk({ x: 1, z: 1 });
      part(chest, gold, [0.0, -0.2, -0.4, -0.6].flatMap((y, n) => [-1, 1].map((s) => slab(0.36 - n * 0.04, 0.05, 0.04, { top: 0.02 }).rotateZ(s * 0.5).translate(0, y, 0.13 - n * 0.005))));
      part(chest, gold, [-1, 1].map((s) => slab(0.05, 0.08, 1.0, { top: 0.14 }).rotateZ(-s * 0.1).translate(s * 0.27, 0, 0.1)));
      // Vòng cổ: dải vàng, 3 giọt ngọc đỏ rủ xuống ngực; trâm hoa hồng cài lệch
      part(T, gold, burst(4, 0.52, 0.215, 0.12, { top: 1.8 }));
      part(T, ruby, [-1, 0, 1].map((s) => slab(0.11, 0.07, s ? 0.15 : 0.24, { k: 0.3, top: s ? 1.69 : 1.67, x: s * 0.16, z: 0.27 + (s ? 0 : 0.03) })));
      addRose(chest, -0.4, 0.2, 0.14, 0.9);
      // Cổ quạt ren dựng sau gáy, gân vàng
      for (let n = -3; n <= 3; n++) {
        const rib = new THREE.Group();
        rib.position.set(n * 0.14, 1.46, -0.36 + Math.abs(n) * 0.06);
        rib.rotation.set(-0.42, -n * 0.2, -n * 0.24);
        T.add(rib);
        const h = 1.0 - Math.abs(n) * 0.09;
        part(rib, lace, [slab(0.44, 0.05, h, { k: 0.42, top: h })]);
        part(rib, gold, [slab(0.04, 0.09, h, { top: h + 0.02 }), slab(0.12, 0.1, 0.12, { k: 0.4, top: h + 0.1 })]);
      }
      // Tay phồng trễ vai, bèo ren, găng trắng dài quá khuỷu
      for (const sh of [champ.leftShoulder, champ.rightShoulder]) {
        part(sh, velvet, [...burst(4, 0.6, 0.25, 0.2, { k: 1.3, kt: 1.3, top: 0.02 }), ...burst(4, 0.78, 0.325, 0.22, { k: 0.72, kt: 0.72, top: -0.17 })]);
        part(sh, gold, burst(4, 0.6, 0.25, 0.06, { top: -0.36 }));
        part(sh, lace, [...burst(4, 0.52, 0.15, 0.14, { k: 1.3, kt: 1.3, top: -0.4 }), ...burst(4, 0.38, 0.16, 0.42, { k: 0.95, kt: 0.95, top: -0.62 })]);
      }
      // Hoa hồng cài quanh eo váy
      for (const a of [-1.15, 1.15, -2.1, 2.1]) addRose(champ.skirtTiers[0], Math.sin(a) * 0.76, -0.36, Math.cos(a) * 0.7, 0.75).rotation.y = a;
      // Cung quấn hoa hồng
      addRose(champ.bowPivot, 0, 0.36, 0.16, 0.9);
      addRose(champ.bowPivot, 0, -0.36, 0.16, 0.7);
      // 2 nốt nhạc vàng bay vòng quanh đầu
      const notes = new THREE.Group();
      notes.position.y = 0.6;
      H.add(notes);
      for (let i = 0; i < 2; i++) {
        const n = new THREE.Group();
        const a = i * Math.PI;
        n.position.set(Math.sin(a) * 1.25, 0, Math.cos(a) * 1.25);
        box(n, gold, 0.26, 0.2, 0.08, 0, 0, 0);
        box(n, gold, 0.06, 0.6, 0.06, 0.11, 0.3, 0);
        box(n, gold, 0.22, 0.08, 0.06, 0.2, 0.56, 0);
        notes.add(n);
      }
      champ.skinTicks.push((dt, t) => { notes.rotation.y = t * 1.2; notes.position.y = 0.6 + Math.sin(t * 2.2) * 0.12; });
      // Mũi tên: lông đuôi hồng
      champ.arrowMats?.fletch.color.setHex(0xff2d55);
    },
    aura: 0xff5a8a
  },

  // Sảnh Abihinho: vệ sĩ sòng bài của gia tộc tài phiệt - comple đen, gi-lê vàng, sơ mi trắng, cà vạt đỏ,
  // tóc đen vuốt keo một vệt vàng, kính đen, tai nghe dây xoắn, dây chuyền vàng, huy hiệu phỉnh sòng bài trên ngực,
  // nắm đấm đeo nhẫn đấm vàng (vẫn bốc lửa theo nhiệt).
  'flame-abihinho': {
    id: 'flame-abihinho', champ: 'flame', name: 'Vệ Sĩ Sòng Bài Abihinho', tier: 2, tags: ['event'], added: '2026-12-11',
    desc: 'Đứng gác bàn cược lớn nhất thế kỷ. Kính đen không bao giờ tháo, và chưa ai thắng được ván nào với nắm đấm vàng của anh.',
    source: 'Hòm Đại Tiệc (sự kiện Đại Tiệc Thiên Tài)',
    palette: { torso: 0x16161c, legs: 0x16161c, accent: GOLD, accentEmissive: 0x6a4a00 },
    // Hiệu ứng chiêu: lửa vàng kim, tàn lửa đỏ như phỉnh sòng bài; Viêm Long Quyền thành rồng vàng vảy đen mắt đỏ;
    // Xả Nhiệt thành JACKPOT: tia vàng bắn lên trời, phỉnh & đồng vàng rơi khắp vùng nổ (flame.js spawnJackpot)
    fxColors: { jackpot: true, fire: 0xffb627, hot: 0xfff0a8, ember: 0xff2a44, dragon: { hot: 0xffe27a, fire: 0xd8a020, dark: 0x1c1c24, eye: 0xff2a3a } },
    build(champ) {
      stripGear(champ, champ.fistGlows ?? []);
      const gold = goldMat(champ);
      const suit = stdMat(champ, 0x1c1c24, { roughness: 0.6 });
      const lapel = stdMat(champ, 0x0e0e12, { roughness: 0.4 });
      const shirt = stdMat(champ, 0xf6f6f8, { roughness: 0.6 });
      const tie = stdMat(champ, 0xc0182a, { roughness: 0.5 });
      const vest = stdMat(champ, 0xc89a2a, { roughness: 0.45, metalness: 0.25 });
      const hair = stdMat(champ, 0x121214, { roughness: 0.3, metalness: 0.2 });
      const glass = stdMat(champ, 0x0a0a0e, { roughness: 0.1, metalness: 0.6 });
      const shoe = stdMat(champ, 0x0a0a0c, { roughness: 0.25, metalness: 0.3 });
      const H = champ.head, T = champ.torso;
      addFace(champ, H, { eye: 0x1a0a04, brow: 0x121214, mouth: 0x5a1a10, mood: 'fierce' });
      // Kính đen bản to che mắt + gọng vàng
      box(H, glass, 1.1, 0.24, 0.06, 0, 0.14, 0.67);
      box(H, gold, 1.14, 0.04, 0.07, 0, 0.27, 0.67);
      for (const s of [-1, 1]) box(H, glass, 0.06, 0.06, 0.7, s * 0.6, 0.2, 0.32);
      // Tóc đen vuốt keo bóng ra sau + 1 vệt vàng
      box(H, hair, 1.38, 0.28, 1.38, 0, 0.72, 0);
      box(H, hair, 1.38, 0.8, 0.26, 0, 0.3, -0.58);
      for (const s of [-1, 1]) box(H, hair, 0.12, 0.45, 0.9, s * 0.64, 0.45, -0.15);
      const quiff = box(H, hair, 1.2, 0.3, 0.5, 0, 0.88, 0.35);
      quiff.rotation.x = -0.35;
      box(H, gold, 0.18, 0.31, 1.0, 0.3, 0.88, 0.05);
      // Tai nghe vệ sĩ: nút tai + dây xoắn xuống cổ áo
      box(H, lapel, 0.1, 0.16, 0.12, 0.69, 0.0, 0.1);
      for (let i = 0; i < 5; i++) box(H, lapel, 0.05, 0.08, 0.05, 0.69 + (i % 2) * 0.03, -0.14 - i * 0.1, 0.05 - i * 0.04);
      // Comple: thân áo đen, gi-lê vàng, sơ mi trắng + cà vạt đỏ, ve áo bóng chéo
      box(T, suit, 2.1, 2.05, 1.1, 0, 0, 0, true);
      box(T, vest, 1.0, 1.5, 0.05, 0, 0.1, 0.56);
      box(T, shirt, 0.5, 1.1, 0.06, 0, 0.42, 0.57);
      box(T, tie, 0.2, 0.9, 0.07, 0, 0.42, 0.59);
      box(T, tie, 0.28, 0.18, 0.08, 0, 0.88, 0.6);
      for (const s of [-1, 1]) {
        const l = box(T, lapel, 0.24, 1.2, 0.07, s * 0.42, 0.45, 0.59);
        l.rotation.z = s * 0.32;
      }
      for (const y of [0.1, -0.3]) box(T, gold, 0.1, 0.1, 0.06, 0, y, 0.6); // khuy vàng
      // Huy hiệu phỉnh sòng bài (đỏ viền vàng) trên ngực trái + dây chuyền vàng
      const chip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), tie);
      chip.rotation.x = Math.PI / 2;
      chip.position.set(-0.68, 0.55, 0.6);
      T.add(chip);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12), gold);
      ring.position.set(-0.68, 0.55, 0.64);
      T.add(ring);
      wrapChain(champ, gold, 0.95, 0.55);
      // Tay áo comple, cổ tay sơ mi trắng, khuy măng-sét vàng
      for (const arm of [champ.leftArm, champ.rightArm]) {
        box(arm, suit, 1.08, 1.6, 1.08, 0, 0.15, 0);
        box(arm, shirt, 1.1, 0.16, 1.1, 0, -0.68, 0);
        box(arm, gold, 0.14, 0.14, 0.06, 0, -0.68, 0.57);
        // Nhẫn đấm vàng quanh đốt tay
        box(arm, gold, 1.14, 0.2, 1.14, 0, -1.12, 0);
        for (const x of [-0.3, 0, 0.3]) box(arm, gold, 0.2, 0.26, 0.14, x, -1.12, 0.6);
      }
      for (const sh of [champ.leftShoulder, champ.rightShoulder]) box(sh, suit, 1.22, 0.3, 1.18, 0, 0.12, 0, true);
      // Quần âu đen ly thẳng + giày da bóng
      for (const shin of [champ.leftShin, champ.rightShin]) {
        box(shin, suit, 1.06, 0.8, 1.06, 0, 0, 0);
        box(shin, shoe, 1.08, 0.24, 1.3, 0, -0.42, 0.12);
      }
    },
    aura: 0xffc83d
  },

  // Sảnh Oriaris: cận vệ trong lễ ban danh - quân phục lễ trắng ngà, cầu vai vàng tua rua, dải băng nâu chéo ngực,
  // hàng khuy vàng, mũ lễ cao màu nâu gắn huy hiệu tháp, găng trắng; khiên tháp vàng to trên tay trái.
  'brawler-oriaris': {
    id: 'brawler-oriaris', champ: 'brawler', name: 'Cận Vệ Oriaris', tier: 2, tags: ['event'], added: '2026-12-11',
    desc: 'Đứng cạnh chiếc nôi trong lễ ban danh. "One world. One throne. One name." Khiên tháp vàng chưa từng lùi một bước.',
    source: 'Hòm Đại Tiệc (sự kiện Đại Tiệc Thiên Tài)',
    palette: { torso: 0xf2ead8, legs: 0x3a2618, skin: 0xf0c49a, accent: GOLD, accentEmissive: 0x6a4a00 },
    block: {
      legs: 0x6b4a34, metal: [0xffd34d, { emissive: 0x8a5a00, emissiveIntensity: 0.5, metalness: 0.35, roughness: 0.3 }],
      glove: [0xf4ecda, { roughness: 0.7 }], sleeve: [0xf4ecda, { roughness: 0.7 }], fist: [0xffffff, { roughness: 0.7 }], plainFist: true,
      belt: [0x3a2618, { roughness: 0.8 }], boot: [0x1a120c, { roughness: 0.3, metalness: 0.25 }]
    },
    // Hiệu ứng chiêu: rãnh nứt & cột đá đầu vàng, vòng chấn động vàng, bóng lướt vàng;
    // chiêu cuối: đầu hổ thành sư tử vàng bờm nâu (màu gia tộc Oriaris), vòm sóng vàng -> trắng ngà
    fxColors: { groove: 0xffc83d, tip: 0xfff0a0, ring: 0xfff0a0, crack: 0xffc83d, ghost: 0xffd86a,
      head: 0xffc83d, muzzle: 0xfff4e0, stripe: 0x6b3e1f, eye: 0xffffff, domes: [0xffb627, 0xffd86a, 0xfff2c8] },
    build(champ) {
      stripGear(champ);
      const gold = goldMat(champ);
      const brown = stdMat(champ, 0x6b3e1f, { roughness: 0.75 });
      const darkBrown = stdMat(champ, 0x3a2618, { roughness: 0.8 });
      const glove = stdMat(champ, 0xffffff, { roughness: 0.7 });
      const boot = stdMat(champ, 0x1a120c, { roughness: 0.3, metalness: 0.25 });
      const H = champ.head, T = champ.torso;
      // Mũ lễ cao màu nâu: thân trụ, vành vàng, lưỡi trai đen, huy hiệu tháp phía trước, chỏm lông trắng
      box(H, darkBrown, 1.4, 0.3, 1.4, 0, 0.66, 0);
      box(H, brown, 1.3, 1.1, 1.3, 0, 1.3, 0, true);
      box(H, gold, 1.34, 0.12, 1.34, 0, 0.82, 0);
      box(H, gold, 1.34, 0.08, 1.34, 0, 1.82, 0);
      box(H, boot, 1.2, 0.08, 0.5, 0, 0.72, 0.85);
      addOriarisCrest(champ, H, 1.3, 0.67, 0.75);
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 5), glove);
      plume.position.set(0, 2.25, 0);
      H.add(plume);
      // Quân phục trắng ngà: cổ đứng vàng, 2 hàng khuy, dải băng nâu chéo ngực & lưng
      useBulk('torso');
      part(T, gold, burst(4, 1.05, 0.44, 0.16, { top: 1.86 }));
      for (const y of [1.5, 1.2, 0.9, 0.6]) for (const x of [-0.15, 0.15]) {
        box(T, gold, 0.1, 0.1, 0.06, x, y, chestZ(y) + 0.02).rotation.x = CHEST_TILT;
      }
      for (const d of [1, -1]) {
        const g = new THREE.Group();
        g.position.set(0, 0.88, d * (chestZ(0.88) + 0.03));
        g.rotation.x = d * CHEST_TILT;
        T.add(g);
        box(g, brown, 0.24, 1.95, 0.05).rotation.z = d * 0.42;
      }
      // Cầu vai vàng có tua rua
      useBulk('arm');
      for (const [sh, s] of [[champ.leftShoulder, -1], [champ.rightShoulder, 1]]) {
        part(sh, gold, Array.from({ length: 5 }, (_, i) => slab(0.07, 0.07, 0.34, { top: 0.2, x: s * 0.43, z: -0.3 + i * 0.15 })));
      }
      // Quần sọc vàng hai bên: một tấm mỏng cắt ngang qua đùi
      useBulk('leg');
      for (const th of [champ.leftThigh, champ.rightThigh]) part(th, gold, [slab(0.67, 0.08, 1.5, { k: 0.74 })]);
      // Khiên tháp vàng trên cẳng tay trái: tấm khiên chữ nhật cao, viền nâu, tháp nâu nổi giữa
      const shield = new THREE.Group();
      shield.position.set(-0.46, -0.5, 0.2);
      shield.rotation.y = -1.1;
      shield.scale.setScalar(0.85);
      champ.blockBody.elbows[0].add(shield);
      box(shield, gold, 1.5, 2.2, 0.14, 0, 0, 0, true);
      box(shield, darkBrown, 1.6, 0.1, 0.16, 0, 1.1, 0);
      box(shield, darkBrown, 1.6, 0.1, 0.16, 0, -1.1, 0);
      for (const x of [-0.78, 0.78]) box(shield, darkBrown, 0.1, 2.3, 0.16, x, 0, 0);
      box(shield, brown, 0.5, 1.1, 0.1, 0, -0.1, 0.1);
      for (const x of [-0.18, 0, 0.18]) box(shield, brown, 0.13, 0.18, 0.1, x, 0.53, 0.1);
      box(shield, darkBrown, 0.18, 0.3, 0.12, 0, -0.45, 0.12); // cổng tháp
    },
    aura: 0xffd86a
  },

  // Sảnh Venkai: vệ sĩ báo đen của gia tộc "man rợ" mà xa hoa - kỳ giông khoác áo lông thú, tai báo đen, mắt ngọc
  // lục bảo, vương miện vàng nhỏ, vòng cổ ngọc lục bảo, xích vàng; đuôi khoanh vằn vàng như đuôi báo.
  // Bậc 2: hiệu ứng chiêu chuyển sang ngọc lục bảo (mực đen ánh xanh, viền lục bảo), hào quang lục bảo.
  'axolotl-venkai': {
    id: 'axolotl-venkai', champ: 'axolotl', name: 'Vệ Sĩ Báo Đen Venkai', tier: 2, tags: ['event'], added: '2026-12-11',
    desc: 'Báo đen đeo vương miện của nhà Venkai. Ngửi thấy mùi lưu huỳnh khi ba gia tộc kia chỉ thấy rượu và hoa.',
    source: 'Hòm Đại Tiệc (sự kiện Đại Tiệc Thiên Tài)',
    palette: { torso: 0x101012, legs: 0x0c0c0e, skin: 0x141416, accent: 0x1a5a3a },
    fxColors: { blood: 0x3fd49a, ink: 0x06140e, gloss: 0x2a5a40, edge: 0x0d4a30, shards: true, spark: 0xffc83d },
    build(champ) {
      const gold = goldMat(champ);
      const fur = stdMat(champ, 0x2a2420, { roughness: 1, flatShading: true });
      const furLight = stdMat(champ, 0x4a4038, { roughness: 1, flatShading: true });
      const black = stdMat(champ, 0x0e0e10, { roughness: 0.5 });
      const emerald = stdMat(champ, 0x2fe39a, { emissive: 0x0a7a4a, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.3 });
      const H = champ.head, T = champ.torso;
      // Ngực + bụng và mang: đỏ sẫm -> lục thẫm
      for (const m of champ.materials) {
        const c = m.color?.getHex?.();
        if (c === 0x5c1420) m.color.setHex(0x0f3326);
        if (c === 0x5a0a18) { m.color.setHex(0x0f3a2a); m.emissive?.setHex(0x05261a); }
      }
      // Tai báo đen trên đầu bè (trong tai lục bảo)
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), black);
        ear.position.set(s * 0.55, 0.62, -0.05);
        ear.rotation.set(-0.15, Math.PI / 4, s * -0.25);
        H.add(ear);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 4), emerald);
        inner.position.set(s * 0.53, 0.6, 0.06);
        inner.rotation.set(-0.15, Math.PI / 4, s * -0.25);
        H.add(inner);
      }
      // Vương miện vàng nhỏ giữa 2 tai + ngọc lục bảo
      box(H, gold, 0.8, 0.14, 0.6, 0, 0.5, 0.1);
      for (const x of [-0.3, 0, 0.3]) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, x === 0 ? 0.42 : 0.3, 4), gold);
        sp.position.set(x, x === 0 ? 0.78 : 0.72, 0.1);
        H.add(sp);
      }
      box(H, emerald, 0.16, 0.16, 0.06, 0, 0.52, 0.41);
      // Ria mép báo
      for (const s of [-1, 1]) for (const k of [0, 1]) { const w = box(H, furLight, 0.5, 0.03, 0.03, s * 0.75, -0.18 - k * 0.1, 0.74); w.rotation.z = s * (0.15 - k * 0.25); }
      // Áo lông thú khoác vai: cổ lông xù nhiều mảng + vạt sau lưng
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const tuft = box(T, i % 2 ? fur : furLight, 0.7, 0.5, 0.5, Math.sin(a) * 1.0, 0.95, Math.cos(a) * 0.6);
        tuft.rotation.set(0.3 * Math.cos(a), a, 0.3);
      }
      box(T, fur, 2.0, 1.6, 0.14, 0, 0.05, -0.62);
      for (const [sh, s] of [[champ.leftShoulder, -1], [champ.rightShoulder, 1]]) {
        box(sh, fur, 1.42, 0.5, 1.4, s * 0.05, 0.2, 0, true);
        box(sh, furLight, 1.3, 0.25, 1.3, s * 0.1, -0.1, 0);
        box(sh, gold, 0.3, 0.3, 0.1, s * 0.1, 0.25, 0.72);
      }
      // Vòng cổ vàng nạm 3 viên lục bảo + xích vàng quấn eo
      box(T, gold, 1.5, 0.12, 0.08, 0, 0.72, 0.6);
      for (const x of [-0.45, 0, 0.45]) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(x === 0 ? 0.2 : 0.14, 0), emerald);
        gem.position.set(x, x === 0 ? 0.45 : 0.55, 0.62);
        T.add(gem);
      }
      wrapChain(champ, gold, -0.85, 0.6);
      // Vòng tay vàng lục bảo; ống chân lông thú
      for (const arm of [champ.leftArm, champ.rightArm]) {
        box(arm, gold, 1.12, 0.16, 1.12, 0, -0.75, 0);
        box(arm, emerald, 0.16, 0.16, 0.06, 0, -0.75, 0.58);
      }
      for (const shin of [champ.leftShin, champ.rightShin]) box(shin, fur, 1.12, 0.35, 1.12, 0, 0.3, 0);
      // Đuôi như đuôi báo: đốt đen, vằn vàng
      (champ.tailSegs ?? []).forEach((seg, i) => {
        const sz = 0.75 - i * 0.12;
        box(seg, i === 4 ? emerald : gold, sz + 0.04, sz + 0.04, 0.1, 0, 0, -0.62);
      });
      // Ngọc lục bảo lấp lánh nhẹ
      champ.skinTicks ??= [];
      champ.skinTicks.push((dt, t) => { emerald.emissiveIntensity = 0.8 + 0.35 * Math.sin(t * 3); });
    },
    aura: 0x3fd49a
  }
};

// Phi tiêu Sứ Giả Vocalt: 2 mắt xích lồng nhau (1 nằm ngang, 1 dựng đứng) - quay quanh trục đứng như phi tiêu
const ENVOY_SHOT = (() => {
  const a = new THREE.TorusGeometry(0.42, 0.12, 6, 16);
  a.scale(1.35, 1, 1);
  a.rotateX(-Math.PI / 2);
  a.translate(-0.38, 0, 0);
  const b = new THREE.TorusGeometry(0.42, 0.12, 6, 16);
  b.scale(1.35, 1, 1);
  b.translate(0.38, 0, 0);
  const g = mergeGeometries([a, b]);
  a.dispose(); b.dispose();
  g.userData.shared = true;
  return g;
})();
// Ổ khoá (Ảnh Ấn của Sứ Giả): thân chữ nhật có lỗ khoá + quai cong
const LOCK_GEO = (() => {
  const body = new THREE.Shape();
  body.moveTo(-0.62, -0.75); body.lineTo(0.62, -0.75); body.lineTo(0.62, 0.2); body.lineTo(-0.62, 0.2); body.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, -0.2, 0.14, 0, Math.PI * 2, true);
  body.holes.push(hole);
  const shackle = new THREE.Shape();
  shackle.absarc(0, 0.2, 0.46, 0, Math.PI, false);
  shackle.lineTo(-0.3, 0.2);
  shackle.absarc(0, 0.2, 0.3, Math.PI, 0, true);
  shackle.closePath();
  const g = new THREE.ShapeGeometry([body, shackle], 16);
  g.userData.shared = true;
  return g;
})();

export const skinsOf = (champId) => Object.values(SKINS).filter(s => s.champ === champId);

// ---------- LƯU TRÊN MÁY ----------
const KEY = 'lifeArena.skins';
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { owned: Array.isArray(v.owned) ? v.owned : [], equipped: v.equipped && typeof v.equipped === 'object' ? v.equipped : {} };
  } catch { return { owned: [], equipped: {} }; }
}
function save(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* bỏ qua */ }
}

export const ownsSkin = (id) => (FREE_ALL && !!SKINS[id]) || load().owned.includes(id); // localhost: có hết
// Skin đã thật sự nhận (bỏ qua chế độ mở hết của localhost) - Kho đồ dùng để hòm vẫn chọn được
export const ownsSkinSaved = (id) => load().owned.includes(id);

// Nhận skin (phần thưởng). Trả về true nếu là skin mới.
export function grantSkin(id) {
  if (!SKINS[id]) return false;
  const v = load();
  if (v.owned.includes(id)) return false;
  v.owned.push(id);
  save(v);
  return true;
}

// Mua skin bán bằng Ruby (skin có price). Trả về { ok, reason }.
export function buySkin(id) {
  const s = SKINS[id];
  if (!s?.price) return { ok: false, reason: 'Skin này không bán bằng Ruby' };
  if (!onSale(s)) return { ok: false, reason: 'Skin giới hạn này đã hết thời gian bán' };
  if (ownsSkin(id)) return { ok: false, reason: 'Bạn đã có skin này' };
  if (getRuby() < s.price) return { ok: false, reason: `Cần ${s.price} Ruby` };
  addRuby(-s.price);
  grantSkin(id);
  return { ok: true };
}

// Mặc skin cho tướng (null: trang phục gốc). Chỉ mặc được skin đã có.
export function equipSkin(champId, id) {
  const v = load();
  if (id && (!SKINS[id] || SKINS[id].champ !== champId || !ownsSkin(id))) return false;
  if (id) v.equipped[champId] = id; else delete v.equipped[champId];
  save(v);
  return true;
}

// Skin đang mặc của tướng (đối tượng skin, hoặc null)
export function equippedSkin(champId) {
  const id = load().equipped[champId];
  return id && SKINS[id] && SKINS[id].champ === champId && ownsSkin(id) ? SKINS[id] : null;
}

// Gắn đồ & hào quang của skin vào tướng (RobloxCharacter gọi sau buildModel)
export function applySkinExtras(champ, skin) {
  skin.build?.(champ);
  if (skin.aura) champ.skinFx = makeAura(champ, skin.aura, !!skin.auraOut);
}
