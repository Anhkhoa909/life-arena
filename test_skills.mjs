// Test logic chiêu thức (chạy bằng: node test_skills.mjs)
// Giả lập AudioContext để soundFX chạy được trong Node.
const noop = () => {};
const param = { setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop };
const mockCtx = {
  createOscillator: () => ({ connect: noop, start: noop, stop: noop, type: '', frequency: param }),
  createGain: () => ({ connect: noop, gain: param }),
  createBiquadFilter: () => ({ connect: noop, type: '', frequency: param, Q: param }),
  createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
  createBufferSource: () => ({ connect: noop, start: noop, stop: noop }),
  destination: {},
  currentTime: 0,
  sampleRate: 44100,
  state: 'running',
  resume: () => Promise.resolve()
};
globalThis.window = {
  AudioContext: function () { return mockCtx; },
  webkitAudioContext: function () { return mockCtx; }
};

const THREE = await import('three');
const { RobloxCharacter } = await import('./src/character.js');
const { TrainingDummy } = await import('./src/dummy.js');
const { SKILLS, CHAMPION, DUMMY, MAP, TOWER, MATCH, FOUNTAIN, laneHalfWidthAt } = await import('./src/skillConfig.js');
const { World, Match } = await import('./src/world.js');
const { Minion } = await import('./src/minion.js');
const { CrystalTower } = await import('./src/tower.js');
const { ProjectileManager } = await import('./src/projectile.js');
const { BotController } = await import('./src/bot.js');
const { EraserMage } = await import('./src/mage.js');
const { HealthPackManager } = await import('./src/healthPack.js');
const { SkillIndicatorManager } = await import('./src/indicators.js');
const { MAGE_SKILLS, MAGE_STATS, HEALTH_PACK, BOT_DIFFICULTY, TYRANT_SKILLS, TYRANT_STATS } = await import('./src/skillConfig.js');
const { SunTyrant } = await import('./src/tyrant.js');
const { StoneGolem } = await import('./src/golem.js');
const { GOLEM_SKILLS, GOLEM_STATS } = await import('./src/skillConfig.js');
const { WindArcher } = await import('./src/archer.js');
const { ARCHER_SKILLS, ARCHER_STATS } = await import('./src/skillConfig.js');
const { BloodVampire } = await import('./src/vampire.js');
const { VAMPIRE_SKILLS, VAMPIRE_STATS } = await import('./src/skillConfig.js');
const { horizontalDistance } = await import('./src/world.js');

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ✅ ${name}`); }
  else { failed++; console.log(`  ❌ ${name} ${detail}`); }
}

function setup(dummyPos = new THREE.Vector3(0, 0, 10)) {
  const scene = new THREE.Scene();
  const char = new RobloxCharacter(scene);
  char.position.set(0, 0, 0);
  const dummy = new TrainingDummy(scene, dummyPos);
  const hits = [];
  dummy.onDamage = (amt, pos, lbl) => hits.push({ amt, lbl });
  return { char, dummy, hits };
}

function simulate(char, dummy, seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    char.update(dt, null, dummy, null);
    dummy.update(dt);
  }
}

const hp0 = DUMMY.maxHp;

// Mô phỏng có hình nhân đánh trả người chơi
function simulateFight(char, dummy, seconds, eachFrame = null) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    if (eachFrame) eachFrame(t);
    char.update(dt, null, dummy, null);
    dummy.update(dt, char);
  }
}

console.log('\n[X] Dậm Đất - trúng trong vùng');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, SKILLS.X.length - 1));
  char.castSkillX(new THREE.Vector3(0, 0, 20), null, dummy, null);
  check('chỉ trừ máu 1 lần', hits.length === 1, `(số lần: ${hits.length})`);
  check(`trừ đúng ${SKILLS.X.damage} máu`, dummy.hp === hp0 - SKILLS.X.damage, `(hp: ${dummy.hp})`);
  check('bị kéo & choáng', dummy.isBeingPulled && dummy.isStunned);
  simulate(char, dummy, 0.4);
  const d = Math.hypot(dummy.position.x, dummy.position.z);
  check(`bị kéo về cách ~${SKILLS.X.pullStopDistance}m`, Math.abs(d - SKILLS.X.pullStopDistance) < 0.05, `(khoảng cách: ${d.toFixed(2)})`);
}

console.log('\n[X] Dậm Đất - trượt (lệch ngang ngoài vùng)');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(8, 0, 10));
  char.castSkillX(new THREE.Vector3(0, 0, 20), null, dummy, null);
  check('không trúng', hits.length === 0 && !dummy.isBeingPulled);
}

console.log('\n[X] Dậm Đất - ngoài tầm kéo');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, SKILLS.X.length + 2));
  char.castSkillX(new THREE.Vector3(0, 0, 30), null, dummy, null);
  check(`không trúng mục tiêu xa hơn ${SKILLS.X.length}m`, hits.length === 0 && !dummy.isBeingPulled);
}

console.log('\n[X] Dậm Đất - ngắm ngược hướng');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, 10));
  char.castSkillX(new THREE.Vector3(0, 0, -20), null, dummy, null);
  check('không trúng mục tiêu sau lưng', hits.length === 0);
}

console.log('\n[X] Dậm Đất - đòn kết liễu');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 10));
  dummy.hp = SKILLS.X.damage - 5; // đủ thấp để X kết liễu
  char.castSkillX(new THREE.Vector3(0, 0, 20), null, dummy, null);
  check('mục tiêu chết', dummy.isDead);
  check('xác không bị kéo / choáng', !dummy.isBeingPulled && !dummy.isStunned);
}

console.log('\n[C] Gầm Thét');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, SKILLS.C.radius - 2));
  char.castSkillC(null, dummy, null);
  check(`trừ ${SKILLS.C.damage} máu một lần`, hits.length === 1 && dummy.hp === hp0 - SKILLS.C.damage, `(hp: ${dummy.hp})`);
  check('hất tung + choáng', dummy.velocity.y === SKILLS.C.knockupVelocity && dummy.isStunned);
  simulate(char, dummy, SKILLS.C.stun + 0.1);
  check('hết choáng sau thời gian quy định', !dummy.isStunned);
  check('đầu nhân vật trở về thẳng', Math.abs(char.head.rotation.x) < 0.01, `(head.x: ${char.head.rotation.x.toFixed(3)})`);
}

console.log('\n[C] Gầm Thét - ngoài tầm');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, SKILLS.C.radius + 4));
  char.castSkillC(null, dummy, null);
  check('không trúng', hits.length === 0);
}

console.log('\n[Z] Nhảy Bổ');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, 12));
  char.castSkillZ(new THREE.Vector3(0, 0, 10), null, dummy, null);
  simulate(char, dummy, SKILLS.Z.leapDuration + 0.05);
  check(`trừ ${SKILLS.Z.damage} máu khi tiếp đất`, hits.length === 1 && dummy.hp === hp0 - SKILLS.Z.damage, `(hp: ${dummy.hp})`);
  check('hiển thị kiểu sát thương chiêu', hits[0]?.lbl === 'skill', `(kiểu: ${hits[0]?.lbl})`);
}

console.log('\n[Z] Nhảy Bổ - giới hạn tầm nhảy');
{
  const { char, dummy } = setup(new THREE.Vector3(50, 0, 50));
  char.castSkillZ(new THREE.Vector3(0, 0, 100), null, dummy, null);
  simulate(char, dummy, SKILLS.Z.leapDuration + 0.05);
  check(`không nhảy quá ${SKILLS.Z.maxRange}m`, Math.abs(char.position.z - SKILLS.Z.maxRange) < 0.01, `(z: ${char.position.z.toFixed(2)})`);
}

console.log('\n[Khóa chiêu] Không tung chiêu khi đang lướt');
{
  const { char, dummy } = setup();
  char.dash(new THREE.Vector3(1, 0, 0), null);
  check('X bị chặn', char.castSkillX(new THREE.Vector3(0, 0, 10), null, dummy, null) === false);
  check('C bị chặn', char.castSkillC(null, dummy, null) === false);
}

console.log('\n[M1] Đấm thường & hình nhân đã chết');
{
  const { char, dummy, hits } = setup(new THREE.Vector3(0, 0, 3));
  char.facingAngle = 0;
  char.punch(null, dummy);
  check(`đấm trúng -${SKILLS.M1.damage}`, dummy.hp === hp0 - SKILLS.M1.damage);
  dummy.die();
  char.isPunching = false;
  char.punch(null, dummy);
  check('đánh xác không hồi sinh ngay', dummy.isDead && hits.length === 1);
}

console.log('\n[Camera] Chiêu không bị chặn khi camera không có addShake()');
{
  // Lỗi cũ: controls truyền THREE.PerspectiveCamera -> camera.addShake ném lỗi trước khi gây damage
  const plainCam = new THREE.PerspectiveCamera();
  let { char, dummy } = setup(new THREE.Vector3(0, 0, 10));
  let threw = false;
  try { char.castSkillX(new THREE.Vector3(0, 0, 20), null, dummy, plainCam); } catch { threw = true; }
  check('X vẫn gây damage', !threw && dummy.hp === hp0 - SKILLS.X.damage);
  ({ char, dummy } = setup(new THREE.Vector3(0, 0, 10)));
  threw = false;
  try { char.castSkillC(null, dummy, plainCam); } catch { threw = true; }
  check('C vẫn gây damage', !threw && dummy.hp === hp0 - SKILLS.C.damage);

  // Camera MOBA thật thì phải rung
  const shakes = [];
  ({ char, dummy } = setup(new THREE.Vector3(0, 0, 10)));
  char.castSkillX(new THREE.Vector3(0, 0, 20), null, dummy, { addShake: (a) => shakes.push(a) });
  check('rung màn hình được gọi', shakes.length === 1);
}

console.log('\n[Năng lượng] Chiêu tốn năng lượng');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 10));
  char.castSkillX(new THREE.Vector3(0, 0, 20), null, dummy, null);
  check(`X trừ ${SKILLS.X.manaCost} năng lượng`, char.mana.current === CHAMPION.maxMana - SKILLS.X.manaCost, `(mana: ${char.mana.current})`);

  char.cdC = 0;
  char.isStomping = false;
  char.mana.current = SKILLS.C.manaCost - 1;
  const hpBefore = dummy.hp;
  check('thiếu năng lượng -> không tung được C', char.castSkillC(null, dummy, null) === false && dummy.hp === hpBefore);
  check('không bị tính hồi chiêu khi tung hụt', char.cdC === 0);

  char.mana.current = 0;
  simulate(char, dummy, 2);
  check('năng lượng tự hồi', Math.abs(char.mana.current - CHAMPION.manaRegen * 2) < 1, `(mana: ${char.mana.current.toFixed(1)})`);
}

console.log('\n[Hình nhân] Đánh trả khi người chơi đứng gần');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 3));
  const taken = [];
  char.onDamage = (amt, pos, kind) => taken.push({ amt, kind });
  simulateFight(char, dummy, 1.0 + DUMMY.attack.windup + 0.05);
  // cho phép sai lệch nhỏ vì máu hồi 5/giây ngay sau cú đánh
  check(`nhận ${DUMMY.attack.damage} sát thương`, Math.abs(char.health.current - (CHAMPION.maxHp - DUMMY.attack.damage)) < 1, `(hp: ${char.health.current})`);
  check('số sát thương kiểu "taken"', taken[0]?.kind === 'taken');
}

console.log('\n[Hình nhân] Đứng ngoài tầm thì không bị đánh');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, DUMMY.attack.range + 2));
  simulateFight(char, dummy, 4);
  check('máu nguyên vẹn', char.health.current === CHAMPION.maxHp);
}

console.log('\n[Hình nhân] Choáng ngắt đòn đang vung');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 3));
  simulateFight(char, dummy, 1.0 + DUMMY.attack.windup * 0.5); // đang vung dở
  check('đang vung đòn', dummy.windupTimer > 0);
  char.castSkillX(new THREE.Vector3(0, 0, 10), null, dummy, null);
  check('đòn bị hủy', dummy.windupTimer === 0);
  simulateFight(char, dummy, SKILLS.X.stun - 0.1);
  check('không nhận sát thương khi hình nhân bị choáng', char.health.current === CHAMPION.maxHp, `(hp: ${char.health.current})`);
}

console.log('\n[Hình nhân] Lướt né đòn');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 3));
  let dashed = false;
  simulateFight(char, dummy, 1.0 + DUMMY.attack.windup + 0.3, () => {
    if (!dashed && dummy.windupTimer > 0 && dummy.windupTimer < 0.15) {
      char.dash(new THREE.Vector3(0, 0, -1), null);
      dashed = true;
    }
  });
  check('né thành công', dashed && char.health.current === CHAMPION.maxHp, `(hp: ${char.health.current})`);
}

console.log('\n[Người chơi] Bị hạ gục & hồi sinh');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 30));
  char.position.set(5, 0, 5);
  char.takeDamage(CHAMPION.maxHp + 500);
  check('bị hạ gục khi hết máu', char.isDead && char.health.current === 0);
  check('không thể tung chiêu / đấm khi đã chết', !char.canCast('Z') && char.castSkillC(null, dummy, null) === false);
  simulate(char, dummy, CHAMPION.respawnTime + 0.1);
  check('hồi sinh đầy máu, đầy năng lượng', !char.isDead && char.health.current === CHAMPION.maxHp && char.mana.current === CHAMPION.maxMana);
  check('hồi sinh tại điểm xuất phát', char.position.length() < 0.01);
}

console.log('\n[Hồi máu] Thoát giao tranh thì hồi nhanh');
{
  const { char, dummy } = setup(new THREE.Vector3(0, 0, 30));
  char.takeDamage(1000);
  simulate(char, dummy, 2);
  const inCombatGain = char.health.current - (CHAMPION.maxHp - 1000);
  simulate(char, dummy, CHAMPION.outOfCombatDelay);
  const before = char.health.current;
  simulate(char, dummy, 1);
  const outGain = char.health.current - before;
  check('trong giao tranh hồi chậm', Math.abs(inCombatGain - CHAMPION.hpRegen * 2) < 1, `(+${inCombatGain.toFixed(1)})`);
  check('ngoài giao tranh hồi nhanh', Math.abs(outGain - (CHAMPION.hpRegen + CHAMPION.outOfCombatHpRegen)) < 2, `(+${outGain.toFixed(1)}/s)`);
}

// ================= TRẬN 1v1: BẢN ĐỒ, LÍNH, TRỤ, CỎ =================
function arena() {
  const scene = new THREE.Scene();
  const world = new World();
  const projectiles = new ProjectileManager(scene);
  const blue = world.add(new RobloxCharacter(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, MAP.spawnZ) }));
  const red = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -MAP.spawnZ) }));
  return { scene, world, projectiles, blue, red };
}
function tick(world, units, projectiles, seconds, extra = null) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    for (const u of units) {
      if (u.isChampion) u.update(dt, null, world, null);
      else if (u.isMinion) u.update(dt, world, projectiles);
      else if (u.isStructure) u.update(dt, world, projectiles, null);
    }
    if (extra) extra(dt);
    projectiles.update(dt);
    world.update(dt);
    world.resolveCollisions();
  }
}

console.log('\n[Trận] X kéo nhiều lính cùng lúc, không chồng lên nhau');
{
  const { scene, world, blue } = arena();
  blue.position.set(0, 0, 0);
  const m1 = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(-1.5, 0, -(SKILLS.X.length - 5))));
  const m2 = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(1.5, 0, -(SKILLS.X.length - 1))));
  blue.castSkillX(new THREE.Vector3(0, 0, -20), null, world, null);
  check('cả 2 lính trúng chiêu', m1.health.current < m1.health.max && m2.health.current < m2.health.max);
  check('cả 2 bị kéo', m1.status.isPulled && m2.status.isPulled);
  check('điểm kéo tách nhau', m1.status.pull.target.distanceTo(m2.status.pull.target) > 1.5);
}

console.log('\n[Trận] Chiêu không đánh trụ, đòn đánh thường thì có');
{
  const { scene, world, blue } = arena();
  const tower = world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -4)));
  blue.position.set(0, 0, 0);
  blue.castSkillC(null, world, null);
  check('C không gây sát thương lên trụ', tower.health.current === TOWER.maxHp);
  blue.status.clear(); blue.isRoaring = false; blue.roarTimer = 0;
  blue.faceTowards(tower.position);
  blue.punch(null, world);
  check('đấm trúng trụ', tower.health.current === TOWER.maxHp - SKILLS.M1.damage, `(hp: ${tower.health.current})`);
}

console.log('\n[Trận] Núp bụi cỏ');
{
  const { world, blue, red } = arena();
  const bush = MAP.bushes[0];
  blue.position.set(bush.x, 0, bush.z);
  red.position.set(bush.x, 0, bush.z - 12);
  world.update(0.01);
  check('địch không thấy người núp cỏ', !world.canSee('red', blue));
  check('phe mình vẫn thấy', world.canSee('blue', blue));
  red.position.set(bush.x + 1, 0, bush.z + 1);
  world.update(0.01);
  check('địch bước vào cùng bụi thì thấy', world.canSee('red', blue));
  red.position.set(0, 0, -40);
  world.update(0.01);
  blue.takeDamage(0, 'basic', null);
  world.notifyDamage(red, 10, 'basic', blue); // ra đòn từ trong cỏ
  check('ra đòn thì bị lộ', world.canSee('red', blue));
  world.update(1.5);
  check('hết lộ sau một lúc', !world.canSee('red', blue));
}

console.log('\n[Trận] Lính hai phe gặp nhau thì đánh nhau');
{
  const { scene, world, projectiles } = arena();
  const a = world.add(new Minion(scene, 'blue', 'melee', new THREE.Vector3(0, 0, 6)));
  const b = world.add(new Minion(scene, 'red', 'ranged', new THREE.Vector3(0, 0, -6)));
  tick(world, [a, b], projectiles, 4);
  check('lính xanh bị đánh', a.health.current < a.health.max);
  check('lính đỏ bị đánh', b.health.current < b.health.max);
}

console.log('\n[Trận] Lính không có địch thì tiến theo đường');
{
  const { scene, world, projectiles } = arena();
  const a = world.add(new Minion(scene, 'blue', 'melee', new THREE.Vector3(0, 0, 60)));
  tick(world, [a], projectiles, 2);
  check('lính xanh tiến về phía -Z', a.position.z < 60 - 10, `(z: ${a.position.z.toFixed(1)})`);
}

console.log('\n[Trận] Trụ ưu tiên lính, đổi sang tướng gây hấn');
{
  const { scene, world, projectiles, blue, red } = arena();
  const tower = world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -38)));
  const m = world.add(new Minion(scene, 'blue', 'melee', new THREE.Vector3(3, 0, -32)));
  blue.position.set(-3, 0, -30);
  red.position.set(-3, 0, -34);
  tower.update(0.016, world, projectiles, null);
  check('bắn lính trước', tower.target === m);
  red.takeDamage(SKILLS.M1.damage, 'basic', blue);  // tướng xanh đánh tướng đỏ dưới trụ
  tower.update(0.016, world, projectiles, null);
  check('chuyển sang bắn tướng gây hấn', tower.target === blue);
  tick(world, [tower], projectiles, 1.5);
  check('tướng gây hấn trúng đạn trụ', blue.health.current < CHAMPION.maxHp);
}

console.log('\n[Trận] Lính cũng chuyển sang đánh tướng gây hấn');
{
  const { scene, world, projectiles, blue, red } = arena();
  const m = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, 0)));
  const bm = world.add(new Minion(scene, 'blue', 'melee', new THREE.Vector3(0, 0, 3)));
  blue.position.set(5, 0, 4);
  red.position.set(3, 0, 1);
  tick(world, [m], projectiles, 0.1);
  check('ban đầu đánh lính', m.target === bm);
  red.takeDamage(10, 'basic', blue);
  tick(world, [m], projectiles, 0.5);
  check('đổi sang tướng gây hấn', m.target === blue);
}

console.log('\n[Trận] Luật 7 mạng');
{
  const match = new Match(MATCH.deathsToLose);
  for (let i = 0; i < MATCH.deathsToLose - 1; i++) match.recordChampionDeath('red');
  check('chưa kết thúc ở mạng thứ 6', !match.isOver && match.livesLeft('red') === 1);
  match.recordChampionDeath('red');
  check('chết mạng thứ 7 -> thua', match.isOver && match.winner === 'blue');
  match.recordChampionDeath('blue');
  check('kết quả không đổi sau khi kết thúc', match.winner === 'blue' && match.deaths.blue === 0);

  // Nối vào World: tướng chết -> ghi nhận
  const { world, red, blue } = arena();
  const m2 = new Match(2);
  world.onDeath = (u) => { if (u.isChampion) m2.recordChampionDeath(u.team); };
  red.takeDamage(99999, 'skill', blue);
  red.respawn();
  red.takeDamage(99999, 'skill', blue);
  check('World báo tướng chết vào Match', m2.isOver && m2.winner === 'blue');
}

console.log('\n[Trận] Nhà chính hồi máu phe mình, bắn phe địch');
{
  const { world, blue, red } = arena();
  blue.position.set(0, 0, MAP.spawnZ);
  blue.health.current = 1000;
  red.position.set(2, 0, MAP.spawnZ + 1);
  world.update(1.0);
  check('phe mình hồi nhanh', blue.health.current >= 1000 + CHAMPION.maxHp * FOUNTAIN.healPerSec - 1, `(hp: ${blue.health.current.toFixed(0)})`);
  check('phe địch bị bắn', red.health.current <= CHAMPION.maxHp - FOUNTAIN.enemyDamage);
}

console.log('\n[Trận] Va chạm: không đi xuyên tường / trụ');
{
  const { scene, world, blue } = arena();
  const tower = world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -38)));
  blue.position.set(MAP.halfWidth + 10, 0, 60);
  world.resolveCollisions();
  check('bị chặn trong đường (đoạn hẹp)', blue.position.x <= MAP.halfWidth - blue.hitRadius + 1e-6);
  blue.position.set(MAP.midHalfWidth + 10, 0, 0);
  world.resolveCollisions();
  check('giữa bản đồ rộng hình thoi', blue.position.x <= MAP.midHalfWidth - blue.hitRadius + 1e-6 && blue.position.x > MAP.halfWidth);
  blue.position.set(MAP.midHalfWidth, 0, 23);
  world.resolveCollisions();
  check('cạnh xiên hình thoi chặn đúng', blue.position.x <= laneHalfWidthAt(23) - blue.hitRadius + 1e-6, `(x: ${blue.position.x.toFixed(2)})`);
  blue.position.set(0.3, 0, -38);
  world.resolveCollisions();
  const d = Math.hypot(blue.position.x - tower.position.x, blue.position.z - tower.position.z);
  check('bị đẩy ra khỏi trụ', d >= tower.hitRadius + blue.hitRadius - 1e-3, `(d: ${d.toFixed(2)})`);
  blue.position.set(0, 0, 0);
  blue.castSkillZ(new THREE.Vector3(40, 0, 0), null, world, null);
  check('Z không nhảy ra ngoài bản đồ', blue.leapTargetPos.x <= MAP.midHalfWidth - blue.hitRadius + 1e-6);
}

console.log('\n[Trận] Tướng bị kéo / hất tung bởi tướng địch');
{
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -10);
  red.castSkillX(new THREE.Vector3(0, 0, 0), null, world, null);
  check('tướng xanh bị kéo + choáng', blue.status.isPulled && blue.status.isStunned);
  check('không thể tung chiêu khi bị khống chế', !blue.canCast('Z'));
  tick(world, [blue, red], new ProjectileManager(new THREE.Scene()), SKILLS.X.stun + 0.1);
  check('hết khống chế thì hành động lại được', blue.canAct);
}

console.log('\n[Trận] Khống chế cắt ngang cú nhảy bổ (Z)');
{
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -12);
  red.castSkillZ(new THREE.Vector3(0, 0, -1), null, world, null);
  for (let i = 0; i < 6; i++) red.update(1 / 60, null, world, null); // đang bay giữa chừng
  check('bot đang nhảy', red.isLeaping && red.position.y > 0.5);
  blue.castSkillC(null, world, null);
  check('trúng C thì bị hất tung + choáng', red.status.isAirborne && red.status.isStunned);
  check('cú nhảy bị huỷ', !red.isLeaping);
  const hp = blue.health.current;
  tick(world, [blue, red], new ProjectileManager(new THREE.Scene()), 0.8);
  check('không có cú dập đất nào trúng người chơi', blue.health.current >= hp);
  check('bị khống chế thì không hành động được', !red.canAct);
}

{
  const { world, blue, red } = arena();
  red.position.set(0, 0, -12);
  red.castSkillZ(new THREE.Vector3(0, 0, -1), null, world, null);
  for (let i = 0; i < 6; i++) red.update(1 / 60, null, world, null);
  red.applyStun(0.5, null);
  check('bị choáng giữa không trung thì rơi xuống', !red.isLeaping && red.status.isAirborne);
  tick(world, [red], new ProjectileManager(new THREE.Scene()), 1.0);
  check('chạm đất an toàn', red.position.y === 0 && !red.status.isAirborne);
  void blue;
}

console.log('\n[Đấu Sĩ] Đấm thường có giãn cách');
{
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -2.5);
  blue.faceTowards(red.position);
  check('đấm phát đầu', blue.punch(null, world));
  tick(world, [blue], new ProjectileManager(new THREE.Scene()), 0.25); // hết hoạt ảnh
  check('chưa đấm lại được ngay', blue.punch(null, world) === false);
  tick(world, [blue], new ProjectileManager(new THREE.Scene()), SKILLS.M1.interval);
  check('hết giãn cách thì đấm tiếp', blue.punch(null, world) === true);
}

{
  // Đếm số cú đấm tối đa trong 2 giây
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -2.5);
  red.health.max = red.health.current = 99999;
  let punches = 0;
  tick(world, [blue], new ProjectileManager(new THREE.Scene()), 2.0, () => {
    blue.faceTowards(red.position);
    if (blue.punch(null, world)) punches++;
  });
  const maxAllowed = Math.ceil(2.0 / SKILLS.M1.interval) + 1;
  check(`tối đa ~${maxAllowed - 1} cú / 2 giây (trước đây ~9)`, punches <= maxAllowed, `(đấm: ${punches})`);
}

console.log('\n[Chống tung hứng] Đang bị hất thì không bị hất tiếp');
{
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -2.5);
  // Người chơi bị C hất tung
  red.castSkillC(null, world, null);
  check('người chơi bị hất tung', blue.status.isAirborne);
  const vy0 = blue.status.velocity.y;
  // Bot đấm chí mạng liên tục trong lúc người chơi trên không
  // Chỉ đo lần bay đầu tiên (từ cú C tới lúc chạm đất)
  let airTime = 0;
  let landed = false;
  const p = new ProjectileManager(new THREE.Scene());
  tick(world, [blue, red], p, 3.0, (dt) => {
    if (!landed && blue.status.isAirborne) airTime += dt;
    if (!blue.status.isAirborne && airTime > 0) landed = true;
    red.comboIndex = 3; // luôn là đòn chí mạng (có hất lên)
    red.isRoaring = false; red.roarTimer = 0;
    red.faceTowards(blue.position);
    red.punch(null, world);
  });
  const expectedAir = (2 * vy0) / 32;
  check('thời gian bay không bị kéo dài', airTime <= expectedAir + 0.1, `(bay ${airTime.toFixed(2)}s, chuẩn ${expectedAir.toFixed(2)}s)`);
  check('vẫn nhận sát thương khi đang bay', blue.health.current < CHAMPION.maxHp - SKILLS.C.damage);
}

{
  // Chiêu C trúng mục tiêu đang bay (vì bị hất) -> không hất thêm
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -3);
  red.knockup(20, 1.0, null);
  for (let i = 0; i < 20; i++) red.update(1 / 60, null, world, null);
  const vyBefore = red.status.velocity.y;
  blue.castSkillC(null, world, null);
  check('C không hất cao thêm mục tiêu đang bay', red.status.velocity.y === vyBefore);
}

console.log('\n[Trận] Bot đánh người chơi khi gặp');
{
  const { world, blue, red } = arena();
  const bot = new BotController(red, world, 'hard'); // Khó = hành vi bot gốc, luôn ra chiêu
  blue.position.set(0, 0, -5);
  red.position.set(0, 0, -15);
  const p = new ProjectileManager(new THREE.Scene());
  tick(world, [blue, red], p, 4, (dt) => bot.update(dt, null));
  check('bot gây sát thương cho người chơi', blue.health.current < CHAMPION.maxHp, `(hp: ${blue.health.current.toFixed(0)})`);
  check('bot đã dùng chiêu', red.mana.current < CHAMPION.maxMana);
}

console.log('\n[Trận] Bot máu thấp thì rút về nhà');
{
  const { world, blue, red } = arena();
  const bot = new BotController(red, world);
  blue.position.set(0, 0, 30);
  red.position.set(0, 0, 0);
  red.health.current = CHAMPION.maxHp * 0.15;
  const p = new ProjectileManager(new THREE.Scene());
  tick(world, [red], p, 2, (dt) => bot.update(dt, null));
  check('bot chạy về phía nhà (-Z)', red.position.z < -10, `(z: ${red.position.z.toFixed(1)})`);
}

console.log('\n[Trận] Bot Pháp Sư');
{
  // Mức Khó để kết quả ổn định (luôn ra chiêu)
  const { scene, world, blue } = arena();
  const red = world.add(new EraserMage(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  check('bot nhận ra đang chơi Pháp Sư', bot.isMage);
  blue.position.set(0, 0, -5);
  red.position.set(0, 0, -15);
  const p = new ProjectileManager(new THREE.Scene());
  let minDist = Infinity;
  tick(world, [blue, red], p, 4, (dt) => {
    bot.update(dt, null);
    minDist = Math.min(minDist, Math.hypot(blue.position.x - red.position.x, blue.position.z - red.position.z));
  });
  check('bot Pháp Sư gây sát thương', blue.health.current < CHAMPION.maxHp, `(hp: ${blue.health.current.toFixed(0)})`);
  check('bot Pháp Sư đã dùng chiêu', red.mana.current < red.mana.max, `(mp ${red.mana.current.toFixed(0)}/${red.mana.max}, đồ: ${red.items.join()}, cd ${red.cdZ.toFixed(1)} ${red.cdX.toFixed(1)} ${red.cdC.toFixed(1)}, vàng ${red.gold.toFixed(0)})`);
  check('bot Pháp Sư giữ khoảng cách (không lao vào đấm)', minDist > 5, `(gần nhất: ${minDist.toFixed(1)}m)`);
}
{
  // Bị áp sát: dùng Z giật lùi
  const { scene, world, blue } = arena();
  const red = world.add(new EraserMage(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  bot.reactTimer = 0; bot.skillGap = 0; bot.thinkTimer = 0;
  blue.position.set(0, 0, -10);
  red.position.set(0, 0, -13);
  const p = new ProjectileManager(new THREE.Scene());
  bot.engaged = true;
  tick(world, [blue, red], p, 0.5, (dt) => bot.update(dt, null));
  check('bị áp sát thì giật lùi (Z)', red.cdZ > 0 && red.position.z < -13, `(z: ${red.position.z.toFixed(1)})`);
}
{
  const { world, red } = arena();
  const { BOT_CHAMPION_POOL } = await import('./src/skillConfig.js');
  check('bot chọn ngẫu nhiên giữa Đấu Sĩ và Pháp Sư', BOT_CHAMPION_POOL.includes('brawler') && BOT_CHAMPION_POOL.includes('mage'));
  check('bot Đấu Sĩ không bị nhận nhầm là Pháp Sư', !new BotController(red, world).isMage);
}

console.log('\n[Trận] Bot Bạo Quân');
{
  // Đối thủ ở xa: đứng tụ Hào Quang
  const { scene, world, blue } = arena();
  const red = world.add(new SunTyrant(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -16);
  const p = new ProjectileManager(new THREE.Scene());
  const z0 = red.position.z;
  tick(world, [blue, red], p, 2.0, (dt) => bot.update(dt, null));
  check('đối thủ ở xa: đứng yên tụ Hào Quang', red.radiance > 1.5 && Math.abs(red.position.z - z0) < 0.5, `(bậc: ${red.radiance.toFixed(2)})`);
}
{
  // Áp sát: dùng chiêu, gây sát thương
  const { scene, world, blue } = arena();
  const red = world.add(new SunTyrant(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -8);
  const p = new ProjectileManager(new THREE.Scene());
  let usedX = false, usedC = false;
  tick(world, [blue, red], p, 5, (dt) => {
    bot.update(dt, null);
    if (red.cdX > 0) usedX = true;
    if (red.cdC > 0) usedC = true;
  });
  check('bot Bạo Quân gây sát thương', blue.health.current < CHAMPION.maxHp, `(hp: ${blue.health.current.toFixed(0)})`);
  check('bot Bạo Quân bật Thánh Vực', usedX);
  check('bot Bạo Quân bắn Mặt Trời Phán Xét', usedC);
}
{
  // Mức Dễ không biết tụ
  const { scene, world, blue } = arena();
  const red = world.add(new SunTyrant(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'easy');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -16);
  const p = new ProjectileManager(new THREE.Scene());
  tick(world, [blue, red], p, 2.0, (dt) => bot.update(dt, null));
  check('bot Dễ không tụ Hào Quang', red.radiance === 0);
}

console.log('\n[Trận] Bot Hộ Vệ - bắt cóc về trụ');
{
  const { scene, world, blue } = arena();
  const red = world.add(new StoneGolem(scene, { team: 'red' }));
  const redTower = world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, -10);
  red.position.set(0, 0, -6);
  const p = new ProjectileManager(new THREE.Scene());
  let kidnapped = false, minTowerDist = Infinity, petrifiedVictim = false;
  tick(world, [blue, red, redTower], p, 5, (dt) => {
    bot.update(dt, null);
    if (red.carried === blue) {
      kidnapped = true;
      minTowerDist = Math.min(minTowerDist, horizontalDistance(red.position, redTower.position));
    }
    if (blue.status.isStunned && red.status.isStunned) petrifiedVictim = true;
  });
  check('bot Hộ Vệ bắt cóc người chơi', kidnapped);
  check('khiêng về trụ nhà', minTowerDist <= TOWER.range, `(gần trụ nhất: ${minTowerDist.toFixed(1)}m)`);
  check('hoá đá con tin', petrifiedVictim);
  check('người chơi mất máu (trụ bắn)', blue.health.current < CHAMPION.maxHp - GOLEM_SKILLS.C.damage, `(hp: ${blue.health.current.toFixed(0)})`);
}
{
  // Ở xa: ném Pháo Thạch
  const { scene, world, blue } = arena();
  const red = world.add(new StoneGolem(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -12);
  const p = new ProjectileManager(new THREE.Scene());
  let usedX = false;
  tick(world, [blue, red], p, 2, (dt) => { bot.update(dt, null); if (red.cdX > 0) usedX = true; });
  check('bot Hộ Vệ ném Pháo Thạch', usedX);
}
{
  const { BOT_CHAMPION_POOL } = await import('./src/skillConfig.js');
  check('bot chọn ngẫu nhiên cả 4 tướng', ['brawler', 'mage', 'tyrant', 'golem'].every(id => BOT_CHAMPION_POOL.includes(id)));
}

console.log('\n[Trận] Độ khó bot');
{
  const { world, red } = arena();
  check('mặc định là Thường', new BotController(red, world).difficulty === 'normal');
  check('độ khó không hợp lệ -> Thường', new BotController(red, world, 'xyz').difficulty === 'normal');
  check('Dễ phản xạ chậm hơn Khó', BOT_DIFFICULTY.easy.reaction > BOT_DIFFICULTY.hard.reaction);
  check('Dễ ra chiêu thưa hơn Khó', BOT_DIFFICULTY.easy.skillGap[0] > BOT_DIFFICULTY.hard.skillGap[1]);
}
{
  // Trong thời gian phản xạ, bot Dễ chưa được tung chiêu
  const { world, blue, red } = arena();
  const bot = new BotController(red, world, 'easy');
  bot.thinkTimer = 0; bot.skillGap = 0;
  blue.position.set(0, 0, -5);
  red.position.set(0, 0, -13);
  const p = new ProjectileManager(new THREE.Scene());
  tick(world, [blue, red], p, BOT_DIFFICULTY.easy.reaction - 0.1, (dt) => bot.update(dt, null));
  check('bot Dễ chưa ra chiêu trong thời gian phản xạ', red.mana.current === CHAMPION.maxMana);
}
{
  // Sát thương trung bình trong 3 giây: Khó > Thường > Dễ (trung bình 20 lần để bớt ngẫu nhiên;
  // 6 giây thì cả 3 mức đều hạ gục người đứng yên nên không so được)
  const N = 20;
  const avg = (diff) => {
    let total = 0;
    for (let i = 0; i < N; i++) {
      const { world, blue, red } = arena();
      const bot = new BotController(red, world, diff);
      blue.position.set(0, 0, -5);
      red.position.set(0, 0, -15);
      const p = new ProjectileManager(new THREE.Scene());
      tick(world, [blue, red], p, 3, (dt) => bot.update(dt, null));
      total += CHAMPION.maxHp - blue.health.current;
    }
    return total / N;
  };
  const e = avg('easy'), n = avg('normal'), h = avg('hard');
  // Thường và Khó gây sát thương gần bằng nhau lên mục tiêu đứng yên (Khó hay hất tung nên mất nhịp đấm);
  // khác biệt của Khó nằm ở combo khống chế khi người chơi di chuyển, phép đo này không thấy được.
  check('bot Dễ gây ít sát thương hơn Thường và Khó', e < n && e < h, `(Dễ ${e.toFixed(0)} · Thường ${n.toFixed(0)} · Khó ${h.toFixed(0)})`);
}

console.log('\n[Trận] Bot né chiêu');
{
  // Mỗi tướng khai báo đúng chiêu né được; chiêu tức thời thì không
  const CLS = { brawler: RobloxCharacter, mage: EraserMage, tyrant: SunTyrant, golem: StoneGolem, archer: WindArcher };
  const hazardsAfter = (kind, key) => {
    const scene = new THREE.Scene();
    const world = new World();
    const a = world.add(new CLS[kind](scene, { team: 'blue' }));
    world.add(new RobloxCharacter(scene, { team: 'red' })).position.set(0, 0, -8);
    a.position.set(0, 0, 0);
    a.castSkill(key, new THREE.Vector3(0, 0, -8), null, world, null);
    a.update(1 / 60, null, world, null);
    return a.dodgeHazards();
  };
  for (const [kind, key, n] of [['brawler', 'Z', 1], ['mage', 'Z', 1], ['mage', 'X', 0], ['mage', 'C', 1],
    ['tyrant', 'Z', 1], ['tyrant', 'C', 1], ['golem', 'X', 3], ['archer', 'C', 1]]) {
    const list = hazardsAfter(kind, key);
    check(`${kind} ${key}: khai báo ${n} vùng né được`, list.length === n, `(có ${list.length})`);
  }
  check('Pháo Thạch: 3 viên đá chung 1 lần tung xu né', new Set(hazardsAfter('golem', 'X').map(h => h.ref)).size === 1);
  check('Dậm Đất / Gầm Thét (tức thời) không khai báo', hazardsAfter('brawler', 'X').length === 0 && hazardsAfter('brawler', 'C').length === 0);
  check('mọi độ khó né 50%', ['easy', 'normal', 'hard'].every(d => BOT_DIFFICULTY[d].dodgeChance === 0.5));
  // Mặt Trời có vệt báo -> bot phản xạ như người; đạn bay nhanh vẫn phản xạ nhanh
  check('Mặt Trời là chiêu có vệt báo, Phi Giáo thì không', hazardsAfter('tyrant', 'C')[0].telegraph === true && !hazardsAfter('tyrant', 'Z')[0].telegraph);
  check('phản xạ với chiêu có vệt báo chậm hơn đạn bay', ['easy', 'normal', 'hard'].every(d => BOT_DIFFICULTY[d].telegraphReaction > BOT_DIFFICULTY[d].dodgeReaction));
  {
    const scene = new THREE.Scene();
    const world = new World();
    const ty = world.add(new SunTyrant(scene, { team: 'blue' }));
    const def = world.add(new RobloxCharacter(scene, { team: 'red' }));
    def.position.set(0, 0, -12);
    const bot = new BotController(def, world, 'normal');
    bot.cfg = { ...bot.cfg, dodgeChance: 1 };
    bot.engaged = true; bot.reactTimer = 99; bot.skillGap = 99;
    ty.castSkill('C', def.position.clone(), null, world, null);
    const dt = 1 / 60;
    let movedAt = null;
    const z0 = def.position.clone();
    for (let t = 0; t < 0.6; t += dt) {
      ty.update(dt, null, world, null); def.update(dt, null, world, null); bot.update(dt, null); world.update(dt);
      if (movedAt === null && horizontalDistance(def.position, z0) > 0.05) movedAt = t;
    }
    check(`bot chỉ bắt đầu chạy khỏi Mặt Trời sau ~${BOT_DIFFICULTY.normal.telegraphReaction}s`, movedAt !== null && movedAt >= BOT_DIFFICULTY.normal.telegraphReaction - 0.02, `(chạy lúc ${movedAt?.toFixed(2)}s)`);
  }
}
{
  // Bot (đứng yên, không ra chiêu) bị bắn 1 chiêu; dodgeChance ép 0 hoặc 1
  const CLS = { brawler: RobloxCharacter, mage: EraserMage, tyrant: SunTyrant, golem: StoneGolem, archer: WindArcher };
  const shot = (kind, key, dist, chance, diff = 'hard') => {
    const scene = new THREE.Scene();
    const world = new World();
    const atk = world.add(new CLS[kind](scene, { team: 'blue' }));
    const def = world.add(new RobloxCharacter(scene, { team: 'red' }));
    atk.position.set(0, 0, 0);
    def.position.set(0.3, 0, -dist);
    const bot = new BotController(def, world, diff);
    bot.cfg = { ...bot.cfg, dodgeChance: chance };
    bot.engaged = true; bot.reactTimer = 99; bot.skillGap = 99;
    const hp0 = def.health.current;
    atk.castSkill(key, def.position.clone(), null, world, null);
    const dt = 1 / 60;
    for (let t = 0; t < 2.5; t += dt) {
      atk.update(dt, null, world, null);
      def.update(dt, null, world, null);
      bot.update(dt, null);
      world.update(dt);
      world.resolveCollisions();
    }
    return { hit: def.health.current < hp0, bot };
  };
  const CASES = [['brawler', 'Z', 8], ['mage', 'C', 12], ['tyrant', 'Z', 10],
    ['tyrant', 'C', 4], ['golem', 'X', 8], ['archer', 'C', 8]];
  for (const [kind, key, dist] of CASES) {
    check(`không né: ${kind} ${key} trúng`, shot(kind, key, dist, 0).hit);
    // Mặt Trời (Bạo Quân C) làm chậm 35% + khoá lướt lúc nạp: từ 11/12/2026 tốc chạy chung 12 (bỏ chạy nước rút 14.5)
    // nên ở 4m chạy bộ không thoát kịp nữa -> chỉ kiểm "không né thì trúng"
    if (kind === 'tyrant' && key === 'C') continue;
    let hits = 0;
    for (let i = 0; i < 5; i++) if (shot(kind, key, dist, 1).hit) hits++;
    check(`luôn né (Khó): ${kind} ${key} không trúng`, hits === 0, `(trúng ${hits}/5)`);
  }
  // Mặt Trời nạp 0.8s (người dùng, 27/11): từ ~8m trở ra đứng giữa vệt thì không né kịp (gần thì bị phá chiêu)
  let sunHits = 0;
  for (let i = 0; i < 5; i++) if (shot('tyrant', 'C', 15, 1).hit) sunHits++;
  check('Mặt Trời nạp 0.8s: đứng giữa vệt ở 15m thì né không kịp', sunHits === 5, `(trúng ${sunHits}/5)`);
  // Mức Thường (mặc định) né được chiêu chậm
  let hitsN = 0;
  for (let i = 0; i < 5; i++) if (shot('mage', 'C', 12, 1, 'normal').hit) hitsN++;
  check('luôn né (Thường): Xóa Trắng không trúng', hitsN === 0, `(trúng ${hitsN}/5)`);
  // 50%: khoảng một nửa số lần trúng (200 lần, cho phép 35-65%)
  let hits = 0, tries = 0;
  for (let i = 0; i < 200; i++) {
    const r = shot('mage', 'C', 12, BOT_DIFFICULTY.normal.dodgeChance, 'normal');
    if (r.hit) hits++;
    tries += r.bot.dodges;
  }
  check('né 50%: Xóa Trắng trúng khoảng một nửa', hits >= 70 && hits <= 130, `(trúng ${hits}/200)`);
  check('mỗi chiêu chỉ quyết định né 1 lần', tries <= 200, `(số lần né: ${tries})`);
}

// ================= TƯỚNG 2: PHÁP SƯ XÓA TRẮNG =================
function mageArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const mage = world.add(new EraserMage(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  return { scene, world, mage };
}
function runMage(mage, world, seconds, others = []) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    mage.update(dt, null, world, null);
    for (const u of others) u.update(dt, null, world, null);
    world.update(dt);
  }
}

console.log('\n[Pháp Sư] Z - Lùi Tung Cầu: lùi về sau, cầu bay ra trước');
{
  const { scene, world, mage } = mageArena();
  const near = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const behind = world.add(new RobloxCharacter(scene, { team: 'red' }));
  near.position.set(0, 0, -5);
  behind.position.set(0, 0, -6.5);
  check('tung được Z', mage.castSkill('Z', new THREE.Vector3(0, 0, -20), null, world, null));
  check('tốn năng lượng theo bộ chiêu pháp sư', mage.mana.current === MAGE_STATS.maxMana - MAGE_SKILLS.Z.manaCost);
  runMage(mage, world, 0.4);
  check(`giật lùi ${MAGE_SKILLS.Z.backDistance}m về phía sau (+Z)`, Math.abs(mage.position.z - MAGE_SKILLS.Z.backDistance) < 0.05, `(z: ${mage.position.z.toFixed(2)})`);
  check('mặt vẫn hướng về phía trước (-Z)', Math.abs(Math.cos(mage.facingAngle) + 1) < 0.01);
  check(`cầu trúng mục tiêu đầu -${MAGE_SKILLS.Z.damage}`, near.health.current === CHAMPION.maxHp - MAGE_SKILLS.Z.damage, `(hp: ${near.health.current})`);
  check('mục tiêu bị choáng', near.status.isStunned);
  check('cầu không xuyên qua mục tiêu thứ 2', behind.health.current === CHAMPION.maxHp);
}

console.log('\n[Pháp Sư] Z - cầu bay ngắn, hết tầm thì tan');
{
  const { scene, world, mage } = mageArena();
  const far = world.add(new RobloxCharacter(scene, { team: 'red' }));
  far.position.set(0, 0, -(MAGE_SKILLS.Z.orbRange + 4));
  mage.castSkill('Z', new THREE.Vector3(0, 0, -50), null, world, null);
  runMage(mage, world, 1.0);
  check('mục tiêu ngoài tầm cầu không sao', far.health.current === CHAMPION.maxHp);
  check('cầu đã tan', mage.orbs.length === 0);
  check('kết thúc giật lùi', !mage.recoil.active);
}

console.log('\n[Pháp Sư] Z - lùi sát tường thì dừng ở tường');
{
  const { world, mage } = mageArena();
  mage.position.set(0, 0, MAP.halfLength - 2);
  mage.castSkill('Z', new THREE.Vector3(0, 0, 0), null, world, null);
  runMage(mage, world, 0.4);
  check('không lùi ra ngoài bản đồ', mage.position.z <= MAP.halfLength - mage.hitRadius + 1e-6, `(z: ${mage.position.z.toFixed(2)})`);
}

console.log('\n[Pháp Sư] X - Cầu Hư Vô: 5 cầu đuổi');
{
  const K = MAGE_SKILLS.X;
  const lostAfter = (setupFn, seconds = 3) => {
    const { scene, world, mage } = mageArena();
    const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
    const extra = setupFn(scene, world, mage, t) || {};
    const ok = mage.castSkill('X', t.position.clone(), null, world, null);
    const orbs = mage.orbs.filter(o => o.type === 'seeker').length;
    runMage(mage, world, seconds, [t, ...(extra.others || [])].filter(u => u.isChampion));
    return { ok, orbs, lost: CHAMPION.maxHp - t.health.current, mage, t, extra };
  };
  check('chiêu khai báo đúng: tầm = tầm đánh thường', K.range === MAGE_SKILLS.M1.range);
  // Đứng yên trong tầm: trúng đủ 5 cầu
  const a = lostAfter((s, w, m, t) => { t.position.set(0, 0, -9); });
  check(`tung ${K.count} cầu`, a.ok && a.orbs === K.count, `(${a.orbs})`);
  // (sai số < 20: tướng tự hồi 5 máu/giây trong lúc chạy giả lập)
  check(`đứng yên: trúng cả ${K.count} cầu (-${K.count * K.damage})`, Math.abs(a.lost - K.count * K.damage) < 20, `(mất ${a.lost.toFixed(0)})`);
  check('cầu biến mất sau khi trúng', a.mage.orbs.length === 0);
  // Ngoài tầm đánh thường: không tung được, không tốn hồi chiêu / năng lượng
  const b = lostAfter((s, w, m, t) => { t.position.set(0, 0, -(K.range + 3)); });
  check('ngoài tầm đánh: không tung được', !b.ok && b.mage.cdX === 0 && b.mage.mana.current === MAGE_STATS.maxMana);
  // Chỉ có lính trong tầm: không tung được
  {
    const { scene, world, mage } = mageArena();
    world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -6)));
    check('không có tướng địch trong tầm: không tung được', !mage.castSkill('X', new THREE.Vector3(0, 0, -6), null, world, null));
  }
  // Chạy nước rút ra xa: cầu vẫn đuổi kịp
  {
    const { scene, world, mage } = mageArena();
    const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
    t.position.set(0, 0, -9);
    mage.castSkill('X', t.position.clone(), null, world, null);
    const dt = 1 / 60;
    for (let s = 0; s < 3; s += dt) {
      t.applyMovement(new THREE.Vector3(-1, 0, 0), true, true, dt); // chạy ngang, nước rút (sang trái: bên phải có bụi cỏ ở (10, -11))
      mage.update(dt, null, world, null);
      t.update(dt, null, world, null);
      world.update(dt);
    }
    const lost = CHAMPION.maxHp - t.health.current;
    check('chạy nước rút ngang vẫn bị đuổi trúng cả 5', Math.abs(lost - K.count * K.damage) < 20, `(mất ${lost.toFixed(0)})`);
  }
  // Lính đứng chắn giữa: lính đỡ cầu
  {
    const { scene, world, mage } = mageArena();
    const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
    t.position.set(0, 0, -10);
    const wall = [-1.6, 0, 1.6].map(x => world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(x, 0, -6))));
    mage.castSkill('X', t.position.clone(), null, world, null);
    runMage(mage, world, 3, [t]);
    const minionLost = wall.reduce((s, m) => s + m.health.max - m.health.current, 0);
    check('lính đứng chắn đỡ được cầu', minionLost >= K.damage, `(lính mất ${minionLost}, tướng mất ${CHAMPION.maxHp - t.health.current})`);
  }
  // Mục tiêu núp vào cỏ: cầu tan
  {
    const bush = MAP.bushes[0];
    const { scene, world, mage } = mageArena();
    const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
    mage.position.set(bush.x, 0, bush.z + bush.d / 2 + 6);
    t.position.set(bush.x, 0, bush.z + bush.d / 2 + 1);
    world.update(0);
    mage.castSkill('X', t.position.clone(), null, world, null);
    t.position.set(bush.x, 0, bush.z); // nhảy vào giữa bụi
    runMage(mage, world, 1.0, [t]);
    check('mục tiêu núp vào cỏ: cầu tan, không trúng', mage.orbs.length === 0 && t.health.current === CHAMPION.maxHp, `(mất ${CHAMPION.maxHp - t.health.current})`);
  }
  // Không bay mãi: quá lifetime thì tan
  {
    const { scene, world, mage } = mageArena();
    const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
    t.position.set(0, 0, -9);
    mage.castSkill('X', t.position.clone(), null, world, null);
    t.position.set(0, 0, -200); // "dịch chuyển" ra thật xa
    runMage(mage, world, K.lifetime + 0.2);
    check(`bay quá ${K.lifetime}s thì tan`, mage.orbs.length === 0);
  }
  check('cầu đuổi không khai báo vùng né (không né được)', (() => {
    const { scene, world, mage } = mageArena();
    const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
    t.position.set(0, 0, -9);
    mage.castSkill('X', t.position.clone(), null, world, null);
    return mage.orbs.length === K.count && mage.dodgeHazards().length === 0;
  })());
}

console.log('\n[Pháp Sư] C - Xóa Trắng: 2 cầu hội tụ rồi nổ');
{
  const { scene, world, mage } = mageArena();
  const target = world.add(new RobloxCharacter(scene, { team: 'red' }));
  target.position.set(0, 0, -15);
  let flashed = null;
  mage.onWhiteout = (p) => { flashed = p; };
  mage.castSkill('C', new THREE.Vector3(0, 0, -15), null, world, null);
  check('tạo 2 quả cầu', mage.orbs.length === 2);
  const s0 = mage.orbs[0].start, s1 = mage.orbs[1].start;
  check('2 cầu xuất phát ở hai bên người', Math.sign(s0.x) !== Math.sign(s1.x) && Math.abs(s0.x) > 5);
  runMage(mage, world, MAGE_SKILLS.C.travelTime + 0.05, [target]);
  const lost = CHAMPION.maxHp - target.health.current;
  check(`trúng vụ nổ hội tụ (>= ${MAGE_SKILLS.C.damage})`, lost >= MAGE_SKILLS.C.damage, `(mất: ${lost})`);
  check('bị hất tung + choáng', target.status.isAirborne || target.position.y > 0 || target.status.isStunned);
  check('báo hiệu chớp trắng màn hình', flashed && Math.abs(flashed.z + 15) < 0.01);
}

console.log('\n[Pháp Sư] C - quét sát thương trên đường bay');
{
  const { scene, world, mage } = mageArena();
  // Đứng ngay trên đường bay của quả cầu bên trái (lệch hông người chơi)
  const m = world.add(new Minion(scene, 'red', 'ranged', new THREE.Vector3(-MAGE_SKILLS.C.spread, 0, -1)));
  mage.castSkill('C', new THREE.Vector3(0, 0, -18), null, world, null);
  runMage(mage, world, 0.1);
  check(`lính trên đường bay mất ${MAGE_SKILLS.C.pathDamage}`, m.health.max - m.health.current === MAGE_SKILLS.C.pathDamage, `(mất: ${m.health.max - m.health.current})`);
  runMage(mage, world, 0.6);
  check('mỗi quả chỉ trúng 1 lần', m.health.max - m.health.current === MAGE_SKILLS.C.pathDamage);
}

console.log('\n[Pháp Sư] Năng lượng nhiều hơn Đấu Sĩ');
{
  const { mage } = mageArena();
  check(`năng lượng tối đa ${MAGE_STATS.maxMana}`, mage.mana.max === MAGE_STATS.maxMana && mage.mana.current === MAGE_STATS.maxMana);
  check('nhiều hơn Đấu Sĩ', mage.mana.max > CHAMPION.maxMana);
  check(`hồi ${MAGE_STATS.manaRegen}/giây`, mage.mana.regen === MAGE_STATS.manaRegen);
  const brawler = new RobloxCharacter(new THREE.Scene(), { team: 'blue' });
  check('Đấu Sĩ giữ nguyên 400', brawler.mana.max === CHAMPION.maxMana);
}

console.log('\n[Pháp Sư] Đánh thường là cầu phép tầm xa');
{
  const { scene, world, mage } = mageArena();
  const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
  t.position.set(0, 0, -9);
  mage.faceTowards(t.position);
  check('bắn được', mage.punch(null, world));
  check('không trúng ngay lập tức (đạn đang bay)', t.health.current === CHAMPION.maxHp);
  runMage(mage, world, 0.5);
  check(`trúng ở 9m: -${MAGE_SKILLS.M1.damage}`, t.health.current === CHAMPION.maxHp - MAGE_SKILLS.M1.damage, `(hp: ${t.health.current})`);
  check('không tốn năng lượng', mage.mana.current === MAGE_STATS.maxMana);
}

console.log('\n[Pháp Sư] Đánh thường: ngoài tầm thì không trúng');
{
  const { scene, world, mage } = mageArena();
  const t = world.add(new RobloxCharacter(scene, { team: 'red' }));
  t.position.set(0, 0, -(MAGE_SKILLS.M1.range + 4));
  mage.faceTowards(t.position);
  mage.punch(null, world);
  runMage(mage, world, 1.0);
  check('mục tiêu ngoài tầm không sao', t.health.current === CHAMPION.maxHp);
  check('đạn tự tan khi hết tầm', mage.orbs.length === 0);
}

console.log('\n[Pháp Sư] Đánh thường: trúng kẻ đầu tiên, có hỗ trợ ngắm');
{
  const { scene, world, mage } = mageArena();
  const front = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(1.5, 0, -5)));
  const back = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(1.5, 0, -9)));
  mage.facingAngle = Math.PI; // nhìn thẳng -Z, lính lệch nhẹ sang phải
  mage.punch(null, world);
  runMage(mage, world, 0.5);
  check('hỗ trợ ngắm: trúng lính lệch hướng', front.health.current < front.health.max);
  check('không xuyên qua trúng lính phía sau', back.health.current === back.health.max);
}

console.log('\n[Pháp Sư] Đánh thường có giãn cách');
{
  const { world, mage } = mageArena();
  mage.punch(null, world);
  runMage(mage, world, 0.25); // hết hoạt ảnh nhưng chưa hết giãn cách
  check('chưa bắn lại được ngay', mage.punch(null, world) === false);
  runMage(mage, world, MAGE_SKILLS.M1.interval);
  check('hết giãn cách thì bắn tiếp', mage.punch(null, world) === true);
}

console.log('\n[Pháp Sư] Đánh thường gây sát thương lên trụ');
{
  const { scene, world, mage } = mageArena();
  const tower = world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -9)));
  mage.faceTowards(tower.position);
  mage.punch(null, world);
  runMage(mage, world, 0.5);
  check(`trụ mất ${MAGE_SKILLS.M1.damage}`, tower.health.current === TOWER.maxHp - MAGE_SKILLS.M1.damage);
}
{
  // Tầm bắn pháp sư dài hơn tầm trụ: đứng ngoài tầm trụ thì đạn thường không trúng trụ
  const { scene, world, mage } = mageArena();
  const outside = TOWER.range + CHAMPION.hitRadius + 0.3; // trụ không bắn tới mình ở khoảng cách này
  const tower = world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -outside)));
  mage.faceTowards(tower.position);
  mage.punch(null, world);
  runMage(mage, world, 0.8);
  check(`ngoài tầm trụ (${outside.toFixed(1)}m): đạn thường không trúng trụ`, tower.health.current === TOWER.maxHp);
  const m = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -(MAGE_SKILLS.M1.range))));
  tower.position.set(30, 0, 0);
  mage.attackCooldown = 0; mage.isPunching = false;
  mage.faceTowards(m.position);
  mage.punch(null, world);
  runMage(mage, world, 0.8);
  check(`tướng / lính thì trúng tới ${MAGE_SKILLS.M1.range}m`, m.health.current < m.health.max);
}

console.log('\n[Pháp Sư] Bị choáng thì ngắt cú giật lùi');
{
  const { world, mage } = mageArena();
  mage.castSkill('Z', new THREE.Vector3(0, 0, -20), null, world, null);
  runMage(mage, world, 0.05);
  const z = mage.position.z;
  mage.applyStun(1.0, null);
  check('hết giật lùi khi bị choáng', !mage.recoil.active);
  runMage(mage, world, 0.3);
  check('đứng yên tại chỗ bị choáng', Math.abs(mage.position.z - z) < 0.01);
}

console.log('\n[Tướng gốc] castSkill chung vẫn chạy cho Đấu Sĩ');
{
  const { world, blue, red } = arena();
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -10);
  blue.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null);
  check('X của Đấu Sĩ kéo được', red.status.isPulled);
}

console.log('\n[Cục máu] Hồi máu & xuất hiện lại');
{
  const scene = new THREE.Scene();
  const world = new World();
  const c = world.add(new RobloxCharacter(scene, { team: 'blue' }));
  const packs = new HealthPackManager(scene, world);
  const p = packs.packs[0];
  c.position.copy(p.position);
  c.health.current = 1000;
  packs.update(HEALTH_PACK.firstSpawnAt - 1);
  check('chưa xuất hiện đầu trận', !p.available && c.health.current === 1000);
  packs.update(1.1);
  packs.update(0.01);
  check(`ăn được, hồi ${HEALTH_PACK.healRatio * 100}% máu`, Math.abs(c.health.current - (1000 + CHAMPION.maxHp * HEALTH_PACK.healRatio)) < 1, `(hp: ${c.health.current})`);
  check('biến mất sau khi ăn', !p.available);
  packs.update(HEALTH_PACK.respawnTime + 0.1);
  check('xuất hiện lại sau thời gian hồi', p.available || c.health.current > 1900);
}

// ================= TƯỚNG 3: THIÊN CUNG BẠO QUÂN =================
function tyrantArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const ty = world.add(new SunTyrant(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  return { scene, world, ty };
}
function runTy(ty, world, seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    ty.update(dt, null, world, null);
    world.update(dt);
  }
}
const TZ = TYRANT_SKILLS.Z, TX = TYRANT_SKILLS.X, TC = TYRANT_SKILLS.C;

console.log('\n[Bạo Quân] Chỉ số');
{
  const { scene, world, ty } = tyrantArena();
  check(`máu ${TYRANT_STATS.maxHp}`, ty.health.max === TYRANT_STATS.maxHp);
  const br = world.add(new RobloxCharacter(scene, { team: 'blue' }));
  ty.position.set(0, 0, 0);
  br.position.set(20, 0, 0);
  const dir = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < 60; i++) { ty.applyMovement(dir, true, false, 1 / 60); br.applyMovement(dir, true, false, 1 / 60); }
  const ratio = Math.abs(ty.position.z) / Math.abs(br.position.z);
  check('chạy nhanh gấp 1.5 lần tướng thường', Math.abs(ratio - 1.5) < 1e-6, `(tỉ lệ: ${ratio.toFixed(3)})`);
}

console.log('\n[Bạo Quân] Z - Phi Giáo trúng: tốc biến tới & được phi lần 2');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -8);
  check('phi được giáo', ty.castSkill('Z', new THREE.Vector3(0, 0, -20), null, world, null));
  check('tốn năng lượng', ty.mana.current === TYRANT_STATS.maxMana - TZ.manaCost);
  runTy(ty, world, 0.4);
  check(`giáo trúng -${TZ.damage}`, foe.health.current === CHAMPION.maxHp - TZ.damage, `(hp: ${foe.health.current})`);
  const d = horizontalDistance(ty.position, foe.position);
  check('đã tốc biến tới cạnh mục tiêu', Math.abs(d - TZ.blinkOffset) < 0.05, `(cách: ${d.toFixed(2)})`);
  check('được phi lần 2 (ô Z sẵn sàng)', ty.zRecastTimer > 0 && ty.getCooldown('Z') === 0 && ty.canCast('Z'));

  const manaBefore = ty.mana.current;
  const posBefore = ty.position.clone();
  check('phi lần 2', ty.castSkill('Z', foe.position.clone(), null, world, null));
  check('lần 2 không tốn năng lượng', ty.mana.current === manaBefore - TZ.recastManaCost);
  runTy(ty, world, 0.3);
  check(`lần 2 = giáo siêu xa: trúng -${TZ.superDamage}`, Math.abs(foe.health.current - (CHAMPION.maxHp - TZ.damage - TZ.superDamage)) < 3, `(hp: ${foe.health.current})`);
  check('giáo siêu xa không tốc biến', ty.position.distanceTo(posBefore) < 0.01);
  check('không được phi lần 3', ty.zRecastTimer === 0 && ty.getCooldown('Z') > 0 && !ty.canCast('Z'));
}
{
  // Giáo siêu xa bay tới ~40m (giáo thường chỉ 15m)
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const far = world.add(new RobloxCharacter(scene, { team: 'red' }));
  far.position.set(40, 0, 0); // chưa vào đường giáo đầu
  foe.position.set(0, 0, -6);
  ty.castSkill('Z', new THREE.Vector3(0, 0, -20), null, world, null);
  runTy(ty, world, 0.3);
  foe.position.set(30, 0, 0);
  far.position.set(0, 0, ty.position.z - (TZ.superRange - 4));
  ty.castSkill('Z', far.position.clone(), null, world, null);
  runTy(ty, world, 1.0);
  check(`giáo siêu xa trúng mục tiêu cách ${TZ.superRange - 4}m`, Math.abs(far.health.current - (CHAMPION.maxHp - TZ.superDamage)) < 3, `(hp: ${far.health.current})`);
}

console.log('\n[Bạo Quân] Z - Phi Giáo trượt');
{
  const { scene, world, ty } = tyrantArena();
  const far = world.add(new RobloxCharacter(scene, { team: 'red' }));
  far.position.set(0, 0, -(TZ.range + 6));
  ty.castSkill('Z', new THREE.Vector3(0, 0, -40), null, world, null);
  runTy(ty, world, 1.0);
  check('ngoài tầm không trúng', far.health.current === CHAMPION.maxHp);
  check('không tốc biến', Math.hypot(ty.position.x, ty.position.z) < 0.01);
  check('không được phi lần 2, đang hồi chiêu', ty.zRecastTimer === 0 && ty.getCooldown('Z') > 0);
  check('giáo đã biến mất, giáo trên tay hiện lại', ty.spears.length === 0 && ty.handSpear.visible);
}

console.log('\n[Bạo Quân] Z - hết thời gian phi lần 2');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -6);
  ty.castSkill('Z', new THREE.Vector3(0, 0, -20), null, world, null);
  runTy(ty, world, 0.3 + TZ.recastWindow + 0.1);
  check('mất quyền phi lần 2, quay về hồi chiêu', ty.zRecastTimer === 0 && ty.getCooldown('Z') > 0);
}

console.log('\n[Bạo Quân] X - Thánh Vực: miễn khống chế & tăng sát thương');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -3);
  check('dựng được Thánh Vực', ty.castSkill('X', null, null, world, null));
  runTy(ty, world, 0.3);
  check('đang trong vòng', ty.inSanctuary);
  ty.applyStun(1.0);
  check('miễn choáng', !ty.status.isStunned);
  ty.pullTowards(new THREE.Vector3(0, 0, -10), 0.25, 0.75);
  check('miễn bị kéo', !ty.status.isPulled && !ty.status.isStunned);
  ty.knockup(20, 1.0);
  check('miễn hất tung', !ty.status.isAirborne);
  ty.knockback(new THREE.Vector3(1, 0, 0), 30, 0);
  runTy(ty, world, 0.1);
  check('miễn đẩy lùi', Math.abs(ty.position.x) < 0.01);
  check('vẫn hành động được', ty.canAct);

  ty.faceTowards(foe.position);
  ty.attackCooldown = 0;
  ty.punch(null, world);
  const bonus = Math.round(TYRANT_SKILLS.M1.damage * (1 + TX.damageBonus));
  check(`đâm giáo trong vòng +${TX.damageBonus * 100}% (-${bonus})`, foe.health.current === CHAMPION.maxHp - bonus, `(hp: ${foe.health.current})`);

  // Ra khỏi vòng: hết miễn khống chế
  ty.position.set(TX.radius + 3, 0, 0);
  check('ra khỏi vòng thì hết tăng sát thương', ty.damageMultiplier === 1);
  ty.applyStun(0.5);
  check('ra khỏi vòng thì bị choáng bình thường', ty.status.isStunned);

  runTy(ty, world, TX.duration);
  check('Thánh Vực biến mất sau thời gian', ty.sanctuary === null);
}

console.log('\n[Bạo Quân] C - Mặt Trời Phán Xét: nạp rồi bắn tia');
{
  const { scene, world, ty } = tyrantArena();
  const inLine = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const offLine = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const behind = world.add(new RobloxCharacter(scene, { team: 'red' }));
  inLine.position.set(0, 0, -(TC.length - 3));
  offLine.position.set(TC.widthNear + 3, 0, -3);   // lệch ngang ở gần: tia còn hẹp
  behind.position.set(0, 0, 6);
  check('tung được C', ty.castSkill('C', new THREE.Vector3(0, 0, -30), null, world, null));
  check('đang nạp thì chưa gây sát thương', inLine.health.current === CHAMPION.maxHp);
  check('đang nạp thì bận (không tung chiêu khác)', ty.isBusy && !ty.canCast('Z'));
  const z0 = ty.position.z;
  ty.applyMovement(new THREE.Vector3(1, 0, 0), true, false, 0.5);
  check('đang nạp thì đứng yên', ty.position.z === z0 && ty.position.x === 0);
  runTy(ty, world, TC.chargeTime + 0.05);
  check(`tia trúng mục tiêu trên đường bắn -${TC.damage}`, inLine.health.current === CHAMPION.maxHp - TC.damage, `(hp: ${inLine.health.current})`);
  check('lệch khỏi tia không sao', offLine.health.current === CHAMPION.maxHp);
  check('sau lưng không sao', behind.health.current === CHAMPION.maxHp);
  runTy(ty, world, TC.beamDuration + 0.1);
  check('dọn sạch hiệu ứng', ty.sun === null && ty.effects.length === 0);
}

console.log('\n[Bạo Quân] C - tia hình loa, nạp thì làm chậm & khoá lướt');
{
  const { scene, world, ty } = tyrantArena();
  const farWide = world.add(new RobloxCharacter(scene, { team: 'red' }));  // xa & lệch nhiều: tia đã toả rộng
  const nearWide = world.add(new RobloxCharacter(scene, { team: 'red' })); // gần & lệch cùng khoảng: tia còn hẹp
  const lateral = TC.widthFar / 2 - 1.5;
  farWide.position.set(lateral, 0, -(TC.length - 2));
  nearWide.position.set(lateral, 0, -3);
  ty.castSkill('C', new THREE.Vector3(0, 0, -30), null, world, null);
  runTy(ty, world, 0.1);
  check(`đang nạp: kẻ địch trong vệt sáng chậm ${TC.chargeSlow * 100}%`, farWide.isSlowed && Math.abs(farWide.slowFactor - (1 - TC.chargeSlow)) < 1e-9);
  check('đang nạp: kẻ địch trong vệt sáng không lướt được', farWide.isMobilityLocked && (farWide.dash(new THREE.Vector3(1, 0, 0), null), !farWide.isDashing));
  check('ngoài vệt sáng: không bị chậm', !nearWide.isSlowed && !nearWide.isMobilityLocked);
  farWide.position.set(TC.widthFar + 6, 0, -(TC.length - 2)); // chạy ra khỏi vệt
  runAll(world, [ty, farWide, nearWide], 0.2);
  check('chạy ra khỏi vệt sáng thì hết chậm ngay', !farWide.isSlowed && !farWide.isMobilityLocked);
  farWide.position.set(lateral, 0, -(TC.length - 2));
  runTy(ty, world, TC.chargeTime);
  check(`tia toả rộng ở xa: trúng mục tiêu lệch ${lateral.toFixed(1)}m`, farWide.health.current === CHAMPION.maxHp - TC.damage);
  check('ở gần tia còn hẹp: lệch cùng khoảng thì trượt', nearWide.health.current === CHAMPION.maxHp);
}

console.log('\n[Bạo Quân] C - bị khống chế lúc nạp thì huỷ tia');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -10);
  ty.castSkill('C', new THREE.Vector3(0, 0, -30), null, world, null);
  runTy(ty, world, 0.3);
  ty.applyStun(0.5);
  check('tia bị huỷ', ty.sun === null);
  runTy(ty, world, 1.5);
  check('không gây sát thương', foe.health.current === CHAMPION.maxHp);
}

console.log('\n[Bạo Quân] C trong Thánh Vực: không bị ngắt, sát thương tăng');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -12);
  ty.castSkill('X', null, null, world, null);
  runTy(ty, world, 0.25);
  check('tung được C trong vòng', ty.castSkill('C', new THREE.Vector3(0, 0, -30), null, world, null));
  runTy(ty, world, 0.3);
  ty.applyStun(1.0);
  check('choáng không ngắt được tia', ty.sun !== null && !ty.status.isStunned);
  runTy(ty, world, TC.chargeTime);
  const dmg = Math.round(TC.damage * (1 + TX.damageBonus));
  check(`tia gây -${dmg}`, foe.health.current === CHAMPION.maxHp - dmg, `(hp: ${foe.health.current})`);
}

console.log('\n[Bạo Quân] X - Thánh Vực giam tướng địch trong vòng');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const outside = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -(TX.radius - 4));
  outside.position.set(0, 0, TX.radius + 10);
  ty.castSkill('X', null, null, world, null);
  // Địch cố chạy ra khỏi vòng (về -Z) trong 2 giây
  const dt = 1 / 60;
  for (let t = 0; t < 2; t += dt) {
    foe.applyMovement(new THREE.Vector3(0, 0, -1), true, true, dt);
    outside.applyMovement(new THREE.Vector3(0, 0, 1), true, true, dt);
    foe.update(dt, null, world, null);
    outside.update(dt, null, world, null);
    ty.update(dt, null, world, null);
    world.update(dt);
  }
  const d = Math.hypot(foe.position.x, foe.position.z);
  check('địch trong vòng không chạy ra được', d <= TX.radius + 1e-6, `(cách tâm: ${d.toFixed(2)})`);
  check('địch ngoài vòng không bị giam', !ty.sanctuary.trapped.has(outside) && outside.position.z > TX.radius + 10);
  check('địch bị giam: khoá chiêu di chuyển', foe.isMobilityLocked);

  foe.dash(new THREE.Vector3(0, 0, -1), null);
  check('lướt (Q) không có tác dụng', !foe.isDashing);
  const before = foe.position.clone();
  check('vẫn dùng được chiêu', foe.castSkillZ(new THREE.Vector3(0, 0, -40), null, world, null));
  check('nhảy bổ thành nhảy tại chỗ', foe.leapTargetPos.distanceTo(before.setY(0)) < 1e-6);

  for (let t = 0; t < TX.duration; t += dt) { foe.update(dt, null, world, null); ty.update(dt, null, world, null); world.update(dt); }
  check('hết Thánh Vực thì được thả', ty.sanctuary === null && !foe.isMobilityLocked);
}

console.log('\n[Bạo Quân] X - Pháp Sư bị giam thì không giật lùi được');
{
  const { scene, world, ty } = tyrantArena();
  const mage = world.add(new EraserMage(scene, { team: 'red' }));
  mage.position.set(0, 0, -6);
  ty.castSkill('X', null, null, world, null);
  ty.update(1 / 60, null, world, null);
  mage.castSkill('Z', new THREE.Vector3(0, 0, 0), null, world, null);
  for (let i = 0; i < 20; i++) { mage.update(1 / 60, null, world, null); ty.update(1 / 60, null, world, null); }
  check('Pháp Sư đứng yên tại chỗ', Math.abs(mage.position.z + 6) < 0.05, `(z: ${mage.position.z.toFixed(2)})`);
}

console.log('\n[Bạo Quân] Nội tại Hào Quang');
{
  const { scene, world, ty } = tyrantArena();
  const P = TYRANT_SKILLS.PASSIVE;
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -3);
  ty.faceTowards(foe.position);
  ty.attackCooldown = 0;
  ty.punch(null, world);
  runTy(ty, world, 0.5);
  check('đâm trúng không tích hào quang', ty.radiance === 0);

  // Giữ chuột tụ sáng (không cần đánh trúng ai)
  ty.setGathering(true);
  check('đang tụ sáng', ty.isGathering);
  const z0 = ty.position.z;
  ty.applyMovement(new THREE.Vector3(0, 0, 1), true, true, 1);
  check('đang tụ thì đứng yên', ty.position.z === z0);
  runTy(ty, world, P.secondsPerLevel * (P.maxLevel - 1) + 0.1);
  check(`giữ ${(P.secondsPerLevel * (P.maxLevel - 1)).toFixed(1)}s: bậc ${P.maxLevel - 1}, chưa siêu buff`, ty.radianceLevel === P.maxLevel - 1 && !ty.isEmpowered, `(bậc: ${ty.radiance.toFixed(2)})`);
  check('tia C thường', ty.beamDamage() === TC.damage);
  runTy(ty, world, P.secondsPerLevel);
  check(`giữ đủ ${(P.secondsPerLevel * P.maxLevel).toFixed(1)}s: bậc ${P.maxLevel}, siêu buff`, ty.isEmpowered && ty.radianceLevel === P.maxLevel);
  ty.setGathering(false);
  check(`tia C x${P.ultMultiplier}`, ty.beamDamage() === Math.round(TC.damage * P.ultMultiplier));
  check('người phát sáng', ty.aura && ty.glowMats.length === 4);
  ty.update(1 / 60, null, world, null);
  check('quầng sáng hiện', ty.aura.visible && ty.glowMats[1].emissiveIntensity > 0.5);

  // Bắn tia siêu buff: dùng hết hào quang
  const target = world.add(new RobloxCharacter(scene, { team: 'red' }));
  target.position.set(0, 0, -15);
  foe.position.set(10, 0, 0); // dời ra khỏi đường bắn
  ty.cdC = 0; ty.mana.refill();
  ty.castSkill('C', new THREE.Vector3(0, 0, -30), null, world, null);
  runTy(ty, world, TC.chargeTime + 0.05);
  const ultDmg = Math.round(TC.damage * P.ultMultiplier);
  const tookUlt = CHAMPION.maxHp - target.health.current;
  check(`tia siêu buff gây ${ultDmg} sát thương`, target.isDead || Math.abs(tookUlt - ultDmg) < 1, `(mất: ${tookUlt.toFixed(0)})`);
  check('dùng hết hào quang', ty.radiance === 0 && !ty.isEmpowered);
}
{
  const { scene, world, ty } = tyrantArena();
  const P = TYRANT_SKILLS.PASSIVE;
  ty.radiance = P.maxLevel;
  runTy(ty, world, P.decayDelay - 0.2);
  check('thôi tụ một lúc vẫn giữ hào quang', ty.isEmpowered);
  runTy(ty, world, 1.5);
  check('thôi tụ lâu thì hào quang tắt dần', !ty.isEmpowered && ty.radiance > 0);
  // Trúng đòn: đang tụ thì mất bậc, đã thả chuột thì không
  ty.radiance = 3;
  ty.setGathering(false);
  ty.takeDamage(50, 'basic', null);
  check('không tụ mà trúng đòn: giữ nguyên bậc', ty.radiance === 3);
  ty.setGathering(true);
  ty.takeDamage(50, 'basic', null);
  check(`đang tụ mà trúng đòn: mất ${P.hitLossLevels} bậc`, ty.radiance === 3 - P.hitLossLevels, `(bậc: ${ty.radiance})`);
  ty.setGathering(false);
  ty.applyMovement(new THREE.Vector3(0, 0, 1), true, false, 0.1);
  check('thả chuột thì đi lại được', ty.position.z > 0);

  ty.setGathering(true);
  ty.applyStun(1.0);
  const r0 = ty.radiance;
  runTy(ty, world, 0.5);
  check('bị choáng thì không tụ được', ty.radiance <= r0);
  ty.radiance = 3;
  ty.die(null);
  check('chết thì mất hào quang', ty.radiance === 0);
}

console.log('\n[Hiển thị] Số sát thương bay lên không bị cắt theo máu còn lại');
{
  const { scene, world, ty } = tyrantArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.health.current = 100;
  const shown = [];
  world.onDamage = (t, amount) => shown.push(amount);
  foe.takeDamage(3500, 'ult', ty);
  check('hiện đủ 3500 dù mục tiêu chỉ còn 100 máu', shown[0] === 3500 && foe.isDead, `(hiện: ${shown[0]})`);
}

// ================= TƯỚNG 4: THẠCH GIÁP HỘ VỆ =================
function golemArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const g = world.add(new StoneGolem(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  return { scene, world, g };
}
function runAll(world, units, seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    for (const u of units) u.update(dt, null, world, null);
    world.update(dt);
  }
}
const GZ = GOLEM_SKILLS.Z, GX = GOLEM_SKILLS.X, GC = GOLEM_SKILLS.C;

console.log('\n[Hộ Vệ] Chỉ số');
{
  const { g } = golemArena();
  check(`máu ${GOLEM_STATS.maxHp}`, g.health.max === GOLEM_STATS.maxHp);
  check('chạy chậm hơn tướng thường', g.walkSpeed < CHAMPION.walkSpeed);
}

console.log('\n[Hộ Vệ] Z - Cõng Chạy');
{
  const { scene, world, g } = golemArena();
  check('dùng được Z', g.castSkill('Z', null, null, world, null));
  const z0 = g.position.z;
  g.applyMovement(new THREE.Vector3(0, 0, -1), true, false, 1);
  check(`tăng tốc +${GZ.speedBonus * 100}%`, Math.abs((z0 - g.position.z) - g.runSpeed * (1 + GZ.speedBonus)) < 1e-6);
  check('1v1 không có đồng đội: không cõng ai', g.carried === null);
  runAll(world, [g], GZ.duration + 0.1);
  const z1 = g.position.z;
  g.applyMovement(new THREE.Vector3(0, 0, -1), true, false, 1);
  check('hết thời gian thì về tốc độ thường', Math.abs((z1 - g.position.z) - g.runSpeed) < 1e-6);
}
{
  const { scene, world, g } = golemArena();
  const ally = world.add(new RobloxCharacter(scene, { team: 'blue' }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  ally.position.set(2, 0, 0);
  foe.position.set(-2, 0, 0);
  g.castSkill('Z', null, null, world, null);
  check('cõng đồng đội đứng gần', g.carried === ally && ally.carriedBy === g);
  check('không cõng kẻ địch', foe.carriedBy === null);
  for (let i = 0; i < 60; i++) {
    g.applyMovement(new THREE.Vector3(0, 0, -1), true, false, 1 / 60);
    runAll(world, [g, ally], 1 / 60);
  }
  check('đồng đội đi theo trên lưng', horizontalDistance(ally.position, g.position) < 1.5 && ally.position.y > 2, `(cách: ${horizontalDistance(ally.position, g.position).toFixed(2)}, cao: ${ally.position.y.toFixed(1)})`);
  runAll(world, [g, ally], GZ.duration);
  check('hết Z thì thả đồng đội xuống', g.carried === null && ally.carriedBy === null && ally.position.y === 0);
}

console.log('\n[Hộ Vệ] Z - Bắt cóc đối thủ về trụ rồi hoá đá');
{
  const { scene, world, g } = golemArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -3);
  g.castSkill('Z', null, null, world, null);
  check('không có đồng đội: bắt cóc đối thủ', g.carried === foe && foe.carriedBy === g);
  check('đối thủ trên lưng không làm gì được', !foe.canAct && !foe.canCast('X'));
  const fz = foe.position.z;
  foe.applyMovement(new THREE.Vector3(0, 0, -1), true, true, 1);
  check('đối thủ không tự chạy được', foe.position.z === fz);
  check('trụ & lính phe Hộ Vệ ưu tiên đánh con tin', foe.aggroUntil > world.time);
  for (let i = 0; i < 60; i++) {
    g.applyMovement(new THREE.Vector3(0, 0, 1), true, false, 1 / 60);
    runAll(world, [g, foe], 1 / 60);
  }
  check('con tin bị khiêng theo', horizontalDistance(foe.position, g.position) < 1.5 && foe.position.y > 2);
  check('hoá đá khi đang cõng', g.castSkill('C', null, null, world, null));
  check('con tin bị quăng xuống trước mặt', g.carried === null && foe.carriedBy === null && foe.position.y === 0);
  check('con tin hoá đá cùng Hộ Vệ', foe.status.isStunned && g.status.isStunned);
  check('trụ vẫn ưu tiên bắn tượng đá', foe.aggroUntil >= world.time + GC.duration - 1e-6);
}
{
  // Trụ phe Hộ Vệ: có lính địch lẫn con tin trong tầm -> bắn con tin
  const { scene, world, g } = golemArena();
  const tower = world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, 0)));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(2, 0, 4)));
  g.position.set(0, 0, 6);
  foe.position.set(0, 0, 8);
  check('bình thường trụ bắn lính trước', tower.pickTarget(world)?.isMinion);
  g.castSkill('Z', null, null, world, null);
  check('bắt cóc xong thì trụ chuyển sang bắn con tin', tower.pickTarget(world) === foe);
}
{
  // Có cả đồng đội lẫn đối thủ: ưu tiên cõng đồng đội
  const { scene, world, g } = golemArena();
  const ally = world.add(new RobloxCharacter(scene, { team: 'blue' }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  ally.position.set(3, 0, 0);
  foe.position.set(-1.5, 0, 0);
  g.castSkill('Z', null, null, world, null);
  check('ưu tiên cõng đồng đội dù đối thủ đứng gần hơn', g.carried === ally && foe.carriedBy === null);
  check('đồng đội trên lưng vẫn ra đòn được', ally.canAct);
}
{
  // Bạo Quân trong Thánh Vực: không bắt cóc được
  const { scene, world, g } = golemArena();
  const ty = world.add(new SunTyrant(scene, { team: 'red' }));
  ty.position.set(0, 0, -3);
  ty.castSkill('X', null, null, world, null);
  g.castSkill('Z', null, null, world, null);
  check('Bạo Quân trong Thánh Vực miễn bị bắt cóc', g.carried === null);
}
{
  // Hộ Vệ chết thì con tin rơi xuống
  const { scene, world, g } = golemArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -3);
  g.castSkill('Z', null, null, world, null);
  g.takeDamage(99999, 'basic', null);
  check('Hộ Vệ chết thì thả con tin', foe.carriedBy === null && foe.canAct && foe.position.y === 0);
}

console.log('\n[Hộ Vệ] Z ở sảnh - cõng hình nhân tập');
{
  const { scene, world, g } = golemArena();
  const dummy = world.add(new TrainingDummy(scene, new THREE.Vector3(0, 0, -3), 'red'));
  g.castSkill('Z', null, null, world, null);
  check('cõng được hình nhân', g.carried === dummy && dummy.carriedBy === g);
  const dt = 1 / 60;
  let maxY = 0, minY = 99;
  for (let t = 0; t < 1.5; t += dt) {
    g.applyMovement(new THREE.Vector3(1, 0, 0), true, false, dt);
    g.update(dt, null, world, null);
    dummy.update(dt, g);
    world.update(dt);
    if (t > 0.1) { maxY = Math.max(maxY, dummy.position.y); minY = Math.min(minY, dummy.position.y); }
  }
  check('hình nhân nằm yên trên lưng (không rơi, không giật)', minY > 2.5 && maxY - minY < 0.01, `(y: ${minY.toFixed(2)}..${maxY.toFixed(2)})`);
  check('hình nhân đi theo Hộ Vệ', horizontalDistance(dummy.position, g.position) < 1.5);
  check('hình nhân trên lưng không đánh trả', g.health.current === GOLEM_STATS.maxHp);
  for (let t = 0; t < GZ.duration; t += dt) { g.update(dt, null, world, null); dummy.update(dt, g); }
  check('hết Z thì quăng hình nhân xuống đất', dummy.carriedBy === null && dummy.position.y === 0);
}

console.log('\n[Hộ Vệ] X - Pháo Thạch lăn ra rồi thành tường đá');
{
  const { scene, world, g } = golemArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -6);
  check('tung được X', g.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null));
  check('lăn ra 3 viên', g.boulders.length === 3);
  runAll(world, [g], 0.4);
  check(`trúng 1 lần dù 3 viên -${GX.damage}`, foe.health.current === CHAMPION.maxHp - GX.damage, `(hp: ${foe.health.current})`);
  check('trúng thì được VẬT (ô X sẵn sàng)', g.slapTimer > 0 && g.getCooldown('X') === 0 && g.canCast('X'));
  const mid = g.boulders.find(b => Math.abs(b.dir.x) < 0.01);
  check('trúng rồi đá vẫn lăn xuyên qua', mid.phase === 'roll' && mid.holder.position.z < -6);
  runAll(world, [g], 1.0);
  check('không cuộn về: 3 viên đều thành tường', g.boulders.length === 3 && g.boulders.every(b => b.phase === 'wall') && world.obstacles.length === 3);
  check('tường dựng SAU LƯNG mục tiêu (phía xa Hộ Vệ)', mid.holder.position.z < foe.position.z - 3, `(đá z ${mid.holder.position.z.toFixed(1)}, địch z ${foe.position.z.toFixed(1)})`);
  // Khe giữa 2 tảng đá cạnh nhau hẹp hơn thân tướng -> không lách qua được
  const walls = [...world.obstacles].sort((a, b) => a.x - b.x);
  const gap = Math.hypot(walls[1].x - walls[0].x, walls[1].z - walls[0].z) - 2 * GX.wallRadius;
  check('khe giữa các tảng đá hẹp hơn thân tướng', gap < 2 * CHAMPION.hitRadius, `(khe ${gap.toFixed(2)}m)`);
  check('không trúng thêm lần nào', foe.health.current === CHAMPION.maxHp - GX.damage);
  runAll(world, [g], GX.wallDuration);
  check(`sau ${GX.wallDuration}s tường đá biến mất`, g.boulders.length === 0 && world.obstacles.length === 0);
}
{
  // Tường đá chặn đường cả 2 phe (đứng dưới đất); đang bay qua thì không chặn
  const { scene, world, g } = golemArena();
  g.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null);
  runAll(world, [g], 1.0);
  const mid = g.boulders.find(b => Math.abs(b.dir.x) < 0.01).holder.position.clone();
  check(`viên giữa dừng ở hết tầm ${GX.range}m`, Math.abs(mid.z + GX.range + 1.6) < 1);
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(mid.x, 0, mid.z - 4);
  const dt = 1 / 60;
  for (let t = 0; t < 1.5; t += dt) {
    foe.applyMovement(new THREE.Vector3(0, 0, 1), true, false, dt); // chạy thẳng vào đá
    foe.update(dt, null, world, null);
    world.update(dt);
    world.resolveCollisions();
  }
  check('kẻ địch không xuyên qua được tường đá', foe.position.z < mid.z, `(z ${foe.position.z.toFixed(1)}, đá ${mid.z.toFixed(1)})`);
  // Hộ Vệ cũng bị chặn
  g.position.set(mid.x, 0, mid.z + 4);
  for (let t = 0; t < 1.5; t += dt) {
    g.applyMovement(new THREE.Vector3(0, 0, -1), true, false, dt);
    g.update(dt, null, world, null);
    world.update(dt);
    world.resolveCollisions();
  }
  check('Hộ Vệ cũng bị tường đá chặn', g.position.z > mid.z);
  // Đang ở trên cao (nhảy / bị hất) thì không bị chặn
  const flier = world.add(new RobloxCharacter(scene, { team: 'red' }));
  flier.position.set(mid.x + 0.3, 3, mid.z);
  world.resolveCollisions();
  check('đang ở trên cao thì bay qua được', Math.abs(flier.position.x - (mid.x + 0.3)) < 1e-9);
  check('đá đã dừng không còn là đòn né được', g.dodgeHazards().length === 0);
}
{
  const { scene, world, g } = golemArena();
  const left = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const a = GX.spread;
  left.position.set(-Math.sin(a) * 8, 0, -Math.cos(a) * 8);
  g.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null);
  runAll(world, [g], 0.6);
  check('viên lệch bên trúng mục tiêu lệch góc', left.health.current < CHAMPION.maxHp);
}

console.log('\n[Hộ Vệ] X lần 2 - VẬT quật ra sau lưng');
{
  const { scene, world, g } = golemArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const minion = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -2.5)));
  const behind = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(1.5, 0, -4);
  behind.position.set(0, 0, 8);
  g.slapTimer = GX.slapWindow;
  const mana = g.mana.current;
  check('vật được', g.castSkill('X', new THREE.Vector3(0, 0, -10), null, world, null));
  check('vật không tốn năng lượng, dùng hết lượt', g.mana.current === mana && g.slapTimer === 0);
  check(`túm tướng (ưu tiên hơn lính đứng gần hơn) -${GX.slapDamage}`, foe.health.current === CHAMPION.maxHp - GX.slapDamage && minion.health.current === minion.health.max);
  check('chỉ túm 1 mục tiêu, sau lưng không sao', behind.health.current === CHAMPION.maxHp);
  check('đang bay thì bị khống chế', !foe.canAct);
  runAll(world, [g, foe], GX.throwTime + 0.02);
  check(`bị quật ra sau lưng Hộ Vệ ~${GX.throwDistance}m`, Math.abs(foe.position.z - GX.throwDistance) < 0.3 && foe.position.y === 0, `(z: ${foe.position.z.toFixed(2)})`);
  check(`tiếp đất còn choáng ~${GX.throwStun}s`, foe.status.isStunned);
  runAll(world, [g, foe], GX.throwStun + 0.05);
  check('hết choáng thì hành động được', foe.canAct);
  check('Hộ Vệ không bị trói, đi lại được', g.canAct);
}
{
  const { world, g } = golemArena();
  g.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null);
  runAll(world, [g], 2.0);
  check('trượt thì không được vật', g.slapTimer === 0 && g.getCooldown('X') > 0);
}

console.log('\n[Hộ Vệ] C - Hoá Đá');
{
  const { scene, world, g } = golemArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const far = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const minion = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(3, 0, 3)));
  foe.position.set(0, 0, -6);
  far.position.set(0, 0, -(GC.radius + 6));
  check('tung được C', g.castSkill('C', null, null, world, null));
  check(`kẻ địch trong vùng -${GC.damage}`, foe.health.current === CHAMPION.maxHp - GC.damage);
  check('kẻ địch bị hoá đá', foe.status.isStunned);
  check('bản thân cũng hoá đá', g.status.isStunned && !g.canAct);
  check('lính trong vùng cũng hoá đá', minion.status.isStunned);
  check('ngoài vùng không sao', far.health.current === CHAMPION.maxHp && !far.status.isStunned);
  check('có vỏ đá bọc', g.shells.length === 3);
  foe.takeDamage(500, 'basic', null);
  check('hoá đá vẫn nhận sát thương', foe.health.current === CHAMPION.maxHp - GC.damage - 500);
  runAll(world, [g, foe], GC.duration + 0.1);
  check('hết 3 giây thì tan đá', !foe.status.isStunned && g.canAct && g.shells.length === 0);
}

// ================= TƯỚNG 5: PHONG LINH TIỄN NỮ =================
function archerArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const ar = world.add(new WindArcher(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  return { scene, world, ar };
}
// Bắn 1 phát về phía -Z và chờ tên bay tới
function shoot(ar, world, units = [], wait = 0.4) {
  ar.facingAngle = Math.PI; // nhìn về -Z
  ar.attackCooldown = 0;
  const ok = ar.punch(null, world);
  runAll(world, [ar, ...units], wait);
  return ok;
}
const AZ = ARCHER_SKILLS.Z, AX = ARCHER_SKILLS.X, AC = ARCHER_SKILLS.C, AM = ARCHER_SKILLS.M1, AP = ARCHER_SKILLS.PASSIVE;

console.log('\n[Tiễn Nữ] Chỉ số');
{
  const { ar } = archerArena();
  check(`máu ${ARCHER_STATS.maxHp}, năng lượng ${ARCHER_STATS.maxMana}`, ar.health.max === ARCHER_STATS.maxHp && ar.mana.max === ARCHER_STATS.maxMana);
  check('hồi chiêu mọi chiêu ≤ 8s', ['Z', 'X', 'C'].every(k => ARCHER_SKILLS[k].cooldown <= 8));
  // 12 -> 11m: bằng Pháp Sư để Pháp Sư không bị khắc chế cứng (bắn xa hơn lại đau hơn)
  check('tầm bắn không vượt Pháp Sư', AM.range <= MAGE_SKILLS.M1.range);
}

console.log('\n[Tiễn Nữ] Bắn tên + nội tại Tên Cắm');
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -10);
  check('bắn được', shoot(ar, world));
  check(`trúng tướng ở 10m -${AM.damage}`, foe.health.current === CHAMPION.maxHp - AM.damage, `(hp: ${foe.health.current})`);
  check('cắm 1 mũi tên', ar.marksOn(foe) === 1 && ar.totalMarks === 1);
  const arrowsOnBody = foe.group.children.length;
  for (let i = 0; i < 8; i++) shoot(ar, world);
  check(`tối đa ${AP.maxArrows} mũi`, ar.marksOn(foe) === AP.maxArrows);
  check('mũi tên hiện trên người đối thủ', foe.group.children.length === arrowsOnBody + AP.maxArrows - 1);
  runAll(world, [ar], AP.duration + 0.1);
  check(`ngừng bắn ${AP.duration}s thì tên rơi hết`, ar.marksOn(foe) === 0 && foe.group.children.length === arrowsOnBody - 1);
}
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -(AM.range + 3));
  shoot(ar, world, [], 0.6);
  check('ngoài tầm thì trượt', foe.health.current === CHAMPION.maxHp);
}
{
  const { scene, world, ar } = archerArena();
  const m = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -6)));
  shoot(ar, world);
  check('bắn lính: trúng nhưng không cắm tên', m.health.current < m.health.max && ar.totalMarks === 0);
}
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -8);
  shoot(ar, world);
  foe.takeDamage(99999, 'basic', null);
  runAll(world, [ar], 0.1);
  check('đối thủ chết thì mất tên cắm', ar.totalMarks === 0);
}

console.log('\n[Tiễn Nữ] Z - Phong Tiễn Trận');
{
  const { world, ar } = archerArena();
  const base = ar.attackInterval;
  check('dùng được Z', ar.castSkill('Z', null, null, world, null));
  check(`trong vùng +${AZ.attackSpeedBonus * 100}% tốc đánh`, Math.abs(ar.attackInterval - base / (1 + AZ.attackSpeedBonus)) < 1e-9);
  check(`trong vùng +${AZ.damageBonus * 100}% sát thương`, Math.abs(ar.damageMultiplier - (1 + AZ.damageBonus)) < 1e-9);
  ar.position.set(AZ.radius + 2, 0, 0);
  check('ra khỏi vùng thì mất buff', ar.attackInterval === base && ar.damageMultiplier === 1);
  ar.position.set(0, 0, 0);
  runAll(world, [ar], AZ.duration + 0.1);
  check(`hết ${AZ.duration}s thì vùng tan`, ar.zone === null && ar.damageMultiplier === 1);
}
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -8);
  ar.castSkill('Z', null, null, world, null);
  ar.castPoseTimer = 0;
  shoot(ar, world);
  check('bắn trong vùng gây thêm sát thương', foe.health.current === CHAMPION.maxHp - Math.round(AM.damage * (1 + AZ.damageBonus)), `(hp: ${foe.health.current})`);
  check('nhịp bắn trong vùng nhanh hơn', Math.abs(ar.attackInterval - AM.interval / (1 + AZ.attackSpeedBonus)) < 1e-9);
}

console.log('\n[Tiễn Nữ] X - Câu Hồn Tiễn');
{
  const { world, ar } = archerArena();
  const mana = ar.mana.current;
  check('chưa có tên cắm thì không dùng được', !ar.canCast('X') && !ar.castSkill('X', null, null, world, null) && ar.mana.current === mana);
  check('ô X báo bị khoá', ar.isSkillBlocked('X'));
}
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -11);
  for (let i = 0; i < 4; i++) shoot(ar, world);
  const hp = foe.health.current;
  check('có tên thì dùng được X', ar.canCast('X'));
  ar.castSkill('X', null, null, world, null);
  check(`4 mũi: -${AX.damagePerArrow * 4}`, foe.health.current === hp - AX.damagePerArrow * 4, `(mất: ${hp - foe.health.current})`);
  check('kéo không gây choáng', foe.status.isPulled && !foe.status.isStunned);
  check('giật xong hết tên', ar.totalMarks === 0);
  runAll(world, [ar, foe], 0.4);
  check(`bị kéo ${AX.pullPerArrow * 4}m về phía Tiễn Nữ`, Math.abs(foe.position.z - (-11 + AX.pullPerArrow * 4)) < 0.05, `(z: ${foe.position.z.toFixed(2)})`);
  check(`bị làm chậm ${AX.slow * 100}%`, foe.isSlowed && Math.abs(foe.slowFactor - (1 - AX.slow)) < 1e-9);
  const z0 = foe.position.z;
  foe.applyMovement(new THREE.Vector3(0, 0, -1), true, false, 0.5);
  check('chạy chậm hơn bình thường', Math.abs((z0 - foe.position.z) - foe.runSpeed * 0.5 * (1 - AX.slow)) < 1e-6);
  runAll(world, [ar, foe], AX.slowDuration);
  check('hết làm chậm', !foe.isSlowed && foe.slowFactor === 1);
}
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -4);
  for (let i = 0; i < 6; i++) shoot(ar, world);
  ar.castSkill('X', null, null, world, null);
  runAll(world, [ar, foe], 0.4);
  check(`không kéo gần hơn ${AX.minDistance}m`, Math.abs(horizontalDistance(foe.position, ar.position) - AX.minDistance) < 0.1, `(cách: ${horizontalDistance(foe.position, ar.position).toFixed(2)})`);
}
{
  const { scene, world, ar } = archerArena();
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -10);
  shoot(ar, world);
  foe.position.set(0, 0, -(AX.range + 5));
  check('đối thủ chạy ra ngoài tầm giật thì không dùng được X', !ar.canCast('X'));
}
{
  // Bạo Quân trong Thánh Vực: miễn kéo & làm chậm, vẫn mất máu
  const { scene, world, ar } = archerArena();
  const ty = world.add(new SunTyrant(scene, { team: 'red' }));
  ty.position.set(0, 0, -10);
  for (let i = 0; i < 3; i++) shoot(ar, world);
  ty.castSkill('X', null, null, world, null);
  const hp = ty.health.current;
  ar.castSkill('X', null, null, world, null);
  check('Bạo Quân trong Thánh Vực không bị kéo / làm chậm', !ty.status.isPulled && !ty.isSlowed);
  check('nhưng vẫn mất máu', ty.health.current < hp);
}
{
  // Sảnh: hình nhân bị cắm tên và kéo được, không bị choáng
  const { scene, world, ar } = archerArena();
  const dummy = world.add(new TrainingDummy(scene, new THREE.Vector3(0, 0, -10), 'red'));
  for (let i = 0; i < 3; i++) { shoot(ar, world); dummy.update(0.01); }
  check('hình nhân bị cắm tên', ar.marksOn(dummy) === 3);
  ar.castSkill('X', null, null, world, null);
  check('hình nhân bị kéo, không choáng', dummy.isBeingPulled && !dummy.isStunned);
  for (let i = 0; i < 30; i++) dummy.update(1 / 60);
  check(`hình nhân bị kéo ${AX.pullPerArrow * 3}m`, Math.abs(dummy.position.z - (-10 + AX.pullPerArrow * 3)) < 0.05, `(z: ${dummy.position.z.toFixed(2)})`);
}

console.log('\n[Tiễn Nữ] C - Lùi Bước Tiễn Vũ');
{
  const { scene, world, ar } = archerArena();
  const front = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const behind = world.add(new RobloxCharacter(scene, { team: 'red' }));
  const side = world.add(new RobloxCharacter(scene, { team: 'red' }));
  front.position.set(0, 0, -3);   // đang áp sát Tiễn Nữ
  behind.position.set(0, 0, 12);  // sau lưng chỗ sẽ lùi tới
  side.position.set(AC.rainWidth, 0, -3);
  check('tung được C', ar.castSkill('C', new THREE.Vector3(0, 0, -10), null, world, null));
  check(`tốc biến lùi ${AC.blinkDistance}m`, Math.abs(ar.position.z - AC.blinkDistance) < 1e-6, `(z: ${ar.position.z})`);
  runAll(world, [ar], AC.firstWaveDelay + AC.waveInterval * (AC.waves - 1) + 0.1);
  check(`kẻ áp sát dính đủ ${AC.waves} đợt (-${AC.damagePerWave * AC.waves})`, front.health.current === CHAMPION.maxHp - AC.damagePerWave * AC.waves, `(hp: ${front.health.current})`);
  check(`mỗi đợt cắm thêm tên (${AC.waves} mũi)`, ar.marksOn(front) === AC.waves * AC.arrowsPerWave);
  check('sau lưng / ngoài bề rộng không trúng', behind.health.current === CHAMPION.maxHp && side.health.current === CHAMPION.maxHp);
  check('nối được X ngay sau C', ar.canCast('X'));
}
{
  const { scene, world, ar } = archerArena();
  ar.lockMobility(1);
  ar.castSkill('C', new THREE.Vector3(0, 0, -10), null, world, null);
  check('bị giam: không lùi được (mưa tên vẫn rơi)', ar.position.z === 0 && ar.rains.length === 1);
}

console.log('\n[Tiễn Nữ] Làm chậm dùng chung');
{
  const { scene, world } = archerArena();
  const u = world.add(new RobloxCharacter(scene, { team: 'red' }));
  u.applySlow(0.2, 2);
  u.applySlow(0.5, 0.5);
  check('làm chậm mạnh hơn thì ghi đè', u.slowRatio === 0.5 && u.slowTimer === 2);
  u.takeDamage(99999, 'basic', null);
  check('chết thì hết làm chậm', !u.isSlowed);
}

console.log('\n[Trận] Bot Tiễn Nữ');
{
  // Bị áp sát: lùi ra sau bằng C
  const { scene, world, blue } = arena();
  const red = world.add(new WindArcher(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  bot.engaged = true; bot.reactTimer = 0; bot.thinkTimer = 0; bot.skillGap = 0; // đã đang giao tranh
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -4);
  const p = new ProjectileManager(new THREE.Scene());
  let usedC = false, maxDist = 0;
  tick(world, [blue, red], p, 1.5, (dt) => {
    bot.update(dt, null);
    if (red.cdC > 0) usedC = true;
    maxDist = Math.max(maxDist, horizontalDistance(red.position, blue.position));
  });
  check('bot Tiễn Nữ bị áp sát thì lùi bằng C', usedC && maxDist > 9, `(xa nhất: ${maxDist.toFixed(1)}m)`);
}
{
  // Giữ khoảng cách, bắn, cắm vùng gió, giật tên
  const { scene, world, blue } = arena();
  const red = world.add(new WindArcher(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -11);
  const p = new ProjectileManager(new THREE.Scene());
  let usedZ = false, usedX = false, minDist = Infinity;
  tick(world, [blue, red], p, 6, (dt) => {
    bot.update(dt, null);
    if (red.cdZ > 0) usedZ = true;
    if (red.cdX > 0) usedX = true;
    // Chỉ đo trước khi giật tên (X kéo người chơi lại gần là đúng ý đồ)
    if (!usedX) minDist = Math.min(minDist, horizontalDistance(red.position, blue.position));
  });
  check('bot Tiễn Nữ gây sát thương', blue.health.current < CHAMPION.maxHp - 1000, `(hp: ${blue.health.current.toFixed(0)})`);
  check('bot dùng Phong Tiễn Trận', usedZ);
  check('bot giật tên bằng X', usedX);
  check('bot giữ khoảng cách (không áp sát)', minDist > 6, `(gần nhất: ${minDist.toFixed(1)}m)`);
  check('bot Tiễn Nữ nhận là tướng đánh xa', bot.isRanged && !new BotController(blue, world).isRanged);
}
{
  const { BOT_CHAMPION_POOL } = await import('./src/skillConfig.js');
  check('bot chọn ngẫu nhiên cả 8 tướng', ['brawler', 'mage', 'tyrant', 'golem', 'archer', 'vampire', 'beast', 'flame'].every(id => BOT_CHAMPION_POOL.includes(id)));
}

// ================= TƯỚNG 6: HẤP HUYẾT MA QUÂN =================
function vampArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const vp = world.add(new BloodVampire(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -50) }));
  vp.position.set(0, 0, 0);
  return { scene, world, vp, foe };
}
const runVamp = (world, units, seconds, each = null) => {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    for (const u of units) u.update(dt, null, world, null);
    if (each) each(dt);
    world.update(dt);
  }
};

console.log('\n[Ma Quân] Chỉ số');
{
  const { vp } = vampArena();
  check(`máu ${VAMPIRE_STATS.maxHp}`, vp.health.max === 1700);
  // C 10s: ngoại lệ quy tắc 8s (người dùng chọn để giảm sức mạnh, như Thánh Vực của Bạo Quân)
  check('Z, X hồi ≤ 8s; C ≤ 10s', ['Z', 'X'].every(k => VAMPIRE_SKILLS[k].cooldown <= 8) && VAMPIRE_SKILLS.C.cooldown <= 10);
}

console.log('\n[Ma Quân] Z - Huyết Ảnh Phệ: tốc biến, cắn, hút máu');
{
  const { world, vp, foe } = vampArena();
  foe.position.set(0, 0, -8);
  vp.health.current = 1000;
  const healed = [];
  vp.onHeal = (a) => healed.push(a);
  const ok = vp.castSkill('Z', foe.position.clone(), null, world, null);
  check('tung được', ok);
  check(`cắn ${VAMPIRE_SKILLS.Z.damage} sát thương`, foe.health.current === CHAMPION.maxHp - VAMPIRE_SKILLS.Z.damage, `(hp: ${foe.health.current})`);
  const heal1 = Math.round(VAMPIRE_SKILLS.Z.damage * VAMPIRE_SKILLS.Z.healRatio);
  check(`hồi ${heal1} máu (${VAMPIRE_SKILLS.Z.healRatio * 100}% lượng đã cắn)`, vp.health.current === 1000 + heal1 && healed[0] === heal1, `(hp: ${vp.health.current})`);
  check('tốc biến tới sát con mồi', horizontalDistance(vp.position, foe.position) < 2.5, `(cách ${horizontalDistance(vp.position, foe.position).toFixed(2)}m)`);
  check('+1 tầng Huyết Khát', vp.bloodStacks === 1);
  check('ngoài Huyết Cuồng chỉ gặm 1 lần', !vp.latch);
}
{
  // Cắn hụt: vẫn tốc biến tới điểm ngắm (giới hạn tầm)
  const { world, vp } = vampArena();
  vp.castSkill('Z', new THREE.Vector3(0, 0, -30), null, world, null);
  check(`không có ai: tốc biến tối đa ${VAMPIRE_SKILLS.Z.range}m`, Math.abs(vp.position.z + VAMPIRE_SKILLS.Z.range) < 0.01, `(z: ${vp.position.z.toFixed(2)})`);
  check('không hồi máu, không lên tầng', vp.bloodStacks === 0);
}
{
  // Mục tiêu ít máu: chỉ hồi đúng phần máu cắn được
  const { world, vp, foe } = vampArena();
  foe.position.set(0, 0, -6);
  foe.health.current = 100;
  vp.health.current = 1000;
  vp.castSkill('Z', foe.position.clone(), null, world, null);
  check('kết liễu, chỉ hồi theo 100 máu cắn được', foe.isDead && vp.health.current === 1000 + Math.round(100 * VAMPIRE_SKILLS.Z.healRatio), `(hp: ${vp.health.current})`);
}

console.log('\n[Ma Quân] X - Nhiếp Hồn Huyết Đồng + Huyết Cuồng');
{
  const { world, vp, foe } = vampArena();
  foe.position.set(0, 0, -4);
  vp.castSkill('X', null, null, world, null);
  check('choáng kẻ địch quanh người', foe.status.isStunned);
  check(`gây ${VAMPIRE_SKILLS.X.damage} sát thương`, foe.health.current === CHAMPION.maxHp - VAMPIRE_SKILLS.X.damage);
  check('vào Huyết Cuồng, X thành tốc biến 3 lần', vp.inFrenzy && vp.isRecast('X') && vp.blinkCharges === 3);
  check('X đã vào hồi chiêu gốc', vp.cdX === VAMPIRE_SKILLS.X.cooldown);

  // Z trong Huyết Cuồng: gặm frenzyBites lần, mỗi lần đều hồi máu
  runVamp(world, [vp], 0.25); // hết tư thế niệm X
  vp.health.current = 500;
  const hp0 = foe.health.current;
  vp.castSkill('Z', foe.position.clone(), null, world, null);
  runVamp(world, [vp, foe], 1.0);
  const bites = (hp0 - foe.health.current);
  // Tầng Huyết Khát tăng dần: 350 · 375 (+7%) · 399 (+14%)
  const expect = [...Array(VAMPIRE_SKILLS.Z.frenzyBites).keys()].reduce((s, i) => s + Math.round(VAMPIRE_SKILLS.Z.damage * (1 + i * VAMPIRE_SKILLS.PASSIVE.damagePerStack)), 0);
  // (đối thủ tự hồi ~5 máu/giây trong lúc chạy)
  check(`Huyết Cuồng: Z gặm ${VAMPIRE_SKILLS.Z.frenzyBites} lần, càng gặm càng đau (${expect})`, Math.abs(bites - expect) <= 6, `(mất ${bites})`);
  check(`hút máu cả ${VAMPIRE_SKILLS.Z.frenzyBites} lần`, vp.health.current >= 500 + expect * VAMPIRE_SKILLS.Z.healRatio - 3, `(hp: ${vp.health.current.toFixed(0)})`);
  check(`${VAMPIRE_SKILLS.Z.frenzyBites} tầng Huyết Khát`, vp.bloodStacks === VAMPIRE_SKILLS.Z.frenzyBites);
}
{
  // Huyết Ảnh Bộ: tốc biến 3 lần rồi hết
  const { world, vp } = vampArena();
  vp.castSkill('X', null, null, world, null);
  const dt = 1 / 60;
  let blinks = 0;
  for (let i = 0; i < 5; i++) {
    for (let t = 0; t < VAMPIRE_SKILLS.X.blinkGap + 0.05; t += dt) vp.update(dt, null, world, null);
    const z0 = vp.position.z;
    if (vp.castSkill('X', vp.position.clone().add(new THREE.Vector3(0, 0, -20)), null, world, null)) {
      blinks++;
      check(`tốc biến lần ${blinks}: ${VAMPIRE_SKILLS.X.blinkDistance}m`, Math.abs(z0 - vp.position.z - VAMPIRE_SKILLS.X.blinkDistance) < 0.01);
    }
  }
  check(`chỉ tốc biến được ${VAMPIRE_SKILLS.X.blinkCharges} lần`, blinks === VAMPIRE_SKILLS.X.blinkCharges, `(${blinks})`);
  check('hết lượt thì X về hồi chiêu', !vp.isRecast('X') && vp.getCooldown('X') > 0);
}
{
  // Hết Huyết Cuồng: X trở lại hồi chiêu, Z chỉ gặm 1 lần
  const { world, vp, foe } = vampArena();
  vp.castSkill('X', null, null, world, null);
  runVamp(world, [vp], VAMPIRE_SKILLS.X.frenzyDuration + 0.1);
  check('Huyết Cuồng hết sau thời gian', !vp.inFrenzy && !vp.isRecast('X'));
  foe.position.set(0, 0, -6);
  vp.castSkill('Z', foe.position.clone(), null, world, null);
  check('hết Huyết Cuồng: gặm 1 lần', !vp.latch);
}
{
  // Bị choáng giữa lúc gặm: buông con mồi
  const { world, vp, foe } = vampArena();
  foe.position.set(0, 0, -4);
  vp.castSkill('X', null, null, world, null);
  runVamp(world, [vp], 0.25);
  vp.castSkill('Z', foe.position.clone(), null, world, null);
  check('đang bám gặm', !!vp.latch);
  vp.applyStun(1.0, null);
  const hp1 = foe.health.current;
  runVamp(world, [vp, foe], 0.8);
  check('bị choáng thì ngừng gặm', !vp.latch && foe.health.current >= hp1, `(hp ${hp1} -> ${foe.health.current})`);
}

console.log('\n[Ma Quân] C - Huyết Ấn Toả Hồn');
{
  const { world, vp, foe } = vampArena();
  foe.position.set(3, 0, -12);
  check('không ai trong tầm: ô C bị khoá', (() => { foe.position.set(0, 0, -40); const b = vp.isSkillBlocked('C'); foe.position.set(3, 0, -12); return b; })());
  check('ngắm ra chỗ trống xa mục tiêu: không tung', !vp.castSkill('C', new THREE.Vector3(-10, 0, 0), null, world, null) && vp.cdC === 0);
  check('đóng ấn được', vp.castSkill('C', new THREE.Vector3(0, 0, -12), null, world, null) && vp.markTarget === foe);
  check('mục tiêu bị khoá lướt', foe.isMobilityLocked);
  // Đánh thường lên mục tiêu mang ấn: +damageBonus
  foe.position.set(0, 0, -3);
  vp.faceTowards(foe.position);
  const hp0 = foe.health.current;
  vp.punch(null, world);
  check(`đánh thường lên mục tiêu mang ấn +${Math.round(VAMPIRE_SKILLS.C.damageBonus * 100)}%`, hp0 - foe.health.current === Math.round(VAMPIRE_SKILLS.M1.damage * (1 + VAMPIRE_SKILLS.C.damageBonus)), `(mất ${hp0 - foe.health.current})`);
  // Z tự khoá vào mục tiêu mang ấn dù ngắm lệch
  foe.position.set(5, 0, -6);
  vp.cdZ = 0;
  runVamp(world, [vp], 0.25);
  vp.castSkill('Z', new THREE.Vector3(-8, 0, 0), null, world, null);
  check('Z tự khoá vào mục tiêu mang ấn', horizontalDistance(vp.position, foe.position) < 2.5, `(cách ${horizontalDistance(vp.position, foe.position).toFixed(1)}m)`);
  runVamp(world, [vp, foe], VAMPIRE_SKILLS.C.duration + 0.1);
  check('ấn hết hạn', !vp.markTarget && !vp.markFx);
  check('hết ấn thì hết lượt Z miễn hồi chiêu', !vp.hasZCharges);
}
{
  // Bật C xong: Z dùng liền 3 lần không hồi chiêu; lần thứ 4 phải chờ hồi 2s
  const { world, vp, foe } = vampArena();
  foe.position.set(0, 0, -8);
  vp.mana.max = vp.mana.current = 9999;
  vp.castSkill('C', foe.position.clone(), null, world, null);
  check(`sau C: ${VAMPIRE_SKILLS.C.zCharges} lượt Z`, vp.zCharges === VAMPIRE_SKILLS.C.zCharges);
  let casts = 0;
  for (let i = 0; i < 4; i++) {
    runVamp(world, [vp], 0.35);
    vp.cdZ = 0; // hồi chiêu gốc (nếu có) không cản lượt miễn hồi chiêu
    if (i === 3) vp.cdZ = 0;
    if (vp.castSkill('Z', foe.position.clone(), null, world, null)) casts++;
    if (i < 3) check(`lượt Z ${i + 1}: không đặt hồi chiêu`, vp.cdZ === 0);
  }
  check('3 lượt miễn phí rồi về bình thường (lần 4 dùng hồi chiêu gốc)', casts === 4 && vp.zCharges === 0 && vp.cdZ === VAMPIRE_SKILLS.Z.cooldown, `(tung ${casts}, cdZ ${vp.cdZ})`);
  check('hồi chiêu Z bình thường 2s', VAMPIRE_SKILLS.Z.cooldown === 2);
}
{
  // Trong chiêu C: miễn khống chế + bất tử; hết chiêu thì bình thường
  const { world, vp, foe } = vampArena();
  check('năng lượng 1000', vp.mana.max === 1000);
  foe.position.set(0, 0, -8);
  vp.castSkill('C', foe.position.clone(), null, world, null);
  check('đang miễn khống chế', vp.isUnstoppable);
  vp.applyStun(2, null); vp.knockup(20, 1, null); vp.pullTowards(new THREE.Vector3(0, 0, 20), 0.3, 1, null);
  vp.applySlow(0.5, 2); vp.lockMobility(2);
  check('không bị choáng / hất / kéo / chậm / khoá lướt', !vp.isControlled && !vp.isSlowed && !vp.isMobilityLocked);
  vp.takeDamage(99999, 'skill', foe);
  check('bất tử: còn 1 máu', !vp.isDead && vp.health.current === 1, `(hp: ${vp.health.current})`);
  vp.takeDamage(500, 'skill', foe);
  check('đã 1 máu vẫn không chết', !vp.isDead && vp.health.current === 1);
  runVamp(world, [vp], VAMPIRE_SKILLS.C.immuneDuration + 0.1);
  check('hết chiêu: hết miễn khống chế', !vp.isUnstoppable);
  vp.applyStun(1, null);
  check('hết chiêu: bị choáng bình thường', vp.isControlled);
  vp.takeDamage(99999, 'skill', foe);
  check('hết chiêu: chết bình thường', vp.isDead);
}

console.log('\n[Ma Quân] Nội tại Huyết Khát');
{
  const { world, vp } = vampArena();
  for (let i = 0; i < 10; i++) vp.addBloodStack();
  check(`tối đa ${VAMPIRE_SKILLS.PASSIVE.maxStacks} tầng`, vp.bloodStacks === VAMPIRE_SKILLS.PASSIVE.maxStacks);
  check('tăng sát thương mọi đòn', Math.abs(vp.damageMultiplier - (1 + 6 * VAMPIRE_SKILLS.PASSIVE.damagePerStack)) < 1e-9);
  runVamp(world, [vp], VAMPIRE_SKILLS.PASSIVE.duration + 0.1);
  check('không gặm một lúc thì mất hết tầng', vp.bloodStacks === 0);
  vp.addBloodStack();
  vp.takeDamage(99999, 'basic', null);
  check('chết thì mất tầng', vp.bloodStacks === 0);
}

console.log('\n[Trận] Bot Ma Quân');
{
  const { scene, world, blue } = arena();
  const red = world.add(new BloodVampire(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -10);
  const p = new ProjectileManager(new THREE.Scene());
  let usedZ = false, usedX = false, usedC = false, bitTriple = false, minHp = Infinity, kills = 0;
  tick(world, [blue, red], p, 12, (dt) => {
    bot.update(dt, null);
    minHp = Math.min(minHp, blue.isDead ? 0 : blue.health.current);
    if (blue.isDead && blue.respawnTimer > CHAMPION.respawnTime - dt * 1.5) kills++;
    if (red.cdZ > 0 || red.bloodStacks > 0) usedZ = true; // lượt Z sau C không đặt hồi chiêu
    if (red.cdX > 0) usedX = true;
    if (red.cdC > 0) usedC = true;
    if (red.latch) bitTriple = true;
  });
  check('bot Ma Quân gây sát thương', minHp < CHAMPION.maxHp - 1000, `(máu thấp nhất: ${minHp.toFixed(0)}, hạ ${kills})`);
  check('bot dùng đủ Z, X, C', usedZ && usedX && usedC, `(Z ${usedZ} X ${usedX} C ${usedC})`);
  check(`bot nối X -> Z gặm ${VAMPIRE_SKILLS.Z.frenzyBites} lần (hoặc hạ gục trước khi kịp)`, bitTriple || kills > 0, `(hạ ${kills})`);
  console.log(`    (máu thấp nhất ${minHp.toFixed(0)}, hạ ${kills} lần, gặm 3 lần: ${bitTriple})`);
}

// ================= TƯỚNG 7: VẠN THÚ · NGỰ LINH PHÁP SƯ =================
const { BeastMage } = await import('./src/beast.js');
const { BEAST_SKILLS, BEAST_STATS } = await import('./src/skillConfig.js');
const BZ = BEAST_SKILLS.Z, BX = BEAST_SKILLS.X, BC = BEAST_SKILLS.C, BM = BEAST_SKILLS.M1, BP = BEAST_SKILLS.PASSIVE;
function beastArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const bm = world.add(new BeastMage(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -50) }));
  bm.position.set(0, 0, 0);
  return { scene, world, bm, foe };
}
// Máu mất (đối thủ tự hồi vài máu/giây trong lúc chạy -> so có sai số)
const lostIs = (u, amount) => Math.abs((u.health.max - u.health.current) - amount) <= 12;
const addFoe = (scene, world, x, z) => {
  const f = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -50) }));
  f.position.set(x, 0, z);
  return f;
};

console.log('\n[Vạn Thú] Chỉ số');
{
  const { bm } = beastArena();
  check(`máu ${BEAST_STATS.maxHp}, năng lượng ${BEAST_STATS.maxMana}`, bm.health.max === BEAST_STATS.maxHp && bm.mana.max === BEAST_STATS.maxMana);
  check('mọi chiêu hồi ≤ 8s', ['Z', 'X', 'C'].every(k => BEAST_SKILLS[k].cooldown <= 8));
  check('đánh thường tầm xa hơn Tiễn Nữ, không quá Hư Thanh', BM.range > ARCHER_SKILLS.M1.range && BM.range <= MAGE_SKILLS.M1.range);
}

console.log('\n[Vạn Thú] Đánh thường - Linh Vũ');
{
  const { world, bm, foe } = beastArena();
  foe.position.set(0, 0, -8);
  bm.faceTowards(foe.position);
  check('bắn được', bm.punch(null, world));
  runVamp(world, [bm, foe], 0.6);
  check(`trúng ở 8m -${BM.damage}`, lostIs(foe, BM.damage), `(hp: ${foe.health.current})`);
  check('trúng tướng: +1 bậc Thú Hồn', bm.soulStacks === 1);
  const far = addFoe(bm.scene, world, 0, -(BM.range + 3));
  foe.position.set(30, 0, 0);
  runVamp(world, [bm], 1);
  bm.faceTowards(far.position);
  bm.punch(null, world);
  runVamp(world, [bm, far], 1);
  check(`ngoài tầm ${BM.range}m thì trượt`, far.health.current === CHAMPION.maxHp);
}

console.log('\n[Vạn Thú] Z - Kim Bằng Kích: sát thương diện rộng + tê liệt');
{
  const { scene, world, bm, foe } = beastArena();
  foe.position.set(0, 0, -8);
  const near = addFoe(scene, world, 1.8, -5);   // lệch ngang nhưng vẫn trong dải quét
  const off = addFoe(scene, world, 6, -8);      // ngoài dải quét
  check('tung được', bm.castSkill('Z', new THREE.Vector3(0, 0, -30), null, world, null));
  runVamp(world, [bm, foe, near, off], (BZ.range + 1.5) / BZ.speed + 0.05);
  check(`trúng -${BZ.damage}`, lostIs(foe, BZ.damage), `(hp: ${foe.health.current})`);
  check('diện rộng: trúng cả mục tiêu lệch ngang', lostIs(near, BZ.damage));
  check('ngoài dải quét không sao', off.health.current === CHAMPION.maxHp && !off.isParalyzed);
  check('bị tê liệt', foe.isParalyzed && near.isParalyzed);
  // Tê liệt: vẫn đi được, không đánh, không dùng chiêu
  check('tê liệt: không dùng chiêu', !foe.canCast('Z') && !foe.canCast('X'));
  check('tê liệt: không đánh thường', !foe.punch(null, world));
  const z0 = foe.position.z;
  foe.applyMovement(new THREE.Vector3(0, 0, -1), true, false, 0.3);
  check('tê liệt: vẫn đi lại được', foe.position.z < z0 - 1, `(dời ${(z0 - foe.position.z).toFixed(2)}m)`);
  runVamp(world, [bm, foe], BZ.paralyze);
  check(`hết ${BZ.paralyze}s thì hết tê liệt, dùng chiêu lại được`, !foe.isParalyzed && foe.canCast('Z'));
}
{
  // Đang miễn khống chế (Ma Quân bật C) thì không bị tê liệt
  const { scene, world, bm } = beastArena();
  const vp = world.add(new BloodVampire(scene, { team: 'red' }));
  vp.position.set(0, 0, -8);
  vp.immuneTimer = 3;
  bm.castSkill('Z', new THREE.Vector3(0, 0, -30), null, world, null);
  runVamp(world, [bm], 0.6);
  check('miễn khống chế thì không bị tê liệt (vẫn mất máu)', !vp.isParalyzed && vp.health.current < vp.health.max);
}

console.log('\n[Vạn Thú] X - Lang Nha Táp: sói táp, hất văng');
{
  const { scene, world, bm, foe } = beastArena();
  foe.position.set(0, 0, -4);
  const behind = addFoe(scene, world, 0, 2);
  check('tung được', bm.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null));
  runVamp(world, [bm, foe, behind], 1.0);
  check(`táp -${BX.damage}`, lostIs(foe, BX.damage), `(hp: ${foe.health.current})`);
  check('kẻ địch bị hất văng ra xa', foe.position.z < -6.5, `(z: ${foe.position.z.toFixed(2)})`);
  check('sau lưng pháp sư không bị táp', behind.health.current === CHAMPION.maxHp);
}

console.log('\n[Vạn Thú] C - Tam Đầu Long Diễm: 3 tia quét từ trái sang phải');
{
  const { scene, world, bm, foe } = beastArena();
  // Bên trái nhân vật = góc nhìn + 90° (nhìn về -Z thì bên trái là -X, bên phải là +X)
  const at = (a, d) => new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d);
  const f = Math.PI;
  const L = at(f + 0.7, 10), R = at(f - 0.7, 10);
  foe.position.copy(L);
  const right = addFoe(scene, world, R.x, R.z);
  const back = addFoe(scene, world, 0, 6);
  check('tung được', bm.castSkill('C', new THREE.Vector3(0, 0, -20), null, world, null));
  check('nhìn về -Z: bên trái là -X, bên phải là +X', L.x < 0 && R.x > 0);
  const p0 = bm.position.clone();
  bm.applyMovement(new THREE.Vector3(1, 0, 0), true, false, 0.3);
  check('đang gọi hydra thì đứng yên', bm.position.distanceTo(p0) < 0.01);
  runVamp(world, [bm, foe, right, back], BC.windup - 0.05);
  check('đầu hydra trồi lên chưa phóng: chưa ai mất máu', foe.health.current === CHAMPION.maxHp && right.health.current === CHAMPION.maxHp);
  let leftFirst = null;
  runVamp(world, [bm, foe, right, back], BC.sweepTime + 0.2, () => {
    if (leftFirst === null && foe.health.current < CHAMPION.maxHp) leftFirst = right.health.current === CHAMPION.maxHp;
  });
  check('quét từ trái sang phải: bên trái trúng trước', leftFirst === true);
  check(`trúng đủ 3 tia: -${BC.damage * 3}`, lostIs(foe, BC.damage * 3), `(hp: ${foe.health.current})`);
  // Bên trái trúng 3 tia = đủ 3 bậc Thú Hồn -> bên phải bị quét sau ăn x1.5
  const rightDmg = Math.round(BC.damage * BP.fullMultiplier) * 3;
  check(`bên phải trúng đủ 3 tia (Thú Hồn đủ bậc từ bên trái: x${BP.fullMultiplier} = -${rightDmg})`, lostIs(right, rightDmg), `(hp: ${right.health.current})`);
  check('sau lưng không trúng', back.health.current === CHAMPION.maxHp);
  check('quét xong thì tắt chiêu', !bm.hydra && !bm.isBusy);
}
{
  // Bị choáng giữa lúc quét: tắt chiêu, bên phải chưa bị quét tới thì không sao
  const { scene, world, bm, foe } = beastArena();
  foe.position.set(6.44, 0, -7.65); // bên phải (nhìn về -Z)
  bm.castSkill('C', new THREE.Vector3(0, 0, -20), null, world, null);
  runVamp(world, [bm, foe], BC.windup + 0.1);
  bm.applyStun(1.0, null);
  check('bị choáng thì tắt tia hydra', !bm.hydra);
  runVamp(world, [bm, foe], BC.sweepTime);
  check('tia đã tắt không gây sát thương', foe.health.current === CHAMPION.maxHp);
}

console.log('\n[Vạn Thú] Nội tại Thú Hồn');
{
  const { world, bm, foe } = beastArena();
  const base0 = bm.materials[0].color.clone();
  foe.position.set(0, 0, -7);
  for (let i = 0; i < BP.maxStacks; i++) {
    bm.faceTowards(foe.position);
    bm.attackCooldown = 0; bm.isPunching = false;
    bm.punch(null, world);
    runVamp(world, [bm, foe], 0.5);
  }
  check(`đánh trúng ${BP.maxStacks} lần: đủ bậc ${BP.maxStacks}`, bm.soulStacks === BP.maxStacks && bm.isFullSoul);
  check('người đen đi', bm.materials[0].color.getHSL({}).l < base0.getHSL({}).l - 0.05);
  const hp = foe.health.current;
  bm.faceTowards(foe.position);
  bm.attackCooldown = 0; bm.isPunching = false; bm.comboIndex = 0;
  bm.punch(null, world);
  runVamp(world, [bm, foe], 0.5);
  check(`đủ bậc: sát thương x${BP.fullMultiplier} (${Math.round(BM.damage * BP.fullMultiplier)})`, Math.abs(hp - foe.health.current - Math.round(BM.damage * BP.fullMultiplier)) <= 6, `(mất ${hp - foe.health.current})`);
  // Trúng lính không lên bậc
  bm.soulStacks = 0; bm.soulTimer = 0;
  const m = world.add(new Minion(bm.scene, 'red', 'melee', new THREE.Vector3(0, 0, -6)));
  foe.position.set(30, 0, 0);
  bm.faceTowards(m.position);
  bm.attackCooldown = 0; bm.isPunching = false;
  bm.punch(null, world);
  runVamp(world, [bm], 0.5);
  check('trúng lính thì không lên bậc', m.health.current < m.health.max && bm.soulStacks === 0);
  bm.soulStacks = 2; bm.soulTimer = BP.duration;
  runVamp(world, [bm], BP.duration + 0.1);
  check(`${BP.duration}s không trúng ai thì mất hết bậc, người sáng lại`, bm.soulStacks === 0 && bm.materials[0].color.equals(base0));
}

console.log('\n[Trận] Bot Vạn Thú');
{
  const { scene, world, blue } = arena();
  const red = world.add(new BeastMage(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -12);
  const p = new ProjectileManager(new THREE.Scene());
  let usedZ = false, usedX = false, usedC = false, paralyzed = false, minHp = Infinity;
  tick(world, [blue, red], p, 15, (dt) => {
    bot.update(dt, null);
    minHp = Math.min(minHp, blue.isDead ? 0 : blue.health.current);
    if (red.cdZ > 0) usedZ = true;
    if (red.cdX > 0) usedX = true;
    if (red.cdC > 0) usedC = true;
    if (blue.isParalyzed) paralyzed = true;
  });
  check('bot Vạn Thú gây sát thương', minHp < CHAMPION.maxHp - 1000, `(máu thấp nhất: ${minHp.toFixed(0)})`);
  check('bot dùng đủ Z, X, C', usedZ && usedX && usedC, `(Z ${usedZ} X ${usedX} C ${usedC})`);
  check('bot làm đối thủ tê liệt', paralyzed);
}

// ================= TƯỚNG 8: HỎA QUYỀN · VIÊM LONG QUYỀN SƯ =================
const { FlameFist } = await import('./src/flame.js');
const { FLAME_SKILLS, FLAME_STATS } = await import('./src/skillConfig.js');
const FZ = FLAME_SKILLS.Z, FX = FLAME_SKILLS.X, FC = FLAME_SKILLS.C, FM = FLAME_SKILLS.M1, FP = FLAME_SKILLS.PASSIVE;
function flameArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const fl = world.add(new FlameFist(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -50) }));
  fl.position.set(0, 0, 0);
  return { scene, world, fl, foe };
}
const lost = (u) => u.health.max - u.health.current;
const punchAt = (fl, foe, world) => {
  fl.attackCooldown = 0; fl.isPunching = false; fl.castPoseTimer = 0;
  fl.faceTowards(foe.position);
  return fl.punch(null, world);
};

console.log('\n[Hỏa Quyền] Chỉ số & nội tại Nhiệt Huyết');
{
  const { world, fl, foe } = flameArena();
  check(`máu ${FLAME_STATS.maxHp}`, fl.health.max === FLAME_STATS.maxHp);
  check('mọi chiêu hồi ≤ 8s', ['Z', 'X', 'C'].every(k => FLAME_SKILLS[k].cooldown <= 8));
  foe.position.set(0, 0, -2.5);
  check('đấm trúng', punchAt(fl, foe, world));
  check(`đánh trúng +${FP.heatPerHit} nhiệt`, fl.heat === FP.heatPerHit);
  check('nhiệt thấp: chưa đốt cháy', fl.burns.length === 0);
  fl.heat = FP.burnAt;
  foe.position.set(0, 0, -2.5);
  punchAt(fl, foe, world);
  check(`từ ${FP.burnAt} nhiệt: đòn đánh đốt cháy`, fl.burns.length === 1);
  const before = lost(foe);
  runVamp(world, [fl], FP.burnSeconds + 0.1);
  check(`đốt cháy ${FP.burnDps}/giây trong ${FP.burnSeconds}s`, Math.abs(lost(foe) - before - FP.burnDps * FP.burnSeconds) < 15, `(+${(lost(foe) - before).toFixed(0)})`);
}
{
  const { world, fl, foe } = flameArena();
  foe.position.set(0, 0, -2.5);
  fl.heat = FP.maxHeat - 5;
  punchAt(fl, foe, world);
  check('đầy nhiệt: QUÁ NHIỆT', fl.isOverheated && fl.overheatTimer === FP.overheatSeconds);
  const hp0 = foe.health.current;
  runVamp(world, [fl], 0.6);
  foe.health.current = foe.health.max; foe.position.set(0, 0, -2.5);
  fl.comboIndex = 0;
  punchAt(fl, foe, world);
  check(`quá nhiệt: sát thương x${FP.overheatMultiplier}`, Math.abs(lost(foe) - FM.damage * FP.overheatMultiplier) < 1, `(mất ${lost(foe)})`);
  foe.position.set(40, 0, 0);
  const selfHp = fl.health.current;
  runVamp(world, [fl], FP.overheatSeconds);
  // (trừ phần tự hồi máu ~5/giây)
  const wantBurn = fl.health.max * FP.overheatSelfBurn * FP.overheatSeconds - CHAMPION.hpRegen * FP.overheatSeconds;
  check(`quá nhiệt tự đốt ~${FP.overheatSelfBurn * 100}% máu/giây`, Math.abs(selfHp - fl.health.current - wantBurn) < fl.health.max * FP.overheatSelfBurn * 1.2, `(mất ${(selfHp - fl.health.current).toFixed(0)}, ~${wantBurn.toFixed(0)})`);
  check('hết quá nhiệt: nhiệt về 0, nguội', !fl.isOverheated && fl.heat === 0 && fl.coolTimer > 0);
  fl.addHeat(30);
  check('đang nguội: không tăng nhiệt', fl.heat === 0);
  fl.health.current = 5; fl.startOverheat();
  runVamp(world, [fl], 2);
  check('quá nhiệt không tự giết mình (dừng ở 1 máu)', !fl.isDead && fl.health.current >= 1);
}
{
  const { world, fl } = flameArena();
  fl.heat = 60;
  runVamp(world, [fl], FP.decayDelay + 1);
  check(`không đánh trúng ai ${FP.decayDelay}s thì nguội dần`, fl.heat < 60 && fl.heat > 0, `(${fl.heat.toFixed(0)})`);
}

console.log('\n[Hỏa Quyền] Z - Hỏa Long Xung / X - Xả Nhiệt / C - Viêm Long Quyền');
{
  const { world, fl, foe } = flameArena();
  foe.position.set(0, 0, -7);
  check('lao được', fl.castSkill('Z', new THREE.Vector3(0, 0, -20), null, world, null));
  runVamp(world, [fl, foe], FZ.dashTime + 0.1);
  check(`lao tới ~${FZ.range}m`, Math.abs(fl.position.z + FZ.range) < 0.3, `(z: ${fl.position.z.toFixed(2)})`);
  check(`trúng đường lao -${FZ.damage}`, Math.abs(lost(foe) - FZ.damage) < 6, `(mất ${lost(foe).toFixed(0)})`);
  check(`chiêu trúng +${FZ.heat} nhiệt`, fl.heat === FZ.heat);
}
{
  const { world, fl, foe } = flameArena();
  foe.position.set(0, 0, -4);
  fl.heat = 50;
  check('xả nhiệt', fl.castSkill('X', null, null, world, null));
  const want = FX.damage + FX.damagePerHeat * 50;
  check(`càng nóng càng đau: 50 nhiệt -> ${want}`, Math.abs(lost(foe) - want) < 1, `(mất ${lost(foe)})`);
  check('xả sạch nhiệt, làm chậm', fl.heat === 0 && foe.isSlowed);
  const { world: w2, fl: f2, foe: o2 } = flameArena();
  o2.position.set(0, 0, -4);
  f2.startOverheat();
  f2.castSkill('X', null, null, w2, null);
  check(`đang quá nhiệt: xả tối đa x${FP.overheatMultiplier} rồi tắt quá nhiệt`, Math.abs(lost(o2) - (FX.damage + FX.damagePerHeat * FP.maxHeat) * FP.overheatMultiplier) < 1 && !f2.isOverheated && f2.coolTimer > 0, `(mất ${lost(o2)})`);
}
{
  const { world, fl, foe } = flameArena();
  foe.position.set(0, 0, -10);
  check('tung rồng lửa', fl.castSkill('C', new THREE.Vector3(0, 0, -20), null, world, null));
  check('vào quá nhiệt ngay', fl.isOverheated);
  runVamp(world, [fl, foe], 0.6);
  check(`rồng lửa trúng -${FC.damage * FP.overheatMultiplier} (bật quá nhiệt trước khi trúng)`, Math.abs(lost(foe) - FC.damage * FP.overheatMultiplier) < 90, `(mất ${lost(foe).toFixed(0)})`);
  check('rồng lửa đốt cháy', fl.burns.some(b => b.target === foe));
}

console.log('\n[Trận] Bot Hỏa Quyền');
{
  const { scene, world, blue } = arena();
  const red = world.add(new FlameFist(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -12);
  const p = new ProjectileManager(new THREE.Scene());
  let usedZ = false, usedX = false, usedC = false, over = false, minHp = Infinity, kills = 0;
  tick(world, [blue, red], p, 25, (dt) => {
    bot.update(dt, null);
    minHp = Math.min(minHp, blue.isDead ? 0 : blue.health.current);
    if (blue.isDead && blue.respawnTimer > CHAMPION.respawnTime - dt * 1.5) kills++;
    if (red.cdZ > 0) usedZ = true;
    if (red.cdX > 0) usedX = true;
    if (red.cdC > 0) usedC = true;
    if (red.isOverheated) over = true;
  });
  check('bot Hỏa Quyền gây sát thương', minHp < CHAMPION.maxHp - 1000, `(máu thấp nhất ${minHp.toFixed(0)})`);
  check('bot dùng Z và C', usedZ && usedC, `(Z ${usedZ} C ${usedC})`);
  check('bot vào quá nhiệt', over);
}
{
  // Quyết định xả nhiệt (có kiểm soát): sắp hết quá nhiệt, đối thủ đứng sát -> bot xả nhiệt dồn sát thương
  const { scene, world, blue } = arena();
  const red = world.add(new FlameFist(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0); red.position.set(0, 0, -3);
  red.startOverheat(); red.overheatTimer = 2.0;
  bot.engaged = true; bot.reactTimer = 0; bot.skillGap = 0; bot.thinkTimer = 0;
  bot.update(1 / 60, null);
  check('bot xả nhiệt khi quá nhiệt sắp hết & đối thủ đứng sát', red.cdX > 0 && !red.isOverheated, `(cdX ${red.cdX})`);
  // Chưa quá nhiệt nhưng đã nóng: cũng xả
  const { scene: s2, world: w2, blue: b2 } = arena();
  const r2 = w2.add(new FlameFist(s2, { team: 'red' }));
  const bot2 = new BotController(r2, w2, 'hard');
  b2.position.set(0, 0, 0); r2.position.set(0, 0, -3);
  r2.heat = 70; r2.cdC = 5; // C đang hồi -> không ưu tiên rồng lửa
  bot2.engaged = true; bot2.reactTimer = 0; bot2.skillGap = 0; bot2.thinkTimer = 0;
  bot2.update(1 / 60, null);
  check('bot xả nhiệt khi đã nóng (70 nhiệt)', r2.cdX > 0 && r2.heat === 0);
}


// ================= VÀNG & TRANG BỊ =================
const { GOLD, ITEM_BY_ID, BOT_BUILDS } = await import('./src/skillConfig.js');
console.log('\n[Vàng] Kiếm vàng');
{
  const { scene, world, blue, red } = arena();
  blue.position.set(0, 0, 0); red.position.set(0, 0, -60);
  check(`đầu trận ${GOLD.start} vàng`, blue.gold === GOLD.start && red.gold === GOLD.start);
  world.update(10);
  check(`tự tăng ${GOLD.perSecond} vàng/giây`, Math.abs(blue.gold - (GOLD.start + GOLD.perSecond * 10)) < 0.01, `(${blue.gold})`);
  // Lính địch chết gần mình (không cần đánh đòn cuối)
  const g0 = blue.gold;
  const m = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(5, 0, 0)));
  m.takeDamage(99999, 'basic', null);
  check(`lính cận chết gần mình: +${GOLD.minion.melee} (không cần đòn cuối)`, Math.abs(blue.gold - g0 - GOLD.minion.melee) < 0.01, `(+${blue.gold - g0})`);
  const g1 = blue.gold;
  const m2 = world.add(new Minion(scene, 'red', 'ranged', new THREE.Vector3(3, 0, 0)));
  m2.takeDamage(99999, 'basic', blue);
  check(`tự ra đòn cuối lính xa: +${GOLD.minion.ranged + GOLD.lastHit}`, Math.abs(blue.gold - g1 - GOLD.minion.ranged - GOLD.lastHit) < 0.01);
  const g2 = blue.gold;
  const far = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -40)));
  far.takeDamage(99999, 'basic', null);
  check('lính chết ở xa: không có vàng', blue.gold === g2);
  const own = world.add(new Minion(scene, 'blue', 'melee', new THREE.Vector3(2, 0, 0)));
  own.takeDamage(99999, 'basic', null);
  check('lính phe mình chết: không có vàng', blue.gold === g2);
}
{
  const { blue, red } = arena();
  blue.position.set(0, 0, 0); red.position.set(0, 0, -6);
  const g0 = blue.gold;
  red.takeDamage(99999, 'basic', blue);
  check(`hạ tướng địch: +${GOLD.kill}`, blue.gold - g0 === GOLD.kill && blue.killStreak === 1);
  // Tiền thưởng chuỗi: blue đang chuỗi 3 -> red hạ được blue thì thêm vàng
  blue.killStreak = 3;
  red.respawn(); red.position.set(0, 0, -6);
  const r0 = red.gold;
  blue.takeDamage(99999, 'basic', red);
  check(`hạ tướng đang chuỗi 3: +${GOLD.kill + 3 * GOLD.streakBounty}`, red.gold - r0 === GOLD.kill + 3 * GOLD.streakBounty, `(+${red.gold - r0})`);
  check('chết thì mất chuỗi', blue.killStreak === 0);
  // Bị trụ / lính kết liễu: tướng địch đứng gần vẫn nhận vàng
  blue.respawn(); blue.position.set(0, 0, 0); red.position.set(0, 0, -10);
  const r1 = red.gold;
  blue.takeDamage(99999, 'basic', null);
  check('bị trụ / lính kết liễu: tướng địch gần đó vẫn nhận vàng hạ gục', red.gold - r1 === GOLD.kill);
}
{
  // Máy khách chơi qua mạng: không tự cộng vàng
  const { world, blue } = arena();
  world.puppet = true;
  const g0 = blue.gold;
  world.update(5);
  check('máy khách (con rối): vàng không tự tăng', blue.gold === g0);
}

console.log('\n[Vàng] Mua / bán đồ & tác dụng');
{
  const { world, blue, red } = arena();
  blue.gold = 0;
  check('không đủ vàng thì không mua được', !blue.buyItem('sword') && blue.buyBlock('sword') === 'Không đủ vàng');
  blue.gold = 10000;
  check('mua được', blue.buyItem('sword') && blue.items.includes('sword') && blue.gold === 10000 - ITEM_BY_ID.sword.price);
  // +12% sát thương: đấm thường
  blue.position.set(0, 0, 0); red.position.set(0, 0, -2.5); blue.facingAngle = Math.PI;
  blue.punch(null, world);
  const want = SKILLS.M1.damage * (1 + ITEM_BY_ID.sword.stats.damage);
  check(`Phá Quân Kiếm: đấm +${ITEM_BY_ID.sword.stats.damage * 100}% (${want})`, Math.abs(CHAMPION.maxHp - red.health.current - want) < 0.01, `(mất ${CHAMPION.maxHp - red.health.current})`);
  // Giáp: giảm sát thương nhận
  red.gold = 10000; red.buyItem('mirror');
  const hp = red.health.current;
  red.takeDamage(100, 'basic', null);
  check(`Hộ Tâm Kính: nhận ít hơn ${ITEM_BY_ID.mirror.stats.armor * 100}%`, Math.abs(hp - red.health.current - 100 * (1 - ITEM_BY_ID.mirror.stats.armor)) < 0.01);
  // Máu
  const max0 = blue.health.max, cur0 = blue.health.current;
  blue.buyItem('armor');
  check(`Huyền Thiết Giáp: +${ITEM_BY_ID.armor.stats.hp} máu tối đa và máu hiện tại`, blue.health.max === max0 + ITEM_BY_ID.armor.stats.hp && blue.health.current === cur0 + ITEM_BY_ID.armor.stats.hp);
  // Giảm hồi chiêu
  blue.buyItem('tome');
  blue.mana.refill(); blue.cdZ = 0;
  blue.castSkill('Z', new THREE.Vector3(0, 0, -8), null, world, null);
  check(`Thiên Cơ Thư: hồi chiêu -${ITEM_BY_ID.tome.stats.cdr * 100}%`, Math.abs(blue.cdZ - SKILLS.Z.cooldown * (1 - ITEM_BY_ID.tome.stats.cdr)) < 0.01, `(cd ${blue.cdZ})`);
  check(`tối đa ${GOLD.maxItems} món`, blue.items.length === 3 && blue.buyItem('boots') && !blue.buyItem('orb') && blue.buyBlock('orb').startsWith('Đã đủ'));
  // Bán lại 60%
  const gs = blue.gold;
  check('bán lại 60% giá', blue.sellItem(blue.items.indexOf('armor')) && blue.gold - gs === Math.floor(ITEM_BY_ID.armor.price * GOLD.sellRatio));
  check('bán giáp thì máu tối đa về như cũ', blue.health.max === max0 && blue.health.current <= max0);
}
{
  // Giày: chạy nhanh hơn
  const { blue, red } = arena();
  blue.position.set(0, 0, 0); red.position.set(10, 0, 0);
  blue.applyMovement(new THREE.Vector3(0, 0, 1), true, false, 1);
  red.gold = 10000; red.buyItem('boots');
  red.applyMovement(new THREE.Vector3(0, 0, 1), true, false, 1);
  check(`Phong Hành Hài: +${ITEM_BY_ID.boots.stats.speed * 100}% tốc chạy`, Math.abs(red.position.z / blue.position.z - (1 + ITEM_BY_ID.boots.stats.speed)) < 0.001);
}
{
  // Hút máu
  const { world, blue, red } = arena();
  blue.gold = 10000; blue.buyItem('bloodgem');
  blue.health.current = 1000;
  red.takeDamage(500, 'skill', blue);
  check(`Huyết Ngọc: hút ${ITEM_BY_ID.bloodgem.stats.lifesteal * 100}% sát thương gây ra`, Math.abs(blue.health.current - (1000 + 500 * ITEM_BY_ID.bloodgem.stats.lifesteal)) < 0.01, `(hp ${blue.health.current})`);
  // Tướng có cách tính sát thương riêng cũng ăn đồ (Vạn Thú: đại bàng)
  const { BeastMage } = await import('./src/beast.js');
  const bm = world.add(new BeastMage(new THREE.Scene(), { team: 'blue' }));
  bm.position.set(0, 0, 30); red.position.set(0, 0, 22); red.health.current = red.health.max;
  bm.gold = 5000; bm.buyItem('sword');
  bm.castSkill('Z', new THREE.Vector3(0, 0, 0), null, world, null);
  for (let t = 0; t < 0.8; t += 1 / 60) bm.update(1 / 60, null, world, null);
  const lost = red.health.max - red.health.current;
  const wantZ = BEAST_SKILLS.Z.damage * (1 + ITEM_BY_ID.sword.stats.damage);
  check(`đồ có tác dụng với chiêu của mọi tướng (đại bàng + kiếm = ${wantZ})`, Math.abs(lost - wantZ) < 15, `(mất ${lost.toFixed(0)})`);
}
{
  // Mua đồ khi đang chết
  const { blue } = arena();
  blue.takeDamage(99999, 'basic', null);
  blue.gold = 1000;
  check('đang chờ hồi sinh vẫn mua được', blue.isDead && blue.buyItem('boots'));
}

console.log('\n[Vàng] Mua trùng món & chỉ số mới');
{
  const { ITEMS } = await import('./src/skillConfig.js');
  const { BONUS_CAPS, CRIT_BASE } = await import('./src/economy.js');
  check(`ít nhất 32 món đồ (${ITEMS.length})`, ITEMS.length >= 32 && new Set(ITEMS.map(i => i.id)).size === ITEMS.length);
  check('món nào cũng có tên, giá, chỉ số, loại', ITEMS.every(i => i.name && i.price > 0 && Object.keys(i.stats).length && ['atk', 'def', 'magic', 'util'].includes(i.cat)));
  const { world, blue, red } = arena();
  blue.gold = 10000;
  check('mua trùng món được', blue.buyItem('sword') && blue.buyItem('sword') && blue.items.filter(i => i === 'sword').length === 2);
  check('2 kiếm cộng dồn +24% sát thương', Math.abs(blue.bonus.damage - 2 * ITEM_BY_ID.sword.stats.damage) < 1e-9);
  check('4 Hộ Tâm Kính: giáp bị giới hạn', (red.gold = 10000, ['mirror', 'mirror', 'mirror', 'mirror'].every(id => red.buyItem(id))) && red.bonus.armor === Math.min(4 * ITEM_BY_ID.mirror.stats.armor, BONUS_CAPS.armor));
  // Các bộ dồn trùng từng quá mạnh: mọi chỉ số đều có giới hạn
  const { itemBonus } = await import('./src/economy.js');
  const stack = (id) => itemBonus([id, id, id, id]);
  check(`4 Đoạt Mệnh Liêm: chí mạng tối đa ${BONUS_CAPS.crit * 100}%`, stack('scythe').crit === BONUS_CAPS.crit);
  check(`4 Huyết Long Tâm: máu cộng thêm tối đa ${BONUS_CAPS.hp}`, stack('heart').hp === BONUS_CAPS.hp);
  check(`4 Gai Vương Giáp: phản sát thương tối đa ${BONUS_CAPS.thorns * 100}%`, stack('thornking').thorns === BONUS_CAPS.thorns);
  check('mọi chỉ số đồ đều có giới hạn', ITEMS.every(it => Object.keys(it.stats).every(k => BONUS_CAPS[k] !== undefined)));
}
{
  // Chí mạng: đánh thường x1.75 (+ sát thương chí mạng), hiện kiểu 'crit'; chiêu không chí mạng
  const { world, blue, red } = arena();
  blue.bonus = { ...blue.bonus, crit: 1 };
  const kinds = [];
  world.onDamage = (t, a, k) => kinds.push(k);
  red.position.set(0, 0, -2.5); blue.position.set(0, 0, 0); blue.facingAngle = Math.PI;
  blue.punch(null, world);
  const { CRIT_BASE: CB } = await import('./src/economy.js');
  check(`chí mạng: đánh thường x${CB}`, Math.abs(CHAMPION.maxHp - red.health.current - SKILLS.M1.damage * CB) < 0.01 && kinds[0] === 'crit', `(mất ${CHAMPION.maxHp - red.health.current})`);
  blue.bonus = { ...blue.bonus, critDamage: 0.5 };
  const hp = red.health.current;
  red.takeDamage(100, 'basic', blue);
  check(`sát thương chí mạng cộng thêm: x${CB + 0.5}`, Math.abs(hp - red.health.current - 100 * (CB + 0.5)) < 0.01);
  const hp2 = red.health.current;
  red.takeDamage(100, 'skill', blue);
  check('chiêu không chí mạng', Math.abs(hp2 - red.health.current - 100) < 0.01);
}
{
  // Phản sát thương
  const { world, blue, red } = arena();
  red.gold = 10000; red.buyItem('thornvest');
  red.takeDamage(1000, 'skill', blue);
  check(`Gai Giáp: phản ${ITEM_BY_ID.thornvest.stats.thorns * 100}% sát thương`, Math.abs(blue.health.max - blue.health.current - 1000 * ITEM_BY_ID.thornvest.stats.thorns) < 0.01, `(kẻ đánh mất ${blue.health.max - blue.health.current})`);
  // Cả 2 cùng có gai: không phản qua lại mãi
  blue.gold = 10000; blue.buyItem('thornking');
  const b0 = blue.health.current, r0 = red.health.current;
  red.takeDamage(1000, 'skill', blue);
  check('2 bên cùng có gai: chỉ phản 1 lần', Math.abs(b0 - blue.health.current - 1000 * ITEM_BY_ID.thornvest.stats.thorns * (1)) < 0.01 && Math.abs(r0 - red.health.current - 1000) < 0.01);
}
{
  // Sát thương chiêu, xuyên giáp, sát thương lên lính
  const { scene, world, blue, red } = arena();
  blue.gold = 10000; blue.buyItem('staff');
  const hp = red.health.current;
  red.takeDamage(100, 'skill', blue);
  check(`Pháp Trượng: chiêu +${ITEM_BY_ID.staff.stats.skillDamage * 100}%`, Math.abs(hp - red.health.current - 100 * (1 + ITEM_BY_ID.staff.stats.skillDamage)) < 0.01);
  const hp1 = red.health.current;
  red.takeDamage(100, 'basic', blue);
  check('Pháp Trượng: đánh thường không đổi', Math.abs(hp1 - red.health.current - 100) < 0.01);
  red.gold = 10000; red.buyItem('mirror');
  blue.sellItem(0); blue.buyItem('spear');
  const hp2 = red.health.current;
  red.takeDamage(100, 'skill', blue);
  const want = 100 * (1 + ITEM_BY_ID.spear.stats.damage) * (1 - ITEM_BY_ID.mirror.stats.armor * (1 - ITEM_BY_ID.spear.stats.pen));
  check('Xuyên Giáp Thương: bỏ qua 25% giáp', Math.abs(hp2 - red.health.current - want) < 0.01, `(mất ${(hp2 - red.health.current).toFixed(2)}, cần ${want.toFixed(2)})`);
  blue.sellItem(0); blue.buyItem('axe');
  const m = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -50)));
  m.takeDamage(100, 'basic', blue);
  const ax = ITEM_BY_ID.axe.stats;
  check(`Phạt Mộc Phủ: +${ax.minionDamage * 100}% sát thương lên lính`, Math.abs(m.health.max - m.health.current - 100 * (1 + ax.damage) * (1 + ax.minionDamage)) < 0.01);
}
{
  // Tốc đánh, kháng khống chế, hồi máu, vàng mỗi giây
  const { world, blue, red } = arena();
  blue.gold = 10000; blue.buyItem('bow');
  blue.attackCooldown = 1;
  blue.update(0.5, null, world, null);
  const as = ITEM_BY_ID.bow.stats.attackSpeed;
  check(`Liên Châu Cung: giãn cách đòn đánh hết nhanh hơn ${as * 100}%`, Math.abs(blue.attackCooldown - (1 - 0.5 * (1 + as))) < 1e-6, `(${blue.attackCooldown})`);
  red.gold = 10000; red.buyItem('cape');
  red.applyStun(1.0, null);
  const ten = ITEM_BY_ID.cape.stats.tenacity;
  check(`Bất Khuất Bào: bị choáng ngắn hơn ${ten * 100}%`, Math.abs(red.status.stunTimer - (1 - ten)) < 1e-6, `(${red.status.stunTimer})`);
  red.applySlow(0.3, 2);
  check('kháng khống chế giảm cả làm chậm', Math.abs(red.slowTimer - 2 * (1 - ten)) < 1e-6);
  blue.buyItem('crystal');
  check(`Hồi Xuân Thạch: +${ITEM_BY_ID.crystal.stats.hpRegen} hồi máu/giây`, blue.health.regen === blue.baseHpRegen + ITEM_BY_ID.crystal.stats.hpRegen);
  const g0 = blue.gold;
  blue.buyItem('coin');
  const g1 = blue.gold;
  world.update(10);
  const gps = ITEM_BY_ID.coin.stats.goldPerSec;
  check(`Chiêu Tài Phù: +${gps} vàng/giây`, Math.abs(blue.gold - g1 - (GOLD.perSecond + gps) * 10) < 0.01, `(+${(blue.gold - g1).toFixed(1)})`);
}
{
  // Bot mua danh sách có món trùng (Pháp Sư: 2 Pháp Trượng)
  const { BOT_BUILDS } = await import('./src/skillConfig.js');
  const { scene, world } = arena();
  const mg = world.add(new EraserMage(scene, { team: 'blue' }));
  mg.position.set(0, 0, 60);
  const bot = new BotController(mg, world, 'normal');
  mg.gold = 10000;
  for (let i = 0; i < 6; i++) bot.update(1.1, null);
  check('bot mua cả món trùng theo danh sách', mg.items.join() === BOT_BUILDS.mage.join(), `(${mg.items.join()})`);
}


{
  // Sảnh luyện tập: vàng vô hạn
  const { blue } = arena();
  blue.infiniteGold = true;
  blue.gold = 0;
  check('vàng vô hạn: mua món đắt khi 0 vàng, không bị trừ', blue.buyItem('crown') && blue.buyItem('crown') && blue.gold === 0);
  check('vàng vô hạn: vẫn tối đa 4 ô', blue.buyItem('dragon') && blue.buyItem('phoenix') && !blue.buyItem('heart'));
  check('vàng vô hạn: bỏ đồ không cộng vàng', blue.sellItem(0) && blue.gold === 0 && blue.items.length === 3);
}

console.log('\n[Vàng] Ghép đồ');
{
  const { ITEMS, ITEM_BUILDS_INTO, BOT_BUILDS } = await import('./src/skillConfig.js');
  const { planPurchase } = await import('./src/economy.js');
  const cheap = ITEMS.filter(i => !i.from);
  check(`món rẻ nào cũng dùng để ghép được món lớn (${cheap.length} món)`, cheap.every(i => ITEM_BUILDS_INTO[i.id].length > 0), `(thừa: ${cheap.filter(i => !ITEM_BUILDS_INTO[i.id].length).map(i => i.id)})`);
  check('món ghép không rẻ hơn tổng nguyên liệu', ITEMS.filter(i => i.from).every(i => i.price >= i.from.reduce((s, id) => s + ITEM_BY_ID[id].price, 0)));
  check('công thức chỉ dùng món có thật', ITEMS.every(i => (i.from || []).every(id => ITEM_BY_ID[id])));
  // Danh sách đồ của bot: món sau không ghép mất món cuối đã liệt kê trước đó
  const parts = (id) => (ITEM_BY_ID[id].from || []).flatMap(c => [c, ...parts(c)]);
  check('danh sách đồ bot không tự ghép mất món đã liệt kê', Object.values(BOT_BUILDS).every(b => b.every((id, k) => !parts(id).some(p => b.slice(0, k).includes(p)))));

  const { blue } = arena();
  blue.gold = 10000;
  blue.buyItem('dagger');
  blue.buyItem('dagger');
  check('có 2 Đoản Đao: Phá Quân Kiếm chỉ trả phí ghép', blue.buyCost('sword') === ITEM_BY_ID.sword.price - 2 * ITEM_BY_ID.dagger.price);
  const g0 = blue.gold;
  blue.buyItem('sword');
  check('ghép: nguyên liệu biến mất, còn 1 ô', blue.items.join() === 'sword' && g0 - blue.gold === ITEM_BY_ID.sword.price - 2 * ITEM_BY_ID.dagger.price);
  check('chỉ số đúng món ghép (không cộng nguyên liệu nữa)', Math.abs(blue.bonus.damage - ITEM_BY_ID.sword.stats.damage) < 1e-9);
  // Nguyên liệu lồng nhiều tầng: Phượng Hoàng Vũ = Đoạt Mệnh Liêm(Ưng Nhãn + Đoản Đao) + Đoản Đao
  const { blue: b2 } = arena();
  b2.gold = 10000;
  ['lens', 'dagger', 'dagger'].forEach(id => b2.buyItem(id));
  const plan = planPurchase(b2.items, 'phoenix');
  check('ghép lồng: dùng cả nguyên liệu của món vừa', plan.consume.length === 3 && plan.cost === ITEM_BY_ID.phoenix.price - ITEM_BY_ID.lens.price - 2 * ITEM_BY_ID.dagger.price);
  b2.buyItem('phoenix');
  check('ghép lồng xong chỉ còn Phượng Hoàng Vũ', b2.items.join() === 'phoenix');
  // Đủ 4 ô nhưng có nguyên liệu: vẫn ghép được (ghép xong còn chỗ)
  const { blue: b3 } = arena();
  b3.gold = 10000;
  ['cloth', 'cloth', 'boots', 'sword'].forEach(id => b3.buyItem(id));
  check('đủ 4 ô: mua món mới không được', b3.buyBlock('tome') !== null);
  check('đủ 4 ô nhưng có nguyên liệu: ghép được', b3.buyItem('armor') && b3.items.length === 3);
  // Không có nguyên liệu: mua thẳng giá đầy đủ
  const { blue: b4 } = arena();
  b4.gold = 2000;
  check('không có nguyên liệu: mua thẳng giá đầy đủ', b4.buyCost('heart') === ITEM_BY_ID.heart.price && b4.buyItem('heart') && b4.gold === 2000 - ITEM_BY_ID.heart.price);
}
{
  // Bot mua dần nguyên liệu khi chưa đủ vàng mua món lớn
  const { BOT_BUILDS } = await import('./src/skillConfig.js');
  const { world, blue, red } = arena();
  red.position.set(0, 0, -60);
  const bot = new BotController(blue, world, 'normal');
  const target = BOT_BUILDS.brawler[0];
  blue.gold = ITEM_BY_ID[target].price - 1;
  bot.update(1.1, null);
  check(`bot thiếu vàng mua ${target}: mua nguyên liệu trước`, blue.items.length === 1 && (ITEM_BY_ID[target].from || []).includes(blue.items[0]), `(${blue.items.join()})`);
  blue.gold = 5000;
  bot.update(1.1, null);
  check('đủ vàng: ghép thành món lớn', blue.items[0] === target && blue.items.length === 1, `(${blue.items.join()})`);
}


console.log('\n[Vàng] Bot mua đồ');
{
  const { world, blue, red } = arena();
  red.position.set(0, 0, -60);
  const bot = new BotController(blue, world, 'normal');
  blue.gold = 2000;
  bot.update(1.1, null);
  const build = BOT_BUILDS.brawler;
  check('bot mua món đầu tiên trong danh sách', blue.items[0] === build[0], `(${blue.items.join()})`);
  for (let i = 0; i < 5; i++) bot.update(1.1, null);
  check('bot mua tiếp theo thứ tự khi đủ vàng', blue.items.join() === build.slice(0, blue.items.length).join() && blue.items.length >= 2, `(${blue.items.join()}, còn ${blue.gold})`);
  blue.takeDamage(99999, 'basic', null);
  blue.gold = 5000;
  for (let i = 0; i < 6; i++) bot.update(1.1, null);
  check('bot mua cả lúc đang chết, tối đa 4 món', blue.items.length === GOLD.maxItems);
  check('mọi tướng có danh sách mua đồ hợp lệ', Object.values(BOT_BUILDS).every(b => b.length === GOLD.maxItems && b.every(id => ITEM_BY_ID[id])));
}
check(`thua khi chết ${MATCH.deathsToLose} mạng`, MATCH.deathsToLose === 8);


console.log('\n[Chỉ báo] Dựng được vùng ngắm cho cả 7 tướng');
{
  let ok = true;
  try {
    for (const id of ['brawler', 'mage', 'tyrant', 'golem', 'archer', 'vampire', 'beast', 'flame']) {
      const ind = new SkillIndicatorManager(new THREE.Scene(), id);
      for (const k of ['Z', 'X', 'C']) {
        for (const recast of [false, true]) {
          ind.show(k, recast);
          ind.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(5, 0, -30));
        }
      }
    }
    const ind = new SkillIndicatorManager(new THREE.Scene(), 'vampire');
    ind.show('X', true);
    check('Ma Quân Huyết Cuồng: X hiện vệt tốc biến', ind.currentPart === 'X+' && ind.parts['X+'].root.visible && !ind.parts.X.root.visible);
  } catch (e) { ok = false; console.log(e); }
  check('không lỗi', ok);
}

console.log('\n[Tên] Tên riêng · danh hiệu, tên chiêu');
{
  const { CHAMPIONS, champLabel } = await import('./src/skillConfig.js');
  const all = Object.values(CHAMPIONS);
  check('mọi tướng có tên riêng & danh hiệu', all.every(c => c.name && c.title));
  check('mọi chiêu có tên', all.every(c => c.basic.name && ['Z', 'X', 'C'].every(k => c.skills[k].name)));
  check('tên tướng không trùng tên chiêu', all.every(c => !['Z', 'X', 'C'].some(k => c.skills[k].name === c.name)));
  check('Bạo Quân hiệu Thiên Vương', champLabel(CHAMPIONS.tyrant) === 'Solva · Thiên Vương'); // đổi tên tiếng Anh 01/12/2026
  check('chỉ Bạo Quân mang chữ "Vương" trong danh hiệu', all.filter(c => c.title.includes('Vương')).map(c => c.id).join() === 'tyrant');
  check('chiêu cuối Bạo Quân: thường / đủ Thiên Quang', CHAMPIONS.tyrant.skills.C.name === 'Liệt Nhật Thiên Phạt' && CHAMPIONS.tyrant.skills.C.empoweredName === 'Thiên Vương Phán Quyết');
  check('Hộ Vệ: Z là Bắt Cóc, X lần 2 là Thạch Thủ Quật', CHAMPIONS.golem.skills.Z.name === 'Bắt Cóc' && CHAMPIONS.golem.skills.X.recastName === 'Thạch Thủ Quật');
  // Bắn tia đủ Thiên Quang thì báo cho giao diện
  const ty = new SunTyrant(new THREE.Scene(), { team: 'blue' });
  const fired = [];
  ty.onBeamFire = (e) => fired.push(e);
  ty.radiance = TYRANT_SKILLS.PASSIVE.maxLevel;
  ty.castSkill('C', new THREE.Vector3(0, 0, -10), null, [], null);
  for (let t = 0; t < TYRANT_SKILLS.C.chargeTime + 0.1; t += 1 / 60) ty.update(1 / 60, null, [], null);
  check('bắn tia đủ Thiên Quang: báo giao diện hiện "Thiên Vương Phán Quyết"', fired.length === 1 && fired[0] === true);
}

console.log('\n[Băng Tâm] Hàn Thủy Y Nữ: vùng băng, hoa sen đóng băng, 2 sóng ép, nội tại hồi máu');
{
  const { FrostHealer } = await import('./src/frost.js');
  const { FROST_SKILLS: F, FROST_STATS: FS } = await import('./src/skillConfig.js');
  const setup = () => {
    const scene = new THREE.Scene();
    const world = new World();
    const fr = world.add(new FrostHealer(scene, { team: 'blue' }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    fr.position.set(0, 0, 0);
    fr.facingAngle = Math.PI; // nhìn về -Z
    return { scene, world, fr, foe };
  };
  const run = (world, units, seconds) => {
    const dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) { for (const u of units) u.update(dt, null, world, null); world.update(dt); }
  };
  const ready = (fr) => { fr.cdZ = fr.cdX = fr.cdC = 0; fr.mana.current = fr.mana.max; fr.castPoseTimer = 0; };

  {
    const { fr } = setup();
    check(`máu ${FS.maxHp}, đánh thường tầm ${F.M1.range}m`, fr.health.max === FS.maxHp && fr.kit.M1.range === F.M1.range);
  }
  // Z: vùng băng làm chậm kẻ địch trong vùng, ngoài vùng không
  {
    const { world, fr, foe } = setup();
    foe.position.set(0, 0, -10);
    const far = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    far.position.set(0, 0, -10 - F.Z.radius - 4);
    check('Z tung được', fr.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null));
    run(world, [fr, foe, far], 0.5);
    check(`Z: kẻ địch trong vùng bị chậm ${F.Z.slow * 100}%`, foe.isSlowed && Math.abs(foe.slowFactor - (1 - F.Z.slow)) < 1e-9);
    check('Z: kẻ địch ngoài vùng không bị chậm', !far.isSlowed);
    check('Z: không gây sát thương', foe.health.current === foe.health.max);
    run(world, [fr, foe, far], F.Z.duration + 0.3);
    check('Z: hết thời gian thì vùng tan, hết chậm', fr.fields.length === 0 && !foe.isSlowed);
  }
  // X: hoa sen - chưa nở thì chưa đóng băng; nở thì đóng băng + sát thương; ngoài vùng không trúng
  {
    const { world, fr, foe } = setup();
    foe.position.set(F.X.radius - 0.5, 0, -8);
    const out = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    out.position.set(-(F.X.radius + 2.5), 0, -8);
    check('X tung được', fr.castSkill('X', new THREE.Vector3(0, 0, -8), null, world, null));
    run(world, [fr, foe, out], F.X.delay - 0.1);
    check('X: hoa chưa nở thì chưa đóng băng', !foe.isControlled && foe.health.current === foe.health.max);
    run(world, [fr, foe, out], 0.15);
    check(`X: nở thì đóng băng ${F.X.freeze}s + ${F.X.damage} sát thương (vùng to ${F.X.radius}m)`, foe.status.isStunned && Math.abs(foe.health.max - foe.health.current - F.X.damage) < 2, `(mất ${foe.health.max - foe.health.current})`);
    check('X: có khối băng bọc kẻ bị đóng băng', fr.frozen.some(f => f.target === foe));
    check('X: ngoài vùng không trúng', !out.isControlled && out.health.current === out.health.max);
    run(world, [fr, foe, out], F.X.freeze + 0.2);
    check('X: hết đóng băng thì khối băng vỡ', !foe.isControlled && fr.frozen.length === 0);
  }
  // X: né được - chạy ra khỏi vùng trước khi hoa nở
  {
    const { world, fr, foe } = setup();
    foe.position.set(0, 0, -8);
    fr.castSkill('X', new THREE.Vector3(0, 0, -8), null, world, null);
    foe.position.set(F.X.radius + 2, 0, -8);
    run(world, [fr, foe], F.X.delay + 0.1);
    check('X: chạy khỏi vùng trước khi hoa nở thì né được', foe.health.current === foe.health.max);
  }
  // C: 2 sóng ép - kẻ địch giữa 2 sóng bị cuốn về đường giữa, trúng sát thương + choáng
  {
    const { world, fr, foe } = setup();
    ready(fr);
    const center = new THREE.Vector3(0, 0, -10);
    foe.position.set(F.C.sideDistance - 1.5, 0, -10); // lệch sang 1 bên, ngoài vùng đập
    const outside = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    outside.position.set(F.C.sideDistance + 5, 0, -10);
    check('C tung được', fr.castSkill('C', center, null, world, null));
    run(world, [fr, foe, outside], F.C.travelTime + 0.05);
    check('C: kẻ địch bị sóng cuốn về đường giữa', Math.abs(foe.position.x) <= F.C.crushHalfWidth, `(x = ${foe.position.x.toFixed(2)})`);
    check(`C: 2 sóng đập nhau ${F.C.damage} sát thương + choáng`, Math.abs(foe.health.max - foe.health.current - F.C.damage) < 2 && foe.status.isStunned, `(mất ${foe.health.max - foe.health.current})`);
    check('C: kẻ địch ngoài 2 sóng không bị ảnh hưởng', outside.health.current === outside.health.max && Math.abs(outside.position.x - (F.C.sideDistance + 5)) < 1e-6);
  }
  // C: sóng đi qua bản thân thì hồi máu
  {
    const { world, fr, foe } = setup();
    ready(fr);
    foe.position.set(30, 0, 30);
    fr.health.current = 1000;
    // Điểm hợp sóng ngay cạnh mình: bản thân nằm trong vùng sóng quét
    fr.castSkill('C', new THREE.Vector3(0, 0, -0.5), null, world, null);
    const hp0 = fr.health.current;
    run(world, [fr, foe], F.C.travelTime + 0.1);
    check(`C: sóng đi qua bản thân hồi ${F.C.allyHeal} máu`, fr.health.current - hp0 >= F.C.allyHeal - 1, `(hồi ${Math.round(fr.health.current - hp0)})`);
  }
  // Nội tại: 3 phát trúng tướng địch -> phát kế tiếp hồi máu; trúng lính không tích giọt
  {
    const { world, fr, foe } = setup();
    foe.position.set(0, 0, -6);
    foe.health.max = foe.health.current = 99999;
    fr.health.current = 1000;
    const shoot = () => { fr.attackCooldown = 0; fr.isPunching = false; fr.faceTowards(foe.position); fr.punch(null, world); run(world, [fr, foe], 0.5); };
    for (let i = 0; i < F.PASSIVE.dropsNeeded; i++) shoot();
    check(`nội tại: ${F.PASSIVE.dropsNeeded} phát trúng tướng thì đủ giọt nước`, fr.drops === F.PASSIVE.dropsNeeded && fr.isCharged);
    const hp0 = fr.health.current;
    shoot();
    check(`nội tại: phát kế tiếp hồi ${F.PASSIVE.heal} máu & dùng hết giọt`, fr.health.current - hp0 >= F.PASSIVE.heal - 1 && fr.drops === 0, `(hồi ${Math.round(fr.health.current - hp0)}, giọt ${fr.drops})`);
  }
  {
    const { world, fr, foe } = setup();
    foe.position.set(40, 0, 40); // tướng địch đứng xa, khỏi đỡ đạn
    const mn = world.add(new Minion(new THREE.Scene(), 'red', 'melee', new THREE.Vector3(0, 0, -6)));
    mn.position.set(0, 0, -6);
    fr.attackCooldown = 0; fr.faceTowards(mn.position); fr.punch(null, world); run(world, [fr], 0.5);
    check('nội tại: bắn trúng lính không tích giọt nước', fr.drops === 0);
  }
  // Máy khách chơi qua mạng: chỉ vẽ, không gây sát thương / đẩy
  {
    const { world, fr, foe } = setup();
    world.puppet = true;
    ready(fr);
    foe.position.set(3, 0, -10);
    fr.replaying = true;
    fr.castSkill('C', new THREE.Vector3(0, 0, -10), null, world, null);
    fr.replaying = false;
    run(world, [fr, foe], F.C.travelTime + 0.1);
    check('máy khách: sóng không đẩy, không trừ máu (chỉ vẽ)', foe.position.x === 3 && foe.health.current === foe.health.max);
  }
}

console.log('\n[Ảnh Sát] Nguyệt Ảnh Phi Tiêu: 2 dạng trăng, tốc biến quạt, vòng phi tiêu, Ảnh Ấn');
{
  const { MoonShadow } = await import('./src/shadow.js');
  const { SHADOW_SKILLS: S, SHADOW_STATS: SS } = await import('./src/skillConfig.js');
  const setup = () => {
    const scene = new THREE.Scene();
    const world = new World();
    const sh = world.add(new MoonShadow(scene, { team: 'blue' }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    sh.position.set(0, 0, 0);
    sh.facingAngle = Math.PI; // nhìn về -Z
    foe.health.max = foe.health.current = 99999;
    return { scene, world, sh, foe };
  };
  const run = (world, units, seconds) => {
    const dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) { for (const u of units) u.update(dt, null, world, null); world.update(dt); }
  };
  const ready = (sh) => { sh.cdZ = sh.cdX = sh.cdC = 0; sh.mana.current = sh.mana.max; sh.castPoseTimer = 0; };
  const lost = (u) => u.health.max - u.health.current;
  const near = (u, amount) => Math.abs(lost(u) - amount) <= 12; // mục tiêu tự hồi máu trong lúc chờ
  const shoot = (sh, world, foe, units, wait = 0.6) => {
    sh.attackCooldown = 0; sh.isPunching = false; sh.castPoseTimer = 0; sh.comboIndex = 0;
    sh.faceTowards(foe.position); sh.punch(null, world); run(world, units, wait);
  };

  {
    const { sh } = setup();
    check(`máu ${SS.maxHp}, đánh thường tầm ${S.M1.range}m, bắt đầu ở Trăng Khuất`, sh.health.max === SS.maxHp && sh.kit.M1.range === S.M1.range && sh.form === 'dark');
    check(`Trăng Khuất: sát thương x${S.MOON.darkDamage}, tốc chạy bình thường`, sh.damageMultiplier === S.MOON.darkDamage && sh.moveSpeedMultiplier === 1);
  }
  // C: đổi dạng qua lại, có hồi chiêu
  {
    const { world, sh } = setup();
    ready(sh);
    check('C tung được', sh.castSkill('C', null, null, world, null));
    check(`C: thành Trăng Tròn - sát thương x${S.MOON.fullDamage}, +${S.MOON.fullSpeedBonus * 100}% tốc chạy`, sh.form === 'full' && sh.damageMultiplier === S.MOON.fullDamage && Math.abs(sh.moveSpeedMultiplier - (1 + S.MOON.fullSpeedBonus)) < 1e-9);
    sh.castPoseTimer = 0;
    check(`C: hồi ${S.C.cooldown}s mới đổi lại được`, !sh.castSkill('C', null, null, world, null) && sh.form === 'full');
    // Trăng Tròn chạy nhanh hơn thật
    const p0 = sh.position.clone();
    sh.applyMovement(new THREE.Vector3(1, 0, 0), true, false, 1);
    check('Trăng Tròn: chạy nhanh hơn 20%', Math.abs((sh.position.x - p0.x) - sh.runSpeed * (1 + S.MOON.fullSpeedBonus)) < 1e-6);
    run(world, [sh], S.C.cooldown + 0.1);
    check('C: hết hồi chiêu đổi về Trăng Khuất', sh.castSkill('C', null, null, world, null) && sh.form === 'dark');
    sh.die(null); sh.respawn();
    check('chết / hồi sinh: giữ nguyên dạng trăng', sh.form === 'dark');
  }
  // Đánh thường: Trăng Khuất x1.5
  {
    const { world, sh, foe } = setup();
    foe.position.set(0, 0, -7);
    shoot(sh, world, foe, [sh, foe]);
    const d = Math.round(S.M1.damage * S.MOON.darkDamage);
    check(`Trăng Khuất: phi tiêu ${d} sát thương (x${S.MOON.darkDamage}), cắm 1 Ảnh Ấn`, near(foe, d) && sh.marksOn(foe) === 1, `(mất ${lost(foe)}, ấn ${sh.marksOn(foe)})`);
  }
  // Nội tại: đủ 3 ấn thì nổ thêm, xoá ấn
  {
    const { world, sh, foe } = setup();
    foe.position.set(0, 0, -7);
    for (let i = 0; i < S.PASSIVE.marksNeeded; i++) shoot(sh, world, foe, [sh, foe]);
    const expect = S.PASSIVE.marksNeeded * Math.round(S.M1.damage * S.MOON.darkDamage) + Math.round(S.PASSIVE.burstDamage * S.MOON.darkDamage);
    check(`nội tại: ${S.PASSIVE.marksNeeded} phát trúng thì Ảnh Ấn nổ thêm ${Math.round(S.PASSIVE.burstDamage * S.MOON.darkDamage)}`, near(foe, expect) && sh.marksOn(foe) === 0, `(mất ${lost(foe)}, cần ${expect})`);
    shoot(sh, world, foe, [sh, foe]);
    run(world, [sh, foe], S.PASSIVE.duration + 0.2);
    check('nội tại: không cắm thêm thì ấn tan', sh.marksOn(foe) === 0);
  }
  // Trăng Tròn: tiêu xuyên lính, trúng tướng phía sau; không cắm ấn; sát thương x1.0
  {
    const { world, sh, foe } = setup();
    sh.setForm('full');
    foe.position.set(0, 0, -8);
    const mn = world.add(new Minion(new THREE.Scene(), 'red', 'melee', new THREE.Vector3(0, 0, -4)));
    mn.position.set(0, 0, -4);
    mn.health.max = mn.health.current = 99999;
    shoot(sh, world, foe, [sh, foe]);
    check(`Trăng Tròn: tiêu xuyên lính, trúng cả tướng phía sau (${S.M1.damage})`, near(mn, S.M1.damage) && near(foe, S.M1.damage), `(lính mất ${lost(mn)}, tướng mất ${lost(foe)})`);
    check('Trăng Tròn: không cắm Ảnh Ấn', sh.marksOn(foe) === 0);
  }
  {
    const { world, sh, foe } = setup();
    foe.position.set(0, 0, -8);
    const mn = world.add(new Minion(new THREE.Scene(), 'red', 'melee', new THREE.Vector3(0, 0, -4)));
    mn.position.set(0, 0, -4);
    mn.health.max = mn.health.current = 99999;
    shoot(sh, world, foe, [sh, foe]);
    check('Trăng Khuất: lính đứng chắn đỡ phi tiêu', lost(mn) > 0 && lost(foe) === 0);
  }
  // Trăng Tròn bay nhanh hơn
  {
    const a = setup(), b = setup();
    b.sh.setForm('full');
    for (const s of [a, b]) { s.foe.position.set(0, 0, -10); s.sh.faceTowards(s.foe.position); s.sh.punch(null, s.world); run(s.world, [s.sh], 0.1); }
    check('Trăng Tròn: phi tiêu bay nhanh hơn Trăng Khuất', b.sh.shots.length && a.sh.shots.length && b.sh.shots[0].traveled > a.sh.shots[0].traveled * 1.4);
  }
  // Z: tốc biến tới + phi LIÊN TỤC nhiều loạt hình quạt; Trăng Khuất quạt to, Trăng Tròn tốc biến xa
  const zTotal = (mult) => S.Z.waves * Math.round(S.Z.damagePerWave * mult);
  {
    const { world, sh, foe } = setup();
    ready(sh);
    foe.position.set(0, 0, -S.Z.blinkDark - 8); // thẳng trước mặt, cách chỗ tốc biến tới 8m
    const behind = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    behind.position.set(0, 0, 3);
    check('Z tung được', sh.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null));
    check(`Z Trăng Khuất: tốc biến ${S.Z.blinkDark}m`, Math.abs(sh.position.z + S.Z.blinkDark) < 1e-6);
    run(world, [sh, foe, behind], 0.05);
    check('Z: phi liên tục - mới loạt đầu chưa trúng hết', lost(foe) < zTotal(S.MOON.darkDamage));
    run(world, [sh, foe, behind], 1.2);
    check(`Z Trăng Khuất: trúng đủ ${S.Z.waves} loạt = ${zTotal(S.MOON.darkDamage)}`, near(foe, zTotal(S.MOON.darkDamage)), `(mất ${lost(foe)})`);
    check('Z: kẻ địch sau lưng không trúng', lost(behind) === 0);
    check('Z: phi tiêu bay xong thì dọn sạch', sh.blades.length === 0 && sh.volleys.length === 0);
  }
  {
    const { world, sh, foe } = setup();
    ready(sh);
    foe.position.set(0, 0, -S.Z.blinkDark - (S.Z.fanLengthDark - 1)); // gần cuối tầm quạt Trăng Khuất
    sh.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null);
    run(world, [sh, foe], 1.2);
    check(`Z Trăng Khuất: quạt dài ${S.Z.fanLengthDark}m vẫn trúng ở cuối tầm`, lost(foe) > 0);
  }
  {
    const { world, sh, foe } = setup();
    ready(sh);
    sh.setForm('full');
    // Lệch góc ~70° so với hướng ngắm (ngoài quạt 90° của Trăng Tròn)
    foe.position.set(7.5, 0, -S.Z.blinkFull - 2.7);
    const front = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    front.position.set(0, 0, -S.Z.blinkFull - 6);
    sh.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null);
    check(`Z Trăng Tròn: tốc biến xa hơn (${S.Z.blinkFull}m)`, Math.abs(sh.position.z + S.Z.blinkFull) < 1e-6);
    run(world, [sh, foe, front], 1.2);
    check(`Z Trăng Tròn: kẻ lệch góc không trúng, kẻ phía trước trúng ${zTotal(1)}`, lost(foe) === 0 && near(front, zTotal(1)), `(lệch mất ${lost(foe)}, trước mất ${lost(front)})`);
  }
  // Z: bị giam (Thánh Vực) thì không tốc biến, vẫn phi
  {
    const { world, sh, foe } = setup();
    ready(sh);
    sh.lockMobility(2);
    foe.position.set(0, 0, -5);
    sh.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null);
    run(world, [sh, foe], 1);
    check('Z: bị giam thì đứng nguyên, phi tiêu vẫn trúng', sh.position.length() < 1e-6 && lost(foe) > 0);
  }
  // X: lướt tới ngắn + xoay nhiều vòng phi tiêu liên tục; Trăng Tròn làm chậm
  const xTotal = (mult) => S.X.waves * Math.round(S.X.damagePerWave * mult);
  {
    const { world, sh, foe } = setup();
    ready(sh);
    foe.position.set(3, 0, -S.X.dashDistance); // sát bên cạnh chỗ lướt tới
    const far = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    far.position.set(0, 0, -S.X.dashDistance - (S.X.radius - 0.5)); // gần cuối tầm vòng
    far.health.max = far.health.current = 99999;
    const out = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    out.position.set(-(S.X.radius + 2.5), 0, -S.X.dashDistance);
    check('X tung được', sh.castSkill('X', new THREE.Vector3(0, 0, -10), null, world, null));
    check(`X: lướt tới ${S.X.dashDistance}m (ngắn hơn Z)`, Math.abs(sh.position.z + S.X.dashDistance) < 1e-6 && S.X.dashDistance < S.Z.blinkDark);
    run(world, [sh, foe, far, out], 1.3);
    check(`X Trăng Khuất: trúng đủ ${S.X.waves} vòng = ${xTotal(S.MOON.darkDamage)}, không làm chậm`, near(foe, xTotal(S.MOON.darkDamage)) && !foe.isSlowed, `(mất ${lost(foe)})`);
    check(`X: vòng to ${S.X.radius}m - kẻ ở gần cuối tầm vẫn trúng`, lost(far) > 0);
    check('X: ngoài vòng không trúng', lost(out) === 0);
  }
  {
    const { world, sh, foe } = setup();
    ready(sh);
    sh.setForm('full');
    foe.position.set(0, 0, -S.X.dashDistance - 2);
    sh.castSkill('X', new THREE.Vector3(0, 0, -10), null, world, null);
    run(world, [sh, foe], 0.3);
    check(`X Trăng Tròn: trúng thì chậm ${S.X.slow * 100}%`, foe.isSlowed && Math.abs(foe.slowFactor - (1 - S.X.slow)) < 1e-9);
    run(world, [sh, foe], 1);
    check(`X Trăng Tròn: trúng đủ ${S.X.waves} vòng = ${xTotal(1)}`, near(foe, xTotal(1)), `(mất ${lost(foe)})`);
  }
  // Chơi qua mạng: trạng thái dạng trăng & ấn gửi / nhận được; máy khách không gây sát thương
  {
    const a = setup(), b = setup();
    a.sh.setForm('full');
    a.sh.setMarks(a.foe, 2);
    const ext = a.sh.netExt(a.foe);
    b.sh.applyNetExt(ext, b.foe);
    check('mạng: máy khách nhận đúng dạng trăng & số ấn', b.sh.form === 'full' && b.sh.marksOn(b.foe) === 2);
    b.sh.applyNetCastState({ fm: 0 });
    check('mạng: diễn lại chiêu theo dạng lúc tung', b.sh.form === 'dark');
  }
  {
    const { world, sh, foe } = setup();
    world.puppet = true;
    ready(sh);
    foe.position.set(0, 0, -6);
    sh.replaying = true;
    sh.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null);
    sh.replaying = false;
    run(world, [sh, foe], 0.3);
    check('máy khách: phi tiêu chỉ vẽ, không trừ máu', lost(foe) === 0);
  }
  // Hiệu ứng dọn sạch sau chiêu
  {
    const { world, sh, foe } = setup();
    const before = world.units.length;
    const sceneKids0 = sh.scene.children.length;
    ready(sh);
    foe.position.set(0, 0, -6);
    sh.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null);
    run(world, [sh, foe], 1);
    ready(sh);
    sh.castSkill('X', new THREE.Vector3(0, 0, -10), null, world, null);
    run(world, [sh, foe], 1);
    ready(sh);
    sh.castSkill('C', null, null, world, null);
    run(world, [sh, foe], 1.5);
    check('hiệu ứng chiêu dọn sạch', sh.effects.length === 0 && sh.scene.children.length === sceneKids0 && world.units.length === before, `(effects ${sh.effects.length}, scene ${sh.scene.children.length}/${sceneKids0})`);
  }
}

console.log('\n[Ruby] Tiền ngoài trận: thắng bot 50 / 100 / 150, thắng người 300, thua 10');
{
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const { rubyReward, getRuby, addRuby } = await import('./src/wallet.js');
  check('thắng bot Dễ +50', rubyReward({ diff: 'easy', win: true }).amount === 50);
  check('thắng bot Thường +100', rubyReward({ diff: 'normal', win: true }).amount === 100);
  check('thắng bot Khó +150', rubyReward({ diff: 'hard', win: true }).amount === 150);
  check('thắng người chơi +300', rubyReward({ online: true, diff: 'easy', win: true }).amount === 300);
  check('thua (bot mọi độ khó / người chơi) +10', ['easy', 'normal', 'hard'].every(d => rubyReward({ diff: d, win: false }).amount === 10) && rubyReward({ online: true, win: false }).amount === 10);
  check('ban đầu 0 Ruby', getRuby() === 0);
  addRuby(150); addRuby(10);
  check('cộng dồn & lưu lại trên máy', getRuby() === 160 && store.get('lifeArena.ruby') === '160');
  check('không âm khi trừ quá số dư', addRuby(-1000) === 0);
  globalThis.localStorage = prevLS;
}

console.log('\n[Sự kiện] Ngục Linh Hồn: 7 phòng, nhiệm vụ, xích đứt, skin');
{
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const EV = await import('./src/prisonEvent.js');
  const SK = await import('./src/skins.js');
  const { getRuby } = await import('./src/wallet.js');
  const base = { win: false, online: false, diff: 'normal', champ: 'mage', kills: 0, deaths: 8, champDamage: 0, towers: 0, items: 0 };
  const play = (o) => EV.recordMatch({ ...base, ...o });

  check('7 vị vua, mỗi phòng 3 nhiệm vụ', EV.KINGS.length === 7 && EV.KINGS.every(k => k.missions.length === 3));
  let r = play({ win: true, kills: 3 });
  let st = EV.loadEvent();
  check('thắng 1 trận: nhiệm vụ "Thắng 1 trận" phòng 1 xong, hạ 3/5', st.progress['r1-win'] === 1 && st.progress['r1-kills'] === 3 && st.freed === 0);
  check('hằng ngày: chơi 1 trận chưa đủ, thắng 1 trận +3 Linh Hồn Ấn', st.seals === 3 && st.daily.done.includes('win') && !st.daily.done.includes('play'));
  check('phòng chưa mở không tính tiến độ', !st.progress['r2-play'] && !st.progress['r3-kills']);
  const ruby0 = getRuby();
  r = play({ kills: 2, towers: 1 });
  st = EV.loadEvent();
  check('đủ 3 nhiệm vụ: vị vua 1 yên nghỉ, 1 xích đứt, +150 Ruby', st.freed === 1 && r.rewards.some(x => x.type === 'room' && x.room === 0) && getRuby() - ruby0 === 150);
  check('dư số liệu không tràn sang phòng sau trong cùng trận', !st.progress['r2-play']);
  check('nhiệm vụ cộng dồn sát thương', (play({ champDamage: 12000 }), EV.loadEvent().progress['r2-dmg'] === 12000));
  // Nhảy tới phòng 7 và hoàn thành: skin Gusest + skin Aris
  const s7 = EV.loadEvent();
  s7.freed = 6; s7.progress = { 'r7-hard3': 2, 'r7-streak': 2 }; s7.streak = 2;
  store.set('lifeArena.event.prison', JSON.stringify(s7));
  check('chưa có skin Gusest / Aris', !SK.ownsSkin('brawler-gusest') && !SK.ownsSkin('tyrant-aris'));
  r = play({ win: true, diff: 'hard', champ: 'brawler' });
  st = EV.loadEvent();
  check('phòng 7: thắng bot Khó bằng Hùng Chấn + chuỗi 3 thắng + 3 lần thắng Khó -> xong', st.freed === 7 && EV.allFreed(st));
  check('nhận skin Oriaris Gusest & Shine Emperor Aris', SK.ownsSkin('brawler-gusest') && SK.ownsSkin('tyrant-aris') && r.rewards.some(x => x.type === 'final'));
  check('thua làm đứt chuỗi thắng', (play({ win: false }), EV.loadEvent().streak === 0));
  // Skin: mặc / bỏ, chỉ mặc được skin của đúng tướng & đã có
  check('mặc skin Aris cho Bạo Quân', SK.equipSkin('tyrant', 'tyrant-aris') && SK.equippedSkin('tyrant')?.id === 'tyrant-aris');
  check('không mặc skin Gusest cho tướng khác', !SK.equipSkin('mage', 'brawler-gusest'));
  check('bỏ skin về trang phục gốc', SK.equipSkin('tyrant', null) && SK.equippedSkin('tyrant') === null);
  // Skin áp lên tướng: bảng màu đổi, có áo choàng / hào quang
  const { SunTyrant } = await import('./src/tyrant.js');
  const t1 = new SunTyrant(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['tyrant-aris'] });
  check('tướng mặc skin Aris: bảng màu trắng, có tà áo dài & hào quang', t1.palette.torso === SK.SKINS['tyrant-aris'].palette.torso && t1.palette.legs !== 0xf0c03c && t1.cloth?.length === 6 && !!t1.skinFx);
  t1.updateAnimations(0.016);
  const g1 = new RobloxCharacter(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['tyrant-aris'] });
  check('skin sai tướng thì bỏ qua', !g1.skin && !g1.skinCape);
  globalThis.localStorage = prevLS;
}

console.log('\n[Skin Aris] Chiêu hiệu ứng riêng: chỉ đẹp hơn, sát thương y hệt, dọn sạch hiệu ứng');
{
  const SK = await import('./src/skins.js');
  // Đánh thường 4 đòn, tụ sáng, Z trúng (tốc biến) + Z lần 2, X, C; trả về máu đối thủ mất & số vật thể còn trong scene
  const run = (skin) => {
    const scene = new THREE.Scene();
    const world = new World();
    const ty = world.add(new SunTyrant(scene, { team: 'blue', skin }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    foe.health.max = foe.health.current = 999999;
    foe.hpRegen = 0;
    foe.position.set(0, 0, -10);
    const dt = 1 / 60;
    const step = (sec) => { for (let t = 0; t < sec; t += dt) { ty.update(dt, null, world, null); foe.update(dt, null, world, null); world.update(dt); } };
    const base = scene.children.length;
    const ready = () => { ty.cdZ = ty.cdX = ty.cdC = 0; ty.mana.current = ty.mana.max; ty.castPoseTimer = 0; };
    ty.setGathering(true); ty.gatherHeld = 99; step(0.5); ty.setGathering(false);
    ready(); ty.castSkill('Z', foe.position.clone(), null, world, null); step(0.6);
    ready(); ty.castSkill('Z', foe.position.clone(), null, world, null); step(0.6);
    for (let i = 0; i < 4; i++) { ty.attackCooldown = 0; ty.isPunching = false; ty.faceTowards(foe.position); ty.punch(null, world); step(0.35); }
    ready(); ty.castSkill('X', null, null, world, null); step(0.5);
    ready(); ty.castSkill('C', foe.position.clone(), null, world, null); step(2.0);
    const mid = scene.children.length;
    ty.removeSanctuary(); step(3);
    return { lost: foe.health.max - foe.health.current, extra: scene.children.length - base, mid, ty };
  };
  const plain = run(null);
  const shine = run(SK.SKINS['tyrant-aris']);
  check('skin Aris bật hiệu ứng riêng, bản gốc thì không', shine.ty.shine && !plain.ty.shine);
  check('sát thương y hệt bản gốc', plain.lost > 0 && Math.abs(plain.lost - shine.lost) <= 2, `(gốc ${plain.lost}, Aris ${shine.lost})`);
  check('trong lúc tung chiêu có nhiều hiệu ứng hơn bản gốc', shine.mid > plain.mid, `(gốc ${plain.mid}, Aris ${shine.mid})`);
  check('xong chiêu: dọn sạch hiệu ứng như bản gốc', shine.extra === plain.extra && shine.ty.effects.length === 0, `(gốc +${plain.extra}, Aris +${shine.extra}, còn ${shine.ty.effects.length} hiệu ứng)`);
}

console.log('\n[Skin Vua Đen Vocalt] Chiêu hiệu ứng riêng: chỉ đẹp hơn, sát thương y hệt, dọn sạch hiệu ứng');
{
  const SK = await import('./src/skins.js');
  const run = (skin) => {
    const scene = new THREE.Scene();
    const world = new World();
    const vp = world.add(new BloodVampire(scene, { team: 'blue', skin }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    foe.health.max = foe.health.current = 999999;
    foe.hpRegen = 0;
    foe.position.set(0, 0, -6);
    const dt = 1 / 60;
    const step = (sec) => { for (let t = 0; t < sec; t += dt) { vp.update(dt, null, world, null); foe.update(dt, null, world, null); world.update(dt); } };
    const base = scene.children.length;
    const ready = () => { vp.cdZ = vp.cdX = vp.cdC = 0; vp.mana.current = vp.mana.max; vp.castPoseTimer = 0; };
    let mid = 0;
    const peek = () => { mid = Math.max(mid, scene.children.length); };
    ready(); vp.castSkill('C', foe.position.clone(), null, world, null); step(0.1); peek(); step(0.5);
    ready(); vp.castSkill('Z', foe.position.clone(), null, world, null); step(0.1); peek(); step(0.8);
    ready(); vp.castSkill('X', null, null, world, null); step(0.15); peek(); step(0.6);
    vp.castPoseTimer = 0; vp.blinkGap = 0; vp.castSkill('X', foe.position.clone().setX(4), null, world, null); step(0.6);
    for (let i = 0; i < 4; i++) { vp.attackCooldown = 0; vp.isPunching = false; vp.faceTowards(foe.position); vp.punch(null, world); step(0.35); }
    vp.clearMark(); step(3);
    return { lost: foe.health.max - foe.health.current, extra: scene.children.length - base, mid, vp };
  };
  const plain = run(null);
  const voc = run(SK.SKINS['vampire-vocalt']);
  check('skin Vocalt bật hiệu ứng riêng (máu đỏ -> tím quỷ), bản gốc thì không', voc.vp.vocalt && !plain.vp.vocalt && voc.vp.cBlood !== plain.vp.cBlood);
  check('sát thương y hệt bản gốc', plain.lost > 0 && Math.abs(plain.lost - voc.lost) <= 2, `(gốc ${plain.lost}, Vocalt ${voc.lost})`);
  check('trong lúc tung chiêu có nhiều hiệu ứng hơn (sàn cờ, quân hậu, xích)', voc.mid > plain.mid, `(gốc ${plain.mid}, Vocalt ${voc.mid})`);
  check('xong chiêu: dọn sạch hiệu ứng như bản gốc', voc.extra === plain.extra && voc.vp.effects.length === 0, `(gốc +${plain.extra}, Vocalt +${voc.extra}, còn ${voc.vp.effects.length})`);
  check('mặt mới: mắt mặt nạ sáng theo Huyết Khát (eyeMat là mắt của skin)', voc.vp.eyeMat.color.getHex() === 0xf0d0ff);
}

console.log('\n[Skin Huyết Giáp Cuồng Long] Hắc Giông: màu than hồng + sắt, sát thương y hệt, dọn sạch hiệu ứng, mua bằng Ruby');
{
  const SK = await import('./src/skins.js');
  const { BlackAxolotl } = await import('./src/axolotl.js');
  const skin = SK.SKINS['axolotl-ironblood'];
  const run = (sk) => {
    const scene = new THREE.Scene();
    const world = new World();
    const ax = world.add(new BlackAxolotl(scene, { team: 'blue', skin: sk }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    foe.health.max = foe.health.current = 999999;
    foe.hpRegen = 0;
    foe.position.set(0, 0, -3);
    const dt = 1 / 60;
    const step = (sec) => { for (let t = 0; t < sec; t += dt) { ax.update(dt, null, world, null); foe.update(dt, null, world, null); world.update(dt); } };
    const base = scene.children.length;
    const ready = () => { ax.cdZ = ax.cdX = ax.cdC = 0; ax.mana.current = ax.mana.max; ax.castPoseTimer = 0; };
    let mid = 0;
    const peek = () => { mid = Math.max(mid, scene.children.length); };
    ready(); ax.castSkill('Z', null, null, world, null); step(0.3); peek(); step(3);
    ready(); ax.castSkill('X', foe.position.clone(), null, world, null); step(0.4); peek(); step(1.5);
    foe.position.set(0, 0, -3);
    ready(); ax.rage = 999; ax.castSkill('C', null, null, world, null); step(0.2); peek();
    const dragonLook = ax.dragonParts.filter(p => p.visible).length;
    foe.position.set(0, 0, -4);
    ready(); ax.castSkill('Z', foe.position.clone(), null, world, null); step(1);
    ready(); ax.castSkill('X', null, null, world, null); step(1);
    step(14);
    return { lost: foe.health.max - foe.health.current, extra: scene.children.length - base, mid, ax, dragonLook };
  };
  const plain = run(null);
  const iron = run(skin);
  check('skin đổi màu hiệu ứng (đỏ -> than hồng, có tia lửa & mảnh giáp), bản gốc thì không', iron.ax.fxBlood === 0xff5a1f && plain.ax.fxBlood !== iron.ax.fxBlood && iron.ax.fxShards && iron.ax.fxSpark && !plain.ax.fxSpark);
  check('sát thương y hệt bản gốc', plain.lost > 0 && Math.abs(plain.lost - iron.lost) <= 2, `(gốc ${plain.lost}, Huyết Giáp ${iron.lost})`);
  check('trong lúc tung chiêu có nhiều hiệu ứng hơn (tia lửa)', iron.mid > plain.mid, `(gốc ${plain.mid}, Huyết Giáp ${iron.mid})`);
  check('xong chiêu: dọn sạch hiệu ứng như bản gốc', iron.extra === plain.extra && iron.ax.effects.length === 0, `(gốc +${plain.extra}, Huyết Giáp +${iron.extra}, còn ${iron.ax.effects.length})`);
  check('hoá rồng: hiện thêm vết nứt dung nham của skin; hết rồng thì ẩn', iron.dragonLook > plain.dragonLook && iron.ax.dragonParts.every(p => !p.visible));
  check('giữ dáng kỳ giông: còn đuôi, mang, mắt đỏ thẫm; có áo choàng & hào quang', iron.ax.tailSegs.length === 5 && iron.ax.gills.length === 6 && iron.ax.eyeMat.color.getHex() === 0xff3020 && !!iron.ax.skinCape && !!iron.ax.skinFx);

  // Mua bằng Ruby
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const W = await import('./src/wallet.js');
  W.addRuby(skin.price - 1);
  check('thiếu Ruby: không mua được', !SK.buySkin(skin.id).ok && !SK.ownsSkin(skin.id));
  W.addRuby(1);
  check('đủ Ruby: mua được, trừ đúng giá, mặc được', SK.buySkin(skin.id).ok && SK.ownsSkin(skin.id) && W.getRuby() === 0 && SK.equipSkin('axolotl', skin.id));
  check('không mua lại lần 2; skin không bán thì từ chối', !SK.buySkin(skin.id).ok && !SK.buySkin('tyrant-aris').ok);
  globalThis.localStorage = prevLS;
}

console.log('\n[Sự kiện đợt 3] Thử Thách Vua, mã quà tặng chéo LIFEQUEST, hiệu ứng hạ gục');
{
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const EV = await import('./src/prisonEvent.js');
  const SK = await import('./src/skins.js');
  const PF = await import('./src/profile.js');
  const GC = await import('./src/giftCode.js');
  const KT = await import('./src/kingTrial.js');
  const { MinionSpawner } = await import('./src/minion.js');
  const { itemHit } = await import('./src/economy.js');

  // --- Mã quà ---
  const g = GC.makeGiftCode('G', 'GUSE');
  check('mã LIFEQUEST -> Life Arena dạng LQ-GXXX-XXXX, tự kiểm tra được', /^LQ-G[A-Z2-9]{3}-[A-Z2-9]{4}$/.test(g) && GC.parseGiftCode(g)?.type === 'G');
  check('nhập không phân biệt hoa thường, thiếu tiền tố / gạch vẫn đọc được', GC.parseGiftCode(g.toLowerCase().replace(/-/g, ' '))?.code === g && GC.parseGiftCode(g.slice(3))?.code === g);
  const bad = g.slice(0, -1) + (g.endsWith('A') ? 'B' : 'A');
  check('sai 1 ký tự kiểm tra: mã bị từ chối', GC.parseGiftCode(bad) === null && GC.parseGiftCode('hello') === null);
  check('mã ngẫu nhiên khác nhau mỗi lần', GC.makeGiftCode('G') !== GC.makeGiftCode('G'));
  check('mã LA (cho LIFEQUEST) không nhận ở Life Arena', !EV.redeemGiftCode(GC.makeGiftCode('A')).ok);
  check('nhập mã LQ: nhận skin Oriaris Gusest', !SK.ownsSkin('brawler-gusest') && EV.redeemGiftCode(g).ok && SK.ownsSkin('brawler-gusest'));
  check('1 mã chỉ dùng 1 lần trên 1 máy', !EV.redeemGiftCode(g).ok);
  check('chưa giải phóng Aris: chưa có mã tặng LIFEQUEST', EV.lifequestCode() === null);

  // --- Thử Thách Vua: kết quả ---
  check('7 thử thách, mỗi vị vua 1 luật', KT.TRIALS.length === 7 && new Set(KT.TRIALS.map(t => t.rule)).size === 7);
  check('chỉ đấu được phòng đang mở & phòng đã giải phóng', EV.trialOpen(EV.loadEvent(), 0) && !EV.trialOpen(EV.loadEvent(), 1));
  let r = EV.completeTrial(0, false);
  check(`thua thử thách: +${KT.TRIAL.loseSeals} Linh Hồn Ấn, phòng chưa giải phóng`, r.some(x => x.type === 'trial' && !x.win) && EV.loadEvent().seals === KT.TRIAL.loseSeals && EV.loadEvent().freed === 0);
  r = EV.completeTrial(0, true);
  check('thắng thử thách phòng đang mở: giải thoát ngay, nhận quà phòng', EV.loadEvent().freed === 1 && r.some(x => x.type === 'room' && x.room === 0) && SK.ownsSkin('golem-wall'));
  check('thắng lần đầu: hiệu ứng hạ gục "Xích Đứt" (tự dùng)', r.some(x => x.type === 'cosmetic') && PF.loadProfile().killfx === 'killfx-chain');
  r = EV.completeTrial(0, true);
  check('đấu lại phòng đã giải phóng: không có quà phòng', !r.some(x => x.type === 'room') && EV.loadEvent().freed === 1);
  check('thử thách phòng chưa mở: không tính', EV.completeTrial(5, true).length === 0 && EV.loadEvent().freed === 1);
  const s6 = EV.loadEvent(); s6.freed = 6; store.set('lifeArena.event.prison', JSON.stringify(s6));
  EV.completeTrial(6, true);
  const lq = EV.lifequestCode();
  check('thắng thử thách phòng 7: Aris tự do, có mã LA tặng LIFEQUEST (giữ nguyên lần sau)', EV.allFreed(EV.loadEvent()) && GC.parseGiftCode(lq)?.type === 'A' && EV.lifequestCode() === lq);

  // --- Thử Thách Vua: luật trong trận ---
  const setup = (room) => {
    const scene = new THREE.Scene();
    const world = new World();
    const me = world.add(new RobloxCharacter(scene, { team: 'blue' }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    me.position.set(0, 0, 0);
    foe.position.set(0, 0, -30);
    const packs = new HealthPackManager(scene, world);
    const spawner = new MinionSpawner(scene, world);
    const ev = [];
    const rules = new KT.TrialRules(room, { scene, world, character: me, enemy: foe, spawner, healthPacks: packs, vfx: null, ui: { announce: (t) => ev.push(t), frost: () => {}, heal: () => {}, shake: () => {} } });
    return { scene, world, me, foe, packs, spawner, rules, ev };
  };
  const step = (o, sec, move = null) => {
    const dt = 1 / 60;
    for (let t = 0; t < sec; t += dt) {
      o.rules.beforeStep();
      if (move) o.me.applyMovement(move, true, false, dt);
      o.me.update(dt, null, o.world, null); o.foe.update(dt, null, o.world, null); o.world.update(dt);
      o.rules.afterStep(dt);
    }
  };
  {
    const o = setup(0);
    check(`linh hồn vua: +${Math.round((KT.TRIAL.botHp - 1) * 100)}% máu`, o.foe.health.max === Math.round(CHAMPION.maxHp * KT.TRIAL.botHp) && o.foe.health.current === o.foe.health.max);
    check(`linh hồn vua: sát thương x${KT.TRIAL.botDamage}`, Math.abs(itemHit(100, 'skill', o.foe, o.me)[0] - 100 * KT.TRIAL.botDamage) < 1e-6 && itemHit(100, 'skill', o.me, o.foe)[0] === 100);
    step(o, KT.RULE.blizzard.every + 0.1);
    check('Gió Bấc: sau 8 giây bị làm chậm + thông báo', o.me.isSlowed && o.ev.length === 1);
  }
  {
    const o = setup(1);
    check('Hạn Hán: không còn gói hồi máu', o.packs.packs.every(p => !p.available));
    o.me.health.current = 1000;
    const base = setup(0);
    base.me.health.current = 1000;
    step(o, 3); step(base, 3);
    const gainDry = o.me.health.current - 1000, gainNormal = base.me.health.current - 1000;
    check('Hạn Hán: hồi máu chậm đi một nửa', gainNormal > 0 && Math.abs(gainDry - gainNormal * 0.5) < 2, `(${gainDry.toFixed(1)} / ${gainNormal.toFixed(1)})`);
  }
  {
    const o = setup(2);
    const dir = new THREE.Vector3(1, 0, 0);
    step(o, 0.3, dir);
    const normal = setup(0);
    step(normal, 0.3, dir);
    check('Mặt Băng: khởi động chậm hơn (trượt theo đà)', o.me.position.x < normal.me.position.x * 0.8, `(${o.me.position.x.toFixed(2)} / ${normal.me.position.x.toFixed(2)})`);
    step(o, 1.5, dir);
    const x0 = o.me.position.x;
    step(o, 0.4);
    check('Mặt Băng: buông phím vẫn trượt thêm', o.me.position.x - x0 > 0.5, `(trượt ${(o.me.position.x - x0).toFixed(2)}m)`);
  }
  {
    const o = setup(3);
    o.foe.health.current = o.foe.health.max * 0.5;
    step(o, 2);
    const h1 = o.foe.health.current;
    step(o, 2);
    check('Rừng Già: không bị đánh 3 giây thì linh hồn vua hồi máu nhanh', o.foe.health.current - h1 > o.foe.health.max * 0.03);
    o.rules.onDamage(o.foe);
    const h2 = o.foe.health.current;
    step(o, 1);
    const natural = o.foe.health.regen + o.foe.health.outOfCombatRegen; // hồi máu tự nhiên của tướng
    check('Rừng Già: vừa bị đánh thì chỉ còn hồi máu tự nhiên', o.foe.health.current - h2 <= natural + 1, `(${(o.foe.health.current - h2).toFixed(0)} / tự nhiên ${natural})`);
  }
  {
    const o = setup(4);
    const hp0 = o.me.health.current;
    step(o, KT.RULE.meteor.every + KT.RULE.meteor.warn + 0.1);
    check('Mưa Thiên Thạch: đứng yên thì trúng thiên thạch', o.me.health.current < hp0 - o.me.health.max * KT.RULE.meteor.damage * 0.8 && o.rules.meteors.length === 0);
  }
  {
    const o = setup(5);
    check('Đêm Đen: tướng địch ngoài 13m không thấy, gần thì thấy', !o.rules.canSee(o.foe) && (o.foe.position.set(0, 0, -10), o.rules.canSee(o.foe)));
  }
  {
    const o = setup(6);
    o.spawner.spawnWave();
    const red = o.spawner.queue.filter(q => q.team === 'red').length, blue = o.spawner.queue.filter(q => q.team === 'blue').length;
    check('Kỵ Sĩ Bắc Ire: phe vua có thêm 2 lính mỗi đợt', red === blue + KT.RULE.knights.extra);
  }
  globalThis.localStorage = prevLS;
}

console.log('\n[Sự kiện đợt 2] 5 skin mới, Cửa hàng Ngục, đổi Ruby, hồ sơ (khung tên / giao diện / danh hiệu)');
{
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const EV = await import('./src/prisonEvent.js');
  const SK = await import('./src/skins.js');
  const PF = await import('./src/profile.js');
  const W = await import('./src/wallet.js');
  const base = { win: false, online: false, diff: 'normal', champ: 'mage', kills: 0, deaths: 8, champDamage: 0, towers: 0, items: 0 };

  check('quà phòng 1 / 3 / 5 là skin Tường Đá, Thuật Gia Hoàng Gia, Người Mang Cờ', EV.KINGS[0].reward.skin === 'golem-wall' && EV.KINGS[2].reward.skin === 'mage-royal' && EV.KINGS[4].reward.skin === 'archer-banner');
  // Giải phóng phòng 1 -> nhận skin Bàn Thạch
  EV.recordMatch({ ...base, win: true, kills: 5, towers: 1 });
  check('giải phóng phòng 1: nhận skin Tường Đá Oriaris', EV.loadEvent().freed === 1 && SK.ownsSkin('golem-wall'));
  // Người chơi đợt 1 đã qua phòng 5 trước khi có skin: vào game là nhận bù
  const st = EV.loadEvent(); st.freed = 5; store.set('lifeArena.event.prison', JSON.stringify(st));
  check('chưa có skin phòng 3, 5', !SK.ownsSkin('mage-royal') && !SK.ownsSkin('archer-banner'));
  EV.checkInDaily();
  check('vào game: nhận bù skin phòng 3, 5 (không nhận skin cửa hàng / Aris)', SK.ownsSkin('mage-royal') && SK.ownsSkin('archer-banner') && !SK.ownsSkin('vampire-vocalt') && !SK.ownsSkin('tyrant-aris'));

  // Cửa hàng Ngục
  check('Aris không bán trong cửa hàng', !EV.PRISON_SHOP.some(x => x.id === 'tyrant-aris'));
  const setSeals = (n) => { const s = EV.loadEvent(); s.seals = n; store.set('lifeArena.event.prison', JSON.stringify(s)); };
  setSeals(10);
  check('thiếu Ấn: không mua được Vua Đen Vocalt', !EV.buyShopItem('vampire-vocalt').ok && !SK.ownsSkin('vampire-vocalt') && EV.loadEvent().seals === 10);
  setSeals(75);
  check('đủ 40 Ấn: mua Vua Đen Vocalt, trừ 40', EV.buyShopItem('vampire-vocalt').ok && SK.ownsSkin('vampire-vocalt') && EV.loadEvent().seals === 35);
  check('mua lại món đã có: không trừ Ấn', !EV.buyShopItem('vampire-vocalt').ok && EV.loadEvent().seals === 35);
  check('mua Sứ Giả Vocalt 30 Ấn', EV.buyShopItem('shadow-envoy').ok && SK.ownsSkin('shadow-envoy') && EV.loadEvent().seals === 5);
  check('mặc được skin mua ở cửa hàng', SK.equipSkin('shadow', 'shadow-envoy') && SK.equippedSkin('shadow')?.id === 'shadow-envoy');
  check('thiếu Ấn mua giao diện 15', !EV.buyShopItem('theme-prison').ok && !PF.ownsCosmetic('theme-prison'));
  // Đổi Ruby lấy Ấn
  W.addRuby(-W.getRuby()); W.addRuby(1050);
  check(`đổi ${EV.RUBY_PER_SEAL} Ruby -> 1 Ấn`, EV.exchangeRuby(1).ok && W.getRuby() === 950 && EV.loadEvent().seals === 6);
  check('không đủ Ruby: không đổi', !EV.exchangeRuby(10).ok && W.getRuby() === 950);
  EV.exchangeRuby(9);
  check('mua giao diện Ngục Linh Hồn: có & tự dùng luôn', EV.buyShopItem('theme-prison').ok && PF.loadProfile().theme === 'theme-prison');
  // Hồ sơ
  check('chưa có khung: không dùng được', !PF.equipCosmetic('frame', 'frame-tyrant') && PF.loadProfile().frame === null);
  PF.grantCosmetic('frame-tyrant');
  check('nhận khung Thiên Cùng Bạo Quân: tự dùng; bỏ khung được', PF.loadProfile().frame === 'frame-tyrant' && PF.equipCosmetic('frame', null) && PF.loadProfile().frame === null);
  check('khung không dùng vào ô giao diện', !PF.equipCosmetic('theme', 'frame-tyrant'));
  check('đổi tên: cắt khoảng trắng, tối đa 16 ký tự, rỗng về mặc định', PF.setPlayerName('  Life   Studio  ') === 'Life Studio' && PF.setPlayerName('x'.repeat(30)).length === 16 && PF.setPlayerName('   ') === PF.DEFAULT_NAME);
  // Giải phóng đủ 7: danh hiệu Người Giải Phóng
  const s7 = EV.loadEvent(); s7.freed = 6; s7.progress = { 'r7-hard3': 2, 'r7-streak': 2 }; s7.streak = 2; store.set('lifeArena.event.prison', JSON.stringify(s7));
  const r7 = EV.recordMatch({ ...base, win: true, diff: 'hard', champ: 'brawler' });
  check('đứt đủ 7 xích: nhận danh hiệu Người Giải Phóng', PF.ownsCosmetic('title-liberator') && PF.loadProfile().title === 'title-liberator' && r7.rewards.some(x => x.type === 'final' && x.title));

  // Skin dựng lên tướng không lỗi
  const { StoneGolem } = await import('./src/golem.js');
  const { WindArcher } = await import('./src/archer.js');
  const { BloodVampire } = await import('./src/vampire.js');
  const { MoonShadow } = await import('./src/shadow.js');
  const tick = (c) => { for (let i = 0; i < 10; i++) c.updateAnimations(0.016); };
  const gw = new StoneGolem(new THREE.Scene(), { team: 'red', skin: SK.SKINS['golem-wall'] });
  tick(gw);
  check('Tường Đá: đá xám nâu, viền vàng (đè màu phe)', gw.palette.accent === SK.SKINS['golem-wall'].palette.accent && gw.materials.some(m => m.color?.getHex?.() === 0x9a8670) && !gw.materials.some(m => m.color?.getHex?.() === 0x8d8a86));
  const mr = new EraserMage(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['mage-royal'] });
  tick(mr);
  check('Thuật Gia Hoàng Gia: áo trắng, bỏ mũ phù thuỷ', mr.palette.torso === 0xfbfbff && mr.head.children.filter(o => o.material?.color?.getHex?.() === 0x241c38).every(o => !o.visible));
  const ab = new WindArcher(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['archer-banner'] });
  tick(ab);
  const arrow = ab.makeArrow();
  check('Người Mang Cờ: bím tóc & cờ sau lưng bay (skinTicks), mũi tên gắn cờ, giấu đuôi ngựa gốc', ab.skinTicks?.length === 2 && arrow.children.length === 4 && !ab.ponytail.visible);
  const vv = new BloodVampire(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['vampire-vocalt'] });
  tick(vv);
  check('Vua Đen Vocalt: 2 xích lắc + 7 quân hậu bay quanh, khí quỷ toả ra', vv.skinTicks?.length === 3 && !!vv.skinFx);
  // Đổi gần hết ngoại hình: đồ gốc (tóc, mặt, áo choàng...) bị giấu, chỉ còn đồ của skin
  const hiddenBase = (c, Cls) => { const base = new Cls(new THREE.Scene(), { team: 'blue' }); return base.head.children.length > 0 && c.head.children.slice(0, base.head.children.length).every(o => !o.visible); };
  check('skin làm lại toàn bộ: mặt & tóc gốc đều bị giấu (Hùng Chấn, Bàn Thạch, Hư Thanh, Phong Linh, Huyết Dạ, Ảnh Sát)', [
    [new RobloxCharacter(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['brawler-gusest'] }), RobloxCharacter],
    [gw, StoneGolem], [mr, EraserMage], [ab, WindArcher], [vv, BloodVampire]
  ].every(([c, Cls]) => hiddenBase(c, Cls)));
  check('màu da riêng theo skin', new RobloxCharacter(new THREE.Scene(), { team: 'blue', skin: SK.SKINS['brawler-gusest'] }).palette.skin === 0xf0c49a && mr.palette.skin === 0xf6dcc6);
  const scene = new THREE.Scene();
  const world = new World();
  const se = world.add(new MoonShadow(scene, { team: 'blue', skin: SK.SKINS['shadow-envoy'] }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
  foe.position.set(0, 0, -6);
  foe.health.max = foe.health.current = 99999;
  check('Sứ Giả Vocalt: phi tiêu trên tay là mắt xích', !!se.shotGeo && se.handStar.geometry === se.shotGeo);
  let disposed = false;
  const origDispose = se.shotGeo.dispose.bind(se.shotGeo);
  se.shotGeo.dispose = () => { disposed = true; origDispose(); };
  const dt = 1 / 60;
  for (let n = 0; n < 3; n++) {
    se.attackCooldown = 0; se.isPunching = false; se.castPoseTimer = 0; se.comboIndex = 0;
    se.faceTowards(foe.position); se.punch(null, world);
    for (let t = 0; t < 0.6; t += dt) { se.update(dt, null, world, null); foe.update(dt, null, world, null); world.update(dt); }
  }
  check('phi tiêu xích bay & trúng mà không huỷ hình dùng chung', foe.health.current < foe.health.max && !disposed);
  se.setMarks(foe, 2);
  check('Ảnh Ấn thành ổ khoá đỏ', se.marks.get(foe)?.meshes.every(m => m.geometry === se.markGeo && m.material.color.getHex() === 0xff3a5a));
  se.setForm('full');
  check('Trăng Tròn: áo tím nhạt thay vì trắng tinh', se.torso.material.color.getHex() === 0xebe3f5);
  globalThis.localStorage = prevLS;
}

console.log('\n[Bot Pháp Sư] Combo kết liễu: Z ngắm ra sau lưng để lao lên, rồi Xóa Trắng');
{
  const run = (oppHp, dist, diff = 'hard') => {
    const scene = new THREE.Scene();
    const world = new World();
    const mg = world.add(new EraserMage(scene, { team: 'blue' }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    mg.position.set(0, 0, 0);
    foe.position.set(0, 0, -dist);
    foe.health.current = oppHp;
    const bot = new BotController(mg, world, diff);
    bot.thinkTimer = 0;
    bot.skillGap = 0; // bot mới tạo chờ 1s trước chiêu đầu
    const casts = [];
    const orig = mg.castSkill.bind(mg);
    mg.castSkill = (key, aim, ...r) => { const ok = orig(key, aim, ...r); if (ok) casts.push({ key, aim: aim?.clone(), z: mg.position.z }); return ok; };
    const dt = 1 / 60;
    let minDist = Infinity;
    for (let t = 0; t < 1.5; t += dt) {
      foe.position.z -= 4 * dt; // đối thủ chạy ra xa
      bot.update(dt, null); mg.update(dt, null, world, null); foe.update(dt, null, world, null); world.update(dt);
      minDist = Math.min(minDist, horizontalDistance(mg.position, foe.position));
    }
    return { casts, minDist };
  };
  const K = MAGE_SKILLS;
  const r = run(K.C.damage - 100, K.C.range + 2.5);
  const z = r.casts.find(c => c.key === 'Z');
  const ci = r.casts.findIndex(c => c.key === 'C');
  check('đối thủ yếu ngoài tầm C: dùng Z ngắm ra sau lưng (lao về phía đối thủ)', !!z && z.aim.z > 0, JSON.stringify(r.casts.map(c => c.key)));
  check('lao lên rồi mới Xóa Trắng (Z trước C)', !!z && ci > r.casts.indexOf(z));
  check('sau cú lao đối thủ vào tầm C', r.minDist <= K.C.range, `(gần nhất ${r.minDist.toFixed(1)}m)`);
  const full = run(CHAMPION.maxHp, K.C.range + 2.5);
  check('đối thủ còn nhiều máu: không lao lên', !full.casts.some(c => c.key === 'Z'));
  const easy = run(K.C.damage - 100, K.C.range + 2.5, 'easy');
  check('mức Dễ không biết combo', !easy.casts.some(c => c.key === 'Z'));
}

// ================= TƯỚNG 11: HẮC GIÔNG · MẶC TRIỀU HUYẾT NHÃN =================
const { BlackAxolotl } = await import('./src/axolotl.js');
const { AXOLOTL_SKILLS, AXOLOTL_STATS, BOT_CHAMPION_POOL: POOL11 } = await import('./src/skillConfig.js');
const HGZ = AXOLOTL_SKILLS.Z, HGX = AXOLOTL_SKILLS.X, HGC = AXOLOTL_SKILLS.C, HGP = AXOLOTL_SKILLS.PASSIVE;
function axoArena() {
  const scene = new THREE.Scene();
  const world = new World();
  const ax = world.add(new BlackAxolotl(scene, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, 0) }));
  const foe = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -50) }));
  ax.position.set(0, 0, 0);
  return { scene, world, ax, foe };
}
const lostA = (u) => u.health.max - u.health.current;

console.log('\n[Hắc Giông] Chỉ số & Z - Lặn Mực');
{
  const { world, ax, foe } = axoArena();
  check(`máu ${AXOLOTL_STATS.maxHp}`, ax.health.max === AXOLOTL_STATS.maxHp);
  check('mọi chiêu hồi ≤ 8s', ['Z', 'X', 'C'].every(k => AXOLOTL_SKILLS[k].cooldown <= 8));
  check('có trong danh sách tướng bot', POOL11.includes('axolotl'));
  check('lặn được', ax.castSkill('Z', null, null, world, null) && ax.isSubmerged);
  check('đang lặn: không bị chọn làm mục tiêu', !world.enemiesOf('red').includes(ax));
  check('đang lặn: phe địch không thấy, phe mình vẫn thấy', !world.canSee('red', ax) && world.canSee('blue', ax));
  check('đang lặn: không nhận sát thương', ax.takeDamage(500, 'skill', foe) === 0 && ax.health.current === ax.health.max);
  check('đang lặn: không đánh thường, không dùng C, vẫn dùng X', !ax.punch(null, world) && !ax.canCast('C') && ax.canCast('X'));
  // Chạy 0.5s khi lặn: x2.5 tốc đi bộ (chạy nước rút không cộng thêm)
  const z0 = ax.position.z;
  runVamp(world, [ax], 0.5, (dt) => ax.applyMovement(new THREE.Vector3(0, 0, -1), true, true, dt));
  const want = ax.walkSpeed * HGZ.speedMultiplier;
  check(`lặn: tốc chạy x${HGZ.speedMultiplier} tốc đi bộ`, Math.abs((z0 - ax.position.z) / 0.5 - want) < 1, `(${((z0 - ax.position.z) / 0.5).toFixed(1)} m/s, muốn ${want.toFixed(1)})`);
  check('lặn nhả vệt mực', ax.inks.length >= 3, `(${ax.inks.length})`);
}
{
  // Vệt mực làm chậm kẻ địch, trồi lên gợn sóng đỏ gây sát thương + hất
  const { world, ax, foe } = axoArena();
  ax.castSkill('Z', null, null, world, null);
  runVamp(world, [ax], 0.2);
  foe.position.set(0.5, 0, 0);
  runVamp(world, [ax, foe], 0.1);
  check(`kẻ địch đứng trong mực chậm ${HGZ.inkSlow * 100}%`, foe.isSlowed && Math.abs(foe.slowRatio - HGZ.inkSlow) < 1e-6);
  foe.position.set(2, 0, 0);
  let controlled = false;
  runVamp(world, [ax, foe], HGZ.duration, () => { if (foe.status.isControlled) controlled = true; });
  check('hết giờ thì trồi lên', !ax.isSubmerged && world.enemiesOf('red').includes(ax));
  check(`trồi lên: gợn sóng -${HGZ.surfaceDamage}`, Math.abs(lostA(foe) - HGZ.surfaceDamage) < 6, `(mất ${lostA(foe).toFixed(0)})`);
  check('gợn sóng hất tung', controlled);
}
{
  // Nội tại Tái Sinh: đang lặn hồi 3%/giây (cộng phần tự hồi máu thường)
  const { world, ax } = axoArena();
  const twin = axoArena().ax; // con giống hệt không lặn: trừ phần tự hồi máu thường
  ax.health.current = 1000; twin.health.current = 1000;
  ax.castSkill('Z', null, null, world, null);
  let shown = 0;
  ax.onHeal = (n) => { shown += n; };
  runVamp(world, [ax], 1.5);
  runVamp(twin.world, [twin], 1.5);
  const want = ax.health.max * HGP.regenPerSecond * 1.5;
  const extra = ax.health.current - twin.health.current;
  check(`lặn: hồi thêm ~${HGP.regenPerSecond * 100}% máu/giây`, Math.abs(extra - want) < want * 0.06, `(+${extra.toFixed(0)}, ~${want.toFixed(0)})`);
  check('hiện số hồi máu', shown > 0);
  // Đứng trên vệt mực của mình (đã trồi lên) vẫn hồi
  runVamp(world, [ax], 0.6);
  const h1 = ax.health.current;
  ax.position.copy(ax.inks[ax.inks.length - 1].pos);
  runVamp(world, [ax], 0.5);
  check('đứng trên vệt mực của mình: vẫn hồi', ax.health.current - h1 >= ax.health.max * HGP.regenPerSecond * 0.5 * 0.9, `(+${(ax.health.current - h1).toFixed(0)})`);
}

console.log('\n[Hắc Giông] X - Xoáy Vĩ Huyết Luân / C - Huyết Triều');
{
  const { world, ax, foe } = axoArena();
  foe.position.set(0, 0, -9);
  check('lao xoáy', ax.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null));
  runVamp(world, [ax], HGX.dashTime + 0.02);
  check(`lao tới ~${HGX.dashDistance}m rồi xoáy`, Math.abs(ax.position.z + HGX.dashDistance) < 0.4 && ax.isSpinning, `(z ${ax.position.z.toFixed(2)})`);
  let slowed = false;
  runVamp(world, [ax, foe], HGX.spinTime + 0.1, () => { if (foe.isSlowed) slowed = true; });
  check(`xoáy ${HGX.ticks} nhịp x ${HGX.damagePerTick}`, Math.abs(lostA(foe) - HGX.ticks * HGX.damagePerTick) < 10, `(mất ${lostA(foe).toFixed(0)})`);
  check('xoáy làm chậm', slowed);
  check('hết xoáy', !ax.isSpinning);
}
{
  // Đang lặn dùng X: trồi lên ngay (gợn sóng) rồi lao
  const { world, ax, foe } = axoArena();
  ax.castSkill('Z', null, null, world, null);
  foe.position.set(0, 0, -2);
  check('đang lặn dùng X được', ax.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null));
  check('X khi lặn: trồi lên ngay + gợn sóng', !ax.isSubmerged && Math.abs(lostA(foe) - HGZ.surfaceDamage) < 6, `(mất ${lostA(foe).toFixed(0)})`);
}
{
  // NỘ: đánh thường / chiêu trúng tướng tích nộ, chưa đầy thì C bị khoá
  const { world, ax, foe } = axoArena();
  const R = AXOLOTL_SKILLS.RAGE;
  check('mới vào: chưa có nộ, C bị khoá', ax.rage === 0 && ax.isSkillBlocked('C') && !ax.canCast('C'));
  foe.position.set(0, 0, -2.5);
  ax.attackCooldown = 0; ax.faceTowards(foe.position);
  ax.punch(null, world);
  check(`đánh thường trúng tướng +${R.perBasic} nộ`, ax.rage === R.perBasic, `(${ax.rage})`);
  foe.position.set(0, 0, -9);
  ax.castSkill('X', new THREE.Vector3(0, 0, -20), null, world, null);
  runVamp(world, [ax, foe], HGX.dashTime + HGX.spinTime + 0.1);
  check(`chiêu trúng +${R.perSkillHit} nộ mỗi lần`, ax.rage === Math.min(R.max, R.perBasic + HGX.ticks * R.perSkillHit), `(${ax.rage})`);
  check('ô C hiện số nộ', ax.stackSlot === 'C' && ax.stackCount === Math.floor(ax.rage));
  ax.rage = 50;
  foe.position.set(60, 0, 0);
  runVamp(world, [ax], R.decayDelay + 1);
  check('không đánh nhau một lúc thì nộ tụt', ax.rage < 50 && ax.rage > 0, `(${ax.rage.toFixed(1)})`);
}
{
  // Sảnh luyện tập: đánh hình nhân cũng tích nộ (người dùng không hoá rồng được vì trước chỉ tính tướng)
  const { scene, world, ax } = axoArena();
  const R = AXOLOTL_SKILLS.RAGE;
  const dummy = world.add(new TrainingDummy(scene, new THREE.Vector3(0, 0, -2.5)));
  ax.faceTowards(dummy.position); ax.attackCooldown = 0;
  ax.punch(null, world);
  check(`đánh hình nhân luyện tập +${R.perBasic} nộ`, ax.rage === R.perBasic, `(${ax.rage})`);
  const m = world.add(new Minion(scene, 'red', 'melee', new THREE.Vector3(0, 0, -2.5)));
  dummy.position.set(40, 0, 0);
  ax.rage = 0; ax.attackCooldown = 0; ax.isPunching = false; ax.faceTowards(m.position);
  ax.punch(null, world);
  check(`đánh lính +${R.perBasic * R.minionFactor} nộ (1/4)`, Math.abs(ax.rage - R.perBasic * R.minionFactor) < 1e-6, `(${ax.rage})`);
}
{
  // C: HOÁ HUYẾT LONG
  const { world, ax, foe } = axoArena();
  ax.rage = HGC.rageNeeded;
  ax.health.current = 1500;
  foe.position.set(0, 0, -4);
  check('đầy nộ: hoá rồng', ax.canCast('C') && ax.castSkill('C', null, null, world, null) && ax.isDragon);
  check('hoá rồng: hết nộ, hồi máu', ax.rage === 0 && ax.health.current >= 1500 + ax.health.max * HGC.heal - 1);
  check(`gầm: -${HGC.roarDamage} quanh người, hất văng`, Math.abs(lostA(foe) - HGC.roarDamage) < 6 && foe.status.isControlled, `(mất ${lostA(foe).toFixed(0)})`);
  check('rồng: Z / X thành chiêu rồng (đổi tên ô)', ax.isRecast('Z') && ax.isRecast('X') && ax.cdZMax === AXOLOTL_SKILLS.DRAGON_Z.cooldown);
  check('rồng: to hơn -> dễ trúng hơn', ax.hitRadius === HGC.hitRadius);
  const before = ax.health.current;
  ax.takeDamage(400, 'skill', foe);
  check(`rồng: nhận ${HGC.damageTaken * 100}% sát thương`, Math.abs(before - ax.health.current - 400 * HGC.damageTaken) < 1, `(mất ${(before - ax.health.current).toFixed(0)})`);
  check('rồng: không dùng lại C', !ax.canCast('C'));
  check('rồng: đánh thường xa hơn', ax.kit.M1.reach === AXOLOTL_SKILLS.DRAGON_M1.reach);
  runVamp(world, [ax], HGC.duration + 0.1);
  check(`hết ${HGC.duration}s: về dạng thường`, !ax.isDragon && !ax.isRecast('Z') && ax.kit.M1.reach === AXOLOTL_SKILLS.M1.reach && ax.hitRadius === CHAMPION.hitRadius && ax.cdZMax === HGZ.cooldown);
}
{
  // RỒNG Z: LONG ĐỘN - lao ngầm xé đất, hất tung mọi kẻ trên đường
  const { world, ax, foe } = axoArena();
  const DZ = AXOLOTL_SKILLS.DRAGON_Z;
  ax.rage = HGC.rageNeeded;
  ax.castSkill('C', null, null, world, null);
  ax.castPoseTimer = 0;
  foe.position.set(0.8, 0, -7);
  check('Long Độn', ax.castSkill('Z', new THREE.Vector3(0, 0, -30), null, world, null) && !!ax.burrow);
  check('đang lao ngầm: không bị chọn làm mục tiêu', ax.isUntargetable && !world.enemiesOf('red').includes(ax));
  let controlled = false;
  runVamp(world, [ax, foe], DZ.travelTime + 0.05, () => { if (foe.status.isControlled) controlled = true; });
  check(`lao tới ~${DZ.distance}m`, Math.abs(ax.position.z + DZ.distance) < 0.4, `(z ${ax.position.z.toFixed(2)})`);
  check(`xé đất: -${DZ.damage}, hất tung`, Math.abs(lostA(foe) - DZ.damage) < 6 && controlled, `(mất ${lostA(foe).toFixed(0)})`);
  check(`hồi chiêu rồng ${DZ.cooldown}s`, Math.abs(ax.cdZ - DZ.cooldown + DZ.travelTime + 0.05) < 0.1, `(${ax.cdZ.toFixed(2)})`);
}
{
  // RỒNG X: LONG VĨ - quật đuôi một vòng, trúng cả kẻ đứng sau lưng
  const { scene, world, ax, foe } = axoArena();
  const DX = AXOLOTL_SKILLS.DRAGON_X;
  const foe2 = world.add(new RobloxCharacter(scene, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, 5) }));
  foe2.position.set(0, 0, 5);
  ax.rage = HGC.rageNeeded;
  ax.castSkill('C', null, null, world, null);
  foe.position.set(0, 0, -6); foe.health.current = foe.health.max; // (gầm đã đẩy văng -> đặt lại)
  foe2.position.set(0, 0, 5); foe2.health.current = foe2.health.max;
  ax.castPoseTimer = 0;
  check('Long Vĩ', ax.castSkill('X', null, null, world, null) && !!ax.sweep);
  runVamp(world, [ax, foe, foe2], DX.sweepTime + 0.3);
  check(`quật đuôi vòng ${DX.radius}m: trúng cả trước mặt lẫn sau lưng -${DX.damage}`, Math.abs(lostA(foe) - DX.damage) < 6 && Math.abs(lostA(foe2) - DX.damage) < 6, `(${lostA(foe).toFixed(0)} / ${lostA(foe2).toFixed(0)})`);
  check('đẩy văng + làm chậm', horizontalDistance(foe.position, ax.position) > 6.5 && (foe.isSlowed || foe2.isSlowed));
  check('vệt quét tan', !ax.sweep);
}
{
  // Chết khi đang là rồng: về dạng thường
  const { world, ax } = axoArena();
  ax.rage = HGC.rageNeeded;
  ax.castSkill('C', null, null, world, null);
  ax.health.current = 1;
  ax.takeDamage(100, 'skill', null);
  check('chết khi là rồng: về dạng thường', ax.isDead && !ax.isDragon && ax.kit === AXOLOTL_SKILLS);
}

console.log('\n[Trận] Bot Hắc Giông');
{
  const { scene, world, blue } = arena();
  const red = world.add(new BlackAxolotl(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -14);
  const p = new ProjectileManager(new THREE.Scene());
  let usedZ = false, usedX = false, minHp = Infinity;
  tick(world, [blue, red], p, 25, (dt) => {
    bot.update(dt, null);
    minHp = Math.min(minHp, blue.isDead ? 0 : blue.health.current);
    if (red.submergeTimer > 0) usedZ = true;
    if (red.xDash || red.spinTimer > 0) usedX = true;
  });
  check('bot Hắc Giông gây sát thương', minHp < CHAMPION.maxHp - 1000, `(máu thấp nhất ${minHp.toFixed(0)})`);
  check('bot dùng Z (lặn), X (xoáy)', usedZ && usedX, `(Z ${usedZ} X ${usedX})`);
}
{
  // Gần đầy nộ: đánh vài đòn là đầy -> hoá rồng, dùng Long Độn / Long Vĩ
  const { scene, world, blue } = arena();
  const red = world.add(new BlackAxolotl(scene, { team: 'red' }));
  const bot = new BotController(red, world, 'hard');
  blue.position.set(0, 0, 0);
  red.position.set(0, 0, -10);
  red.rage = AXOLOTL_SKILLS.RAGE.max - 10;
  const p = new ProjectileManager(new THREE.Scene());
  let dragon = false, dragonSkill = false;
  tick(world, [blue, red], p, 20, (dt) => {
    bot.update(dt, null);
    if (red.isDragon) dragon = true;
    if (red.burrow || red.sweep) dragonSkill = true;
  });
  check('bot đầy nộ thì hoá rồng, dùng chiêu rồng', dragon && dragonSkill, `(rồng ${dragon}, chiêu rồng ${dragonSkill})`);
}
{
  // Bot không nhắm được Hắc Giông đang lặn
  const { scene, world, blue } = arena();
  const ax = world.add(new BlackAxolotl(scene, { team: 'red' }));
  ax.position.set(0, 0, -4); blue.position.set(0, 0, 0);
  const bot = new BotController(blue, world, 'hard');
  ax.castSkill('Z', null, null, world, null);
  check('bot không chọn được mục tiêu đang lặn', bot.pickTarget() !== ax);
}

console.log('\n[Campa] Ngân Chung Thánh Nữ: hào quang giáp, sóng âm hồi máu, chuông vàng, thánh ca');
const { BellPriestess } = await import('./src/bell.js');
const { BELL_SKILLS: BL, BELL_STATS: BLS, ARMOR_BUFF, CHAMP_SHOP, BOT_CHAMPION_POOL: POOL12, CHAMPIONS: CH12 } = await import('./src/skillConfig.js');
{
  const setup = () => {
    const scene = new THREE.Scene();
    const world = new World();
    const bl = world.add(new BellPriestess(scene, { team: 'blue' }));
    const ally = world.add(new RobloxCharacter(scene, { team: 'blue' }));
    const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
    bl.position.set(0, 0, 0);
    bl.facingAngle = Math.PI; // nhìn về -Z
    ally.position.set(40, 0, 40);
    foe.position.set(-40, 0, -40);
    return { scene, world, bl, ally, foe };
  };
  const run = (world, units, seconds) => {
    const dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) { for (const u of units) u.update(dt, null, world, null); world.update(dt); }
  };
  const ready = (b) => { b.cdZ = b.cdX = b.cdC = 0; b.mana.current = b.mana.max; b.castPoseTimer = 0; };
  // Sát thương thật nhận vào khi bị đánh `amount` (không cho chết)
  const hitFor = (u, amount) => { const h0 = u.health.current; u.takeDamage(amount, 'skill', null); const got = h0 - u.health.current; u.health.current = h0; return got; };

  {
    const { bl } = setup();
    check(`máu ${BLS.maxHp}, đánh thường tầm ${BL.M1.range}m`, bl.health.max === BLS.maxHp && bl.kit.M1.range === BL.M1.range);
    check('mọi chiêu hồi ≤ 8s', ['Z', 'X', 'C'].every(k => BL[k].cooldown <= 8));
    check('có trong danh sách tướng bot + cửa hàng (1400 Ruby)', POOL12.includes('bell') && CHAMP_SHOP.prices.bell === 1400 && !!CH12.bell);
  }
  // Nội tại: hào quang giáp cho bản thân + đồng đội ở gần; kẻ địch / đồng đội xa không có
  {
    const { world, bl, ally, foe } = setup();
    ally.position.set(BL.PASSIVE.radius - 1, 0, 0);
    const farAlly = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'blue' }));
    farAlly.position.set(BL.PASSIVE.radius + 5, 0, 0);
    foe.position.set(-2, 0, 0);
    run(world, [bl, ally, foe, farAlly], 0.1);
    const exp = 1000 * (1 - BL.PASSIVE.armor);
    check(`nội tại: bản thân +${BL.PASSIVE.armor * 100}% giáp (1000 -> ${exp})`, Math.abs(hitFor(bl, 1000) - exp) < 0.5, `(nhận ${hitFor(bl, 1000)})`);
    check('nội tại: đồng đội trong hào quang cũng có giáp', Math.abs(hitFor(ally, 1000) - exp) < 0.5);
    check('nội tại: đồng đội ngoài hào quang không có', hitFor(farAlly, 1000) === 1000);
    check('nội tại: kẻ địch đứng gần không có', hitFor(foe, 1000) === 1000);
    ally.position.set(30, 0, 0);
    run(world, [bl, ally, foe], 0.4);
    check('nội tại: ra khỏi hào quang là hết giáp', hitFor(ally, 1000) === 1000);
  }
  // Trần giáp: buff cộng dồn tối đa ARMOR_BUFF.cap; cộng giáp đồ tối đa totalCap
  {
    const { bl } = setup();
    const u = new RobloxCharacter(new THREE.Scene(), { team: 'blue' });
    u.applyArmorBuff('a', 0.3, 5); u.applyArmorBuff('b', 0.2, 5); u.applyArmorBuff('c', 0.06, 5);
    check(`giáp buff cộng dồn có trần ${ARMOR_BUFF.cap * 100}%`, Math.abs(u.buffArmor - ARMOR_BUFF.cap) < 1e-9 && Math.abs(hitFor(u, 1000) - 1000 * (1 - ARMOR_BUFF.cap)) < 0.5);
    u.items = ['dragon', 'dragon', 'dragon']; u.applyItems();
    check(`giáp đồ + buff tối đa ${ARMOR_BUFF.totalCap * 100}%`, Math.abs(hitFor(u, 1000) - 1000 * (1 - ARMOR_BUFF.totalCap)) < 0.5, `(nhận ${hitFor(u, 1000)})`);
    u.applyArmorBuff('a', 0.1, 1);
    check('cùng nguồn: giữ giá trị lớn hơn, không cộng 2 lần', u.armorBuffs.a.ratio === 0.3 && Object.keys(u.armorBuffs).length === 3);
    u.die();
    check('chết thì mất hết buff giáp', u.buffArmor === 0);
    void bl;
  }
  // Z: sóng âm - kẻ địch trong dải sóng mất máu + chậm, đồng đội bị sóng đi qua hồi máu, bản thân hồi ngay
  {
    const { world, bl, ally, foe } = setup();
    ready(bl);
    bl.health.current = 1500;
    ally.health.current = 1000;
    foe.position.set(0, 0, -8);
    ally.position.set(1.5, 0, -5);
    const side = world.add(new RobloxCharacter(new THREE.Scene(), { team: 'red' }));
    side.position.set(BL.Z.widthEnd + 4, 0, -8);
    const hp0 = bl.health.current;
    check('Z tung được', bl.castSkill('Z', new THREE.Vector3(0, 0, -10), null, world, null));
    check(`Z: bản thân hồi ${BL.Z.heal} máu ngay`, bl.health.current - hp0 >= BL.Z.heal - 1);
    run(world, [bl, ally, foe, side], BL.Z.range / BL.Z.speed + 0.1);
    check(`Z: kẻ địch trúng sóng mất ${BL.Z.damage} máu + chậm`, Math.abs(foe.health.max - foe.health.current - BL.Z.damage) < 3 && foe.isSlowed, `(mất ${foe.health.max - foe.health.current})`);
    check(`Z: đồng đội bị sóng đi qua hồi ${BL.Z.heal} máu`, ally.health.current - 1000 >= BL.Z.heal - 1, `(hồi ${Math.round(ally.health.current - 1000)})`);
    check('Z: kẻ địch ngoài dải sóng không trúng', side.health.current === side.health.max && !side.isSlowed);
    check('Z: sóng bay hết tầm thì biến mất', bl.waves.length === 0);
  }
  // X: úp chuông lên đồng đội gần điểm ngắm - giáp + giải choáng, kẻ địch sát cạnh bị đẩy lùi + mất máu
  {
    const { world, bl, ally, foe } = setup();
    ready(bl);
    ally.position.set(0, 0, -8);
    foe.position.set(0, 0, -10);
    ally.applyStun(3);
    check('X tung được', bl.castSkill('X', new THREE.Vector3(0.5, 0, -8.5), null, world, null));
    check('X: đồng đội hết choáng ngay', !ally.isControlled);
    check(`X: đồng đội +${BL.X.armor * 100}% giáp`, ally.hasArmorBuff('bellWard') && Math.abs(hitFor(ally, 1000) - 1000 * (1 - BL.X.armor)) < 0.5);
    run(world, [bl, ally, foe], 0.3);
    check(`X: chuông chạm đất - kẻ địch sát cạnh mất ${BL.X.ringDamage} máu + bị đẩy lùi`, Math.abs(foe.health.max - foe.health.current - BL.X.ringDamage) < 3 && foe.position.z < -10.5, `(mất ${foe.health.max - foe.health.current}, z ${foe.position.z.toFixed(2)})`);
    run(world, [bl, ally, foe], BL.X.duration);
    check('X: hết thời gian thì hết giáp, chuông tan', !ally.hasArmorBuff('bellWard') && bl.wards.length === 0);
  }
  {
    const { world, bl, ally } = setup();
    ready(bl);
    ally.position.set(30, 0, 0); // ngoài tầm
    bl.castSkill('X', new THREE.Vector3(30, 0, 0), null, world, null);
    check('X: không có đồng đội gần điểm ngắm (trong tầm) thì úp lên bản thân', bl.hasArmorBuff('bellWard') && !ally.hasArmorBuff('bellWard'));
    bl.applySlow(0.5, 3);
    ready(bl);
    bl.castSkill('X', bl.position.clone(), null, world, null);
    check('X: lên bản thân giải được chậm', !bl.isSlowed);
  }
  // C: thánh ca - tiếng chuông mở màn + mất máu theo nhịp cho kẻ địch; phe mình hồi máu + giáp
  {
    const { world, bl, ally, foe } = setup();
    ready(bl);
    const center = new THREE.Vector3(0, 0, -6);
    foe.position.set(1, 0, -7);
    foe.health.max = foe.health.current = 99999;
    ally.position.set(-1, 0, -5);
    ally.health.current = 1000;
    check('C tung được', bl.castSkill('C', center, null, world, null));
    check(`C: tiếng chuông mở màn ${BL.C.burstDamage} sát thương`, Math.abs(foe.health.max - foe.health.current - BL.C.burstDamage) < 1);
    run(world, [bl, ally, foe], 0.3);
    check('C: kẻ địch trong vùng bị chậm', foe.isSlowed);
    check(`C: đồng đội trong vùng +${BL.C.armor * 100}% giáp`, ally.hasArmorBuff('bellHymn'));
    run(world, [bl, ally, foe], BL.C.duration);
    const ticks = Math.floor(BL.C.duration / BL.C.tick);
    const lost = foe.health.max - foe.health.current;
    const expLost = BL.C.burstDamage + ticks * BL.C.damagePerTick;
    check(`C: kẻ địch mất ~${expLost} máu cả chiêu`, Math.abs(lost - expLost) <= BL.C.damagePerTick + 5, `(mất ${Math.round(lost)})`);
    const healed = ally.health.current - 1000;
    check(`C: đồng đội hồi ~${Math.round(ticks * BL.C.healPerTick * ally.health.max)} máu`, healed >= (ticks - 1) * BL.C.healPerTick * ally.health.max, `(hồi ${Math.round(healed)})`);
    check('C: hết thời gian thì vùng tan, hết chậm / giáp', bl.hymns.length === 0 && !foe.isSlowed && !ally.hasArmorBuff('bellHymn'));
  }
  // Máy khách chơi qua mạng: chỉ vẽ - không trừ máu, không buff
  {
    const { world, bl, ally, foe } = setup();
    world.puppet = true;
    ready(bl);
    foe.position.set(0, 0, -6);
    ally.position.set(0, 0, -4);
    bl.replaying = true;
    bl.castSkill('C', new THREE.Vector3(0, 0, -5), null, world, null);
    bl.castSkill('X', new THREE.Vector3(0, 0, -4), null, world, null);
    bl.replaying = false;
    run(world, [bl, ally, foe], 1);
    check('máy khách: không trừ máu, không buff giáp (chỉ vẽ)', foe.health.current === foe.health.max && ally.buffArmor === 0 && bl.hymns.length === 1 && bl.wards.length === 1);
  }
  // Bot: đánh nhau dùng đủ Z / X / C
  {
    const { scene, world, blue } = arena();
    const red = world.add(new BellPriestess(scene, { team: 'red' }));
    const bot = new BotController(red, world, 'hard');
    blue.position.set(0, 0, 0);
    red.position.set(0, 0, -10);
    blue.health.max = blue.health.current = 99999;
    const p = new ProjectileManager(new THREE.Scene());
    const used = { Z: false, X: false, C: false };
    tick(world, [blue, red], p, 20, (dt) => {
      bot.update(dt, null);
      if (red.waves.length) used.Z = true;
      if (red.wards.length) used.X = true;
      if (red.hymns.length) used.C = true;
      if (blue.position.distanceTo(red.position) > 2.5) blue.position.lerp(red.position, 0.03); // áp sát để bot phải dùng X
    });
    check('bot dùng Z, X, C', used.Z && used.X && used.C, JSON.stringify(used));
  }
  // Bot 2v2: đồng đội bị choáng gần địch -> úp chuông cứu
  {
    const { scene, world, blue, red } = arena();
    const bl = world.add(new BellPriestess(scene, { team: 'blue' }));
    bl.position.set(0, 0, 0);
    blue.position.set(0, 0, -6);
    red.position.set(0, 0, -9);
    red.health.max = red.health.current = 99999;
    blue.applyStun(3);
    const bot = new BotController(bl, world, 'hard');
    bot.reactTimer = 0; bot.engaged = true;
    const p = new ProjectileManager(new THREE.Scene());
    let saved = false;
    tick(world, [bl, blue, red], p, 1.5, (dt) => { bot.update(dt, null); if (bl.wards.some(w => w.target === blue)) saved = true; });
    check('bot 2v2: úp chuông cứu đồng đội đang bị choáng', saved);
  }
}

console.log('\n[Sự kiện] Đại Tiệc Thiên Tài: sảnh, nhiệm vụ, Thử Thách Gia Tộc, Thiệp Mời');
{
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const G = await import('./src/galaEvent.js');
  const { getRuby } = await import('./src/wallet.js');
  const base = { win: false, online: false, diff: 'normal', champ: 'mage', kills: 0, deaths: 8, champDamage: 0, towers: 0, items: 0 };
  const play = (o) => G.recordGalaMatch({ ...base, ...o });
  check('4 sảnh gia tộc, mỗi sảnh 3 nhiệm vụ + 1 Thử Thách', G.HALLS.length === 4 && G.HALLS.every(h => h.missions.length === 3) && G.GALA_TRIALS.length === 4);
  check('chỉ sảnh đã ra mắt mới đấu Thử Thách được', G.galaTrialOpen(G.loadGala(), 0) && !G.galaTrialOpen(G.loadGala(), G.OPEN_HALLS));
  play({ win: true, kills: 3 });
  let st = G.loadGala();
  check('hồi 1: chơi 1/3, hạ 3/5, thắng 1/1', st.progress['h1-play'] === 1 && st.progress['h1-kills'] === 3 && st.progress['h1-win'] === 1 && st.done === 0);
  check('hằng ngày: thắng 1 trận +3 (hoặc +6 Giờ Khiêu Vũ) Thiệp Mời', st.invites === (G.isDanceHour() ? 6 : 3));
  const ruby0 = getRuby(), inv0 = st.invites;
  play({ kills: 2 });
  const r = play({});
  st = G.loadGala();
  check('đủ 3 nhiệm vụ: qua hồi 1, +150 Ruby, +3 Thiệp Mời (và hằng ngày)', st.done === 1 && getRuby() - ruby0 === 150 && st.invites >= inv0 + 3 && r.rewards.some(x => x.type === 'hall' && x.hall === 0));
  const I = await import('./src/inventory.js');
  check('qua hồi 1: nhận 1 Hòm Đại Tiệc vào Kho đồ', r.rewards.find(x => x.type === 'hall').chest === 'Hòm Đại Tiệc' && I.chestCount() === 1);
  // Hồi 2: Bàn Cược Vàng (sảnh Abihinho)
  play({ champDamage: 5000, items: 4 });
  st = G.loadGala();
  check('hồi 2: đủ 4 món 1/1, sát thương 5000/30000', st.progress['h2-items'] === 1 && st.progress['h2-dmg'] === 5000 && st.done === 1);
  play({ win: true, diff: 'easy' });
  check('hồi 2: thắng bot Dễ không tính', !G.loadGala().progress['h2-win']);
  play({ win: true, online: true });
  check('hồi 2: thắng online không tính', !G.loadGala().progress['h2-win']);
  const ruby2 = getRuby();
  const r2 = play({ win: true, diff: 'hard', champDamage: 25000 });
  st = G.loadGala();
  check('đủ 3 nhiệm vụ: qua hồi 2, +200 Ruby', st.done === 2 && getRuby() - ruby2 === 200 && r2.rewards.some(x => x.type === 'hall' && x.hall === 1));
  check('qua hồi 2: thêm 1 hòm (tổng 2)', I.chestCount() === 2);
  // Hồi 3: Lễ Ban Danh Aris (sảnh Oriaris)
  play({ towers: 2, kills: 6 });
  play({ win: true, champ: 'mage', kills: 4, towers: 1 });
  st = G.loadGala();
  check('hồi 3: phá 3/3 trụ, hạ 10/10, thắng bằng tướng khác không tính', st.progress['h3-towers'] === 3 && st.progress['h3-kills'] === 10 && !st.progress['h3-champ'] && st.done === 2);
  const r3 = play({ win: true, champ: 'tyrant' });
  check('thắng bằng Solva: qua hồi 3, +3 hòm', G.loadGala().done === 3 && r3.rewards.some(x => x.type === 'hall' && x.hall === 2) && I.chestCount() === 3);
  check('Đấu Danh Dự: ai hạ đối thủ 3 lần trước thì thắng', G.GALA_TRIALS[2].rule === 'honor' && G.GALA_TRIALS[2].deaths === 3);
  // Kho đồ: skin quà sảnh chưa ra mắt thì chưa mở được; ra mắt rồi thì chọn đúng 1 skin
  const chest = I.listChests()[0];
  check('Hòm Đại Tiệc: 4 lựa chọn, skin chưa ra mắt thì chưa mở được', I.chestChoices('gala').length === 4 && (I.canOpen('gala') || !I.openChest(chest.uid, 'archer-leonidas').ok));
  {
    const S = await import('./src/skins.js');
    const had = S.SKINS['archer-leonidas'];
    if (!had) S.SKINS['archer-leonidas'] = { id: 'archer-leonidas', champ: 'archer', name: 'Ca Sĩ Nhà Leonidas', tier: 3 };
    const o = I.openChest(chest.uid, 'archer-leonidas');
    check('mở hòm: nhận skin đã chọn, hòm biến mất', o.ok && S.ownsSkin('archer-leonidas') && I.chestCount() === 2);
    const next = I.listChests()[0];
    check('skin đã có thì không chọn lại được', !I.openChest(next.uid, 'archer-leonidas').ok && I.chestCount() === 2);
    if (!had) delete S.SKINS['archer-leonidas'];
  }
  // Hồi 4: Cuộc Săn Trong Vườn Đêm (sảnh Venkai)
  check('hồi 4 đã ra mắt', G.OPEN_HALLS === 4 && G.currentHall(G.loadGala()) === 3);
  play({});                                                   // thua: chuỗi thắng về 0
  play({ win: true, champ: 'mage', deaths: 5 });
  st = G.loadGala();
  check('hồi 4: thắng bằng tướng khác, chết 5 mạng không tính; chuỗi thắng 1/3', !st.progress['h4-champ'] && !st.progress['h4-clean'] && st.progress['h4-streak'] === 1);
  play({ win: true, champ: 'beast', deaths: 2 });
  st = G.loadGala();
  check('hồi 4: thắng bằng Fera, chết 2 mạng -> 2 nhiệm vụ xong; chuỗi 2/3', st.progress['h4-champ'] === 1 && st.progress['h4-clean'] === 1 && st.progress['h4-streak'] === 2 && st.done === 3);
  const ruby4 = getRuby(), chests4 = I.chestCount();
  const r4 = play({ win: true, champ: 'axolotl', deaths: 8 });
  st = G.loadGala();
  check('thắng 3 trận liên tiếp: qua hồi 4, +300 Ruby, +1 hòm', st.done === 4 && getRuby() - ruby4 === 300 && I.chestCount() === chests4 + 1 && r4.rewards.some(x => x.type === 'hall' && x.hall === 3));
  check('xong cả 4 hồi: không còn sảnh nào đang mở', G.currentHall(st) === -1 && G.hallState(st, 3) === 'done');
  {
    const K = await import('./src/kingTrial.js');
    const me = { team: 'blue', position: { x: 0, z: 0 } };
    check('Đêm Săn: luật night, chỉ thấy địch trong 13m (trụ & phe mình luôn thấy)', G.GALA_TRIALS[3].rule === 'night'
      && K.nightCanSee(me, { team: 'red', position: { x: 12, z: 0 } }) && !K.nightCanSee(me, { team: 'red', position: { x: 14, z: 0 } })
      && K.nightCanSee(me, { team: 'red', isStructure: true, position: { x: 40, z: 0 } }) && K.nightCanSee(me, { team: 'blue', position: { x: 40, z: 0 } }));
  }
  // Bản cũ (đã qua sảnh, chưa có hòm): mở game thì phát bù đúng số hòm, không phát trùng
  store.delete('lifeArena.inventory');
  store.set('lifeArena.event.gala', JSON.stringify({ done: 2, progress: {}, introSeen: true, seenDone: 2 }));
  G.checkInGala(); G.checkInGala();
  check('phát bù hòm cho sảnh đã qua (2 sảnh = 2 hòm, mở game 2 lần vẫn 2)', I.chestCount() === 2);
  // Thử Thách: thua +1 Thiệp Mời, thắng thì qua hồi ngay
  store.delete('lifeArena.event.gala');
  const lose = G.completeGalaTrial(0, false);
  check('thua Thử Thách: vẫn +1 Thiệp Mời', lose[0]?.win === false && G.loadGala().invites === 1);
  const win = G.completeGalaTrial(0, true);
  check('thắng Thử Thách Vũ Hội Mặt Nạ: qua hồi 1 ngay', G.loadGala().done === 1 && win.some(x => x.type === 'hall'));
  check('xem hồi vừa xong 1 lần', (() => { const a = G.takeNewHalls(), b = G.takeNewHalls(); return a.from === 0 && a.to === 1 && b.from === 1; })());
  check('thắng Thử Thách Giao Kèo: qua hồi 2 ngay', (G.completeGalaTrial(1, true), G.loadGala().done === 2));
  check('thắng Thử Thách Đấu Danh Dự: qua hồi 3 ngay', (G.completeGalaTrial(2, true), G.loadGala().done === 3));
  check('thắng Thử Thách Đêm Săn: qua hồi 4 ngay', (G.completeGalaTrial(3, true), G.loadGala().done === 4));
  check('Thử Thách sảnh chưa ra mắt không tính', G.completeGalaTrial(G.OPEN_HALLS, true).length === 0);
  // Trận cuối: Vị Khách Không Mời
  {
    const PF = await import('./src/profile.js');
    const S = await import('./src/skins.js');
    check('trận cuối: Vocalt = Noxa mặc skin Vua Đen Vocalt, 5 mạng, luật Ấn Ký Tím', G.GALA_FINAL.champ === 'vampire' && S.SKINS[G.GALA_FINAL.skin]?.champ === 'vampire' && G.GALA_FINAL.deaths === 5 && G.GALA_FINAL.rule === 'mark');
    const st3 = G.loadGala(); st3.done = 3; store.set('lifeArena.event.gala', JSON.stringify(st3));
    check('chưa xong 4 hồi: trận cuối khoá, kết quả không tính', !G.galaFinalOpen(G.loadGala()) && G.completeGalaFinal(true).length === 0);
    st3.done = 4; st3.invites = 0; store.set('lifeArena.event.gala', JSON.stringify(st3));
    const fl = G.completeGalaFinal(false);
    check('thua trận cuối: +1 Thiệp Mời, chưa thắng', fl[0]?.win === false && G.loadGala().invites === 1 && !G.loadGala().finalWon);
    const fw = G.completeGalaFinal(true);
    check('thắng trận cuối: nhận tướng Kirra', fw[0]?.champ === 'hunter' && (await import('./src/champOwnership.js')).ownsChamp('hunter'));
    check('thắng trận cuối: ghi finalWon + danh hiệu Khách Quý Đại Tiệc (tự dùng)', fw[0]?.win && fw[0].title === 'Khách Quý Đại Tiệc' && G.loadGala().finalWon && PF.loadProfile().owned.includes('title-gala-guest'));
    const fw2 = G.completeGalaFinal(true);
    check('thắng lại: không nhận danh hiệu lần 2', fw2[0]?.win && !fw2[0].first && !fw2[0].title);
    // Luật Ấn Ký Tím trong trận
    const { VocaltMark } = await import('./src/galaFinal.js');
    const M = G.MARK_RULE;
    const mk = (dist) => {
      const scene = new THREE.Scene(), world = new World();
      const me = world.add(new RobloxCharacter(scene, { team: 'blue' }));
      const foe = world.add(new RobloxCharacter(scene, { team: 'red' }));
      me.position.set(0, 0, 0); foe.position.set(0, 0, -dist);
      const ev = [];
      const rule = new VocaltMark({ scene, character: me, enemy: foe, vfx: null, ui: { announce: (t) => ev.push(t), shake: () => {} } });
      const run = (sec) => { for (let t = 0; t < sec; t += 1 / 60) rule.afterStep(1 / 60); };
      return { me, foe, rule, ev, run };
    };
    let o = mk(8);
    o.run(M.first - 0.1);
    check(`Ấn Ký Tím: ấn đầu tiên sau ${M.first}s`, !o.rule.active && (o.run(0.2), o.rule.active));
    const hp0 = o.me.health.current;
    o.run(M.fuse + 0.05);
    check(`ấn nổ sau ${M.fuse}s: mất ${M.damage * 100}% máu tối đa + bị chậm`, !o.rule.active && Math.abs(hp0 - o.me.health.current - Math.round(o.me.health.max * M.damage)) <= 1 && o.me.slowFactor < 1 && o.rule.stats.burst === 1);
    o.run(M.every - M.fuse - 0.6);
    check(`ấn tiếp theo: ${M.every}s sau lần gieo trước`, !o.rule.active && (o.run(0.8), o.rule.active));
    const hp1 = o.me.health.current;
    o.rule.onDamage(o.foe, { team: 'red' });
    check('đòn của người khác trúng Vocalt: ấn không tan', o.rule.active);
    o.rule.onDamage(o.foe, o.me);
    o.run(M.fuse + 0.5);
    check('bạn đánh trúng Vocalt trước khi nổ: ấn tan, không mất máu', o.rule.stats.cleansed === 1 && o.rule.stats.burst === 1 && o.me.health.current >= hp1);
    o = mk(M.range + 5);
    o.run(M.every + 1);
    check(`Vocalt ở xa hơn ${M.range}m: chờ, không gieo ấn`, !o.rule.active && (o.foe.position.set(0, 0, -6), o.run(0.05), o.rule.active));
    o.foe.isDead = true; o.run(0.1);
    check('Vocalt chết: ấn đang cháy tự tan', !o.rule.active && o.rule.stats.burst === 0);
  }
  // Giao Kèo: goldMult x2 cho cả vàng thưởng lẫn vàng theo giây
  {
    const { Economy } = await import('./src/economy.js');
    const a = { isChampion: true, gold: 0, goldMult: 2 }, b = { isChampion: true, gold: 0 };
    const eco = new Economy({ units: [a, b], puppet: false });
    eco.give(a, 50); eco.give(b, 50); eco.update(1);
    check('Giao Kèo: vàng kiếm được x2', Math.abs(a.gold - 2 * b.gold) < 1e-6 && b.gold > 50);
  }
  globalThis.localStorage = prevLS;
}


console.log('\n[Kirra] Liệp Quỷ Sư: roi xích, Dấu Săn, Nue vồ, ghìm chân + Xích Kéo, Giật Mặt Nạ, Cuộc Săn Đêm');
{
  const { KirraHunter } = await import('./src/hunter.js');
  const { HUNTER_SKILLS: HK, HUNTER_STATS: HS, CHAMP_SHOP: CS13, BOT_CHAMPION_POOL: POOL13, CHAMPIONS: CH13 } = await import('./src/skillConfig.js');
  const setup = (FoeClass = RobloxCharacter) => {
    const scene = new THREE.Scene();
    const world = new World();
    const k = world.add(new KirraHunter(scene, { team: 'blue' }));
    const foe = world.add(new FoeClass(scene, { team: 'red' }));
    k.position.set(0, 0, 0);
    k.facingAngle = Math.PI; // nhìn về -Z
    foe.position.set(0, 0, -5);
    foe.health.max = foe.health.current = 99999;
    foe.health.regen = 0; foe.health.outOfCombatRegen = 0; foe.baseHpRegen = 0; // đo sát thương chính xác
    return { scene, world, k, foe };
  };
  const run = (world, units, seconds, each = null) => {
    const dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) { for (const u of units) u.update(dt, null, world, null); each?.(dt); world.update(dt); }
  };
  const ready = (c) => { c.cdZ = c.cdX = c.cdC = 0; c.mana.current = c.mana.max; c.castPoseTimer = 0; c.attackCooldown = 0; c.isPunching = false; c.whipPose = 0; };
  const whip = (k, foe, world) => { ready(k); k.faceTowards(foe.position); return k.punch(null, world); };
  const lost = (u) => u.health.max - u.health.current;

  {
    const { k } = setup();
    check(`máu ${HS.maxHp}, năng lượng ${HS.maxMana}, roi tầm ${HK.M1.range}m`, k.health.max === HS.maxHp && k.mana.max === HS.maxMana && k.kit.M1.range === HK.M1.range);
    check('mọi chiêu hồi ≤ 8s', ['Z', 'X', 'C'].every(key => HK[key].cooldown <= 8));
    check('có trong danh sách tướng + bot; không bán bằng Ruby (quà sự kiện)', !!CH13.hunter && POOL13.includes('hunter') && CS13.prices.hunter === undefined && !!CS13.event.hunter);
    check('Nue luôn đi cạnh (có mô hình trong cảnh)', !!k.nue && k.nue.group.parent === k.scene);
  }
  // Đánh thường: roi xích tầm 7m, để dấu
  {
    const { world, k, foe } = setup();
    whip(k, foe, world);
    check(`roi trúng đối thủ cách 5m: ${HK.M1.damage} sát thương, 1 dấu`, lost(foe) === HK.M1.damage && k.marksOn(foe) === 1);
    foe.position.set(0, 0, -(HK.M1.range + 1.5));
    const h = foe.health.current;
    run(world, [k, foe], 0.8);
    whip(k, foe, world);
    check('ngoài tầm roi: không trúng', foe.health.current === h);
  }
  // Dấu Săn: 3 dấu -> Nue tự vồ (sát thương + chậm), dấu bị tiêu; kẻ mang dấu bị lộ trong bụi
  {
    const { world, k, foe } = setup();
    for (let i = 0; i < 2; i++) { whip(k, foe, world); run(world, [k, foe], 0.05); }
    run(world, [k, foe], 0.05);
    check('kẻ mang dấu bị lộ vị trí (lộ cả trong bụi)', foe.revealTimer > 0);
    const before = lost(foe);
    whip(k, foe, world);
    run(world, [k, foe], 0.8);
    const fin = (k.comboIndex === 3 ? HK.M1.finisherDamage : HK.M1.damage);
    check(`đủ ${HK.PASSIVE.marksToPounce} dấu: Nue vồ ${HK.PASSIVE.pounceDamage} + chậm, tiêu hết dấu`, lost(foe) - before >= HK.M1.damage + HK.PASSIVE.pounceDamage && foe.isSlowed && k.marksOn(foe) === 0 && k.pounceCount === 1);
    whip(k, foe, world);
    run(world, [k, foe], HK.PASSIVE.markDuration + 2);
    check('dấu hết hạn: hết bị lộ', k.marksOn(foe) === 0 && foe.revealTimer === 0);
    void fin;
  }
  // Z: Vồ Mồi - ghìm chân + được Xích Kéo
  {
    const { world, k, foe } = setup();
    foe.position.set(0, 0, -7);
    ready(k);
    k.castSkill('Z', foe.position.clone(), null, world, null);
    run(world, [k, foe], 0.4);
    check(`Z: Nue trúng -> ${HK.Z.damage} sát thương, ghìm chân, có dấu`, lost(foe) === HK.Z.damage && foe.isRooted && k.marksOn(foe) === 1);
    const p0 = foe.position.clone();
    foe.applyMovement(new THREE.Vector3(1, 0, 0), true, false, 0.2);
    check('bị ghìm chân: không chạy được (vẫn ra đòn được)', foe.position.distanceTo(p0) < 1e-6 && foe.canAct);
    check('Z lần 2 = Xích Kéo: không hồi chiêu, không tốn năng lượng', k.isRecast('Z') && k.getCooldown('Z') === 0 && k.hasManaFor('Z'));
    const hp = foe.health.current;
    k.castPoseTimer = 0;
    k.castSkill('Z', foe.position.clone(), null, world, null);
    run(world, [k, foe], 0.6);
    check(`Xích Kéo: Kirra bị kéo tới sát mục tiêu, ${HK.Z.pullDamage} sát thương`, horizontalDistance(k.position, foe.position) < HK.Z.pullStop + 1.2 && hp - foe.health.current === HK.Z.pullDamage && !k.isRecast('Z'));
  }
  {
    const { world, k, foe } = setup();
    foe.position.set(6, 0, 0); // lệch hướng ngắm
    ready(k);
    k.castSkill('Z', new THREE.Vector3(0, 0, -9), null, world, null);
    run(world, [k, foe], 0.6);
    check('Z trượt: không được Xích Kéo', !k.isRecast('Z') && lost(foe) === 0);
  }
  // X: Giật Mặt Nạ - chặn hiệu ứng có lợi mới, giữ cái đang có
  class Buffy extends RobloxCharacter {
    get isUnstoppable() { return !!this.unst; }
    get isUndying() { return !!this.undy; }
    get moveSpeedMultiplier() { return this.spd ?? 1; }
  }
  {
    const { world, k, foe } = setup(Buffy);
    foe.position.set(0, 0, -4);
    foe.undy = true; // đang bất tử từ trước
    ready(k);
    k.castSkill('X', foe.position.clone(), null, world, null);
    run(world, [k], HK.X.sweepTime + 0.05); // roi quét qua rồi mới trúng
    check(`X: ${HK.X.damage} sát thương, mất mặt nạ ${HK.X.maskBreak}s`, lost(foe) === HK.X.damage && foe.isMaskBroken);
    foe.applyArmorBuff('test', 0.3, 3);
    foe.unst = true; foe.spd = 1.4;
    check('mất mặt nạ: không nhận giáp / miễn khống chế / tăng tốc mới', !foe.hasArmorBuff('test') && !foe.isUnstoppable && foe.moveSpeedMultiplier === 1);
    check('hiệu ứng có từ trước (bất tử) vẫn giữ', foe.isUndying === true);
    foe.applyStun(2);
    foe.cleanseCC();
    check('mất mặt nạ: không được giải khống chế', foe.isControlled);
    run(world, [k, foe], HK.X.maskBreak + 0.2);
    foe.applyArmorBuff('test', 0.3, 3);
    check('hết thời gian: nhận buff lại bình thường', !foe.isMaskBroken && foe.hasArmorBuff('test') && foe.isUnstoppable && foe.moveSpeedMultiplier === 1.4);
  }
  {
    const { world, k, foe } = setup(Buffy);
    foe.spd = 1.3;
    foe.position.set(0, 0, -4);
    ready(k);
    k.castSkill('X', foe.position.clone(), null, world, null);
    run(world, [k], HK.X.sweepTime + 0.05);
    foe.spd = 1.6;
    check('đang tăng tốc sẵn: giữ mức cũ, không tăng thêm', Math.abs(foe.moveSpeedMultiplier - 1.3) < 1e-9);
  }
  // X quét trọn 1 vòng: trúng cả sau lưng, xa tới ${HK.X.length}m; ngoài tầm thì không; roi đi qua mới trúng
  {
    const { scene, world, k, foe } = setup();
    foe.position.set(0, 0, -1.5);                          // ngay trước mặt (hướng ngắm)
    const back = world.add(new RobloxCharacter(scene, { team: 'red' }));
    back.position.set(0, 0, HK.X.length - 0.5);            // sau lưng, gần hết tầm
    const far = world.add(new RobloxCharacter(scene, { team: 'red' }));
    far.position.set(-(HK.X.length + 2), 0, 0);            // ngang người, ngoài tầm
    for (const u of [back, far]) { u.health.max = u.health.current = 99999; u.health.regen = 0; u.health.outOfCombatRegen = 0; u.baseHpRegen = 0; }
    ready(k);
    k.castSkill('X', new THREE.Vector3(0, 0, -6), null, world, null);
    run(world, [k], 1 / 60);
    check('X: roi quét qua trước mặt trước, sau lưng chưa trúng ngay', lost(foe) === HK.X.damage && lost(back) === 0);
    run(world, [k], HK.X.sweepTime);
    check(`X: quét hết vòng trúng cả sau lưng cách ${HK.X.length - 0.5}m, trong ${HK.X.sweepTime}s`, lost(back) === HK.X.damage && back.isMaskBroken);
    check('X: kẻ đứng ngoài tầm roi không trúng', lost(far) === 0 && !far.isMaskBroken);
    check('X: mỗi người chỉ trúng 1 lần', lost(foe) === HK.X.damage);
  }
  // C: Cuộc Săn Đêm - dấu x2 (Nue vồ dồn dập), tăng tốc, Nue to ra; hết giờ Nue vồ vùng loa: sát thương cố định + trói chân
  {
    const { world, k, foe } = setup();
    ready(k);
    k.castSkill('C', null, null, world, null);
    check(`C: Kirra nhanh hơn ${HK.C.speedBonus * 100}%`, Math.abs(k.moveSpeedMultiplier - (1 + HK.C.speedBonus)) < 1e-9 && k.isEmpowered);
    for (let i = 0; i < 2; i++) { whip(k, foe, world); run(world, [k, foe], 0.1); }
    run(world, [k, foe], 0.6);
    check(`trong vòng săn: mỗi đòn ${HK.C.marksPerHit} dấu, 2 đòn là Nue vồ`, k.pounceCount === 1);
    check(`Nue to dần thêm ${HK.C.growth * 100}%`, Math.abs(k.nue.group.scale.x - (1 + HK.C.growth)) < 0.02);
    const before = lost(foe);
    let rooted = false;
    run(world, [k, foe], HK.C.duration, () => { if (foe.isRooted) rooted = true; });
    check(`hết giờ: Nue vồ vùng loa ${HK.C.leapDamage} sát thương + trói chân`, rooted && lost(foe) - before >= HK.C.leapDamage && !k.hunt);
  }
  {
    // Không có dấu nào vẫn trúng đủ 500; đối thủ lệch hẳn sang ngang ngoài vùng loa thì không trúng
    const { world, k, foe } = setup();
    foe.position.set(0, 0, -18);
    ready(k);
    k.castSkill('C', null, null, world, null);
    run(world, [k, foe], HK.C.duration + 0.1);
    check(`không cần dấu: vẫn ${HK.C.leapDamage} sát thương ở xa 18m`, lost(foe) === HK.C.leapDamage && foe.isRooted);
    const side = setup();
    const other = side.world.add(new RobloxCharacter(side.scene, { team: 'red' }));
    side.foe.position.set(0, 0, -8);
    other.position.set(12, 0, 0);
    ready(side.k);
    side.k.castSkill('C', null, null, side.world, null);
    run(side.world, [side.k, side.foe, other], HK.C.duration + 0.1);
    check('vồ về phía tướng gần nhất: kẻ đứng ngang ngoài vùng loa không trúng', lost(side.foe) === HK.C.leapDamage && other.health.current === other.health.max);
  }
  // Gây thêm 15% lên Noxa
  {
    const { world, k, foe } = setup(BloodVampire);
    whip(k, foe, world);
    check(`roi lên Noxa: +${HK.PASSIVE.vsNoxa * 100}% (${Math.round(HK.M1.damage * (1 + HK.PASSIVE.vsNoxa))})`, lost(foe) === Math.round(HK.M1.damage * (1 + HK.PASSIVE.vsNoxa)));
  }
  // Máy khách: chỉ vẽ
  {
    const { world, k, foe } = setup();
    world.puppet = true;
    k.replaying = true;
    k.castSkill('X', foe.position.clone(), null, world, null);
    k.punch(null, world);
    check('máy khách: không trừ máu, không để dấu, không giật mặt nạ', lost(foe) === 0 && k.marksOn(foe) === 0 && !foe.isMaskBroken && k.effects.length > 0);
  }
  // Bot: đánh nhau dùng đủ Z / X / C
  {
    const { scene, world, blue } = arena();
    const red = world.add(new KirraHunter(scene, { team: 'red' }));
    const bot = new BotController(red, world, 'hard');
    blue.position.set(0, 0, 0);
    red.position.set(0, 0, -10);
    blue.health.max = blue.health.current = 99999;
    const p = new ProjectileManager(new THREE.Scene());
    const used = { Z: false, X: false, C: false, pull: false };
    tick(world, [blue, red], p, 25, (dt) => {
      bot.update(dt, null);
      if (red.nue.state === 'lunge') used.Z = true;
      if (blue.isMaskBroken) used.X = true;
      if (red.hunt) used.C = true;
      if (red.pull) used.pull = true;
      // Đối thủ chạy qua lại để bot phải dùng Xích Kéo
      blue.position.x = 7 * Math.sin(red.animTime * 0.8);
    });
    check('bot dùng Z, X, C (và Xích Kéo)', used.Z && used.X && used.C, JSON.stringify(used));
  }
}

console.log(`\nKết quả: ${passed} đạt, ${failed} lỗi`);
process.exit(failed ? 1 : 0);
