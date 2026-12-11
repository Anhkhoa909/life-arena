import * as THREE from 'three';
import { MAP, FOUNTAIN, laneHalfWidthAt } from './skillConfig.js';

// ========================================================
// BẢN ĐỒ 1 ĐƯỜNG (1v1 / 2v2)
// Đường chạy dọc trục Z: phe Xanh ở +Z (dưới màn hình), phe Đỏ ở -Z (trên).
// Giữa bản đồ phình ra hình thoi (laneHalfWidthAt) để rộng chỗ tung chiêu.
// Gồm: sàn đá lát, vách đá hai bên, suối giữa, bụi cỏ, bệ nhà chính,
// đuốc màu phe, cây / đá trang trí bên ngoài. Toàn bộ hoạ tiết vẽ bằng canvas (không cần ảnh).
// ========================================================

// Số ngẫu nhiên có hạt giống: bản đồ giống nhau mỗi lần vào trận (và giữa 2 máy khi chơi qua mạng)
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(canvas, repeat) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.repeat.set(repeat, repeat);
  return tex;
}

// Đá lát: ô đá méo nhẹ, mạch vữa sẫm, rêu ở mạch, vết nứt, lốm đốm
function createStoneTexture(rand) {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#26231f';
  ctx.fillRect(0, 0, size, size);

  // Vẽ 1 hình lặp lại ở 9 vị trí (trái/phải/trên/dưới) để ảnh ghép liền mạch
  const wrapped = (draw) => {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      ctx.save(); ctx.translate(ox, oy); draw(); ctx.restore();
    }
  };
  ctx.fillStyle = '#4a443b';                      // vữa sáng vừa, không đen kịt
  ctx.fillRect(0, 0, size, size);

  // Hàng đá so le, mỗi hàng cao khác nhau, viên dài ngắn khác nhau (không ra bàn cờ)
  const rowHeights = [];
  let total = 0;
  while (total < size) { const h = 70 + rand() * 60; rowHeights.push(h); total += h; }
  const scaleY = size / total;
  let y = 0;
  for (const rh0 of rowHeights) {
    const rh = rh0 * scaleY;
    let x = -rand() * 120;
    while (x < size) {
      const w = 80 + rand() * 110;
      const x0 = x, y0 = y, gap = 2.5 + rand() * 1.5;
      const jj = () => (rand() - 0.5) * 7;
      const pts = [
        [x0 + gap + jj(), y0 + gap + jj()], [x0 + w * 0.5 + jj(), y0 + gap + jj() * 0.5],
        [x0 + w - gap + jj(), y0 + gap + jj()], [x0 + w - gap + jj(), y0 + rh - gap + jj()],
        [x0 + w * 0.5 + jj(), y0 + rh - gap + jj() * 0.5], [x0 + gap + jj(), y0 + rh - gap + jj()]
      ];
      const hue = 28 + rand() * 16, sat = 6 + rand() * 9, lig = 40 + rand() * 9;
      wrapped(() => {
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lig}%)`;
        ctx.fill();
        ctx.save();
        ctx.clip();
        // Mặt đá hơi lồi: sáng giữa, tối mép
        const g = ctx.createRadialGradient(x0 + w * 0.45, y0 + rh * 0.4, 4, x0 + w / 2, y0 + rh / 2, Math.max(w, rh) * 0.7);
        g.addColorStop(0, 'rgba(255,250,240,0.10)');
        g.addColorStop(1, 'rgba(0,0,0,0.20)');
        ctx.fillStyle = g;
        ctx.fillRect(x0, y0, w, rh);
        ctx.restore();
      });
      x += w;
    }
    y += rh;
  }
  // Lốm đốm + vết nứt rải khắp
  for (let k = 0; k < 9000; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
  for (let k = 0; k < 14; k++) {
    let cx = rand() * size, cy = rand() * size;
    ctx.strokeStyle = 'rgba(30,24,18,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) { cx += (rand() - 0.5) * 26; cy += (rand() - 0.5) * 26; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  // Rêu lấm tấm dọc mạch
  for (let k = 0; k < 160; k++) {
    const x = rand() * size, yy = rand() * size;
    ctx.fillStyle = `rgba(${70 + rand() * 30}, ${95 + rand() * 30}, ${45 + rand() * 15}, ${0.15 + rand() * 0.25})`;
    const rr = 1.5 + rand() * 3.5;
    wrapped(() => { ctx.beginPath(); ctx.arc(x, yy, rr, 0, Math.PI * 2); ctx.fill(); });
  }
  return cv;
}

// Mảng loang cỡ lớn (đất, rêu, chỗ sáng/tối) phủ lên sàn -> sàn không lặp lại đều đều
function createGrimeTexture(rand) {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  for (let k = 0; k < 70; k++) {
    const x = rand() * size, y = rand() * size, r = 25 + rand() * 90;
    const kind = rand();
    const col = kind < 0.45 ? '40,32,22' : kind < 0.75 ? '52,72,34' : '235,225,205';
    const a = kind < 0.75 ? 0.22 + rand() * 0.2 : 0.08;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  return cv;
}

// Cỏ ngoài bản đồ: nền xanh sẫm + nét cỏ nhiều sắc độ + mảng đất
function createGrassTexture(rand) {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#2c4423';
  ctx.fillRect(0, 0, size, size);
  for (let k = 0; k < 26; k++) {
    const x = rand() * size, y = rand() * size, r = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dirt = rand() < 0.3;
    g.addColorStop(0, dirt ? 'rgba(80,62,40,0.35)' : `rgba(${50 + rand() * 30},${80 + rand() * 30},${35},0.35)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      ctx.save(); ctx.translate(ox, oy); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }
  }
  for (let k = 0; k < 5000; k++) {
    const x = rand() * size, y = rand() * size;
    ctx.strokeStyle = `hsla(${85 + rand() * 30}, ${35 + rand() * 25}%, ${18 + rand() * 22}%, 0.8)`;
    ctx.lineWidth = 1 + rand();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y - 3 - rand() * 6);
    ctx.stroke();
  }
  return cv;
}

// Mặt nước suối: gợn sóng chảy theo X, bọt trắng sát hai bờ, nhìn xuyên thấy đá đáy
const WATER_VERT = /* glsl */`
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const WATER_FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  varying vec2 vUv;
  varying vec3 vWorld;
  float wave(vec2 p) {
    return sin(p.x * 0.9 + uTime * 1.6) * 0.5 + sin(p.y * 1.7 - p.x * 0.4 + uTime * 1.1) * 0.35
         + sin((p.x + p.y) * 2.3 + uTime * 2.4) * 0.15;
  }
  void main() {
    vec2 p = vWorld.xz;
    float w = wave(p);
    float edge = abs(vUv.y - 0.5) * 2.0;                 // 0 giữa dòng -> 1 sát bờ
    vec3 col = mix(uDeep, uShallow, smoothstep(0.2, 1.0, edge) * 0.7 + w * 0.12);
    float spark = smoothstep(0.82, 1.0, w * 0.5 + 0.5 + sin(p.x * 3.1 - uTime * 3.0) * 0.08);
    col += spark * 0.22;
    float foam = smoothstep(0.78, 0.98, edge + sin(p.x * 1.3 + uTime * 2.0) * 0.06);
    col = mix(col, vec3(0.85, 0.95, 1.0), foam * 0.6);
    float alpha = mix(0.62, 0.85, foam) + spark * 0.1;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

// Sàn bàn cờ đá cẩm thạch đen / trắng ngà (Sảnh Khiêu Vũ): 8x8 ô, vân đá mảnh, mạch vàng mờ
function createMarbleCheckTexture(rand) {
  const size = 512, n = 8, t = size / n;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const dark = (i + j) % 2 === 1;
    ctx.fillStyle = dark ? '#17151b' : '#ece4d4';
    ctx.fillRect(i * t, j * t, t, t);
    // Vân đá: vài nét cong mảnh
    ctx.strokeStyle = dark ? 'rgba(120,110,140,0.22)' : 'rgba(150,130,110,0.28)';
    ctx.lineWidth = 1 + rand();
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(i * t + rand() * t, j * t);
      ctx.bezierCurveTo(i * t + rand() * t, j * t + t * 0.35, i * t + rand() * t, j * t + t * 0.65, i * t + rand() * t, j * t + t);
      ctx.stroke();
    }
  }
  // Mạch vàng mờ giữa các ô
  ctx.strokeStyle = 'rgba(200,160,70,0.55)';
  ctx.lineWidth = 2;
  for (let k = 0; k <= n; k++) {
    ctx.beginPath(); ctx.moveTo(k * t, 0); ctx.lineTo(k * t, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k * t); ctx.lineTo(size, k * t); ctx.stroke();
  }
  return cv;
}

// Thảm đỏ rượu hoa văn thoi vàng mờ (nền bên ngoài đường, Sảnh Khiêu Vũ)
function createCarpetTexture() {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#3a0c18';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(214,170,80,0.22)';
  ctx.lineWidth = 3;
  const h = size / 2;
  for (const [cx, cy] of [[h, h], [0, 0], [size, 0], [0, size], [size, size]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy - h * 0.7); ctx.lineTo(cx + h * 0.7, cy); ctx.lineTo(cx, cy + h * 0.7); ctx.lineTo(cx - h * 0.7, cy); ctx.closePath(); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(214,170,80,0.3)';
  ctx.fillRect(h - 6, h - 6, 12, 12);
  return cv;
}

export class LaneMap {
  // opts.theme: null = thung lũng đá (mặc định) · 'ballroom' = Sảnh Khiêu Vũ (sự kiện Đại Tiệc).
  // Chủ đề chỉ đổi phần nhìn; hình đường, bụi núp, trụ... giữ nguyên (không đổi luật chơi).
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.theme = opts.theme ?? null;
    this.bushMeshes = [];
    this.flames = [];
    this.time = 0;
    this.rand = seededRandom(20261128);
    this.build();
  }

  get ballroom() { return this.theme === 'ballroom'; }

  // Đường viền vùng đi được (cạnh phải, từ +Z xuống -Z); cạnh trái là đối xứng
  outlineRight() {
    const hw = MAP.halfWidth, M = MAP.midHalfWidth, hl = MAP.halfLength;
    return [[hw, hl], [hw, MAP.diamondEnd], [M, MAP.diamondFlat], [M, -MAP.diamondFlat], [hw, -MAP.diamondEnd], [hw, -hl]];
  }

  // Các đoạn mép đường: điểm đầu/cuối, trung điểm, độ dài, góc xoay quanh Y (trục dọc đoạn),
  // pháp tuyến (nx, nz) hướng RA NGOÀI. withEnds: thêm 2 mép cuối sau nhà chính.
  wallSegments(withEnds = false) {
    const right = this.outlineRight();
    const raw = [];
    for (const side of [1, -1]) {
      for (let i = 0; i < right.length - 1; i++) {
        raw.push([side * right[i][0], right[i][1], side * right[i + 1][0], right[i + 1][1], side]);
      }
    }
    if (withEnds) {
      const hw = MAP.halfWidth, hl = MAP.halfLength;
      raw.push([-hw, hl, hw, hl, 0], [-hw, -hl, hw, -hl, 0]);
    }
    return raw.map(([x1, z1, x2, z2, side]) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
      let nx = tz, nz = -tx;
      if (side === 0) { nx = 0; nz = Math.sign(z1); }
      else if (nx * side < 0) { nx = -nx; nz = -nz; }
      return { x1, z1, x2, z2, len, nx, nz, mx: (x1 + x2) / 2, mz: (z1 + z2) / 2, angle: Math.atan2(tx, tz) };
    });
  }

  // Điểm (x, z) nằm ngoài vùng đi được, cách mép ít nhất `margin`
  isOutside(x, z, margin) {
    return Math.abs(z) > MAP.halfLength + margin || Math.abs(x) > laneHalfWidthAt(z) + margin;
  }

  build() {
    this.buildAtmosphere();
    if (this.ballroom) {
      this.buildCarpet();
      this.buildMarbleFloor();
      this.buildDanceInlay();
      this.buildPalaceWalls();
      this.buildBases();
      this.buildTorches();
      this.buildBanquet();
      MAP.bushes.forEach((b) => this.buildCurtain(b));
      return;
    }
    this.buildGround();
    this.buildLaneFloor();
    this.buildRiver();
    this.buildCliffs();
    this.buildBases();
    this.buildTorches();
    this.buildScenery();
    MAP.bushes.forEach((b) => this.buildBush(b));
  }

  // ---------- 1. Bầu trời, sương, ánh sáng ----------
  buildAtmosphere() {
    const scene = this.scene;
    const B = this.ballroom; // Sảnh Khiêu Vũ: tối đỏ rượu, đèn chùm vàng ấm, ánh hồng phụ
    scene.background = new THREE.Color(B ? 0x14070d : 0x1a2433);
    scene.fog = new THREE.FogExp2(B ? 0x14070d : 0x1a2433, 0.0065);

    scene.add(new THREE.HemisphereLight(B ? 0xffe2c4 : 0xa8c8ff, B ? 0x2a0a12 : 0x3a3024, 0.95));
    scene.add(new THREE.AmbientLight(0xffffff, 0.22));

    // Mặt trời chiều ấm, đi theo người chơi để bóng đổ luôn sắc nét quanh khu vực đang đánh
    this.sun = new THREE.DirectionalLight(B ? 0xffd9a0 : 0xffe0b5, 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 200;
    const sd = 48;
    this.sun.shadow.camera.left = -sd;
    this.sun.shadow.camera.right = sd;
    this.sun.shadow.camera.top = sd;
    this.sun.shadow.camera.bottom = -sd;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    scene.add(this.sun);
    scene.add(this.sun.target);

    // Ánh sáng phụ xanh lạnh từ phía ngược lại -> khối có chiều sâu
    const fill = new THREE.DirectionalLight(B ? 0xff7aa8 : 0x6f9cff, 0.45);
    fill.position.set(-40, 30, -40);
    scene.add(fill);
  }

  // ---------- 2. Nền cỏ bên ngoài ----------
  buildGround() {
    const tex = canvasTexture(createGrassTexture(this.rand), 50);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: 0xcfd8c4 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  // ---------- 3. Sàn đá lát hình đường + thoi ----------
  buildLaneFloor() {
    const right = this.outlineRight();
    const shape = new THREE.Shape();
    // Toạ độ shape (x, y) -> thế giới (x, -y) sau khi xoay -90° quanh X
    right.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    [...right].reverse().forEach(([x, z]) => shape.lineTo(-x, -z));
    shape.closePath();

    const stone = canvasTexture(createStoneTexture(this.rand));
    stone.repeat.set(1 / 12, 1 / 12);           // UV = mét -> 1 ảnh phủ 12m (viên đá ~2-4m)
    const bump = stone.clone();
    bump.colorSpace = THREE.NoColorSpace;
    bump.needsUpdate = true;

    // Lớp loang lớn (đất, rêu) trộn thẳng trong shader của sàn, lặp 70m một lần
    // -> mắt không thấy hoạ tiết lặp, mà không phải vẽ thêm một lớp trong suốt phủ cả sàn
    const grime = canvasTexture(createGrimeTexture(this.rand));
    const floorMat = new THREE.MeshStandardMaterial({ map: stone, bumpMap: bump, bumpScale: 1.2, roughness: 0.9, metalness: 0.02, color: 0xd9d2c4 });
    floorMat.onBeforeCompile = (sh) => {
      sh.uniforms.grimeMap = { value: grime };
      sh.fragmentShader = 'uniform sampler2D grimeMap;\n' + sh.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 grimeCol = texture2D(grimeMap, vMapUv * (12.0 / 70.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, grimeCol.rgb, grimeCol.a);`
      );
    };
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Viền đất sẫm sát vách (che chỗ đá lát gặp vách cho tự nhiên)
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x1b1712, transparent: true, opacity: 0.45, depthWrite: false });
    for (const seg of this.wallSegments()) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.6, seg.len + 0.8), edgeMat);
      strip.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.rotation.y = seg.angle;
      holder.position.set(seg.mx - seg.nx * 0.6, 0.012, seg.mz - seg.nz * 0.6);
      holder.add(strip);
      this.scene.add(holder);
    }

    // Vạch mờ màu phe trước mỗi trụ (dễ nhận nửa sân)
    for (const [team, sign] of [['blue', 1], ['red', -1]]) {
      const color = team === 'blue' ? 0x3d8bff : 0xff4060;
      const band = new THREE.Mesh(
        new THREE.PlaneGeometry(MAP.halfWidth * 2, 0.5),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false })
      );
      band.rotation.x = -Math.PI / 2;
      band.position.set(0, 0.014, sign * (MAP.diamondEnd + 0.5));
      this.scene.add(band);
    }
  }

  // ---------- 4. Suối cắt ngang giữa bản đồ ----------
  buildRiver() {
    const M = MAP.midHalfWidth;
    const depth = 8;
    // Đáy suối sẫm hơn (nước trong, nhìn thấy đáy)
    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(M * 2, depth),
      new THREE.MeshBasicMaterial({ color: 0x0d2a33, transparent: true, opacity: 0.55, depthWrite: false })
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = 0.006;
    this.scene.add(bed);

    this.waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(0x1a6f8c) },
        uShallow: { value: new THREE.Color(0x58cfe0) }
      },
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      depthWrite: false
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(M * 2, depth, 1, 1), this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.02;
    this.scene.add(water);

    // Sỏi dọc hai bờ (trang trí, không cản đường)
    const pebbleGeo = new THREE.DodecahedronGeometry(1, 0);
    const n = 70;
    const pebbles = new THREE.InstancedMesh(pebbleGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const c = new THREE.Color();
    const r = this.rand;
    for (let i = 0; i < n; i++) {
      const bank = i % 2 ? 1 : -1;
      p.set((r() - 0.5) * (M * 2 - 2), 0.02, bank * (depth / 2 + (r() - 0.5) * 0.8));
      e.set(r() * 3, r() * 3, r() * 3);
      q.setFromEuler(e);
      const k = 0.18 + r() * 0.3;
      s.set(k * 1.4, k * 0.45, k);
      m.compose(p, q, s);
      pebbles.setMatrixAt(i, m);
      pebbles.setColorAt(i, c.setHSL(0.08 + r() * 0.05, 0.08, 0.35 + r() * 0.2));
    }
    pebbles.receiveShadow = true;
    this.scene.add(pebbles);
  }

  // ---------- 5. Vách đá hai bên theo hình thoi + hai đầu ----------
  buildCliffs() {
    const placements = [];
    const r = this.rand;
    for (const { x1, z1, x2, z2, len, nx, nz } of this.wallSegments(true)) {
      // Hàng 1: đá sát mép (vách chính) · hàng 2: đá to, cao phía sau
      for (const [row, step, off, sMin, sMax, hMin, hMax] of [
        [0, 1.5, 1.9, 1.7, 2.6, 2.4, 4.2],
        [1, 2.6, 5.2, 2.8, 4.2, 4.0, 7.0]
      ]) {
        const count = Math.ceil(len / step) + 1;
        for (let k = 0; k <= count; k++) {
          const t = k / count;
          const sxz = sMin + r() * (sMax - sMin);
          // Hàng sát mép: lùi tâm theo bán kính để mặt đá vừa chạm mép (không lấn vào chỗ đi được)
          const o = row === 0 ? sxz * 1.15 + r() * 0.5 : off + sxz * 0.6 + r() * 1.2;
          const along = (r() - 0.5) * 0.6;
          placements.push({
            x: x1 + (x2 - x1) * t + nx * o + (nz) * along,
            z: z1 + (z2 - z1) * t + nz * o - (nx) * along,
            sxz,
            sy: hMin + r() * (hMax - hMin),
            row
          });
        }
      }
    }

    const geo = new THREE.DodecahedronGeometry(1, 0);
    // Làm méo khối cho giống đá tự nhiên. Đỉnh trùng vị trí phải méo giống nhau
    // (hình không dùng chỉ số đỉnh chung) -> băm theo toạ độ, tránh bề mặt rách / nhăn như giấy vò.
    const pos = geo.attributes.position;
    const jitter = new Map();
    const vr = seededRandom(77);
    for (let i = 0; i < pos.count; i++) {
      const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
      if (!jitter.has(key)) jitter.set(key, 0.85 + vr() * 0.3);
      const f = jitter.get(key);
      pos.setXYZ(i, pos.getX(i) * f, Math.max(-0.5, pos.getY(i)) * f, pos.getZ(i) * f);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
    const rocks = new THREE.InstancedMesh(geo, mat, placements.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const c = new THREE.Color();
    placements.forEach((pl, i) => {
      p.set(pl.x, pl.sy * 0.35, pl.z);
      e.set((r() - 0.5) * 0.3, r() * Math.PI * 2, (r() - 0.5) * 0.3);
      q.setFromEuler(e);
      s.set(pl.sxz * (0.9 + r() * 0.3), pl.sy * 0.5, pl.sxz * (0.9 + r() * 0.3));
      m.compose(p, q, s);
      rocks.setMatrixAt(i, m);
      c.setHSL(0.08 + r() * 0.05, 0.05 + r() * 0.06, (pl.row ? 0.15 : 0.19) + r() * 0.07);
      rocks.setColorAt(i, c);
    });
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    this.scene.add(rocks);

    // Rêu phủ đỉnh vách: khối dẹt xanh trên một phần đá hàng sau
    const mossIdx = placements.map((pl, i) => i).filter((i) => placements[i].row === 1 && r() < 0.35);
    const moss = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), mossIdx.length);
    mossIdx.forEach((idx, i) => {
      const pl = placements[idx];
      p.set(pl.x, pl.sy * 0.72, pl.z);
      q.setFromEuler(e.set(0, r() * 6, 0));
      s.set(pl.sxz * 0.5, 0.25, pl.sxz * 0.5);
      m.compose(p, q, s);
      moss.setMatrixAt(i, m);
      moss.setColorAt(i, c.setHSL(0.26 + r() * 0.05, 0.3, 0.12 + r() * 0.05));
    });
    this.scene.add(moss);
  }

  // ---------- 6. Bệ nhà chính hai phe + pha lê lớn sau lưng ----------
  buildBases() {
    for (const [team, sign] of [['blue', 1], ['red', -1]]) {
      const color = team === 'blue' ? 0x3d8bff : 0xff3d5a;
      const z = sign * MAP.spawnZ;

      // Bệ đá tròn sáng hơn sàn, viền khắc ngữ màu phe
      const dais = new THREE.Mesh(
        new THREE.CircleGeometry(FOUNTAIN.radius, 64),
        new THREE.MeshStandardMaterial({ color: 0x8b8578, roughness: 0.7, metalness: 0.1 })
      );
      dais.rotation.x = -Math.PI / 2;
      dais.position.set(0, 0.02, z);
      dais.receiveShadow = true;
      this.scene.add(dais);

      const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      for (const [r1, r2] of [[FOUNTAIN.radius - 0.45, FOUNTAIN.radius - 0.15], [FOUNTAIN.radius * 0.55, FOUNTAIN.radius * 0.55 + 0.18]]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 72), glowMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(0, 0.04, z);
        this.scene.add(ring);
      }
      // 8 khắc ngữ quanh bệ
      const runeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = FOUNTAIN.radius * 0.78;
        const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.1), runeMat);
        rune.rotation.x = -Math.PI / 2;
        rune.rotation.z = -a;
        rune.position.set(Math.cos(a) * rr, 0.035, z + Math.sin(a) * rr);
        this.scene.add(rune);
      }
      this.baseRings = this.baseRings || [];
      this.baseRings.push(glowMat);

      // Pha lê lớn sau vách cuối (nhìn thấy từ xa, không cản đường)
      const crystal = new THREE.Group();
      crystal.position.set(0, 0, sign * (MAP.halfLength + 8));
      const cMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3, flatShading: true });
      const main = new THREE.Mesh(new THREE.OctahedronGeometry(3, 0), cMat);
      main.scale.set(1, 2.4, 1);
      main.position.y = 9;
      crystal.add(main);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), cMat);
        shard.scale.set(1, 2.2, 1);
        shard.position.set(Math.cos(a) * 4, 2.4, Math.sin(a) * 4);
        shard.rotation.z = Math.cos(a) * 0.4;
        shard.rotation.x = -Math.sin(a) * 0.4;
        crystal.add(shard);
      }
      this.scene.add(crystal);
      (this.crystals = this.crystals || []).push(main);

      const glow = new THREE.PointLight(color, 4, 28, 2);
      glow.position.set(0, 5, z);
      this.scene.add(glow);
    }
  }

  // ---------- 7. Đuốc màu phe dọc vách ----------
  buildTorches() {
    // Sảnh Khiêu Vũ: chân nến vàng (lửa vẫn màu phe để dễ nhận nửa sân)
    const postMat = this.ballroom ? new THREE.MeshStandardMaterial({ color: 0xe0b24e, roughness: 0.45, metalness: 0.25, emissive: 0x4a3000 })
      : new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 0.9 });
    const bowlMat = this.ballroom ? new THREE.MeshStandardMaterial({ color: 0xf0c868, roughness: 0.4, metalness: 0.25, emissive: 0x4a3000 })
      : new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.6, metalness: 0.4 });
    const postGeo = new THREE.CylinderGeometry(0.16, 0.22, 2.4, 6);
    const bowlGeo = new THREE.CylinderGeometry(0.45, 0.25, 0.35, 8);
    const flameGeo = new THREE.ConeGeometry(0.32, 1.0, 7);
    const spots = [];
    for (const sign of [1, -1]) {
      for (const z of [50, 62, 74, 86]) for (const sx of [1, -1]) spots.push([sx * (MAP.halfWidth + 0.4), sign * z, sign]);
      // Hai góc nhọn của hình thoi
      for (const sx of [1, -1]) spots.push([sx * (MAP.midHalfWidth + 0.4), sign * MAP.diamondFlat, 0]);
    }
    for (const [x, z, sign] of spots) {
      const color = sign > 0 ? 0x5aa8ff : sign < 0 ? 0xff5a4a : 0xffb347;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 1.2;
      post.castShadow = true;
      g.add(post);
      const bowl = new THREE.Mesh(bowlGeo, bowlMat);
      bowl.position.y = 2.5;
      g.add(bowl);
      const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
      flame.position.y = 3.1;
      g.add(flame);
      const core = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xfff2c8 }));
      core.scale.setScalar(0.5);
      core.position.y = 2.95;
      g.add(core);
      this.scene.add(g);
      this.flames.push({ flame, core, phase: this.rand() * 10 });
    }
  }

  // ---------- 8. Cây, đá, bụi cỏ nhỏ bên ngoài đường ----------
  buildScenery() {
    const r = this.rand;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const c = new THREE.Color();

    // Cây thông kiểu cách điệu: thân + 3 tầng lá
    const trees = [];
    let guard = 0;
    // Chỉ trồng trong dải gần đường (xa hơn camera không nhìn tới)
    while (trees.length < 170 && guard++ < 6000) {
      const x = (r() - 0.5) * 140;
      const z = (r() - 0.5) * 240;
      if (!this.isOutside(x, z, 8)) continue;
      if (trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 9)) continue;
      trees.push({ x, z, k: 0.8 + r() * 0.8, rot: r() * Math.PI * 2 });
    }
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.4, 2.2, 5, 1, true);
    trunkGeo.translate(0, 1.1, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 1 }), trees.length);
    const tiers = [[2.4, 3.0, 2.4], [1.9, 2.6, 3.9], [1.3, 2.2, 5.2]];   // bán kính, cao, độ cao tâm
    const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
    const leaves = tiers.map(([rad, h, y]) => {
      const g = new THREE.ConeGeometry(rad, h, 7);
      g.translate(0, y, 0);
      return new THREE.InstancedMesh(g, leafMat, trees.length);
    });
    trees.forEach((t, i) => {
      p.set(t.x, 0, t.z);
      q.setFromEuler(e.set(0, t.rot, 0));
      s.setScalar(t.k);
      m.compose(p, q, s);
      trunks.setMatrixAt(i, m);
      c.setHSL(0.3 + r() * 0.08, 0.35 + r() * 0.2, 0.17 + r() * 0.1);
      for (const lv of leaves) { lv.setMatrixAt(i, m); lv.setColorAt(i, c); }
    });
    trunks.castShadow = true;
    this.scene.add(trunks);
    for (const lv of leaves) { lv.castShadow = true; lv.receiveShadow = true; this.scene.add(lv); }

    // Đá tảng rải rác
    const boulderGeo = new THREE.DodecahedronGeometry(1, 0);
    const nb = 110;
    const boulders = new THREE.InstancedMesh(boulderGeo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), nb);
    for (let i = 0, made = 0; made < nb && i < 4000; i++) {
      const x = (r() - 0.5) * 140, z = (r() - 0.5) * 240;
      if (!this.isOutside(x, z, 7)) continue;
      const k = 0.4 + r() * 1.4;
      p.set(x, k * 0.25, z);
      q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3));
      s.set(k * (1 + r() * 0.5), k * 0.7, k);
      m.compose(p, q, s);
      boulders.setMatrixAt(made, m);
      boulders.setColorAt(made, c.setHSL(0.08, 0.08, 0.3 + r() * 0.15));
      made++;
    }
    boulders.castShadow = true;
    this.scene.add(boulders);

    // Khóm cỏ nhỏ mọc sát chân vách (bên trong đường, thấp, không che tầm nhìn)
    const tuftGeo = new THREE.ConeGeometry(0.12, 0.7, 3, 1, true);
    tuftGeo.translate(0, 0.35, 0);
    const nt = 600;
    const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), nt);
    for (let i = 0; i < nt; i++) {
      let z = (r() - 0.5) * MAP.halfLength * 2;
      if (Math.abs(z) < 4.5) z += Math.sign(z || 1) * 5;   // không mọc giữa suối
      const side = r() < 0.5 ? -1 : 1;
      const x = side * (laneHalfWidthAt(z) - r() * 1.4);
      p.set(x, 0, z);
      q.setFromEuler(e.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6));
      s.setScalar(0.6 + r() * 0.8);
      m.compose(p, q, s);
      tufts.setMatrixAt(i, m);
      tufts.setColorAt(i, c.setHSL(0.25 + r() * 0.08, 0.45, 0.25 + r() * 0.12));
    }
    this.scene.add(tufts);
  }

  // ---------- 9. Bụi cỏ (núp được) ----------
  buildBush(b) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    this.scene.add(group);
    const r = this.rand;

    // Nền đất + cỏ sẫm, bo góc
    const shape = new THREE.Shape();
    const w = b.w / 2, d = b.d / 2, rad = Math.min(w, d) * 0.45;
    shape.moveTo(-w + rad, -d);
    shape.lineTo(w - rad, -d); shape.quadraticCurveTo(w, -d, w, -d + rad);
    shape.lineTo(w, d - rad); shape.quadraticCurveTo(w, d, w - rad, d);
    shape.lineTo(-w + rad, d); shape.quadraticCurveTo(-w, d, -w, d - rad);
    shape.lineTo(-w, -d + rad); shape.quadraticCurveTo(-w, -d, -w + rad, -d);
    const patch = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0x1c3a1a, roughness: 1 }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.022;
    patch.receiveShadow = true;
    group.add(patch);

    const mats = [];
    // Ngọn cỏ mảnh, cao (instanced)
    const bladeMat = new THREE.MeshStandardMaterial({ roughness: 0.75, transparent: true, opacity: 1 });
    mats.push(bladeMat);
    const bladeGeo = new THREE.ConeGeometry(0.2, 2.5, 4, 1, true);
    bladeGeo.translate(0, 1.25, 0);
    const count = Math.round(b.w * b.d * 2.4);
    const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      p.set((r() - 0.5) * b.w * 0.92, 0, (r() - 0.5) * b.d * 0.92);
      e.set((r() - 0.5) * 0.7, r() * Math.PI, (r() - 0.5) * 0.7);
      q.setFromEuler(e);
      s.set(1, 0.7 + r() * 0.55, 1);
      m.compose(p, q, s);
      blades.setMatrixAt(i, m);
      color.setHSL(0.24 + r() * 0.1, 0.5 + r() * 0.2, 0.26 + r() * 0.16);
      blades.setColorAt(i, color);
    }
    blades.castShadow = true;
    group.add(blades);

    // Khóm lá tròn xen giữa (cho dày, đỡ thưa)
    const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true, transparent: true, opacity: 1 });
    mats.push(leafMat);
    const nLeaf = Math.max(4, Math.round(b.w * b.d * 0.1));
    const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leafMat, nLeaf);
    for (let i = 0; i < nLeaf; i++) {
      const k = 0.7 + r() * 0.6;
      p.set((r() - 0.5) * b.w * 0.75, k * 0.6, (r() - 0.5) * b.d * 0.75);
      q.setFromEuler(e.set(r(), r() * 3, r()));
      s.set(k * 1.2, k * 0.9, k * 1.2);
      m.compose(p, q, s);
      shrubs.setMatrixAt(i, m);
      shrubs.setColorAt(i, color.setHSL(0.28 + r() * 0.06, 0.45, 0.2 + r() * 0.08));
    }
    shrubs.castShadow = true;
    group.add(shrubs);

    this.bushMeshes.push({ group, blades, mats, time: r() * 10 });
  }

  // ================= SẢNH KHIÊU VŨ (theme 'ballroom', sự kiện Đại Tiệc Thiên Tài) =================
  // Cùng hình đường với bản đồ thường: sàn bàn cờ cẩm thạch, tường cung điện cột trắng viền vàng, rèm nhung đỏ (thay bụi cỏ),
  // vòng khảm vàng giữa sân (4 viên ngọc 4 gia tộc), bàn tiệc phủ khăn trắng bên ngoài. Chỉ trang trí, không có hiệu ứng.

  laneShape() {
    const right = this.outlineRight();
    const shape = new THREE.Shape();
    right.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    [...right].reverse().forEach(([x, z]) => shape.lineTo(-x, -z));
    shape.closePath();
    return shape;
  }

  buildCarpet() {
    const tex = canvasTexture(createCarpetTexture(), 500 / 8);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  buildMarbleFloor() {
    const tex = canvasTexture(createMarbleCheckTexture(this.rand));
    tex.repeat.set(1 / 20, 1 / 20);           // UV = mét -> 1 ảnh 8x8 ô phủ 20m (ô 2.5m)
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(this.laneShape()),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.12 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Viền vàng chạy sát chân tường
    const trimMat = new THREE.MeshBasicMaterial({ color: 0xd8ac4a, transparent: true, opacity: 0.85, depthWrite: false });
    for (const seg of this.wallSegments()) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.4, seg.len + 0.4), trimMat);
      strip.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.rotation.y = seg.angle;
      holder.position.set(seg.mx - seg.nx * 0.9, 0.014, seg.mz - seg.nz * 0.9);
      holder.add(strip);
      this.scene.add(holder);
    }
    // Vạch màu phe trước mỗi trụ (giống bản đồ thường)
    for (const [team, sign] of [['blue', 1], ['red', -1]]) {
      const band = new THREE.Mesh(new THREE.PlaneGeometry(MAP.halfWidth * 2, 0.5),
        new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x3d8bff : 0xff4060, transparent: true, opacity: 0.4, depthWrite: false }));
      band.rotation.x = -Math.PI / 2;
      band.position.set(0, 0.016, sign * (MAP.diamondEnd + 0.5));
      this.scene.add(band);
    }
    // Vũng sáng vàng ấm như đèn chùm rọi xuống dọc sân (giả ánh sáng, rẻ)
    const poolMat = new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z, r] of [[0, 0, 16], [-24, 0, 9], [24, 0, 9], [0, 24, 10], [0, -24, 10], [0, 60, 9], [0, -60, 9]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 40), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.012, z);
      this.scene.add(pool);
    }
  }

  // Vòng khảm vàng giữa sân: 2 vòng + 8 tia + 4 viên ngọc màu 4 gia tộc (Leonidas, Abihinho, Oriaris, Venkai)
  buildDanceInlay() {
    const gold = new THREE.MeshBasicMaterial({ color: 0xe0b24e, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const add = (geo, mat, y, rotZ = 0, x = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.rotation.set(-Math.PI / 2, 0, rotZ);
      m.position.set(x, y, z);
      this.scene.add(m);
      return m;
    };
    add(new THREE.CircleGeometry(6, 64), new THREE.MeshBasicMaterial({ color: 0x5a0e26, transparent: true, opacity: 0.55, depthWrite: false }), 0.018);
    add(new THREE.RingGeometry(10.6, 11.0, 96), gold, 0.022);
    add(new THREE.RingGeometry(6.0, 6.3, 80), gold, 0.022);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 ? 3.2 : 4.3;
      add(new THREE.PlaneGeometry(0.22, len), gold, 0.021, -a, Math.sin(a) * (6.3 + len / 2), Math.cos(a) * (6.3 + len / 2));
    }
    const HOUSES = [0xff6b8a, 0xffd76a, 0xe8b04a, 0x3fd49a];
    HOUSES.forEach((c, i) => {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      add(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false }), 0.024, Math.PI / 4, Math.sin(a) * 8.6, Math.cos(a) * 8.6);
    });
    add(new THREE.PlaneGeometry(1.6, 1.6), gold, 0.024, Math.PI / 4);
  }

  // Tường cung điện: tường kem chân gỗ sẫm, nẹp vàng trên đỉnh, cột trắng đầu vàng, rèm nhung đỏ giữa các cột
  buildPalaceWalls() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d9c0, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a1e12, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8bc58, roughness: 0.45, metalness: 0.25, emissive: 0x5a3c08 }); // ít kim loại: không có ánh phản chiếu thì kim loại ra nâu
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.5 });
    const drapeMat = new THREE.MeshStandardMaterial({ color: 0x7a0f24, roughness: 0.85 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const pillarGeo = new THREE.CylinderGeometry(0.7, 0.8, 1, 10);
    const pillars = [], caps = [], drapes = [];
    const q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const seg of this.wallSegments(true)) {
      q.setFromEuler(e.set(0, seg.angle, 0));
      const at = (off, y) => new THREE.Vector3(seg.mx + seg.nx * off, y, seg.mz + seg.nz * off);
      for (const [mat, thick, h, y, off] of [[wallMat, 1.2, 5, 2.5, 0.7], [woodMat, 1.3, 0.6, 0.3, 0.68], [goldMat, 1.45, 0.3, 5.1, 0.7]]) {
        const m = new THREE.Mesh(box, mat);
        m.scale.set(thick, h, seg.len + 1.2);
        m.position.copy(at(off, y));
        m.quaternion.copy(q);
        m.castShadow = mat === wallMat;
        m.receiveShadow = true;
        this.scene.add(m);
      }
      // Cột mỗi ~7m dọc tường, rèm đỏ xen giữa (mặt trong, hướng vào sân)
      const n = Math.max(1, Math.round(seg.len / 7));
      const tx = (seg.x2 - seg.x1) / seg.len, tz = (seg.z2 - seg.z1) / seg.len;
      for (let k = 0; k <= n; k++) {
        const s = (k / n - 0.5) * seg.len;
        const px = seg.mx + tx * s + seg.nx * 0.2, pz = seg.mz + tz * s + seg.nz * 0.2;
        pillars.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 3, pz), q, new THREE.Vector3(1, 6, 1)));
        caps.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 6.2, pz), q, new THREE.Vector3(1.9, 0.45, 1.9)));
        caps.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 0.25, pz), q, new THREE.Vector3(1.8, 0.5, 1.8)));
        if (k < n && k % 2 === 0) {
          const ds = s + seg.len / n / 2;
          drapes.push(new THREE.Matrix4().compose(new THREE.Vector3(seg.mx + tx * ds + seg.nx * 0.05, 2.7, seg.mz + tz * ds + seg.nz * 0.05), q, new THREE.Vector3(0.18, 4.4, Math.min(3.4, seg.len / n - 1.8))));
        }
      }
    }
    for (const [geo, mat, list] of [[pillarGeo, pillarMat, pillars], [box, goldMat, caps], [box, drapeMat, drapes]]) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = true;
      this.scene.add(im);
    }
  }

  // Bàn tiệc tròn phủ khăn trắng + nến vàng, rải bên ngoài tường (chỉ để nhìn)
  buildBanquet() {
    const r = this.rand;
    const spots = [];
    for (let guard = 0; spots.length < 44 && guard < 4000; guard++) {
      const z = (r() - 0.5) * 200;
      const x = (r() < 0.5 ? -1 : 1) * (laneHalfWidthAt(z) + 6 + r() * 14);
      if (Math.abs(z) > MAP.halfLength) continue;
      if (spots.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < 25)) continue;
      spots.push({ x, z });
    }
    const cloth = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.9, 1.1, 14), new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.8 }), spots.length);
    const candle = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0xe8bc58, metalness: 0.25, roughness: 0.45, emissive: 0x5a3c08 }), spots.length);
    const flame = new THREE.InstancedMesh(new THREE.ConeGeometry(0.14, 0.35, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    spots.forEach((t, i) => {
      cloth.setMatrixAt(i, m.compose(p.set(t.x, 0.55, t.z), q, s));
      candle.setMatrixAt(i, m.compose(p.set(t.x, 1.45, t.z), q, s));
      flame.setMatrixAt(i, m.compose(p.set(t.x, 1.97, t.z), q, s));
    });
    cloth.castShadow = true;
    this.scene.add(cloth, candle, flame);
  }

  // Rèm nhung đỏ (thay bụi cỏ, núp được như cũ): các lớp rèm xếp nếp, thanh treo vàng
  buildCurtain(b) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    this.scene.add(group);
    const r = this.rand;
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), new THREE.MeshStandardMaterial({ color: 0x2a0610, roughness: 1 }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.022;
    group.add(patch);

    const foldMat = new THREE.MeshStandardMaterial({ roughness: 0.85, transparent: true, opacity: 1 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe8bc58, metalness: 0.25, roughness: 0.45, emissive: 0x5a3c08, transparent: true, opacity: 1 });
    const foldGeo = new THREE.BoxGeometry(0.42, 3.0, 0.34);
    foldGeo.translate(0, 1.5, 0);
    const rows = Math.max(2, Math.round(b.d / 1.5)), cols = Math.max(3, Math.round(b.w / 0.46));
    const folds = new THREE.InstancedMesh(foldGeo, foldMat, rows * cols);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const color = new THREE.Color();
    let i = 0;
    for (let row = 0; row < rows; row++) {
      const z = (rows === 1 ? 0 : row / (rows - 1) - 0.5) * b.d * 0.82;
      for (let col = 0; col < cols; col++) {
        const x = (col / (cols - 1) - 0.5) * b.w * 0.92;
        p.set(x, 0, z + Math.sin(col * 1.7 + row) * 0.12);
        q.setFromEuler(e.set(0, (r() - 0.5) * 0.5, 0));
        s.set(1, 0.85 + r() * 0.2, 1);
        folds.setMatrixAt(i, m.compose(p, q, s));
        folds.setColorAt(i, color.setHSL(0.975, 0.62, 0.17 + (col % 2) * 0.06 + r() * 0.04));
        i++;
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.96, 0.14, 0.14), railMat);
      rail.position.set(0, 3.1, z);
      group.add(rail);
    }
    folds.castShadow = true;
    group.add(folds);
    this.bushMeshes.push({ group, blades: folds, mats: [foldMat, railMat], time: r() * 10 });
  }

  // playerPos: để đèn đi theo; playerBush: bụi người chơi đang đứng (làm cỏ trong suốt bớt)
  update(dt, playerPos, playerBush = -1) {
    this.time += dt;
    if (playerPos) {
      this.sun.position.set(playerPos.x + 40, 70, playerPos.z + 30);
      this.sun.target.position.set(playerPos.x, 0, playerPos.z);
    }
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.time;

    // Đuốc lập loè
    for (const f of this.flames) {
      const t = this.time * 9 + f.phase;
      const k = 1 + Math.sin(t) * 0.12 + Math.sin(t * 2.3) * 0.08;
      f.flame.scale.set(1 / k, k, 1 / k);
      f.core.scale.set(0.5, 0.5 * k, 0.5);
    }
    // Pha lê nhà chính xoay chậm, vòng bệ thở sáng
    if (this.crystals) for (const c of this.crystals) { c.rotation.y += dt * 0.4; c.position.y = 9 + Math.sin(this.time * 1.2) * 0.4; }
    if (this.baseRings) for (const mat of this.baseRings) mat.opacity = 0.65 + Math.sin(this.time * 2) * 0.25;

    this.bushMeshes.forEach((bm, i) => {
      bm.time += dt;
      // Lắc nhẹ theo gió
      bm.blades.rotation.z = Math.sin(bm.time * 1.3) * 0.025;
      bm.blades.rotation.x = Math.sin(bm.time * 0.9 + 1) * 0.015;
      const goal = i === playerBush ? 0.4 : 1;
      for (const mat of bm.mats) {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, goal, Math.min(1, 8 * dt));
        mat.depthWrite = mat.opacity > 0.95;
      }
    });
  }
}
