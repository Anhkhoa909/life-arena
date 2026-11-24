import * as THREE from 'three';

// ========================================================
// ĐẠN ĐUỔI MỤC TIÊU (lính đánh xa, trụ pha lê)
// Bay theo mục tiêu, chạm thì gây sát thương; mục tiêu chết giữa đường thì tan biến.
// ========================================================

const sharedGeo = new THREE.SphereGeometry(1, 12, 10);

export class ProjectileManager {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  spawn({ from, target, damage, kind = 'basic', source = null, speed = 25, color = 0xffffff, size = 0.35, onHit = null }) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(sharedGeo, mat);
    mesh.scale.setScalar(size);
    mesh.position.copy(from);

    // Quầng sáng
    const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false });
    const glow = new THREE.Mesh(sharedGeo, glowMat);
    glow.scale.setScalar(2.0);
    mesh.add(glow);

    this.scene.add(mesh);
    this.list.push({ mesh, target, damage, kind, source, speed, onHit });
  }

  update(dt) {
    const aim = new THREE.Vector3();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      const t = p.target;
      if (!t || t.isDead) {
        this.destroy(i);
        continue;
      }
      aim.copy(t.position);
      aim.y += t.isStructure ? 3.0 : 2.2;

      const toTarget = aim.sub(p.mesh.position);
      const dist = toTarget.length();
      const step = p.speed * dt;
      if (dist <= step + 0.3) {
        if (p.damage > 0) t.takeDamage(p.damage, p.kind, p.source); // damage 0: đạn chỉ để vẽ (máy khách)
        if (p.onHit) p.onHit(t);
        this.destroy(i);
        continue;
      }
      p.mesh.position.addScaledVector(toTarget, step / dist);
    }
  }

  destroy(i) {
    const p = this.list[i];
    this.scene.remove(p.mesh);
    p.mesh.material.dispose();
    p.mesh.children.forEach(c => c.material.dispose());
    this.list.splice(i, 1);
  }
}
