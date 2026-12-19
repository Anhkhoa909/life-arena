import * as THREE from 'three';
import { soundFX } from './audio.js';
import { SKILLS, CHAMPION, RUN_BLEND } from './skillConfig.js';
import { Vital } from './vitals.js';
import { UnitStatus } from './status.js';
import { horizontalDistance } from './world.js';
import { box, stdMat, addFace, addBoots, markEdges, makeBlobShadow } from './modelParts.js';
import { buildBlockBody, poseBlockBody, settleBlockBody, BODY_RISE } from './blockBody.js';
import { circleHazard } from './hazards.js';
import { itemBonus, itemHit, EMPTY_BONUS, planPurchase } from './economy.js';
import { GOLD, ITEM_BY_ID, ARMOR_BUFF } from './skillConfig.js';
import { applySkinExtras } from './skins.js';

// Bảng màu theo phe
// (sáng hơn bản đầu để không lẫn vào nền sàn tối)
const PALETTES = {
  blue: { torso: 0x2c4470, legs: 0x1b2438, accent: 0x00e5ff, accentEmissive: 0x005566, skin: 0xf5cd30 },
  red: { torso: 0x6e2232, legs: 0x2a1016, accent: 0xff3355, accentEmissive: 0x550015, skin: 0xf5cd30 }
};

// Getter gốc (theo chuỗi prototype) của một thuộc tính - bỏ qua lớp bọc Giật Mặt Nạ đặt trên đối tượng
function protoGetter(obj, name) {
  for (let p = Object.getPrototypeOf(obj); p; p = Object.getPrototypeOf(p)) {
    const d = Object.getOwnPropertyDescriptor(p, name);
    if (d) return d.get ?? (() => d.value);
  }
  return null;
}
function rawGet(obj, name) {
  const g = protoGetter(obj, name);
  return g ? g.call(obj) : undefined;
}
// Bọc 1 lần cho mỗi đối tượng (Giật Mặt Nạ): xem RobloxCharacter.applyMaskBreak
function installMaskWrappers(u) {
  if (u.maskWrapped) return;
  u.maskWrapped = true;
  const on = () => u.maskBreakTimer > 0 && !u.isDead && u.maskSnap;
  for (const name of ['isUnstoppable', 'isUndying']) {
    Object.defineProperty(u, name, {
      configurable: true,
      get() { const v = rawGet(u, name); return on() && v && !u.maskSnap[name] ? false : v; }
    });
  }
  Object.defineProperty(u, 'moveSpeedMultiplier', {
    configurable: true,
    get() { const v = rawGet(u, 'moveSpeedMultiplier') ?? 1; return on() && v > u.maskSnap.speed ? u.maskSnap.speed : v; }
  });
}

export class RobloxCharacter {
  constructor(scene, { team = 'blue', name = 'Terro', spawnPoint = null, palette = null, kit = SKILLS, championId = 'brawler', stats = null, skin = null } = {}) {
    const S = { ...CHAMPION, ...(stats || {}) }; // chỉ số riêng của tướng ghi đè chỉ số chung
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Phe & định danh
    this.team = team;
    this.name = name;
    this.championId = championId;
    this.kit = kit;            // bộ chỉ số chiêu của tướng này
    this.isCharging = false;   // đang lao (dùng cho tư thế lao của các tướng khác)
    this.castPoseTimer = 0;    // > 0: đang giơ tay niệm chiêu
    this.isChampion = true;
    this.hitRadius = CHAMPION.hitRadius;
    this.walkSpeed = S.walkSpeed;     // tốc độ chạy riêng của tướng (ghi đè được qua stats)
    this.sprintSpeed = S.sprintSpeed;
    this.mobilityLockTimer = 0;       // > 0: bị giam (Thánh Vực) - chiêu di chuyển mất tác dụng
    this.slowTimer = 0;               // > 0: bị làm chậm
    this.slowRatio = 0;               // giảm bao nhiêu % tốc chạy (0.4 = chậm 40%)
    this.paralyzeTimer = 0;           // > 0: tê liệt - vẫn đi lại / lướt, không đánh thường & không dùng chiêu
    this.paralyzeFx = null;
    this.carriedBy = null;            // đang được tướng đồng đội cõng trên lưng (Cõng Chạy)
    this.armorBuffs = {};             // giáp từ buff theo nguồn: { key: { ratio, timer } } (Campa: hào quang / chuông / thánh ca)
    this.maskBreakTimer = 0;          // > 0: bị Giật Mặt Nạ (Kirra) - không nhận hiệu ứng có lợi MỚI
    this.rootTimer = 0;               // > 0: bị ghìm chân (Vồ Mồi của Kirra) - đứng yên, không lướt, vẫn ra đòn
    this.world = null;
    this.bushIndex = -1;
    this.revealTimer = 0;
    this.aggroUntil = 0;       // đến lúc này lính/trụ địch ưu tiên đánh mình
    this.lastDamageSource = null;

    // Physics / Transform
    this.spawnPoint = spawnPoint ? spawnPoint.clone() : new THREE.Vector3(0, 0, 0);
    this.position = this.spawnPoint.clone();
    this.facingAngle = team === 'blue' ? Math.PI : 0;
    this.currentYaw = this.facingAngle;
    this.isGrounded = true;
    this.jumpVelocity = 0;

    // Movement state
    this.isMoving = false;
    this.isSprinting = false;
    this.isDashing = false;
    this.isBlocking = false;
    this.dashTimer = 0;
    this.dashDuration = 0.22;
    this.dashCooldown = 0;
    this.dashCooldownMax = 0.8;
    this.dashDirection = new THREE.Vector3();

    // M1 Basic Attack state
    this.attackCooldown = 0;   // giãn cách giữa 2 đòn đánh thường
    this.comboIndex = 0;
    this.comboTimer = 0;
    this.punchTimer = 0;
    this.isPunching = false;

    // ========================================================
    // BỘ CHIÊU THỨC CON TƯỚNG ĐẦU TIÊN (CHAMPION 1)
    // Cooldown nhanh để test mượt mà không phải đợi lâu
    // ========================================================

    // CHIÊU 1: NHẢY BỔ (Z)
    this.cdZ = 0;
    this.cdZMax = kit.Z.cooldown;
    this.isLeaping = false;
    this.leapTimer = 0;
    this.leapDuration = SKILLS.Z.leapDuration;
    this.leapStartPos = new THREE.Vector3();
    this.leapTargetPos = new THREE.Vector3();

    // CHIÊU 2: DẬM ĐẤT KÉO ĐỐI THỦ & CHOÁNG (X)
    this.cdX = 0;
    this.cdXMax = kit.X.cooldown;
    this.isStomping = false;
    this.stompTimer = 0;

    // CHIÊU CUỐI: GẦM THÉT HẤT TUNG & CHOÁNG 2.0 GIÂY (C)
    this.cdC = 0;
    this.cdCMax = kit.C.cooldown;
    this.isRoaring = false;
    this.roarTimer = 0;

    // Animation internal counters
    this.animTime = 0;
    this.runCycle = 0;

    // ========================================================
    // MÁU & NĂNG LƯỢNG (KIỂU LIÊN QUÂN)
    // ========================================================
    this.health = new Vital({
      max: S.maxHp,
      regen: S.hpRegen,
      outOfCombatRegen: S.outOfCombatHpRegen,
      outOfCombatDelay: S.outOfCombatDelay
    });
    this.mana = new Vital({ max: S.maxMana, regen: S.manaRegen, regenWhenEmpty: true });
    // Chỉ số gốc (đồ cộng thêm lên trên)
    this.baseMaxHp = S.maxHp;
    this.baseMaxMana = S.maxMana;
    this.baseManaRegen = S.manaRegen;
    this.baseHpRegen = S.hpRegen;

    // VÀNG & TRANG BỊ (economy.js): vàng do World.economy cộng; đồ mua ở bất cứ đâu
    this.gold = GOLD.start;
    this.items = [];           // id đồ đang có (tối đa GOLD.maxItems)
    this.bonus = { ...EMPTY_BONUS };
    this.killStreak = 0;       // số mạng hạ liên tiếp chưa chết (tiền thưởng cho ai hạ được mình)
    this.infiniteGold = false; // sảnh luyện tập: vàng vô hạn để thử build đồ (mua không mất vàng)
    this.onItems = null;       // () - giao diện vẽ lại ô đồ
    this.isDead = false;
    this.respawnTimer = 0;

    // Callback hiển thị số sát thương nhận vào: (amount, worldPos, kind)
    this.onDamage = null;

    // Khống chế (choáng / kéo / hất tung / đẩy lùi)
    this.status = new UnitStatus(this, { starHeight: 6.2 });

    this.palette = palette || PALETTES[team] || PALETTES.blue;
    // Skin (skins.js): bảng màu ghi đè + đồ thêm vào mô hình + hào quang
    this.skin = skin && skin.champ === championId ? skin : null;
    if (this.skin?.palette) this.palette = { ...this.palette, ...this.skin.palette };
    this.materials = [];
    this.opacity = 1;
    this.buildModel();
    if (this.skin) applySkinExtras(this, this.skin);
  }

  // Đang trong một động tác không thể ngắt (lướt / chiêu) -> không tung chiêu khác
  get isBusy() {
    return this.isLeaping || this.isDashing || this.isStomping || this.isRoaring ||
      this.isCharging || this.castPoseTimer > 0;
  }

  // Tung chiêu theo phím - lớp con (tướng khác) ghi đè để dùng bộ chiêu riêng.
  // aimPoint: điểm chuột trên mặt đất.
  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castSkillZ(aimPoint, vfx, targets, camera);
    if (key === 'X') return this.castSkillX(aimPoint, vfx, targets, camera);
    if (key === 'C') return this.castSkillC(vfx, targets, camera);
    return false;
  }

  // Móc cập nhật chiêu riêng mỗi khung hình (lớp con ghi đè)
  updateSkills(dt, vfx, targets, camera) {}

  // Chiêu đang bay / đang nạp mà đối thủ né được (bot dùng để né). Đấu Sĩ: chỗ tiếp đất của Nhảy Bổ.
  dodgeHazards() {
    if (this.championId !== 'brawler' || !this.isLeaping || !this.leapRef) return [];
    return [circleHazard(this.leapRef, this.leapTargetPos, SKILLS.Z.radius, this.leapDuration - this.leapTimer)];
  }

  get isControlled() {
    return this.status.isControlled;
  }

  // Đang bay trên không khi nhảy bổ / đang được cõng -> không bị va chạm đẩy
  get ignoreCollision() {
    return this.isLeaping || !!this.carriedBy;
  }

  // Không thể bị chọn làm mục tiêu / không nhận sát thương / phe địch không thấy (Hắc Giông đang lặn)
  get isUntargetable() {
    return false;
  }

  // Hệ số tốc độ chạy (lớp con ghi đè khi có hiệu ứng tăng tốc)
  get moveSpeedMultiplier() {
    return 1;
  }

  // Còn sống và không bị khống chế -> được di chuyển / ra đòn.
  // Bị tướng ĐỊCH cõng đi (Hộ Vệ bắt cóc) thì không làm gì được; đồng đội cõng thì vẫn ra đòn được.
  get canAct() {
    if (this.carriedBy && this.carriedBy.team !== this.team) return false;
    if (this.netControlled) return false; // máy khách: chủ phòng báo đang bị khống chế
    return !this.isDead && !this.status.isControlled;
  }

  // Danh sách mục tiêu chiêu thức có thể trúng.
  // Nhận World (đánh mọi kẻ địch không phải công trình) hoặc 1 đơn vị lẻ (dùng trong test).
  getSkillTargets(arg) {
    if (!arg) return [];
    if (typeof arg.enemiesOf === 'function') {
      return arg.enemiesOf(this.team).filter(u => !u.isStructure);
    }
    const list = Array.isArray(arg) ? arg : [arg];
    return list.filter(u => u && !u.isDead && u !== this && u.team !== this.team);
  }

  // Mục tiêu của đòn đánh thường (gồm cả trụ)
  getAttackTargets(arg) {
    if (!arg) return [];
    if (typeof arg.enemiesOf === 'function') return arg.enemiesOf(this.team);
    const list = Array.isArray(arg) ? arg : [arg];
    return list.filter(u => u && !u.isDead && u !== this && u.team !== this.team);
  }

  // Làm mờ khi núp trong cỏ (nhìn từ phe mình)
  setOpacity(alpha) {
    if (Math.abs(alpha - this.opacity) < 0.01) return;
    this.opacity = alpha;
    for (const m of this.materials) {
      m.transparent = alpha < 1;
      m.opacity = alpha;
      m.depthWrite = alpha >= 1;
      m.needsUpdate = true;
    }
  }

  // --- NHẬN KHỐNG CHẾ (bỏ qua khi đang nhảy bổ) ---
  cancelActions() {
    this.isCharging = false;
    this.castPoseTimer = 0;
    this.isDashing = false;
    this.isStomping = false;
    this.isRoaring = false;
    this.isPunching = false;
    this.stompTimer = 0;
    this.roarTimer = 0;
    this.isGrounded = true;
    this.jumpVelocity = 0;
  }

  // Khống chế cắt ngang cú nhảy bổ: huỷ nhảy (không gây sát thương tiếp đất),
  // nếu đang ở trên không thì rơi tự do xuống
  interruptLeap() {
    if (!this.isLeaping) return;
    this.isLeaping = false;
    if (this.position.y > 0.05) {
      this.status.airborne = true;
      this.status.velocity.set(0, 0, 0);
    }
  }

  // Máy khách khi chơi qua mạng: chỉ VẼ theo chủ phòng, không tự tính sát thương / khống chế
  get isPuppet() {
    return !!this.world?.puppet;
  }

  applyStun(duration, vfx = null) {
    if (this.isDead || this.isPuppet) return;
    this.interruptLeap();
    this.cancelActions();
    this.status.applyStun(duration * this.ccFactor, vfx);
  }

  pullTowards(targetPos, duration, stunDuration, vfx = null) {
    if (this.isDead || this.isPuppet) return;
    this.interruptLeap();
    this.cancelActions();
    this.status.pullTowards(targetPos, duration, stunDuration * this.ccFactor, vfx);
  }

  knockback(dir, force, upVelocity = 0) {
    if (this.isDead || this.isPuppet) return;
    // Đẩy nhẹ (đòn thường) không cắt được cú nhảy; đòn hất lên thì có
    if (this.isLeaping && upVelocity <= 0) return;
    this.interruptLeap();
    if (upVelocity > 0) this.cancelActions();
    this.status.knockback(dir, force, upVelocity);
  }

  knockup(upVelocity, stunDuration, vfx = null) {
    if (this.isDead || this.isPuppet) return;
    this.interruptLeap();
    this.cancelActions();
    this.status.knockup(upVelocity, stunDuration * this.ccFactor, vfx);
  }

  // --- DI CHUYỂN (dùng chung cho người chơi & bot) ---
  // 11/12/2026 (người dùng): bỏ phím chạy nhanh (Shift) -> mọi tướng (người, bot, điện thoại) chạy 1 tốc độ cố định
  // runSpeed (xem RUN_BLEND). Tham số sprint giữ lại cho khỏi đổi chỗ gọi, không dùng nữa.
  get runSpeed() { return this.walkSpeed + (this.sprintSpeed - this.walkSpeed) * RUN_BLEND; }

  applyMovement(moveDir, hasInput, _sprint, dt) {
    if (this.carriedBy) { this.isMoving = false; return; } // đang được cõng: người cõng lo di chuyển
    this.isMoving = hasInput && this.canAct && !(this.rootTimer > 0); // bị ghìm chân: đứng yên
    this.isSprinting = this.isMoving; // hoạt ảnh chạy
    if (!this.isMoving || this.isDashing || this.isLeaping || this.isRoaring || this.isStomping ||
        this.isCharging || this.castPoseTimer > 0) return;

    const speed = this.runSpeed * this.moveSpeedMultiplier * this.slowFactor * (1 + (this.bonus?.speed || 0));
    this.position.x += moveDir.x * speed * dt;
    this.position.z += moveDir.z * speed * dt;
    this.facingAngle = Math.atan2(moveDir.x, moveDir.z);
  }

  faceTowards(pos) {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    if (dx * dx + dz * dz > 0.0025) {
      this.facingAngle = Math.atan2(dx, dz);
      this.currentYaw = this.facingAngle;
    }
  }

  // Bị giam: lướt / nhảy / giật lùi không còn dịch chuyển (chiêu vẫn dùng được)
  get isMobilityLocked() {
    return this.mobilityLockTimer > 0;
  }

  lockMobility(duration) {
    if (this.isPuppet) return;
    this.mobilityLockTimer = Math.max(this.mobilityLockTimer, duration * this.ccFactor);
  }

  // --- LÀM CHẬM: giảm tốc chạy (không phải khống chế cứng, vẫn ra đòn được) ---
  // Bạo Quân trong Thánh Vực miễn (isUnstoppable). Hiệu ứng mạnh hơn / lâu hơn thì ghi đè.
  applySlow(ratio, duration) {
    if (this.isDead || this.isUnstoppable || this.isPuppet) return;
    if (this.slowTimer <= 0 || ratio >= this.slowRatio) this.slowRatio = ratio;
    this.slowTimer = Math.max(this.slowTimer, duration * this.ccFactor);
  }

  // --- GHÌM CHÂN: không chạy, không lướt (khoá lướt cùng lúc), vẫn đánh / dùng chiêu tại chỗ ---
  applyRoot(duration) {
    if (this.isDead || this.isUnstoppable || this.isPuppet) return;
    const d = duration * this.ccFactor;
    this.rootTimer = Math.max(this.rootTimer, d);
    this.lockMobility(duration);
  }

  get isRooted() {
    return this.rootTimer > 0 && !this.isDead;
  }

  get isSlowed() {
    return this.slowTimer > 0;
  }

  // --- TÊ LIỆT (Kim Bằng Kích của Vạn Thú): không phải khống chế cứng - vẫn đi lại / lướt được,
  // nhưng không đánh thường & không dùng chiêu. Đang miễn khống chế (isUnstoppable) thì miễn.
  applyParalyze(duration) {
    if (this.isDead || this.isUnstoppable || this.isPuppet) return;
    this.paralyzeTimer = Math.max(this.paralyzeTimer, duration * this.ccFactor);
  }

  get isParalyzed() {
    return this.paralyzeTimer > 0 && !this.isDead;
  }

  // Tia điện tím xoay quanh đầu khi tê liệt (cả phía máy khách, theo paralyzeTimer chủ phòng gửi)
  updateParalyzeFx(dt) {
    const on = this.isParalyzed;
    if (on && !this.paralyzeFx) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xd9a6ff, transparent: true, opacity: 0.9, depthWrite: false });
      for (let i = 0; i < 3; i++) {
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.16), mat);
        const a = (i / 3) * Math.PI * 2;
        bolt.position.set(Math.sin(a) * 1.1, 0, Math.cos(a) * 1.1);
        bolt.rotation.z = 0.5;
        g.add(bolt);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 6, 24), mat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      g.position.y = this.status.starHeight - 0.4;
      this.group.add(g);
      this.paralyzeFx = { group: g, mat };
    }
    if (!this.paralyzeFx) return;
    if (!on) {
      this.group.remove(this.paralyzeFx.group);
      this.paralyzeFx.group.traverse(o => o.geometry?.dispose());
      this.paralyzeFx.mat.dispose();
      this.paralyzeFx = null;
      return;
    }
    this.paralyzeFx.group.rotation.y += dt * 6;
    this.paralyzeFx.mat.opacity = 0.6 + 0.35 * Math.abs(Math.sin(this.animTime * 18));
  }

  get slowFactor() {
    return this.slowTimer > 0 ? 1 - this.slowRatio : 1;
  }

  // --- GIÁP TỪ BUFF (hỗ trợ của đồng đội): mỗi nguồn (key) giữ 1 giá trị, nguồn khác nhau cộng dồn,
  // tổng có trần ARMOR_BUFF.cap. Cùng nguồn: lấy giá trị lớn hơn, thời gian dài hơn. Tính trong itemHit().
  applyArmorBuff(key, ratio, duration) {
    if (this.isDead || this.isPuppet || this.maskBreakTimer > 0) return; // Giật Mặt Nạ: không nhận giáp mới
    const b = this.armorBuffs[key];
    if (b && b.timer > 0) {
      b.ratio = Math.max(b.ratio, ratio);
      b.timer = Math.max(b.timer, duration);
    } else {
      this.armorBuffs[key] = { ratio, timer: duration };
    }
  }

  get buffArmor() {
    let sum = 0;
    for (const k in this.armorBuffs) {
      const b = this.armorBuffs[k];
      if (b.timer > 0) sum += b.ratio;
    }
    return Math.min(ARMOR_BUFF.cap, sum);
  }

  hasArmorBuff(key) {
    return (this.armorBuffs[key]?.timer ?? 0) > 0;
  }

  // --- GIẢI KHỐNG CHẾ: hết choáng / bị kéo / chậm / tê liệt / bị giam. Đang bay vì bị hất thì vẫn rơi xuống
  // (không treo lơ lửng) nhưng hết choáng ngay khi chạm đất.
  cleanseCC() {
    if (this.isDead || this.isPuppet || this.maskBreakTimer > 0) return; // Giật Mặt Nạ: không được giải khống chế
    const s = this.status;
    s.stunTimer = 0;
    s.pull.active = false;
    if (s.stunEffect) { s.stunEffect.destroy(); s.stunEffect = null; }
    this.slowTimer = 0;
    this.paralyzeTimer = 0;
    this.mobilityLockTimer = 0;
    this.rootTimer = 0;
  }

  // --- GIẬT MẶT NẠ (Kirra X): trong `duration` giây không nhận hiệu ứng có lợi MỚI. Cái đang có giữ nguyên.
  // Giáp từ buff & giải khống chế: chặn thẳng ở applyArmorBuff / cleanseCC.
  // Miễn khống chế (isUnstoppable), bất tử (isUndying), tăng tốc (moveSpeedMultiplier > 1) do từng lớp con tự tính
  // -> bọc getter ngay trên đối tượng: lúc bị giật mà chưa có thì coi như không có, tăng tốc không vượt mức lúc bị giật.
  applyMaskBreak(duration) {
    if (this.isDead || this.isPuppet) return;
    installMaskWrappers(this);
    if (!(this.maskBreakTimer > 0)) {
      this.maskSnap = {
        isUnstoppable: !!rawGet(this, 'isUnstoppable'),
        isUndying: !!rawGet(this, 'isUndying'),
        speed: Math.max(1, rawGet(this, 'moveSpeedMultiplier') ?? 1)
      };
    }
    this.maskBreakTimer = Math.max(this.maskBreakTimer, duration);
  }

  get isMaskBroken() {
    return this.maskBreakTimer > 0 && !this.isDead;
  }

  // Hệ số sát thương gây ra (lớp con ghi đè khi có hiệu ứng tăng sát thương)
  get damageMultiplier() {
    return 1;
  }

  // Thời gian hồi chiêu còn lại theo phím
  getCooldown(key) {
    return { Z: this.cdZ, X: this.cdX, C: this.cdC }[key] ?? 0;
  }

  hasManaFor(key) {
    return this.mana.current >= (this.kit[key]?.manaCost ?? 0);
  }

  // Có thể tung chiêu ngay bây giờ không (hồi chiêu, năng lượng, trạng thái)
  // replaying: máy khách đang diễn lại chiêu chủ phòng đã xác nhận -> luôn cho phép
  canCast(key) {
    if (this.replaying) return true;
    return this.canAct && !this.isParalyzed && !this.isBusy && this.getCooldown(key) <= 0 && this.hasManaFor(key);
  }

  // Bắt đầu tung chiêu: trừ năng lượng + đặt hồi chiêu
  beginCast(key) {
    if (this.replaying) return true; // hồi chiêu / năng lượng do chủ phòng gửi sang
    if (!this.canCast(key)) return false;
    this.mana.spend(this.kit[key].manaCost);
    if (key === 'Z') this.cdZ = this.cdZMax * this.cooldownFactor;
    if (key === 'X') this.cdX = this.cdXMax * this.cooldownFactor;
    if (key === 'C') this.cdC = this.cdCMax * this.cooldownFactor;
    return true;
  }

  // --- TRANG BỊ ---
  // Lý do không mua được (null: mua được)
  buyBlock(id) {
    const plan = planPurchase(this.items, id);
    if (!plan) return 'Không có món này';
    if (this.items.length - plan.consume.length >= GOLD.maxItems) return `Đã đủ ${GOLD.maxItems} món`;
    if (!this.infiniteGold && this.gold < plan.cost) return 'Không đủ vàng';
    return null;
  }

  // Giá phải trả để mua `id` lúc này (đã trừ nguyên liệu đang có)
  buyCost(id) {
    return planPurchase(this.items, id)?.cost ?? Infinity;
  }

  // Mua: nguyên liệu đang có (nếu là công thức ghép) biến mất, chỉ trả phần còn thiếu
  buyItem(id) {
    if (this.isPuppet || this.buyBlock(id)) return false;
    const plan = planPurchase(this.items, id);
    if (!this.infiniteGold) this.gold -= plan.cost;
    const used = new Set(plan.consume);
    this.items = this.items.filter((_, i) => !used.has(i));
    this.items.push(id);
    this.applyItems();
    return true;
  }

  // Bán món ở ô `slot`: lấy lại 60% giá
  sellItem(slot) {
    if (this.isPuppet) return false;
    const id = this.items[slot];
    if (!id) return false;
    this.items.splice(slot, 1);
    if (!this.infiniteGold) this.gold += Math.floor(ITEM_BY_ID[id].price * GOLD.sellRatio);
    this.applyItems();
    return true;
  }

  // Tính lại chỉ số theo đồ. Máu / năng lượng tối đa tăng thì máu hiện tại tăng theo (như vừa được cộng thêm).
  // keepCurrent: máy khách - máu / năng lượng hiện tại theo ảnh chụp của chủ phòng
  applyItems(keepCurrent = false) {
    this.bonus = itemBonus(this.items);
    const fit = (vital, max) => {
      const delta = max - vital.max;
      vital.max = max;
      if (!keepCurrent && delta > 0 && !this.isDead) vital.current += delta;
      vital.current = Math.min(vital.current, max);
      vital.trail = Math.min(Math.max(vital.trail, vital.current), max);
    };
    fit(this.health, this.baseMaxHp + this.bonus.hp);
    fit(this.mana, this.baseMaxMana + this.bonus.mana);
    this.mana.regen = this.baseManaRegen + this.bonus.manaRegen;
    // Máy khách: máu chỉ đổi theo chủ phòng (không tự hồi)
    if (!this.netTarget) this.health.regen = this.baseHpRegen + this.bonus.hpRegen;
    this.onItems?.();
  }

  // Hệ số hồi chiêu từ đồ (Thiên Cơ Thư)
  get cooldownFactor() {
    return 1 - (this.bonus?.cdr || 0);
  }

  // Hệ số thời gian bị khống chế (kháng khống chế từ đồ)
  get ccFactor() {
    return 1 - (this.bonus?.tenacity || 0);
  }

  // --- NHẬN SÁT THƯƠNG ---
  takeDamage(amount, kind = 'taken', source = null) {
    if (this.isDead || this.isPuppet || this.isUntargetable) return 0;
    [amount, kind] = itemHit(amount, kind, source, this); // trang bị: sát thương của người đánh, giáp của mình
    const actual = this.health.damage(amount);
    if (source) this.lastDamageSource = source;
    if (actual > 0) {
      // Số bay lên = toàn bộ sát thương gây ra, không bị cắt theo máu còn lại
      if (this.onDamage) this.onDamage(amount, this.position, 'taken');
      this.world?.notifyDamage(this, amount, kind, source);
    }
    if (this.health.isEmpty) this.die(source || this.lastDamageSource);
    return actual;
  }

  die(killer = null) {
    this.isDead = true;
    this.endHitFlash();
    this.respawnTimer = CHAMPION.respawnTime;
    this.status.clear();
    this.slowTimer = 0;
    this.paralyzeTimer = 0;
    this.armorBuffs = {};
    this.maskBreakTimer = 0;
    this.rootTimer = 0;
    this.updateParalyzeFx(0);

    // Hủy mọi trạng thái đang dở
    this.isLeaping = false;
    this.isDashing = false;
    this.isStomping = false;
    this.isRoaring = false;
    this.isPunching = false;
    this.isBlocking = false;
    this.isCharging = false;
    this.castPoseTimer = 0;
    this.stompTimer = 0;
    this.roarTimer = 0;
    this.isGrounded = true;
    this.jumpVelocity = 0;
    this.position.y = 0;

    soundFX.playGroundSlamImpact();
    this.world?.notifyDeath(this, killer);
  }

  respawn() {
    this.isDead = false;
    this.health.refill();
    this.mana.refill();
    this.status.clear();
    this.position.copy(this.spawnPoint);
    this.cdZ = 0;
    this.cdX = 0;
    this.cdC = 0;
    this.dashCooldown = 0;
    this.root.rotation.x = 0;
    this.revealTimer = 0;
    this.lastDamageSource = null;
    this.facingAngle = this.team === 'blue' ? Math.PI : 0;
    this.currentYaw = this.facingAngle;
  }

  buildModel() {
    const P = this.palette;
    const headMat = new THREE.MeshStandardMaterial({
      color: P.skin,
      roughness: 0.35,
      metalness: 0.1
    });

    const torsoMat = new THREE.MeshStandardMaterial({
      color: P.torso,
      roughness: 0.5,
      metalness: 0.2
    });

    const legMat = new THREE.MeshStandardMaterial({
      color: P.legs,
      roughness: 0.6,
      metalness: 0.1
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: P.skin,
      roughness: 0.35
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: P.accent,
      emissive: P.accentEmissive,
      roughness: 0.2
    });
    this.materials = [headMat, torsoMat, legMat, skinMat, accentMat];

    this.root = new THREE.Group();
    this.group.add(this.root);
    // Bóng giả dưới chân (nằm ngoài root: không chìm / xoay theo người; updateAnimations giữ nó sát đất)
    this.blobShadow = makeBlobShadow(4.4, 0.62);
    this.group.add(this.blobShadow);

    // Torso (2 x 2 x 1)
    const torsoGeo = markEdges(new THREE.BoxGeometry(2.0, 2.0, 1.0));
    this.torso = new THREE.Mesh(torsoGeo, torsoMat);
    this.torso.position.y = 3.0;
    this.torso.castShadow = true;
    this.torso.receiveShadow = true;
    this.root.add(this.torso);

    const crestGeo = markEdges(new THREE.BoxGeometry(0.8, 0.8, 0.08));
    const crest = new THREE.Mesh(crestGeo, accentMat);
    crest.position.set(0, 0.2, 0.51);
    this.torso.add(crest);

    // Head
    const headGeo = markEdges(new THREE.BoxGeometry(1.25, 1.25, 1.25));
    this.head = new THREE.Mesh(headGeo, headMat);
    this.head.position.set(0, 1.625, 0);
    this.head.castShadow = true;
    this.torso.add(this.head);

    // Left Arm
    this.leftShoulder = new THREE.Group();
    this.leftShoulder.position.set(-1.5, 0.8, 0);
    this.torso.add(this.leftShoulder);

    const armGeo = markEdges(new THREE.BoxGeometry(1.0, 2.0, 1.0));
    this.leftArm = new THREE.Mesh(armGeo, torsoMat);
    this.leftArm.position.y = -1.0;
    this.leftArm.castShadow = true;
    this.leftShoulder.add(this.leftArm);

    const handGeo = markEdges(new THREE.BoxGeometry(1.02, 0.45, 1.02));
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.y = -0.8;
    this.leftArm.add(leftHand);

    // Right Arm
    this.rightShoulder = new THREE.Group();
    this.rightShoulder.position.set(1.5, 0.8, 0);
    this.torso.add(this.rightShoulder);

    this.rightArm = new THREE.Mesh(armGeo, torsoMat);
    this.rightArm.position.y = -1.0;
    this.rightArm.castShadow = true;
    this.rightShoulder.add(this.rightArm);

    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.y = -0.8;
    this.rightArm.add(rightHand);

    // Legs (Khúc 1 & Khúc 2)
    const thighGeo = markEdges(new THREE.BoxGeometry(1.0, 1.0, 1.0));
    const shinGeo = markEdges(new THREE.BoxGeometry(1.0, 1.0, 1.0));

    // Left Leg
    this.leftHip = new THREE.Group();
    this.leftHip.position.set(-0.5, -1.0, 0);
    this.torso.add(this.leftHip);

    this.leftThigh = new THREE.Mesh(thighGeo, legMat);
    this.leftThigh.position.y = -0.5;
    this.leftThigh.castShadow = true;
    this.leftHip.add(this.leftThigh);

    this.leftKnee = new THREE.Group();
    this.leftKnee.position.set(0, -1.0, 0);
    this.leftHip.add(this.leftKnee);

    this.leftShin = new THREE.Mesh(shinGeo, legMat);
    this.leftShin.position.y = -0.5;
    this.leftShin.castShadow = true;
    this.leftKnee.add(this.leftShin);

    // Right Leg
    this.rightHip = new THREE.Group();
    this.rightHip.position.set(0.5, -1.0, 0);
    this.torso.add(this.rightHip);

    this.rightThigh = new THREE.Mesh(thighGeo, legMat);
    this.rightThigh.position.y = -0.5;
    this.rightThigh.castShadow = true;
    this.rightHip.add(this.rightThigh);

    this.rightKnee = new THREE.Group();
    this.rightKnee.position.set(0, -1.0, 0);
    this.rightHip.add(this.rightKnee);

    this.rightShin = new THREE.Mesh(shinGeo, legMat);
    this.rightShin.position.y = -0.5;
    this.rightShin.castShadow = true;
    this.rightKnee.add(this.rightShin);

    // Terro (cả skin): thân ghép khối (blockBody.js); skin đổi màu từng phần qua skin.block
    if (this.championId === 'brawler') buildBlockBody(this);
    if (this.championId === 'brawler') this.buildBrawlerGear();
  }

  // ---------- TRANG BỊ ĐẤU SĨ: tóc dựng, băng đô, găng rung chấn, giáp vai, đai lưng ----------
  buildBrawlerGear() {
    const P = this.palette;
    const hairMat = stdMat(this, 0x1c1410, { roughness: 0.8 });
    const metalMat = stdMat(this, 0x8a93a6, { metalness: 0.6, roughness: 0.35 });
    const darkMetal = stdMat(this, 0x3a4150, { metalness: 0.5, roughness: 0.45 });
    const glowMat = stdMat(this, P.accent, { emissive: P.accent, emissiveIntensity: 0.9 });
    const bootMat = stdMat(this, 0x2a1d14, { roughness: 0.8 });

    if (!this.blockBody) addFace(this, this.head, { mood: 'fierce' }); // thân ghép khối: không có mặt (người dùng chọn)

    // Tóc đen dựng ngược
    box(this.head, hairMat, 1.36, 0.3, 1.36, 0, 0.7, 0);
    box(this.head, hairMat, 1.36, 0.9, 0.3, 0, 0.3, -0.56);
    for (const [x, z, h, rx, rz] of [
      [-0.4, 0.3, 0.55, 0.5, 0.3], [0, 0.35, 0.65, 0.55, 0], [0.4, 0.3, 0.55, 0.5, -0.3],
      [-0.3, -0.25, 0.6, -0.3, 0.25], [0.3, -0.25, 0.6, -0.3, -0.25], [0, -0.1, 0.75, -0.1, 0]
    ]) {
      const s = box(this.head, hairMat, 0.32, h, 0.32, x, 0.85 + h / 2 - 0.1, z);
      s.rotation.set(rx, 0, rz);
    }
    // Băng đô + 2 đuôi bay sau gáy
    box(this.head, glowMat, 1.32, 0.18, 1.32, 0, 0.44, 0);
    for (const s of [-1, 1]) {
      const tail = box(this.head, glowMat, 0.16, 0.75, 0.08, s * 0.18, 0.15, -0.78);
      tail.rotation.set(0.6, 0, s * 0.35);
    }

    if (this.blockBody) return; // thân ghép khối đã có sẵn giáp vai, găng, đai, giày

    // Giáp vai
    for (const sh of [this.leftShoulder, this.rightShoulder]) {
      box(sh, metalMat, 1.25, 0.42, 1.25, 0, 0.12, 0, true);
      box(sh, glowMat, 1.27, 0.08, 1.27, 0, -0.1, 0);
    }
    // Găng rung chấn: khối kim loại to + vòng phát sáng
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, darkMetal, 1.3, 0.8, 1.3, 0, -0.65, 0, true);
      box(arm, glowMat, 1.32, 0.12, 1.32, 0, -0.32, 0);
      box(arm, metalMat, 0.9, 0.2, 0.2, 0, -0.75, 0.66); // đốt ngón tay
    }
    // Đai lưng + khoá
    box(this.torso, darkMetal, 2.06, 0.3, 1.06, 0, -0.82, 0);
    box(this.torso, metalMat, 0.45, 0.36, 0.08, 0, -0.82, 0.54);
    addBoots(this, bootMat);
  }

  // --- CHIÊU 1: NHẢY BỔ (Z) ---
  castSkillZ(targetLandingPos, vfx, targets, camera) {
    if (!this.beginCast('Z')) return false;

    this.isLeaping = true;
    this.isGrounded = true;
    this.jumpVelocity = 0;
    this.leapTimer = 0;
    this.leapRef = {}; // mỗi cú nhảy một "mã" riêng để bot quyết định né 1 lần
    this.leapStartPos.copy(this.position);

    // Giới hạn tầm nhảy (phòng khi nơi gọi chưa clamp) và không nhảy ra ngoài bản đồ
    const offset = new THREE.Vector3().subVectors(targetLandingPos, this.position);
    offset.y = 0;
    if (offset.length() > SKILLS.Z.maxRange) offset.setLength(SKILLS.Z.maxRange);
    if (this.isMobilityLocked) offset.set(0, 0, 0); // bị giam: nhảy tại chỗ, vẫn dập đất
    this.leapTargetPos.copy(this.position).add(offset);
    this.leapTargetPos.y = 0;
    this.world?.clampToBounds(this.leapTargetPos, this.hitRadius);

    const toTarget = new THREE.Vector3().subVectors(targetLandingPos, this.position);
    toTarget.y = 0;
    if (toTarget.lengthSq() > 0.01) {
      this.facingAngle = Math.atan2(toTarget.x, toTarget.z);
      this.currentYaw = this.facingAngle;
    }

    soundFX.playLeapLaunch();
    return true;
  }

  // --- CHIÊU 2: DẬM ĐẤT KÉO ĐỐI THỦ & CHOÁNG (X) ---
  castSkillX(aimGroundPos, vfx, targets, camera) {
    if (!this.beginCast('X')) return false;

    const cfg = SKILLS.X;
    this.isStomping = true;
    this.stompTimer = 0.35;

    // Xác định hướng dậm đất
    const toAim = new THREE.Vector3().subVectors(aimGroundPos, this.position);
    toAim.y = 0;
    if (toAim.lengthSq() < 0.01) {
      toAim.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    }
    toAim.normalize();

    this.facingAngle = Math.atan2(toAim.x, toAim.z);
    this.currentYaw = this.facingAngle;

    soundFX.playEarthStomp();
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.3);

    // Vệt nứt dài đúng bằng vùng kéo
    const fissureEnd = this.position.clone().addScaledVector(toAim, cfg.length);
    fissureEnd.y = 0;
    if (vfx) {
      const fissureStart = this.position.clone();
      fissureStart.y = 0;
      vfx.spawnFissureTrail(fissureStart, fissureEnd, this.skin?.fxColors);
    }

    // Kiểm tra trúng: hình chữ nhật dài cfg.length, rộng cfg.width phía trước (nhiều mục tiêu)
    const side = new THREE.Vector3(toAim.z, 0, -toAim.x); // vuông góc hướng dậm
    for (const target of this.getSkillTargets(targets)) {
      const toTarget = new THREE.Vector3().subVectors(target.position, this.position);
      toTarget.y = 0;
      const projDist = toTarget.dot(toAim);
      const lateral = toTarget.dot(side);
      const r = target.hitRadius ?? CHAMPION.hitRadius;

      const inLength = projDist >= -r && projDist <= cfg.length + r;
      const inWidth = Math.abs(lateral) <= cfg.width / 2 + r;
      if (!inLength || !inWidth) continue;

      target.takeDamage(cfg.damage, 'skill', this);

      // Chỉ kéo & choáng nếu đòn chưa hạ gục mục tiêu.
      // Giữ lại một phần độ lệch ngang để nhiều mục tiêu không bị kéo chồng lên nhau.
      if (!target.isDead && target.pullTowards) {
        const pullTarget = this.position.clone()
          .addScaledVector(toAim, cfg.pullStopDistance)
          .addScaledVector(side, THREE.MathUtils.clamp(lateral, -2, 2));
        pullTarget.y = 0;
        this.world?.clampToBounds(pullTarget, r);
        target.pullTowards(pullTarget, cfg.pullDuration, cfg.stun, vfx);
      }
    }

    return true;
  }

  // --- CHIÊU CUỐI: GẦM THÉT HẤT TUNG & CHOÁNG 2.0 GIÂY (C) ---
  castSkillC(vfx, targets, camera) {
    if (!this.beginCast('C')) return false;

    const cfg = SKILLS.C;
    this.isRoaring = true;
    this.roarTimer = 0.55;

    soundFX.playFierceRoar();
    camera?.addShake?.(0.45);

    if (vfx) {
      vfx.spawnRoarBlast(this.position, cfg.radius, this.skin?.fxColors);
    }

    // Sát thương + hất tung + choáng mọi kẻ địch trong bán kính sóng âm
    for (const target of this.getSkillTargets(targets)) {
      const r = target.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(this.position, target.position) > cfg.radius + r) continue;
      target.takeDamage(cfg.damage, 'ult', this);
      if (!target.isDead && target.knockup) {
        target.knockup(cfg.knockupVelocity, cfg.stun, vfx);
      }
    }

    return true;
  }

  dash(directionVector, vfx) {
    if (!this.canAct || this.dashCooldown > 0 || this.isDashing || this.isLeaping || this.isMobilityLocked) return;

    this.isDashing = true;
    this.dashTimer = this.dashDuration;
    this.dashCooldown = this.dashCooldownMax;

    if (directionVector && directionVector.lengthSq() > 0.01) {
      this.dashDirection.copy(directionVector).normalize();
    } else {
      this.dashDirection.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    }

    soundFX.playDash();
    if (vfx) vfx.spawnDashGhost(this.root, this.skin?.fxColors?.ghost);
  }

  // Đòn đánh thường: trúng 1 mục tiêu gần nhất trong hình nón phía trước (kể cả trụ)
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isDashing || this.isLeaping || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = this.kit.M1.interval ?? 0.5;

    soundFX.playPunchWhoosh(this.comboIndex);

    const forward = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle)).normalize();

    let best = null;
    let bestDist = Infinity;
    for (const target of this.getAttackTargets(targets)) {
      if (this.world && !this.world.canSee(this.team, target)) continue;
      const toTarget = new THREE.Vector3().subVectors(target.position, this.position);
      toTarget.y = 0;
      const r = target.hitRadius ?? CHAMPION.hitRadius;
      const dist = toTarget.length();
      const edgeDist = dist - r;
      const dot = dist > 0.001 ? forward.dot(toTarget.normalize()) : 1;
      if (edgeDist < this.kit.M1.reach - CHAMPION.hitRadius && dot > 0.3 && edgeDist < bestDist) {
        best = target;
        bestDist = edgeDist;
      }
    }

    let hit = false;
    if (best) {
      const isFinisher = (this.comboIndex === 3);
      // damageAgainst: hệ số riêng theo mục tiêu (VD Huyết Ấn của Ma Quân)
      const dmg = Math.round((isFinisher ? this.kit.M1.finisherDamage : this.kit.M1.damage) * this.damageMultiplier * (this.damageAgainst?.(best) ?? 1));
      best.takeDamage(dmg, isFinisher ? 'crit' : 'basic', this);
      if (!best.isDead && best.knockback && !best.isStructure) {
        best.knockback(forward, isFinisher ? 30.0 : 12.0, isFinisher ? 6.0 : 0);
      }
      soundFX.playHitImpact(isFinisher);
      if (vfx) {
        vfx.spawnHitSparks(best.position.clone().add(new THREE.Vector3(0, 2.5, 0)));
      }
      hit = true;
    }

    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.0;
    return hit;
  }

  jump() {
    if (!this.canAct || !this.isGrounded || this.isDashing || this.isLeaping) return;
    this.isGrounded = false;
    this.jumpVelocity = 12.0;
    soundFX.playJump();
  }

  update(dt, vfx, targets, camera) {
    this.animTime += dt;

    // --- ĐÃ BỊ HẠ GỤC: nằm xuống, đếm ngược hồi sinh ---
    if (this.isDead) {
      this.health.update(dt); // để vệt mất máu tụt hết về 0
      this.updateSkills(dt, vfx, targets, camera); // đạn phép đã bắn vẫn bay tiếp
      this.respawnTimer -= dt;
      this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, -Math.PI / 2, 8.0 * dt);
      this.group.position.copy(this.position);
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    this.health.update(dt);
    this.mana.update(dt);

    // Khống chế: kéo / hất tung / đẩy lùi do UnitStatus điều khiển vị trí
    if (!this.isLeaping) {
      this.status.update(dt);
      if (this.status.isControlled) {
        this.isDashing = false;
        this.isMoving = false;
      }
    }

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.mobilityLockTimer > 0) this.mobilityLockTimer = Math.max(0, this.mobilityLockTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.paralyzeTimer > 0) this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
    for (const k in this.armorBuffs) {
      const b = this.armorBuffs[k];
      if (b.timer > 0) b.timer = Math.max(0, b.timer - dt);
    }
    if (this.maskBreakTimer > 0) this.maskBreakTimer = Math.max(0, this.maskBreakTimer - dt);
    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);
    this.updateParalyzeFx(dt);
    if (this.cdZ > 0) this.cdZ = Math.max(0, this.cdZ - dt);
    if (this.cdX > 0) this.cdX = Math.max(0, this.cdX - dt);
    if (this.cdC > 0) this.cdC = Math.max(0, this.cdC - dt);
    if (this.castPoseTimer > 0) this.castPoseTimer = Math.max(0, this.castPoseTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt * (1 + (this.bonus?.attackSpeed || 0))); // tốc đánh từ đồ

    // Chiêu riêng của từng tướng (lao, đạn phép...)
    this.updateSkills(dt, vfx, targets, camera);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboIndex = 0;
    }

    // --- LEAP PHYSICS (CHIÊU 1) ---
    if (this.isLeaping) {
      this.leapTimer += dt;
      const t = Math.min(1.0, this.leapTimer / this.leapDuration);

      this.position.x = THREE.MathUtils.lerp(this.leapStartPos.x, this.leapTargetPos.x, t);
      this.position.z = THREE.MathUtils.lerp(this.leapStartPos.z, this.leapTargetPos.z, t);

      this.position.y = 4 * SKILLS.Z.arcHeight * t * (1 - t);

      if (vfx && Math.random() < 0.6) {
        vfx.spawnDashGhost(this.root, this.skin?.fxColors?.ghost);
      }

      if (t >= 1.0) {
        this.isLeaping = false;
        this.position.y = 0;

        soundFX.playGroundSlamImpact();
        camera?.addShake?.(0.4);
        if (vfx) vfx.spawnSlamImpact(this.position, SKILLS.Z.radius, this.skin?.fxColors);

        // Dập đất: sát thương + hất văng mọi kẻ địch trong bán kính
        for (const target of this.getSkillTargets(targets)) {
          const r = target.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(this.position, target.position) > SKILLS.Z.radius + r) continue;
          target.takeDamage(SKILLS.Z.damage, 'skill', this);
          if (!target.isDead && target.knockback) {
            const dir = new THREE.Vector3().subVectors(target.position, this.position);
            dir.y = 0;
            if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
            dir.normalize();
            target.knockback(dir, 18.0, 6.0);
          }
        }
      }
    }

    if (this.stompTimer > 0) {
      this.stompTimer -= dt;
      if (this.stompTimer <= 0) this.isStomping = false;
    }

    if (this.roarTimer > 0) {
      this.roarTimer -= dt;
      if (this.roarTimer <= 0) this.isRoaring = false;
    }

    if (this.isDashing) {
      this.dashTimer -= dt;
      const dashSpeed = 40.0;
      this.position.addScaledVector(this.dashDirection, dashSpeed * dt);
      if (vfx && Math.random() < 0.5) vfx.spawnDashGhost(this.root, this.skin?.fxColors?.ghost);
      if (this.dashTimer <= 0) this.isDashing = false;
    }

    if (!this.isGrounded && !this.isLeaping) {
      this.position.y += this.jumpVelocity * dt;
      this.jumpVelocity -= 32.0 * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.jumpVelocity = 0;
        this.isGrounded = true;
      }
    }

    let diff = this.facingAngle - this.currentYaw;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.currentYaw += diff * Math.min(1.0, 22.0 * dt);
    this.root.rotation.y = this.currentYaw;

    this.group.position.copy(this.position);

    this.updateAnimations(dt);
  }

  // ========================================================
  // MÁY KHÁCH (chơi qua mạng): tướng là "con rối" - vị trí, máu, hồi chiêu... theo chủ phòng.
  // Chiêu & đòn đánh được diễn lại (replay) để vẽ hiệu ứng, không gây sát thương.
  // ========================================================
  applyNetState(s) {
    if (!this.netTarget) {
      // Máu chỉ đổi theo chủ phòng: tắt tự hồi máu phía máy khách
      this.health.regen = 0;
      this.health.outOfCombatRegen = 0;
    }
    this.netTarget = s;
    // Vàng & đồ theo chủ phòng (đồ đổi thì tính lại chỉ số trước khi nhận máu)
    if (s.g !== undefined) this.gold = s.g;
    if (s.it && s.it.join() !== this.items.join()) {
      this.items = [...s.it];
      this.applyItems(true);
    }
    if (s.dead && !this.isDead) {
      this.isDead = true;
      this.isLeaping = this.isDashing = this.isPunching = false;
      this.castPoseTimer = 0;
    } else if (!s.dead && this.isDead) {
      this.isDead = false;
      this.root.rotation.x = 0;
      this.position.set(s.x, s.y, s.z); // hồi sinh: nhảy thẳng về nhà, không trượt
      this.health.refill();
      this.mana.refill();
    }
    if (s.hp < this.health.current) this.health.damage(this.health.current - s.hp);
    else this.health.restore(s.hp - this.health.current);
    this.mana.current = s.mp;
    this.respawnTimer = s.rt;
    this.cdZ = s.cd[0]; this.cdX = s.cd[1]; this.cdC = s.cd[2];
    this.dashCooldown = s.dc;
    if (s.ac > this.attackCooldown || s.ac === 0) this.attackCooldown = s.ac;
    this.isMoving = s.moving;
    this.isSprinting = s.sprint;
    this.netControlled = s.ctl;
    this.netStunned = !!s.st;
    this.revealTimer = s.rv ? 0.2 : 0;
    this.slowTimer = s.slow ? 0.2 : 0;
    this.paralyzeTimer = s.pz ? 0.2 : 0;
    if (s.slow) this.slowRatio = s.slow;
  }

  puppetUpdate(dt, vfx, world) {
    this.animTime += dt;
    this.health.update(dt);
    const s = this.netTarget;
    // Sao choáng theo chủ phòng (phía khách không tự nhận khống chế)
    if (this.netStunned && !this.isDead && !this.netStunFx && vfx) {
      this.netStunFx = vfx.spawnStunStarsEffect(this.group);
      this.netStunFx.group.position.y = this.status.starHeight;
    }
    if (this.netStunFx) {
      if (!this.netStunned || this.isDead) { this.netStunFx.destroy(); this.netStunFx = null; }
      else this.netStunFx.update(dt);
    }
    this.updateParalyzeFx(dt);
    if (this.isDead) {
      this.updateSkills(dt, vfx, world, null);
      this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, -Math.PI / 2, 8.0 * dt);
      this.group.position.copy(this.position);
      return;
    }
    if (s) {
      // Trượt mượt về vị trí chủ phòng; xa quá (tốc biến, hồi sinh, bị kéo) thì nhảy thẳng tới
      const dx = s.x - this.position.x, dz = s.z - this.position.z;
      if (dx * dx + dz * dz > 49) this.position.set(s.x, s.y, s.z);
      else {
        const k = Math.min(1, dt * 15);
        this.position.x += dx * k;
        this.position.z += dz * k;
        this.position.y += (s.y - this.position.y) * k;
      }
      this.facingAngle = s.f;
    }
    if (this.castPoseTimer > 0) this.castPoseTimer = Math.max(0, this.castPoseTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt * (1 + (this.bonus?.attackSpeed || 0))); // tốc đánh từ đồ
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboIndex = 0;
    }
    if (this.stompTimer > 0) { this.stompTimer -= dt; if (this.stompTimer <= 0) this.isStomping = false; }
    if (this.roarTimer > 0) { this.roarTimer -= dt; if (this.roarTimer <= 0) this.isRoaring = false; }
    if (this.isDashing) {
      this.dashTimer -= dt;
      if (vfx && Math.random() < 0.5) vfx.spawnDashGhost(this.root, this.skin?.fxColors?.ghost);
      if (this.dashTimer <= 0) this.isDashing = false;
    }
    if (this.isLeaping) {
      // Nhảy bổ: vị trí theo chủ phòng, ở đây chỉ chạy thời gian để tư thế & hiệu ứng tiếp đất đúng lúc
      this.leapTimer += dt;
      if (vfx && Math.random() < 0.6) vfx.spawnDashGhost(this.root, this.skin?.fxColors?.ghost);
      if (this.leapTimer >= this.leapDuration) {
        this.isLeaping = false;
        soundFX.playGroundSlamImpact();
        if (vfx) vfx.spawnSlamImpact(this.position.clone().setY(0), SKILLS.Z.radius, this.skin?.fxColors);
      }
    }
    this.isGrounded = this.position.y < 0.05 || this.isLeaping;
    this.updateSkills(dt, vfx, world, null);

    let diff = this.facingAngle - this.currentYaw;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.currentYaw += diff * Math.min(1.0, 22.0 * dt);
    this.root.rotation.y = this.currentYaw;
    this.group.position.copy(this.position);
    this.updateAnimations(dt);
  }

  updateAnimations(dt) {
    const t = this.animTime;
    const A = this.trackAnimEvents(dt);

    let targetTorsoY = 3.0;
    let targetTorsoPitch = 0.08;
    let targetTorsoRoll = 0;
    let targetHeadPitch = 0;

    let targetLeftArm = 0;
    let targetRightArm = 0;
    let targetLeftArmZ = 0;
    let targetRightArmZ = 0;

    let targetLeftThigh = 0;
    let targetRightThigh = 0;
    let targetLeftKnee = 0;
    let targetRightKnee = 0;

    if (this.isLeaping) {
      const leapProgress = this.leapTimer / this.leapDuration;
      if (leapProgress < 0.65) {
        targetLeftArm = -2.2;
        targetRightArm = -2.2;
        targetLeftThigh = -0.6;
        targetRightThigh = -0.6;
        targetLeftKnee = 0.9;
        targetRightKnee = 0.9;
        targetTorsoPitch = -0.2;
      } else {
        targetLeftArm = 1.2;
        targetRightArm = 1.2;
        targetLeftThigh = -0.4;
        targetRightThigh = -0.4;
        targetTorsoPitch = 0.5;
      }
    } else if (this.isStomping) {
      if (this.stompTimer > 0.18) {
        targetRightThigh = -1.3;
        targetRightKnee = 1.4;
        targetLeftArm = -0.6;
        targetRightArm = 0.6;
        targetTorsoPitch = -0.15;
      } else {
        targetRightThigh = 0.1;
        targetRightKnee = 0.05;
        targetTorsoPitch = 0.35;
        targetLeftArm = 0.8;
        targetRightArm = 0.8;
      }
    } else if (this.isRoaring) {
      targetTorsoPitch = -0.4;
      targetHeadPitch = -0.5;
      targetLeftArm = -0.4;
      targetRightArm = -0.4;
      targetLeftArmZ = -1.1;
      targetRightArmZ = 1.1;
      targetTorsoY = 3.1;
    } else if (this.castPoseTimer > 0) {
      // Niệm chiêu: hai tay đẩy thẳng về phía trước
      targetLeftArm = -1.55;
      targetRightArm = -1.55;
      targetLeftArmZ = -0.15;
      targetRightArmZ = 0.15;
      targetTorsoPitch = 0.1;
    } else if (this.isCharging) {
      // Lao tới: ôm cầu trước ngực, người đổ về trước
      targetTorsoPitch = 0.55;
      targetRightArm = -1.3;
      targetLeftArm = -1.1;
      targetLeftThigh = -0.6;
      targetLeftKnee = 0.9;
      targetRightThigh = 0.5;
      targetRightKnee = 0.2;
    } else if (this.isDashing) {
      targetTorsoPitch = 0.45;
      targetLeftArm = 0.8;
      targetRightArm = 0.8;
      targetLeftThigh = -0.5;
      targetLeftKnee = 0.8;
      targetRightThigh = 0.4;
      targetRightKnee = 0.2;
    } else if (!this.isGrounded) {
      targetLeftArm = 0.7;
      targetRightArm = 0.7;
      targetLeftThigh = -0.4;
      targetLeftKnee = 0.6;
      targetRightThigh = -0.4;
      targetRightKnee = 0.6;
    } else if (this.isMoving) {
      const runSpeedFactor = this.isSprinting ? 12.0 : 9.5;
      this.runCycle += dt * runSpeedFactor;
      const stride = Math.sin(this.runCycle);

      const armSwingMag = this.isSprinting ? 0.85 : 0.65;
      targetLeftArm = stride * armSwingMag;
      targetRightArm = -stride * armSwingMag;

      const thighSwingMag = this.isSprinting ? 0.65 : 0.5;
      targetLeftThigh = -stride * thighSwingMag;
      targetRightThigh = stride * thighSwingMag;

      if (stride < 0) {
        targetLeftKnee = Math.abs(stride) * (this.isSprinting ? 1.25 : 0.95);
      } else {
        targetLeftKnee = 0.05;
      }

      if (stride > 0) {
        targetRightKnee = Math.abs(stride) * (this.isSprinting ? 1.25 : 0.95);
      } else {
        targetRightKnee = 0.05;
      }

      // Chạy: đổ người về trước, nhún lên xuống theo bước (cao nhất khi 2 chân lướt qua nhau), nghiêng khi rẽ
      targetTorsoPitch = this.isSprinting ? 0.26 : 0.17;
      targetTorsoY = 3.0 + (1 - Math.abs(stride)) * (this.isSprinting ? 0.16 : 0.11);
      targetTorsoRoll = Math.sin(this.runCycle) * 0.04 + A.lean;
    } else {
      // Đứng yên: thở nhẹ (ngực phập phồng, tay đung đưa)
      targetLeftArm = Math.sin(t * 2) * 0.04;
      targetRightArm = -Math.sin(t * 2) * 0.04;
      targetLeftArmZ = -0.04 - Math.sin(t * 2.2) * 0.025;
      targetRightArmZ = 0.04 + Math.sin(t * 2.2) * 0.025;
      targetLeftThigh = 0;
      targetRightThigh = 0;
      targetLeftKnee = 0;
      targetRightKnee = 0;
      targetTorsoY = 3.0 + Math.sin(t * 2.2) * 0.035;
    }

    // Tiếp đất sau khi nhảy / rơi: khuỵu gối, người nhún xuống
    if (A.land > 0 && this.isGrounded && !this.isLeaping) {
      const k = A.land / 0.2;
      targetTorsoY -= 0.32 * k;
      targetLeftKnee += 0.7 * k; targetRightKnee += 0.7 * k;
      targetLeftThigh -= 0.35 * k; targetRightThigh -= 0.35 * k;
      targetTorsoPitch += 0.15 * k;
    }
    // Vừa dừng chạy: người hơi ngả ra sau rồi đứng lại
    if (A.settle > 0) targetTorsoPitch -= 0.14 * Math.sin((A.settle / 0.22) * Math.PI);
    // Trúng đòn: giật người ra sau, đầu ngửa, tay bật ra
    if (A.hit > 0) {
      const k = A.hit / 0.18;
      targetTorsoPitch -= 0.3 * k;
      targetHeadPitch -= 0.25 * k;
      targetLeftArmZ -= 0.25 * k;
      targetRightArmZ += 0.25 * k;
    }

    if (this.isPunching && !this.isLeaping) {
      this.punchTimer -= dt;
      if (this.punchTimer <= 0) {
        this.isPunching = false;
      } else {
        const punchProg = 1.0 - (this.punchTimer / 0.22);
        const jabExt = Math.sin(punchProg * Math.PI) * 1.6;

        if (this.comboIndex === 1 || this.comboIndex === 3) {
          targetRightArm = -jabExt;
          targetLeftArm = 0.25;
        } else {
          targetLeftArm = -jabExt;
          targetRightArm = 0.25;
        }
      }
    }

    if (this.isBlocking) {
      targetLeftArm = -1.1;
      targetRightArm = -1.1;
    }

    if (this.blockBody) {
      const T = { pitch: targetTorsoPitch, armZ: [targetLeftArmZ, targetRightArmZ], thigh: [targetLeftThigh, targetRightThigh], knee: [targetLeftKnee, targetRightKnee] };
      poseBlockBody(this, T);
      targetTorsoY += BODY_RISE;
      targetTorsoPitch = T.pitch;
      [targetLeftArmZ, targetRightArmZ] = T.armZ;
      [targetLeftThigh, targetRightThigh] = T.thigh;
      [targetLeftKnee, targetRightKnee] = T.knee;
    }

    // Giới hạn <= 1: khi FPS thấp (dt lớn) hệ số > 1 sẽ làm khớp xoay vọt quá đà và dao động
    const lerpSpeed = Math.min(1, 26.0 * dt);
    this.torso.position.y = THREE.MathUtils.lerp(this.torso.position.y, targetTorsoY, lerpSpeed);
    this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, targetTorsoPitch, lerpSpeed);
    this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, targetTorsoRoll, lerpSpeed);
    this.head.rotation.x = THREE.MathUtils.lerp(this.head.rotation.x, targetHeadPitch, lerpSpeed);

    this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, targetLeftArm, lerpSpeed);
    this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, targetLeftArmZ, lerpSpeed);

    this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, targetRightArm, lerpSpeed);
    this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, targetRightArmZ, lerpSpeed);

    this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, targetLeftThigh, lerpSpeed);
    this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, targetRightThigh, lerpSpeed);

    this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, targetLeftKnee, lerpSpeed);
    this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, targetRightKnee, lerpSpeed);

    if (this.blockBody) {
      const run = this.isMoving ? Math.abs(Math.cos(this.runCycle)) * 0.1 : Math.sin(t * 2.2) * 0.015;
      settleBlockBody(this, lerpSpeed, run);
    }

    // Skin: áo choàng bay theo nhịp chạy, vương miện xoay, hào quang
    if (this.skinCape) {
      const sway = this.isMoving ? 0.55 + Math.sin(this.runCycle * 2) * 0.12 : 0.2 + Math.sin(t * 1.6) * 0.04; // đứng yên vẫn xòe nhẹ ra sau
      this.skinCape.rotation.x = THREE.MathUtils.lerp(this.skinCape.rotation.x, sway, lerpSpeed * 0.5);
    }
    for (const s of this.skinSpin ?? []) s.obj.rotation.z += dt * s.speed; // vòng hào quang xoay
    this.skinFx?.update(dt);
    for (const f of this.skinTicks ?? []) f(dt, t); // hoạt ảnh riêng của skin (cờ bay, xích lắc...)
    this.updateBlobShadow();
  }

  // ---------- SỰ KIỆN CHO HOẠT ẢNH (10/12/2026) ----------
  // Theo dõi tiếp đất / dừng chạy / bị đánh / rẽ gấp qua từng khung hình. Dựa vào máu tụt (không phải takeDamage)
  // để tướng của máy kia (chơi qua mạng) cũng giật người & chớp trắng.
  trackAnimEvents(dt) {
    const A = this.animFx ??= { grounded: true, moving: false, land: 0, settle: 0, hit: 0, flash: 0, hp: this.health.current, yaw: this.currentYaw, lean: 0, flashMats: null };
    A.land = Math.max(0, A.land - dt);
    A.settle = Math.max(0, A.settle - dt);
    A.hit = Math.max(0, A.hit - dt);
    if (this.isGrounded && !A.grounded && !this.isDead) A.land = 0.2;
    A.grounded = this.isGrounded;
    if (!this.isMoving && A.moving && this.isGrounded) A.settle = 0.22;
    A.moving = this.isMoving;
    const hp = this.health.current;
    if (hp < A.hp - 25 && !this.isDead) { A.hit = 0.18; this.startHitFlash(); }
    A.hp = hp;
    let dy = this.currentYaw - A.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    A.yaw = this.currentYaw;
    const turn = THREE.MathUtils.clamp((dy / Math.max(dt, 1e-3)) * 0.03, -0.18, 0.18);
    A.lean = THREE.MathUtils.lerp(A.lean, this.isMoving ? turn : 0, Math.min(1, 10 * dt));
    // Chớp trắng mờ dần
    if (A.flash > 0) {
      A.flash = Math.max(0, A.flash - dt);
      const k = A.flash / 0.12;
      for (const { m } of A.flashMats) m.emissive.setRGB(0.7 * k, 0.7 * k, 0.7 * k);
      if (A.flash <= 0) this.endHitFlash();
    }
    return A;
  }

  // Chớp trắng khi trúng đòn: chỉ dùng vật liệu đang không phát sáng (emissive đen) -> không phá màu chiêu / skin
  startHitFlash() {
    const A = this.animFx;
    if (!A || A.flash > 0) { if (A) A.flash = 0.12; return; }
    A.flashMats = this.materials.filter(m => m.emissive && m.emissive.getHex() === 0).map(m => ({ m, i: m.emissiveIntensity }));
    for (const f of A.flashMats) f.m.emissiveIntensity = 1;
    A.flash = 0.12;
  }

  endHitFlash() {
    const A = this.animFx;
    if (!A?.flashMats) return;
    for (const f of A.flashMats) { f.m.emissive.setHex(0); f.m.emissiveIntensity = f.i; }
    A.flashMats = null;
    A.flash = 0;
  }

  // Bóng giả bám sát đất: nhỏ & mờ đi khi bay lên cao, ẩn khi chết / chìm xuống đất (lặn)
  updateBlobShadow() {
    const sh = this.blobShadow;
    if (!sh) return;
    const h = Math.max(0, this.position.y);
    sh.visible = !this.isDead && this.root.position.y > -0.8;
    sh.position.y = 0.06 - h;
    const k = Math.max(0.3, 1 - h / 10);
    const sz = sh.userData.size * (this.root.scale.x || 1) * (0.75 + 0.25 * k);
    sh.scale.set(sz, 1, sz);
    sh.material.opacity = sh.userData.baseOpacity * k * this.opacity;
  }
}
