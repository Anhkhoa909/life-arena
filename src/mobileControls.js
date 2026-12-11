import * as THREE from 'three';
import { horizontalDistance } from './world.js';
import { viewport, tryLockLandscape } from './viewport.js';

// ========================================================
// ĐIỀU KHIỂN CẢM ỨNG (ĐIỆN THOẠI)
// - Joystick nổi bên trái: chạm vào đâu ở nửa trái màn hình thì joystick hiện ở đó.
//   (11/12/2026: luôn chạy nhanh, không cần đẩy sát mép nữa)
// - Nút chiêu xếp chéo góc phải (dùng lại các ô chiêu của thanh chiêu, CSS xếp lại):
//   * Chạm nhanh: tự nhắm kẻ địch gần nhất (chiêu quanh người thì tung ngay).
//   * Giữ & kéo: ngắm theo hướng / khoảng cách kéo, có vùng chỉ báo; thả để tung.
//   * Kéo vào nút "Huỷ" rồi thả: huỷ chiêu.
// - Nút đánh thường: tự quay về kẻ địch gần nhất; giữ = đánh liên tục
//   (Bạo Quân: giữ = tụ Hào Quang như giữ chuột trên máy tính).
// - Nút lướt: lướt theo hướng joystick (không đẩy thì theo hướng đang nhìn).
// ========================================================

const STICK_RADIUS = 55;   // px: bán kính di chuyển của núm
const AIM_RADIUS = 90;     // px: kéo xa bấy nhiêu = hết tầm chiêu
const TAP_THRESHOLD = 14;  // px: kéo ít hơn thì tính là chạm nhanh
const CANCEL_SLOP = 26;    // px: vùng bấm nút Huỷ rộng hơn hình vẽ (ngón tay to hơn con trỏ)

export class MobileControls {
  constructor({ input, character, world, indicators, champ, root = document.body }) {
    this.input = input;
    this.character = character;
    this.world = world;
    this.indicators = indicators;
    this.champ = champ;
    this.enabled = false;

    this.stickPointer = null;
    this.stickOrigin = new THREE.Vector2();
    this.aim = null;          // { key, pointerId, center, point, moved }
    this.attackPointer = null;

    this.buildDom(root);
    this.bindSkills();
  }

  // ---------- DỰNG GIAO DIỆN ----------
  buildDom(root) {
    this.zone = document.createElement('div');
    this.zone.id = 'mc-stick-zone';
    this.base = document.createElement('div');
    this.base.id = 'mc-stick-base';
    this.knob = document.createElement('div');
    this.knob.id = 'mc-stick-knob';
    this.base.appendChild(this.knob);
    this.zone.appendChild(this.base);
    root.appendChild(this.zone);

    this.cancelBtn = document.createElement('div');
    this.cancelBtn.id = 'mc-cancel';
    this.cancelBtn.textContent = 'Huỷ';
    root.appendChild(this.cancelBtn);

    this.zone.addEventListener('pointerdown', (e) => this.onStickDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.onUp(e, false));
    // pointercancel: trình duyệt tự giành thao tác chạm (toạ độ thường sai / bằng 0)
    // -> KHÔNG được tung chiêu, luôn huỷ
    window.addEventListener('pointercancel', (e) => this.onUp(e, true));
    // Lần chạm đầu trên điện thoại: thử toàn màn hình + khoá xoay ngang
    window.addEventListener('pointerdown', () => { if (this.enabled) tryLockLandscape(); }, { capture: true });
  }

  bindSkills() {
    for (const key of ['Z', 'X', 'C']) {
      const el = document.getElementById(`slot-${key.toLowerCase()}`);
      el?.addEventListener('pointerdown', (e) => this.onSkillDown(e, key, el));
    }
    document.getElementById('slot-m1')?.addEventListener('pointerdown', (e) => this.onAttackDown(e));
    document.getElementById('slot-dash')?.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      e.stopPropagation();
      this.input.handleDash();
    });
  }

  setEnabled(on) {
    this.enabled = on;
    this.input.isMobile = on;
    if (!on) this.resetAll();
  }

  resetAll() {
    this.releaseStick();
    if (this.aim) { this.input.cancelAiming(); this.aim = null; }
    this.cancelBtn.classList.remove('show', 'hot');
    if (this.attackPointer !== null) { this.attackPointer = null; this.input.releaseHold(); }
  }

  // ---------- JOYSTICK ----------
  onStickDown(e) {
    if (!this.enabled || this.stickPointer !== null) return;
    e.preventDefault();
    const p = viewport.toLocal(e.clientX, e.clientY);
    this.stickPointer = e.pointerId;
    this.stickOrigin.set(p.x, p.y);
    // Đế joystick nằm trong vùng joystick -> trừ góc trên trái của vùng
    this.base.style.left = `${p.x - this.zone.offsetLeft}px`;
    this.base.style.top = `${p.y - this.zone.offsetTop}px`;
    this.base.classList.add('active');
    this.updateStick(p.x, p.y);
  }

  // x, y: toạ độ trong game (đã qua viewport.toLocal)
  updateStick(x, y) {
    const d = new THREE.Vector2(x - this.stickOrigin.x, y - this.stickOrigin.y);
    if (d.length() > STICK_RADIUS) d.setLength(STICK_RADIUS);
    this.knob.style.transform = `translate(calc(-50% + ${d.x}px), calc(-50% + ${d.y}px))`;
    // màn hình: y hướng xuống -> đảo dấu để "lên" là dương
    this.input.touchMove.set(d.x / STICK_RADIUS, -d.y / STICK_RADIUS);
  }

  releaseStick() {
    this.stickPointer = null;
    this.input.touchMove.set(0, 0);
    this.knob.style.transform = 'translate(-50%, -50%)';
    this.base.classList.remove('active');
    this.base.style.left = '';
    this.base.style.top = '';
  }

  // ---------- NÚT CHIÊU: KÉO ĐỂ NGẮM ----------
  skillSpec(key) {
    const s = this.champ.skills[key];
    // Chiêu đang ở dạng dùng lại (VD Ma Quân: X thành tốc biến) thì ngắm theo vùng chỉ báo riêng
    return (this.character.isRecast?.(key) && s.recastIndicator) || s.indicator;
  }

  // Tầm chiêu theo mô tả vùng chỉ báo (chiêu quanh người: 0)
  skillRange(key) {
    const s = this.skillSpec(key);
    if (s.type === 'circle') return 0;
    return s.range ?? s.length ?? 10;
  }

  onSkillDown(e, key, el) {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    if (this.aim || !this.character.canCast(key)) return;
    const c = viewport.centerOf(el);
    this.aim = {
      key, pointerId: e.pointerId,
      center: new THREE.Vector2(c.x, c.y),
      point: this.autoAimPoint(key),
      moved: false,
      overCancel: false   // vị trí kéo cuối cùng có nằm trên nút Huỷ không
    };
    this.input.startAiming(key);
    this.cancelBtn.classList.add('show');
    this.showAim();
  }

  // Chạm nhanh: nhắm kẻ địch gần nhất trong tầm, không có thì bắn thẳng phía trước
  autoAimPoint(key) {
    const c = this.character;
    const range = this.skillRange(key);
    if (range <= 0) return c.position.clone();
    const target = this.nearestEnemy(range * 1.15, true);
    if (target) return target.position.clone().setY(0);
    const f = new THREE.Vector3(Math.sin(c.facingAngle), 0, Math.cos(c.facingAngle));
    return c.position.clone().addScaledVector(f, range * 0.7).setY(0);
  }

  // Kẻ địch gần nhất nhìn thấy được (ưu tiên tướng)
  nearestEnemy(maxDist, champsFirst = true) {
    const c = this.character;
    if (!this.world) return null;
    let best = null;
    let bestScore = Infinity;
    for (const u of this.world.enemiesOf(c.team)) {
      if (u.isDead || !this.world.canSee(c.team, u)) continue;
      const d = horizontalDistance(u.position, c.position);
      if (d > maxDist + (u.hitRadius ?? 1)) continue;
      const score = d - (champsFirst && u.isChampion ? 100 : 0) + (u.isStructure ? 50 : 0);
      if (score < bestScore) { bestScore = score; best = u; }
    }
    return best;
  }

  // Đổi độ lệch kéo trên màn hình thành điểm ngắm trên mặt đất
  dragToPoint(key, dx, dy) {
    const c = this.character;
    const range = this.skillRange(key);
    const len = Math.hypot(dx, dy);
    if (range <= 0) return c.position.clone().setY(0);
    const { camForward, camRight } = this.input.getCameraAxes();
    const dir = new THREE.Vector3().addScaledVector(camRight, dx).addScaledVector(camForward, -dy).normalize();
    const dist = Math.min(1, len / AIM_RADIUS) * range;
    return c.position.clone().addScaledVector(dir, Math.max(dist, 1.5)).setY(0);
  }

  showAim() {
    const a = this.aim;
    if (!a) return;
    this.input.mouseGroundPoint.copy(a.point);
    this.indicators?.update(this.character.position, a.point);
  }

  // x, y: toạ độ trong game. Nút Huỷ tròn -> so khoảng cách tới tâm (đúng cả khi game bị xoay)
  overCancel(x, y) {
    if (!this.cancelBtn.classList.contains('show')) return false;
    const c = viewport.centerOf(this.cancelBtn);
    const radius = this.cancelBtn.offsetWidth / 2 + CANCEL_SLOP;
    return Math.hypot(x - c.x, y - c.y) <= radius;
  }

  // ---------- NÚT ĐÁNH THƯỜNG ----------
  onAttackDown(e) {
    if (!this.enabled) return;
    e.preventDefault();
    e.stopPropagation();
    this.attackPointer = e.pointerId;
    this.input.mouseHeld = true;
    this.input.mouseHeldTime = 0;
    this.attack();
  }

  attack() {
    const c = this.character;
    if (!this.input.enabled || !c.canAct || this.aim) return;
    // Tự quay về kẻ địch gần nhất trong tầm đánh (+ chút dư)
    const reach = (c.kit.M1.range ?? c.kit.M1.reach ?? 5) + 3;
    const t = this.nearestEnemy(reach, true);
    if (t) c.faceTowards(t.position);
    c.punch(this.input.vfx, this.input.targets);
  }

  // ---------- SỰ KIỆN CHUNG ----------
  onMove(e) {
    if (!this.enabled) return;
    const p = viewport.toLocal(e.clientX, e.clientY);
    if (e.pointerId === this.stickPointer) {
      e.preventDefault();
      this.updateStick(p.x, p.y);
    } else if (this.aim && e.pointerId === this.aim.pointerId) {
      e.preventDefault();
      const dx = p.x - this.aim.center.x;
      const dy = p.y - this.aim.center.y;
      // Đang ở trên nút Huỷ: giữ nguyên điểm ngắm cũ, chỉ báo chuyển trạng thái huỷ
      this.aim.overCancel = this.overCancel(p.x, p.y);
      if (!this.aim.overCancel && Math.hypot(dx, dy) > TAP_THRESHOLD) {
        this.aim.moved = true;
        this.aim.point = this.dragToPoint(this.aim.key, dx, dy);
      }
      this.cancelBtn.classList.toggle('hot', this.aim.overCancel);
      this.showAim();
    }
  }

  onUp(e, cancelled) {
    if (e.pointerId === this.stickPointer) {
      this.releaseStick();
    } else if (this.aim && e.pointerId === this.aim.pointerId) {
      const a = this.aim;
      this.aim = null;
      // Huỷ nếu: trình duyệt huỷ thao tác chạm, vị trí kéo cuối nằm trên nút Huỷ,
      // hoặc điểm thả nằm trên nút Huỷ (dự phòng)
      const p = viewport.toLocal(e.clientX, e.clientY);
      const cancel = cancelled || a.overCancel || this.overCancel(p.x, p.y);
      this.cancelBtn.classList.remove('show', 'hot');
      if (cancel) {
        this.input.cancelAiming();
      } else {
        if (!a.moved) a.point = this.autoAimPoint(a.key); // chạm nhanh: nhắm lại lúc thả
        this.input.castAt(a.key, a.point);
      }
    } else if (e.pointerId === this.attackPointer) {
      this.attackPointer = null;
      this.input.releaseHold();
    }
  }

  // Mỗi khung hình: giữ nút đánh = đánh liên tục (trừ tướng giữ để tụ sáng)
  update() {
    if (!this.enabled) return;
    if (this.attackPointer !== null && !this.character.setGathering) {
      const c = this.character;
      if (c.attackCooldown <= 0 && !c.isPunching) this.attack();
    }
    if (this.aim) {
      // Nhân vật di chuyển trong lúc ngắm: chỉ báo bám theo
      if (!this.aim.moved) this.aim.point = this.autoAimPoint(this.aim.key);
      this.showAim();
    }
  }
}
