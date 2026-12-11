// Giả lập bot đấu bot để kiểm tra cân bằng tướng (không vẽ hình).
// Chạy: node sim_bots.mjs [số trận mỗi cặp = 20] [độ khó = hard] [giới hạn phút = 8]
// Mỗi cặp tướng đấu N trận, đổi phe giữa chừng (phe Xanh / Đỏ không công bằng tuyệt đối vì bụi cỏ, cục máu).
// Lưu ý: bot không chơi giống người -> kết quả chỉ để tham khảo, không phải chân lý.

// Giả lập AudioContext để soundFX chạy được trong Node (giống test_skills.mjs)
const noop = () => {};
const param = { setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop };
const mockCtx = {
  createOscillator: () => ({ connect: noop, start: noop, stop: noop, type: '', frequency: param }),
  createGain: () => ({ connect: noop, gain: param }),
  createBiquadFilter: () => ({ connect: noop, type: '', frequency: param, Q: param }),
  createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
  createBufferSource: () => ({ connect: noop, start: noop, stop: noop }),
  destination: {}, currentTime: 0, sampleRate: 44100, state: 'running', resume: () => Promise.resolve()
};
globalThis.window = { AudioContext: function () { return mockCtx; }, webkitAudioContext: function () { return mockCtx; } };

const THREE = await import('three');
const { RobloxCharacter } = await import('./src/character.js');
const { EraserMage } = await import('./src/mage.js');
const { SunTyrant } = await import('./src/tyrant.js');
const { StoneGolem } = await import('./src/golem.js');
const { WindArcher } = await import('./src/archer.js');
const { BloodVampire } = await import('./src/vampire.js');
const { BeastMage } = await import('./src/beast.js');
const { FlameFist } = await import('./src/flame.js');
const { FrostHealer } = await import('./src/frost.js');
const { MoonShadow } = await import('./src/shadow.js');
const { BlackAxolotl } = await import('./src/axolotl.js');
const { BellPriestess } = await import('./src/bell.js');
const { KirraHunter } = await import('./src/hunter.js');
const { World, Match } = await import('./src/world.js');
const { CrystalTower } = await import('./src/tower.js');
const { MinionSpawner } = await import('./src/minion.js');
const { ProjectileManager } = await import('./src/projectile.js');
const { BotController } = await import('./src/bot.js');
const { HealthPackManager } = await import('./src/healthPack.js');
const { MAP, MATCH, CHAMPIONS } = await import('./src/skillConfig.js');

// Thử số liệu mà không sửa code: SIM_PATCH='{"VAMPIRE_SKILLS":{"Z":{"cooldown":3}}}' (ghép sâu vào skillConfig)
// Chỉ chạy các cặp có tướng này: SIM_FOCUS=vampire,tyrant
const cfgModule = await import('./src/skillConfig.js');
const deepMerge = (dst, src) => {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') deepMerge(dst[k], v);
    else dst[k] = v;
  }
};
if (process.env.SIM_PATCH) {
  const patch = JSON.parse(process.env.SIM_PATCH);
  for (const [name, val] of Object.entries(patch)) {
    if (!cfgModule[name]) throw new Error(`SIM_PATCH: không có ${name} trong skillConfig.js`);
    deepMerge(cfgModule[name], val);
  }
  console.log('SIM_PATCH:', process.env.SIM_PATCH);
}
const FOCUS = process.env.SIM_FOCUS ? process.env.SIM_FOCUS.split(',') : null;

const N = Number(process.argv[2] || 20);
const DIFF = process.argv[3] || 'hard';
const MAX_MIN = Number(process.argv[4] || 8);
const IDS = ['brawler', 'mage', 'tyrant', 'golem', 'archer', 'vampire', 'beast', 'flame', 'frost', 'shadow', 'axolotl', 'bell', 'hunter'];
const SHORT = { brawler: 'Đấu Sĩ', mage: 'Pháp Sư', tyrant: 'Bạo Quân', golem: 'Hộ Vệ', archer: 'Tiễn Nữ', vampire: 'Ma Quân', beast: 'Vạn Thú', flame: 'Hỏa Quyền', frost: 'Băng Tâm', shadow: 'Ảnh Sát', axolotl: 'Hắc Giông', bell: 'Campa', hunter: 'Kirra' };

function create(scene, id, opts) {
  if (id === 'mage') return new EraserMage(scene, opts);
  if (id === 'tyrant') return new SunTyrant(scene, opts);
  if (id === 'golem') return new StoneGolem(scene, opts);
  if (id === 'archer') return new WindArcher(scene, opts);
  if (id === 'vampire') return new BloodVampire(scene, opts);
  if (id === 'beast') return new BeastMage(scene, opts);
  if (id === 'flame') return new FlameFist(scene, opts);
  if (id === 'frost') return new FrostHealer(scene, opts);
  if (id === 'shadow') return new MoonShadow(scene, opts);
  if (id === 'axolotl') return new BlackAxolotl(scene, opts);
  if (id === 'bell') return new BellPriestess(scene, opts);
  if (id === 'hunter') return new KirraHunter(scene, opts);
  return new RobloxCharacter(scene, opts);
}

// Một trận: blueId (phe Xanh) vs redId (phe Đỏ). Trả về kết quả + thống kê.
function playMatch(blueId, redId) {
  const scene = new THREE.Scene();
  const world = new World();
  const match = new Match(MATCH.deathsToLose);
  const projectiles = new ProjectileManager(scene);
  const blue = world.add(create(scene, blueId, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, MAP.spawnZ) }));
  const red = world.add(create(scene, redId, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -MAP.spawnZ) }));
  const healthPacks = new HealthPackManager(scene, world);
  const bots = [new BotController(blue, world, DIFF), new BotController(red, world, DIFF)];
  const towers = [
    world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, MAP.towerZ))),
    world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)))
  ];
  const spawner = new MinionSpawner(scene, world);

  // Thống kê: sát thương tướng gây lên tướng, ai hạ ai, ai bị trụ / lính / nhà chính kết liễu
  const dmg = { blue: 0, red: 0 };
  const deathBy = { champion: 0, other: 0 };
  world.onDamage = (target, amount, kind, source) => {
    if (target.isChampion && source?.isChampion && source.team !== target.team) dmg[source.team] += amount;
  };
  world.onDeath = (unit, killer) => {
    if (!unit.isChampion) return;
    match.recordChampionDeath(unit.team);
    if (killer?.isChampion) deathBy.champion++; else deathBy.other++;
  };

  const dt = 1 / 30;
  const maxT = MAX_MIN * 60;
  while (!match.isOver && match.time < maxT) {
    match.time += dt;
    for (const b of bots) b.update(dt, null);
    blue.update(dt, null, world, null);
    red.update(dt, null, world, null);
    for (const t of towers) t.update(dt, world, projectiles, null);
    spawner.update(dt, projectiles);
    healthPacks.update(dt);
    projectiles.update(dt);
    world.update(dt);
    world.resolveCollisions();
  }

  // Hết giờ: ai chết ít hơn thắng, bằng nhau thì hoà
  let winner = match.winner;
  if (!winner && match.deaths.blue !== match.deaths.red) winner = match.deaths.blue < match.deaths.red ? 'blue' : 'red';
  return {
    winner, time: match.time, timeout: !match.isOver,
    deaths: { ...match.deaths }, dmg, deathBy,
    towerDead: { blue: towers[0].isDead, red: towers[1].isDead }
  };
}

// ---------- CHẠY VÒNG TRÒN ----------
const stats = Object.fromEntries(IDS.map(id => [id, { w: 0, l: 0, d: 0, kills: 0, deaths: 0, dmg: 0, games: 0 }]));
const pair = {};   // pair[a][b] = số trận a thắng b
for (const a of IDS) pair[a] = {};
let totalTime = 0, games = 0, timeouts = 0, nonChampDeaths = 0, champDeaths = 0;
const side = { blue: 0, red: 0 };
const t0 = Date.now();

for (let i = 0; i < IDS.length; i++) {
  for (let j = i + 1; j < IDS.length; j++) {
    const a = IDS[i], b = IDS[j];
    if (FOCUS && !FOCUS.includes(a) && !FOCUS.includes(b)) continue;
    let aw = 0, bw = 0;
    for (let k = 0; k < N; k++) {
      const aBlue = k % 2 === 0; // đổi phe xen kẽ
      const r = playMatch(aBlue ? a : b, aBlue ? b : a);
      const teamOf = { [a]: aBlue ? 'blue' : 'red', [b]: aBlue ? 'red' : 'blue' };
      for (const id of [a, b]) {
        const tm = teamOf[id], other = tm === 'blue' ? 'red' : 'blue';
        const s = stats[id];
        s.games++;
        s.deaths += r.deaths[tm];
        s.kills += r.deaths[other];
        s.dmg += r.dmg[tm];
        if (!r.winner) s.d++;
        else if (r.winner === tm) s.w++;
        else s.l++;
      }
      if (r.winner === teamOf[a]) aw++;
      else if (r.winner === teamOf[b]) bw++;
      if (r.winner) side[r.winner]++;
      totalTime += r.time; games++;
      if (r.timeout) timeouts++;
      champDeaths += r.deathBy.champion; nonChampDeaths += r.deathBy.other;
    }
    pair[a][b] = aw; pair[b][a] = bw;
    process.stdout.write(`  ${SHORT[a]} vs ${SHORT[b]}: ${aw} - ${bw}${N - aw - bw ? ` (hoà ${N - aw - bw})` : ''}\n`);
  }
}

// ---------- BÁO CÁO ----------
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);
const pad = (s, n) => String(s).padEnd(n);
console.log(`\n=== BOT ĐẤU BOT · độ khó ${DIFF} · ${N} trận mỗi cặp · ${games} trận · ${((Date.now() - t0) / 1000).toFixed(0)}s ===\n`);
console.log(`${pad('Tướng', 10)} ${pad('Thắng', 6)} ${pad('T-B-H', 10)} ${pad('Hạ/trận', 8)} ${pad('Chết/trận', 10)} Sát thương lên tướng/trận`);
const ranked = [...IDS].sort((x, y) => stats[y].w / stats[y].games - stats[x].w / stats[x].games);
for (const id of ranked) {
  const s = stats[id];
  console.log(`${pad(SHORT[id], 10)} ${pad(pct(s.w / s.games), 6)} ${pad(`${s.w}-${s.l}-${s.d}`, 10)} ${pad((s.kills / s.games).toFixed(1), 8)} ${pad((s.deaths / s.games).toFixed(1), 10)} ${Math.round(s.dmg / s.games)}`);
}
console.log('\nTỉ lệ thắng theo cặp (hàng thắng cột):');
console.log(pad('', 10) + IDS.map(id => pad(SHORT[id], 10)).join(''));
for (const a of IDS) {
  console.log(pad(SHORT[a], 10) + IDS.map(b => pad(a === b ? '  -' : pct(pair[a][b] / N), 10)).join(''));
}
console.log(`\nTrận dài trung bình: ${(totalTime / games / 60).toFixed(1)} phút · hết giờ: ${timeouts}/${games}`);
console.log(`Phe Xanh thắng ${side.blue} · phe Đỏ thắng ${side.red}`);
console.log(`Bị tướng hạ: ${champDeaths} · bị trụ / lính / nhà chính hạ: ${nonChampDeaths}`);
