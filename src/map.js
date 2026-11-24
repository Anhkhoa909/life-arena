import * as THREE from 'three';
import { MAP, FOUNTAIN } from './skillConfig.js';

// ========================================================
// BẢN ĐỒ 1 ĐƯỜNG (1v1)
// Đường chạy dọc trục Z: phe Xanh ở +Z (dưới màn hình), phe Đỏ ở -Z (trên).
// Gồm: sàn đường, tường hai bên, sông giữa, bụi cỏ, bệ nhà chính hai phe.
// ========================================================
export class LaneMap {
  constructor(scene) {
    this.scene = scene;
    this.bushMeshes = [];
    this.build();
  }

  createGridTexture(repeatX, repeatY) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#141824';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#181d2c';
    ctx.fillRect(4, 4, size - 8, size - 8);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, size, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    return texture;
  }

  build() {
    const scene = this.scene;
    const hw = MAP.halfWidth;
    const hl = MAP.halfLength;

    // 1. Không khí & ánh sáng
    scene.background = new THREE.Color(0x0a0c14);
    scene.fog = new THREE.FogExp2(0x0a0c14, 0.008);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));

    // Đèn chính đi theo người chơi để bóng đổ luôn sắc nét quanh khu vực đang đánh
    this.sun = new THREE.DirectionalLight(0xddeeff, 1.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 200;
    const sd = 45;
    this.sun.shadow.camera.left = -sd;
    this.sun.shadow.camera.right = sd;
    this.sun.shadow.camera.top = sd;
    this.sun.shadow.camera.bottom = -sd;
    this.sun.shadow.bias = -0.0005;
    scene.add(this.sun);
    scene.add(this.sun.target);

    const fill = new THREE.DirectionalLight(0x0088ff, 0.8);
    fill.position.set(-40, 30, -40);
    scene.add(fill);

    // 2. Nền ngoài bản đồ
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: 0x07090f, roughness: 0.9 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.02;
    outer.receiveShadow = true;
    scene.add(outer);

    // 3. Sàn đường
    const laneW = hw * 2;
    const laneL = hl * 2;
    const lane = new THREE.Mesh(
      new THREE.PlaneGeometry(laneW, laneL),
      new THREE.MeshStandardMaterial({ map: this.createGridTexture(laneW / 4, laneL / 4), roughness: 0.45, metalness: 0.2 })
    );
    lane.rotation.x = -Math.PI / 2;
    lane.receiveShadow = true;
    scene.add(lane);

    // Nửa sân tô nhẹ màu phe
    for (const [team, sign] of [['blue', 1], ['red', -1]]) {
      const tint = new THREE.Mesh(
        new THREE.PlaneGeometry(laneW, hl - 4),
        new THREE.MeshBasicMaterial({
          color: team === 'blue' ? 0x1e6bff : 0xff2d4a,
          transparent: true, opacity: 0.05, depthWrite: false
        })
      );
      tint.rotation.x = -Math.PI / 2;
      tint.position.set(0, 0.01, sign * (hl / 2 + 2));
      scene.add(tint);
    }

    // 4. Sông giữa bản đồ
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(laneW, 8),
      new THREE.MeshBasicMaterial({ color: 0x1fb6ff, transparent: true, opacity: 0.18, depthWrite: false })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.y = 0.015;
    scene.add(river);

    // 5. Tường hai bên + hai đầu
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161a26, roughness: 0.7, metalness: 0.2 });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const wallH = 3.5;
    const addWall = (w, d, x, z) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
      wall.position.set(x, wallH / 2, z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      scene.add(wall);
    };
    addWall(3, laneL + 6, -(hw + 1.5), 0);
    addWall(3, laneL + 6, hw + 1.5, 0);
    addWall(laneW, 3, 0, -(hl + 1.5));
    addWall(laneW, 3, 0, hl + 1.5);

    // Viền neon mảnh ở mép trong đỉnh tường
    const addNeon = (w, d, x, z) => {
      const neon = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), neonMat);
      neon.position.set(x, wallH + 0.04, z);
      scene.add(neon);
    };
    addNeon(0.22, laneL + 0.4, -(hw + 0.11), 0);
    addNeon(0.22, laneL + 0.4, hw + 0.11, 0);
    addNeon(laneW, 0.22, 0, -(hl + 0.11));
    addNeon(laneW, 0.22, 0, hl + 0.11);

    // 6. Bệ nhà chính hai phe
    for (const [team, sign] of [['blue', 1], ['red', -1]]) {
      const color = team === 'blue' ? 0x2f8cff : 0xff3355;
      const z = sign * MAP.spawnZ;

      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(FOUNTAIN.radius, 48),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0, 0.03, z);
      scene.add(pad);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(FOUNTAIN.radius - 0.35, FOUNTAIN.radius, 64),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.04, z);
      scene.add(ring);

      const glow = new THREE.PointLight(color, 3, 22, 2);
      glow.position.set(0, 4, z);
      scene.add(glow);
    }

    // 7. Bụi cỏ
    MAP.bushes.forEach((b) => this.buildBush(b));
  }

  buildBush(b) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    this.scene.add(group);

    // Nền cỏ sẫm
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(b.w, b.d),
      new THREE.MeshStandardMaterial({ color: 0x123d22, roughness: 0.9 })
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.02;
    patch.receiveShadow = true;
    group.add(patch);

    // Ngọn cỏ (instanced cho nhẹ)
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x2fa35a,
      emissive: 0x0b3318,
      roughness: 0.7,
      transparent: true,
      opacity: 1
    });
    const bladeGeo = new THREE.ConeGeometry(0.32, 2.6, 5);
    bladeGeo.translate(0, 1.3, 0);
    const count = Math.round(b.w * b.d * 1.6);
    const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      p.set((Math.random() - 0.5) * b.w * 0.95, 0, (Math.random() - 0.5) * b.d * 0.95);
      e.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI, (Math.random() - 0.5) * 0.5);
      q.setFromEuler(e);
      const h = 0.75 + Math.random() * 0.5;
      s.set(1, h, 1);
      m.compose(p, q, s);
      blades.setMatrixAt(i, m);
      color.setHSL(0.36 + Math.random() * 0.05, 0.55, 0.32 + Math.random() * 0.12);
      blades.setColorAt(i, color);
    }
    blades.castShadow = true;
    group.add(blades);

    this.bushMeshes.push({ group, blades, mat: bladeMat, time: Math.random() * 10 });
  }

  // playerPos: để đèn đi theo; playerBush: bụi người chơi đang đứng (làm cỏ trong suốt bớt)
  update(dt, playerPos, playerBush = -1) {
    if (playerPos) {
      this.sun.position.set(playerPos.x + 40, 70, playerPos.z + 30);
      this.sun.target.position.set(playerPos.x, 0, playerPos.z);
    }
    this.bushMeshes.forEach((bm, i) => {
      bm.time += dt;
      // Lắc nhẹ cho sống động
      bm.blades.rotation.z = Math.sin(bm.time * 1.3) * 0.02;
      const goal = i === playerBush ? 0.45 : 1;
      bm.mat.opacity = THREE.MathUtils.lerp(bm.mat.opacity, goal, Math.min(1, 8 * dt));
      bm.mat.depthWrite = bm.mat.opacity > 0.95;
    });
  }
}
