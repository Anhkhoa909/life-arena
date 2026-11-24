import * as THREE from 'three';

export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.dashGhostMeshes = [];
    this.shockwaves = [];
    this.fissures = [];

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

  // --- CHIÊU 1: SLAM SHOCKWAVE & GROUND CRACK (Z) ---
  spawnSlamImpact(pos, radius = 5.0) {
    // 1. Expanding shockwave ring
    const ringGeo = new THREE.RingGeometry(0.5, 1.2, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.copy(pos);
    ringMesh.position.y = 0.08;
    this.scene.add(ringMesh);

    this.shockwaves.push({
      mesh: ringMesh,
      maxRadius: radius * 1.3,
      currentRadius: 1.0,
      speed: 18.0,
      opacity: 0.9,
      life: 0.45,
      maxLife: 0.45
    });

    // 2. Earth debris stones popping into the air
    const debrisCount = 18;
    for (let i = 0; i < debrisCount; i++) {
      const size = 0.2 + Math.random() * 0.3;
      const geo = new THREE.BoxGeometry(size, size, size);
      const mat = new THREE.MeshStandardMaterial({
        color: Math.random() > 0.5 ? 0x444b5d : 0xff9900,
        roughness: 0.7
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.position.y = 0.2;

      const angle = (i / debrisCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 4.0 + Math.random() * 8.0;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        6.0 + Math.random() * 7.0, // Pop up
        Math.sin(angle) * speed
      );

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        life: 0.7,
        maxLife: 0.7,
        growth: -0.8
      });
    }
  }

  // --- CHIÊU 2: DẬM ĐẤT NỨT NẺ & RUNG CHẤN KÉO VỀ (X) ---
  spawnFissureTrail(startPos, endPos) {
    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    const length = dir.length();
    dir.normalize();

    // Spawn jagged rock spikes along the trail
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const spikePos = startPos.clone().addScaledVector(dir, t * length);
      
      const spikeHeight = 0.8 + Math.random() * 0.9;
      const geo = new THREE.ConeGeometry(0.35, spikeHeight, 5);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x004466,
        roughness: 0.4
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(spikePos);
      mesh.position.y = spikeHeight * 0.5;
      mesh.rotation.y = Math.random() * Math.PI;
      mesh.rotation.z = (Math.random() - 0.5) * 0.3;

      this.scene.add(mesh);
      this.fissures.push({
        mesh,
        life: 0.8,
        maxLife: 0.8,
        initialY: spikeHeight * 0.5
      });
    }

    // Converging pull particles flowing back towards startPos
    const pullCount = 14;
    for (let i = 0; i < pullCount; i++) {
      const geo = new THREE.PlaneGeometry(0.4, 0.4);
      const mat = new THREE.MeshBasicMaterial({
        map: this.particleTexture,
        transparent: true,
        opacity: 0.85,
        color: 0x00ffff
      });
      const mesh = new THREE.Mesh(geo, mat);
      const spawnP = endPos.clone().add(new THREE.Vector3(
        (Math.random() - 0.5) * 3.0,
        0.5 + Math.random() * 1.5,
        (Math.random() - 0.5) * 3.0
      ));
      mesh.position.copy(spawnP);

      const toStart = new THREE.Vector3().subVectors(startPos, spawnP).normalize();
      const vel = toStart.multiplyScalar(16.0);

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

  // --- CHIÊU CUỐI: GẦM THÉT SÓNG ÂM KHỔNG LỒ (ROAR) ---
  spawnRoarBlast(pos, radius = 10.0) {
    // 3 Concentric blast rings with delay
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        const ringGeo = new THREE.RingGeometry(0.8, 1.6, 64);
        const ringMat = new THREE.MeshBasicMaterial({
          color: i === 0 ? 0xff0055 : (i === 1 ? 0xff5500 : 0xffcc00),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          depthWrite: false
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.copy(pos);
        ringMesh.position.y = 0.15 + i * 0.05;
        this.scene.add(ringMesh);

        this.shockwaves.push({
          mesh: ringMesh,
          maxRadius: radius,
          currentRadius: 1.2,
          speed: 24.0,
          opacity: 0.95,
          life: 0.6,
          maxLife: 0.6
        });
      }, i * 90);
    }

    // Roar sonic sparks flying upward
    const sparkCount = 24;
    for (let i = 0; i < sparkCount; i++) {
      const geo = new THREE.BoxGeometry(0.18, 0.4, 0.18);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff3344 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.position.y = 1.0;

      const angle = (i / sparkCount) * Math.PI * 2;
      const speed = 7.0 + Math.random() * 8.0;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        5.0 + Math.random() * 9.0, // Massive upward explosion
        Math.sin(angle) * speed
      );

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 0.8,
        maxLife: 0.8,
        growth: -0.6
      });
    }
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
  spawnDashGhost(characterGroup) {
    characterGroup.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const ghostMat = new THREE.MeshBasicMaterial({
          color: 0x00e5ff,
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
    // 1. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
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
        sw.mesh.geometry.dispose();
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

    // 4. Update Dash Ghosts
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
