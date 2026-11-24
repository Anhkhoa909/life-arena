import * as THREE from 'three';

export class TestingArena {
  constructor(scene) {
    this.scene = scene;
    this.buildMap();
  }

  // Create high-tech procedural grid texture (Roblox Battlegrounds / JJS Void Arena style)
  createGridTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base dark tile
    ctx.fillStyle = '#141824';
    ctx.fillRect(0, 0, size, size);

    // Inner subtle tile fill
    ctx.fillStyle = '#181d2c';
    ctx.fillRect(8, 8, size - 16, size - 16);

    // Grid border lines (neon cyan subtle glow)
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, size, size);

    // Subtle center cross inside each tile
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 - 20, size / 2);
    ctx.lineTo(size / 2 + 20, size / 2);
    ctx.moveTo(size / 2, size / 2 - 20);
    ctx.lineTo(size / 2, size / 2 + 20);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(50, 50); // 50x50 tiles
    return texture;
  }

  buildMap() {
    // 1. Atmosphere / Fog
    this.scene.background = new THREE.Color(0x0a0c14);
    this.scene.fog = new THREE.FogExp2(0x0a0c14, 0.009);

    // 2. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xddeeff, 1.6);
    dirLight.position.set(40, 70, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 200;
    const shadowD = 60;
    dirLight.shadow.camera.left = -shadowD;
    dirLight.shadow.camera.right = shadowD;
    dirLight.shadow.camera.top = shadowD;
    dirLight.shadow.camera.bottom = -shadowD;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    // Blue fill light for anime contrast
    const fillLight = new THREE.DirectionalLight(0x0088ff, 0.8);
    fillLight.position.set(-40, 30, -40);
    this.scene.add(fillLight);

    // 3. Grid Floor (160 x 160 units wide testing area)
    const gridTexture = this.createGridTexture();
    const floorGeo = new THREE.PlaneGeometry(160, 160);
    const floorMat = new THREE.MeshStandardMaterial({
      map: gridTexture,
      roughness: 0.45,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 4. Center Battle Ring (stylish glowing circle)
    const ringGeo = new THREE.RingGeometry(18, 18.5, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);

    // 5. Arena Boundary Pillars (Pillars around the edge)
    const pillarGeo = new THREE.BoxGeometry(2.5, 12, 2.5);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1f2434,
      roughness: 0.5,
      metalness: 0.3
    });
    const pillarLightMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });

    const radius = 65;
    const count = 16;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(x, 6, z);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.scene.add(pillar);

      // Light ring on pillar
      const lightBand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.4, 2.6), pillarLightMat);
      lightBand.position.set(x, 9.5, z);
      this.scene.add(lightBand);
    }
  }
}
