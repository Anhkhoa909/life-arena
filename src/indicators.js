import * as THREE from 'three';
import { CHAMPIONS } from './skillConfig.js';

// ========================================================
// VÙNG CHỈ BÁO KHI NGẮM CHIÊU - dựng theo mô tả của từng tướng
// (CHAMPIONS[id].skills[key].indicator trong skillConfig.js)
// ========================================================

const COLORS = {
  Z: { fill: 0xffaa00, edge: 0xffdd44, range: 0x00e5ff },
  X: { fill: 0x00e5ff, edge: 0x00ffff, range: 0x00e5ff },
  C: { fill: 0xff0044, edge: 0xff3366, range: 0xff3366 }
};

function flat(mesh, y = 0) {
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

// Hình thang dọc trục +Y: đáy nhỏ ở y = 0, đáy lớn ở y = length (xoay +90° quanh X -> trải về +Z)
export function trapezoid(widthNear, widthFar, length) {
  const s = new THREE.Shape();
  s.moveTo(-widthNear / 2, 0);
  s.lineTo(widthNear / 2, 0);
  s.lineTo(widthFar / 2, length);
  s.lineTo(-widthFar / 2, length);
  s.closePath();
  return s;
}

function mat(color, opacity, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false, ...extra });
}

export class SkillIndicatorManager {
  constructor(scene, championId = 'brawler') {
    this.scene = scene;
    this.currentSkill = null;

    this.group = new THREE.Group();
    this.group.position.y = 0.04;
    this.scene.add(this.group);

    this.setChampion(championId);
    this.hide();
  }

  setChampion(championId) {
    this.champ = CHAMPIONS[championId] || CHAMPIONS.brawler;
    // Xoá chỉ báo cũ
    while (this.group.children.length) this.group.remove(this.group.children[0]);
    this.parts = {};
    for (const key of ['Z', 'X', 'C']) {
      const skill = this.champ.skills[key];
      this.parts[key] = this.build(key, skill.indicator);
      this.group.add(this.parts[key].root);
      // Chiêu đổi dạng khi dùng lại (VD Ma Quân: X thành tốc biến) có vùng chỉ báo riêng
      if (skill.recastIndicator) {
        this.parts[`${key}+`] = this.build(key, skill.recastIndicator);
        this.group.add(this.parts[`${key}+`].root);
      }
    }
  }

  build(key, spec) {
    const col = COLORS[key];
    const root = new THREE.Group();
    const part = { root, spec };

    if (spec.type === 'leap' || spec.type === 'point' || spec.type === 'converge') {
      part.rangeRing = flat(new THREE.Mesh(new THREE.RingGeometry(spec.range - 0.3, spec.range, 64), mat(col.range, 0.6)));
      root.add(part.rangeRing);
      part.disc = flat(new THREE.Mesh(new THREE.CircleGeometry(spec.radius, 48), mat(col.fill, 0.32)), 0.01);
      part.disc.add(new THREE.Mesh(new THREE.RingGeometry(spec.radius - 0.2, spec.radius + 0.05, 48), mat(col.edge, 0.9)));
      root.add(part.disc);
    }

    if (spec.type === 'converge') {
      // 2 dải mảnh: đường bay chéo của 2 quả cầu
      part.paths = [];
      for (let i = 0; i < 2; i++) {
        const geo = new THREE.PlaneGeometry(0.7, 1);
        geo.translate(0, 0.5, 0);
        const m = new THREE.Mesh(geo, mat(0xffffff, 0.55));
        m.rotation.order = 'YXZ';
        m.rotation.x = Math.PI / 2;
        m.position.y = 0.02;
        root.add(m);
        part.paths.push(m);
      }
    }

    if (spec.type === 'line') {
      // Plane dịch theo +Y rồi xoay +90° quanh X => trải về phía +Z (hướng ngắm)
      // offset: dải bắt đầu cách người bao xa (âm = lùi về sau, VD mưa tên của Tiễn Nữ sau khi lùi)
      const offset = spec.offset ?? 0;
      part.lineGroup = new THREE.Group();
      const rectGeo = new THREE.PlaneGeometry(spec.width, spec.length);
      rectGeo.translate(0, spec.length / 2 + offset, 0);
      const rect = new THREE.Mesh(rectGeo, mat(col.fill, 0.42));
      rect.rotation.x = Math.PI / 2;
      part.lineGroup.add(rect);
      const borderGeo = new THREE.PlaneGeometry(spec.width + 0.2, spec.length + 0.2);
      borderGeo.translate(0, spec.length / 2 + offset, 0);
      const border = new THREE.Mesh(borderGeo, mat(col.edge, 0.8, { wireframe: true }));
      border.rotation.x = Math.PI / 2;
      part.lineGroup.add(border);
      if (offset < 0) {
        // Chấm đánh dấu chỗ sẽ tốc biến lùi tới
        const spot = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 32), mat(0xffffff, 0.85));
        spot.rotation.x = -Math.PI / 2;
        spot.position.z = offset - (spec.blinkGap ?? 1);
        part.lineGroup.add(spot);
      }
      root.add(part.lineGroup);
    }

    if (spec.type === 'cone') {
      // Hình loa (hình thang): hẹp widthNear ở sát người, rộng widthFar ở cuối tầm
      part.lineGroup = new THREE.Group();
      const shape = trapezoid(spec.widthNear, spec.widthFar, spec.length);
      const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(col.fill, 0.38));
      fill.rotation.x = Math.PI / 2;
      part.lineGroup.add(fill);
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(shape.getPoints()),
        new THREE.LineBasicMaterial({ color: col.edge, transparent: true, opacity: 0.9 })
      );
      edge.rotation.x = Math.PI / 2;
      edge.position.y = 0.01;
      part.lineGroup.add(edge);
      root.add(part.lineGroup);
    }

    if (spec.type === 'sector') {
      // Hình quạt phía trước (tia hydra của Vạn Thú quét từ trái sang phải): bán kính length, góc angle
      part.lineGroup = new THREE.Group();
      const start = -Math.PI / 2 - spec.angle / 2; // tâm quạt hướng về +Z sau khi nằm ngang
      part.lineGroup.add(flat(new THREE.Mesh(new THREE.CircleGeometry(spec.length, 48, start, spec.angle), mat(col.fill, 0.32))));
      part.lineGroup.add(flat(new THREE.Mesh(new THREE.RingGeometry(spec.length - 0.3, spec.length + 0.05, 48, 1, start, spec.angle), mat(col.edge, 0.85)), 0.01));
      root.add(part.lineGroup);
    }

    if (spec.type === 'fan') {
      // 3 dải thẳng toả hình quạt (viên giữa + 2 viên lệch ±spread)
      part.fanGroup = new THREE.Group();
      for (const off of [-spec.spread, 0, spec.spread]) {
        const g = new THREE.Group();
        g.rotation.y = off;
        const geo = new THREE.PlaneGeometry(spec.width, spec.length);
        geo.translate(0, spec.length / 2, 0);
        const rect = new THREE.Mesh(geo, mat(col.fill, 0.38));
        rect.rotation.x = Math.PI / 2;
        g.add(rect);
        part.fanGroup.add(g);
      }
      root.add(part.fanGroup);
    }

    if (spec.type === 'squeeze') {
      // Vòng tầm + tại điểm chọn: vùng giữa 2 sóng, 2 bức tường dọc hướng ngắm ở 2 bên, vạch giữa (chỗ 2 sóng đập nhau)
      part.rangeRing = flat(new THREE.Mesh(new THREE.RingGeometry(spec.range - 0.3, spec.range, 64), mat(col.range, 0.6)));
      root.add(part.rangeRing);
      part.squeeze = new THREE.Group();
      part.squeeze.add(flat(new THREE.Mesh(new THREE.PlaneGeometry(spec.width, spec.length), mat(col.fill, 0.22)), 0.01));
      for (const s of [-1, 1]) {
        const wall = flat(new THREE.Mesh(new THREE.PlaneGeometry(0.9, spec.length), mat(col.edge, 0.85)), 0.02);
        wall.position.x = s * spec.width / 2;
        part.squeeze.add(wall);
        // Mũi tên chỉ hướng sóng ép vào giữa
        const arrow = flat(new THREE.Mesh(new THREE.CircleGeometry(0.8, 3), mat(col.edge, 0.8)), 0.02);
        arrow.position.x = s * spec.width / 4;
        arrow.rotation.z = s > 0 ? Math.PI : 0;
        part.squeeze.add(arrow);
      }
      part.squeeze.add(flat(new THREE.Mesh(new THREE.PlaneGeometry(0.25, spec.length), mat(0xffffff, 0.7)), 0.03));
      root.add(part.squeeze);
    }

    if (spec.type === 'dashArea') {
      // Vệt lướt (dải mảnh + chấm chỗ tới) rồi vùng quạt / vòng tròn tại chỗ lướt tới (Ảnh Sát)
      part.lineGroup = new THREE.Group();
      const pathGeo = new THREE.PlaneGeometry(0.6, spec.dash);
      pathGeo.translate(0, spec.dash / 2, 0);
      const path = new THREE.Mesh(pathGeo, mat(0xffffff, 0.55));
      path.rotation.x = Math.PI / 2;
      part.lineGroup.add(path);
      const spot = flat(new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 32), mat(0xffffff, 0.85)), 0.02);
      spot.position.z = spec.dash;
      part.lineGroup.add(spot);
      const area = new THREE.Group();
      area.position.z = spec.dash;
      if (spec.angle >= Math.PI * 2 - 1e-6) {
        area.add(flat(new THREE.Mesh(new THREE.CircleGeometry(spec.length, 48), mat(col.fill, 0.32))));
        area.add(flat(new THREE.Mesh(new THREE.RingGeometry(spec.length - 0.3, spec.length + 0.05, 48), mat(col.edge, 0.85)), 0.01));
      } else {
        const start = -Math.PI / 2 - spec.angle / 2; // tâm quạt hướng về +Z
        area.add(flat(new THREE.Mesh(new THREE.CircleGeometry(spec.length, 48, start, spec.angle), mat(col.fill, 0.32))));
        area.add(flat(new THREE.Mesh(new THREE.RingGeometry(spec.length - 0.3, spec.length + 0.05, 48, 1, start, spec.angle), mat(col.edge, 0.85)), 0.01));
      }
      part.lineGroup.add(area);
      root.add(part.lineGroup);
    }

    if (spec.type === 'circle') {
      part.circle = new THREE.Group();
      part.circle.add(flat(new THREE.Mesh(new THREE.CircleGeometry(spec.radius, 64), mat(col.fill, 0.32))));
      part.circle.add(flat(new THREE.Mesh(new THREE.RingGeometry(spec.radius - 0.3, spec.radius + 0.1, 64), mat(col.edge, 0.85))));
      root.add(part.circle);
    }

    return part;
  }

  // recast: chiêu đang ở dạng dùng lại -> hiện vùng chỉ báo riêng nếu có
  show(skillName, recast = false) {
    this.currentSkill = skillName;
    this.currentPart = recast && this.parts[`${skillName}+`] ? `${skillName}+` : skillName;
    this.group.visible = true;
    for (const [key, part] of Object.entries(this.parts)) part.root.visible = key === this.currentPart;
  }

  hide() {
    this.currentSkill = null;
    this.group.visible = false;
  }

  // Điểm ngắm đã giới hạn theo tầm của chiêu
  clampedPoint(spec, playerPos, mouse) {
    const off = new THREE.Vector3(mouse.x - playerPos.x, 0, mouse.z - playerPos.z);
    if (off.length() > spec.range) off.setLength(spec.range);
    return new THREE.Vector3(playerPos.x + off.x, 0, playerPos.z + off.z);
  }

  update(playerPos, mouseGroundPos) {
    if (!this.group.visible || !this.currentSkill || !mouseGroundPos) return;
    const part = this.parts[this.currentPart] || this.parts[this.currentSkill];
    const spec = part.spec;

    const toMouse = new THREE.Vector3(mouseGroundPos.x - playerPos.x, 0, mouseGroundPos.z - playerPos.z);
    const angle = toMouse.lengthSq() > 0.01 ? Math.atan2(toMouse.x, toMouse.z) : 0;

    if (part.rangeRing) part.rangeRing.position.set(playerPos.x, 0, playerPos.z);
    if (part.disc) {
      const p = this.clampedPoint(spec, playerPos, mouseGroundPos);
      part.disc.position.set(p.x, 0.01, p.z);

      if (part.paths) {
        const dir = toMouse.lengthSq() > 0.01 ? toMouse.clone().normalize() : new THREE.Vector3(0, 0, 1);
        const side = new THREE.Vector3(dir.z, 0, -dir.x);
        part.paths.forEach((m, i) => {
          const sign = i === 0 ? -1 : 1;
          const start = playerPos.clone().addScaledVector(side, sign * spec.spread).addScaledVector(dir, 1.0);
          const seg = new THREE.Vector3(p.x - start.x, 0, p.z - start.z);
          m.position.set(start.x, 0.02, start.z);
          m.rotation.y = Math.atan2(seg.x, seg.z);
          m.scale.set(1, Math.max(0.01, seg.length()), 1);
        });
      }
    }
    if (part.squeeze) {
      const p = this.clampedPoint(spec, playerPos, mouseGroundPos);
      part.squeeze.position.set(p.x, 0, p.z);
      part.squeeze.rotation.y = angle;
    }
    if (part.lineGroup) {
      part.lineGroup.position.set(playerPos.x, 0, playerPos.z);
      part.lineGroup.rotation.y = angle;
    }
    if (part.fanGroup) {
      part.fanGroup.position.set(playerPos.x, 0, playerPos.z);
      part.fanGroup.rotation.y = angle;
    }
    if (part.circle) {
      part.circle.position.set(playerPos.x, 0, playerPos.z);
      const pulse = 1.0 + Math.sin(performance.now() * 0.008) * 0.02;
      part.circle.scale.set(pulse, 1, pulse);
    }
  }
}
