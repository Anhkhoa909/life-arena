import * as THREE from 'three';
import { box, stdMat } from './modelParts.js';

// ========================================================
// SKIN TƯỚNG (người dùng, 27/11/2026)
// Một skin = bảng màu ghi đè (palette) + đồ thêm vào mô hình (build) + hào quang (aura, tuỳ chọn).
// Truyền vào tướng qua opts.skin (RobloxCharacter áp dụng lúc dựng mô hình).
// Skin đã có & skin đang mặc lưu trên máy (localStorage).
// ========================================================

const GOLD = 0xffc83d;

// Áo choàng sau lưng (lắc theo nhịp chạy: character.updateAnimations gọi skinFx.update)
function addCape(champ, color, trim) {
  const capeMat = stdMat(champ, color, { roughness: 0.75, side: THREE.DoubleSide });
  const trimMat = stdMat(champ, trim, { emissive: trim, emissiveIntensity: 0.25, roughness: 0.4 });
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.95, -0.55);
  champ.torso.add(pivot);
  box(pivot, capeMat, 2.2, 3.4, 0.08, 0, -1.7, 0);
  box(pivot, trimMat, 2.24, 0.16, 0.1, 0, -3.36, 0);
  for (const s of [-1, 1]) box(pivot, trimMat, 0.12, 3.4, 0.1, s * 1.1, -1.7, 0);
  // Ghim áo choàng 2 vai
  for (const s of [-1, 1]) box(champ.torso, trimMat, 0.36, 0.36, 0.2, s * 0.85, 0.85, -0.45);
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
}

// Hào quang: đốm sáng tự bay về phía tướng (Aris: "ánh sáng cứ tìm đến mà chiếu vào ngài")
function makeAura(champ, color) {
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
        const k = (t * 0.35 + d.phase) % 1;           // 0: ở xa -> 1: chạm vào người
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
  const camNear = new THREE.Vector3(0, 5.4, 16.5);
  const look = new THREE.Vector3(0, 3.4, 0);
  const lookNear = new THREE.Vector3(0, 3.9, 0);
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
      champ.rightShoulder.rotation.x = lerp(-0.2, -3.05, raise);
      champ.rightShoulder.rotation.z = lerp(0, 0.15, raise);
      champ.leftShoulder.rotation.x = lerp(0.1 * bow, -0.9, raise);
      champ.leftShoulder.rotation.z = lerp(-0.25 * bow, -0.9, raise);
      if (champ.skinCape) champ.skinCape.rotation.x = 0.2 + 0.7 * (t > 2.6 && t < 3.6 ? Math.sin(((t - 2.6) / 1) * Math.PI) : 0);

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
      if (!titled && t >= 3.1) { titled = true; ui.title(true, 'SHINE EMPEROR ARIS', 'Ánh sáng tự tìm đến ngài'); }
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
      camera.position.copy(camFrom);
      camera.lookAt(look);
      ui.title(false);
    }
  };
}

export const SKINS = {
  // Phần thưởng lớn nhất sự kiện Ngục Linh Hồn: giải phóng đủ 7 vị vua
  // Làm lại 27/11 (người dùng: "hoàng đế xấu quá"): bản đầu gần giống hệt Bạo Quân gốc (vốn trắng vàng).
  // Giờ: áo trắng ngọc + quần xanh hoàng gia, áo choàng hoàng gia dài chấm đất, vương miện vàng nạm ngọc,
  // vầng hào quang sau đầu, giáp vai vàng, tóc bạch kim, giáo vàng có cánh; bỏ quả cầu cam trên đầu.
  'tyrant-aris': {
    id: 'tyrant-aris', champ: 'tyrant', name: 'Shine Emperor Aris', tier: 'Thần Thoại',
    desc: 'Hoàng đế Oriaris Aris, thuật gia mạnh nhất lịch sử. Ánh sáng tự tìm đến ngài.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng đủ 7 vị vua',
    palette: { torso: 0xf6f3ff, legs: 0x1d2a66, accent: 0xffcf4a, accentEmissive: 0x7a5200 },
    build(champ) {
      // Vàng sáng (kim loại vừa phải: quá bóng thì không có cảnh phản chiếu -> tối thành nâu đất)
      const gold = stdMat(champ, 0xffd34d, { emissive: 0x8a5a00, emissiveIntensity: 0.55, metalness: 0.35, roughness: 0.3 });
      const pearl = stdMat(champ, 0xfbf8ff, { roughness: 0.45 });
      const royal = 0x1d2a66;
      const sapphire = stdMat(champ, 0x2f7bff, { emissive: 0x0a2a88, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.3 });

      // Bỏ quả cầu cam của bản gốc; tóc thành bạch kim
      if (champ.headOrb) champ.headOrb.visible = false;
      champ.head.traverse(o => { if (o.material?.color?.getHex?.() === 0xf3dc98) { o.material = o.material.clone(); o.material.color.setHex(0xf4f8ff); champ.materials.push(o.material); } });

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

      // Giáp vai vàng 2 lớp + viền trắng ngọc; giáp tay vàng
      for (const sh of [champ.leftShoulder, champ.rightShoulder]) {
        box(sh, pearl, 1.24, 0.22, 1.24, 0, 0.16, 0);
        box(sh, gold, 1.34, 0.16, 1.34, 0, 0.02, 0);
        box(sh, gold, 1.0, 0.12, 1.0, 0, 0.32, 0);
      }
      for (const arm of [champ.leftArm, champ.rightArm]) box(arm, gold, 1.08, 0.36, 1.08, 0, -0.5, 0);

      // Áo choàng hoàng gia dài chấm đất (xanh hoàng gia, viền vàng) + cổ lông trắng
      const cape = addCape(champ, royal, 0xffcf4a);
      cape.scale.y = 1.12;
      box(champ.torso, pearl, 2.3, 0.34, 1.3, 0, 0.98, -0.02);
      addOriarisCrest(champ, champ.torso, 0.15, 0.56, 0.95);
      // Đai vàng nạm ngọc
      box(champ.torso, gold, 2.1, 0.26, 1.1, 0, -0.82, 0);
      box(champ.torso, sapphire, 0.26, 0.26, 0.1, 0, -0.82, 0.57);

      // Giáo vàng ròng có cánh, ngọc xanh ở chân mũi giáo
      if (champ.handSpear) {
        const goldBasic = new THREE.MeshBasicMaterial({ color: 0xffd76a });
        const white = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
        const [shaft, tip] = champ.handSpear.children;
        if (shaft) shaft.material = goldBasic;
        if (tip) tip.material = white;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: 0x5aa0ff }));
        orb.position.z = 3.75;
        champ.handSpear.add(orb);
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 4), goldBasic);
          wing.position.set(s * 0.42, 0.12, 3.55);
          wing.rotation.set(Math.PI / 2, 0, s * -1.0);
          champ.handSpear.add(wing);
        }
      }
    },
    aura: 0xffe08a,
    showcase: arisShowcase
  },
  // Phòng 7 (vị vua thời chiến tranh Bắc Ire, người từng biết Gusest)
  'brawler-gusest': {
    id: 'brawler-gusest', champ: 'brawler', name: 'Oriaris Gusest · Kỵ Sĩ 20 Tuổi', tier: 'Sử Thi',
    desc: 'Lãnh chúa trẻ, tổng chỉ huy đội kỵ sĩ Oriaris 70 năm trước. Áo choàng đỏ, huy hiệu vàng.',
    source: 'Sự kiện Ngục Linh Hồn: giải phóng vị vua thứ 7',
    palette: { torso: 0x8e1b22, legs: 0x4a2c1a, accent: GOLD, accentEmissive: 0x6a4a00 },
    build(champ) {
      addCape(champ, 0xa3161f, GOLD);
      addOriarisCrest(champ, champ.torso, 0.25, 0.55, 0.85);
    }
  }
};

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

export const ownsSkin = (id) => load().owned.includes(id);

// Nhận skin (phần thưởng). Trả về true nếu là skin mới.
export function grantSkin(id) {
  if (!SKINS[id]) return false;
  const v = load();
  if (v.owned.includes(id)) return false;
  v.owned.push(id);
  save(v);
  return true;
}

// Mặc skin cho tướng (null: trang phục gốc). Chỉ mặc được skin đã có.
export function equipSkin(champId, id) {
  const v = load();
  if (id && (!SKINS[id] || SKINS[id].champ !== champId || !v.owned.includes(id))) return false;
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
  if (skin.aura) champ.skinFx = makeAura(champ, skin.aura);
}
