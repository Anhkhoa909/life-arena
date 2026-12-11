// Phải đứng đầu: kéo dữ liệu tài khoản (Supabase) về localStorage trước khi game đọc (top-level await)
import './cloudSave.js';
// Ngay sau cloudSave: nhận ra người chơi cũ trước khi game ghi thêm gì vào localStorage
import { ownsChamp, firstOwnedChamp, champUnlock, buyChamp, onMatchWin } from './champOwnership.js';import { initAccountUI } from './accountUI.js';
import { initServiceUI } from './serviceUI.js';
import * as THREE from 'three';
import { LaneMap } from './map.js';
import { RobloxCharacter } from './character.js';
import { MOBAIsometricCamera } from './camera.js';
import { VFXManager } from './vfx.js';
import { InputManager } from './controls.js';
import { SkillIndicatorManager } from './indicators.js';
import { soundFX } from './audio.js';
import { MAP, MATCH, ITEMS, ITEM_BY_ID, ITEM_CATEGORIES, ITEM_BUILDS_INTO, GOLD } from './skillConfig.js';
import { World, Match } from './world.js';
import { CrystalTower } from './tower.js';
import { MinionSpawner } from './minion.js';
import { ProjectileManager } from './projectile.js';
import { BotController } from './bot.js';
import { UnitBars } from './unitBars.js';
import { TestingArena } from './arena.js';
import { TrainingDummy } from './dummy.js';
import { EraserMage } from './mage.js';
import { SunTyrant } from './tyrant.js';
import { StoneGolem } from './golem.js';
import { WindArcher } from './archer.js';
import { BloodVampire } from './vampire.js';
import { BeastMage } from './beast.js';
import { FlameFist } from './flame.js';
import { FrostHealer } from './frost.js';
import { MoonShadow } from './shadow.js';
import { BlackAxolotl } from './axolotl.js';
import { BellPriestess } from './bell.js';
import { KirraHunter } from './hunter.js';
import { HomeStage } from './homeStage.js';
import { getRuby, addRuby, rubyReward } from './wallet.js';
import { SKINS, skinsOf, ownsSkin, equipSkin, equippedSkin, buySkin, tierName, tierClass, tierBadges, onSale, daysLeft } from './skins.js';
import { skinPortrait } from './skinPortrait.js';
import { CHEST_TYPES, listChests, chestCount, chestChoices, canOpen, openChest } from './inventory.js';
import { FREE_ALL } from './devFree.js';
import { KINGS, DAILY, loadEvent, missionProgress, allFreed, recordMatch, checkInDaily, takeNewBreaks, markIntroSeen, PRISON_SHOP, RUBY_PER_SEAL, shopOwned as prisonOwned, buyShopItem, exchangeRuby, completeTrial, trialOpen, redeemGiftCode, lifequestCode } from './prisonEvent.js';
import { COSMETICS, loadProfile, equipCosmetic, setPlayerName, profileLabel } from './profile.js';
import { TrialRules, TRIALS, TRIAL, nightCanSee, nightScreen } from './kingTrial.js';
import { HALLS, GALA_TRIAL, GALA_TRIALS, GALA_DAILY, DANCE_HOUR, isDanceHour, loadGala, galaMissionProgress, hallState, currentHall, recordGalaMatch, checkInGala, completeGalaTrial, galaTrialOpen, takeNewHalls, markGalaIntroSeen, GALA_FINAL, MARK_RULE, galaFinalOpen, completeGalaFinal } from './galaEvent.js';
import { VocaltMark } from './galaFinal.js';
import { ChainBursts } from './chainBurst.js';
import { MobileControls } from './mobileControls.js';
import { viewport } from './viewport.js';
import { CAMERA_FOV } from './camera.js';
import { HealthPackManager } from './healthPack.js';
import { NetRoom } from './net.js';
import { HostSync, GuestSync } from './online.js';
import { CHAMPIONS, champLabel, BOT_DIFFICULTY, DEFAULT_BOT_DIFFICULTY, BOT_CHAMPION_POOL } from './skillConfig.js';

// Code game đã về đủ (và đã đồng bộ tài khoản): gỡ màn chờ "Đang tải..." của index.html sau khung hình đầu
requestAnimationFrame(() => document.getElementById('boot-loader')?.remove());

// --- CHẾ ĐỘ: sảnh luyện tập (mặc định), trận 1v1 với bot (?mode=1v1),
//     hoặc trận với bạn qua mạng (?mode=online&room=48213&role=host|guest&champ=..&opp=..) ---
const params = new URLSearchParams(window.location.search);
const MODE_PARAM = params.get('mode');
const MODE = MODE_PARAM === '1v1' || MODE_PARAM === '2v2' ? 'match' : MODE_PARAM === 'online' ? 'online' : 'lobby';
// 2v2 (?mode=2v2): bạn + 1 bot đồng đội (phe Xanh) đấu 2 bot (phe Đỏ)
const IS_2V2 = MODE_PARAM === '2v2';
const IS_ONLINE = MODE === 'online';
const IS_MATCH = MODE === 'match' || IS_ONLINE;   // cả 2 đều là trận trên bản đồ 1 đường
const ROOM = params.get('room');
const IS_GUEST = IS_ONLINE && params.get('role') === 'guest';
const IS_HOST = IS_ONLINE && !IS_GUEST;
// Kiểu trận qua mạng (?fmt=): '1v1' (mặc định) · 'coop' = 2 bạn cùng phe đấu 2 bot · 'vs' = mỗi bạn kèm 1 bot đấu nhau
const ONLINE_FMT = IS_ONLINE ? (['coop', 'vs'].includes(params.get('fmt')) ? params.get('fmt') : '1v1') : null;
const IS_TEAM = IS_2V2 || (IS_ONLINE && ONLINE_FMT !== '1v1'); // trận 2 tướng mỗi phe
const VS_PLAYER = IS_ONLINE && ONLINE_FMT !== 'coop'; // đối thủ là người thật (thưởng Ruby / nhiệm vụ "thắng bạn")
document.body.classList.add(`mode-${IS_MATCH ? 'match' : 'lobby'}`);
if (IS_ONLINE) document.body.classList.add('mode-online');

// --- TƯỚNG ĐANG CHỌN: ?champ=..., nếu không có thì lấy lựa chọn lần trước ---
function loadSavedChamp() {
  try { return localStorage.getItem('lifeArena.champ'); } catch { return null; }
}
function saveChamp(id) {
  try { localStorage.setItem('lifeArena.champ', id); } catch { /* bỏ qua */ }
}
let CHAMP_ID = params.get('champ') || loadSavedChamp() || 'brawler';
if (!CHAMPIONS[CHAMP_ID]) CHAMP_ID = 'brawler';
// Đấu Bot / Đồng đội chỉ mang được tướng đã sở hữu (Đấu tập thì thử mọi tướng)
if (MODE === 'match' && !ownsChamp(CHAMP_ID)) CHAMP_ID = firstOwnedChamp(CHAMP_ID);
saveChamp(CHAMP_ID);
const CHAMP = CHAMPIONS[CHAMP_ID];
// Skin đang mặc của tướng mình (skins.js). Trận qua mạng: skin của bạn gửi qua ?oskin=
// ?tryskin=<id>: XEM THỬ skin chưa có - chỉ ở màn hình chính & Đấu tập, vào trận thật thì bỏ
const TRY_SKIN = MODE === 'lobby' && SKINS[params.get('tryskin')]?.champ === CHAMP_ID ? SKINS[params.get('tryskin')] : null;
const MY_SKIN = TRY_SKIN || equippedSkin(CHAMP_ID);

// --- ĐỘ KHÓ BOT: ?diff=..., nếu không có thì lấy lựa chọn lần trước ---
function loadSavedDiff() {
  try { return localStorage.getItem('lifeArena.diff'); } catch { return null; }
}
function saveDiff(id) {
  try { localStorage.setItem('lifeArena.diff', id); } catch { /* bỏ qua */ }
}
let DIFF_ID = params.get('diff') || loadSavedDiff() || DEFAULT_BOT_DIFFICULTY;
// THỬ THÁCH VUA (sự kiện Ngục Linh Hồn đợt 3): ?mode=1v1&trial=<phòng 0..6> - bot Khó tăng sức + luật riêng
const TRIAL_ROOM = MODE === 'match' && !IS_2V2 && params.has('trial') && TRIALS[Number(params.get('trial'))] && trialOpen(loadEvent(), Number(params.get('trial')))
  ? Number(params.get('trial')) : null;
if (TRIAL_ROOM !== null) DIFF_ID = 'hard';
let trialRules = null;
// THỬ THÁCH GIA TỘC (sự kiện Đại Tiệc Thiên Tài): ?mode=1v1&gala=<sảnh 0..3>
const GALA_HALL = MODE === 'match' && !IS_2V2 && TRIAL_ROOM === null && params.has('gala') && galaTrialOpen(loadGala(), Number(params.get('gala')))
  ? Number(params.get('gala')) : null;
if (GALA_HALL !== null) DIFF_ID = 'hard';
const GALA_RULE = GALA_HALL !== null ? GALA_TRIALS[GALA_HALL] : null;
const GALA_DEATHS = GALA_RULE?.deaths ?? GALA_TRIAL.deathsToLose; // Đấu Danh Dự: 3 mạng
const NO_MINIONS = GALA_RULE?.rule === 'honor'; // Đấu Danh Dự: không có lính
const GALA_NIGHT = GALA_RULE?.rule === 'night'; // Đêm Săn: chỉ thấy địch trong 13m (dùng chung luật Đêm Đen)
// TRẬN CUỐI ĐẠI TIỆC (?mode=1v1&gala=final, mở khi xong 4 hồi): đấu quỷ Vocalt, luật Ấn Ký Tím
const IS_FINAL = MODE === 'match' && !IS_2V2 && TRIAL_ROOM === null && GALA_HALL === null && params.get('gala') === 'final' && galaFinalOpen(loadGala());
if (IS_FINAL) DIFF_ID = 'hard';
let finalRules = null;
// Bản đồ Sảnh Khiêu Vũ (map.js theme 'ballroom'): trận Thử Thách Gia Tộc của Đại Tiệc; ?map=ballroom để thử ở trận khác
const MAP_THEME = GALA_HALL !== null || IS_FINAL || params.get('map') === 'ballroom' ? 'ballroom' : null;
// Thoát HTML cho chữ người chơi tự đặt (tên hiện cho đối thủ)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
if (!BOT_DIFFICULTY[DIFF_ID]) DIFF_ID = DEFAULT_BOT_DIFFICULTY;
saveDiff(DIFF_ID);

// --- THIẾT BỊ: máy tính (chuột + phím) hoặc điện thoại (joystick + nút cảm ứng) ---
// ?device=pc|mobile, nếu không có thì lấy lựa chọn lần trước, lần đầu thì tự nhận diện màn cảm ứng
function detectDevice() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  return coarse && navigator.maxTouchPoints > 0 ? 'mobile' : 'pc';
}
function loadSavedDevice() {
  try { return localStorage.getItem('lifeArena.device'); } catch { return null; }
}
function saveDevice(id) {
  try { localStorage.setItem('lifeArena.device', id); } catch { /* bỏ qua */ }
}
let DEVICE = params.get('device') || loadSavedDevice() || detectDevice();
if (DEVICE !== 'mobile') DEVICE = 'pc';

// --- CHẤT LƯỢNG ĐỒ HOẠ: 'high' | 'low' (mặc định: điện thoại Thấp, máy tính Cao) ---
// Thấp: tắt bóng đổ, độ nét 1x (màn điện thoại thường 3x -> vẽ ít điểm ảnh hơn ~9 lần), tắt khử răng cưa.
function loadSavedQuality() {
  try { return localStorage.getItem('lifeArena.quality'); } catch { return null; }
}
function saveQuality(id) {
  try { localStorage.setItem('lifeArena.quality', id); } catch { /* bỏ qua */ }
}
let QUALITY = params.get('quality') || loadSavedQuality() || (DEVICE === 'mobile' ? 'low' : 'high');
if (QUALITY !== 'low') QUALITY = 'high';
document.body.classList.toggle('device-mobile', DEVICE === 'mobile');

// view: 'practice' = vào thẳng sảnh luyện tập (đổi tướng ngay trong sảnh); bỏ trống = màn hình chính
// mode: 'match' (1v1 với bot) | 'team' (2v2 với bot) | 'lobby'
function gotoMode(mode, champId = CHAMP_ID, view = null) {
  if ((mode === 'match' || mode === 'team') && !ownsChamp(champId)) return; // tướng chưa có: chỉ Đấu tập
  const url = new URL(window.location.href);
  if (mode === 'team') { url.searchParams.set('mode', '2v2'); url.searchParams.delete('trial'); mode = 'match'; }
  else if (mode === 'match') url.searchParams.set('mode', '1v1');
  else url.searchParams.delete('mode');
  if (mode !== 'match' && view === 'practice') url.searchParams.set('view', 'practice');
  else url.searchParams.delete('view');
  url.searchParams.delete('tryskin'); // xem thử skin chỉ giữ khi gọi gotoTrySkin
  if (mode !== 'match') url.searchParams.delete('trial');
  url.searchParams.set('champ', champId);
  url.searchParams.set('diff', DIFF_ID);
  saveChamp(champId);
  window.location.href = url.toString();
}

// Hẹn chiếu hoạt cảnh skin ở lần tải trang kế tiếp (sau khi tải lại để mặc / xem thử skin)
function requestShowcase(skinId) {
  if (!SKINS[skinId]?.showcase) return;
  try { sessionStorage.setItem('lifeArena.showcase', skinId); } catch { /* bỏ qua */ }
}
function takeShowcaseRequest() {
  try {
    const id = sessionStorage.getItem('lifeArena.showcase');
    sessionStorage.removeItem('lifeArena.showcase');
    return id;
  } catch { return null; }
}

// Xem thử skin (kể cả chưa có): đổi sang đúng tướng của skin, ở màn hình chính hoặc Đấu tập
function gotoTrySkin(skinId, view = null) {
  const s = SKINS[skinId];
  if (!s) return;
  if (view !== 'practice') requestShowcase(skinId);
  const url = new URL(window.location.href);
  url.searchParams.delete('mode');
  url.searchParams.set('champ', s.champ);
  url.searchParams.set('tryskin', s.id);
  if (view === 'practice') url.searchParams.set('view', 'practice'); else url.searchParams.delete('view');
  saveChamp(s.champ);
  window.location.href = url.toString();
}

// Tạo tướng theo id (sc: scene khác, VD bệ trưng bày tướng ở màn hình chính)
function createChampion(id, opts, sc = scene) {
  if (id === 'mage') return new EraserMage(sc, opts);
  if (id === 'tyrant') return new SunTyrant(sc, opts);
  if (id === 'golem') return new StoneGolem(sc, opts);
  if (id === 'archer') return new WindArcher(sc, opts);
  if (id === 'vampire') return new BloodVampire(sc, opts);
  if (id === 'beast') return new BeastMage(sc, opts);
  if (id === 'flame') return new FlameFist(sc, opts);
  if (id === 'frost') return new FrostHealer(sc, opts);
  if (id === 'shadow') return new MoonShadow(sc, opts);
  if (id === 'axolotl') return new BlackAxolotl(sc, opts);
  if (id === 'bell') return new BellPriestess(sc, opts);
  if (id === 'hunter') return new KirraHunter(sc, opts);
  return new RobloxCharacter(sc, { ...opts, name: opts.name || CHAMPIONS.brawler.name });
}

// --- Scene, Camera, Renderer ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

// Màn hình ảo: điện thoại cầm dọc thì cả game xoay ngang (viewport.w/h là kích thước nằm ngang)
viewport.update(DEVICE === 'mobile');
const camera = new THREE.PerspectiveCamera(CAMERA_FOV, viewport.w / viewport.h, 0.1, 500);
// Khử răng cưa chỉ chọn được lúc tạo renderer -> đổi chất lượng giữa chừng thì lần tải trang sau mới có hiệu lực
const renderer = new THREE.WebGLRenderer({ antialias: QUALITY === 'high', powerPreference: 'high-performance' });
renderer.setSize(viewport.w, viewport.h);
renderer.setPixelRatio(QUALITY === 'low' ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = QUALITY === 'high';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

// --- Thế giới ---
const world = new World();
const match = new Match(TRIAL_ROOM !== null ? TRIAL.deathsToLose : GALA_HALL !== null ? GALA_DEATHS : IS_FINAL ? GALA_FINAL.deaths : IS_TEAM ? MATCH.teamDeathsToLose : MATCH.deathsToLose);
const vfx = new VFXManager(scene);
const projectiles = new ProjectileManager(scene);

let map = null;
let enemy = null;      // tướng đối thủ (2v2: tướng địch đầu tiên)
let bot = null;        // bot điều khiển `enemy` (1v1 / qua mạng khi khách thoát)
let teamBots = [];     // 2v2: mọi bot (đồng đội + 2 địch)
let others = [];       // mọi tướng không phải của người chơi (cập nhật mỗi bước)
let onlineChamps = null; // qua mạng: { ô: tướng } - 1v1 { blue, red }, 2v2 { b0, b1, r0, r1 }
let remoteChamp = null;  // chủ phòng: tướng do khách điều khiển
let towers = [];
let spawner = null;
let dummy = null;
let healthPacks = null;
let character;
let hostSync = null;   // chơi qua mạng: mình là chủ phòng
let guestSync = null;  // chơi qua mạng: mình là khách

if (IS_ONLINE) {
  // TRẬN VỚI BẠN: chủ phòng phe Xanh, khách phe Đỏ (camera khách xoay ngược nên vẫn thấy nhà mình ở dưới)
  map = new LaneMap(scene, { theme: MAP_THEME });
  let OPP_ID = params.get('opp');
  if (!CHAMPIONS[OPP_ID]) OPP_ID = 'brawler';
  const myTeam = IS_GUEST ? 'red' : 'blue';
  const oppTeam = IS_GUEST ? 'blue' : 'red';
  const spawnOf = (team) => new THREE.Vector3(0, 0, team === 'blue' ? MAP.spawnZ : -MAP.spawnZ);
  const oppSkin = SKINS[params.get('oskin')]?.champ === OPP_ID ? SKINS[params.get('oskin')] : null;
  const oppName = params.get('oname') ? esc(params.get('oname').slice(0, 48)) : 'Bạn của bạn';
  const friendName = `${oppName} · ${CHAMPIONS[OPP_ID].name}`;
  if (ONLINE_FMT === '1v1') {
    const mine = createChampion(CHAMP_ID, { team: myTeam, name: 'Bạn', spawnPoint: spawnOf(myTeam), skin: MY_SKIN });
    const theirs = createChampion(OPP_ID, { team: oppTeam, name: friendName, spawnPoint: spawnOf(oppTeam), skin: oppSkin });
    // Thứ tự thêm vào thế giới giống nhau ở 2 máy: Xanh trước, Đỏ sau
    for (const c of myTeam === 'blue' ? [mine, theirs] : [theirs, mine]) world.add(c);
    character = mine;
    enemy = theirs;
    onlineChamps = { blue: myTeam === 'blue' ? mine : theirs, red: myTeam === 'red' ? mine : theirs };
    remoteChamp = onlineChamps.red;
  } else {
    // 2v2 QUA MẠNG: 4 ô b0 b1 r0 r1, dựng cùng thứ tự ở 2 máy. Bot chạy trên máy chủ phòng.
    //   coop: b0 chủ phòng, b1 khách, r0 r1 bot · vs: b0 chủ phòng, b1 bot, r0 khách, r1 bot
    const botIds = (params.get('bots') || '').split(',').map(id => CHAMPIONS[id] ? id : 'brawler');
    const hostId = IS_GUEST ? OPP_ID : CHAMP_ID;
    const guestId = IS_GUEST ? CHAMP_ID : OPP_ID;
    const layout = ONLINE_FMT === 'coop'
      ? { b0: ['host', hostId], b1: ['guest', guestId], r0: ['bot', botIds[0]], r1: ['bot', botIds[1] ?? 'brawler'] }
      : { b0: ['host', hostId], b1: ['bot', botIds[0]], r0: ['guest', guestId], r1: ['bot', botIds[1] ?? 'brawler'] };
    const myRole = IS_GUEST ? 'guest' : 'host';
    const label = `Bot ${BOT_DIFFICULTY[DIFF_ID].label}`;
    onlineChamps = {};
    for (const [slot, [who, id]] of Object.entries(layout)) {
      const team = slot[0] === 'b' ? 'blue' : 'red';
      const side = slot[1] === '0' ? -1 : 1;
      const isMe = who === myRole;
      const name = isMe ? 'Bạn' : who === 'bot' ? `${CHAMPIONS[id].name} (${label})` : friendName;
      const c = createChampion(id, {
        team, name, spawnPoint: new THREE.Vector3(side * 3, 0, team === 'blue' ? MAP.spawnZ : -MAP.spawnZ),
        skin: isMe ? MY_SKIN : who === 'bot' ? null : oppSkin
      });
      c.netSlot = slot;
      c.netRole = who;
      world.add(c);
      onlineChamps[slot] = c;
      if (isMe) character = c;
      if (who === 'guest') remoteChamp = c;
    }
    enemy = Object.values(onlineChamps).find(c => c.team !== character.team);
    // Chủ phòng điều khiển bot (khách chỉ vẽ theo ảnh chụp)
    if (IS_HOST) {
      teamBots = Object.values(onlineChamps).filter(c => c.netRole === 'bot').map(c => {
        const b = new BotController(c, world, DIFF_ID);
        b.laneSide = c.netSlot[1] === '0' ? -1 : 1;
        return b;
      });
    }
  }
  healthPacks = new HealthPackManager(scene, world);
  towers = [
    world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, MAP.towerZ))),
    world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)))
  ];
  spawner = new MinionSpawner(scene, world);
} else if (IS_2V2) {
  // TRẬN 2v2: bạn + bot đồng đội phe Xanh, 2 bot phe Đỏ. 3 bot là 3 tướng khác nhau, khác tướng của bạn.
  // Ép tướng bot: ?ally=frost&bots=mage,tyrant
  map = new LaneMap(scene, { theme: MAP_THEME });
  const spawnAt = (team, side) => new THREE.Vector3(side * 3, 0, team === 'blue' ? MAP.spawnZ : -MAP.spawnZ);
  character = world.add(createChampion(CHAMP_ID, { team: 'blue', name: 'Bạn', spawnPoint: spawnAt('blue', -1), skin: MY_SKIN }));
  healthPacks = new HealthPackManager(scene, world);
  const pool = BOT_CHAMPION_POOL.filter(id => id !== CHAMP_ID);
  const pick = (forced) => {
    const id = pool.includes(forced) ? forced : pool[Math.floor(Math.random() * pool.length)];
    pool.splice(pool.indexOf(id), 1);
    return id;
  };
  const forcedFoes = (params.get('bots') || '').split(',');
  const allyId = pick(params.get('ally'));
  const foeIds = [pick(forcedFoes[0]), pick(forcedFoes[1])];
  const label = `Bot ${BOT_DIFFICULTY[DIFF_ID].label}`;
  const ally = world.add(createChampion(allyId, { team: 'blue', name: `Đồng đội · ${CHAMPIONS[allyId].name} (${label})`, spawnPoint: spawnAt('blue', 1) }));
  const foes = foeIds.map((id, i) => world.add(createChampion(id, {
    team: 'red', name: `${CHAMPIONS[id].name} (${label})`, spawnPoint: spawnAt('red', i ? 1 : -1)
  })));
  enemy = foes[0];
  teamBots = [ally, ...foes].map(c => new BotController(c, world, DIFF_ID));
  teamBots[0].laneSide = 1;                          // đồng đội đứng bên phải (bạn bên trái)
  teamBots[1].laneSide = -1; teamBots[2].laneSide = 1;
  towers = [
    world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, MAP.towerZ))),
    world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)))
  ];
  spawner = new MinionSpawner(scene, world);
} else if (IS_MATCH) {
  // TRẬN 1v1: người chơi phe Xanh (dưới), Bot phe Đỏ (trên)
  map = new LaneMap(scene, { theme: MAP_THEME });
  character = world.add(createChampion(CHAMP_ID, {
    team: 'blue', name: 'Bạn', spawnPoint: new THREE.Vector3(0, 0, MAP.spawnZ), skin: MY_SKIN
  }));
  healthPacks = new HealthPackManager(scene, world);
  // Bot chọn ngẫu nhiên 1 tướng trong BOT_CHAMPION_POOL (hoặc ép bằng ?bot=brawler|mage)
  const forcedBot = params.get('bot');
  const BOT_CHAMP = IS_FINAL ? GALA_FINAL.champ
    : BOT_CHAMPION_POOL.includes(forcedBot)
    ? forcedBot
    : BOT_CHAMPION_POOL[Math.floor(Math.random() * BOT_CHAMPION_POOL.length)];
  enemy = world.add(createChampion(BOT_CHAMP, {
    team: 'red',
    name: TRIAL_ROOM !== null ? `Linh hồn ${KINGS[TRIAL_ROOM].name} · ${CHAMPIONS[BOT_CHAMP].name}`
      : GALA_HALL !== null ? `Khách nhà ${HALLS[GALA_HALL].house} · ${CHAMPIONS[BOT_CHAMP].name}`
      : IS_FINAL ? 'Quỷ Vocalt · Vị Khách Không Mời'
      : `${CHAMPIONS[BOT_CHAMP].name} (Bot ${BOT_DIFFICULTY[DIFF_ID].label})`,
    spawnPoint: new THREE.Vector3(0, 0, -MAP.spawnZ),
    skin: IS_FINAL ? SKINS[GALA_FINAL.skin] : null
  }));
  bot = new BotController(enemy, world, DIFF_ID);
  towers = [
    world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, MAP.towerZ))),
    world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)))
  ];
  spawner = new MinionSpawner(scene, world);
} else {
  // SẢNH LUYỆN TẬP: đấu trường rộng + hình nhân biết đánh trả
  new TestingArena(scene);
  world.bounds = { halfWidth: 60, halfLength: 60 };
  world.bushes = [];
  world.fountains = [];
  character = world.add(createChampion(CHAMP_ID, {
    team: 'blue', name: 'Bạn', spawnPoint: new THREE.Vector3(0, 0, 0), skin: MY_SKIN
  }));
  character.facingAngle = character.currentYaw = -Math.PI * 0.75;
  dummy = world.add(new TrainingDummy(scene, new THREE.Vector3(-7, 0, -11), 'red'));
  dummy.name = 'Hình Nhân Tập';
  dummy.onAttackHit = () => soundFX.playHitImpact(false);
}

others = world.units.filter(u => u.isChampion && u !== character);

const indicators = new SkillIndicatorManager(scene, CHAMP_ID);
const mobaCam = new MOBAIsometricCamera(camera, { flip: character.team === 'red' });
const ME = character.team;
const OPP = ME === 'blue' ? 'red' : 'blue';
mobaCam.currentTarget.copy(character.position).add(mobaCam.lookAtOffset);
camera.position.copy(mobaCam.currentTarget).add(mobaCam.offset);
camera.lookAt(mobaCam.currentTarget);
const input = new InputManager(renderer.domElement, camera, character, vfx, world, indicators, mobaCam);
const bars = new UnitBars(document.getElementById('bars-container'), camera);
const chainBursts = new ChainBursts(scene); // hiệu ứng hạ gục "Xích Đứt"
const trialNight = document.getElementById('trial-night');
if (TRIAL_ROOM !== null) {
  trialRules = new TrialRules(TRIAL_ROOM, {
    scene, world, character, enemy, spawner, healthPacks, vfx,
    ui: {
      announce: (text, color) => showAnnounce(text, color),
      frost: (on) => document.getElementById('trial-frost')?.classList.toggle('show', on),
      heal: (unit, amount) => spawnDamageNumber(amount, unit.position, 'heal', 4.5),
      shake: (n) => mobaCam.addShake(n)
    }
  });
  const T = TRIALS[TRIAL_ROOM];
  const tb = document.getElementById('trial-banner');
  if (tb) { tb.innerHTML = `<b>⚔ Thử Thách Vua · Phòng ${TRIAL_ROOM + 1}</b> ${T.icon} ${T.name}<small>${T.desc} · Linh hồn vua: +${Math.round((TRIAL.botHp - 1) * 100)}% máu, +${Math.round((TRIAL.botDamage - 1) * 100)}% sát thương · ${TRIAL.deathsToLose} mạng</small>`; tb.classList.add('show'); }
  trialNight?.classList.toggle('show', T.rule === 'night');
}
if (GALA_HALL !== null && enemy) {
  // Khách dự tiệc = bot Khó tăng sức
  enemy.powerMult = GALA_TRIAL.botDamage;
  enemy.baseMaxHp = Math.round(enemy.baseMaxHp * GALA_TRIAL.botHp);
  enemy.applyItems?.();
  enemy.health.current = enemy.health.max;
  const G = GALA_TRIALS[GALA_HALL];
  if (G.rule === 'masquerade') enemy.masked = true; // Vũ Hội Mặt Nạ: ẩn tên + thanh máu đối thủ
  trialNight?.classList.toggle('show', GALA_NIGHT);
  if (G.rule === 'contract') character.goldMult = enemy.goldMult = 2; // Giao Kèo: vàng x2 cả hai bên (chết mất nửa: world.onDeath)
  const tb = document.getElementById('trial-banner');
  if (tb) {
    tb.innerHTML = `<b>${G.icon} Thử Thách Gia Tộc · Sảnh ${HALLS[GALA_HALL].house}</b> ${G.name}<small>${G.desc} · Khách dự tiệc: +${Math.round((GALA_TRIAL.botHp - 1) * 100)}% máu, +${Math.round((GALA_TRIAL.botDamage - 1) * 100)}% sát thương · ${GALA_DEATHS} mạng</small>`;
    tb.classList.add('show', 'gala');
  }
}
if (IS_FINAL && enemy) {
  // Quỷ Vocalt: mạnh như linh hồn vua
  enemy.powerMult = GALA_FINAL.botDamage;
  enemy.baseMaxHp = Math.round(enemy.baseMaxHp * GALA_FINAL.botHp);
  enemy.applyItems?.();
  enemy.health.current = enemy.health.max;
  finalRules = new VocaltMark({
    scene, character, enemy, vfx,
    ui: { announce: (text, color) => showAnnounce(text, color), shake: (n) => mobaCam.addShake(n) }
  });
  const tb = document.getElementById('trial-banner');
  if (tb) {
    tb.innerHTML = `<b>${GALA_FINAL.icon} Trận cuối Đại Tiệc · ${GALA_FINAL.name}</b> 🟣 Luật Ấn Ký Tím<small>${GALA_FINAL.desc} · Vocalt: +${Math.round((GALA_FINAL.botHp - 1) * 100)}% máu, +${Math.round((GALA_FINAL.botDamage - 1) * 100)}% sát thương · ${GALA_FINAL.deaths} mạng</small>`;
    tb.classList.add('show', 'gala', 'final');
  }
}
window.__trial = trialRules;
window.__final = finalRules;
// Thanh đếm ngược ấn ký tím (HUD): hiện khi ấn đang cháy
const finalMarkEl = document.getElementById('final-mark');
let finalMarkLeft = -1;
function renderFinalMark() {
  const m = finalRules.mark;
  finalMarkEl?.classList.toggle('show', !!m);
  if (!m || !finalMarkEl) { finalMarkLeft = -1; return; }
  const left = Math.max(0, MARK_RULE.fuse - m.t);
  const shown = Math.ceil(left * 10) / 10;
  if (shown !== finalMarkLeft) {
    finalMarkLeft = shown;
    setText($('final-mark-text'), `🟣 Ấn Ký Tím nổ sau ${shown.toFixed(1)}s · đánh trúng Vocalt!`);
    $('final-mark-fill').style.width = `${(left / MARK_RULE.fuse) * 100}%`;
    finalMarkEl.classList.toggle('hot', left < 1);
  }
}

// Expose globals for debugging/verification
window.__mode = MODE;
window.__dummy = dummy;
window.__character = character;
window.__enemy = enemy;
window.__bot = bot;
window.__teamBots = teamBots;
window.__others = others;
window.__world = world;
window.__renderer = renderer;
window.__match = match;
window.__spawner = spawner;
window.__vfx = vfx;
window.__input = input;
window.__camera = camera;

// Audio Unlock
window.addEventListener('click', () => soundFX.init(), { once: true });
window.addEventListener('keydown', () => soundFX.init(), { once: true });

// --- Ground Mouse Indicator (AoV Target Reticle) ---
const mouseReticle = new THREE.Mesh(
  new THREE.RingGeometry(0.8, 1.0, 32),
  new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
);
mouseReticle.rotation.x = -Math.PI / 2;
mouseReticle.position.y = 0.05;
scene.add(mouseReticle);

// --- Resize Handler (kể cả xoay máy / đổi thiết bị) ---
function handleResize() {
  viewport.update(DEVICE === 'mobile');
  camera.aspect = viewport.w / viewport.h;
  camera.updateProjectionMatrix();
  renderer.setSize(viewport.w, viewport.h);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 150));

// --- UI Elements ---
const $ = (id) => document.getElementById(id);
const damageContainer = $('damage-container');

const hudHpFill = $('hud-hp-fill');
const hudHpTrail = $('hud-hp-trail');
const hudHpText = $('hud-hp-text');
const hudMpFill = $('hud-mp-fill');
const hudMpText = $('hud-mp-text');
// Thanh nộ: chỉ tướng có nộ (Hắc Giông)
const hudRage = character.kit?.RAGE ? $('hud-rage') : null;
const hudRageFill = $('hud-rage-fill');
const hudRageText = $('hud-rage-text');
if (hudRage) hudRage.style.display = '';

const deathOverlay = $('death-overlay');
const respawnCount = $('respawn-count');
const gameoverOverlay = $('gameover-overlay');
const guideOverlay = $('guide-overlay');

// Vạch chia thanh máu kiểu Liên Quân: mảnh mỗi 100 máu, đậm mỗi 1000 máu
const hudTicks = $('hud-hp-ticks');
if (hudTicks) {
  hudTicks.style.setProperty('--tick-minor', `${(100 / character.health.max) * 100}%`);
  hudTicks.style.setProperty('--tick-major', `${(1000 / character.health.max) * 100}%`);
}

// Hiển thị năng lượng tiêu hao trên ô chiêu
for (const key of ['Z', 'X', 'C']) {
  const el = $(`cost-${key.toLowerCase()}`);
  if (el) el.textContent = character.kit[key].manaCost;
}

// Ghi thanh máu/năng lượng (chỉ đụng DOM khi giá trị đổi)
function setWidth(elem, ratio) {
  if (!elem) return;
  const w = `${(Math.max(0, Math.min(1, ratio)) * 100).toFixed(2)}%`;
  if (elem.style.width !== w) elem.style.width = w;
}
function setText(elem, text) {
  if (elem && elem.textContent !== text) elem.textContent = text;
}

// --- Bảng tỉ số: mỗi phe có 7 "mạng" ---
// Cột "BẠN" (id *-blue) luôn là phe của người chơi, cột "ĐỐI THỦ" (id *-red) là phe kia
// (khách chơi qua mạng ở phe Đỏ nhưng vẫn thấy mình ở cột BẠN)
function renderLives(team, slot) {
  const el = $(`lives-${slot}`);
  if (!el) return;
  const left = match.livesLeft(team);
  let html = '';
  for (let i = 0; i < match.deathsToLose; i++) {
    html += `<span class="sb-life${i < left ? '' : ' lost'}"></span>`;
  }
  el.innerHTML = html;
}
let scoreKey = '';
function renderScore() {
  const key = `${match.deaths.blue}-${match.deaths.red}`;
  if (key === scoreKey) return;
  scoreKey = key;
  setText($('kills-blue'), `${match.deaths[OPP] || 0}`);
  setText($('kills-red'), `${match.deaths[ME] || 0}`);
  renderLives(ME, 'blue');
  renderLives(OPP, 'red');
}
renderScore();

// --- Thông báo giữa màn hình ---
const announce = document.createElement('div');
announce.id = 'announce';
document.body.appendChild(announce);
let announceTimer = 0;
function showAnnounce(text, color) {
  announce.textContent = text;
  announce.style.color = color;
  announce.classList.add('show');
  announceTimer = 2.2;
}

// Click on hotbar slots to cast directly
// Điện thoại: joystick + nút cảm ứng (tạo trước khi gắn sự kiện click cho ô chiêu)
const mobile = new MobileControls({ input, character, world, indicators, champ: CHAMP });
mobile.setEnabled(DEVICE === 'mobile');
if (DEVICE === 'mobile') guideOverlay?.classList.add('hidden'); // màn nhỏ: ẩn hướng dẫn, chạm ô trạng thái để xem

// Máy tính: bấm vào ô chiêu để tung (điện thoại do MobileControls xử lý bằng chạm & kéo)
const desktopOnly = (fn) => (e) => { e.stopPropagation(); if (!mobile.enabled) fn(); };
$('slot-z')?.addEventListener('click', desktopOnly(() => input.directCast('Z')));
$('slot-x')?.addEventListener('click', desktopOnly(() => input.directCast('X')));
$('slot-c')?.addEventListener('click', desktopOnly(() => input.directCast('C')));
$('slot-dash')?.addEventListener('click', desktopOnly(() => input.handleDash()));

// Chọn thiết bị ở sảnh (đổi ngay, không cần tải lại)
function setDevice(id) {
  DEVICE = id;
  saveDevice(id);
  document.body.classList.toggle('device-mobile', id === 'mobile');
  mobile.setEnabled(id === 'mobile');
  handleResize(); // bật/tắt xoay ngang cưỡng bức
  input.cancelAiming();
  document.querySelectorAll('.device-btn').forEach(b => b.classList.toggle('selected', b.dataset.device === id));
  if (id === 'mobile') guideOverlay?.classList.add('hidden');
  else guideOverlay?.classList.remove('hidden');
}
document.querySelectorAll('.device-btn').forEach(btn => {
  btn.classList.toggle('selected', btn.dataset.device === DEVICE);
  btn.addEventListener('click', (e) => { e.stopPropagation(); setDevice(btn.dataset.device); });
});
// Chọn chất lượng đồ hoạ (sảnh hoặc nút trong trận) - đổi ngay, không cần tải lại
function setQuality(id) {
  QUALITY = id === 'low' ? 'low' : 'high';
  saveQuality(QUALITY);
  renderer.setPixelRatio(QUALITY === 'low' ? 1 : Math.min(window.devicePixelRatio, 2));
  handleResize();
  const shadows = QUALITY === 'high';
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    // Vật liệu phải biên dịch lại để bật / tắt bóng đổ
    scene.traverse(o => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
    });
  }
  document.querySelectorAll('.quality-btn').forEach(b => b.classList.toggle('selected', b.dataset.quality === QUALITY));
  setText($('quality-toggle'), `⚙ Đồ hoạ: ${QUALITY === 'low' ? 'Thấp' : 'Cao'}`);
}
document.querySelectorAll('.quality-btn').forEach(btn => {
  btn.addEventListener('click', (e) => { e.stopPropagation(); setQuality(btn.dataset.quality); });
});
$('quality-toggle')?.addEventListener('click', (e) => { e.stopPropagation(); setQuality(QUALITY === 'low' ? 'high' : 'low'); });
setQuality(QUALITY);

// ---------- VÀNG & CỬA HÀNG (mua ở bất cứ đâu, phím B) ----------
// Sảnh luyện tập: vàng vô hạn để thử build đồ lên hình nhân (người dùng)
if (MODE === 'lobby') character.infiniteGold = true;
const shopPanel = $('shop-panel');
const shopGrid = $('shop-grid');
const shopOwned = $('shop-owned');
const itemSlotsEl = $('item-slots');
let shopRenderKey = '';
let shopCat = 'all';
const shopTabs = $('shop-tabs');
if (shopTabs) {
  shopTabs.innerHTML = ITEM_CATEGORIES.map(c => `<button class="shop-tab${c.id === shopCat ? ' selected' : ''}" data-cat="${c.id}">${c.name}</button>`).join('');
  shopTabs.addEventListener('click', (e) => {
    const b = e.target.closest('.shop-tab');
    if (!b) return;
    shopCat = b.dataset.cat;
    shopTabs.querySelectorAll('.shop-tab').forEach(t => t.classList.toggle('selected', t.dataset.cat === shopCat));
    shopRenderKey = '';
  });
}
function isShopOpen() { return !!shopPanel?.classList.contains('show'); }
function toggleShop(open = !isShopOpen()) {
  shopPanel?.classList.toggle('show', open);
  if (open) input.cancelAiming();
  shopRenderKey = '';
}
// Vẽ lại khi vàng (làm tròn) / đồ thay đổi
function renderEcon() {
  const gold = character.infiniteGold ? Infinity : Math.floor(character.gold ?? 0);
  const goldText = character.infiniteGold ? '∞' : `${gold}`;
  const key = `${gold}|${character.items.join()}|${isShopOpen()}|${shopCat}`;
  if (key === shopRenderKey) return;
  shopRenderKey = key;
  const cheapest = ITEMS.reduce((m, it) => Math.min(m, it.price), Infinity);
  const gt = $('gold-text');
  setText(gt, `💰 ${goldText}`);
  gt?.classList.toggle('can-buy', character.items.length < GOLD.maxItems && gold >= cheapest);
  if (itemSlotsEl) {
    itemSlotsEl.innerHTML = Array.from({ length: GOLD.maxItems }, (_, i) => {
      const it = ITEM_BY_ID[character.items[i]];
      return it ? `<div class="item-slot" title="${it.name}: ${it.desc}">${it.icon}</div>` : '<div class="item-slot empty"></div>';
    }).join('');
  }
  if (!isShopOpen()) return;
  setText($('shop-gold'), character.infiniteGold ? '💰 ∞ (sảnh luyện tập)' : `💰 ${gold}`);
  setText(document.querySelector('.shop-owned-title'), character.infiniteGold ? 'Đồ đang có (bấm để bỏ)' : 'Đồ đang có (bấm để bán lại 60%)');
  shopGrid.innerHTML = ITEMS.filter(it => shopCat === 'all' || it.cat === shopCat).map(it => {
    const owned = character.items.filter(id => id === it.id).length; // mua trùng được
    const block = character.buyBlock(it.id);
    const cost = character.buyCost(it.id); // đã trừ nguyên liệu đang có
    const icons = (ids) => ids.map(id => `<span title="${ITEM_BY_ID[id].name}">${ITEM_BY_ID[id].icon}</span>`).join(' ');
    // Công thức: món ghép hiện nguyên liệu; nguyên liệu hiện các món ghép được từ nó
    const recipe = it.from
      ? `<span class="si-recipe">Ghép: ${icons(it.from)}</span>`
      : (ITEM_BUILDS_INTO[it.id]?.length ? `<span class="si-recipe">Dùng ghép: ${icons(ITEM_BUILDS_INTO[it.id])}</span>` : '');
    const price = cost < it.price ? `💰 ${cost} <s class="si-old">${it.price}</s>` : `💰 ${it.price}`;
    return `<button class="shop-item${owned ? ' owned' : ''}${cost < it.price ? ' discount' : ''}" data-id="${it.id}" ${block ? 'disabled' : ''} title="${block || (cost < it.price ? 'Có nguyên liệu: bấm để ghép' : 'Bấm để mua')}">
      <span class="si-top"><span class="si-icon">${it.icon}</span>${it.name}${owned ? `<span class="si-count">x${owned}</span>` : ''}</span>
      <span class="si-desc">${it.desc}</span>
      ${recipe}
      <span class="si-price">${price}</span>
    </button>`;
  }).join('');
  shopOwned.innerHTML = character.items.length
    ? character.items.map((id, i) => `<button class="owned-item" data-slot="${i}">${ITEM_BY_ID[id].icon} ${ITEM_BY_ID[id].name} · ${character.infiniteGold ? 'bỏ' : `bán ${Math.floor(ITEM_BY_ID[id].price * GOLD.sellRatio)}`}</button>`).join('')
    : '<span class="si-desc">Chưa có món nào</span>';
}
shopGrid?.addEventListener('click', (e) => {
  const b = e.target.closest('.shop-item');
  if (b && !b.disabled && character.buyItem(b.dataset.id)) { soundFX.playStunChime?.(); shopRenderKey = ''; }
});
shopOwned?.addEventListener('click', (e) => {
  const b = e.target.closest('.owned-item');
  if (b && character.sellItem(Number(b.dataset.slot))) shopRenderKey = '';
});
for (const el of [shopPanel, $('econ-bar')]) {
  el?.addEventListener('mousedown', (e) => e.stopPropagation()); // bấm cửa hàng không tính là đánh thường
  el?.addEventListener('pointerdown', (e) => e.stopPropagation());
}
$('shop-btn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleShop(); });
$('shop-close')?.addEventListener('click', (e) => { e.stopPropagation(); toggleShop(false); });
window.addEventListener('keydown', (e) => {
  if (e.target?.tagName === 'INPUT') return;
  if (e.code === 'KeyB' && !e.repeat && !isHome()) toggleShop();
  else if (e.code === 'Escape' && isShopOpen()) toggleShop(false);
});
// Điện thoại không có phím H: chạm vào ô trạng thái để ẩn/hiện bảng hướng dẫn
$('status-pill')?.addEventListener('click', () => { if (mobile.enabled) guideOverlay?.classList.toggle('hidden'); });
$('go-restart')?.addEventListener('click', () => window.location.reload());
$('go-lobby')?.addEventListener('click', () => gotoMode('lobby'));
$('leave-btn')?.addEventListener('click', () => gotoMode('lobby'));
$('enter-match-btn')?.addEventListener('click', (e) => { e.stopPropagation(); openMatchSetup(); });

// Bảng hướng dẫn + tên chiêu trên thanh chiêu theo tướng đang chọn
setText($('guide-title'), `⚔️ ${champLabel(CHAMP)}`);
for (const key of ['Z', 'X', 'C']) {
  const s = CHAMP.skills[key];
  setText($(`guide-${key.toLowerCase()}-name`), `${s.name}:`);
  setText($(`guide-${key.toLowerCase()}-desc`), ` ${s.desc}`);
  setText($(`name-${key.toLowerCase()}`), s.name);
}
setText($('name-m1'), CHAMP.basic.name);
setText($('guide-m1'), CHAMP.basic.desc);

// Nhãn khoá trên thẻ tướng chưa sở hữu: giá / cách mở
function lockText(id) {
  const u = champUnlock(id);
  if (u.kind === 'firstWin') return '🔒 Thắng 1 trận để mở';
  if (u.kind === 'event') return `🔒 Quà sự kiện · ${u.label}`;
  if (u.kind === 'buy') return `🔒 ${u.price.toLocaleString('vi-VN')} Ruby${u.starter ? ' · Tân thủ' : ''}`;
  return '';
}
const lockBadge = (id) => (ownsChamp(id) ? '' : `<span class="champ-lock">${lockText(id)}</span>`);

// Bảng chọn tướng ở sảnh (Đấu tập: thử được cả tướng chưa có)
const champPicker = $('champ-picker');
if (champPicker) {
  champPicker.innerHTML = Object.values(CHAMPIONS).map(c => `
    <button class="champ-card${c.id === CHAMP_ID ? ' selected' : ''}${ownsChamp(c.id) ? '' : ' locked'}" data-champ="${c.id}" style="--champ-color:${c.color}" title="${c.role}${ownsChamp(c.id) ? '' : ` · Chưa sở hữu, thử thoải mái ở Đấu tập · ${lockText(c.id)}`}">
      <span class="cc-name">${c.name}${ownsChamp(c.id) ? '' : ' 🔒'} <small>· ${c.title}</small></span>
      <span class="cc-role">${c.role}</span>
    </button>`).join('');
  champPicker.querySelectorAll('.champ-card').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.champ;
      if (id !== CHAMP_ID) gotoMode('lobby', id, 'practice');
    });
  });
}

// Chọn độ khó bot ở sảnh (không cần tải lại trang)
const diffPicker = $('diff-picker');
if (diffPicker) {
  diffPicker.innerHTML = Object.entries(BOT_DIFFICULTY).map(([id, d]) => `
    <button class="diff-btn diff-${id}${id === DIFF_ID ? ' selected' : ''}" data-diff="${id}">${d.label}</button>`).join('');
  diffPicker.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      DIFF_ID = btn.dataset.diff;
      saveDiff(DIFF_ID);
      diffPicker.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('selected', b === btn));
    });
  });
}

// --- CHỌN TƯỚNG TRƯỚC TRẬN: người chơi chọn tướng mang vào trận + độ khó; bot ngẫu nhiên ---
const matchSetup = $('match-setup');
let matchChamp = CHAMP_ID;
function renderMatchChamps() {
  const box = $('ms-champs');
  if (!box) return;
  box.innerHTML = Object.values(CHAMPIONS).map(c => `
    <button class="ms-card${c.id === matchChamp ? ' selected' : ''}${ownsChamp(c.id) ? '' : ' locked'}" data-champ="${c.id}" style="--champ-color:${c.color}">
      <span class="ms-card-name">${c.name} <small>· ${c.title}</small></span>
      <span class="ms-card-role">${c.role}</span>${lockBadge(c.id)}
      <span class="ms-card-skills">
        <span><b>Z</b>${c.skills.Z.name}</span>
        <span><b>X</b>${c.skills.X.name}</span>
        <span><b>C</b>${c.skills.C.name}</span>
      </span>
    </button>`).join('');
  box.querySelectorAll('.ms-card').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!ownsChamp(btn.dataset.champ)) { openChampShop(btn.dataset.champ); return; } // chưa có: mở cửa hàng
      matchChamp = btn.dataset.champ;
      renderMatchChamps();
    });
    btn.addEventListener('dblclick', () => gotoMode(matchSetupMode, btn.dataset.champ));
  });
}
// mode: 'match' (1v1) | 'team' (2v2: bạn + 1 bot đồng đội đấu 2 bot)
let matchSetupMode = 'match';
function openMatchSetup(mode = 'match') {
  matchSetupMode = mode === 'team' ? 'team' : 'match';
  if (!matchSetup) return gotoMode(matchSetupMode, firstOwnedChamp(CHAMP_ID));
  matchChamp = firstOwnedChamp(CHAMP_ID);
  renderMatchChamps();
  const team = matchSetupMode === 'team';
  setText($('ms-kicker'), team ? 'Đồng đội · 2 vs 2' : 'Đấu đơn · 1 vs 1');
  setText($('ms-opponent'), team
    ? `Đồng đội 1 bot + đối thủ 2 bot, ngẫu nhiên khác tướng của bạn · đội chết ${MATCH.teamDeathsToLose} mạng là thua`
    : `Ngẫu nhiên 1 trong ${BOT_CHAMPION_POOL.length} tướng`);
  matchSetup.classList.add('show');
  input.enabled = false;
  input.cancelAiming();
}
function closeMatchSetup() {
  matchSetup?.classList.remove('show');
  input.enabled = !isHome();
}
// Chặn chuột trong bảng để không đâm / ngắm chiêu ở phía sau
matchSetup?.addEventListener('mousedown', (e) => e.stopPropagation());
$('ms-cancel')?.addEventListener('click', closeMatchSetup);
$('ms-start')?.addEventListener('click', () => gotoMode(matchSetupMode, matchChamp));
window.addEventListener('keydown', (e) => {
  if (!matchSetup?.classList.contains('show') || champShop?.classList.contains('show')) return;
  if (e.code === 'Escape') closeMatchSetup();
  if (e.code === 'Enter') gotoMode(matchSetupMode, matchChamp);
});

// --- CHƠI VỚI BẠN (ở sảnh): tạo phòng / nhập mã 5 số, chọn tướng, chủ phòng bấm Bắt đầu ---
const onlineSetup = $('online-setup');
let netRoom = null;
let onlineChamp = firstOwnedChamp(CHAMP_ID); // tướng mình mang vào trận (chỉ tướng đã sở hữu)
let friendChamp = null;       // tướng bạn của bạn đã chọn
let friendSkin = null;        // skin bạn của bạn đang mặc (id)
let friendName = null;        // tên + danh hiệu bạn của bạn (hồ sơ)
// Kiểu trận (chủ phòng chọn, gửi cho khách): 1v1 · coop = 2 bạn cùng phe đấu 2 bot · vs = mỗi bạn kèm 1 bot đấu nhau
const ONLINE_FORMATS = {
  '1v1': { name: '1 vs 1', kicker: 'Chơi với bạn · 1 vs 1', desc: 'Bạn đấu bạn' },
  coop: { name: '2v2 · Cùng phe', kicker: 'Chơi với bạn · 2 vs 2 cùng phe', desc: 'Hai bạn cùng phe đấu 2 bot' },
  vs: { name: '2v2 · Đối đầu', kicker: 'Chơi với bạn · 2 vs 2 đối đầu', desc: 'Mỗi bạn kèm 1 bot, đấu nhau' }
};
let onlineFmt = '1v1';
const champMsg = () => ({ t: 'champ', id: onlineChamp, skin: equippedSkin(onlineChamp)?.id ?? null, name: profileLabel() });
function setOnlineStatus(text, kind = 'wait') {
  const el = $('on-status');
  if (!el) return;
  el.textContent = text;
  el.className = `on-status ${kind}`;
}
function renderOnlineLineup() {
  const isHostNow = netRoom?.role === 'host';
  const fmtBox = $('on-fmt');
  if (fmtBox) {
    // Khách: chỉ xem kiểu trận chủ phòng chọn
    const guestView = netRoom?.role === 'guest';
    fmtBox.innerHTML = Object.entries(ONLINE_FORMATS).map(([k, f]) =>
      `<button class="on-chip${k === onlineFmt ? ' selected' : ''}" data-fmt="${k}" style="--champ-color:#5fd0ff" title="${f.desc}"${guestView && k !== onlineFmt ? ' disabled' : ''}>${f.name}</button>`).join('');
    fmtBox.querySelectorAll('.on-chip').forEach(btn => btn.addEventListener('click', () => {
      if (netRoom?.role === 'guest') return;
      onlineFmt = btn.dataset.fmt;
      if (isHostNow) netRoom?.send({ t: 'fmt', f: onlineFmt });
      renderOnlineLineup();
    }));
  }
  setText($('on-kicker'), ONLINE_FORMATS[onlineFmt].kicker);
  const box = $('on-champs');
  if (box) {
    box.innerHTML = Object.values(CHAMPIONS).map(c => ownsChamp(c.id)
      ? `<button class="on-chip${c.id === onlineChamp ? ' selected' : ''}" data-champ="${c.id}" style="--champ-color:${c.color}">${c.name}</button>`
      : `<button class="on-chip locked" disabled style="--champ-color:${c.color}" title="Chưa sở hữu · ${lockText(c.id)}">${c.name} 🔒</button>`).join('');
    box.querySelectorAll('.on-chip[data-champ]').forEach(btn => btn.addEventListener('click', () => {
      onlineChamp = btn.dataset.champ;
      netRoom?.send(champMsg());
      renderOnlineLineup();
    }));
  }
  const connected = !!netRoom?.connected;
  setText($('on-friend'), !connected ? 'Chưa có ai trong phòng' : friendChamp ? CHAMPIONS[friendChamp].name : 'Đang chọn tướng...');
  const startBtn = $('on-start');
  const isHost = netRoom?.role === 'host';
  if (startBtn) startBtn.disabled = !(connected && isHost && friendChamp);
  setText($('on-start-tag'), !connected ? 'CHỜ BẠN' : isHost ? (friendChamp ? 'VÀO TRẬN ›' : 'CHỜ BẠN') : 'CHỦ PHÒNG BẤM');
}
// extra: { fmt, bots: [id, id], diff } cho trận 2v2 qua mạng
function gotoOnline(role, code, mine, theirs, theirSkin = null, theirName = null, extra = {}) {
  const url = new URL(window.location.href);
  const fmt = ONLINE_FORMATS[extra.fmt] ? extra.fmt : '1v1';
  if (fmt === '1v1') { url.searchParams.delete('fmt'); url.searchParams.delete('bots'); }
  else {
    url.searchParams.set('fmt', fmt);
    url.searchParams.set('bots', (extra.bots || []).filter(id => CHAMPIONS[id]).join(','));
  }
  if (extra.diff && BOT_DIFFICULTY[extra.diff]) url.searchParams.set('diff', extra.diff);
  url.searchParams.set('mode', 'online');
  url.searchParams.set('room', code);
  url.searchParams.set('role', role);
  url.searchParams.set('champ', mine);
  url.searchParams.set('opp', theirs);
  if (theirSkin && SKINS[theirSkin]?.champ === theirs) url.searchParams.set('oskin', theirSkin);
  else url.searchParams.delete('oskin');
  if (theirName) url.searchParams.set('oname', String(theirName).slice(0, 48)); else url.searchParams.delete('oname');
  url.searchParams.delete('view');
  url.searchParams.delete('trial');
  saveChamp(mine);
  window.location.href = url.toString();
}
function newNetRoom() {
  netRoom?.close();
  friendChamp = null;
  netRoom = new NetRoom();
  window.__net = netRoom;
  netRoom.onStatus = (text, kind) => {
    setOnlineStatus(text, kind);
    if (netRoom.code && netRoom.role === 'host') setText($('on-code'), netRoom.code);
    renderOnlineLineup();
  };
  netRoom.onPing = (ms) => setText($('on-ping'), `Độ trễ mạng: ${ms} ms${ms > 150 ? ' (hơi cao)' : ''}`);
  netRoom.onConnected = () => {
    netRoom.send(champMsg());
    if (netRoom.role === 'host') netRoom.send({ t: 'fmt', f: onlineFmt });
    renderOnlineLineup();
  };
  netRoom.onDisconnected = () => { friendChamp = null; friendSkin = null; friendName = null; setText($('on-ping'), ''); renderOnlineLineup(); };
  netRoom.onMessage = (msg) => {
    if (msg.t === 'fmt' && netRoom.role === 'guest' && ONLINE_FORMATS[msg.f]) { onlineFmt = msg.f; renderOnlineLineup(); }
    if (msg.t === 'champ' && CHAMPIONS[msg.id]) { friendChamp = msg.id; friendSkin = msg.skin ?? null; friendName = typeof msg.name === 'string' ? msg.name : null; renderOnlineLineup(); }
    // Khách: chủ phòng bấm Bắt đầu -> vào trận
    if (msg.t === 'start' && netRoom.role === 'guest') {
      const code = netRoom.code;
      netRoom.close();
      setOnlineStatus('Đang vào trận...', 'ok');
      const extra = { fmt: msg.fmt, bots: Array.isArray(msg.bots) ? msg.bots : [], diff: msg.diff };
      setTimeout(() => gotoOnline('guest', code, msg.guest, msg.host, msg.hostSkin, typeof msg.hostName === 'string' ? msg.hostName : null, extra), 600); // chờ chủ phòng mở lại phòng
    }
  };
  return netRoom;
}
function startOnlineMatch() {
  if (!netRoom?.connected || netRoom.role !== 'host' || !friendChamp) return;
  // Chốt ngay lúc bấm: khách sẽ ngắt kết nối để vào trận -> friendChamp bị xoá trước khi hết 250ms
  const code = netRoom.code, mine = onlineChamp, theirs = friendChamp, theirSkin = friendSkin, theirName = friendName;
  // 2v2: chủ phòng chọn 2 tướng bot (khác nhau, khác tướng 2 bạn) + độ khó của mình, gửi cho khách
  let bots = [];
  if (onlineFmt !== '1v1') {
    const pool = BOT_CHAMPION_POOL.filter(id => id !== mine && id !== theirs);
    for (let i = 0; i < 2; i++) bots.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0] ?? 'brawler');
  }
  const extra = { fmt: onlineFmt, bots, diff: DIFF_ID };
  netRoom.send({ t: 'start', host: mine, guest: theirs, hostSkin: equippedSkin(mine)?.id ?? null, hostName: profileLabel(), ...extra });
  setOnlineStatus('Đang vào trận...', 'ok');
  const room = netRoom;
  setTimeout(() => { room.close(); gotoOnline('host', code, mine, theirs, theirSkin, theirName, extra); }, 250);
}
function openOnlineSetup() {
  onlineSetup?.classList.add('show');
  input.enabled = false;
  input.cancelAiming();
  renderOnlineLineup();
}
function closeOnlineSetup() {
  onlineSetup?.classList.remove('show');
  input.enabled = !isHome();
  netRoom?.close();
  netRoom = null;
  friendChamp = null;
  setText($('on-code'), '– – – – –');
  setText($('on-ping'), '');
  setOnlineStatus('Một người tạo phòng, người kia nhập mã để vào.');
  renderOnlineLineup();
}
$('online-btn')?.addEventListener('click', (e) => { e.stopPropagation(); openOnlineSetup(); });
$('on-close')?.addEventListener('click', closeOnlineSetup);
$('on-start')?.addEventListener('click', startOnlineMatch);
$('on-create')?.addEventListener('click', () => newNetRoom().create());
const onInput = $('on-input');
const joinRoom = () => newNetRoom().join(onInput.value);
$('on-join')?.addEventListener('click', joinRoom);
onInput?.addEventListener('input', () => { onInput.value = onInput.value.replace(/\D/g, '').slice(0, 5); });
onInput?.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'NumpadEnter') joinRoom(); });
onlineSetup?.addEventListener('mousedown', (e) => e.stopPropagation());
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && onlineSetup?.classList.contains('show')) closeOnlineSetup();
});

// --- MÀN HÌNH CHÍNH: vào game (sảnh) thấy đầu tiên; chọn Đấu Bot / Chơi với bạn / Đấu tập ---
// Tướng 3D đang chọn đứng giữa màn hình phía sau. ?view=practice thì vào thẳng sảnh luyện tập.
const homeScreen = $('home-screen');
let homeStage = null; // hình nền + bệ trưng bày tướng (homeStage.js), tạo lần đầu mở màn hình chính
function isHome() {
  return document.body.classList.contains('view-home');
}
function setHome(on) {
  if (!homeScreen || MODE !== 'lobby') return;
  document.body.classList.toggle('view-home', on);
  if (on && !homeStage) {
    homeStage = new HomeStage({
      root: homeScreen, color: CHAMP.color, quality: QUALITY, theme: homeTheme(), light: loadEvent().freed,
      makeChampion: (sc) => createChampion(CHAMP_ID, { team: 'blue', name: CHAMP.name, skin: MY_SKIN }, sc)
    });
  }
  // Vừa xem thử / mặc skin có hoạt cảnh riêng: mở bệ tướng và tự chiếu 1 lần
  const showcase = on && takeShowcaseRequest() === MY_SKIN?.id;
  if (showcase || TRY_SKIN) homePicking = true;
  homeScreen.classList.toggle('picking', homePicking);
  renderChampBtn();
  if (on && homePicking) homeStage.start(); else homeStage?.stop();
  if (showcase) setTimeout(() => homeStage.playShowcase(), 400);
  renderTryBar();
  input.enabled = !on;
  input.cancelAiming();
  if (on) toggleShop(false);
  // Tải lại trang thì ở đúng chỗ đang đứng (màn hình chính / sảnh luyện tập)
  const url = new URL(window.location.href);
  if (on) url.searchParams.delete('view'); else url.searchParams.set('view', 'practice');
  window.history.replaceState(null, '', url.toString());
}
function renderHomeChamp() {
  const box = homeScreen?.querySelector('.hs-champ');
  if (!box) return;
  box.style.setProperty('--champ-color', CHAMP.color);
  setText($('hs-champ-name'), CHAMP.name);
  setText($('hs-champ-title'), CHAMP.title);
  setText($('hs-champ-role'), CHAMP.role);
  setText($('hs-detail-name'), `${CHAMP.name} · ${CHAMP.title}`);
  $('hs-detail')?.style.setProperty('--champ-color', CHAMP.color);
  $('hs-champ-skills').innerHTML = ['Z', 'X', 'C'].map(k => `<div class="sk"><b>${k}</b><span class="n">${CHAMP.skills[k].name}</span><span class="d">${CHAMP.skills[k].desc ?? ''}</span></div>`).join('');
  // Tướng chưa có: hiện cách mở + nút mua / thử ngay dưới tên
  const lock = $('hs-champ-lock');
  if (lock) {
    lock.innerHTML = ownsChamp(CHAMP_ID) ? '' : `<span>${lockText(CHAMP_ID)}</span>
      <button class="cs-btn" id="hs-lock-shop">🛒 Cửa hàng</button>`;
    $('hs-lock-shop')?.addEventListener('click', () => openChampShop(CHAMP_ID));
  }
}

// --- CỬA HÀNG TƯỚNG ---
const champShop = $('champ-shop');
let champShopFocus = null;
let champShopMsg = { text: '', ok: false };
function openChampShop(focusId = null) {
  if (!champShop) return;
  champShopFocus = focusId;
  champShopMsg = { text: '', ok: false };
  renderChampShop();
  champShop.classList.add('show');
  input.enabled = false;
  input.cancelAiming();
  champShop.querySelector('.cs-card.focus')?.scrollIntoView({ block: 'nearest' });
}
function closeChampShop() {
  champShop?.classList.remove('show');
  input.enabled = !isHome() && !matchSetup?.classList.contains('show');
}
function renderChampShop() {
  const grid = $('cs-grid');
  if (!grid) return;
  const ruby = getRuby();
  setText($('cs-ruby'), ruby.toLocaleString('vi-VN'));
  const msg = $('cs-msg');
  if (msg) { msg.textContent = champShopMsg.text; msg.className = `cs-msg${champShopMsg.ok ? ' ok' : ''}`; }
  // Mỗi ô: avatar (chụp từ mô hình 3D) + tên + giá / trạng thái
  const champCards = Object.values(CHAMPIONS).map(c => {
    const u = champUnlock(c.id);
    const price = u.kind === 'free' ? '<span class="cs-price owned">Miễn phí</span>'
      : u.kind === 'owned' ? '<span class="cs-price owned">✓ Đã có</span>'
      : u.kind === 'firstWin' ? '<span class="cs-price">🏆 Thắng 1 trận</span>'
      : u.kind === 'event' ? `<span class="cs-price" title="${u.label}">🎭 Quà sự kiện</span>`
      : `<button class="cs-price" data-buy="${c.id}"${ruby < u.price ? ' disabled' : ''}><span class="ruby-gem"></span>${u.price.toLocaleString('vi-VN')}</button>`;
    // Thẻ góc vát: lớp ngoài = viền màu tướng, lớp trong = nền tối; tên in hoa đè lên chân ảnh
    return `<div class="cs-card${c.id === champShopFocus ? ' focus' : ''}${ownsChamp(c.id) ? '' : ' locked'}" style="--champ-color:${c.color}" title="${c.name} · ${c.title} · ${c.role}">
      <div class="cs-in">
        <div class="cs-art"><img alt="" data-portrait="${c.id}"></div>
        <div class="cs-info"><div class="cs-name">${c.name}</div><div class="cs-title">${c.title}</div></div>
        ${price}
      </div>
    </div>`;
  }).join('');
  // Mục Trang phục: mọi skin bán bằng Ruby (skin có price) - mua thẳng hoặc xem thử trên bệ
  // Viền thẻ theo bậc (tier-ss / t1 / t2 / t3), chip bậc + nhãn ở góc; skin giới hạn hiện số ngày còn bán
  const skinCards = Object.values(SKINS).filter(s => onSale(s) || (s.price && ownsSkin(s.id))).map(s => {
    const c = CHAMPIONS[s.champ];
    const owned = ownsSkin(s.id);
    const left = daysLeft(s);
    return `<div class="cs-card cs-skin ${tierClass(s)}${owned ? '' : ' locked'}" style="--champ-color:${c.color}" title="${s.name} · ${tierName(s)} · ${c.name}\n${s.desc}">
      <div class="cs-in">
        <div class="cs-art"><img alt="" data-portrait="${s.champ}" data-skin="${s.id}">${tierBadges(s)}${left !== null && !owned ? `<span class="cs-left">Còn ${left} ngày</span>` : ''}</div>
        <div class="cs-info"><div class="cs-name">${s.name}</div><div class="cs-title">${tierName(s)} · ${c.name}</div></div>
        <div class="cs-row">${owned ? '<span class="cs-price owned">✓ Đã có</span>'
          : `<button class="cs-price" data-buyskin="${s.id}"${ruby < s.price ? ' disabled' : ''}><span class="ruby-gem"></span>${s.price.toLocaleString('vi-VN')}</button>`}
          <button class="cs-try" data-tryskin="${s.id}" title="Xem thử trên bệ">👁</button></div>
      </div>
    </div>`;
  }).join('');
  grid.innerHTML = `<div class="cs-sec">Tướng</div>${champCards}<div class="cs-sec">Trang phục</div>${skinCards}`;
  grid.querySelectorAll('img[data-portrait]').forEach(img => {
    const id = img.dataset.portrait;
    skinPortrait(createChampion, id, SKINS[img.dataset.skin] ?? null, CHAMPIONS[id].color)
      .then(url => { if (url) { img.src = url; img.classList.add('ready'); } });
  });
  grid.querySelectorAll('[data-buyskin]').forEach(b => b.addEventListener('click', () => {
    const s = SKINS[b.dataset.buyskin];
    const r = buySkin(s.id);
    champShopMsg = r.ok ? { text: `✓ Đã mua ${s.name}! Mặc ở mục Trang phục của ${CHAMPIONS[s.champ].name}.`, ok: true } : { text: r.reason, ok: false };
    if (r.ok) {
      soundFX.playStunChime?.();
      setText($('hs-ruby-count'), getRuby().toLocaleString('vi-VN'));
      if (s.champ === CHAMP_ID) renderHomeSkins();
    }
    renderChampShop();
  }));
  grid.querySelectorAll('[data-tryskin]').forEach(b => b.addEventListener('click', () => { closeChampShop(); gotoTrySkin(b.dataset.tryskin); }));
  grid.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.buy;
    const r = buyChamp(id);
    champShopMsg = r.ok ? { text: `✓ Đã mở khoá ${CHAMPIONS[id].name}! Giờ mang vào trận được rồi.`, ok: true } : { text: r.reason, ok: false };
    if (r.ok) {
      soundFX.playStunChime?.();
      setText($('hs-ruby-count'), getRuby().toLocaleString('vi-VN'));
      champShopFocus = id;
      refreshChampLocks();
    }
    renderChampShop();
  }));
}
// Mua xong: vẽ lại mọi chỗ có hiện trạng thái khoá
function refreshChampLocks() {
  renderHomeChamp();
  renderHomeDock();
  if (matchSetup?.classList.contains('show')) renderMatchChamps();
  champPicker?.querySelectorAll('.champ-card').forEach(btn => {
    if (!ownsChamp(btn.dataset.champ)) return;
    btn.classList.remove('locked');
    btn.title = CHAMPIONS[btn.dataset.champ].role;
    const name = btn.querySelector('.cc-name');
    if (name) name.innerHTML = name.innerHTML.replace(' 🔒', '');
  });
}
champShop?.addEventListener('mousedown', (e) => e.stopPropagation());
champShop?.addEventListener('pointerdown', (e) => e.stopPropagation());
$('cs-close')?.addEventListener('click', closeChampShop);
$('hs-shop-btn')?.addEventListener('click', () => openChampShop());
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && champShop?.classList.contains('show')) { e.stopImmediatePropagation(); closeChampShop(); }
}, true);
// Thanh tướng dưới đáy màn hình chính: bấm tướng khác -> tướng hiện tại bay lên khỏi bệ rồi tải tướng mới;
// bấm lại tướng đang chọn -> mở bảng chiêu thức & trang phục
// Màn hình chính mặc định là tranh sự kiện; bấm nút Tướng mới hiện bệ 3D + thanh chọn tướng (.picking).
// Đổi tướng phải tải lại trang -> nhớ đang chọn tướng qua sessionStorage (chỉ cho lần tải ngay sau đó).
const PICK_KEY = 'lifeArena.homePicking';
let homePicking = (() => { try { const v = sessionStorage.getItem(PICK_KEY) === '1'; sessionStorage.removeItem(PICK_KEY); return v; } catch { return false; } })();
function setPicking(on) {
  homePicking = on;
  homeScreen?.classList.toggle('picking', on);
  if (isHome()) { if (on) homeStage?.start(); else homeStage?.stop(); } // tranh che hết: tắt 3D cho nhẹ máy
  renderChampBtn();
}
let champBtnArt = false;
function renderChampBtn() {
  const btn = $('hs-champ-btn');
  if (!btn) return;
  btn.style.setProperty('--champ-color', CHAMP.color);
  setText($('hs-champ-btn-k'), homePicking ? 'Về màn hình chính' : 'Tướng đang chọn');
  setText($('hs-champ-btn-n'), homePicking ? '✓ Xong' : CHAMP.name);
  setText($('hs-champ-btn-arrow'), homePicking ? '' : '›');
  if (!champBtnArt) {
    champBtnArt = true;
    skinPortrait(createChampion, CHAMP_ID, MY_SKIN ?? null, CHAMP.color).then(url => { if (url) $('hs-champ-btn-img').src = url; });
  }
}
function switchHomeChamp(id) {
  if (id === CHAMP_ID) return;
  try { sessionStorage.setItem(PICK_KEY, '1'); } catch { /* bỏ qua */ }
  if (homeStage) homeStage.leave(() => gotoMode('lobby', id));
  else gotoMode('lobby', id);
}
function renderHomeDock() {
  const dock = $('hs-dock');
  if (!dock) return;
  dock.innerHTML = Object.values(CHAMPIONS).map(c => `
    <button class="hs-dock-card${c.id === CHAMP_ID ? ' on' : ''}${ownsChamp(c.id) ? '' : ' locked'}" data-champ="${c.id}" style="--champ-color:${c.color}" title="${c.name} · ${c.title} · ${c.role}${ownsChamp(c.id) ? '' : ' · chưa sở hữu'}">
      <span class="dk-art"><img alt="" data-portrait="${c.id}"></span>
      <span class="dk-name">${c.name}</span>${ownsChamp(c.id) ? '' : '<span class="dk-lock">🔒</span>'}
    </button>`).join('');
  dock.querySelectorAll('img[data-portrait]').forEach(img => {
    const id = img.dataset.portrait;
    skinPortrait(createChampion, id, null, CHAMPIONS[id].color)
      .then(url => { if (url) { img.src = url; img.classList.add('ready'); } });
  });
  dock.querySelectorAll('.hs-dock-card').forEach(btn => btn.addEventListener('click', () => {
    if (btn.dataset.champ === CHAMP_ID) openHomeDetail();
    else switchHomeChamp(btn.dataset.champ);
  }));
  dock.querySelector('.hs-dock-card.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function openHomeDetail() {
  $('hs-detail')?.classList.add('show');
}
// --- TRANG PHỤC: Gốc + skin của tướng (đã có thì mặc được, chưa có thì hiện cách nhận) ---
function renderHomeSkins() {
  const box = $('hs-skins');
  if (!box) return;
  const list = skinsOf(CHAMP_ID);
  const cur = MY_SKIN?.id ?? null;
  // Skin đã có: bấm để mặc. Skin chưa có: bấm để XEM THỬ trên bệ (không mặc được vào trận)
  // Thẻ có avatar chụp từ mô hình 3D (skinPortrait.js), viền theo độ hiếm
  const card = (s, attr, extra, title) => `<button class="hs-skin-card ${tierClass(s)}${extra}" ${attr} title="${title}">
      <span class="hsc-art"><img alt="" data-portrait="${s?.id ?? ''}">${tierBadges(s)}</span>
      <span class="hsc-name">${s ? s.name : 'Gốc'}</span>${extra.includes('locked') ? '<span class="hsc-lock">🔒</span>' : ''}
    </button>`;
  box.innerHTML = [card(null, 'data-skin=""', !cur ? ' on' : '', 'Trang phục gốc'),
    ...list.map(s => ownsSkin(s.id)
      ? card(s, `data-skin="${s.id}"`, cur === s.id ? ' on' : '', `${tierName(s)} · ${s.desc}`)
      : card(s, `data-try="${s.id}"`, ` locked${cur === s.id ? ' on' : ''}`, `Chưa có · bấm để xem thử · ${s.source}`))
  ].join('');
  box.querySelectorAll('img[data-portrait]').forEach(img => {
    skinPortrait(createChampion, CHAMP_ID, SKINS[img.dataset.portrait] ?? null, CHAMP.color)
      .then(url => { if (url) { img.src = url; img.classList.add('ready'); } });
  });
  if (!list.length) box.insertAdjacentHTML('beforeend', '<span class="hs-champ-role">Chưa có skin cho tướng này</span>');
  // Đổi skin phải tải lại trang -> nhớ đang ở màn chọn tướng để quay lại đúng chỗ
  const keepPicking = () => { if (homePicking) try { sessionStorage.setItem(PICK_KEY, '1'); } catch { /* bỏ qua */ } };
  box.querySelectorAll('[data-skin]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.skin || null;
    if (id === cur) return;
    if (equipSkin(CHAMP_ID, id)) { keepPicking(); if (id) requestShowcase(id); gotoMode('lobby'); } // dựng lại tướng với trang phục mới
  }));
  // Skin đang mặc / xem thử có hoạt cảnh riêng: nút xem lại
  if (MY_SKIN?.showcase) {
    box.insertAdjacentHTML('beforeend', '<button class="hs-skin hs-play" id="hs-play">▶ Hoạt cảnh</button>');
    $('hs-play').addEventListener('click', () => { $('hs-detail')?.classList.remove('show'); homeStage?.playShowcase(); });
  }
  box.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.try !== cur) { keepPicking(); gotoTrySkin(b.dataset.try); }
  }));
  renderTryBar();
}

// Thanh "Đang xem thử" (màn hình chính & Đấu tập)
function renderTryBar() {
  const bar = $('try-bar');
  if (!bar) return;
  if (!TRY_SKIN) { bar.classList.remove('show'); return; }
  const owned = ownsSkin(TRY_SKIN.id);
  bar.innerHTML = `<span class="tb-eye">👁</span><span><b>Đang xem thử:</b> ${TRY_SKIN.name} <small>· ${tierName(TRY_SKIN)}${owned ? '' : ` · chưa sở hữu · ${TRY_SKIN.source}`}</small></span>
    <button class="tb-btn" id="tb-practice">${isHome() ? 'Thử trong Đấu tập' : 'Về màn hình chính'}</button>
    ${owned ? '<button class="tb-btn tb-gold" id="tb-equip">Mặc skin này</button>'
      : onSale(TRY_SKIN) ? `<button class="tb-btn tb-gold" id="tb-buy"${getRuby() < TRY_SKIN.price ? ' disabled' : ''} title="Bạn có ${getRuby().toLocaleString('vi-VN')} Ruby">Mua · ${TRY_SKIN.price.toLocaleString('vi-VN')} Ruby</button>` : ''}
    <button class="tb-btn tb-ghost" id="tb-stop">Bỏ xem thử</button>`;
  bar.classList.add('show');
  $('tb-practice').onclick = () => isHome() ? setHome(false) : setHome(true);
  $('tb-stop').onclick = () => gotoMode('lobby', CHAMP_ID, isHome() ? null : 'practice');
  if ($('tb-equip')) $('tb-equip').onclick = () => { equipSkin(CHAMP_ID, TRY_SKIN.id); requestShowcase(TRY_SKIN.id); gotoMode('lobby'); };
  // Mua bằng Ruby -> mặc luôn
  if ($('tb-buy')) $('tb-buy').onclick = () => {
    if (!buySkin(TRY_SKIN.id).ok) return;
    soundFX.playStunChime?.();
    equipSkin(CHAMP_ID, TRY_SKIN.id);
    gotoMode('lobby');
  };
}

// --- NÚT SỰ KIỆN (màn hình chính) + SẢNH SỰ KIỆN: Thiên Tài (Đại Tiệc, đang hot) & Hợp Tác (Ngục Linh Hồn) ---
const galaStatus = (st) => {
  const cur = currentHall(st);
  return cur >= 0 ? `Hồi ${cur + 1}/${HALLS.length} · ${HALLS[cur].name}`
    : st.done >= HALLS.length ? (st.finalWon ? 'Đã lột mặt nạ Vocalt ✓' : 'Trận cuối · Vị Khách Không Mời') : `Xong ${st.done}/${HALLS.length} hồi · hồi ${st.done + 1} sắp mở`;
};
const prisonStatus = (st) => allFreed(st) ? 'Đã giải thoát cả 7 vị vua ✓' : `Phòng ${st.freed + 1}/${KINGS.length} · ${KINGS[st.freed].name}`;
// Chấm đỏ: chưa xem lời mở đầu, hoặc có hồi / phòng mới xong chưa xem
const galaNew = (st) => !st.introSeen || (st.seenDone ?? 0) < st.done;
const prisonNew = (st) => !st.introSeen || (st.seenBreaks ?? 0) < st.freed;
function renderEventBanner() {
  const g = loadGala(), p = loadEvent();
  const live = [allFreed(p) ? null : 'Ngục Linh Hồn', 'Đại Tiệc'].filter(Boolean).length;
  setText($('hs-event-kicker'), `Sự kiện · ${live} đang diễn ra`);
  setText($('hs-event-sub'), `🎭 ${galaStatus(g)}${isDanceHour() ? ' · 💃 Giờ Khiêu Vũ x2' : ''}`);
  setText($('hs-event-sub2'), `🤝 Hợp tác: ${prisonStatus(p)}`);
  $('hs-event-dot')?.classList.toggle('show', galaNew(g) || prisonNew(p));
  if ($('hs-events')?.classList.contains('show')) renderEventHub();
}
// Cột trái màn hình Sự kiện: mỗi sự kiện 1 ô (tình hình + chấm đỏ)
function renderEventHub() {
  const g = loadGala(), p = loadEvent();
  $('ev-gala-lines').innerHTML = `<span>▶ <b>${galaStatus(g)}</b></span>
    <span>✉ ${g.invites} Thiệp Mời · hằng ngày ${g.daily.done.length}/${GALA_DAILY.length}</span>
    <span>💃 ${isDanceHour() ? '<b>Giờ Khiêu Vũ: Thiệp Mời x2</b>' : `Giờ Khiêu Vũ ${DANCE_HOUR.from}h–${DANCE_HOUR.to}h`}</span>`;
  $('ev-collab-lines').innerHTML = `<span>▶ <b>${prisonStatus(p)}</b></span>
    <span>✦ ${p.seals} Linh Hồn Ấn · hằng ngày ${p.daily.done.length}/${DAILY.length}</span>`;
  $('ev-gala-dot')?.classList.toggle('show', galaNew(g));
  $('ev-collab-dot')?.classList.toggle('show', prisonNew(p));
  const sel = $('hs-prison').classList.contains('show') ? 'collab' : 'gala';
  $('ev-gala').classList.toggle('on', sel === 'gala');
  $('ev-collab').classList.toggle('on', sel === 'collab');
}
// Chọn sự kiện ở cột trái -> hiện luôn ở khung phải
function selectEvent(which) {
  if (which === 'collab') { if ($('hs-gala').classList.contains('show')) closeGala(); if (!$('hs-prison').classList.contains('show')) openPrison(); }
  else { if ($('hs-prison').classList.contains('show')) closePrison(); if (!$('hs-gala').classList.contains('show')) openGala(); }
  renderEventHub();
}
function openEventHub(which = 'gala') { // mặc định: sự kiện đang hot
  $('hs-events').classList.add('show');
  selectEvent(which);
}
function closeEventHub() {
  if ($('hs-gala').classList.contains('show')) closeGala();
  if ($('hs-prison').classList.contains('show')) closePrison();
  $('hs-events').classList.remove('show');
  renderEventBanner();
}

// --- KHO ĐỒ: hòm quà chờ mở. Mở hòm -> chọn đúng 1 skin -> xác nhận ---
let invOpen = null, invPick = null, invMsg = '';
function renderInvDot() {
  const n = chestCount();
  const dot = $('hs-inv-dot');
  if (dot) { dot.textContent = n; dot.classList.toggle('show', n > 0); }
}
function renderInventory() {
  const body = $('inv-body');
  const chests = listChests();
  const chest = chests.find(c => c.uid === invOpen);
  const msg = invMsg ? `<div class="inv-msg">${invMsg}</div>` : '';
  if (!chest) {
    invOpen = null;
    body.innerHTML = msg + (chests.length
      ? `<div class="inv-grid">${chests.map(c => {
          const T = CHEST_TYPES[c.type];
          const ok = canOpen(c.type);
          return `<button class="inv-chest${ok ? '' : ' wait'}" data-uid="${c.uid}">
            <span class="inv-chest-icon">${T.icon}</span><span class="inv-chest-name">${T.name}</span>
            <span class="inv-chest-from">${c.from}</span><span class="inv-chest-go">${ok ? 'MỞ HÒM' : 'XEM'}</span></button>`;
        }).join('')}</div>`
      : '<div class="inv-empty"><span class="inv-empty-icon">🎒</span>Kho đồ đang trống.<br>Qua các sảnh của sự kiện <b>Đại Tiệc Thiên Tài</b> để nhận <b>Hòm Đại Tiệc</b>.</div>');
    body.querySelectorAll('.inv-chest').forEach(b => b.addEventListener('click', () => { invOpen = b.dataset.uid; invPick = null; invMsg = ''; renderInventory(); }));
    return;
  }
  const T = CHEST_TYPES[chest.type];
  const choices = chestChoices(chest.type);
  const ready = choices.some(c => c.ready);
  const pick = choices.find(c => c.id === invPick && c.ready);
  body.innerHTML = `${msg}<div class="inv-open-head"><span class="inv-chest-icon">${T.icon}</span><div>
      <div class="inv-open-title">${T.name}</div><div class="inv-note">${chest.from} · ${T.desc} <b>Mỗi hòm chỉ chọn được 1 skin.</b></div></div></div>
    ${ready ? '' : '<div class="inv-note">⏳ Các skin trong hòm đang được làm. Hòm vẫn nằm trong Kho đồ, khi skin ra mắt bạn quay lại mở nhé.</div>'}
    <div class="inv-choices">${choices.map(c => `<button class="inv-choice${pick?.id === c.id ? ' sel' : ''}" data-id="${c.id}"${c.ready ? '' : ' disabled'}>
        <span class="inv-choice-art"><img alt="" data-champ="${c.champ}" data-skin="${c.skin ? c.id : ''}"></span>
        <span class="inv-choice-name">${c.skin?.name ?? c.label}</span>
        <span class="inv-choice-champ">${CHAMPIONS[c.champ]?.name ?? ''}</span>
        <span class="inv-choice-state">${c.owned ? '✓ Đã có' : !c.skin ? '⏳ Sắp ra' : pick?.id === c.id ? '★ Đang chọn' : 'Chọn'}</span>
      </button>`).join('')}</div>
    <div class="inv-actions">
      <button class="btn-ghost" id="inv-back">‹ Kho đồ</button>
      ${pick ? `<button class="pr-try" data-try="${pick.id}">👁 Xem thử ${pick.skin.name}</button>
        <button class="btn-primary" id="inv-confirm"><span class="bp-main">Nhận ${pick.skin.name}</span><span class="bp-arrow">›</span></button>` : ''}
    </div>`;
  body.querySelectorAll('img[data-champ]').forEach(img => {
    const id = img.dataset.champ;
    skinPortrait(createChampion, id, SKINS[img.dataset.skin] ?? null, CHAMPIONS[id]?.color)
      .then(url => { if (url) { img.src = url; img.classList.add('ready'); } });
  });
  body.querySelectorAll('.inv-choice:not([disabled])').forEach(b => b.addEventListener('click', () => { invPick = b.dataset.id; invMsg = ''; renderInventory(); }));
  bindTryButtons(body);
  $('inv-back').onclick = () => { invOpen = null; invPick = null; invMsg = ''; renderInventory(); };
  if ($('inv-confirm')) $('inv-confirm').onclick = () => {
    const r = openChest(chest.uid, pick.id);
    if (!r.ok) { invMsg = r.msg; renderInventory(); return; }
    soundFX.playStunChime?.();
    invOpen = null; invPick = null;
    invMsg = `🎉 Đã nhận skin <b>${r.skin.name}</b> (${CHAMPIONS[r.skin.champ].name}). Mặc trong mục Trang phục của tướng.`;
    renderInventory();
    renderInvDot();
    if (r.skin.champ === CHAMP_ID) renderHomeSkins();
  };
}
function openInventory() {
  invOpen = null; invPick = null; invMsg = '';
  renderInventory();
  $('hs-inventory').classList.add('show');
}
function closeInventory() {
  $('hs-inventory').classList.remove('show');
  renderInvDot();
}

// --- SỰ KIỆN ĐẠI TIỆC THIÊN TÀI: 4 sảnh gia tộc quanh chiếc nôi ---
let galaSel = 0;
const hallPos = (i) => {
  const a = -Math.PI / 2 + (i / HALLS.length) * Math.PI * 2; // trên, phải, dưới, trái
  return { x: 50 + Math.cos(a) * 36, y: 50 + Math.sin(a) * 36 };
};
function renderGala(fresh = new Set()) {
  const st = loadGala();
  setText($('gl-invites'), st.invites);
  // Chiếc nôi: mỗi hồi xong thì sáng 1 góc màu gia tộc; ấn ký tím đậm dần
  const cradle = $('gl-cradle');
  HALLS.forEach((h, i) => cradle.style.setProperty(`--h${i}`, i < st.done && !fresh.has(i) ? h.color : '#3a2228'));
  cradle.style.setProperty('--mark', (0.06 + 0.22 * Math.min(st.done, HALLS.length)).toFixed(2));
  setText($('gl-cradle-sub'), st.done >= HALLS.length ? 'Ấn ký tím vẫn còn đó...' : `${st.done}/${HALLS.length} đêm tiệc`);
  $('gl-threads').innerHTML = HALLS.map((h, i) => {
    const p = hallPos(i);
    const cls = i < st.done && !fresh.has(i) ? 'done' : hallState(st, i) === 'current' ? 'current' : '';
    return `<line class="gl-thread ${cls}" data-i="${i}" style="--c:${h.color}" x1="${p.x * 6}" y1="${p.y * 6}" x2="300" y2="300"/>`;
  }).join('');
  const LABEL = { done: '✓ Đã qua', current: '🥂 Đang diễn ra', locked: '🔒 Chưa mở', soon: '⏳ Sắp mở' };
  $('gl-cells').innerHTML = HALLS.map((h, i) => {
    const p = hallPos(i);
    const state = hallState(st, i);
    return `<button class="pr-cell ${state === 'done' ? 'freed' : state}${i === galaSel ? ' sel' : ''}" data-i="${i}" style="left:${p.x}%;top:${p.y}%;--c:${h.color}">
      <span class="h">${h.icon}</span><span class="n">HỒI ${i + 1} · ${h.house.toUpperCase()}</span><span class="k">${h.name}</span><span class="s">${LABEL[state]}</span></button>`;
  }).join('');
  $('gl-cells').querySelectorAll('.pr-cell').forEach(b => b.addEventListener('click', () => { galaSel = Number(b.dataset.i); renderGala(); }));
  renderGalaDetail(st);
  const dance = isDanceHour();
  setText($('gl-dance'), dance ? '💃 Giờ Khiêu Vũ: x2 Thiệp Mời!' : `· ${DANCE_HOUR.from}h–${DANCE_HOUR.to}h nhân đôi`);
  $('gl-daily').innerHTML = GALA_DAILY.map(d => {
    const n = Math.min(d.target, st.daily.counts[d.id] ?? 0);
    const done = st.daily.done.includes(d.id);
    return `<div class="pr-m${done ? ' done' : ''}"><div class="pr-m-top"><span>${done ? '✓ ' : ''}${d.text}</span><span>${n}/${d.target} · +${d.invites * (dance && !done ? 2 : 1)} ✉</span></div>
      <div class="pr-m-bar"><div class="pr-m-fill" style="width:${(n / d.target) * 100}%"></div></div></div>`;
  }).join('');
  renderGalaFinal(st);
}
// Ô Trận cuối: chưa xong 4 hồi thì khoá; mở rồi thì có nút vào trận; thắng rồi thì kể đoạn kết
function renderGalaFinal(st) {
  const F = GALA_FINAL;
  const open = galaFinalOpen(st);
  const after = '<div class="pr-d-note" style="margin:6px 0 0">Sau đại tiệc: <b>Hai Mươi Năm Sau</b>, chọn 1 skin thiên tài đã lớn (Ivra · Mirou · Kaelo). Phiên Đấu Giá tiêu Thiệp Mời sẽ mở ở đợt sau.</div>';
  const prize = `Thắng: <b>tướng mới Kirra · Liệp Quỷ Sư</b> + danh hiệu <b>Khách Quý Đại Tiệc</b>.`;
  if (!open) {
    $('gl-final').innerHTML = `${F.icon} <b>Trận cuối: ${F.name}</b> mở khi xong cả ${HALLS.length} hồi. ${prize}${after}`;
    return;
  }
  $('gl-final').innerHTML = `<div class="pr-trial-name">${F.icon} Trận cuối: ${F.name}${st.finalWon ? ' <span class="pr-trial-won">✓ Đã thắng</span>' : ''}</div>
    <div class="gl-story">${st.finalWon ? `${F.ending}<br><i>"${F.epilogue}"</i>` : F.story}</div>
    <div class="pr-trial-desc"><b>Luật Ấn Ký Tím:</b> ${F.desc}</div>
    <div class="pr-d-note">Đối thủ: quỷ Vocalt (Noxa · Vua Đen Vocalt), bot Khó +${Math.round((F.botHp - 1) * 100)}% máu, +${Math.round((F.botDamage - 1) * 100)}% sát thương · ${F.deaths} mạng. ${st.finalWon ? 'Đấu lại cho vui.' : `${prize} Thua: vẫn +${F.loseInvites} Thiệp Mời.`}</div>
    <button class="btn-primary pr-trial-go" id="gl-final-go"><span class="bp-main">Lột mặt nạ Vocalt · ${CHAMP.name}</span><span class="bp-arrow">›</span></button>${after}`;
  $('gl-final-go').addEventListener('click', () => gotoGalaTrial('final'));
}
function renderGalaDetail(st) {
  const i = galaSel, h = HALLS[i];
  const state = hallState(st, i);
  const fmt = (n) => Number(n).toLocaleString('vi-VN');
  const missions = h.missions.map(m => {
    const n = state === 'done' ? m.target : state === 'current' ? galaMissionProgress(st, m) : 0;
    return `<div class="pr-m${n >= m.target ? ' done' : ''}"><div class="pr-m-top"><span>${n >= m.target ? '✓ ' : ''}${m.text}</span><span>${fmt(n)}/${fmt(m.target)}</span></div>
      <div class="pr-m-bar"><div class="pr-m-fill" style="width:${(n / m.target) * 100}%"></div></div></div>`;
  }).join('');
  const r = h.reward;
  const C = CHEST_TYPES[r.chest];
  const reward = [`${r.ruby} Ruby`, `${r.invites} Thiệp Mời`, C ? `${C.icon} ${C.name} (vào Kho đồ, chọn 1 skin)` : ''].filter(Boolean).join(' · ');
  const note = state === 'soon' ? '<div class="pr-d-note">⏳ Hồi này mở ở đợt sau của sự kiện.</div>'
    : state === 'locked' ? '<div class="pr-d-note">🔒 Qua các hồi trước để mở hồi này.</div>' : '';
  $('gl-detail').innerHTML = `<div class="pr-d-era">Hồi ${i + 1} · Sảnh ${h.house}</div><div class="pr-d-name">${h.icon} ${h.name}</div>
    <div class="pr-d-lie">"${h.quote}"</div>${state === 'soon' ? '' : `<div class="gl-story">${h.story}</div>`}
    ${note}${missions}
    <div class="pr-reward">${state === 'done' ? '✓ Đã nhận' : 'Quà'}: ${reward}</div>
    ${galaTrialBox(i, state, st)}`;
  bindTryButtons($('gl-detail'));
  $('gl-detail').querySelector('.pr-trial-go')?.addEventListener('click', () => gotoGalaTrial(i));
}
function galaTrialBox(i, state, st) {
  const T = GALA_TRIALS[i];
  const won = (st.trialsWon ?? []).includes(i);
  const body = `<div class="pr-trial-name">${T.icon} ${T.name}${won ? ' <span class="pr-trial-won">✓ Đã thắng</span>' : ''}</div><div class="pr-trial-desc">${T.desc}</div>`;
  if (state === 'soon' || state === 'locked') return `<div class="pr-trial locked"><div class="pr-box-title">🎭 Thử Thách Gia Tộc</div>${body}</div>`;
  const note = state === 'current'
    ? `Thắng: qua hồi ngay (xong cả 3 nhiệm vụ). Thua: vẫn +${GALA_TRIAL.loseInvites} Thiệp Mời.`
    : 'Đấu lại cho vui (hồi đã qua).';
  return `<div class="pr-trial"><div class="pr-box-title">🎭 Thử Thách Gia Tộc</div>${body}
    <div class="pr-d-note">Khách dự tiệc = bot Khó +${Math.round((GALA_TRIAL.botHp - 1) * 100)}% máu, +${Math.round((GALA_TRIAL.botDamage - 1) * 100)}% sát thương · ${T.deaths ?? GALA_TRIAL.deathsToLose} mạng. ${note}</div>
    <button class="btn-primary pr-trial-go"><span class="bp-main">Vào dạ tiệc · ${CHAMP.name}</span><span class="bp-arrow">›</span></button></div>`;
}
function gotoGalaTrial(hall) {
  const url = new URL(window.location.href);
  url.searchParams.set('mode', '1v1');
  url.searchParams.set('gala', hall);
  url.searchParams.set('diff', 'hard');
  url.searchParams.set('champ', firstOwnedChamp(CHAMP_ID));
  for (const k of ['view', 'tryskin', 'bot', 'trial']) url.searchParams.delete(k);
  window.location.href = url.toString();
}
// Hồi vừa xong mà chưa xem: sợi chỉ sáng lên + góc nôi đổi màu
function playHallReveals() {
  const { from, to } = takeNewHalls();
  if (to <= from) return;
  const fresh = new Set();
  for (let i = from; i < to; i++) fresh.add(i);
  renderGala(fresh);
  [...fresh].forEach((i, n) => setTimeout(() => {
    fresh.delete(i);
    renderGala(fresh);
    const p = hallPos(i);
    const spark = document.createElement('div');
    spark.className = 'pr-spark';
    spark.style.left = `${(p.x + 50) / 2}%`;
    spark.style.top = `${(p.y + 50) / 2}%`;
    $('gl-map').appendChild(spark);
    setTimeout(() => spark.remove(), 1000);
    soundFX.playStunChime?.();
  }, 500 + n * 700));
  setTimeout(renderEventBanner, 500 + fresh.size * 700 + 200);
}
function openGala() {
  const st = loadGala();
  const cur = currentHall(st);
  galaSel = cur >= 0 ? cur : Math.min(st.done, HALLS.length - 1);
  renderGala(new Set(Array.from({ length: st.done - (st.seenDone ?? 0) }, (_, k) => (st.seenDone ?? 0) + k)));
  $('hs-gala').classList.add('show');
  // Xong 4 hồi: cuộn tới ô Trận cuối; bấm chiếc nôi cũng nhảy tới đó
  const toFinal = () => $('gl-final')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  $('gl-cradle').onclick = galaFinalOpen(st) ? toFinal : null;
  $('gl-cradle').style.cursor = galaFinalOpen(st) ? 'pointer' : '';
  if (galaFinalOpen(st)) setTimeout(toFinal, 200);
  if (!st.introSeen) $('gl-intro').classList.add('show');
  else playHallReveals();
}
function closeGala() {
  $('hs-gala').classList.remove('show');
  renderEventBanner();
}

// --- SỰ KIỆN NGỤC LINH HỒN (sự kiện hợp tác, mở từ sảnh Sự kiện): bản đồ ngục 7 phòng ---
let prisonSel = 0;
function cellPos(i) {
  const a = -Math.PI / 2 + (i / KINGS.length) * Math.PI * 2;
  return { x: 50 + Math.cos(a) * 38, y: 50 + Math.sin(a) * 38 };
}
function renderPrison(breaking = new Set()) {
  const st = loadEvent();
  setText($('pr-seals'), st.seals);
  const aris = $('pr-aris');
  aris?.style.setProperty('--glow', (0.1 + 0.12 * st.freed).toFixed(2));
  setText($('pr-aris-sub'), allFreed(st) ? 'Đã được tự do!' : `${7 - st.freed} xiềng xích còn lại`);
  // Xiềng xích: 2 nửa (a: phía phòng giam, b: phía Aris), đứt thì 2 nửa văng ra 2 bên
  const svg = $('pr-chains');
  svg.innerHTML = KINGS.map((k, i) => {
    const p = cellPos(i);
    const x1 = p.x * 6, y1 = p.y * 6, x2 = 300, y2 = 300, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const nx = -(y2 - y1), ny = x2 - x1, len = Math.hypot(nx, ny) || 1;
    const cls = i < st.freed && !breaking.has(i) ? 'broken' : i === st.freed ? 'current' : '';
    return `<g class="pr-chain ${cls}" data-i="${i}" style="--bx:${(nx / len * 26).toFixed(1)}px;--by:${(ny / len * 26).toFixed(1)}px">
      <line class="a" x1="${x1}" y1="${y1}" x2="${mx}" y2="${my}"/><line class="b" x1="${mx}" y1="${my}" x2="${x2}" y2="${y2}"/></g>`;
  }).join('');
  $('pr-cells').innerHTML = KINGS.map((k, i) => {
    const p = cellPos(i);
    const state = i < st.freed ? 'freed' : i === st.freed ? 'current' : 'locked';
    const label = state === 'freed' ? '✓ Đã yên nghỉ' : state === 'current' ? '⛓ Đang mở' : '🔒 Chưa mở';
    return `<button class="pr-cell ${state}${i === prisonSel ? ' sel' : ''}" data-i="${i}" style="left:${p.x}%;top:${p.y}%">
      <span class="n">PHÒNG ${i + 1}</span><span class="k">${k.name}</span><span class="s">${label}</span></button>`;
  }).join('');
  $('pr-cells').querySelectorAll('.pr-cell').forEach(b => b.addEventListener('click', () => { prisonSel = Number(b.dataset.i); renderPrison(); }));
  renderPrisonDetail(st);
  // Nhiệm vụ hằng ngày
  $('pr-daily').innerHTML = DAILY.map(d => {
    const n = Math.min(d.target, st.daily.counts[d.id] ?? 0);
    const done = st.daily.done.includes(d.id);
    return `<div class="pr-m${done ? ' done' : ''}"><div class="pr-m-top"><span>${done ? '✓ ' : ''}${d.text}</span><span>${n}/${d.target} · +${d.seals} ✦</span></div>
      <div class="pr-m-bar"><div class="pr-m-fill" style="width:${(n / d.target) * 100}%"></div></div></div>`;
  }).join('');
  $('pr-final').innerHTML = (allFreed(st)
    ? `👑 Hoàng đế đã được tự do! Bạn đã nhận skin <b>${SKINS['tyrant-aris'].name}</b> cho ${CHAMPIONS.tyrant.name} và danh hiệu <b>${COSMETICS['title-liberator'].name}</b>.`
    : `👑 Đứt đủ 7 xích: skin <b>${SKINS['tyrant-aris'].name}</b> (${CHAMPIONS.tyrant.name} · ${tierName(SKINS['tyrant-aris'])}) + danh hiệu <b>${COSMETICS['title-liberator'].name}</b>. Ánh sáng tự tìm đến ngài.`)
    + ` <button class="pr-try" data-try="tyrant-aris">👁 Xem thử</button>`;
  bindTryButtons($('pr-final'));
  renderGiftBox();
}
function renderPrisonDetail(st) {
  const i = prisonSel, k = KINGS[i];
  const state = i < st.freed ? 'freed' : i === st.freed ? 'current' : 'locked';
  const fmt = (n) => Number(n).toLocaleString('vi-VN');
  const missions = k.missions.map(m => {
    const n = state === 'freed' ? m.target : state === 'current' ? missionProgress(st, m) : 0;
    return `<div class="pr-m${n >= m.target ? ' done' : ''}"><div class="pr-m-top"><span>${n >= m.target ? '✓ ' : ''}${m.text}</span><span>${fmt(n)}/${fmt(m.target)}</span></div>
      <div class="pr-m-bar"><div class="pr-m-fill" style="width:${(n / m.target) * 100}%"></div></div></div>`;
  }).join('');
  const r = k.reward;
  const reward = [r.ruby ? `${r.ruby} Ruby` : '', r.seals ? `${r.seals} Linh Hồn Ấn` : '', r.skin ? `skin ${SKINS[r.skin].name} (${CHAMPIONS[SKINS[r.skin].champ].name})` : ''].filter(Boolean).join(' · ');
  $('pr-detail').innerHTML = `<div class="pr-d-era">Phòng ${i + 1} · ${k.era}</div><div class="pr-d-name">${k.name}</div>
    <div class="pr-d-lie">Lời tiên tri giả của quỷ: "${k.lie}"</div>${k.note ? `<div class="pr-d-note">${k.note}</div>` : ''}
    ${state === 'locked' ? '<div class="pr-d-note">🔒 Giải phóng các phòng trước để mở phòng này.</div>' : ''}${missions}
    <div class="pr-reward">${state === 'freed' ? '✓ Đã nhận' : 'Quà'}: ${reward}${r.skin ? ` <button class="pr-try" data-try="${r.skin}">👁 Xem thử</button>` : ''}</div>
    ${trialBox(i, state, st)}`;
  bindTryButtons($('pr-detail'));
  $('pr-detail').querySelector('.pr-trial-go')?.addEventListener('click', () => gotoTrial(i));
}
// Thử Thách Vua của phòng: đấu linh hồn vua (bot Khó tăng sức + luật riêng)
function trialBox(i, state, st) {
  const T = TRIALS[i];
  const won = (st.trialsWon ?? []).includes(i);
  const body = `<div class="pr-trial-name">${T.icon} ${T.name}${won ? ' <span class="pr-trial-won">✓ Đã thắng</span>' : ''}</div><div class="pr-trial-desc">${T.desc}</div>`;
  if (state === 'locked') return `<div class="pr-trial locked"><div class="pr-box-title">⚔ Thử Thách Vua</div>${body}<div class="pr-d-note">🔒 Mở khi tới phòng này.</div></div>`;
  const note = state === 'current'
    ? `Thắng: linh hồn vua được giải thoát ngay (xong cả 3 nhiệm vụ). Thua: vẫn +${TRIAL.loseSeals} Linh Hồn Ấn.${(st.trialsWon ?? []).length ? '' : ' Thắng lần đầu: hiệu ứng hạ gục "Xích Đứt".'}`
    : 'Đấu lại cho vui (phòng đã giải phóng).';
  return `<div class="pr-trial"><div class="pr-box-title">⚔ Thử Thách Vua</div>${body}
    <div class="pr-d-note">Linh hồn vua = bot Khó +${Math.round((TRIAL.botHp - 1) * 100)}% máu, +${Math.round((TRIAL.botDamage - 1) * 100)}% sát thương · ${TRIAL.deathsToLose} mạng. ${note}</div>
    <button class="btn-primary pr-trial-go"><span class="bp-main">Đấu với linh hồn vua · ${CHAMP.name}</span><span class="bp-arrow">›</span></button></div>`;
}
function gotoTrial(room) {
  const url = new URL(window.location.href);
  url.searchParams.set('mode', '1v1');
  url.searchParams.set('trial', room);
  url.searchParams.set('diff', 'hard');
  url.searchParams.set('champ', firstOwnedChamp(CHAMP_ID)); // tướng chưa sở hữu thì đổi sang tướng đã có
  for (const k of ['view', 'tryskin', 'bot']) url.searchParams.delete(k);
  window.location.href = url.toString();
}

// Mã quà tặng chéo LIFEQUEST × Life Arena (đợt 3)
let giftMsg = { text: '', ok: false };
function renderGiftBox() {
  const box = $('pr-gift');
  if (!box) return;
  const lq = lifequestCode();
  box.innerHTML = `<div class="pr-box-title">🎁 Mã quà LIFEQUEST × Life Arena</div>
    <div class="pr-d-note">Xong Chương 2 bên LIFEQUEST sẽ nhận mã <b>LQ-…</b>: nhập vào đây để nhận skin <b>${SKINS['brawler-gusest'].name}</b>.</div>
    <div class="pr-gift-row"><input id="pr-gift-input" class="pf-input" maxlength="16" placeholder="LQ-XXXX-XXXX"><button class="ps-buy" id="pr-gift-go">Nhận quà</button></div>
    <div class="ps-msg${giftMsg.ok ? ' ok' : ''}">${giftMsg.text}</div>
    ${lq ? `<div class="pr-d-note">Quà tặng ngược lại cho LIFEQUEST (trang phục Shine Emperor): <b class="pr-lq-code">${lq}</b> <button class="pr-try" id="pr-lq-copy">Chép</button></div>`
      : '<div class="pr-d-note">Giải phóng đủ 7 vị vua sẽ nhận mã <b>LA-…</b> để nhập bên LIFEQUEST (trang phục Shine Emperor).</div>'}`;
  const inp = $('pr-gift-input');
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('pr-gift-go').click(); });
  $('pr-gift-go').addEventListener('click', () => {
    const r = redeemGiftCode(inp.value);
    giftMsg = r.ok ? { text: `✓ ${r.fresh ? 'Đã nhận' : 'Bạn đã có sẵn'} skin ${SKINS[r.skin].name}!`, ok: true } : { text: r.reason, ok: false };
    if (r.ok) { soundFX.playStunChime?.(); if (SKINS[r.skin].champ === CHAMP_ID) renderHomeSkins(); }
    renderGiftBox();
  });
  $('pr-lq-copy')?.addEventListener('click', () => { navigator.clipboard?.writeText(lq).then(() => { giftMsg = { text: '✓ Đã chép mã', ok: true }; renderGiftBox(); }).catch(() => {}); });
}

// Nút "Xem thử" skin trong màn hình ngục
function bindTryButtons(root) {
  root?.querySelectorAll('.pr-try').forEach(b => b.addEventListener('click', () => gotoTrySkin(b.dataset.try)));
}
// Hiệu ứng xích đứt cho những phòng vừa giải phóng mà chưa xem
function playChainBreaks() {
  const { from, to } = takeNewBreaks();
  if (to <= from) return;
  const breaking = new Set();
  for (let i = from; i < to; i++) breaking.add(i);
  renderPrison(breaking);
  const map = $('pr-map');
  [...breaking].forEach((i, n) => setTimeout(() => {
    const g = $('pr-chains').querySelector(`.pr-chain[data-i="${i}"]`);
    g?.classList.add('breaking');
    const p = cellPos(i);
    const spark = document.createElement('div');
    spark.className = 'pr-spark';
    spark.style.left = `${(p.x + 50) / 2}%`;
    spark.style.top = `${(p.y + 50) / 2}%`;
    map.appendChild(spark);
    setTimeout(() => spark.remove(), 1000);
    soundFX.playStunChime?.();
    setTimeout(() => { g?.classList.remove('breaking', 'current'); g?.classList.add('broken'); }, 180);
  }, 500 + n * 700));
  setTimeout(() => { renderPrison(); renderEventBanner(); }, 500 + breaking.size * 700 + 1000);
}
function openPrison() {
  const st = loadEvent();
  shopMsg = { text: '', ok: false };
  setPrisonTab('map');
  prisonSel = Math.min(st.freed, KINGS.length - 1);
  renderPrison(new Set(Array.from({ length: st.freed - (st.seenBreaks ?? 0) }, (_, k) => (st.seenBreaks ?? 0) + k)));
  $('hs-prison').classList.add('show');
  if (!st.introSeen) $('pr-intro').classList.add('show');
  else playChainBreaks();
}
function closePrison() {
  $('hs-prison').classList.remove('show');
  renderEventBanner();
  homeStage?.setTheme(homeTheme(), loadEvent().freed); // xích vừa đứt: ngục sáng thêm
}

// --- HỒ SƠ NGƯỜI CHƠI: tên + khung tên + danh hiệu (góc trên trái), đổi giao diện màn hình chính ---
const homeTheme = () => (loadProfile().theme === 'theme-prison' ? 'prison' : null);
function paintAvatar(el, prof) {
  if (!el) return;
  el.textContent = (prof.name.trim()[0] || '?').toUpperCase();
  el.className = `pf-avatar${prof.frame ? ' ' + prof.frame : ''}`;
}
function renderProfile() {
  const prof = loadProfile();
  const title = prof.title ? COSMETICS[prof.title]?.name ?? '' : '';
  for (const [a, n, t] of [['pf-avatar', 'pf-name', 'pf-title'], ['pfm-avatar', 'pfm-name', 'pfm-title']]) {
    paintAvatar($(a), prof);
    setText($(n), prof.name);
    setText($(t), title);
  }
}
// Nút chọn trong bảng hồ sơ: "Không" + mọi đồ cùng loại (chưa có thì mờ, ghi cách nhận)
function renderCosmeticChoices(boxId, kind) {
  const box = $(boxId);
  if (!box) return;
  const prof = loadProfile();
  const items = Object.values(COSMETICS).filter(c => c.kind === kind);
  const noneLabel = kind === 'theme' ? 'Mặc định' : 'Không';
  box.innerHTML = [`<button data-id="" class="${!prof[kind] ? 'selected' : ''}">${noneLabel}</button>`,
    ...items.map(c => {
      const own = prof.owned.includes(c.id);
      return `<button data-id="${c.id}" class="${prof[kind] === c.id ? 'selected' : ''}${own ? '' : ' locked'}" title="${own ? c.desc : 'Chưa có · ' + c.desc}">${own ? '' : '🔒 '}${c.name.replace(/^(Khung|Giao diện|Hiệu ứng hạ gục) /, '')}</button>`;
    })].join('');
  box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    if (b.classList.contains('locked')) return;
    if (!equipCosmetic(kind, b.dataset.id || null)) return;
    if (kind === 'theme') homeStage?.setTheme(homeTheme(), loadEvent().freed);
    renderProfileModal();
  }));
}
function renderProfileModal() {
  renderProfile();
  renderCosmeticChoices('pf-frames', 'frame');
  renderCosmeticChoices('pf-themes', 'theme');
  renderCosmeticChoices('pf-titles', 'title');
  renderCosmeticChoices('pf-killfx', 'killfx');
}
function openProfile() {
  $('pf-input').value = loadProfile().name;
  renderProfileModal();
  $('hs-profile-modal').classList.add('show');
}
function closeProfile() {
  setPlayerName($('pf-input').value);
  renderProfile();
  $('hs-profile-modal').classList.remove('show');
}

// --- CỬA HÀNG NGỤC: tiêu Linh Hồn Ấn (skin Vocalt, khung tên, giao diện) + đổi Ruby lấy Ấn ---
let shopMsg = { text: '', ok: false };
function setPrisonTab(tab) {
  document.querySelector('#hs-prison .pr-panel')?.classList.toggle('tab-shop', tab === 'shop');
  $('pr-tabs')?.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'shop') renderShop();
}
function renderShop() {
  const box = $('pr-shop');
  if (!box) return;
  const st = loadEvent();
  setText($('pr-seals'), st.seals);
  const ruby = getRuby();
  const cards = PRISON_SHOP.map(item => {
    const owned = prisonOwned(item);
    let kind, name, desc, extra = '';
    if (item.type === 'skin') {
      const sk = SKINS[item.id];
      kind = `Skin ${tierName(sk)} · ${CHAMPIONS[sk.champ].name}`;
      name = sk.name;
      desc = sk.desc;
      extra = `<button class="pr-try" data-try="${sk.id}">👁 Xem thử</button>`;
    } else {
      const c = COSMETICS[item.id];
      kind = c.kind === 'frame' ? 'Khung tên' : c.kind === 'theme' ? 'Giao diện màn hình chính' : 'Danh hiệu';
      name = c.name.replace(/^(Khung|Giao diện|Hiệu ứng hạ gục) /, '');
      desc = c.desc;
    }
    return `<div class="ps-card${owned ? ' owned' : ''}">
      <div class="ps-kind">${kind}</div><div class="ps-name">${name}</div><div class="ps-desc">${desc}</div>
      <div class="ps-actions">${owned ? '<span class="ps-owned">✓ Đã có</span>'
        : `<button class="ps-buy" data-buy="${item.id}"${st.seals < item.price ? ' disabled' : ''}>✦ ${item.price} · Đổi</button>`}${extra}</div>
    </div>`;
  }).join('');
  box.innerHTML = `<div class="ps-grid">${cards}</div>
    <div class="pr-box">
      <div class="pr-box-title">Thiếu Linh Hồn Ấn?</div>
      <div class="ps-ex">Đổi <b>${RUBY_PER_SEAL} Ruby → 1 ✦</b> · bạn có <span class="ruby-gem"></span><b>${ruby.toLocaleString('vi-VN')}</b> Ruby
        <button class="ps-buy" data-ex="1"${ruby < RUBY_PER_SEAL ? ' disabled' : ''}>Đổi 1 ✦</button>
        <button class="ps-buy" data-ex="5"${ruby < RUBY_PER_SEAL * 5 ? ' disabled' : ''}>Đổi 5 ✦</button></div>
      <div class="ps-msg${shopMsg.ok ? ' ok' : ''}">${shopMsg.text}</div>
      <div class="ps-note">👑 ${SKINS['tyrant-aris'].name} không bán: chỉ nhận khi tự tay giải phóng đủ 7 vị vua. Skin Tường Đá, Thuật Gia Hoàng Gia, Người Mang Cờ là quà phòng 1, 3, 5.</div>
    </div>`;
  bindTryButtons(box);
  box.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
    const r = buyShopItem(b.dataset.buy);
    const item = PRISON_SHOP.find(x => x.id === b.dataset.buy);
    const name = item.type === 'skin' ? SKINS[item.id].name : COSMETICS[item.id].name;
    shopMsg = r.ok ? { text: `✓ Đã nhận ${name}!`, ok: true } : { text: r.reason, ok: false };
    if (r.ok) {
      soundFX.playStunChime?.();
      if (item.id === 'theme-prison') homeStage?.setTheme(homeTheme(), loadEvent().freed);
      renderProfile();
      if (item.type === 'skin' && SKINS[item.id].champ === CHAMP_ID) renderHomeSkins();
    }
    renderShop();
  }));
  box.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => {
    const r = exchangeRuby(Number(b.dataset.ex));
    shopMsg = r.ok ? { text: `✓ +${b.dataset.ex} Linh Hồn Ấn`, ok: true } : { text: r.reason, ok: false };
    setText($('hs-ruby-count'), getRuby().toLocaleString('vi-VN'));
    renderShop();
  }));
}


// Localhost chế độ mở hết (devFree.js): nhãn nhỏ để khỏi nhầm với bản thật
if (FREE_ALL) document.body.insertAdjacentHTML('beforeend', '<div class="dev-free">🧪 Localhost: mở hết tướng & skin · Ruby vô hạn · không lưu lên mạng (thêm ?real để chơi như thật)</div>');

if (homeScreen && MODE === 'lobby') {
  const ids = Object.keys(CHAMPIONS);
  const step = (d) => switchHomeChamp(ids[(ids.indexOf(CHAMP_ID) + d + ids.length) % ids.length]);
  checkInDaily(); // nhiệm vụ hằng ngày "Vào game" (+ nhận bù skin quà phòng của đợt 2)
  checkInGala(); // Đại Tiệc: "Vào game" hằng ngày (+ phát bù skin quà sảnh vừa ra mắt)
  renderHomeChamp();
  renderHomeSkins();
  renderEventBanner();
  renderInvDot();
  $('hs-inv-btn')?.addEventListener('click', openInventory);
  $('inv-close')?.addEventListener('click', closeInventory);
  $('hs-event')?.addEventListener('click', () => openEventHub());
  $('ev-close')?.addEventListener('click', closeEventHub);
  $('ev-gala')?.addEventListener('click', () => selectEvent('gala'));
  $('ev-collab')?.addEventListener('click', () => selectEvent('collab'));
  $('gl-intro-go')?.addEventListener('click', () => { markGalaIntroSeen(); $('gl-intro').classList.remove('show'); playHallReveals(); });
  $('pr-tabs')?.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setPrisonTab(b.dataset.tab)));
  renderProfile();
  $('hs-profile')?.addEventListener('click', openProfile);
  $('hs-profile-close')?.addEventListener('click', closeProfile);
  $('pf-input')?.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') closeProfile(); });
  $('pf-input')?.addEventListener('input', () => { setText($('pfm-name'), $('pf-input').value.trim() || 'Người chơi'); paintAvatar($('pfm-avatar'), { ...loadProfile(), name: $('pf-input').value || 'Người chơi' }); });
  $('pr-intro-go')?.addEventListener('click', () => { markIntroSeen(); $('pr-intro').classList.remove('show'); playChainBreaks(); });
  setText($('hs-ruby-count'), getRuby().toLocaleString('vi-VN'));
  homeScreen.addEventListener('mousedown', (e) => e.stopPropagation());
  homeScreen.addEventListener('pointerdown', (e) => e.stopPropagation());
  renderHomeDock();
  $('hs-champ-btn')?.addEventListener('click', () => setPicking(!homePicking));
  $('hs-detail-btn')?.addEventListener('click', openHomeDetail);
  $('hs-detail-close')?.addEventListener('click', () => $('hs-detail').classList.remove('show'));
  $('hs-settings-btn')?.addEventListener('click', () => $('hs-settings').classList.add('show'));
  $('hs-settings-close')?.addEventListener('click', () => $('hs-settings').classList.remove('show'));
  // Tài khoản / Giftcode / Góp ý nằm trong Cài đặt: đóng Cài đặt rồi mới mở bảng của nút đó
  for (const id of ['hs-account-btn', 'hs-gift-btn', 'hs-fb-btn']) {
    $(id)?.addEventListener('click', () => $('hs-settings').classList.remove('show'));
  }
  initAccountUI();
  initServiceUI({
    onRewards: ({ ruby, skins }) => {
      if (ruby) setText($('hs-ruby-count'), getRuby().toLocaleString('vi-VN'));
      if (skins.some(id => SKINS[id]?.champ === CHAMP_ID)) renderHomeSkins();
    }
  });
  $('hs-bot')?.addEventListener('click', openMatchSetup);
  $('hs-online')?.addEventListener('click', openOnlineSetup);
  $('hs-team')?.addEventListener('click', () => openMatchSetup('team'));
  $('hs-practice')?.addEventListener('click', () => setHome(false));
  $('lb-home-btn')?.addEventListener('click', (e) => { e.stopPropagation(); setHome(true); });
  window.addEventListener('keydown', (e) => {
    // Mũi tên trái / phải ở màn hình chính (không mở bảng nào): đổi tướng
    if (isHome() && (e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !document.querySelector('.hs-modal.show, #champ-shop.show, #match-setup.show, #online-setup.show')) {
      step(e.code === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (!isHome() || e.code !== 'Escape') return;
    if (homePicking && !document.querySelector('.hs-modal.show, #champ-shop.show, #match-setup.show, #online-setup.show')) { setPicking(false); return; }
    for (const id of ['hs-detail', 'hs-settings', 'hs-account']) $(id)?.classList.remove('show');
    if ($('hs-profile-modal')?.classList.contains('show')) closeProfile();
    if ($('hs-events')?.classList.contains('show')) closeEventHub();
    if ($('hs-inventory')?.classList.contains('show')) closeInventory();
  });
  setHome(params.get('view') !== 'practice');
}

// Chớp trắng màn hình khi chiêu cuối Xóa Trắng phát nổ gần người chơi
const whiteFlash = $('white-flash');
function hookWhiteout(champ) {
  champ.onWhiteout = (pos) => {
    const d = Math.hypot(pos.x - character.position.x, pos.z - character.position.z);
    if (champ !== character && d > 30) return;
    whiteFlash.classList.remove('show');
    void whiteFlash.offsetWidth; // khởi động lại animation
    whiteFlash.classList.add('show');
  };
}
hookWhiteout(character);
for (const c of others) hookWhiteout(c); // bot Pháp Sư nổ Bạch Diệt gần người chơi cũng chớp trắng

// Bạo Quân bắn tia đủ Thiên Quang: hiện tên chiêu siêu buff to giữa màn hình (của mình hay của địch)
function hookJudgement(champ) {
  const empName = CHAMPIONS.tyrant.skills.C.empoweredName;
  champ.onBeamFire = (empowered) => {
    if (empowered) showAnnounce(`${empName.toUpperCase()}!`, champ.team === ME ? '#ffb300' : '#ff5a3d');
  };
}
hookJudgement(character);
for (const c of others) hookJudgement(c);

// Ma Quân hút máu: hiện số hồi máu (của mình) + báo máy khách khi chơi qua mạng
function hookHeal(champ) {
  if (!('onHeal' in champ)) return;
  champ.onHeal = (amount) => {
    showHeal(champ, amount);
    hostSync?.onHeal(champ, amount);
  };
}
hookHeal(character);
for (const c of others) hookHeal(c);
character.onHealedByAlly = (amount) => showHeal(character, amount); // 2v2: Băng Tâm / Campa đồng đội hồi máu cho mình

// Lời khuyên trong bảng hướng dẫn theo chế độ
const tip = $('guide-tip');
if (tip) {
  tip.innerHTML = IS_MATCH
    ? `🏆 <i>${IS_TEAM ? `Đội nào chết đủ ${match.deathsToLose} mạng (cộng cả 2 tướng) trước sẽ thua. Đi cùng đồng đội, đánh hội đồng một kẻ địch!` : `Ai chết ${match.deathsToLose} mạng trước sẽ thua.`} Đánh lính, hạ tướng để kiếm <b>vàng</b>, bấm <b>B</b> mua đồ ở bất cứ đâu. Đứng trong <b>bụi cỏ</b> để núp; ra đòn sẽ bị lộ. Trụ pha lê ưu tiên bắn lính, nhưng sẽ bắn bạn nếu bạn đánh tướng địch trong tầm trụ!</i>`
    : '💡 <i>Hình nhân sẽ đánh trả khi bạn đứng gần (vòng đỏ). Lướt ra khỏi vòng, hoặc dùng X/C khống chế để ngắt đòn! Sẵn sàng thì bấm <b>VÀO TRẬN</b> để chọn tướng.</i>';
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyH') guideOverlay?.classList.toggle('hidden');
});

// Floating Damage Combat Text
// kind: 'basic' | 'crit' | 'skill' | 'ult' | 'taken'
const tempVec = new THREE.Vector3();
function spawnDamageNumber(amount, worldPos, kind = 'basic', height = 4.5) {
  if (!damageContainer) return;
  const numElem = document.createElement('div');
  numElem.className = `damage-number ${kind}`;
  numElem.innerText = kind === 'heal' ? `+${Math.round(amount)}` : kind === 'goldloss' ? `−${Math.round(amount)} vàng` : `${Math.round(amount)}`;

  tempVec.copy(worldPos);
  tempVec.y += height;
  tempVec.x += (Math.random() - 0.5) * 0.8;
  tempVec.project(camera);

  numElem.style.left = `${(tempVec.x * 0.5 + 0.5) * viewport.w}px`;
  numElem.style.top = `${(-(tempVec.y * 0.5) + 0.5) * viewport.h}px`;

  damageContainer.appendChild(numElem);
  setTimeout(() => numElem.remove(), kind === 'goldloss' ? 1600 : 850);
}

// Chỉ hiện số sát thương liên quan tới người chơi (đỡ rối mắt khi lính đánh nhau)
// Số liệu trận cho nhiệm vụ sự kiện (prisonEvent.js)
const matchStats = { champDamage: 0, towers: 0 };
function showDamage(target, amount, kind, source) {
  if (source === character && target?.isChampion && target.team !== ME) matchStats.champDamage += amount;
  const h = target.isStructure ? 7.5 : (target.isMinion ? 3.2 : 4.5);
  if (target === character) {
    spawnDamageNumber(amount, target.position, 'taken', h);
    if (source && (source.isStructure || source.isChampion)) mobaCam.addShake(0.15);
  } else if (source === character) {
    spawnDamageNumber(amount, target.position, kind, h);
  }
}
function showHeal(champ, amount) {
  if (champ !== character) return;
  spawnDamageNumber(amount, champ.position, 'heal', 4.5);
  soundFX.playStunChime();
}
// Thông báo hạ gục / phá trụ theo góc nhìn người chơi (team: phe của đơn vị vừa chết)
function announceDeath(team, isChampion, pos, who = null) {
  const mine = team === ME;
  if (!isChampion && !mine) matchStats.towers++;
  if (!isChampion) {
    showAnnounce(mine ? 'TRỤ PHE BẠN ĐÃ BỊ PHÁ!' : 'ĐÃ PHÁ TRỤ ĐỐI THỦ!', mine ? '#ff5a5a' : '#ffd44a');
    if (pos) vfx.spawnSlamImpact(pos, 6);
    return;
  }
  if (mine) showAnnounce(who && who !== character ? 'ĐỒNG ĐỘI ĐÃ BỊ HẠ GỤC' : 'BẠN ĐÃ BỊ HẠ GỤC', '#ff5a5a');
  else {
    showAnnounce('HẠ GỤC ĐỐI THỦ!', '#ffd44a');
    soundFX.playGroundSlamImpact();
  }
}

world.onDamage = (target, amount, kind, source) => {
  trialRules?.onDamage(target);
  finalRules?.onDamage(target, source);
  showDamage(target, amount, kind, source);
  hostSync?.onDamage(target, amount, kind, source);
};

if (healthPacks) {
  healthPacks.onPickup = (champ, amount) => {
    showHeal(champ, amount);
    hostSync?.onHeal(champ, amount);
  };
}

world.onDeath = (unit) => {
  hostSync?.onDeath(unit);
  if (!unit.isChampion) {
    if (unit.isStructure) announceDeath(unit.team, false, unit.position);
    return;
  }
  // Hiệu ứng hạ gục "Xích Đứt" (đồ trang trí): tướng địch bị hạ
  if (unit.team !== ME && loadProfile().killfx === 'killfx-chain') chainBursts.spawn(unit.position);
  match.recordChampionDeath(unit.team);
  renderScore();
  announceDeath(unit.team, true, null, unit);
  // Giao Kèo (Đại Tiệc, sảnh Abihinho): chết mất nửa số vàng đang có
  if (GALA_HALL !== null && GALA_TRIALS[GALA_HALL].rule === 'contract' && !unit.infiniteGold) {
    const lost = Math.floor((unit.gold ?? 0) / 2);
    unit.gold = (unit.gold ?? 0) - lost;
    if (lost > 0 && unit !== character) spawnDamageNumber(lost, unit.position, 'goldloss', 5.5);
    if (unit === character) setText($('death-gold'), lost > 0 ? `💰 Giao Kèo: mất ${lost} vàng` : '');
  }
  if (match.isOver) endMatch();
};

let matchRewarded = false; // Ruby chỉ cộng 1 lần mỗi trận
function endMatch() {
  input.enabled = false;
  input.cancelAiming();
  if (bot) bot.enabled = false;
  for (const b of teamBots) b.enabled = false;
  if (hostSync) hostSync.onMatchOver(match.winner);
  const win = match.winner === ME;
  // RUBY: thắng bot Dễ / Thường / Khó 50 / 100 / 150, thắng người chơi 300, thua 10
  let reward = null, total = getRuby(), ev = null, gala = null, newChamp = null;
  if (!matchRewarded) {
    matchRewarded = true;
    reward = rubyReward({ online: VS_PLAYER, diff: DIFF_ID, win });
    addRuby(reward.amount);
    if (win) newChamp = onMatchWin(); // thắng trận đầu: tặng Ma Quân
    // Sự kiện Ngục Linh Hồn: tiến độ nhiệm vụ + quà (Ruby của phòng giam cộng thẳng vào ví)
    ev = recordMatch({
      win, online: VS_PLAYER, diff: DIFF_ID, champ: CHAMP_ID,
      kills: match.deaths[OPP] || 0, deaths: match.deaths[ME] || 0,
      champDamage: Math.round(matchStats.champDamage), towers: matchStats.towers, items: character.items?.length ?? 0
    });
    if (TRIAL_ROOM !== null) ev.rewards.unshift(...completeTrial(TRIAL_ROOM, win)); // Thử Thách Vua
    // Sự kiện Đại Tiệc Thiên Tài (chạy song song với Ngục Linh Hồn)
    gala = recordGalaMatch({
      win, online: VS_PLAYER, diff: DIFF_ID, champ: CHAMP_ID,
      kills: match.deaths[OPP] || 0, deaths: match.deaths[ME] || 0,
      champDamage: Math.round(matchStats.champDamage), towers: matchStats.towers, items: character.items?.length ?? 0
    });
    if (GALA_HALL !== null) gala.rewards.unshift(...completeGalaTrial(GALA_HALL, win));
    if (IS_FINAL) gala.rewards.unshift(...completeGalaFinal(win));
    total = getRuby();
  }
  setTimeout(() => {
    const title = $('go-title');
    title.textContent = win ? 'CHIẾN THẮNG' : 'THẤT BẠI';
    title.className = `go-title ${win ? 'win' : 'lose'}`;
    setText($('go-sub'), `Tỉ số ${match.deaths[OPP] || 0} – ${match.deaths[ME] || 0} sau ${formatTime(match.time)}`);
    const rw = $('go-reward');
    if (rw && reward) {
      rw.innerHTML = `<span class="ruby-gem"></span> +${reward.amount} Ruby <small>· ${reward.label} · tổng ${total}</small>`
        + (newChamp ? `<div class="go-newchamp">🎉 Mở khoá tướng mới: <b>${CHAMPIONS[newChamp].name}</b> · quà thắng trận đầu tiên!</div>` : '');
      rw.classList.add('show');
    }
    const evBox = $('go-event');
    const fmt = (n) => Number(n).toLocaleString('vi-VN');
    let galaHtml = '';
    if (gala && (gala.progressed.length || gala.rewards.length)) {
      const gl = gala.progressed.map(p => `<div class="ge-line">🎭 ${p.text} <b>${fmt(p.after)}/${fmt(p.target)}</b>${p.after >= p.target ? ' ✓' : ''}</div>`);
      for (const r of gala.rewards) {
        if (r.type === 'gala-daily') gl.push(`<div class="ge-line">📅 Hằng ngày: ${r.text} <b>+${r.invites} Thiệp Mời</b>${r.dance ? ' 💃 Giờ Khiêu Vũ x2' : ''}</div>`);
        if (r.type === 'hall') gl.push(`<div class="ge-line ge-big">🥂 Xong hồi "${r.name}" (sảnh ${r.house})! ${[r.ruby ? `+${r.ruby} Ruby` : '', r.invites ? `+${r.invites} Thiệp Mời` : '', r.chest ? `🎁 <b>${r.chest}</b> vào Kho đồ` : ''].filter(Boolean).join(' · ')}</div>`);
        if (r.type === 'gala-trial') gl.push(r.win
          ? `<div class="ge-line ge-big">🎭 Thắng Thử Thách Gia Tộc "${r.trial}"!</div>`
          : `<div class="ge-line">🎭 Thử Thách Gia Tộc chưa thành · an ủi <b>+${r.invites} Thiệp Mời</b></div>`);
        if (r.type === 'gala-final') gl.push(r.win
          ? `<div class="ge-line ge-big">🟣 Vocalt tháo chạy! ${r.champ ? `🎉 Nhận tướng mới <b>${CHAMPIONS[r.champ].name} · ${CHAMPIONS[r.champ].title}</b>. ` : ''}${r.title ? `Nhận danh hiệu <b>${r.title}</b>.` : ''}</div><div class="ge-line ge-story">${GALA_FINAL.ending}</div>`
          : `<div class="ge-line">🟣 Vocalt vẫn còn đó · an ủi <b>+${r.invites} Thiệp Mời</b>, đấu lại thoải mái</div>`);
      }
      galaHtml = `<div class="ge-title ge-gala">Sự kiện · Đại Tiệc Thiên Tài</div>${gl.join('')}`;
    }
    if (evBox && galaHtml) { evBox.innerHTML = galaHtml; evBox.classList.add('show'); }
    if (evBox && ev && (ev.progressed.length || ev.rewards.length)) {
      const lines = ev.progressed.map(p => `<div class="ge-line">⛓️ ${p.text} <b>${fmt(p.after)}/${fmt(p.target)}</b>${p.after >= p.target ? ' ✓' : ''}</div>`);
      for (const r of ev.rewards) {
        if (r.type === 'daily') lines.push(`<div class="ge-line">📅 Hằng ngày: ${r.text} <b>+${r.seals} Linh Hồn Ấn</b></div>`);
        if (r.type === 'room') lines.push(`<div class="ge-line ge-big">🔓 ${r.king} đã yên nghỉ · 1 xiềng xích đứt! ${[r.ruby ? `+${r.ruby} Ruby` : '', r.seals ? `+${r.seals} Linh Hồn Ấn` : '', r.skinName ? `skin <b>${r.skinName}</b>` : ''].filter(Boolean).join(' · ')}</div>`);
        if (r.type === 'trial') lines.push(r.win
          ? `<div class="ge-line ge-big">⚔ Thắng Thử Thách Vua "${r.trial}": linh hồn ${r.king} được giải thoát!</div>`
          : `<div class="ge-line">⚔ Thử Thách Vua chưa thành · an ủi <b>+${r.seals} Linh Hồn Ấn</b></div>`);
        if (r.type === 'cosmetic') lines.push(`<div class="ge-line ge-big">✨ Nhận ${r.name}! (chọn dùng trong Hồ sơ)</div>`);
        if (r.type === 'final') lines.push(`<div class="ge-line ge-big">👑 Hoàng đế được tự do! Nhận skin <b>${r.skinName}</b> và danh hiệu <b>${r.title}</b></div>`);
      }
      evBox.innerHTML = `${galaHtml}<div class="ge-title">Sự kiện · Ngục Linh Hồn</div>${lines.join('')}`;
      evBox.classList.add('show');
    }
    gameoverOverlay.classList.add('show');
  }, 1200);
}

// ========================================================
// TRẬN VỚI BẠN QUA MẠNG
// Chủ phòng: mở lại phòng cũ, chờ khách vào rồi mới bắt đầu tính trận.
// Khách: vào phòng (thử lại vài lần vì chủ phòng mở lại phòng chậm hơn), vẽ theo chủ phòng.
// ========================================================
const netOverlay = $('net-overlay');
function showNetOverlay(title, sub, lobbyBtn = true) {
  setText($('no-title'), title);
  setText($('no-sub'), sub);
  $('no-lobby').style.display = lobbyBtn ? '' : 'none';
  netOverlay?.classList.add('show');
}
function hideNetOverlay() { netOverlay?.classList.remove('show'); }
$('no-lobby')?.addEventListener('click', () => { matchNet?.close(); gotoMode('lobby'); });

// Chuỗi "ô:tướng" để 2 máy so khớp đội hình
const slotIds = () => Object.entries(onlineChamps || {}).map(([k, c]) => `${k}:${c.championId}`).join(',');
let matchNet = null;
let onlineStarted = false;   // chủ phòng: khách đã vào -> bắt đầu tính trận
if (IS_ONLINE) {
  if (!/^[1-9]\d{4}$/.test(ROOM || '')) {
    showNetOverlay('Sai mã phòng', 'Đường dẫn trận không hợp lệ. Về sảnh để tạo phòng mới.');
  } else {
    matchNet = new NetRoom();
    window.__net = matchNet;
    $('go-restart')?.style.setProperty('display', 'none'); // chơi lại = tạo phòng mới ở sảnh
    input.enabled = false;
    matchNet.onPing = (ms) => setText($('net-ping'), `Ping ${ms} ms`);
    if (IS_HOST) {
      hostSync = new HostSync({
        world, match, spawner, towers, healthPacks, projectiles, vfx,
        champs: onlineChamps, remote: remoteChamp,
        send: (m) => matchNet.send(m),
        backlog: () => matchNet.backlog
      });
      showNetOverlay(`Phòng ${ROOM}`, 'Đang chờ bạn của bạn vào trận...', true);
      const remoteName = remoteChamp.name;
      matchNet.onConnected = () => {
        hideNetOverlay();
        if (!onlineStarted) {
          onlineStarted = true;
          input.enabled = true;
          showAnnounce('BẠN CỦA BẠN ĐÃ VÀO TRẬN!', '#6dff9e');
        } else if (bot && !match.isOver) {
          // Khách vào lại giữa trận (tải lại trang / rớt mạng): bot trả quyền điều khiển
          bot = null;
          remoteChamp.name = remoteName;
          hostSync.resume();
          showAnnounce('BẠN CỦA BẠN ĐÃ QUAY LẠI!', '#6dff9e');
        }
      };
      matchNet.onMessage = (msg) => {
        if (msg.t === 'hello') {
          // Kiểm tra 2 máy dựng cùng bộ tướng ở cùng ô
          const ids = slotIds();
          if (msg.me !== remoteChamp.championId || msg.opp !== character.championId || (msg.ids && msg.ids !== ids)) {
            console.error('Lệch tướng giữa 2 máy', msg, ids);
            showNetOverlay('Lỗi vào trận', 'Tướng ở 2 máy không khớp. Về sảnh và tạo phòng lại.', true);
            matchNet.send({ t: 'mismatch' });
          }
          return;
        }
        hostSync.handle(msg);
      };
      matchNet.onDisconnected = () => {
        if (match.isOver) return;
        // Khách thoát giữa trận: bot tiếp quản tướng đối thủ để chơi tiếp
        hostSync.enabled = false;
        bot = new BotController(remoteChamp, world, DIFF_ID);
        if (remoteChamp.netSlot) bot.laneSide = remoteChamp.netSlot[1] === '0' ? -1 : 1;
        remoteChamp.name = `${CHAMPIONS[remoteChamp.championId].name} (Bot ${BOT_DIFFICULTY[DIFF_ID].label})`;
        onlineStarted = true;
        input.enabled = true;
        hideNetOverlay();
        showAnnounce('BẠN CỦA BẠN ĐÃ THOÁT – BOT THAY THẾ', '#ffb14a');
        setText($('net-ping'), '');
      };
      matchNet.onStatus = (text, kind) => { if (!onlineStarted && kind === 'error') setText($('no-sub'), text); };
      matchNet.reopen(ROOM);
    } else {
      guestSync = new GuestSync({
        world, scene, champs: onlineChamps, me: character,
        towers, healthPacks, projectiles, vfx, camera: mobaCam,
        send: (m) => matchNet.send(m)
      });
      showNetOverlay(`Phòng ${ROOM}`, 'Đang vào trận...', false);
      guestSync.onFirstState = () => { hideNetOverlay(); input.enabled = true; };
      guestSync.onEvent = (ev, gs) => {
        if (ev.e === 'dmg') {
          const t = gs.unitById(ev.tg);
          if (t) showDamage(t, ev.amt, ev.k, gs.unitById(ev.sr));
        } else if (ev.e === 'heal') {
          showHeal(gs.unitById(ev.tg), ev.amt);
        } else if (ev.e === 'death') {
          const u = gs.unitById(ev.id);
          announceDeath(ev.team, ev.ch, u?.position, u);
        } else if (ev.e === 'over') {
          // Tỉ số cuối lấy từ sự kiện (mạng cuối cùng chưa kịp có trong ảnh chụp nào)
          if (ev.de) match.deaths = { ...ev.de };
          if (ev.tm !== undefined) match.time = ev.tm;
          renderScore();
          match.winner = ev.w;
          endMatch();
        }
      };
      // opp: tướng của chủ phòng (ô b0 / blue)
      const hostChamp = onlineChamps.b0 ?? onlineChamps.blue;
      matchNet.onConnected = () => matchNet.send({ t: 'hello', me: character.championId, opp: hostChamp.championId, ids: slotIds() });
      matchNet.onMessage = (msg) => {
        if (msg.t === 'mismatch') { input.enabled = false; showNetOverlay('Lỗi vào trận', 'Tướng ở 2 máy không khớp. Về sảnh và tạo phòng lại.', true); return; }
        guestSync.handle(msg);
      };
      matchNet.onStatus = (text, kind) => { if (!guestSync.state) setText($('no-sub'), text); if (kind === 'error' && !guestSync.state) $('no-lobby').style.display = ''; };
      matchNet.onDisconnected = () => {
        if (match.isOver) return;
        input.enabled = false;
        showNetOverlay('Mất kết nối', 'Không còn liên lạc được với chủ phòng.', true);
      };
      matchNet.join(ROOM, 12);
    }
  }
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// --- Skill Slots UI ---
const slots = {
  Z: { slot: $('slot-z'), overlay: $('cd-z'), text: $('cd-text-z'), max: () => character.cdZMax * (character.cooldownFactor ?? 1) },
  X: { slot: $('slot-x'), overlay: $('cd-x'), text: $('cd-text-x'), max: () => character.cdXMax * (character.cooldownFactor ?? 1) },
  C: { slot: $('slot-c'), overlay: $('cd-c'), text: $('cd-text-c'), max: () => character.cdCMax * (character.cooldownFactor ?? 1) }
};
const slotDash = $('slot-dash');
const dashCdOverlay = $('dash-cd');
const slotM1 = $('slot-m1');
const fpsCounter = $('fps-counter');

// Huy hiệu đếm tầng trên ô chiêu: Tiễn Nữ đếm tên cắm (ô X), Ma Quân đếm tầng Huyết Khát (ô Z)
let stackBadge = null;
const stackCount = () => character.totalMarks ?? character.stackCount ?? 0;
const stackSlot = slots[character.stackSlot ?? 'X']?.slot;
if ((character.totalMarks !== undefined || character.stackCount !== undefined) && stackSlot) {
  stackBadge = document.createElement('span');
  stackBadge.className = 'stack-badge';
  stackBadge.style.display = 'none';
  stackSlot.appendChild(stackBadge);
}

function updateHotbar() {
  for (const key of ['Z', 'X', 'C']) {
    const s = slots[key];
    if (!s.slot) continue;
    const cd = character.getCooldown(key);
    if (cd > 0) {
      s.overlay.style.height = `${(cd / s.max()) * 100}%`;
      s.slot.classList.remove('ready');
      s.text.style.display = 'block';
      setText(s.text, `${Math.ceil(cd)}`);
    } else {
      s.overlay.style.height = '0%';
      s.slot.classList.add('ready');
      s.text.style.display = 'none';
    }
    s.slot.classList.toggle('no-mana', !character.hasManaFor(key));
    // Chiêu chưa đủ điều kiện (Tiễn Nữ: chưa có tên cắm để giật) - ám xanh như thiếu năng lượng
    s.slot.classList.toggle('blocked', !!character.isSkillBlocked?.(key));
  }
  // Tiễn Nữ: số tên đang cắm trên kẻ địch hiện ở góc ô X
  if (stackBadge) {
    const n = stackCount();
    setText(stackBadge, n > 0 ? `${n}` : '');
    stackBadge.style.display = n > 0 ? 'flex' : 'none';
  }
  // Bạo Quân: ô Z sáng vàng khi đang được phi giáo lần 2; Ma Quân: khi Huyết Cuồng (gặm 3 lần)
  slots.Z.slot?.classList.toggle('recast', (character.zRecastTimer ?? 0) > 0 || !!character.zEmpowered);
  // Hộ Vệ / Ma Quân: ô X sáng & đổi tên (Thạch Thủ Quật / Huyết Ảnh Bộ) khi được dùng lại X
  const canThrow = (character.slapTimer ?? 0) > 0 || !!character.isRecast?.('X');
  slots.X.slot?.classList.toggle('recast', canThrow);
  if (CHAMP.skills.X.recastName) {
    setText($('name-x'), canThrow ? CHAMP.skills.X.recastName : CHAMP.skills.X.name);
    setText($('cost-x'), canThrow ? `${character.recastCost?.('X') ?? 0}` : `${character.kit.X.manaCost}`); // dùng lại X không tốn năng lượng (Hắc Giông rồng: năng lượng chiêu rồng)
  }
  // Hắc Giông hoá rồng: ô Z đổi tên (Long Độn) + sáng
  if (CHAMP.skills.Z.recastName) {
    const zr = !!character.isRecast?.('Z');
    setText($('name-z'), zr ? CHAMP.skills.Z.recastName : CHAMP.skills.Z.name);
    setText($('cost-z'), `${character.kit.Z.manaCost}`);
    slots.Z.slot?.classList.toggle('recast', zr);
  }
  // Bạo Quân: ô C rực cam & đổi tên thành Thiên Vương Phán Quyết khi Thiên Quang đủ bậc
  slots.C.slot?.classList.toggle('empowered', !!character.isEmpowered);
  if (CHAMP.skills.C.empoweredName) setText($('name-c'), character.isEmpowered ? CHAMP.skills.C.empoweredName : CHAMP.skills.C.name);
  // Ảnh Sát: ô C hiện dạng trăng sẽ đổi sang; ô C sáng khi đang Trăng Tròn
  if (CHAMP.skills.C.formNames && character.form) {
    setText($('name-c'), CHAMP.skills.C.formNames[character.form]);
    slots.C.slot?.classList.toggle('empowered', character.form === 'full');
  }

  if (dashCdOverlay && slotDash) {
    const cd = character.dashCooldown;
    dashCdOverlay.style.height = cd > 0 ? `${(cd / character.dashCooldownMax) * 100}%` : '0%';
    slotDash.classList.toggle('ready', cd <= 0);
  }

  if (slotM1) {
    slotM1.style.borderColor = character.isPunching ? '#00e5ff' : 'rgba(255, 255, 255, 0.2)';
    slotM1.style.transform = character.isPunching ? 'scale(0.96)' : 'scale(1.0)';
  }
}

// --- Hiển thị theo tầm nhìn của người chơi (bụi cỏ) ---
function updateVisibility() {
  for (const u of world.units) {
    if (u.isStructure || !u.group) continue;
    if (u.team === character.team) {
      // Phe mình trong cỏ: mờ đi để biết đang núp
      u.group.visible = true;
      u.setOpacity?.(u.bushIndex >= 0 && !u.isDead ? 0.45 : 1);
    } else {
      u.group.visible = world.canSee(character.team, u) && (trialRules?.canSee(u) ?? true) && (!GALA_NIGHT || nightCanSee(character, u)); // Đêm Đen / Đêm Săn: ngoài 13m không thấy
      u.setOpacity?.(1);
    }
  }
}

// --- Main Game Loop ---
const clock = new THREE.Clock();
let frameCount = 0;
let lastFpsTime = performance.now();

// CHỦ PHÒNG CHUYỂN TAB / THU NHỎ TRÌNH DUYỆT: trình duyệt ngừng gọi requestAnimationFrame ở tab ẩn
// (và bóp setInterval còn 1 lần/giây) -> trước đây cả trận đứng hình bên khách.
// Bộ đếm nhịp chạy trong Web Worker (không bị bóp) gọi mô phỏng ~30 lần/giây, KHÔNG vẽ hình.
let bgTicker = null;
let bgLast = 0;
function startBackgroundTicks() {
  if (bgTicker || !IS_HOST) return;
  try {
    const src = 'let t = null; onmessage = (e) => { clearInterval(t); if (e.data) t = setInterval(() => postMessage(0), 33); };';
    bgTicker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    bgTicker.onmessage = () => {
      if (!document.hidden) return;
      const now = performance.now();
      const dt = Math.min((now - bgLast) / 1000, 0.1);
      bgLast = now;
      if (dt > 0) simulate(dt);
    };
  } catch { bgTicker = null; }
}
document.addEventListener('visibilitychange', () => {
  if (!IS_HOST) return;
  startBackgroundTicks();
  bgLast = performance.now();
  bgTicker?.postMessage(document.hidden);
  if (!document.hidden) clock.getDelta(); // quay lại tab: bỏ khoảng thời gian đã chạy nền
});
// Mở trang vào trận khi tab đang ẩn (VD bấm "vào trận" rồi chuyển tab ngay): chạy nền luôn từ đầu
if (IS_HOST && document.hidden) {
  startBackgroundTicks();
  bgLast = performance.now();
  bgTicker?.postMessage(true);
}

// Cảnh báo bên khách khi lâu không nhận được gì từ chủ phòng
const netStall = $('net-stall');
function updateNetStall() {
  if (!netStall) return;
  const s = IS_GUEST && guestSync && !match.isOver ? guestSync.stallSeconds() : 0;
  const show = s > 2;
  netStall.classList.toggle('show', show);
  if (show) setText(netStall, `⚠ Không nhận được tín hiệu từ chủ phòng (${Math.floor(s)}s) - mạng chậm hoặc chủ phòng thoát game. Đang chờ...`);
}

// Một bước mô phỏng trận (không vẽ) - vòng vẽ hình và bộ đếm nhịp chạy nền đều gọi
function simulate(dt) {
  if (IS_GUEST && !match.isOver) {
    // KHÁCH CHƠI QUA MẠNG: gửi thao tác cho chủ phòng, vẽ theo trạng thái chủ phòng gửi về
    const { moveDir, hasInput, isSprinting } = input.getMovementVector();
    if (!character.canAct && input.aimingSkill) input.cancelAiming();
    if (guestSync?.state) {
      guestSync.sendInput(moveDir, input.enabled && hasInput && character.canAct, isSprinting, dt);
      input.updateHold(dt);
      mobile.update();
      guestSync.update(dt);
      match.time = guestSync.state.tm;
      match.deaths = { ...guestSync.state.de };
      renderScore();
    }
    world.update(dt);
  } else if (IS_HOST && !onlineStarted) {
    // CHỦ PHÒNG: chưa có khách -> chưa tính trận
  } else if (!match.isOver) {
    if (IS_MATCH) match.time += dt;

    // Người chơi di chuyển
    const { moveDir, hasInput, isSprinting } = input.getMovementVector();
    if (!character.canAct && input.aimingSkill) input.cancelAiming();
    trialRules?.beforeStep();
    character.applyMovement(moveDir, input.enabled && hasInput, isSprinting, dt);
    input.updateHold(dt);
    mobile.update();

    // Cập nhật các đơn vị
    character.update(dt, vfx, world, mobaCam);
    if (IS_MATCH) {
      for (const b of teamBots) b.update(dt, vfx); // 2v2: các bot (đồng đội / địch)
      if (bot) bot.update(dt, vfx);
      else hostSync?.applyRemoteInput(dt); // chủ phòng: tướng của khách đi theo thao tác của khách
      for (const c of others) c.update(dt, vfx, world, null);
      for (const t of towers) t.update(dt, world, projectiles, character);
      if (!NO_MINIONS) spawner.update(dt, projectiles);
      healthPacks.update(dt);
    } else {
      dummy.update(dt, character);
    }
    projectiles.update(dt);

    world.update(dt);
    world.resolveCollisions();
    trialRules?.afterStep(dt); // Thử Thách Vua: luật riêng của vị vua
    finalRules?.afterStep(dt); // Trận cuối Đại Tiệc: Ấn Ký Tím

    // Đồng bộ mô hình sau khi va chạm đã đẩy vị trí
    for (const u of world.units) {
      if (u.group && !u.isStructure && !u.isDead) u.group.position.copy(u.position);
    }
    hostSync?.update(dt); // chủ phòng: gửi sự kiện + ảnh chụp trạng thái cho khách
  }
}

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.1);
  simulate(dt);
  updateNetStall();

  // Update Mouse Reticle position
  if (input.mouseGroundPoint) {
    mouseReticle.position.x = input.mouseGroundPoint.x;
    mouseReticle.position.z = input.mouseGroundPoint.z;
    mouseReticle.rotation.z += dt * 1.5;
  }

  vfx.update(dt, camera);
  chainBursts.update(dt);
  trialRules?.updateScreen(camera, trialNight, window.innerWidth, window.innerHeight);
  if (finalRules) renderFinalMark();
  if (GALA_NIGHT) nightScreen(character, camera, trialNight, window.innerWidth, window.innerHeight);
  map?.update(dt, character.position, character.isDead ? -1 : character.bushIndex);
  // Ngắm chiêu tầm xa (không phải chiêu quanh người): camera lia nhẹ về điểm ngắm
  const aimSpec = input.aimingSkill ? CHAMP.skills[input.aimingSkill]?.indicator : null;
  const aimFocus = aimSpec && aimSpec.type !== 'circle' ? input.mouseGroundPoint : null;
  mobaCam.update(dt, character.position, aimFocus);
  indicators.update(character.position, input.mouseGroundPoint);

  updateVisibility();
  bars.sync(world.units, character, world);

  // Bảng HP / MP trên thanh chiêu
  setWidth(hudHpFill, character.health.ratio);
  setWidth(hudHpTrail, character.health.trailRatio);
  setText(hudHpText, `${Math.ceil(character.health.current)} / ${character.health.max}`);
  setWidth(hudMpFill, character.mana.ratio);
  setText(hudMpText, `${Math.floor(character.mana.current)} / ${character.mana.max}`);
  // Thanh NỘ (Hắc Giông): đầy -> nhấp nháy "BẤM C"; đang là rồng -> đếm ngược thời gian rồng
  if (hudRage) {
    const dragon = !!character.isDragon;
    const full = !dragon && character.rage >= character.kit.C.rageNeeded;
    setWidth(hudRageFill, dragon ? character.dragonTimer / character.kit.C.duration : character.rage / character.kit.RAGE.max);
    setText(hudRageText, dragon ? `🐉 RỒNG ${character.dragonTimer.toFixed(1)}s` : full ? 'NỘ ĐẦY · BẤM C HOÁ RỒNG' : `NỘ ${Math.floor(character.rage)} / ${character.kit.RAGE.max}`);
    hudRage.classList.toggle('full', full);
    hudRage.classList.toggle('dragon', dragon);
  }

  // Màn hình bị hạ gục (ẩn khi trận đã kết thúc)
  const showDeath = character.isDead && !match.isOver;
  deathOverlay.classList.toggle('show', showDeath);
  if (showDeath) setText(respawnCount, `${Math.max(1, Math.ceil(character.respawnTimer))}`);

  setText($('match-time'), formatTime(match.time));

  if (announceTimer > 0) {
    announceTimer -= dt;
    if (announceTimer <= 0) announce.classList.remove('show');
  }

  updateHotbar();
  renderEcon();

  // FPS calculation
  frameCount++;
  const now = performance.now();
  if (now - lastFpsTime >= 1000) {
    const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    const wave = IS_GUEST ? (guestSync?.state?.wv ?? 0) : spawner?.waveCount;
    const where = IS_ONLINE ? ` | Phòng ${ROOM}` : '';
    if (fpsCounter) fpsCounter.innerText = IS_MATCH ? `${fps} FPS | Lính đợt ${wave}${where}` : `${fps} FPS | Sảnh luyện tập`;
    frameCount = 0;
    lastFpsTime = now;
  }

  // Màn hình chính che kín sân: không cần vẽ (bệ trưng bày tự vẽ riêng)
  if (!isHome()) renderer.render(scene, camera);
}

animate();
