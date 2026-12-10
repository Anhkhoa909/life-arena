import * as THREE from 'three';

// ========================================================
// MÀN HÌNH CHÍNH: HÌNH NỀN + BỆ TRƯNG BÀY TƯỚNG
//  - Hình nền vẽ bằng code (canvas 2D, không cần file ảnh): bầu trời đêm, trăng, sao, tinh vân,
//    3 lớp núi, 2 trụ pha lê 2 phe, sương mù, đốm sáng bay lên (động).
//  - Bệ trưng bày: WebGL riêng (nền trong suốt) vẽ tướng đang chọn đứng trên bệ phát sáng màu tướng,
//    lắc nhẹ qua lại; kéo chuột / vuốt để xoay tướng.
// Chỉ chạy khi màn hình chính đang hiện (start / stop) - không tốn gì lúc chơi.
// ========================================================

// Số ngẫu nhiên có hạt giống: hình nền giống nhau mỗi lần vẽ lại (đổi kích thước không nhảy sao / núi)
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Đường sống núi: tổng vài sóng sin ngẫu nhiên
function ridge(rand, w, baseY, amp, roughness) {
  const waves = Array.from({ length: 5 }, (_, i) => ({
    f: (0.6 + rand() * 1.4) * (i + 1) * roughness / w,
    p: rand() * Math.PI * 2,
    a: amp / (i + 1.2)
  }));
  const pts = [];
  for (let x = 0; x <= w + 8; x += 8) {
    let y = baseY;
    for (const v of waves) y -= Math.sin(x * v.f * Math.PI * 2 + v.p) * v.a;
    pts.push([x, y]);
  }
  return pts;
}

export class HomeStage {
  // root: #home-screen · makeChampion(scene) -> tướng đã dựng trong scene đó · color: màu tướng · quality: 'high' | 'low'
  // theme: null (mặc định) | 'prison' (Ngục Linh Hồn) · light: số xích đã đứt 0..7 (ngục sáng dần)
  constructor({ root, makeChampion, color = '#5fe3ff', quality = 'high', theme = null, light = 0 }) {
    this.root = root;
    this.theme = theme;
    this.light = light;
    this.color = new THREE.Color(color);
    this.quality = quality;
    this.running = false;
    this.time = 0;

    // --- Lớp nền 2D ---
    this.bg = document.createElement('canvas');
    this.bg.className = 'hs-bg';
    root.prepend(this.bg);
    this.bgCtx = this.bg.getContext('2d');
    this.staticLayer = document.createElement('canvas'); // phần tĩnh vẽ 1 lần mỗi lần đổi kích thước
    this.motes = [];

    // --- Bệ trưng bày 3D ---
    this.stageCanvas = document.createElement('canvas');
    this.stageCanvas.className = 'hs-stage';
    this.bg.after(this.stageCanvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.stageCanvas, alpha: true, antialias: quality === 'high' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.camera.position.set(0, 6.2, 25);
    this.camera.lookAt(0, 3.4, 0);

    this.scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a1030, 1.1));
    const key = new THREE.DirectionalLight(0xfff2e0, 1.6);
    key.position.set(5, 10, 8);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(this.color, 2.2); // viền sáng màu tướng từ phía sau
    rim.position.set(-6, 6, -8);
    this.scene.add(rim);
    const fill = new THREE.PointLight(this.color, 18, 14);
    fill.position.set(0, 1.2, 3);
    this.scene.add(fill);
    this.fill = fill;

    this.buildPlatform();

    // Hoạt cảnh sống động (rẻ máy): máy quay lượn, tướng tự múa chiêu, sóng sáng trên bệ
    this.camPos = new THREE.Vector3(0, 6.2, 25);
    this.actTimer = 4.5;     // giây tới lần tự múa chiêu kế tiếp
    this.act = null;         // { kind, t, hits } đang múa
    this.flare = 0;          // 0..1: bệ & cột sáng loé lên rồi tắt dần
    this.enter = 0;          // 0..1: tướng từ trên trời đáp xuống bệ (lần đầu mở)
    this.entered = false;
    this.leaving = null;     // { t, cb }: tướng bay vụt lên rời bệ (đổi tướng)
    this.waves = [];         // vòng sóng sáng lan ra trên mặt bệ
    // Nền động: sao băng, mây trôi, lính diễu trên sườn núi
    this.meteors = [];
    this.meteorTimer = 2;
    this.minions = [];
    this.minionTimer = 0.5;

    // Tướng đứng giữa bệ
    this.champ = makeChampion(this.scene);
    this.champ.group.position.set(0, 0.45, 0);
    this.yaw = 0;          // góc người chơi kéo xoay
    this.dragging = null;
    this.bindDrag();

    // Hoạt cảnh riêng của skin (skin.showcase): chớp trắng + tên skin hiện giữa màn hình
    this.showcase = null;
    this.flashEl = document.createElement('div');
    this.flashEl.className = 'hs-sc-flash';
    this.titleEl = document.createElement('div');
    this.titleEl.className = 'hs-sc-title';
    root.append(this.flashEl, this.titleEl);
    this.onShowcaseEnd = null;

    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.resize();
  }

  // Bệ tròn kim loại tối, viền phát sáng màu tướng, cột sáng mờ chiếu lên
  buildPlatform() {
    const c = this.color;
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.45, 48),
      new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.35, metalness: 0.7 }));
    base.position.y = 0.22;
    g.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.04, 48),
      new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.25, metalness: 0.8 }));
    top.position.y = 0.46;
    g.add(top);
    const glow = (r0, r1, op, y) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = y;
      g.add(m);
      return m;
    };
    this.ringOuter = glow(3.3, 3.55, 0.9, 0.48);
    this.ringInner = glow(2.2, 2.32, 0.55, 0.49);
    this.halo = glow(3.6, 5.2, 0.18, 0.05);
    // Cột sáng mờ dần lên trên (alphaMap dải dọc: sáng ở chân bệ, tắt hẳn ở đỉnh -> không thấy mép)
    const fade = document.createElement('canvas');
    fade.width = 4;
    fade.height = 128;
    const fctx = fade.getContext('2d');
    const grad = fctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#000');
    grad.addColorStop(0.35, '#000');
    grad.addColorStop(0.8, '#555');
    grad.addColorStop(1, '#fff');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 4, 128);
    const beamMat = new THREE.MeshBasicMaterial({
      color: c, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, alphaMap: new THREE.CanvasTexture(fade)
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.3, 9, 40, 1, true), beamMat);
    this.beam.position.y = 4.9;
    g.add(this.beam);
    // Mẫu vòng sóng sáng (nhân bản khi tướng tung chiêu / đáp xuống bệ)
    this.waveGeo = new THREE.RingGeometry(0.85, 1, 64);
    this.scene.add(g);
  }

  // Vòng sáng lan ra trên mặt bệ
  spawnWave(strength = 1) {
    const m = new THREE.Mesh(this.waveGeo, new THREE.MeshBasicMaterial({
      color: this.color, transparent: true, opacity: 0.9 * strength, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.5;
    this.scene.add(m);
    this.waves.push({ m, t: 0, s: strength });
    this.flare = Math.max(this.flare, strength);
  }

  // Đổi tướng: tướng bay vụt lên khỏi bệ trong cột sáng rồi mới gọi cb (tải tướng mới)
  leave(cb) {
    let done = false;
    const go = () => { if (!done) { done = true; cb(); } };
    if (!this.running || this.showcase) { go(); return; }
    this.act = null;
    this.leaving = { t: 0, cb: go };
    this.spawnWave(1);
    setTimeout(go, 700); // phòng khi tab bị ẩn (requestAnimationFrame dừng)
  }

  // Tướng tự múa: liên hoàn 3 đòn hoặc niệm chiêu (dùng hoạt ảnh sẵn có của tướng)
  startAct() {
    const kind = Math.random() < 0.5 ? 'combo' : 'cast';
    this.act = { kind, t: 0, hits: 0 };
  }

  updateAct(dt) {
    const c = this.champ, a = this.act;
    if (c.castPoseTimer > 0) c.castPoseTimer = Math.max(0, c.castPoseTimer - dt); // ngoài trận không ai đếm lùi hộ
    if (!a) return;
    a.t += dt;
    if (a.kind === 'combo') {
      // 3 đòn cách nhau 0.3s, đòn cuối mạnh: vòng sáng lan ra
      while (a.hits < 3 && a.t >= 0.25 + a.hits * 0.3) {
        a.hits++;
        c.comboIndex = a.hits;
        c.isPunching = true;
        c.punchTimer = 0.22;
        if (a.hits === 3) this.spawnWave(0.7);
      }
      if (a.t > 1.5) this.act = null;
    } else {
      if (a.hits === 0 && a.t >= 0.25) { a.hits = 1; c.castPoseTimer = 0.9; }
      if (a.hits === 1 && a.t >= 0.45) { a.hits = 2; this.spawnWave(1); }
      if (a.t > 1.6) this.act = null;
    }
  }

  // Skin đang mặc có hoạt cảnh riêng không
  get hasShowcase() {
    return !!this.champ.skin?.showcase;
  }

  // Chiếu hoạt cảnh của skin (đang chiếu thì bỏ qua). Ẩn chữ & nút màn hình chính trong lúc chiếu.
  playShowcase() {
    if (!this.hasShowcase || this.showcase) return false;
    this.yaw = 0;
    this.act = null;
    this.root.classList.add('showcasing');
    this.showcase = this.champ.skin.showcase({
      scene: this.scene, camera: this.camera, champ: this.champ,
      ui: {
        flash: () => {
          this.flashEl.classList.remove('on');
          void this.flashEl.offsetWidth; // chạy lại hiệu ứng CSS
          this.flashEl.classList.add('on');
        },
        title: (on, text = '', sub = '') => {
          if (on) this.titleEl.innerHTML = `<div class="t">${text}</div><div class="s">${sub}</div>`;
          this.titleEl.classList.toggle('on', on);
        }
      }
    });
    return true;
  }

  endShowcase() {
    if (!this.showcase) return;
    this.showcase.dispose();
    this.showcase = null;
    this.root.classList.remove('showcasing');
    this.onShowcaseEnd?.();
  }

  bindDrag() {
    const el = this.stageCanvas;
    el.addEventListener('pointerdown', (e) => {
      if (this.showcase) { this.endShowcase(); return; } // bấm vào màn hình: bỏ qua hoạt cảnh
      this.dragging = { x: e.clientX, yaw: this.yaw };
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => { if (this.dragging) this.yaw = this.dragging.yaw + (e.clientX - this.dragging.x) * 0.012; });
    const end = () => { this.dragging = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  resize() {
    const w = Math.max(1, this.root.clientWidth), h = Math.max(1, this.root.clientHeight);
    const dpr = this.quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.bg.width = Math.round(w * dpr);
    this.bg.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.drawStatic();
    this.spawnMotes();
    this.buildClouds();
    // Bệ trưng bày phủ cả màn hình (nền trong suốt) - tướng đứng giữa, không bị cắt mép
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // Đổi giao diện màn hình chính (vẽ lại nền)
  setTheme(theme, light = this.light) {
    this.theme = theme;
    this.light = light;
    this.drawStatic();
  }

  // ---------- HÌNH NỀN TĨNH ----------
  drawStatic() {
    const W = this.bg.width, H = this.bg.height;
    const L = this.staticLayer;
    L.width = W;
    L.height = H;
    const ctx = L.getContext('2d');
    this.towers = [];
    this.ridgeMid = null;
    if (this.theme === 'prison') { this.drawPrison(ctx, W, H); this.drawShade(ctx, W, H); return; }
    const rand = seeded(20261127);
    const horizon = H * 0.66;

    // Bầu trời: đêm sâu -> tím -> ánh hồng cam ở chân trời
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#04060f');
    sky.addColorStop(0.45, '#0d1233');
    sky.addColorStop(0.8, '#2a1a4a');
    sky.addColorStop(1, '#7a3560');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Tinh vân / cực quang mờ
    const blob = (x, y, r, color, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color.replace('A', a));
      g.addColorStop(1, color.replace('A', 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    blob(W * 0.22, H * 0.22, W * 0.32, 'rgba(0, 200, 255, A)', 0.12);
    blob(W * 0.8, H * 0.32, W * 0.3, 'rgba(170, 80, 255, A)', 0.14);
    blob(W * 0.5, horizon, W * 0.5, 'rgba(255, 120, 90, A)', 0.18);

    // Sao
    for (let i = 0; i < 260; i++) {
      const x = rand() * W, y = rand() * horizon * 0.95;
      const r = (rand() < 0.08 ? 1.6 : 0.4 + rand() * 0.9) * this.dpr;
      ctx.globalAlpha = 0.25 + rand() * 0.75 * (1 - y / horizon);
      ctx.fillStyle = rand() < 0.15 ? '#ffe7b8' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Trăng lớn + quầng sáng + vết lõm mờ
    const mx = W * 0.64, my = H * 0.2, mr = Math.min(W, H) * 0.085;
    blob(mx, my, mr * 4.5, 'rgba(255, 230, 190, A)', 0.16);
    blob(mx, my, mr * 2, 'rgba(255, 240, 210, A)', 0.25);
    const moon = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    moon.addColorStop(0, '#fffaf0');
    moon.addColorStop(1, '#e9d9bd');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 160, 140, 0.25)';
    for (const [dx, dy, rr] of [[-0.3, -0.1, 0.18], [0.25, 0.2, 0.13], [0.05, -0.4, 0.09], [0.35, -0.25, 0.07], [-0.15, 0.4, 0.1]]) {
      ctx.beginPath();
      ctx.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 lớp núi: xa (mờ, sáng hơn) -> gần (tối)
    const layers = [
      { base: horizon - H * 0.02, amp: H * 0.12, rough: 2.2, color: '#2b2350' },
      { base: horizon + H * 0.05, amp: H * 0.1, rough: 3.0, color: '#1a1736' },
      { base: horizon + H * 0.13, amp: H * 0.07, rough: 4.0, color: '#0c0d1d' }
    ];
    layers.forEach((ly, i) => {
      const pts = ridge(rand, W, ly.base, ly.amp, ly.rough);
      ctx.fillStyle = ly.color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      // Sương mù giữa các lớp núi
      const fog = ctx.createLinearGradient(0, ly.base - ly.amp * 0.3, 0, ly.base + ly.amp);
      fog.addColorStop(0, 'rgba(120, 90, 170, 0)');
      fog.addColorStop(1, `rgba(120, 90, 170, ${0.18 - i * 0.04})`);
      ctx.fillStyle = fog;
      ctx.fillRect(0, ly.base - ly.amp * 0.3, W, ly.amp * 1.4);
      // 2 trụ pha lê 2 phe trên lớp núi giữa (lưu chỗ đứng: pha lê nhấp nháy + lính diễu trên sống núi này)
      if (i === 1) {
        this.drawTower(ctx, W * 0.1, ly.base - ly.amp * 0.2, H * 0.2, '#3fd8ff');
        this.drawTower(ctx, W * 0.9, ly.base - ly.amp * 0.2, H * 0.2, '#ff4d6d');
        const cy = ly.base - ly.amp * 0.2 - H * 0.2 * 0.95;
        this.towers = [{ x: W * 0.1, y: cy, h: H * 0.2, rgb: '63, 216, 255' }, { x: W * 0.9, y: cy, h: H * 0.2, rgb: '255, 77, 109' }];
        this.ridgeMid = pts;
      }
    });

    // Sàn đấu phía dưới: nền tối + vệt lưới mờ toả từ giữa
    const ground = ctx.createLinearGradient(0, H * 0.8, 0, H);
    ground.addColorStop(0, 'rgba(6, 7, 16, 0)');
    ground.addColorStop(1, '#05060c');
    ctx.fillStyle = ground;
    ctx.fillRect(0, H * 0.8, W, H * 0.2);
    ctx.strokeStyle = 'rgba(95, 227, 255, 0.07)';
    ctx.lineWidth = this.dpr;
    for (let i = -10; i <= 10; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * W * 0.02, H * 0.84);
      ctx.lineTo(W / 2 + i * W * 0.12, H);
      ctx.stroke();
    }

    this.drawShade(ctx, W, H);
  }

  // Tối 2 bên (chữ trên bảng trái / phải dễ đọc) + viền tối 4 góc
  drawShade(ctx, W, H) {
    const side = ctx.createLinearGradient(0, 0, W, 0);
    side.addColorStop(0, 'rgba(4, 6, 14, 0.82)');
    side.addColorStop(0.3, 'rgba(4, 6, 14, 0.2)');
    side.addColorStop(0.45, 'rgba(4, 6, 14, 0)');
    side.addColorStop(0.55, 'rgba(4, 6, 14, 0)');
    side.addColorStop(0.7, 'rgba(4, 6, 14, 0.25)');
    side.addColorStop(1, 'rgba(4, 6, 14, 0.85)');
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, W, H);
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // Trụ pha lê: thân đá đen + viên pha lê phát sáng màu phe trên đỉnh
  drawTower(ctx, x, baseY, height, color) {
    const w = height * 0.18;
    ctx.fillStyle = '#0a0b18';
    ctx.beginPath();
    ctx.moveTo(x - w, baseY + height * 0.1);
    ctx.lineTo(x - w * 0.55, baseY - height * 0.75);
    ctx.lineTo(x + w * 0.55, baseY - height * 0.75);
    ctx.lineTo(x + w, baseY + height * 0.1);
    ctx.closePath();
    ctx.fill();
    const cy = baseY - height * 0.95;
    const glow = ctx.createRadialGradient(x, cy, 0, x, cy, height * 0.6);
    glow.addColorStop(0, color + 'aa');
    glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(x - height * 0.6, cy - height * 0.6, height * 1.2, height * 1.2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, cy - height * 0.22);
    ctx.lineTo(x + w * 0.5, cy);
    ctx.lineTo(x, cy + height * 0.18);
    ctx.lineTo(x - w * 0.5, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.moveTo(x, cy - height * 0.18);
    ctx.lineTo(x + w * 0.18, cy - height * 0.02);
    ctx.lineTo(x, cy + height * 0.05);
    ctx.closePath();
    ctx.fill();
  }

  // ---------- GIAO DIỆN "NGỤC LINH HỒN" (Cửa hàng Ngục) ----------
  // Tường đá ngục tối, 2 cửa phòng giam song sắt, 7 sợi xích treo từ trần (xích đã đứt: gãy ngắn, ánh vàng),
  // cột sáng vàng rọi từ trần xuống bệ tướng. Mỗi xích đứt (light) cả ngục sáng thêm.
  drawPrison(ctx, W, H) {
    const rand = seeded(1127);
    const k = Math.min(1, this.light / 7);
    const d = this.dpr;
    const mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    const rgb = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

    // Nền đá tối (ấm dần lên theo số xích đứt)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, rgb(mix([6, 5, 10], [20, 15, 18])));
    bg.addColorStop(0.7, rgb(mix([16, 12, 22], [42, 32, 32])));
    bg.addColorStop(1, rgb([5, 4, 8]));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Gạch đá: hàng so le, mỗi viên đậm nhạt khác nhau; gần cột sáng thì sáng hơn. Khe giữa các viên = vữa tối
    const floorY = H * 0.74;
    const bh = H * 0.055, bw = bh * 2.3;
    const lx = W / 2, ly = H * 0.45, reach = Math.max(W, H) * (0.35 + 0.3 * k);
    for (let row = 0, y = 0; y < floorY; row++, y += bh) {
      for (let x = -(row % 2) * bw / 2; x < W; x += bw) {
        const near = Math.max(0, 1 - Math.hypot(x + bw / 2 - lx, y + bh / 2 - ly) / reach);
        const v = 18 + rand() * 12 + near * (30 + 45 * k);
        ctx.fillStyle = `rgb(${Math.round(v * 1.1)}, ${Math.round(v * 0.95)}, ${Math.round(v * 1.15)})`;
        ctx.fillRect(x + d, y + d, bw - 2 * d, bh - 2 * d);
      }
    }

    // 2 cửa phòng giam vòm có song sắt, 2 bên
    for (const cx of [W * 0.16, W * 0.84]) {
      const w = W * 0.12, top = H * 0.3, bot = floorY;
      ctx.fillStyle = '#030206';
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, bot);
      ctx.lineTo(cx - w / 2, top + w / 2);
      ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(cx + w / 2, bot);
      ctx.closePath();
      ctx.fill();
      // Đốm lửa linh hồn mờ trong phòng giam
      const g = ctx.createRadialGradient(cx, (top + bot) / 2, 0, cx, (top + bot) / 2, w * 0.6);
      g.addColorStop(0, 'rgba(150, 110, 255, 0.22)');
      g.addColorStop(1, 'rgba(150, 110, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - w, top, w * 2, bot - top);
      ctx.strokeStyle = 'rgba(70, 64, 80, 0.9)';
      ctx.lineWidth = 3 * d;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, bot);
      ctx.lineTo(cx - w / 2, top + w / 2);
      ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(cx + w / 2, bot);
      ctx.stroke();
      ctx.lineWidth = 2.2 * d;
      for (let i = 1; i < 6; i++) {
        const x = cx - w / 2 + (w * i) / 6;
        ctx.beginPath();
        ctx.moveTo(x, top + w / 2 - Math.sqrt(Math.max(0, (w / 2) ** 2 - (x - cx) ** 2)));
        ctx.lineTo(x, bot);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, top + w * 0.9);
      ctx.lineTo(cx + w / 2, top + w * 0.9);
      ctx.stroke();
    }

    // Sàn đá + vệt ghép đá toả ra
    const fl = ctx.createLinearGradient(0, floorY, 0, H);
    fl.addColorStop(0, rgb(mix([24, 18, 28], [52, 40, 34])));
    fl.addColorStop(1, '#040306');
    ctx.fillStyle = fl;
    ctx.fillRect(0, floorY, W, H - floorY);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = d;
    for (let i = -12; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * W * 0.03, floorY);
      ctx.lineTo(W / 2 + i * W * 0.11, H);
      ctx.stroke();
    }

    // Cột sáng vàng rọi từ trần xuống bệ + vũng sáng dưới bệ
    const beamA = 0.12 + 0.2 * k;
    const beam = ctx.createLinearGradient(0, 0, 0, H * 0.78);
    beam.addColorStop(0, `rgba(255, 220, 140, ${beamA * 1.4})`);
    beam.addColorStop(1, `rgba(255, 210, 120, ${beamA * 0.5})`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(W * 0.46, 0);
    ctx.lineTo(W * 0.54, 0);
    ctx.lineTo(W * 0.66, H * 0.78);
    ctx.lineTo(W * 0.34, H * 0.78);
    ctx.closePath();
    ctx.fill();
    const pool = ctx.createRadialGradient(W / 2, H * 0.74, 0, W / 2, H * 0.74, W * 0.28);
    pool.addColorStop(0, `rgba(255, 215, 130, ${0.25 + 0.3 * k})`);
    pool.addColorStop(1, 'rgba(255, 215, 130, 0)');
    ctx.save();
    ctx.translate(0, H * 0.74);
    ctx.scale(1, 0.3);
    ctx.translate(0, -H * 0.74);
    ctx.fillStyle = pool;
    ctx.fillRect(0, H * 0.74 - W * 0.3, W, W * 0.6);
    ctx.restore();

    // 7 sợi xích treo từ trần: xích đã đứt gãy ngắn, ánh vàng; xích còn lại dài, sắt tối, cùm ở cuối
    const xs = [0.07, 0.19, 0.3, 0.5, 0.7, 0.81, 0.93];
    const ends = [0.56, 0.5, 0.6, 0.16, 0.58, 0.48, 0.55];
    xs.forEach((fx, i) => {
      const broken = i < this.light;
      const x = W * fx;
      const end = H * (broken ? 0.1 + 0.05 * (i % 3) : ends[i]);
      const lh = H * 0.032, lw = lh * 0.55;
      let y = -lh * 0.3, n = 0;
      while (y < end) {
        const last = y + lh * 0.8 >= end;
        ctx.save();
        ctx.translate(x, y);
        if (broken && last) ctx.rotate(0.6);
        ctx.strokeStyle = broken ? '#d9b25a' : '#5a5466';
        ctx.lineWidth = (n % 2 ? 2 : 3.2) * d;
        ctx.beginPath();
        if (n % 2) { ctx.moveTo(0, 0); ctx.lineTo(0, lh); }                                    // mắt xích nhìn nghiêng
        else if (broken && last) ctx.ellipse(0, lh / 2, lw / 2, lh / 2, 0, Math.PI * 0.15, Math.PI * 1.55); // mắt xích gãy hở
        else ctx.ellipse(0, lh / 2, lw / 2, lh / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        y += lh * 0.8;
        n++;
      }
      if (broken) {
        const g = ctx.createRadialGradient(x, end, 0, x, end, lh * 2.2);
        g.addColorStop(0, 'rgba(255, 220, 130, 0.55)');
        g.addColorStop(1, 'rgba(255, 220, 130, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - lh * 2.2, end - lh * 2.2, lh * 4.4, lh * 4.4);
      } else {
        ctx.fillStyle = '#3a3542';             // cùm sắt cuối xích + vệt hồn tím
        ctx.fillRect(x - lw * 1.1, y, lw * 2.2, lh * 0.7);
        ctx.fillStyle = 'rgba(160, 110, 255, 0.5)';
        ctx.fillRect(x - lw * 0.3, y + lh * 0.2, lw * 0.6, lh * 0.25);
      }
    });
  }

  // Đốm sáng bay lên chậm (đom đóm / tàn lửa)
  spawnMotes() {
    const rand = seeded(7);
    const n = this.quality === 'low' ? 35 : 70;
    this.motes = Array.from({ length: n }, () => ({
      x: rand(), y: rand(), r: 0.6 + rand() * 1.8, sp: 0.01 + rand() * 0.025,
      sway: rand() * Math.PI * 2, warm: rand() < 0.4, tw: rand() * Math.PI * 2
    }));
  }

  // Mây: vẽ sẵn vài đám (khối mờ tím thẫm, mép trên hơi sáng ánh trăng), mỗi khung chỉ dịch ngang
  buildClouds() {
    const rand = seeded(3011);
    const W = this.bg.width, H = this.bg.height;
    const n = this.quality === 'low' ? 2 : 4;
    this.clouds = Array.from({ length: n }, (_, i) => {
      const cw = Math.round(W * (0.22 + rand() * 0.16)), ch = Math.round(cw * 0.32);
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const c = cv.getContext('2d');
      c.scale(1, 0.42); // ép dẹt: các cụm tròn thành dải mây ngang
      const sh = ch / 0.42;
      for (let k = 0; k < 11; k++) {
        const x = cw * (0.12 + rand() * 0.76), y = sh * (0.5 + (rand() - 0.5) * 0.18), r = sh * (0.16 + rand() * 0.2);
        const g = c.createRadialGradient(x, y - r * 0.25, 0, x, y, r);
        g.addColorStop(0, 'rgba(80, 66, 124, 0.42)');
        g.addColorStop(0.6, 'rgba(36, 28, 68, 0.3)');
        g.addColorStop(1, 'rgba(20, 16, 44, 0)');
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      return { cv, y: H * (0.08 + i * 0.07 + rand() * 0.04), x0: rand(), sp: (0.006 + rand() * 0.008) * (i % 2 ? 1 : 0.7) };
    });
  }

  // Sao băng · mây trôi · pha lê 2 trụ nhấp nháy · lính khối diễu từ 2 trụ ra giữa (chỉ giao diện mặc định)
  drawWorld(ctx, W, H, dt) {
    const t = this.time;
    // Mây trôi ngang qua trăng
    for (const cl of this.clouds ?? []) {
      const span = W + cl.cv.width;
      const x = ((cl.x0 * span + t * cl.sp * W) % span) - cl.cv.width;
      ctx.drawImage(cl.cv, x, cl.y);
    }
    ctx.globalCompositeOperation = 'lighter';
    // Pha lê trên 2 trụ: quầng sáng phập phồng lệch nhịp nhau
    this.towers.forEach((tw, i) => {
      const a = 0.18 + 0.16 * Math.sin(t * 1.6 + i * Math.PI);
      const r = tw.h * 0.45;
      const g = ctx.createRadialGradient(tw.x, tw.y, 0, tw.x, tw.y, r);
      g.addColorStop(0, `rgba(${tw.rgb}, ${a})`);
      g.addColorStop(1, `rgba(${tw.rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(tw.x - r, tw.y - r, r * 2, r * 2);
    });
    // Sao băng: vệt sáng chéo, đầu trắng đuôi mờ
    this.meteorTimer -= dt;
    if (this.meteorTimer <= 0) {
      this.meteorTimer = 3 + Math.random() * 5;
      const dir = Math.random() < 0.5 ? -1 : 1, ang = 0.3 + Math.random() * 0.3;
      this.meteors.push({ x: W * (0.2 + Math.random() * 0.6), y: H * (0.03 + Math.random() * 0.22), vx: dir * Math.cos(ang), vy: Math.sin(ang), life: 0 });
    }
    this.meteors = this.meteors.filter(m => (m.life += dt) < 0.9);
    for (const m of this.meteors) {
      const sp = W * 0.75 * m.life, len = W * 0.09;
      const hx = m.x + m.vx * sp, hy = m.y + m.vy * sp;
      const a = Math.sin((m.life / 0.9) * Math.PI);
      const g = ctx.createLinearGradient(hx, hy, hx - m.vx * len, hy - m.vy * len);
      g.addColorStop(0, `rgba(255, 250, 235, ${a})`);
      g.addColorStop(1, 'rgba(160, 200, 255, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6 * this.dpr;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - m.vx * len, hy - m.vy * len);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Lính khối: từng tốp 3 con đi từ trụ nhà ra giữa, mờ dần khi tới nơi
    const pts = this.ridgeMid;
    if (!pts || this.towers.length < 2) return;
    this.minionTimer -= dt;
    if (this.minionTimer <= 0) {
      this.minionTimer = 7;
      for (let s = 0; s < 2; s++) for (let k = 0; k < 3; k++) this.minions.push({ side: s, p: -k * 0.022, ph: Math.random() * 6 });
    }
    const sz = H * 0.011;
    const ridgeY = (x) => { const i = Math.max(0, Math.min(pts.length - 2, Math.floor(x / 8))); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ((x - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1)); };
    this.minions = this.minions.filter(mn => (mn.p += dt * 0.016) < 0.34);
    for (const mn of this.minions) {
      if (mn.p < 0) continue;
      const tw = this.towers[mn.side];
      const x = tw.x + (mn.side ? -1 : 1) * mn.p * W;
      const bob = Math.abs(Math.sin(t * 7 + mn.ph)) * sz * 0.25;
      const y = ridgeY(x) - bob;
      const a = Math.min(1, mn.p / 0.03, (0.34 - mn.p) / 0.06);
      ctx.globalAlpha = Math.max(0, a) * 0.9;
      ctx.fillStyle = '#06070e';
      ctx.fillRect(x - sz * 0.45, y - sz * 1.5, sz * 0.9, sz * 1.1); // thân
      ctx.fillRect(x - sz * 0.35, y - sz * 2.2, sz * 0.7, sz * 0.7); // đầu
      ctx.fillStyle = `rgb(${tw.rgb})`;
      ctx.fillRect(x + (mn.side ? -sz * 0.3 : sz * 0.05), y - sz * 2, sz * 0.25, sz * 0.2); // mắt màu phe
    }
    ctx.globalAlpha = 1;
  }

  drawFrame(dt) {
    const ctx = this.bgCtx;
    const W = this.bg.width, H = this.bg.height;
    ctx.drawImage(this.staticLayer, 0, 0);
    if (this.theme !== 'prison') this.drawWorld(ctx, W, H, dt);
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      m.y -= m.sp * dt;
      if (m.y < -0.02) { m.y = 1.02; }
      const x = (m.x + Math.sin(this.time * 0.6 + m.sway) * 0.01) * W;
      const y = m.y * H;
      const a = 0.35 + 0.35 * Math.sin(this.time * 2 + m.tw);
      const r = m.r * this.dpr;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
      const cold = this.theme === 'prison' ? `rgba(170, 130, 255, ${a})` : `rgba(140, 230, 255, ${a})`; // ngục: hồn tím
      g.addColorStop(0, m.warm ? `rgba(255, 210, 140, ${a})` : cold);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- VÒNG LẶP ----------
  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.resize();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      this.drawFrame(dt);
      const c = this.champ, T = this.time;
      // Máy quay lượn chậm quanh bệ + đẩy gần / lùi xa (hoạt cảnh skin tự điều khiển máy quay thì nhường)
      if (!this.showcase) {
        const ang = Math.sin(T * 0.11) * 0.3, r = 25 + Math.sin(T * 0.07) * 1.8;
        this.camPos.set(Math.sin(ang) * r, 6.2 + Math.sin(T * 0.09) * 0.5, Math.cos(ang) * r);
        this.camera.position.lerp(this.camPos, Math.min(1, dt * 2));
        this.camera.lookAt(0, 3.4, 0);
      }
      // Lần đầu mở: tướng rơi từ trên xuống bệ, chạm bệ thì loé sáng
      let y = 0.45;
      if (!this.entered) {
        this.enter = Math.min(1, this.enter + dt / 0.55);
        y += (1 - this.enter) ** 2 * 9;
        this.flare = Math.max(this.flare, 0.6 * (1 - this.enter));
        if (this.enter >= 1) { this.entered = true; this.spawnWave(1); }
      }
      // Đổi tướng: bay vụt lên trong cột sáng
      if (this.leaving) {
        this.leaving.t += dt;
        y += this.leaving.t ** 2 * 60;
        this.flare = 1;
        if (this.leaving.t > 0.4) { const cb = this.leaving.cb; this.leaving = null; cb(); }
      }
      c.group.position.y = y;
      // Thỉnh thoảng tự múa một chiêu (không múa khi đang kéo xoay / chiếu hoạt cảnh skin)
      if (!this.act && !this.showcase && !this.dragging && !this.leaving && this.entered) {
        this.actTimer -= dt;
        if (this.actTimer <= 0) { this.actTimer = 7 + Math.random() * 4; this.startAct(); }
      }
      this.updateAct(dt);
      // Tướng lắc nhẹ qua lại + hít thở (hoạt ảnh đứng yên của tướng); lúc múa chiêu thì quay mặt về máy quay
      c.animTime += dt;
      c.isMoving = false;
      c.updateAnimations?.(dt);
      const face = Math.atan2(this.camera.position.x, this.camera.position.z);
      this.faceK = THREE.MathUtils.lerp(this.faceK ?? 0, this.act ? 1 : 0, Math.min(1, dt * 6));
      c.root.rotation.y = this.yaw + THREE.MathUtils.lerp(Math.sin(T * 0.5) * 0.35, face, this.faceK);
      if (this.showcase && this.showcase.update(dt)) {
        this.showcase = null;
        this.root.classList.remove('showcasing');
        this.onShowcaseEnd?.();
      }
      // Vòng sóng sáng lan ra rồi tắt
      this.waves = this.waves.filter(w => {
        w.t += dt;
        const k = w.t / 0.7;
        if (k >= 1) { this.scene.remove(w.m); w.m.material.dispose(); return false; }
        w.m.scale.setScalar(1 + k * 5);
        w.m.material.opacity = (1 - k) * 0.9 * w.s;
        return true;
      });
      this.flare = Math.max(0, this.flare - dt * 1.6);
      const f = this.flare;
      const pulse = 0.5 + 0.5 * Math.sin(T * 2.2);
      this.ringOuter.material.opacity = Math.min(1, 0.65 + 0.3 * pulse + f * 0.4);
      this.halo.material.opacity = 0.12 + 0.1 * pulse + f * 0.3;
      this.ringInner.rotation.z += dt * (0.6 + f * 6);
      this.beam.material.opacity = 0.18 + 0.1 * pulse + f * 0.45;
      this.fill.intensity = 18 + f * 40;
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.endShowcase();
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
