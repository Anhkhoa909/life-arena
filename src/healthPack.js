import * as THREE from 'three';
import { MAP, HEALTH_PACK } from './skillConfig.js';

// ========================================================
// CỤC MÁU: tướng chạm vào thì hồi máu + năng lượng, sau một lúc xuất hiện lại
// ========================================================
export class HealthPackManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.packs = [];
    this.onPickup = null; // (champion, healAmount)

    for (const spot of MAP.healthPacks) this.packs.push(this.build(spot));
    world.healthPacks = this.packs; // để bot biết chỗ hồi máu
  }

  build(spot) {
    const group = new THREE.Group();
    group.position.set(spot.x, 0, spot.z);
    this.scene.add(group);

    // Bệ tròn
    const padMat = new THREE.MeshBasicMaterial({ color: 0x2bff88, transparent: true, opacity: 0.18, depthWrite: false });
    const pad = new THREE.Mesh(new THREE.CircleGeometry(HEALTH_PACK.pickupRadius, 32), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.03;
    group.add(pad);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x2bff88, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(HEALTH_PACK.pickupRadius - 0.15, HEALTH_PACK.pickupRadius, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    // Dấu cộng xanh lơ lửng
    const crossMat = new THREE.MeshStandardMaterial({ color: 0x3dff8f, emissive: 0x11aa44, emissiveIntensity: 0.9, roughness: 0.3 });
    const cross = new THREE.Group();
    cross.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.45), crossMat));
    cross.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 0.45), crossMat));
    cross.position.y = 1.8;
    cross.children.forEach(m => { m.castShadow = true; });
    group.add(cross);

    const light = new THREE.PointLight(0x3dff8f, 2, 10, 2);
    light.position.y = 1.8;
    group.add(light);

    return {
      position: new THREE.Vector3(spot.x, 0, spot.z),
      group, cross, light, padMat, ringMat,
      available: false,
      timer: HEALTH_PACK.firstSpawnAt,
      time: Math.random() * 10
    };
  }

  setAvailable(p, on) {
    p.available = on;
    p.cross.visible = on;
    p.light.visible = on;
    p.padMat.opacity = on ? 0.18 : 0.05;
    p.ringMat.opacity = on ? 0.8 : 0.25;
  }

  update(dt) {
    for (const p of this.packs) {
      p.time += dt;
      if (!p.available) {
        // Máy khách chơi qua mạng: cục máu hiện lại theo chủ phòng, không tự đếm giờ
        // (tự đếm thì giành nhau với ảnh chụp -> cục máu nhấp nháy)
        if (this.world.puppet) continue;
        p.timer -= dt;
        if (p.timer <= 0) this.setAvailable(p, true);
        else if (p.cross.visible) this.setAvailable(p, false);
        continue;
      }

      p.cross.rotation.y += dt * 1.8;
      p.cross.position.y = 1.8 + Math.sin(p.time * 2.5) * 0.25;
      if (this.world.puppet) continue; // máy khách chơi qua mạng: chủ phòng quyết định ai ăn

      for (const u of this.world.units) {
        if (!u.isChampion || u.isDead) continue;
        const dx = u.position.x - p.position.x;
        const dz = u.position.z - p.position.z;
        if (dx * dx + dz * dz > HEALTH_PACK.pickupRadius * HEALTH_PACK.pickupRadius) continue;

        const before = u.health.current;
        u.health.restore(u.health.max * HEALTH_PACK.healRatio);
        u.mana?.restore(u.mana.max * HEALTH_PACK.manaRatio);
        this.setAvailable(p, false);
        p.timer = HEALTH_PACK.respawnTime;
        if (this.onPickup) this.onPickup(u, u.health.current - before);
        break;
      }
    }
  }
}
