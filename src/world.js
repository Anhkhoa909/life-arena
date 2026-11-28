import { MAP, MINION, FOUNTAIN, laneHalfWidthAt } from './skillConfig.js';
import { Economy, applyLifesteal, applyThorns } from './economy.js';

// ========================================================
// THẾ GIỚI TRẬN ĐẤU
// Quản lý mọi đơn vị (tướng, lính, trụ), phe, tầm nhìn bụi cỏ,
// va chạm với tường / trụ / nhau, và các sự kiện sát thương.
//
// Một "đơn vị" cần có:
//   team ('blue' | 'red'), position, hitRadius, isDead, health (Vital)
//   takeDamage(amount, kind, source)
//   (tuỳ chọn) knockback / pullTowards / knockup / applyStun
//   isChampion / isMinion / isStructure
// ========================================================

export function horizontalDistance(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

export class World {
  constructor() {
    this.units = [];
    this.time = 0;
    this.bushes = MAP.bushes;
    // widthAt(z): nửa bề rộng tại z (bản đồ hình thoi); không có thì dùng halfWidth cố định (sảnh luyện tập)
    this.bounds = { halfWidth: MAP.halfWidth, halfLength: MAP.halfLength, widthAt: laneHalfWidthAt };
    this.fountains = [
      { team: 'blue', x: 0, z: MAP.spawnZ, radius: FOUNTAIN.radius },
      { team: 'red', x: 0, z: -MAP.spawnZ, radius: FOUNTAIN.radius }
    ];

    // Vật cản tạm thời hình tròn { x, z, radius } (vd. đá Pháo Thạch): chặn đường mọi đơn vị
    // đang đứng dưới đất (đang nhảy / bị hất / được cõng trên cao thì vượt qua được), không chặn đạn
    this.obstacles = [];

    // Callbacks cho UI / luật chơi
    this.onDamage = null; // (target, amount, kind, source)
    this.onDeath = null;  // (unit, killer)

    // Vàng & trang bị (máy khách chơi qua mạng: tắt, theo chủ phòng)
    this.economy = new Economy(this);
  }

  add(unit) {
    unit.world = this;
    if (unit.bushIndex === undefined) unit.bushIndex = -1;
    if (unit.revealTimer === undefined) unit.revealTimer = 0;
    this.units.push(unit);
    return unit;
  }

  remove(unit) {
    const i = this.units.indexOf(unit);
    if (i >= 0) this.units.splice(i, 1);
  }

  enemiesOf(team) {
    return this.units.filter(u => u.team !== team && !u.isDead && !u.isUntargetable);
  }

  alliesOf(team) {
    return this.units.filter(u => u.team === team && !u.isDead);
  }

  champion(team) {
    return this.units.find(u => u.isChampion && u.team === team) || null;
  }

  tower(team) {
    return this.units.find(u => u.isStructure && u.team === team) || null;
  }

  // ---------- BỤI CỎ & TẦM NHÌN ----------
  bushIndexAt(pos) {
    for (let i = 0; i < this.bushes.length; i++) {
      const b = this.bushes[i];
      if (Math.abs(pos.x - b.x) <= b.w / 2 && Math.abs(pos.z - b.z) <= b.d / 2) return i;
    }
    return -1;
  }

  // Phe `team` có nhìn thấy `unit` không
  canSee(team, unit) {
    if (!unit || unit.team === team) return true;
    if (unit.isStructure) return true;
    if (unit.isUntargetable) return false; // đang lặn dưới đất: phe địch không thấy (chỉ thấy vệt mực / gợn sóng)
    if (unit.revealTimer > 0) return true;
    if (unit.bushIndex < 0) return true;
    // Đối phương trong cỏ: chỉ thấy nếu phe mình cũng có người trong cùng bụi
    return this.units.some(u => u.team === team && !u.isDead && u.bushIndex === unit.bushIndex);
  }

  // Lộ diện khi ra đòn từ trong cỏ
  reveal(unit, seconds = 1.2) {
    if (unit) unit.revealTimer = Math.max(unit.revealTimer || 0, seconds);
  }

  // ---------- SỰ KIỆN ----------
  notifyDamage(target, amount, kind, source) {
    if (source && !source.isStructure) this.reveal(source);
    // Tướng đánh tướng -> lính / trụ của nạn nhân gần đó sẽ ưu tiên đánh kẻ tấn công
    if (source && source.isChampion && target.isChampion && source.team !== target.team) {
      source.aggroUntil = this.time + MINION.championAggroTime;
    }
    if (this.onDamage) this.onDamage(target, amount, kind, source);
    if (!this.puppet) {
      applyLifesteal(source, target, amount);
      applyThorns(target, amount, kind, source);
    }
  }

  notifyDeath(unit, killer) {
    this.economy?.onDeath(unit, killer);
    if (this.onDeath) this.onDeath(unit, killer);
  }

  // ---------- VA CHẠM ----------
  // Nửa bề rộng vùng đi được tại z
  halfWidthAt(z) {
    return this.bounds.widthAt ? this.bounds.widthAt(z) : this.bounds.halfWidth;
  }

  clampToBounds(pos, radius = 0) {
    const hl = this.bounds.halfLength - radius;
    if (pos.z > hl) pos.z = hl;
    if (pos.z < -hl) pos.z = -hl;
    const hw = this.halfWidthAt(pos.z) - radius;
    if (pos.x > hw) pos.x = hw;
    if (pos.x < -hw) pos.x = -hw;
    return pos;
  }

  resolveCollisions() {
    const mobile = this.units.filter(u => !u.isDead && !u.isStructure && !u.ignoreCollision);
    const structures = this.units.filter(u => u.isStructure && !u.isDead);

    for (const u of mobile) {
      // Đẩy ra khỏi trụ
      for (const s of structures) {
        const dx = u.position.x - s.position.x;
        const dz = u.position.z - s.position.z;
        const minD = u.hitRadius + s.hitRadius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.001;
          const push = (minD - d) / d;
          u.position.x += dx * push;
          u.position.z += dz * push;
        }
      }
    }

    // Đẩy ra khỏi vật cản (đá chắn đường)
    for (const o of this.obstacles) {
      for (const u of mobile) {
        if (u.position.y > 1.5) continue;
        const dx = u.position.x - o.x;
        const dz = u.position.z - o.z;
        const minD = u.hitRadius + o.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD) continue;
        const d = Math.sqrt(d2);
        if (d < 1e-3) { u.position.x += minD; continue; }
        const push = (minD - d) / d;
        u.position.x += dx * push;
        u.position.z += dz * push;
      }
    }

    // Tách các đơn vị chồng lên nhau (mềm, chia đôi)
    for (let i = 0; i < mobile.length; i++) {
      for (let j = i + 1; j < mobile.length; j++) {
        const a = mobile[i], b = mobile[j];
        if (a.position.y > 0.5 || b.position.y > 0.5) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const minD = (a.hitRadius + b.hitRadius) * 0.85;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = ((minD - d) / d) * 0.5;
          a.position.x -= dx * push;
          a.position.z -= dz * push;
          b.position.x += dx * push;
          b.position.z += dz * push;
        }
      }
    }

    for (const u of mobile) this.clampToBounds(u.position, u.hitRadius);
  }

  // ---------- NHÀ CHÍNH ----------
  updateFountains(dt) {
    if (this.puppet) return; // máy khách chơi qua mạng: chủ phòng tính hồi máu / bắn
    for (const u of this.units) {
      if (!u.isChampion || u.isDead) continue;
      for (const f of this.fountains) {
        const dx = u.position.x - f.x;
        const dz = u.position.z - f.z;
        if (dx * dx + dz * dz > f.radius * f.radius) continue;
        if (f.team === u.team) {
          u.health.restore(u.health.max * FOUNTAIN.healPerSec * dt);
          if (u.mana) u.mana.restore(u.mana.max * FOUNTAIN.manaPerSec * dt);
        } else {
          u.fountainTimer = (u.fountainTimer || 0) - dt;
          if (u.fountainTimer <= 0) {
            u.fountainTimer = FOUNTAIN.enemyInterval;
            u.takeDamage(FOUNTAIN.enemyDamage, 'skill', null);
          }
        }
      }
    }
  }

  update(dt) {
    this.time += dt;
    for (const u of this.units) {
      u.bushIndex = u.isDead ? -1 : this.bushIndexAt(u.position);
      if (u.revealTimer > 0) u.revealTimer = Math.max(0, u.revealTimer - dt);
    }
    this.updateFountains(dt);
    this.economy?.update(dt);
  }
}

// ========================================================
// LUẬT TRẬN 1v1: ai chết đủ số mạng trước thì thua
// ========================================================
export class Match {
  constructor(deathsToLose) {
    this.deathsToLose = deathsToLose;
    this.deaths = { blue: 0, red: 0 };
    this.winner = null;
    this.time = 0;
  }

  get isOver() { return this.winner !== null; }

  recordChampionDeath(team) {
    if (this.isOver) return;
    this.deaths[team] = (this.deaths[team] || 0) + 1;
    if (this.deaths[team] >= this.deathsToLose) {
      this.winner = team === 'blue' ? 'red' : 'blue';
    }
  }

  livesLeft(team) {
    return Math.max(0, this.deathsToLose - (this.deaths[team] || 0));
  }
}
