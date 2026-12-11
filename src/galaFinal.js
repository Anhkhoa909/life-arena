import * as THREE from 'three';
import { MARK_RULE } from './galaEvent.js';

// ========================================================
// TRẬN CUỐI ĐẠI TIỆC: luật 🟣 ẤN KÝ TÍM (11/12/2026)
// Cứ MARK_RULE.every giây (lần đầu: first), khi Vocalt còn sống và ở trong tầm `range`, hắn gieo ấn lên bạn.
// Ấn cháy `fuse` giây rồi nổ: mất damage x máu tối đa + chậm `slow` trong `slowDur` giây.
// Đánh trúng Vocalt trước khi ấn nổ (đòn của chính bạn) thì ấn tan.
// ctx: { scene, character, enemy, vfx, ui: { announce(text, color), shake(n) } }
// ========================================================
const VOID = 0xa64dff;
const VOID_HOT = 0xf2dcff;
const VOID_DEEP = 0x5a1a9a;

export class VocaltMark {
  constructor(ctx) {
    this.ctx = ctx;
    this.timer = MARK_RULE.every - MARK_RULE.first; // ấn đầu tiên đến sớm hơn
    this.mark = null;       // { t, ring, fill, rune }
    this.stats = { cast: 0, cleansed: 0, burst: 0 };
  }

  get active() { return !!this.mark; }

  afterStep(dt) {
    const { character: c, enemy: e } = this.ctx;
    // Đếm từ lúc gieo ấn trước (kể cả lúc ấn đang cháy). Bạn chết: hồi sinh xong được nghỉ như đầu trận.
    this.timer = c.isDead ? MARK_RULE.every - MARK_RULE.first : Math.min(MARK_RULE.every, this.timer + dt);
    if (this.mark) {
      if (c.isDead || !e || e.isDead) { this.clear(); return; }
      this.mark.t += dt;
      this.animate(dt);
      if (this.mark.t >= MARK_RULE.fuse) this.burst();
      return;
    }
    if (c.isDead || !e || e.isDead) return;
    // Đủ giờ mà Vocalt ở xa: chờ tới khi lại gần (không gieo ấn bạn không thể giải)
    if (this.timer >= MARK_RULE.every && Math.hypot(c.position.x - e.position.x, c.position.z - e.position.z) <= MARK_RULE.range) this.cast();
  }

  // Bạn đánh trúng Vocalt: ấn tan
  onDamage(target, source) {
    const me = this.ctx.character;
    if (!this.mark || target !== this.ctx.enemy || !source || (source !== me && source.owner !== me)) return;
    this.stats.cleansed++;
    this.ctx.ui?.announce?.('✨ ẤN KÝ TAN!', '#e6c2ff');
    this.puff(this.ctx.character.position, 1.6);
    this.clear();
  }

  cast() {
    const { scene, character: c, enemy: e } = this.ctx;
    this.timer = 0;
    this.stats.cast++;
    this.ctx.ui?.announce?.('🟣 VOCALT GIEO ẤN! ĐÁNH TRÚNG HẮN ĐỂ GIẢI', '#c48cff');
    // Màu thường (không cộng sáng): sàn sảnh sáng màu, cộng sáng sẽ chìm mất
    const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 48), mat(VOID, 0.95));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), mat(VOID_DEEP, 0.35));
    for (const m of [ring, fill]) m.rotation.x = -Math.PI / 2;
    // Ấn lơ lửng trên đầu: khối bát diện tím + vòng nghiêng
    const rune = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: VOID }));
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: VOID_HOT }));
    gem.add(core);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 6, 28), mat(VOID, 0.95));
    halo.rotation.x = Math.PI / 2.6;
    rune.add(gem, halo);
    scene.add(ring, fill, rune);
    // Tia tím từ Vocalt tới bạn (mờ dần)
    const beam = this.beam(e.position, c.position);
    this.mark = { t: 0, ring, fill, rune, gem, halo, beam };
    this.place();
  }

  beam(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len),
      new THREE.MeshBasicMaterial({ color: VOID, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set((from.x + to.x) / 2, 1.6, (from.z + to.z) / 2);
    m.rotation.y = Math.atan2(dx, dz);
    this.ctx.scene.add(m);
    return m;
  }

  place() {
    const p = this.ctx.character.position, m = this.mark;
    m.ring.position.set(p.x, 0.09, p.z);
    m.fill.position.set(p.x, 0.08, p.z);
    m.rune.position.set(p.x, 4.6 + Math.sin(m.t * 6) * 0.15, p.z);
  }

  animate(dt) {
    const m = this.mark;
    const k = Math.min(1, m.t / MARK_RULE.fuse);
    this.place();
    // Vòng co dần về người: còn bao nhiêu giờ nhìn là biết; càng gần nổ càng nháy nhanh
    m.ring.scale.setScalar(1 - 0.55 * k);
    m.fill.scale.setScalar(1 - 0.55 * k);
    const blink = 0.5 + 0.5 * Math.sin(m.t * (8 + 22 * k));
    m.ring.material.opacity = 0.55 + 0.4 * blink;
    m.fill.material.opacity = 0.3 + 0.3 * k;
    m.gem.scale.setScalar(1 + 0.45 * k + 0.15 * blink);
    m.gem.rotation.y += dt * (3 + 9 * k);
    m.halo.rotation.z += dt * 4;
    if (m.beam) {
      m.beam.material.opacity -= dt * 1.6;
      if (m.beam.material.opacity <= 0) { this.dispose(m.beam); m.beam = null; }
    }
  }

  burst() {
    const { character: c, enemy: e } = this.ctx;
    this.stats.burst++;
    // Đúng damage x máu tối đa (không nhân sức mạnh / giáp); chết vì ấn thì tính cho Vocalt
    c.lastDamageSource = e;
    c.takeDamage(Math.round(c.health.max * MARK_RULE.damage), 'skill', null);
    if (!c.isDead) c.applySlow(MARK_RULE.slow, MARK_RULE.slowDur);
    this.ctx.ui?.announce?.('💥 ẤN KÝ NỔ!', '#a64dff');
    this.ctx.ui?.shake?.(0.35);
    this.puff(c.position, 2.6);
    this.clear();
  }

  // Bùng tím (nổ hoặc tan): vòng loang ra rồi tắt
  puff(pos, radius) {
    const scene = this.ctx.scene;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40),
      new THREE.MeshBasicMaterial({ color: VOID, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.1, pos.z);
    scene.add(ring);
    let t = 0;
    const tick = () => {
      t += 1 / 60;
      ring.scale.setScalar(1 + (radius - 1) * Math.min(1, t / 0.35));
      ring.material.opacity = Math.max(0, 0.9 * (1 - t / 0.5));
      if (t < 0.5 && typeof requestAnimationFrame === 'function') requestAnimationFrame(tick);
      else this.dispose(ring);
    };
    tick();
  }

  clear() {
    const m = this.mark;
    if (!m) return;
    for (const o of [m.ring, m.fill, m.beam]) if (o) this.dispose(o);
    this.ctx.scene.remove(m.rune);
    m.rune.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    this.mark = null;
  }

  dispose(o) {
    this.ctx.scene.remove(o);
    o.geometry?.dispose();
    o.material?.dispose();
  }
}
