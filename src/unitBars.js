import * as THREE from 'three';
import { viewport } from './viewport.js';

// ========================================================
// THANH MÁU TRÊN ĐẦU MỌI ĐƠN VỊ (DOM overlay)
// Màu kiểu Liên Quân: bản thân = xanh lá, đồng minh = xanh dương, địch = đỏ
// Ẩn khi đơn vị chết hoặc phe người xem không nhìn thấy (núp cỏ).
// ========================================================

const OFFSETS = { champion: 5.6, minion: 3.4, structure: 8.6 };

function kindOf(unit) {
  if (unit.isStructure) return 'structure';
  if (unit.isMinion) return 'minion';
  return 'champion'; // tướng & hình nhân tập
}

export class UnitBars {
  constructor(container, camera) {
    this.container = container;
    this.camera = camera;
    this.entries = new Map();
    this.tmp = new THREE.Vector3();
  }

  colorClass(unit, viewer) {
    if (unit === viewer) return 'hp-self';
    return unit.team === viewer.team ? 'hp-ally' : 'hp-enemy';
  }

  create(unit, viewer) {
    const kind = kindOf(unit);
    const root = document.createElement('div');
    root.className = `overhead-bars ov-${kind}`;
    const color = this.colorClass(unit, viewer);

    let html = '';
    // Vũ Hội Mặt Nạ (sự kiện Đại Tiệc): đối thủ đeo mặt nạ -> không tên, không thanh máu
    if (unit.masked && unit !== viewer) {
      root.classList.add('ov-masked');
      html = '<span class="ov-name">🎭 ? ? ?</span>';
    } else if (kind === 'champion') {
      html = `
        <span class="ov-name">${unit.name || ''}</span>
        <div class="ov-level">1</div>
        <div class="ov-bars">
          <div class="overhead-hp-frame">
            <div class="hp-trail"></div>
            <div class="overhead-hp-fill ${color}"></div>
            <div class="hp-ticks"></div>
          </div>
          ${unit.mana ? '<div class="overhead-energy-frame"><div class="overhead-energy-fill"></div></div>' : ''}
        </div>`;
    } else {
      html = `
        <div class="ov-bars">
          <div class="overhead-hp-frame">
            <div class="hp-trail"></div>
            <div class="overhead-hp-fill ${color}"></div>
            ${kind === 'structure' ? '<div class="hp-ticks"></div>' : ''}
          </div>
        </div>`;
    }
    root.innerHTML = html;
    this.container.appendChild(root);

    const entry = {
      root,
      kind,
      fill: root.querySelector('.overhead-hp-fill'),
      trail: root.querySelector('.hp-trail'),
      mana: root.querySelector('.overhead-energy-fill'),
      ticks: root.querySelector('.hp-ticks'),
      lastW: '',
      lastT: '',
      lastM: '',
      shown: null
    };

    // Vạch chia: tướng mỗi 100 / đậm mỗi 1000; trụ mỗi 1000
    if (entry.ticks) {
      const max = unit.health.max;
      const minor = kind === 'champion' ? 100 : 1000;
      entry.ticks.style.setProperty('--tick-minor', `${(minor / max) * 100}%`);
      entry.ticks.style.setProperty('--tick-major', `${(1000 / max) * 100}%`);
    }

    this.entries.set(unit, entry);
    return entry;
  }

  setShown(entry, shown) {
    if (entry.shown === shown) return;
    entry.shown = shown;
    entry.root.style.display = shown ? 'flex' : 'none';
  }

  pct(r) {
    return `${(Math.max(0, Math.min(1, r)) * 100).toFixed(1)}%`;
  }

  sync(units, viewer, world) {
    const alive = new Set(units);
    // Xoá thanh của đơn vị đã bị gỡ khỏi thế giới
    for (const [unit, entry] of this.entries) {
      if (!alive.has(unit)) {
        entry.root.remove();
        this.entries.delete(unit);
      }
    }

    // Kích thước màn hình ảo (đổi chỗ rộng/cao khi game bị xoay ngang trên điện thoại cầm dọc)
    const w = viewport.w;
    const h = viewport.h;
    for (const unit of units) {
      const entry = this.entries.get(unit) || this.create(unit, viewer);
      const visible = !unit.isDead && (unit === viewer || world.canSee(viewer.team, unit));
      if (!visible) {
        this.setShown(entry, false);
        continue;
      }

      this.tmp.copy(unit.position);
      this.tmp.y += OFFSETS[entry.kind] + (unit.barLift || 0); // Hắc Giông hoá rồng: to hơn -> thanh máu cao hơn
      this.tmp.project(this.camera);
      if (this.tmp.z > 1 || Math.abs(this.tmp.x) > 1.2 || Math.abs(this.tmp.y) > 1.2) {
        this.setShown(entry, false);
        continue;
      }
      this.setShown(entry, true);

      const sx = (this.tmp.x * 0.5 + 0.5) * w;
      const sy = (-this.tmp.y * 0.5 + 0.5) * h;
      entry.root.style.transform = `translate(-50%, -100%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      if (!entry.fill) continue; // đeo mặt nạ: không có thanh máu

      const fw = this.pct(unit.health.ratio);
      if (fw !== entry.lastW) { entry.fill.style.width = fw; entry.lastW = fw; }
      const tw = this.pct(unit.health.trailRatio);
      if (tw !== entry.lastT) { entry.trail.style.width = tw; entry.lastT = tw; }
      if (entry.mana && unit.mana) {
        const mw = this.pct(unit.mana.ratio);
        if (mw !== entry.lastM) { entry.mana.style.width = mw; entry.lastM = mw; }
      }
    }
  }
}
