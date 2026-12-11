import * as THREE from 'three';

// Hình dùng chung cho hiệu ứng (không tạo / huỷ mỗi lần -> đỡ rác bộ nhớ)
const ROCK_GEO = new THREE.DodecahedronGeometry(1, 0);
const SPIKE_GEO = new THREE.ConeGeometry(1, 1, 5);
const SPHERE_GEO = new THREE.SphereGeometry(1, 14, 10);
const BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const CIRCLE_GEO = new THREE.CircleGeometry(1, 40);
const SHARED_GEO = new Set([ROCK_GEO, SPIKE_GEO, SPHERE_GEO, BOX_GEO, CIRCLE_GEO]);

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.dashGhostMeshes = [];
    this.shockwaves = [];
    this.fissures = [];
    this.fx = [];       // hiệu ứng có thời gian (addFx)

    // Particle texture generator (soft circular particle)
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(0,229,255,0.8)');
    grad.addColorStop(1, 'rgba(0,120,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, Math.PI * 2);
    ctx.fill();

    this.particleTexture = new THREE.CanvasTexture(canvas);
  }

  // ---------- HIỆU ỨNG CÓ THỜI GIAN (dùng chung cho các chiêu Hùng Chấn) ----------
  // tick(k) với k = 0..1; delay: chờ bao lâu mới bắt đầu (thay cho setTimeout)
  addFx(duration, tick, dispose, delay = 0) {
    this.fx.push({ timer: -delay, duration, tick, dispose, started: false });
  }

  // Mảnh đá văng (rơi theo trọng lực, xoay)
  spawnRocks(pos, count, { speedMin = 4, speedMax = 11, upMin = 6, upMax = 13, sizeMin = 0.25, sizeMax = 0.6, life = 0.9, colors = [0x5a5048, 0x3e3833, 0x7a6a58] } = {}) {
    for (let i = 0; i < count; i++) {
      const size = sizeMin + Math.random() * (sizeMax - sizeMin);
      const mesh = new THREE.Mesh(ROCK_GEO, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.9, flatShading: true }));
      mesh.scale.set(size, size * (0.7 + Math.random() * 0.5), size);
      mesh.position.set(pos.x + (Math.random() - 0.5) * 1.2, 0.3, pos.z + (Math.random() - 0.5) * 1.2);
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, upMin + Math.random() * (upMax - upMin), Math.sin(angle) * speed),
        rotVel: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
        life, maxLife: life, growth: -0.8, keepGeo: true
      });
    }
  }

  // Vòng bụi cuộn tròn trên mặt đất
  spawnDustRing(pos, radius, color = 0x9a8a78, duration = 0.7) {
    const puffs = [];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(SPHERE_GEO, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
      const a = (i / n) * Math.PI * 2;
      m.userData.a = a;
      m.position.set(pos.x, 0.6, pos.z);
      this.scene.add(m);
      puffs.push(m);
    }
    this.addFx(duration, (k) => {
      const r = radius * (0.25 + 0.9 * Math.sqrt(k));
      for (const m of puffs) {
        m.position.set(pos.x + Math.cos(m.userData.a) * r, 0.5 + k * 0.8, pos.z + Math.sin(m.userData.a) * r);
        m.scale.setScalar(0.5 + 1.3 * k);
        m.material.opacity = 0.45 * (1 - k);
      }
    }, () => { for (const m of puffs) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Vết nứt phát sáng toả ra từ tâm (dung nham / năng lượng)
  spawnCracks(pos, radius, color = 0xff8a1a, count = 9, duration = 1.1) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.06, pos.z);
    const cracks = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const len = radius * (0.6 + Math.random() * 0.5);
      // 2 đoạn gấp khúc cho tự nhiên
      for (let s = 0; s < 2; s++) {
        const seg = new THREE.Mesh(BOX_GEO, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
        const a2 = a + (s ? (Math.random() - 0.5) * 0.6 : 0);
        const from = s ? len * 0.5 : 0;
        seg.userData = { a: a2, from, len: len * 0.5, w: 0.22 - s * 0.08 };
        seg.rotation.y = -a2;
        g.add(seg);
        cracks.push(seg);
      }
    }
    const crater = new THREE.Mesh(CIRCLE_GEO, new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.6, depthWrite: false }));
    crater.rotation.x = -Math.PI / 2;
    crater.scale.setScalar(radius * 0.45);
    g.add(crater);
    this.scene.add(g);
    this.addFx(duration, (k) => {
      const grow = Math.min(1, k * 6);
      for (const c of cracks) {
        const { a, from, len, w } = c.userData;
        const L = len * grow;
        const mid = from + L / 2;
        c.position.set(Math.cos(a) * mid, 0, Math.sin(a) * mid);
        c.scale.set(L, 0.04, w);
        c.material.opacity = 0.95 * (1 - k);
      }
      crater.material.opacity = 0.6 * (1 - k * k);
    }, () => { this.scene.remove(g); g.traverse(o => o.material?.dispose()); });
  }

  // --- CHIÊU 1: THIÊN CHÙY GIÁNG - tiếp đất: hố lún, nứt dung nham, đá văng, vòng bụi, sóng xung kích ---
  spawnSlamImpact(pos, radius = 5.0, fx = null) {
    const p = pos.clone().setY(0);
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 64), new THREE.MeshBasicMaterial({
      color: fx?.ring ?? 0xffc04a, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(p.x, 0.1, p.z);
    this.scene.add(ringMesh);
    this.shockwaves.push({ mesh: ringMesh, maxRadius: radius * 1.35, currentRadius: 1.0, speed: 18.0, opacity: 0.9, life: 0.4, maxLife: 0.4 });

    this.spawnCracks(p, radius, fx?.crack ?? 0xff8a1a, 10, 1.2);
    this.spawnDustRing(p, radius * 1.1, 0x9a8a78, 0.8);
    this.spawnRocks(p, 16, { speedMin: 3, speedMax: 10, upMin: 7, upMax: 14 });
    // Cột bụi bốc thẳng lên ở tâm
    const pillar = new THREE.Mesh(SPHERE_GEO, new THREE.MeshBasicMaterial({ color: 0xc8b090, transparent: true, opacity: 0.4, depthWrite: false }));
    pillar.position.set(p.x, 1.5, p.z);
    this.scene.add(pillar);
    this.addFx(0.5, (k) => {
      pillar.scale.set(1.5 + k * 1.5, 1.5 + k * 4, 1.5 + k * 1.5);
      pillar.position.y = 1.5 + k * 2;
      pillar.material.opacity = 0.4 * (1 - k);
    }, () => { this.scene.remove(pillar); pillar.material.dispose(); });
  }

  // --- CHIÊU 2: ĐỊA LONG CUỐN - hàng cột đá trồi lên lần lượt từ xa về phía người (rồng đất), rãnh nứt dọc đường ---
  spawnFissureTrail(startPos, endPos, fx = null) {
    const dir = new THREE.Vector3().subVectors(endPos, startPos).setY(0);
    const length = dir.length();
    if (length < 0.01) return;
    dir.normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x);

    // Rãnh nứt phát sáng xanh dọc đường
    const groove = new THREE.Mesh(BOX_GEO, new THREE.MeshBasicMaterial({ color: fx?.groove ?? 0x00e5ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    groove.position.copy(startPos).addScaledVector(dir, length / 2).setY(0.06);
    groove.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(groove);
    const grooveDark = new THREE.Mesh(BOX_GEO, new THREE.MeshBasicMaterial({ color: 0x15100c, transparent: true, opacity: 0.55, depthWrite: false }));
    grooveDark.position.copy(groove.position).setY(0.05);
    grooveDark.rotation.y = groove.rotation.y;
    this.scene.add(grooveDark);
    this.addFx(0.9, (k) => {
      groove.scale.set(0.25, 0.03, length * Math.min(1, k * 4));
      grooveDark.scale.set(1.4, 0.02, length * Math.min(1, k * 4));
      groove.material.opacity = 0.9 * (1 - k);
      grooveDark.material.opacity = 0.55 * (1 - k);
    }, () => { for (const m of [groove, grooveDark]) { this.scene.remove(m); m.material.dispose(); } });

    // Cột đá: từ cuối đường (xa) chạy dần về phía người, so le 2 bên như thân rồng
    const steps = Math.max(6, Math.round(length / 1.3));
    for (let i = 0; i < steps; i++) {
      const t = 1 - i / steps;
      const at = startPos.clone().addScaledVector(dir, t * length).addScaledVector(side, (i % 2 ? 1 : -1) * 0.6);
      const h = 1.2 + Math.random() * 1.1 + (1 - t) * 0.6;
      const rock = new THREE.Group();
      rock.position.set(at.x, 0, at.z);
      rock.rotation.y = Math.random() * Math.PI;
      const body = new THREE.Mesh(SPIKE_GEO, new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: 0.85, flatShading: true }));
      body.scale.set(0.55, h, 0.55);
      body.position.y = h / 2;
      rock.add(body);
      const tip = new THREE.Mesh(SPIKE_GEO, new THREE.MeshBasicMaterial({ color: fx?.tip ?? 0x7ff6ff }));
      tip.scale.set(0.2, h * 0.3, 0.2);
      tip.position.y = h * 0.95;
      rock.add(tip);
      rock.rotation.z = (Math.random() - 0.5) * 0.35;
      this.scene.add(rock);
      const delay = i * 0.03;
      this.addFx(0.85, (k) => {
        const up = Math.min(1, k * 7);          // trồi lên rất nhanh
        const down = k > 0.6 ? (k - 0.6) / 0.4 : 0; // cuối thì lún xuống
        rock.position.y = -h * (1 - up) - h * down;
      }, () => { this.scene.remove(rock); rock.traverse(o => o.material?.dispose()); }, delay);
      if (i % 2 === 0) this.addFx(0.01, () => {}, () => this.spawnRocks(at, 3, { speedMin: 1, speedMax: 4, upMin: 4, upMax: 8, sizeMin: 0.15, sizeMax: 0.3, life: 0.6 }), delay);
    }

    // Hạt năng lượng xanh cuốn về phía người kéo
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), new THREE.MeshBasicMaterial({
        map: this.particleTexture, transparent: true, opacity: 0.85, color: fx?.groove ?? 0x00ffff, depthWrite: false
      }));
      const spawnP = endPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.5 + Math.random() * 1.5, (Math.random() - 0.5) * 3));
      mesh.position.copy(spawnP);
      this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3().subVectors(startPos, spawnP).normalize().multiplyScalar(16), life: 0.4, maxLife: 0.4, growth: -1.0 });
    }
  }

  // Đầu hổ gầm (khối vuông) - biểu tượng chiêu cuối
  buildTigerHead(fx = null) {
    const g = new THREE.Group();
    const orange = new THREE.MeshBasicMaterial({ color: fx?.head ?? 0xff9a1f, transparent: true, opacity: 0.9, depthWrite: false });
    const white = new THREE.MeshBasicMaterial({ color: fx?.muzzle ?? 0xfff1d6, transparent: true, opacity: 0.9, depthWrite: false });
    const black = new THREE.MeshBasicMaterial({ color: fx?.stripe ?? 0x1a1008, transparent: true, opacity: 0.9, depthWrite: false });
    const eye = new THREE.MeshBasicMaterial({ color: fx?.eye ?? 0xffef5a, transparent: true, opacity: 1, depthWrite: false });
    const box = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(BOX_GEO, mat); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); return m; };
    box(orange, 3.2, 2.6, 2.4, 0, 0, 0);               // đầu
    box(white, 1.8, 1.0, 1.0, 0, -0.7, 1.35);          // mõm
    box(black, 0.6, 0.35, 0.25, 0, -0.25, 1.85);       // mũi
    const jaw = box(white, 1.6, 0.45, 1.0, 0, -1.45, 1.2); // hàm dưới (há)
    for (const s of [-1, 1]) {
      box(orange, 0.8, 0.8, 0.4, s * 1.25, 1.55, -0.3); // tai
      box(black, 0.45, 0.45, 0.42, s * 1.25, 1.55, -0.25);
      box(eye, 0.55, 0.3, 0.1, s * 0.8, 0.45, 1.22);   // mắt
      box(black, 0.12, 0.85, 0.1, s * 0.4, 1.0, 1.21);  // vằn trán
      box(black, 0.85, 0.12, 0.1, s * 1.45, 0.05, 0.9); // vằn má
      box(black, 0.85, 0.12, 0.1, s * 1.45, -0.35, 0.8);
      box(white, 0.2, 0.55, 0.2, s * 0.45, -1.2, 1.75); // nanh
    }
    box(black, 0.12, 0.6, 0.1, 0, 1.15, 1.21);
    g.userData.jaw = jaw;
    return g;
  }

  // --- CHIÊU CUỐI: HỔ KHIẾU SƠN LÂM - đầu hổ gầm, sóng âm dạng vòm, đất nứt, đá bay ---
  spawnRoarBlast(pos, radius = 10.0, fx = null) {
    const p = pos.clone().setY(0);
    // Đầu hổ hiện lên phía trên, phóng to rồi tan
    const tiger = this.buildTigerHead(fx);
    tiger.position.set(p.x, 9, p.z);
    this.scene.add(tiger);
    this.addFx(0.8, (k) => {
      const pop = k < 0.2 ? k / 0.2 : 1;
      tiger.scale.setScalar(0.35 + 0.45 * pop + 0.15 * k);
      tiger.position.y = 9 + k * 1.2;
      // Luôn quay mặt về camera (người chơi phe nào cũng thấy mặt hổ)
      if (this.camera) {
        const c = this.camera.position;
        tiger.rotation.y = Math.atan2(c.x - tiger.position.x, c.z - tiger.position.z);
      }
      tiger.userData.jaw.position.y = -1.45 - 0.5 * Math.min(1, k * 5);
      const fade = k < 0.55 ? 0.75 : 0.75 * (1 - (k - 0.55) / 0.45);
      tiger.traverse(o => { if (o.material) o.material.opacity = fade; });
    }, () => { this.scene.remove(tiger); tiger.traverse(o => o.material?.dispose()); });

    // 3 vòm sóng âm toả ra (cam -> vàng), cách nhau một nhịp
    const colors = fx?.domes ?? [0xff5a1f, 0xff9a1f, 0xffd24a];
    colors.forEach((c, i) => {
      const dome = new THREE.Mesh(SPHERE_GEO, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      dome.position.set(p.x, 0, p.z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 64), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.12, p.z);
      dome.visible = ring.visible = false;
      this.scene.add(dome, ring);
      this.addFx(0.55, (k) => {
        dome.visible = ring.visible = true;
        const r = radius * (0.15 + 0.85 * Math.sqrt(k));
        dome.scale.set(r, r * 0.45, r);
        ring.scale.setScalar(r);
        dome.material.opacity = 0.3 * (1 - k);
        ring.material.opacity = 0.9 * (1 - k);
      }, () => { for (const m of [dome, ring]) { this.scene.remove(m); m.material.dispose(); m.geometry !== SPHERE_GEO && m.geometry.dispose(); } }, i * 0.09);
    });

    this.spawnCracks(p, radius * 0.75, fx?.crack ?? 0xff6a1a, 12, 1.3);
    this.spawnDustRing(p, radius, 0xa08870, 0.9);
    this.spawnRocks(p, 22, { speedMin: 6, speedMax: 14, upMin: 5, upMax: 12, sizeMin: 0.2, sizeMax: 0.5, life: 1.0, colors: [0x5a5048, fx?.head ?? 0xff9a1f, 0x3e3833] });
  }

  // --- STUN STARS EFFECT (Yellow stars swirling above stunned target) ---
  spawnStunStarsEffect(targetGroup) {
    const stars = [];
    const starCount = 3;
    const starGroup = new THREE.Group();
    starGroup.position.set(0, 4.2, 0); // Above target head
    targetGroup.add(starGroup);

    for (let i = 0; i < starCount; i++) {
      const geo = new THREE.OctahedronGeometry(0.25);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffdd00 });
      const mesh = new THREE.Mesh(geo, mat);
      starGroup.add(mesh);
      stars.push(mesh);
    }

    return {
      group: starGroup,
      stars,
      angle: 0,
      update(dt) {
        this.angle += dt * 6.0;
        for (let i = 0; i < starCount; i++) {
          const a = this.angle + (i / starCount) * Math.PI * 2;
          stars[i].position.set(Math.cos(a) * 0.9, Math.sin(this.angle * 2 + i) * 0.15, Math.sin(a) * 0.9);
          stars[i].rotation.y += dt * 8.0;
        }
      },
      destroy() {
        targetGroup.remove(starGroup);
        stars.forEach(s => {
          s.geometry.dispose();
          s.material.dispose();
        });
      }
    };
  }

  // Running Dust effect
  spawnRunDust(pos, direction) {
    const count = 3;
    for (let i = 0; i < count; i++) {
      const geo = new THREE.PlaneGeometry(0.35, 0.35);
      const mat = new THREE.MeshBasicMaterial({
        map: this.particleTexture,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        color: 0x90caf9
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.position.y = 0.15 + Math.random() * 0.1;
      mesh.position.x += (Math.random() - 0.5) * 0.5;
      mesh.position.z += (Math.random() - 0.5) * 0.5;

      const vel = new THREE.Vector3(
        -direction.x * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.5,
        0.5 + Math.random() * 1.0,
        -direction.z * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.5
      );

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: 0.35,
        maxLife: 0.35,
        growth: 2.5
      });
    }
  }

  // Dash Ghost
  spawnDashGhost(characterGroup, color = 0x00e5ff) {
    characterGroup.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const ghostMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.65,
          depthWrite: false
        });
        const ghostMesh = new THREE.Mesh(child.geometry.clone(), ghostMat);
        child.getWorldPosition(ghostMesh.position);
        child.getWorldQuaternion(ghostMesh.quaternion);
        child.getWorldScale(ghostMesh.scale);

        this.scene.add(ghostMesh);
        this.dashGhostMeshes.push({
          mesh: ghostMesh,
          opacity: 0.65,
          life: 0.22,
          maxLife: 0.22
        });
      }
    });
  }

  // Hit Impact Sparks
  spawnHitSparks(pos) {
    const count = 12;
    for (let i = 0; i < count; i++) {
      const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
      const mat = new THREE.MeshBasicMaterial({
        color: Math.random() > 0.4 ? 0xffcc00 : 0xff3366
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);

      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 6;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2 + Math.random() * 4,
        Math.sin(angle) * speed
      );

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: 0.4,
        maxLife: 0.4,
        growth: -1.0
      });
    }
  }

  update(dt, camera) {
    if (camera) this.camera = camera;
    // 1. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (!SHARED_GEO.has(p.mesh.geometry)) p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 18.0 * dt; // Gravity

      if (p.rotVel) {
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
      } else if (camera) {
        p.mesh.quaternion.copy(camera.quaternion);
      }

      const progress = p.life / p.maxLife;
      if (p.mesh.material.opacity !== undefined) {
        p.mesh.material.opacity = progress * 0.8;
      }
      if (p.growth > 0) {
        const s = 1 + (1 - progress) * p.growth;
        p.mesh.scale.set(s, s, s);
      } else if (p.growth < 0) {
        const s = Math.max(0.01, progress);
        p.mesh.scale.set(s, s, s);
      }
    }

    // 2. Update Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        if (!SHARED_GEO.has(sw.mesh.geometry)) sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }

      const prog = 1.0 - (sw.life / sw.maxLife);
      const scale = 1.0 + prog * (sw.maxRadius - 1.0);
      sw.mesh.scale.set(scale, scale, 1);
      sw.mesh.material.opacity = (1.0 - prog) * sw.opacity;
    }

    // 3. Update Fissure Spikes
    for (let i = this.fissures.length - 1; i >= 0; i--) {
      const f = this.fissures[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        this.fissures.splice(i, 1);
        continue;
      }

      // Sink back into ground when fading out
      const prog = f.life / f.maxLife;
      if (prog < 0.4) {
        f.mesh.position.y = (prog / 0.4) * f.initialY;
      }
    }

    // 4. Hiệu ứng có thời gian (addFx)
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.timer += dt;
      if (f.timer < 0) continue; // đang chờ (delay)
      const k = Math.min(1, f.timer / f.duration);
      f.tick(k);
      if (k >= 1) {
        f.dispose();
        this.fx.splice(i, 1);
      }
    }

    // 5. Update Dash Ghosts
    for (let i = this.dashGhostMeshes.length - 1; i >= 0; i--) {
      const g = this.dashGhostMeshes[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        g.mesh.material.dispose();
        this.dashGhostMeshes.splice(i, 1);
        continue;
      }
      const progress = g.life / g.maxLife;
      g.mesh.material.opacity = progress * 0.65;
    }
  }
}
