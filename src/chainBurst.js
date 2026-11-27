import * as THREE from 'three';

// ========================================================
// HIỆU ỨNG HẠ GỤC "XÍCH ĐỨT" (đồ trang trí sự kiện Ngục Linh Hồn, đợt 3)
// Hạ tướng địch: một vòng xích vàng siết quanh người rồi vỡ tung, mắt xích văng ra rơi xuống đất,
// chớp sáng vàng + vòng sóng. Chỉ là hình ảnh, không ảnh hưởng trận.
// ========================================================

const linkGeo = new THREE.TorusGeometry(0.22, 0.07, 6, 14);
linkGeo.scale(1, 1.5, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const sphereGeo = new THREE.SphereGeometry(1, 16, 12);

export class ChainBursts {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  spawn(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    this.scene.add(g);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd34d, emissive: 0x8a5a00, emissiveIntensity: 0.7, metalness: 0.4, roughness: 0.3, transparent: true });
    const links = [];
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const m = new THREE.Mesh(linkGeo, gold);
      m.position.set(Math.sin(a) * 1.8, 3, Math.cos(a) * 1.8);
      m.rotation.set(Math.PI / 2, a, i % 2 ? Math.PI / 2 : 0);
      g.add(m);
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      links.push({ m, a, vel: out.multiplyScalar(6 + Math.random() * 5).setY(4 + Math.random() * 6), spin: new THREE.Vector3(Math.random() * 12, Math.random() * 12, 0) });
    }
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const flash = new THREE.Mesh(sphereGeo, flashMat);
    flash.position.y = 3;
    g.add(flash);
    const waveMat = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const wave = new THREE.Mesh(ringGeo, waveMat);
    wave.rotation.x = -Math.PI / 2;
    wave.position.y = 0.1;
    g.add(wave);
    this.list.push({ g, links, gold, flashMat, flash, waveMat, wave, t: 0 });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.t += dt;
      const SQUEEZE = 0.35; // xích siết vào 0.35s rồi vỡ
      if (b.t < SQUEEZE) {
        const k = b.t / SQUEEZE;
        for (const l of b.links) {
          const r = 1.8 - 0.8 * k;
          l.m.position.set(Math.sin(l.a) * r, 3, Math.cos(l.a) * r);
        }
        b.g.rotation.y += dt * 6;
      } else {
        const k = b.t - SQUEEZE;
        for (const l of b.links) {
          l.vel.y -= 22 * dt;
          l.m.position.addScaledVector(l.vel, dt);
          if (l.m.position.y < 0.15) { l.m.position.y = 0.15; l.vel.set(l.vel.x * 0.4, -l.vel.y * 0.3, l.vel.z * 0.4); }
          l.m.rotation.x += l.spin.x * dt;
          l.m.rotation.y += l.spin.y * dt;
        }
        b.flashMat.opacity = Math.max(0, 0.9 * (1 - k / 0.3));
        b.flash.scale.setScalar(1 + 4 * Math.min(1, k / 0.3));
        b.waveMat.opacity = Math.max(0, 0.9 * (1 - k / 0.6));
        b.wave.scale.setScalar(1 + 9 * Math.min(1, k / 0.6));
        b.gold.opacity = Math.max(0, 1 - Math.max(0, k - 0.9) / 0.5);
      }
      if (b.t > 1.8) {
        this.scene.remove(b.g);
        b.gold.dispose(); b.flashMat.dispose(); b.waveMat.dispose();
        this.list.splice(i, 1);
      }
    }
  }
}
