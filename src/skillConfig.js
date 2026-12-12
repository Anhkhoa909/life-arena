// ========================================================
// CHỈ SỐ TƯỚNG 1 & HÌNH NHÂN - NGUỒN SỐ LIỆU DUY NHẤT
// Hitbox, vùng chỉ báo (indicators), VFX và UI đều đọc từ đây
// để những gì người chơi nhìn thấy khớp với logic.
// Thang số theo kiểu Liên Quân: máu hàng nghìn, sát thương hàng trăm.
// ========================================================

// Bán kính thân mục tiêu (hình nhân rộng 2.2) - cộng vào hitbox
// để đòn trúng khi chạm mép người, không chỉ khi trúng tâm.
export const TARGET_HIT_RADIUS = 1.1;

// --- CHỈ SỐ TƯỚNG ---
export const CHAMPION = {
  maxHp: 3000,
  hpRegen: 5,            // hồi máu mỗi giây (luôn luôn)
  outOfCombatHpRegen: 60, // hồi thêm mỗi giây khi thoát giao tranh
  outOfCombatDelay: 5.0,  // số giây không nhận sát thương để tính là thoát giao tranh
  maxMana: 400,
  manaRegen: 15,          // hồi năng lượng mỗi giây
  respawnTime: 5.0,
  hitRadius: 1.1,
  walkSpeed: 9.5,
  sprintSpeed: 14.5
};
// 11/12/2026 (người dùng): bỏ phím chạy nhanh -> mọi tướng chạy 1 tốc độ cố định.
// walk + 50% khoảng (sprint - walk) = 12.0 với tướng thường (13.0 bị chê "nhanh quá"); tướng nhanh / chậm giữ tỉ lệ riêng
export const RUN_BLEND = 0.5;

// --- LUẬT TRẬN 1v1 ---
export const MATCH = {
  deathsToLose: 8,        // ai chết đủ số mạng này trước là thua (7 -> 8: có đồ nên trận dài hơn chút)
  teamDeathsToLose: 12    // 2v2: cả đội chết đủ số mạng này là thua (2 tướng chết nhanh gấp đôi -> 8 thành 12)
};

// --- ĐỘ KHÓ CỦA BOT ---
// Khó = sức mạnh bot cũ (phản xạ 0.18s, combo X -> C gần như 100%).
// Thường là mặc định.
export const BOT_DIFFICULTY = {
  easy: {
    label: 'Dễ',
    thinkInterval: 0.45,     // bao lâu bot "nghĩ" lại một lần (giây)
    reaction: 0.9,           // độ trễ từ lúc gặp tướng địch tới chiêu đầu tiên
    aimError: 6.0,           // sai số ngắm (mét)
    skillGap: [2.2, 3.2],    // giãn cách giữa 2 chiêu (min, max)
    skillChance: 0.5,        // xác suất chịu dùng chiêu khi có cơ hội
    comboChance: 0.15,       // xác suất nối C ngay khi đối thủ đang bị khống chế
    hesitate: 0.9,           // bỏ lỡ cơ hội thì chần chừ thêm bao lâu
    punchDelay: 0.55,        // nghỉ thêm sau mỗi cú đấm
    retreatHp: 0.4,          // máu dưới mức này thì rút
    xRangeFactor: 0.55,      // chỉ dùng X khi đối thủ trong (tầm X * hệ số)
    canDive: false,          // có dám lao vào trụ để kết liễu không
    dodgeChance: 0.5,        // xác suất bot chịu né mỗi chiêu định hướng (người dùng chọn 50% mọi mức)
    dodgeReaction: 0.1,      // thấy chiêu bao lâu thì mới bắt đầu né (giây) - đạn bay nhanh
    telegraphReaction: 0.35  // chiêu có vệt báo trên đất (Mặt Trời, Mưa Tên): phản xạ như người
  },
  normal: {
    label: 'Thường',
    thinkInterval: 0.3,
    reaction: 0.55,
    aimError: 4.0,
    skillGap: [1.4, 2.2],
    skillChance: 0.75,
    comboChance: 0.45,
    hesitate: 0.8,
    punchDelay: 0.35,
    retreatHp: 0.33,
    xRangeFactor: 0.65,
    canDive: false,
    dodgeChance: 0.5,
    dodgeReaction: 0.08,
    telegraphReaction: 0.3
  },
  hard: {
    label: 'Khó',
    thinkInterval: 0.18,
    reaction: 0.2,
    aimError: 1.2,
    skillGap: [0.6, 1.1],
    skillChance: 1,
    comboChance: 1,
    hesitate: 0.3,
    punchDelay: 0,
    retreatHp: 0.28,
    xRangeFactor: 0.8,
    canDive: true,
    dodgeChance: 0.5,
    dodgeReaction: 0.06,
    telegraphReaction: 0.25
  }
};
export const DEFAULT_BOT_DIFFICULTY = 'normal';

// RUBY (người dùng, 27/11/2026): tiền ngoài trận, lưu trên máy, để sau này mua skin / tướng...
// Thắng bot Dễ 50 · Thường 100 · Khó 150 · thắng người chơi 300 · thua (mọi chế độ) 10
export const RUBY = {
  winBot: { easy: 50, normal: 100, hard: 150 },
  winOnline: 300,
  lose: 10
};

// SỞ HỮU TƯỚNG (người dùng, 01/12/2026): 4 tướng miễn phí, Ma Quân tặng khi thắng trận đầu,
// Bạo Quân là tướng tân thủ 200 Ruby, còn lại 1400 Ruby. Tướng chưa có vẫn thử được ở Đấu tập.
// Có skin của tướng nào thì coi như có tướng đó. Người chơi cũ (đã có dữ liệu trước bản này) được mở hết.
export const CHAMP_SHOP = {
  free: ['brawler', 'mage', 'golem', 'archer'],
  firstWin: 'vampire',
  prices: { tyrant: 200, beast: 1400, flame: 1400, frost: 1400, shadow: 1400, axolotl: 1400, bell: 1400 },
  starter: ['tyrant'],    // nhãn "Tân thủ" trong cửa hàng
  // Tướng quà sự kiện: không bán, chỉ nhận khi đạt điều kiện (galaEvent.js phát)
  event: { hunter: 'Thắng trận cuối Đại Tiệc' }
};

// Tướng bot được chọn ngẫu nhiên mỗi trận (cả 6 tướng đều có AI)
export const BOT_CHAMPION_POOL = ['brawler', 'mage', 'tyrant', 'golem', 'archer', 'vampire', 'beast', 'flame', 'frost', 'shadow', 'axolotl', 'bell', 'hunter'];

// --- BẢN ĐỒ 1 ĐƯỜNG (đường chạy dọc trục Z) ---
// Phe Xanh (người chơi) ở +Z, phe Đỏ (bot) ở -Z
export const MAP = {
  halfWidth: 21,          // nửa bề rộng đường ở hai đầu (vùng đi được |x| <= laneHalfWidthAt(z))
  halfLength: 92,         // nửa chiều dài (vùng đi được |z| <= halfLength)
  // Giữa bản đồ phình ra hình thoi -> rộng chỗ tung chiêu, né chiêu, đánh úp
  midHalfWidth: 44,       // nửa bề rộng ở giữa (sông): 88m (31 -> 44: người dùng muốn thoi to hơn)
  diamondFlat: 10,        // |z| <= 10: giữ bề rộng tối đa (đoạn sông)
  diamondEnd: 40,         // |z| >= 40: thu về halfWidth (trước trụ pha lê)
  spawnZ: 81,             // vị trí hồi sinh / nhà chính
  towerZ: 44,             // vị trí trụ pha lê
  minionSpawnZ: 73,
  // Bụi cỏ: tâm (x, z), kích thước (w theo X, d theo Z)
  bushes: [
    { x: -27, z: 0, w: 11, d: 14 },    // hai cánh hình thoi bên sông
    { x: 27, z: 0, w: 11, d: 14 },
    { x: -18, z: 27, w: 8, d: 9 },     // bụi đánh úp lệch phe
    { x: 18, z: -27, w: 8, d: 9 },
    { x: 27, z: 17, w: 8, d: 8 },      // bụi nhỏ ở mép thoi (đối xứng tâm)
    { x: -27, z: -17, w: 8, d: 8 },
    { x: -10, z: 11, w: 7, d: 6 },     // bụi giữa thoi gần sông (đối xứng tâm) - thoi rộng thêm chỗ núp
    { x: 10, z: -11, w: 7, d: 6 }
  ],
  // Cục máu ở góc trong cùng hình thoi (sau bụi sông)
  healthPacks: [
    { x: -38, z: 0 },
    { x: 38, z: 0 }
  ]
};

// Nửa bề rộng đường tại toạ độ z (hình thoi: rộng nhất ở sông, thu dần về hai trụ)
export function laneHalfWidthAt(z) {
  const t = (MAP.diamondEnd - Math.abs(z)) / (MAP.diamondEnd - MAP.diamondFlat);
  return MAP.halfWidth + (MAP.midHalfWidth - MAP.halfWidth) * Math.min(1, Math.max(0, t));
}

// --- CỤC MÁU ---
export const HEALTH_PACK = {
  healRatio: 0.3,         // hồi 30% máu tối đa
  manaRatio: 0.2,         // hồi 20% năng lượng tối đa
  pickupRadius: 2.4,
  respawnTime: 30,
  firstSpawnAt: 15
};

// --- NHÀ CHÍNH (bệ hồi sinh) ---
export const FOUNTAIN = {
  radius: 9,
  healPerSec: 0.2,        // hồi 20% máu tối đa mỗi giây cho phe mình
  manaPerSec: 0.3,
  enemyDamage: 600,       // bắn phe địch đứng trong nhà chính
  enemyInterval: 0.5
};

// --- TRỤ PHA LÊ ---
export const TOWER = {
  maxHp: 6000,
  range: 13,
  hitRadius: 2.2,
  // Đạn đánh thường bay quá chừng này mét thì không trúng trụ: pháp sư bắn xa hơn tầm trụ
  // không được đứng ngoài tầm trụ mà phá trụ miễn phí. 9.5 = đạn xuất phát cách người 1.2m + thân trụ 2.2 + đạn ~0.9
  // -> chỉ trúng trụ khi người bắn đứng trong tầm trụ bắn (13m + thân tướng 1.1)
  siegeReach: 9.5,
  damageToChampion: 300,
  damageToMinion: 180,
  interval: 1.2,
  projectileSpeed: 34
};

// --- LÍNH ---
export const MINION = {
  firstWaveAt: 5,         // giây đầu trận ra đợt lính đầu
  waveInterval: 25,
  spawnGap: 0.9,          // giãn cách giữa từng con trong đợt
  wave: ['melee', 'melee', 'ranged'],
  aggroRange: 11,
  // Tướng đánh tướng địch -> lính/trụ gần đó chuyển sang đánh kẻ tấn công trong bấy lâu
  championAggroTime: 2.5,
  melee: { maxHp: 550, damage: 45, range: 2.4, interval: 1.0, speed: 6.5, hitRadius: 0.9 },
  ranged: { maxHp: 380, damage: 60, range: 10, interval: 1.4, speed: 6.5, hitRadius: 0.8, projectileSpeed: 26 }
};

// --- HÌNH NHÂN TẬP ĐÁNH (BIẾT ĐÁNH TRẢ) ---
export const DUMMY = {
  maxHp: 3000,
  outOfCombatHpRegen: 400, // hồi nhanh khi bị bỏ mặc để tập tiếp
  outOfCombatDelay: 4.0,
  respawnTime: 2.5,
  attack: {
    damage: 150,
    range: 5.0,       // tầm đánh trả (tính từ tâm hình nhân)
    windup: 0.55,     // thời gian vung đòn - đủ để lướt né hoặc khống chế ngắt đòn
    interval: 1.6     // thời gian nghỉ giữa 2 đòn
  }
};

export const SKILLS = {
  // CHIÊU 1: NHẢY BỔ
  Z: {
    cooldown: 3.0,
    manaCost: 40,
    maxRange: 14.0,   // tầm nhảy tối đa
    radius: 5.5,      // bán kính vùng dập đất khi tiếp đất
    damage: 450,
    leapDuration: 0.36,
    arcHeight: 5.5
  },

  // CHIÊU 2: DẬM ĐẤT KÉO VỀ & CHOÁNG
  X: {
    cooldown: 3.5,
    manaCost: 35,
    length: 12.0,     // chiều dài vệt nứt / vùng kéo (24 -> 16 -> 12 cho cân bằng)
    width: 6.5,       // bề rộng vùng kéo (mỗi bên width / 2)
    damage: 300,
    stun: 0.75,       // giảm từ 1.2 cho cân bằng
    pullDuration: 0.25,
    pullStopDistance: 2.5 // kéo đối thủ về cách nhân vật bao xa
  },

  // CHIÊU CUỐI: GẦM THÉT HẤT TUNG & CHOÁNG
  C: {
    cooldown: 5.0,
    manaCost: 80,
    radius: 12.0,         // 22 -> 12: bot đấu bot cho thấy 22m vượt cả tầm bắn xạ thủ, không né được
    damage: 900,
    stun: 1.0,        // giảm từ 2.0 cho cân bằng
    knockupVelocity: 20.0
  },

  // ĐẤM THƯỜNG (M1) - không tốn năng lượng
  M1: {
    reach: 4.5,
    interval: 0.5,       // giãn cách giữa 2 cú đấm (trước đây không có -> đấm ~4.5 phát/giây)
    damage: 210,
    finisherDamage: 315  // đòn thứ 4 trong combo (x1.5)
  }
};

// ========================================================
// TƯỚNG 2: PHÁP SƯ XÓA TRẮNG
// ========================================================
export const MAGE_SKILLS = {
  // CHIÊU 1: THOÁI CẦU - giật lùi về sau, đồng thời tung cầu bay ngắn ra trước.
  // Cầu trúng kẻ địch đầu tiên: sát thương + choáng + đẩy lùi.
  Z: {
    cooldown: 4.0,
    manaCost: 45,
    backDistance: 6.0,  // quãng giật lùi
    backDuration: 0.2,  // thời gian giật lùi
    orbRange: 7.0,      // quãng bay của cầu
    orbSpeed: 30.0,
    orbHitRadius: 1.1,  // bán kính va chạm của cầu
    damage: 380,
    stun: 1.0,
    knockback: 10.0
  },

  // CHIÊU 2: CẦU HƯ VÔ - 5 cầu đuổi theo tướng địch (ý người dùng, thay cho cầu nổ dễ bị né)
  // Chỉ dùng được khi có tướng địch trong tầm đánh thường; lính đứng chắn sẽ đỡ cầu.
  X: {
    cooldown: 3.5,
    manaCost: 50,
    range: 13.0,        // = tầm đánh thường (M1.range)
    count: 5,           // số cầu
    damage: 100,        // mỗi cầu
    speed: 20.0,        // nhanh hơn tốc chạy nước rút (14.5) -> chạy không thoát
    turnRate: 4.0,      // tốc bẻ lái ban đầu (radian/giây), tăng dần theo thời gian bay
    fanAngle: 1.1,      // nửa góc toả quạt lúc tung (radian)
    hitRadius: 0.6,     // bán kính va chạm mỗi cầu
    lifetime: 4.0       // bay quá lâu thì tan
  },

  // CHIÊU CUỐI: XÓA TRẮNG - 2 quả cầu bay chéo, hội tụ tại điểm chọn và nổ trắng xoá
  C: {
    cooldown: 7.0,
    manaCost: 110,
    range: 20.0,        // tầm đặt điểm hội tụ
    spread: 7.0,        // 2 quả cầu xuất phát lệch hai bên người bao xa
    travelTime: 0.55,   // thời gian bay tới điểm hội tụ
    pathRadius: 1.6,    // bán kính quét trên đường bay
    pathDamage: 150,    // sát thương khi bị quả cầu đi qua (mỗi quả, mỗi mục tiêu 1 lần)
    radius: 7.0,        // bán kính vụ nổ hội tụ (5.5 -> 7: bot biết né, ý người dùng: to hơn, giữ sát thương)
    damage: 1000,
    stun: 1.0,
    knockupVelocity: 14.0
  },

  // ĐÁNH THƯỜNG (M1): bắn cầu phép tầm xa theo hướng chuột, trúng kẻ địch đầu tiên
  M1: {
    range: 13.0,          // 11 -> 13 (người dùng: pháp sư mà tầm ngắn); đánh trụ vẫn chỉ tới TOWER.siegeReach
    speed: 34.0,
    hitRadius: 0.9,       // bán kính va chạm của viên cầu
    interval: 0.55,       // giãn cách giữa 2 phát bắn
    aimAssist: 0.45,      // (radian) địch lệch hướng ngắm trong góc này thì tự nhắm vào
    damage: 190,
    finisherDamage: 285   // phát thứ 4 trong chuỗi: cầu to hơn
  }
};

// Chỉ số riêng của Pháp Sư (ghi đè CHAMPION): nhiều năng lượng hơn
export const MAGE_STATS = {
  maxHp: 2500,            // 3000 -> 2500: đánh xa + 2 chiêu choáng mà trâu bằng Đấu Sĩ (thắng 94% bot đấu bot)
  maxMana: 650,
  manaRegen: 24
};

// ========================================================
// TƯỚNG 3: THIÊN CUNG BẠO QUÂN - sát thủ cầm giáo ánh sáng
// ========================================================
export const TYRANT_SKILLS = {
  // CHIÊU 1: PHI GIÁO - phi giáo bay thẳng, trúng kẻ địch đầu tiên thì tốc biến tới
  // và được phi thêm 1 lần nữa (trong recastWindow giây).
  Z: {
    cooldown: 5.0,        // 6 -> 5: áp sát thường xuyên hơn
    manaCost: 50,
    range: 15.0,          // quãng bay của giáo (13 -> 15 theo góp ý chơi thử)
    speed: 42.0,
    hitRadius: 1.0,       // bán kính va chạm của giáo
    damage: 320,
    recastWindow: 3.0,    // thời gian được phi lần 2 sau khi trúng
    recastManaCost: 0,    // lần phi thứ 2 không tốn năng lượng
    blinkOffset: 2.2,     // tốc biến tới cách tâm mục tiêu bao xa (phía mình)
    // LẦN PHI 2 = GIÁO SIÊU XA (người dùng, 27/11/2026): bay rất xa, nhanh, giáo to, KHÔNG tốc biến theo
    superRange: 40.0,
    superSpeed: 60.0,
    superHitRadius: 1.4,
    superDamage: 1000
  },

  // CHIÊU 2: THÁNH VỰC - vòng sáng lớn tại chỗ.
  // - Bạo Quân đứng trong vòng: miễn mọi khống chế (choáng / kéo / hất / đẩy) và tăng sát thương.
  // - Tướng địch ở trong vòng bị GIAM: vẫn đi lại & dùng chiêu, nhưng không ra khỏi vòng được
  //   và chiêu di chuyển (lướt, nhảy bổ, giật lùi, tốc biến) mất phần dịch chuyển.
  X: {
    cooldown: 10.0,       // 16 -> 8 -> 10: ngoại lệ của quy tắc 8s (người dùng chọn, giảm sức mạnh Bạo Quân)
    manaCost: 70,
    radius: 18.0,         // to bằng khu đấu luyện ở sảnh
    duration: 3.0,        // 4 -> 3: hồi chiêu còn 8s, giam 4s thì bị nhốt nửa trận
    damageBonus: 0.3      // +30% sát thương khi đứng trong vòng
  },

  // CHIÊU CUỐI: MẶT TRỜI PHÁN XÉT - triệu hồi mặt trời vàng sau lưng, nạp năng lượng
  // rồi bắn tia tử nhiệt thẳng theo hướng ngắm. Đang nạp thì đứng yên;
  // bị khống chế (ngoài Thánh Vực) thì tia bị huỷ.
  // Tia hình LOA: hẹp ở gần, toả rộng dần ra xa (ý tưởng người dùng: "bắn xa, siêu to").
  // Trong lúc nạp, kẻ địch đứng trong vệt báo bị chậm & không lướt được (người chơi thật né quá dễ).
  C: {
    cooldown: 6.0,        // 14 -> 8 -> 10 -> 8 -> 6 (người dùng: giúp Bạo Quân)
    manaCost: 120,
    chargeTime: 0.8,      // thời gian nạp trước khi bắn (1.0 -> 0.8, người dùng: bot Khó 25% -> 50%)
    length: 34.0,         // chiều dài tia (26 -> 34)
    widthNear: 4.0,       // bề rộng ở sát Bạo Quân
    widthFar: 18.0,       // bề rộng ở cuối tia (trước đây tia thẳng rộng 7m)
    chargeSlow: 0.35,     // kẻ địch trong vệt báo lúc nạp: chậm 35% (50 -> 30 -> 35) ...
    chargeLock: true,     // ... và không lướt / nhảy / tốc biến được
    damage: 1200,         // 1400 -> 1200 (siêu buff x2.25 = 2700; thêm Thánh Vực = 3510)
    beamDuration: 0.5     // tia hiện trên màn hình bao lâu (chỉ gây sát thương 1 lần)
  },

  // ĐÁNH THƯỜNG (M1): đâm giáo - tầm dài hơn đấm, nhịp nhanh hơn
  M1: {
    reach: 5.5,
    interval: 0.45,
    damage: 170,
    finisherDamage: 255
  },

  // NỘI TẠI: HÀO QUANG - GIỮ chuột trái để tụ sáng (không đâm, không cần trúng ai),
  // giữ càng lâu người càng sáng. Đủ bậc tối đa thì chiêu C kế tiếp được siêu buff
  // sát thương (dùng hết hào quang). Đang tụ thì phải ĐỨNG YÊN, bị trúng đòn thì mất bậc.
  PASSIVE: {
    holdThreshold: 0.3,   // giữ chuột quá bao lâu thì chuyển từ đâm sang tụ sáng
    secondsPerLevel: 0.8, // giữ bao lâu thì lên 1 bậc (bậc 4 = 3.2s)
    maxLevel: 4,
    hitLossLevels: 1,     // đang tụ mà bị trúng đòn thì mất bao nhiêu bậc
    decayDelay: 4.0,      // thôi tụ bao lâu thì hào quang bắt đầu tắt
    decayPerSecond: 1,    // mỗi giây sau đó mất bao nhiêu bậc
    ultMultiplier: 2.25   // sát thương chiêu C khi đủ bậc 4 (1200 -> 2700; 2.5 -> 2 -> 2.25: người dùng thấy x2 yếu quá)
  }
};

// Chỉ số riêng của Bạo Quân: chạy nhanh gấp 1.5 lần, máu rất mỏng (đổi lấy bộ chiêu mạnh)
export const TYRANT_STATS = {
  maxHp: 2700,            // 2000 -> 2500 -> 2700: chịu thêm vài phát khi lao vào pháp sư bắn xa
  maxMana: 450,
  manaRegen: 18,
  walkSpeed: CHAMPION.walkSpeed * 1.5,
  sprintSpeed: CHAMPION.sprintSpeed * 1.5
};

// ========================================================
// TƯỚNG 4: THẠCH GIÁP HỘ VỆ - đỡ đòn bằng đá (ý tưởng của người dùng)
// ========================================================
export const GOLEM_SKILLS = {
  // CHIÊU 1: CÕNG CHẠY - tăng tốc. Cõng tướng đứng gần nhất trên lưng:
  // ưu tiên đồng đội; không có đồng đội thì BẮT CÓC luôn tướng địch (không làm gì được,
  // trụ & lính phe mình ưu tiên bắn nó). Hoá Đá khi đang cõng: quăng xuống rồi hoá đá cả hai.
  Z: {
    cooldown: 8.0,        // 10 -> 8
    manaCost: 50,
    duration: 3.0,
    speedBonus: 0.6,      // +60% tốc độ chạy
    carryRange: 7.0       // tướng (đồng đội hoặc địch) trong tầm này thì bị cõng (4.5 -> 7)
  },

  // CHIÊU 2: PHÁO THẠCH - lăn 3 viên đá hình quạt ra trước, lăn XUYÊN qua kẻ địch, hết đà thì
  // dừng lại thành TẢNG ĐÁ CHẮN ĐƯỜNG sau lưng đối thủ (ý người dùng: không cuộn về nữa;
  // chơi thử: dừng ngay khi trúng thì đá nằm cạnh đối thủ, họ vẫn chạy bình thường).
  // Trúng kẻ địch thì được dùng lại X thành VẬT: túm 1 kẻ địch phía trước quật ra sau lưng.
  X: {
    cooldown: 7.0,
    manaCost: 60,
    range: 14.0,          // quãng lăn ra (11 -> 14: chơi thử thấy hơi ngắn)
    speed: 24.0,          // tốc độ lăn
    spread: 0.35,         // (radian) góc lệch 2 viên ngoài so với viên giữa
    hitRadius: 1.2,       // bán kính viên đá khi lăn
    wallRadius: 1.8,      // dừng lại thì phình to thành tảng đá: 3 tảng ở hết tầm cách nhau ~5.4m -> khe ~1.8m < thân tướng 2.2m
    damage: 220,          // 160 -> 220; mỗi mục tiêu trúng tối đa 1 lần (dù 3 viên)
    wallDuration: 4.0,    // tảng đá đứng chắn bao lâu (chặn cả 2 phe, không chặn đạn)
    slapWindow: 3.0,      // trúng thì được Vật trong bao lâu
    slapRange: 6.5,       // tầm túm (hình quạt phía trước)
    slapAngle: 1.2,       // (radian) nửa góc quạt túm
    slapDamage: 350,      // Tát 260 -> Vật 350
    throwDistance: 5.0,   // quật ra sau lưng Hộ Vệ cách bao xa
    throwTime: 0.35,      // thời gian bay khi bị quật
    throwStun: 0.2        // choáng thêm sau khi tiếp đất
  },

  // CHIÊU CUỐI: HOÁ ĐÁ - hoá đá MỌI đơn vị trong vùng (kể cả bản thân) trong 3 giây.
  // Bị hoá đá thì không hành động được nhưng VẪN nhận sát thương (lính / trụ vẫn đánh vào).
  C: {
    cooldown: 8.0,        // 16 -> 8
    manaCost: 100,
    radius: 9.0,
    duration: 2.5,        // 3 -> 2.5: hồi chiêu còn 8s
    damage: 150           // sát thương nhẹ lên kẻ địch
  },

  // ĐÁNH THƯỜNG (M1): đấm đá - chậm nhưng đau
  M1: {
    reach: 4.8,
    interval: 0.8,
    damage: 230,
    finisherDamage: 360
  }
};

// Chỉ số riêng của Hộ Vệ: rất trâu, chạy chậm hơn tướng thường
export const GOLEM_STATS = {
  maxHp: 4500,            // 4200 -> 4500
  walkSpeed: CHAMPION.walkSpeed * 0.85,
  sprintSpeed: CHAMPION.sprintSpeed * 0.85
};

// ========================================================
// TƯỚNG 5: PHONG LINH TIỄN NỮ - xạ thủ (ý tưởng của người dùng)
// Hồi chiêu tối đa 8s (game nhịp nhanh).
// ========================================================
export const ARCHER_SKILLS = {
  // CHIÊU 1: PHONG TIỄN TRẬN - vùng gió tại chỗ; Tiễn Nữ đứng trong vùng thì bắn nhanh & đau hơn
  Z: {
    cooldown: 6.0,
    manaCost: 50,
    radius: 9.0,
    duration: 3.5,
    attackSpeedBonus: 0.4,  // +40% tốc đánh (giãn cách bắn chia 1.4)
    damageBonus: 0.2        // +20% sát thương
  },

  // CHIÊU 2: CÂU HỒN TIỄN - giật hết tên đang cắm trên kẻ địch trong tầm:
  // mỗi mũi kéo đối thủ về phía Tiễn Nữ + sát thương, xong thì làm chậm.
  // Không có tên cắm thì không dùng được.
  X: {
    cooldown: 4.0,
    manaCost: 40,
    range: 16.0,            // kẻ địch có tên cắm trong tầm này thì bị giật
    pullPerArrow: 1.5,      // mỗi mũi kéo bao nhiêu mét
    minDistance: 2.5,       // kéo không gần hơn khoảng này
    damagePerArrow: 150,    // 80 -> 150 (đủ 6 mũi = 900)
    slow: 0.4,              // làm chậm 40%
    slowDuration: 1.5
  },

  // CHIÊU CUỐI: LÙI BƯỚC TIỄN VŨ - tốc biến lùi về sau, mưa tên phủ vùng chữ nhật phía trước
  C: {
    cooldown: 8.0,
    manaCost: 90,
    blinkDistance: 7.0,
    rainOffset: 1.0,        // vùng mưa bắt đầu cách chỗ đứng (sau khi lùi) bao xa
    rainLength: 16.0,
    rainWidth: 10.0,
    waves: 3,
    firstWaveDelay: 0.3,
    waveInterval: 0.4,      // 3 đợt: 0.3s, 0.7s, 1.1s
    damagePerWave: 380,     // 260 -> 380 (đủ 3 đợt = 1140)
    arrowsPerWave: 1        // mỗi đợt trúng tướng thì cắm thêm tên
  },

  // ĐÁNH THƯỜNG (M1): bắn tên tầm xa, phát thứ 4 chí mạng
  M1: {
    range: 11.0,            // 12 -> 11 (trước đây bắn xa hơn lại đau hơn Pháp Sư). Pháp sư giờ bắn xa hơn (13 / 12.5m)
    speed: 46.0,
    hitRadius: 0.8,
    interval: 0.55,
    aimAssist: 0.45,
    damage: 230,            // 160 -> 230: xạ thủ phải có sát thương đánh thường cao nhất game
    finisherDamage: 345
  },

  // NỘI TẠI: TÊN CẮM - mỗi phát bắn trúng tướng cắm lại 1 mũi tên trên người
  PASSIVE: {
    maxArrows: 6,
    duration: 4.0           // không cắm thêm trong bấy lâu thì tên rơi hết
  }
};

// Chỉ số riêng của Tiễn Nữ: máu mỏng
export const ARCHER_STATS = {
  maxHp: 2200,            // 2400 -> 2200: bù cho tăng sát thương
  maxMana: 500,
  manaRegen: 18
};

// ========================================================
// TƯỚNG 6: HẤP HUYẾT MA QUÂN - ma cà rồng (ý tưởng của người dùng)
// Hồi chiêu tối đa 8s. Máu mỏng (1900), sống nhờ hút máu.
// ========================================================
export const VAMPIRE_SKILLS = {
  // CHIÊU 1: HUYẾT ẢNH PHỆ - tốc biến tới chỗ ngắm, có kẻ địch ở đó thì cắn:
  // gây sát thương & hồi cho bản thân đúng lượng máu đã cắn.
  // Đang Huyết Cuồng (sau X): cắn trúng thì gặm liền 2 lần.
  // Có mục tiêu bị Huyết Ấn (C) trong tầm thì tự khoá tốc biến vào nó.
  Z: {
    cooldown: 2.0,        // 5 -> 2 (người dùng); sau khi bật C thì được dùng liền 3 lần không hồi chiêu
    manaCost: 45,
    range: 10.5,          // tầm tốc biến (9 -> 10.5: người dùng muốn tầm to hơn một chút)
    biteRadius: 3.2,      // kẻ địch cách điểm tốc biến trong khoảng này thì bị cắn (2.8 -> 3.2)
    blinkOffset: 1.8,     // tốc biến tới đứng cách tâm mục tiêu bao xa (phía mình)
    damage: 350,          // mỗi lần gặm
    healRatio: 0.9,       // hồi 90% lượng máu thực sự cắn được (100 -> 90%, người dùng)
    frenzyBites: 2,       // số lần gặm khi đang Huyết Cuồng (3 -> 2: combo C-X-Z đủ 9 lần gặm quá mạnh)
    biteInterval: 0.3     // giãn cách giữa các lần gặm
  },

  // CHIÊU 2: NHIẾP HỒN HUYẾT ĐỒNG - mắt đỏ rực: sát thương + choáng kẻ địch quanh người,
  // rồi vào trạng thái HUYẾT CUỒNG: Z cắn trúng thì gặm 2 lần, X biến thành tốc biến (3 lần).
  X: {
    cooldown: 8.0,
    manaCost: 60,
    radius: 5.5,
    damage: 200,
    stun: 0.75,
    frenzyDuration: 5.0,  // Huyết Cuồng kéo dài bao lâu
    blinkCharges: 3,      // số lần tốc biến (X lần 2, 3, 4)
    blinkDistance: 6.0,
    blinkGap: 0.25        // nghỉ giữa 2 lần tốc biến
  },

  // CHIÊU CUỐI: HUYẾT ẤN TOẢ HỒN - đóng ấn máu lên 1 kẻ địch gần điểm ngắm:
  // bản thân gây thêm sát thương lên nó, nó bị khoá chiêu di chuyển một lúc,
  // Z tự khoá mục tiêu vào nó.
  C: {
    cooldown: 10.0,       // 8 -> 10 (người dùng: giảm sức mạnh)
    manaCost: 90,
    range: 14.0,          // tầm đóng ấn
    pickRadius: 4.0,      // kẻ địch cách điểm ngắm trong khoảng này thì nhận ấn
    duration: 4.0,        // ấn tồn tại bao lâu
    damageBonus: 0.15,    // +35% -> +15% sát thương lên mục tiêu mang ấn (người dùng, 27/11: bot Thường 63% -> 47%)
    lockDuration: 2.0,    // mục tiêu không lướt / nhảy / tốc biến được trong bấy lâu
    zCharges: 3,          // bật C xong: Z dùng liền 3 lần không hồi chiêu (trong thời gian ấn)
    zChargeGap: 0.3,      // nghỉ giữa 2 lần Z miễn hồi chiêu
    // Trong lúc chiêu C còn hiệu lực (người dùng): miễn mọi khống chế 4s + BẤT TỬ (máu không xuống dưới 1)
    immuneDuration: 4.0,
    undyingDuration: 2.0  // bất tử 4 -> 2s (người dùng: Khó thắng 100%, quá bá)
  },

  // ĐÁNH THƯỜNG (M1): cào móng vuốt
  M1: {
    reach: 4.5,
    interval: 0.45,
    damage: 180,
    finisherDamage: 270
  },

  // NỘI TẠI: HUYẾT KHÁT - mỗi lần gặm +1 tầng, mỗi tầng +7% sát thương (mọi đòn).
  // Không gặm thêm trong bấy lâu thì mất hết tầng.
  PASSIVE: {
    damagePerStack: 0.07,
    maxStacks: 6,         // tối đa +42%
    duration: 5.0
  }
};

// Chỉ số riêng của Ma Quân: máu mỏng, chạy hơi nhanh
export const VAMPIRE_STATS = {
  maxHp: 1700,            // 1900 -> 1700 (người dùng: giảm sức mạnh sau khi C có bất tử)
  maxMana: 1000,          // 500 -> 1000 (người dùng)
  manaRegen: 20,
  walkSpeed: CHAMPION.walkSpeed * 1.1,
  sprintSpeed: CHAMPION.sprintSpeed * 1.1
};

// ========================================================
// TƯỚNG 7: VẠN THÚ · NGỰ LINH PHÁP SƯ - gọi linh thú ra đánh (ý tưởng người dùng)
// Thú chỉ hiện ra trong lúc tung chiêu rồi tan (không đi theo, không có AI riêng).
// ========================================================
export const BEAST_SKILLS = {
  // CHIÊU 1: KIM BẰNG KÍCH - đại bàng lao thẳng từ sau lưng ra trước, quét diện rộng:
  // sát thương cao nhất bộ chiêu + TÊ LIỆT (vẫn đi lại / lướt được, nhưng không đánh thường & không dùng chiêu).
  Z: {
    cooldown: 7.0,
    manaCost: 60,
    range: 14.0,          // quãng bay
    speed: 30.0,
    hitRadius: 2.2,       // nửa bề rộng dải quét (rộng 4.4m; 1.6 -> 2.2: người dùng muốn đại bàng to hơn)
    damage: 420,          // 180 -> 420: người dùng muốn đại bàng đau hơn 2 chiêu còn lại
    paralyze: 1.2         // tê liệt bao lâu (người dùng: không choáng hẳn)
  },

  // CHIÊU 2: LANG NHA TÁP - sói lao từ sau lưng lên, táp kẻ địch phía trước rồi hất chúng văng ra
  // (người dùng chọn kiểu a: đẩy địch ra xa - pháp sư tự vệ khi bị áp sát)
  X: {
    cooldown: 7.0,
    manaCost: 60,
    range: 11.0,          // sói chạy bao xa tính từ người (9 -> 11: khớp tầm bắn 12.5m, bot thả diều vẫn thả sói được)
    startBehind: 2.5,     // sói xuất hiện sau lưng bao xa
    speed: 36.0,
    hitRadius: 1.4,
    damage: 320,          // 260 -> 320 (bot đấu bot: bản đầu chỉ thắng 4-6%)
    knockback: 26.0       // lực đẩy (vận tốc ban đầu, giảm dần) ~ văng ra 4-5m
  },

  // CHIÊU CUỐI: TAM ĐẦU LONG DIỄM - 3 đầu hydra (không thân) trồi lên sau lưng, phóng 3 tia
  // về phía trước rồi quét một đường từ TRÁI sang PHẢI. Mỗi tia trúng mỗi mục tiêu 1 lần.
  // Đang phóng thì đứng yên; bị khống chế thì tắt chiêu.
  C: {
    cooldown: 8.0,
    manaCost: 110,
    length: 19.0,         // chiều dài tia (16 -> 19: người dùng muốn tầm rộng hơn)
    sweepAngle: 2.3,      // tổng góc quét (radian, ~130°; trước 1.75 ~100°)
    windup: 0.45,         // đầu hydra trồi lên & vệt báo trên đất trước khi phóng
    sweepTime: 1.2,       // thời gian quét từ trái sang phải
    beamHalfWidth: 0.9,   // nửa bề rộng mỗi tia
    headSpread: 0.14,     // 3 tia lệch nhau bao nhiêu radian
    damage: 350           // mỗi tia (300 -> 350; trúng đủ 3 tia = 1050)
  },

  // ĐÁNH THƯỜNG (M1): phóng lông vũ tầm xa (ngắn hơn Tiễn Nữ 12m)
  M1: {
    range: 12.5,          // 10 -> 12.5 (người dùng: pháp sư mà tầm ngắn); đánh trụ vẫn chỉ tới TOWER.siegeReach
    speed: 32.0,
    hitRadius: 0.8,
    interval: 0.55,       // 0.6 -> 0.55, sát thương 170 -> 190: ngang Hư Thanh
    aimAssist: 0.45,
    damage: 190,
    finisherDamage: 285
  },

  // NỘI TẠI: THÚ HỒN - đòn đánh / chiêu trúng tướng địch thì +1 bậc (người càng đen),
  // đủ bậc 3: mọi sát thương x1.5. Không trúng ai một lúc thì mất hết bậc.
  PASSIVE: {
    maxStacks: 3,
    duration: 4.0,        // không trúng tướng địch trong bấy lâu thì mất hết bậc
    fullMultiplier: 1.5,  // bậc 3: x1.5 sát thương
    darkenPerStack: 0.22  // mỗi bậc người tối đi bao nhiêu
  }
};

// Chỉ số riêng: máu như Hư Thanh, nhiều năng lượng
export const BEAST_STATS = {
  maxHp: 2500,            // 2200 -> 2500 (ngang Hư Thanh; bản đầu bot chỉ thắng 4-6%)
  maxMana: 600,
  manaRegen: 22
};

// ========================================================
// TƯỚNG 8: VIÊM LONG QUYỀN SƯ (Hỏa Quyền) - đấu sĩ đấm lửa, thanh nhiệt (người dùng chọn, 27/11/2026)
// Nhiệt tăng khi đánh trúng; >= nửa thanh thì đòn đánh đốt cháy; đầy thanh thì QUÁ NHIỆT:
// sát thương x2 nhưng tự đốt máu. X xả nhiệt (an toàn), C đẩy thẳng lên quá nhiệt.
// ========================================================
export const FLAME_SKILLS = {
  // CHIÊU 1: HỎA LONG XUNG - lao tới đấm lửa
  Z: {
    cooldown: 6.0,
    manaCost: 50,
    range: 8.0,           // quãng lao
    dashTime: 0.2,
    hitRadius: 2.2,       // trúng kẻ địch ở cuối cú lao trong bán kính này
    damage: 380,          // 300 -> 380 (người dùng: chiêu yếu)
    knockback: 14.0,
    heat: 20
  },

  // CHIÊU 2: XẢ NHIỆT - nổ lửa quanh người, càng nhiều nhiệt càng đau, xả sạch nhiệt
  X: {
    cooldown: 7.0,
    manaCost: 50,
    radius: 5.5,
    damage: 250,          // gốc (200 -> 250)
    damagePerHeat: 5,     // + mỗi điểm nhiệt (4 -> 5; đầy 100 nhiệt: 250 + 500 = 750)
    slow: 0.3,
    slowDuration: 1.5
  },

  // CHIÊU CUỐI: VIÊM LONG QUYỀN - rồng lửa bay thẳng, đốt cháy, đẩy nhiệt lên đầy -> quá nhiệt ngay
  C: {
    cooldown: 8.0,
    manaCost: 100,
    length: 14.0,
    width: 3.2,
    speed: 32.0,
    damage: 450,          // C bật quá nhiệt trước khi rồng trúng -> thực tế x2 = 900
    burnSeconds: 3.0
  },

  // ĐÁNH THƯỜNG (M1): đấm lửa
  M1: {
    reach: 4.5,
    interval: 0.48,
    damage: 190,
    finisherDamage: 285
  },

  // NỘI TẠI: NHIỆT HUYẾT
  PASSIVE: {
    maxHeat: 100,
    heatPerHit: 12,         // đánh thường trúng tướng / lính
    heatPerSkill: 20,       // chiêu trúng
    burnAt: 50,             // từ mức nhiệt này đòn đánh thường đốt cháy
    burnDps: 60,            // đốt cháy: sát thương mỗi giây (40 -> 60)
    burnSeconds: 2.0,
    decayDelay: 3.0,        // không đánh trúng ai bấy lâu thì nhiệt nguội dần
    decayPerSecond: 12,
    overheatSeconds: 5.0,   // quá nhiệt kéo dài
    overheatMultiplier: 2.0,
    overheatSelfBurn: 0.01, // mỗi giây tự mất 1% máu tối đa khi quá nhiệt (3 -> 1%: người dùng thấy mất máu quá nhiều; không chết vì nó)
    cooldownSeconds: 3.0    // hết quá nhiệt: nguội 3s, không tăng nhiệt
  }
};

// Chỉ số riêng: trâu vừa (đấu sĩ), chạy hơi nhanh
export const FLAME_STATS = {
  maxHp: 2800,
  maxMana: 450,
  manaRegen: 18,
  walkSpeed: CHAMPION.walkSpeed * 1.05,
  sprintSpeed: CHAMPION.sprintSpeed * 1.05
};

// ========================================================
// TƯỚNG 9: BĂNG TÂM · HÀN THỦY Y NỮ - hỗ trợ nước & băng (người dùng chọn ý tưởng #2, 27/11/2026)
// Hỗ trợ đi đường 1v1 được: vùng băng làm chậm, hoa sen đóng băng, sóng ép 2 phía; nội tại hồi máu.
// ========================================================
export const FROST_SKILLS = {
  // CHIÊU 1: BĂNG PHONG VẠN LÝ - đóng băng một vùng CỰC LỚN tại điểm chọn, kẻ địch trong vùng hơi chậm
  Z: {
    cooldown: 8.0,
    manaCost: 60,
    range: 12.0,          // tầm đặt tâm vùng
    radius: 12.0,         // bán kính vùng băng (rất lớn)
    duration: 4.0,
    slow: 0.25            // "hơi chậm" (người dùng)
  },

  // CHIÊU 2: BĂNG LIÊN - hoa sen băng nở dưới chân, sau delay giây thì đóng băng mọi kẻ địch trong vùng.
  // Người dùng: vùng phải to mới nhốt được -> bán kính 4.5m (chạy chậm trong vùng băng Z thì khó thoát kịp)
  X: {
    cooldown: 7.0,
    manaCost: 60,
    range: 12.0,
    radius: 4.5,
    delay: 0.6,           // hoa nở bao lâu thì đóng băng (né được nếu chạy kịp)
    damage: 500,          // 250 -> 500 (bot đấu bot: bản đầu thua 0-15, sát thương quá thấp để đi đường 1v1)
    freeze: 1.0           // đóng băng = choáng
  },

  // CHIÊU CUỐI: SONG TRIỀU HỢP BÍCH - 2 bức tường sóng hiện 2 bên điểm chọn (trái / phải so với hướng ngắm),
  // cùng ép vào giữa, cuốn kẻ địch về tâm; 2 sóng đập vào nhau: sát thương + choáng.
  // Đồng đội (và bản thân) bị sóng đi qua được hồi máu.
  C: {
    cooldown: 8.0,
    manaCost: 100,
    range: 14.0,          // tầm đặt điểm hợp sóng
    sideDistance: 8.0,    // mỗi sóng xuất phát cách đường giữa bao xa
    wallLength: 10.0,     // chiều dài mỗi bức tường sóng (dọc theo hướng ngắm)
    travelTime: 0.5,      // thời gian 2 sóng ép vào tới giữa
    crushHalfWidth: 2.0,  // lúc 2 sóng đập nhau: trúng kẻ địch cách đường giữa trong khoảng này
    damage: 1100,         // 600 -> 1100 (như trên)
    stun: 1.0,
    allyHeal: 300
  },

  // ĐÁNH THƯỜNG (M1): bắn giọt nước tầm xa
  M1: {
    range: 12.0,          // 10 -> 12: tầm 10m bị tướng cận chiến áp sát quá dễ
    speed: 30.0,
    hitRadius: 0.8,
    interval: 0.6,
    aimAssist: 0.45,
    damage: 210,          // 160 -> 210
    finisherDamage: 315
  },

  // NỘI TẠI: THỦY TỨC - đánh thường trúng tướng địch tích 1 giọt nước; đủ dropsNeeded giọt thì phát bắn kế tiếp
  // là giọt nước lớn: trúng thì hồi heal máu cho bản thân, hoặc đồng đội ít máu nhất (tỉ lệ) trong allyRange
  PASSIVE: {
    dropsNeeded: 3,
    heal: 300,            // 150 -> 300
    allyRange: 8.0
  }
};

// Chỉ số riêng: trâu như đấu sĩ (hỗ trợ không có chiêu thoát thân), nhiều năng lượng
export const FROST_STATS = {
  maxHp: 3000,            // 2400 -> 3000: không có chiêu thoát thân, bị áp sát là mất 2000 máu trong 1s
  maxMana: 550,
  manaRegen: 22
};

// ========================================================
// TƯỚNG 10: ẢNH SÁT · NGUYỆT ẢNH PHI TIÊU - xạ thủ phi tiêu, 2 dạng trăng (ý tưởng của người dùng, 27/11/2026)
// C đổi dạng (người dùng): TRĂNG KHUẤT (bóng tối) sát thương x1.5 · TRĂNG TRÒN (ánh sáng) sát thương x1.0 + chạy nhanh.
// Mỗi dạng đổi luôn cách các chiêu hoạt động (bảng người dùng chọn). Số liệu dưới đây là gốc (x1.0), dạng tối tự nhân.
// ========================================================
export const SHADOW_SKILLS = {
  // 2 DẠNG TRĂNG (C đổi qua lại, giữ nguyên dạng khi chết / hồi sinh). Bắt đầu trận ở Trăng Khuất.
  MOON: {
    darkDamage: 1.5,        // Trăng Khuất: mọi sát thương x1.5 (người dùng)
    fullDamage: 1.0,        // Trăng Tròn: x1.0 (người dùng)
    fullSpeedBonus: 0.2     // Trăng Tròn: +20% tốc chạy
  },

  // CHIÊU 1: ẢNH BỘ TÁN TIÊU - tốc biến lên trước rồi bung phi tiêu hình quạt lớn từ chỗ đứng mới
  Z: {
    cooldown: 7.0,
    manaCost: 60,
    blinkDark: 5.0,         // Trăng Khuất: tốc biến ngắn, quạt to
    blinkFull: 7.5,         // Trăng Tròn: tốc biến xa hơn, quạt nhỏ hơn
    fanLengthDark: 14.0,    // 9 -> 14 (người dùng: tầm nhỏ quá)
    fanLengthFull: 11.0,    // 7 -> 11
    fanAngleDark: Math.PI * 0.7,  // 126°
    fanAngleFull: Math.PI * 0.5,  // 90°
    // Phi LIÊN TỤC từng loạt (người dùng: không phải 1 phát hết). Mỗi phi tiêu bay thật, xuyên qua mục tiêu;
    // mỗi loạt trúng 1 mục tiêu tối đa 1 lần.
    waves: 5,
    waveInterval: 0.15,
    perWaveDark: 9,         // số phi tiêu mỗi loạt
    perWaveFull: 7,
    bladeSpeed: 38.0,
    hitRadius: 0.7,
    damagePerWave: 130     // 110 -> 130 (người dùng: to hơn một tí). Đủ 5 loạt = 650 (Trăng Khuất 975)
  },

  // CHIÊU 2: NGUYỆT LUÂN TOÀN TIÊU - lướt tiến ngắn rồi xoay vòng phi tiêu quanh người
  X: {
    cooldown: 5.0,
    manaCost: 45,
    dashDistance: 3.5,      // ngắn hơn tốc biến Z (người dùng)
    radius: 8.0,            // 5 -> 8 (người dùng: tầm nhỏ quá)
    // Xoay vòng phi LIÊN TỤC: mỗi vòng perWave phi tiêu toả đều quanh người, vòng sau lệch góc.
    waves: 4,
    waveInterval: 0.2,
    perWave: 10,
    bladeSpeed: 34.0,
    hitRadius: 0.7,
    damagePerWave: 120,    // 100 -> 120 (người dùng: to hơn một tí). Đủ 4 vòng = 480 (Trăng Khuất 720)
    slow: 0.35,             // chỉ Trăng Tròn: làm chậm
    slowDuration: 1.5
  },

  // CHIÊU CUỐI: NGUYỆT BIẾN - đổi dạng trăng (nổ một vòng ánh trăng quanh người cho đẹp, không sát thương)
  C: {
    cooldown: 3.0,          // không cho đổi liên tục
    manaCost: 0,
    flashRadius: 4.0
  },

  // ĐÁNH THƯỜNG (M1): phi phi tiêu. Trăng Khuất bay chậm + cắm Ảnh Ấn; Trăng Tròn bay nhanh + xuyên lính
  M1: {
    range: 11.0,            // 10.5 -> 11 (bằng Phong Linh): tướng tầm xa khác bắn 12-13m, đứng ngoài tầm hoài
    speedDark: 40.0,        // 30 -> 40: bot đấu bot 0/90 - tiêu chậm quá, đối thủ chạy thả diều là trượt
    speedFull: 56.0,
    hitRadius: 0.8,
    interval: 0.55,
    aimAssist: 0.45,
    damage: 150,            // Trăng Khuất: 225 (Phong Linh 230). 140 -> 150 (người dùng: to hơn một tí)
    finisherDamage: 225
  },

  // NỘI TẠI: ẢNH ẤN (chỉ Trăng Khuất) - phi tiêu trúng tướng cắm 1 ấn bóng; đủ 3 ấn thì nổ thêm sát thương
  PASSIVE: {
    marksNeeded: 3,
    burstDamage: 160,       // Trăng Khuất: 240
    duration: 4.0           // không cắm thêm trong bấy lâu thì ấn tan
  }
};

// Chỉ số riêng. Bản đầu máu 2100 (mỏng hơn Phong Linh): bot đấu bot 0 thắng / 90 trận - chết ~8 mạng/trận
// dù gây sát thương ngang tướng khác (cả 2 chiêu đều lướt TỚI, không có chiêu lùi như Phong Linh) -> 2700.
export const SHADOW_STATS = {
  maxHp: 2700,
  maxMana: 500,
  manaRegen: 18
};

// ========================================================
// TƯỚNG 11: HẮC GIÔNG · MẶC TRIỀU HUYẾT NHÃN - kỳ giông (axolotl) đen mắt đỏ (ý tưởng & chiêu 1 của người dùng, 29/11/2026)
// Người dùng chọn: Z lặn lâu hơn / chậm hơn (2s, x2.5) · X "lao lên xoáy vòng vòng lớn" · nội tại tái sinh khi lặn.
// 29/11 làm lại (người dùng: "đánh không đau, đồ hoạ chiêu hơi xấu, chưa có combo") -> hướng HOÁ HUYẾT LONG:
// đánh nhau tích NỘ, đầy nộ thì C biến thành rồng kỳ giông khổng lồ 6s, Z / X đổi thành chiêu rồng (Long Độn / Long Vĩ).
// ========================================================
export const AXOLOTL_SKILLS = {
  // CHIÊU 1: LẶN MỰC - chìm xuống đất: không bị chọn làm mục tiêu / không nhận sát thương, chạy nhanh,
  // để lại vệt mực (kẻ địch đứng trong bị chậm); hết giờ trồi lên tạo gợn sóng đỏ gây sát thương + hất nhẹ
  Z: {
    cooldown: 6.0,          // 7 -> 6 (người dùng: yếu)
    manaCost: 50,
    duration: 2.0,          // thời gian lặn (người dùng: lặn lâu hơn, chậm hơn)
    speedMultiplier: 2.5,   // tốc chạy khi lặn
    inkInterval: 0.12,      // mỗi bấy lâu nhả 1 vũng mực
    inkRadius: 1.8,
    inkDuration: 3.0,
    inkSlow: 0.3,           // kẻ địch đứng trong mực chậm 30%
    surfaceRadius: 4.0,     // gợn sóng đỏ khi trồi lên
    surfaceDamage: 480,     // 250 -> 320 -> 380 -> 480 (người dùng 01/12: dạng thường múa cả bộ chưa tới 1/3 máu địch)
    surfaceKnockup: 9.0,
    surfaceStun: 0.6        // 0.4 -> 0.6: đủ lâu để nối X / C
  },

  // CHIÊU 2: XOÁY VĨ HUYẾT LUÂN - lao lên rồi xoáy vòng vòng lớn (vẫn đi lại được khi xoáy).
  // Đang lặn mà dùng X thì trồi lên ngay (có gợn sóng của Z) rồi lao lên xoáy.
  X: {
    cooldown: 6.0,
    manaCost: 50,
    dashDistance: 7.0,
    dashTime: 0.22,
    radius: 5.0,            // vòng xoáy lớn
    spinTime: 1.2,
    ticks: 3,               // số nhịp sát thương trong lúc xoáy
    damagePerTick: 250,     // 140 -> 180 -> 200 -> 250 (3 nhịp = 750)
    tickSlow: 0.35,         // mỗi nhịp xoáy làm chậm 35% trong 0.5s -> khó chạy khỏi vòng
    tickSlowDuration: 0.5,
    spinSpeedFactor: 0.75   // vừa xoáy vừa đi, tốc chạy x0.75
  },

  // CHIÊU CUỐI: HOÁ HUYẾT LONG - cần ĐẦY NỘ. Gầm lên (sát thương + hất văng quanh người), hoá rồng kỳ giông khổng lồ:
  // to gấp đôi, hồi máu, giảm sát thương nhận, đánh thường xa & đau hơn, Z / X thành chiêu rồng hồi nhanh.
  C: {
    cooldown: 8.0,
    manaCost: 0,
    rageNeeded: 100,
    duration: 8.0,          // 6 -> 5 -> 8 (người dùng: tăng thời gian rồng)
    scale: 1.75,            // to gấp ~2
    hitRadius: 1.9,         // to hơn -> dễ bị đánh trúng hơn (công bằng)
    roarRadius: 6.0,
    roarDamage: 450,        // 300 -> 450: cú gầm hoá rồng là phát dồn sát thương
    roarKnockback: 16.0,
    heal: 0.1,              // hồi 10% máu tối đa khi hoá rồng (25 -> 15 -> 10: bù rồng 8s)
    damageTaken: 0.9,       // dạng rồng nhận 90% sát thương (0.75 -> 0.9: bù rồng 8s)
    damageBonus: 1.0        // dạng rồng: không nhân thêm (chiêu rồng đã đau sẵn)
  },

  // NỘ (thanh ở góc ô C): đánh nhau tích nộ, đầy thì dùng được C
  RAGE: {
    max: 100,
    perBasic: 5,            // đánh thường trúng tướng (8 -> 6 -> 5: dạng thường đã đau hơn, rồng đến muộn hơn chút)
    perSkillHit: 12,        // chiêu trúng tướng (mỗi lần trúng) (20 -> 15 -> 12)
    perHitTaken: 3,         // bị tướng địch đánh trúng (4 -> 3)
    minionFactor: 0.25,     // đánh lính được 1/4 (hình nhân luyện tập tính như tướng)
    decayDelay: 8.0,        // không đánh nhau bấy lâu thì nộ tụt dần (4 -> 8: người dùng thấy hết nộ nhanh; X hồi 6s > 4s nên chờ chiêu là tụt)
    decayPerSecond: 4       // 8 -> 4
  },

  // DẠNG RỒNG - Z: LONG ĐỘN - lặn ngầm lao thẳng, xé đất trồi lên dọc đường: mọi kẻ địch trên đường bị hất tung
  DRAGON_Z: {
    cooldown: 3.0,
    manaCost: 25,
    distance: 12.0,
    travelTime: 0.35,
    width: 3.2,
    damage: 340,            // 380 -> 340: bù dạng thường mạnh lên
    knockup: 13.0,
    stun: 0.7
  },

  // DẠNG RỒNG - X: LONG VĨ - quật đuôi một vòng lớn: sát thương + đẩy văng + làm chậm
  DRAGON_X: {
    cooldown: 3.0,
    manaCost: 25,
    radius: 8.0,
    sweepTime: 0.3,
    damage: 400,            // 450 -> 400: bù dạng thường mạnh lên
    knockback: 18.0,
    slow: 0.4,
    slowDuration: 1.5
  },

  // DẠNG RỒNG - đánh thường: vồ cắn tầm xa hơn
  DRAGON_M1: {
    reach: 5.8,
    interval: 0.55,
    damage: 240,
    finisherDamage: 360
  },

  // ĐÁNH THƯỜNG (M1): quật đuôi / táp
  M1: {
    reach: 4.3,
    interval: 0.5,
    damage: 215,            // 180 -> 200 -> 215
    finisherDamage: 320
  },

  // NỘI TẠI: TÁI SINH - đang lặn hoặc đứng trên vệt mực của mình thì hồi máu
  PASSIVE: {
    regenPerSecond: 0.02    // 3% -> 2%: sim chết ít nhất game mà sát thương thấp nhất -> bớt trâu, dồn vào sát thương
  }
};

// Chỉ số riêng: đấu sĩ cơ động, máu vừa (bù lại hồi máu khi lặn)
export const AXOLOTL_STATS = {
  maxHp: 3000,            // 2700 -> 2900 -> 3000 (người dùng: yếu)
  maxMana: 450,
  manaRegen: 18
};

// ========================================================
// TƯỚNG 12: CAMPA · NGÂN CHUNG THÁNH NỮ - hỗ trợ hào quang: hồi máu + tăng giáp (người dùng chọn hướng #2, 05/12/2026)
// 1v1 không có đồng đội -> mọi buff đều tính cả bản thân; Z / X / C có sát thương / đẩy lùi để đi đường được.
// Giáp từ buff cộng dồn nhưng có trần (ARMOR_BUFF.cap), cộng cả giáp từ đồ thì tối đa ARMOR_BUFF.totalCap.
// ========================================================
export const ARMOR_BUFF = {
  cap: 0.4,               // tổng giáp từ buff (nội tại + X + C) tối đa 40%
  totalCap: 0.6           // giáp từ buff + giáp từ đồ tối đa 60%
};

export const BELL_SKILLS = {
  // CHIÊU 1: NGÂN CHUÔNG CHẤN - sóng âm hình cung bay thẳng theo hướng ngắm: kẻ địch trúng mất máu + chậm,
  // đồng đội bị sóng đi qua được hồi máu; bản thân luôn được hồi khi rung chuông
  Z: {
    cooldown: 6.0,
    manaCost: 60,
    range: 12.0,          // sóng bay xa bao nhiêu
    speed: 30.0,
    widthStart: 1.6,      // nửa bề rộng sóng lúc mới phát
    widthEnd: 3.6,        // nửa bề rộng sóng ở cuối tầm (sóng loe ra)
    damage: 480,          // 380 -> 480 (sim bản đầu thắng 10%: ép đối thủ còn ít máu mà không kết liễu được)
    slow: 0.3,
    slowDuration: 1.5,
    heal: 260             // hồi cho bản thân + mỗi đồng đội sóng đi qua (220 -> 260)
  },

  // CHIÊU 2: HỘ THỂ KIM CHUNG - chuông vàng úp xuống bản thân hoặc đồng đội gần điểm ngắm nhất:
  // +armor giáp trong duration giây, giải khống chế; chuông chạm đất đẩy lùi + sát thương kẻ địch sát cạnh
  X: {
    cooldown: 7.0,
    manaCost: 70,
    range: 10.0,          // tầm chọn đồng đội (tính từ bản thân)
    pickRadius: 4.0,      // đồng đội cách điểm ngắm trong khoảng này mới được chọn (không có ai: úp lên bản thân)
    armor: 0.3,
    duration: 2.5,
    ringRadius: 3.5,      // chuông chạm đất: kẻ địch trong bán kính này quanh người được úp chuông
    ringDamage: 260,      // 200 -> 260
    knockback: 14.0,
    ringSlow: 0.4,        // kẻ địch bị chuông đẩy lùi còn bị chậm (cắt đà áp sát của tướng cận chiến)
    ringSlowDuration: 1.5
  },

  // CHIÊU CUỐI: THÁNH CA VẠN HƯỞNG - vùng thánh ca tại điểm chọn: phe mình trong vùng hồi máu + tăng giáp,
  // kẻ địch trong vùng chậm + mất máu theo nhịp; lúc vùng hiện ra nổ 1 tiếng chuông gây sát thương
  C: {
    cooldown: 8.0,
    manaCost: 100,
    range: 10.0,
    radius: 6.0,
    duration: 4.0,
    burstDamage: 450,     // tiếng chuông lúc vùng hiện ra (300 -> 450)
    tick: 0.5,            // mỗi nhịp bao nhiêu giây
    healPerTick: 0.02,    // phe mình: hồi 2% máu tối đa mỗi nhịp (8 nhịp = 16%)
    damagePerTick: 100,   // kẻ địch: mất máu mỗi nhịp (60 -> 100; 8 nhịp = 800)
    armor: 0.2,
    slow: 0.35            // 0.25 -> 0.35: giữ tướng cận chiến trong vùng
  },

  // ĐÁNH THƯỜNG (M1): bắn nốt nhạc tầm xa, đòn thứ 4 là nốt to đau hơn
  M1: {
    range: 11.0,
    speed: 28.0,
    hitRadius: 0.8,
    interval: 0.6,
    aimAssist: 0.45,
    damage: 215,          // 200 -> 215
    finisherDamage: 320
  },

  // NỘI TẠI: THÁNH ÂM HỘ THỂ - hào quang quanh người: bản thân và đồng đội trong radius m được +armor giáp
  PASSIVE: {
    radius: 7.0,
    armor: 0.08           // 0.06 -> 0.08
  }
};

// Chỉ số riêng: hỗ trợ không có chiêu thoát thân -> máu khá (như Băng Tâm), nhiều năng lượng
export const BELL_STATS = {
  maxHp: 3000,            // 2900 -> 3000
  maxMana: 520,
  manaRegen: 22
};

// ========================================================
// TƯỚNG 13: KIRRA · LIỆP QUỶ SƯ - đấu sĩ săn đuổi, roi xích ngọc lục bảo + yêu thú đêm Nue luôn đi cạnh
// (quà thắng trận cuối Đại Tiệc Thiên Tài, 11/12/2026; thiết kế: docs/su-kien-dai-tiec-nam-thien-tai.md mục 3b)
// 12/12 (người dùng): báo đen Sable -> Nue (yêu quái Nhật, đen tuyền, vòng gai quanh cổ, đuôi rắn), to 1.6 lần.
// Dấu Săn là trục bộ chiêu: đòn trúng để dấu, đủ dấu thì Nue tự vồ; C cho dấu x2 rồi kết bằng cú vồ diện rộng.
// ========================================================
export const HUNTER_SKILLS = {
  // CHIÊU 1: VỒ MỒI - Nue lao theo hướng ngắm, trúng kẻ địch đầu tiên: sát thương + ghìm chân (đứng yên,
  // vẫn ra đòn được). Trúng tướng thì trong recastWindow giây bấm Z lần nữa: Kirra quăng roi kéo mình tới nó.
  Z: {
    cooldown: 4.5,         // 6 -> 4.5 (bản đầu bot đấu bot chỉ thắng 6%: chiêu quá thưa so với Đấu Sĩ 3s)
    manaCost: 60,
    range: 10.0,           // 9 -> 10
    speed: 32.0,
    hitRadius: 1.4,       // 1.1 -> 1.4: trượt Z là mất cả Xích Kéo
    damage: 380,           // 260 -> 380
    root: 1.0,            // ghìm chân (giây)
    recastWindow: 3.0,
    recastRange: 13.0,    // mục tiêu chạy xa hơn chừng này thì roi không với tới
    pullSpeed: 38.0,
    pullStop: 1.8,        // dừng cách mục tiêu
    pullDamage: 200       // 120 -> 200
  },

  // CHIÊU 2: GIẬT MẶT NẠ - roi xích thẳng quét trọn 1 vòng quanh Kirra: sát thương; kẻ trúng trong maskBreak giây
  // không nhận được hiệu ứng có lợi MỚI (miễn khống chế, bất tử, tăng tốc, giáp, giải khống chế). Hiệu ứng đang có thì giữ nguyên.
  // 12/12 (người dùng): quạt 6.5m / 75° quá ngắn -> roi thẳng dài quét 360° cực nhanh.
  X: {
    cooldown: 4.5,         // 7 -> 4.5
    manaCost: 70,
    length: 11.0,          // tầm roi = bán kính vòng quét (6.5 -> 11)
    sweepTime: 0.18,       // thời gian quét hết 1 vòng (giây)
    damage: 420,           // 300 -> 420
    maskBreak: 1.5
  },

  // CHIÊU CUỐI: CUỘC SĂN ĐÊM - vòng săn bán kính radius quanh chỗ tung trong duration giây: kẻ địch trong vòng bị lộ,
  // Kirra (+ Nue) nhanh hơn speedBonus, Nue to thêm growth, mỗi đòn trúng để marksPerHit dấu (Nue vẫn tự vồ khi đủ dấu).
  // Hết giờ Nue vồ cả vùng hình loa trước mặt (như Thiên Vương Phán Quyết): leapDamage cố định + trói chân leapRoot,
  // không cần dấu. Vùng loa hiện báo trước leapWarn giây, hướng về tướng địch gần nhất.
  // 12/12 (người dùng): bản cũ ôm dấu chờ gầm nên bật C còn mất sát thương so với không bật -> làm lại như trên.
  C: {
    cooldown: 8.0,
    manaCost: 100,
    radius: 20.4,         // 12 -> 24 -> 20.4 (người dùng: 1.7 lần bản đầu)
    duration: 4.0,
    speedBonus: 0.3,
    marksPerHit: 2,
    growth: 0.25,         // Nue to thêm 25% trong vòng săn
    leapLength: 24.0,     // vùng vồ cuối hình loa: dài, hẹp ở Kirra, toả rộng ra xa
    leapWidthNear: 4.0,
    leapWidthFar: 16.0,
    leapWarn: 0.6,
    leapDamage: 500,      // cố định, không phụ thuộc dấu (người dùng: chiêu hồi lâu)
    leapRoot: 1.0         // trói chân (đứng yên, vẫn ra đòn được)
  },

  // ĐÁNH THƯỜNG (M1): ROI XÍCH - quất tầm trung, trúng kẻ địch đầu tiên trên đường roi; đòn thứ 4 đau hơn
  M1: {
    range: 7.0,
    width: 1.0,           // nửa bề rộng đường roi
    interval: 0.55,       // 0.75 -> 0.55 (DPS roi 247 thấp nhất nhóm đánh gần, Đấu Sĩ 420)
    aimAssist: 0.4,
    damage: 210,          // 185 -> 210
    finisherDamage: 315
  },

  // NỘI TẠI: DẤU SĂN - đòn trúng tướng địch để 1 dấu (giữ markDuration giây, trúng tiếp thì làm mới).
  // Đủ marksToPounce dấu: Nue tự vồ (sát thương + chậm), tiêu hết dấu. Kẻ mang dấu bị lộ vị trí, kể cả trong bụi.
  PASSIVE: {
    markDuration: 5.0,
    marksToPounce: 3,
    pounceDamage: 300,    // 240 -> 300
    pounceSlow: 0.35,
    pounceSlowDuration: 1.5,
    vsNoxa: 0.15          // gây thêm 15% sát thương lên Noxa (thân xác của quỷ Vocalt)
  }
};

// Chỉ số riêng (thiết kế: máu 2800, năng lượng 450, tốc chạy thường)
export const HUNTER_STATS = {
  maxHp: 3600,          // 2800 -> 3600: đấu sĩ không có chiêu thoát, phải lao vào chịu đòn
  maxMana: 450,
  manaRegen: 20
};

// ========================================================
// VÀNG & TRANG BỊ (người dùng, 26/11/2026): đánh lính / hạ tướng kiếm vàng, mua đồ Ở BẤT CỨ ĐÂU.
// Không bắt đánh đòn cuối: lính chết gần mình là có vàng; ai ra đòn cuối được thêm một ít.
// Mua trùng món được (người dùng), tối đa 4 ô. Bán lại được 60% giá.
// ========================================================
export const GOLD = {
  start: 300,             // vàng đầu trận
  perSecond: 3,           // vàng tự tăng mỗi giây (người bị ép vẫn mua được đồ)
  minion: { melee: 22, ranged: 16 },
  shareRange: 14,         // lính chết cách tướng địch trong khoảng này thì tướng đó có vàng
  lastHit: 8,             // thêm cho người ra đòn cuối
  kill: 150,              // hạ tướng địch
  streakBounty: 40,       // tướng đang chuỗi hạ liên tiếp: mỗi mạng chuỗi +40 cho người hạ được nó
  maxStreakBounty: 4,
  assistRange: 20,        // tướng bị trụ / lính / suối kết liễu: tướng địch trong khoảng này vẫn nhận vàng hạ gục
  assist: 60,             // 2v2: đồng đội của người hạ đứng trong assistRange nhận vàng hỗ trợ
  tower: 200,             // phá trụ: mọi tướng phe phá được
  sellRatio: 0.6,
  maxItems: 4
};

// 35 món, mua trùng được (người dùng). Chỉ số: xem economy.js (damage, crit, thorns, ...).
// 27/11/2026: người dùng thấy lên đồ mạnh quá -> giảm ~20% các món mạnh + giới hạn từng chỉ số (BONUS_CAPS).
// cat: 'atk' tấn công · 'def' phòng thủ · 'magic' phép · 'util' khác. Giá chia 3 mức: rẻ ~300-450, vừa ~500-850, đắt ~1100-1300.
// GHÉP ĐỒ (người dùng, 27/11/2026): `from` = nguyên liệu. Món rẻ là nguyên liệu (món nào cũng ghép được thành món lớn
// -> không món nào thừa). Mua món lớn khi đang có nguyên liệu: nguyên liệu biến mất, chỉ trả phần còn thiếu
// (giá - giá nguyên liệu), đỡ tốn ô. Giá món = tổng nguyên liệu + phí ghép; chỉ số không tụt so với nguyên liệu (ghép luôn có lợi).
export const ITEMS = [
  // --- RẺ ---
  { id: 'dagger', cat: 'atk', name: 'Đoản Đao', icon: '🔪', price: 350, stats: { damage: 0.04 }, desc: '+4% sát thương' },
  { id: 'gloves', cat: 'atk', name: 'Thiết Thủ Sáo', icon: '🧤', price: 400, stats: { attackSpeed: 0.1 }, desc: '+10% tốc đánh' },
  { id: 'lens', cat: 'atk', name: 'Ưng Nhãn Kính', icon: '🔍', price: 450, stats: { crit: 0.1 }, desc: '+10% tỉ lệ chí mạng (đánh thường)' },
  { id: 'cloth', cat: 'def', name: 'Bố Y', icon: '👕', price: 300, stats: { hp: 180 }, desc: '+180 máu' },
  { id: 'thornvest', cat: 'def', name: 'Gai Giáp', icon: '🌵', price: 450, stats: { thorns: 0.06, hp: 100 }, desc: 'Phản 6% sát thương nhận vào, +100 máu' },
  { id: 'crystal', cat: 'def', name: 'Hồi Xuân Thạch', icon: '💎', price: 350, stats: { hpRegen: 6 }, desc: '+6 hồi máu/giây' },
  { id: 'amulet', cat: 'def', name: 'Hộ Thân Phù', icon: '🧿', price: 400, stats: { tenacity: 0.12 }, desc: 'Bị khống chế ngắn hơn 12%' },
  { id: 'ring', cat: 'magic', name: 'Linh Giới', icon: '💍', price: 300, stats: { mana: 120, manaRegen: 3 }, desc: '+120 năng lượng, +3 hồi năng lượng/giây' },
  { id: 'charm', cat: 'magic', name: 'Phù Chú', icon: '🧾', price: 400, stats: { skillDamage: 0.05 }, desc: '+5% sát thương chiêu' },
  { id: 'shoes', cat: 'util', name: 'Thảo Hài', icon: '🥿', price: 300, stats: { speed: 0.06 }, desc: '+6% tốc chạy' },
  { id: 'coin', cat: 'util', name: 'Chiêu Tài Phù', icon: '🪙', price: 400, stats: { goldPerSec: 1 }, desc: '+1 vàng/giây' },
  // --- VỪA ---
  { id: 'sword', cat: 'atk', from: ['dagger', 'dagger'], name: 'Phá Quân Kiếm', icon: '🗡️', price: 750, stats: { damage: 0.1 }, desc: '+10% sát thương' },
  { id: 'bow', cat: 'atk', from: ['gloves', 'dagger'], name: 'Liên Châu Cung', icon: '🏹', price: 800, stats: { attackSpeed: 0.15, basicDamage: 0.04 }, desc: '+15% tốc đánh, +4% sát thương đánh thường' },
  { id: 'scythe', cat: 'atk', from: ['lens', 'dagger'], name: 'Đoạt Mệnh Liêm', icon: '🌙', price: 850, stats: { crit: 0.15, critDamage: 0.2 }, desc: '+15% chí mạng, chí mạng đau hơn 20%' },
  { id: 'spear', cat: 'atk', from: ['dagger', 'charm'], name: 'Xuyên Giáp Thương', icon: '🔱', price: 850, stats: { pen: 0.2, damage: 0.03 }, desc: 'Bỏ qua 20% giáp đối thủ, +3% sát thương' },
  { id: 'axe', cat: 'atk', from: ['dagger'], name: 'Phạt Mộc Phủ', icon: '🪓', price: 650, stats: { minionDamage: 0.4, damage: 0.04 }, desc: '+40% sát thương lên lính, +4% sát thương' },
  { id: 'bloodgem', cat: 'atk', from: ['dagger', 'crystal'], name: 'Huyết Ngọc', icon: '🩸', price: 750, stats: { lifesteal: 0.08 }, desc: 'Hồi máu bằng 8% sát thương gây ra' },
  { id: 'armor', cat: 'def', from: ['cloth', 'cloth'], name: 'Huyền Thiết Giáp', icon: '🛡️', price: 700, stats: { hp: 380 }, desc: '+380 máu' },
  { id: 'mirror', cat: 'def', from: ['cloth', 'amulet'], name: 'Hộ Tâm Kính', icon: '🪞', price: 750, stats: { armor: 0.1 }, desc: 'Giảm 10% sát thương nhận vào' },
  { id: 'cactus', cat: 'def', from: ['thornvest', 'cloth'], name: 'Kinh Cức Khải', icon: '🦔', price: 850, stats: { thorns: 0.12, armor: 0.04 }, desc: 'Phản 12% sát thương nhận vào, giảm 4% sát thương nhận' },
  { id: 'cape', cat: 'def', from: ['amulet', 'cloth'], name: 'Bất Khuất Bào', icon: '🧥', price: 750, stats: { tenacity: 0.2, hp: 180 }, desc: 'Bị khống chế ngắn hơn 20%, +180 máu' },
  { id: 'lotus', cat: 'def', from: ['crystal', 'ring'], name: 'Thanh Liên', icon: '🪷', price: 700, stats: { hpRegen: 12, manaRegen: 6 }, desc: '+12 hồi máu/giây, +6 hồi năng lượng/giây' },
  { id: 'tome', cat: 'magic', from: ['charm', 'ring'], name: 'Thiên Cơ Thư', icon: '📜', price: 800, stats: { cdr: 0.12 }, desc: 'Giảm 12% hồi chiêu' },
  { id: 'orb', cat: 'magic', from: ['ring'], name: 'Linh Lực Châu', icon: '🔮', price: 450, stats: { mana: 250, manaRegen: 8 }, desc: '+250 năng lượng, +8 hồi năng lượng/giây' },
  { id: 'staff', cat: 'magic', from: ['charm', 'charm'], name: 'Pháp Trượng', icon: '🪄', price: 800, stats: { skillDamage: 0.12 }, desc: '+12% sát thương chiêu' },
  { id: 'boots', cat: 'util', from: ['shoes'], name: 'Phong Hành Hài', icon: '👢', price: 500, stats: { speed: 0.12 }, desc: '+12% tốc chạy' },
  // --- ĐẮT ---
  { id: 'blade', cat: 'atk', from: ['bloodgem', 'cloth'], name: 'Cuồng Huyết Đao', icon: '⚔️', price: 1100, stats: { damage: 0.07, lifesteal: 0.08, hp: 200 }, desc: '+7% sát thương, hút máu 8%, +200 máu' },
  { id: 'phoenix', cat: 'atk', from: ['scythe', 'dagger'], name: 'Phượng Hoàng Vũ', icon: '🔥', price: 1200, stats: { crit: 0.15, critDamage: 0.35, damage: 0.05 }, desc: '+15% chí mạng, chí mạng đau hơn 35%, +5% sát thương' },
  { id: 'storm', cat: 'atk', from: ['bow', 'lens'], name: 'Lôi Đình Kiếm', icon: '⚡', price: 1250, stats: { attackSpeed: 0.2, crit: 0.12 }, desc: '+20% tốc đánh, +12% chí mạng' },
  { id: 'windblade', cat: 'atk', from: ['sword', 'shoes'], name: 'Phong Thần Đao', icon: '🌪️', price: 1150, stats: { damage: 0.1, attackSpeed: 0.08, speed: 0.06 }, desc: '+10% sát thương, +8% tốc đánh, +6% tốc chạy' },
  { id: 'dragon', cat: 'def', from: ['mirror', 'cloth'], name: 'Long Lân Giáp', icon: '🐉', price: 1300, stats: { armor: 0.12, hp: 320 }, desc: 'Giảm 12% sát thương nhận, +320 máu' },
  { id: 'heart', cat: 'def', from: ['armor', 'crystal'], name: 'Huyết Long Tâm', icon: '❤️', price: 1200, stats: { hp: 500, hpRegen: 7 }, desc: '+500 máu, +7 hồi máu/giây' },
  { id: 'thornking', cat: 'def', from: ['cactus', 'cloth'], name: 'Gai Vương Giáp', icon: '👹', price: 1250, stats: { thorns: 0.18, hp: 260 }, desc: 'Phản 18% sát thương nhận vào, +260 máu' },
  { id: 'crown', cat: 'magic', from: ['staff', 'coin'], name: 'Đế Vương Quan', icon: '👑', price: 1300, stats: { skillDamage: 0.15, cdr: 0.08, mana: 200 }, desc: '+15% sát thương chiêu, giảm 8% hồi chiêu, +200 năng lượng' },
  { id: 'eclipse', cat: 'magic', from: ['staff', 'charm'], name: 'Nhật Thực Pháp Ấn', icon: '🌑', price: 1250, stats: { skillDamage: 0.15, pen: 0.15 }, desc: '+15% sát thương chiêu, bỏ qua 15% giáp' }
];
export const ITEM_CATEGORIES = [
  { id: 'all', name: 'Tất cả' }, { id: 'atk', name: 'Tấn công' }, { id: 'def', name: 'Phòng thủ' },
  { id: 'magic', name: 'Phép' }, { id: 'util', name: 'Khác' }
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
// Ngược lại: nguyên liệu -> các món ghép được từ nó (cửa hàng hiện "Dùng để ghép")
export const ITEM_BUILDS_INTO = Object.fromEntries(ITEMS.map(i => [i.id, ITEMS.filter(x => (x.from || []).includes(i.id)).map(x => x.id)]));

// Bot mua đồ theo thứ tự này (đủ vàng món kế tiếp thì mua ngay)
// Bot: danh sách MÓN CUỐI muốn có. Bot tự mua nguyên liệu dần rồi ghép (giống người chơi).
// Không liệt kê món sẽ bị ghép mất ở món sau (VD có Phượng Hoàng Vũ thì đừng liệt kê Đoạt Mệnh Liêm).
export const BOT_BUILDS = {
  brawler: ['sword', 'heart', 'mirror', 'cape'],
  mage: ['tome', 'eclipse', 'crown', 'orb'],
  tyrant: ['boots', 'sword', 'phoenix', 'blade'],
  golem: ['heart', 'cactus', 'mirror', 'cape'],
  archer: ['bow', 'phoenix', 'bloodgem', 'windblade'],
  vampire: ['boots', 'sword', 'heart', 'blade'],
  beast: ['tome', 'crown', 'armor', 'eclipse'],
  flame: ['boots', 'blade', 'heart', 'cape'],
  frost: ['tome', 'lotus', 'heart', 'crown'],
  shadow: ['bow', 'phoenix', 'bloodgem', 'windblade'],
  axolotl: ['boots', 'blade', 'heart', 'cape'],
  bell: ['tome', 'lotus', 'heart', 'crown'],
  hunter: ['boots', 'sword', 'heart', 'blade']
};

// ========================================================
// DANH SÁCH TƯỚNG: tên, mô tả chiêu & kiểu vùng chỉ báo
// indicator.type:
//   'leap'     : vòng tầm + vùng tiếp đất tại chuột (bị giới hạn tầm)
//   'line'     : dải chữ nhật từ người theo hướng chuột
//   'circle'   : vùng tròn quanh người
//   'point'    : vòng tầm + vùng tròn tại chuột (bị giới hạn tầm)
//   'converge' : như 'point' + 2 đường chéo từ hai bên người tới điểm
//   'squeeze'  : vòng tầm + 2 bức tường dọc hướng ngắm ở 2 bên điểm chọn (sóng ép của Băng Tâm)
//   'dashArea' : vệt lướt dài `dash` theo hướng ngắm + vùng quạt (bán kính length, góc angle; angle >= 2π là vòng tròn)
//                tại chỗ lướt tới (Ảnh Sát)
// ========================================================
// Tên: phong cách Hán Việt kiếm hiệp đồng bộ + tên riêng · danh hiệu (người dùng chọn, 24/11/2026).
// name = tên riêng (hiện trên thanh máu bot, chip phòng đấu), title = danh hiệu; champLabel() ghép cả hai.
export const CHAMPIONS = {
  brawler: {
    id: 'brawler',
    name: 'Terro',
    title: 'Địa Chấn Quyền Sư',
    role: 'Đấu sĩ cận chiến · khống chế diện rộng',
    color: '#00e5ff',
    kit: SKILLS,
    basic: { name: 'Thiết Quyền', desc: 'Đấm thường' },
    skills: {
      Z: { name: 'Thiên Chùy Giáng', desc: 'Nhảy bổ dập đất trừ máu & rung chấn', indicator: { type: 'leap', range: SKILLS.Z.maxRange, radius: SKILLS.Z.radius } },
      X: { name: 'Địa Long Cuốn', desc: 'Dậm đất kéo đối thủ lại & choáng', indicator: { type: 'line', length: SKILLS.X.length, width: SKILLS.X.width } },
      C: { name: 'Hổ Khiếu Sơn Lâm', desc: `Gầm thét hất tung & choáng ${SKILLS.C.stun}s`, indicator: { type: 'circle', radius: SKILLS.C.radius } }
    }
  },
  mage: {
    id: 'mage',
    name: 'Albo',
    title: 'Bạch Diệt Pháp Sư',
    role: 'Pháp sư · sát thương bùng nổ từ xa',
    color: '#e9e4ff',
    kit: MAGE_SKILLS,
    basic: { name: 'Hư Cầu', desc: 'Bắn cầu phép tầm xa' },
    skills: {
      Z: { name: 'Thoái Bộ Phong Cầu', desc: 'Giật lùi về sau, tung cầu ra trước gây choáng', indicator: { type: 'line', length: MAGE_SKILLS.Z.orbRange, width: MAGE_SKILLS.Z.orbHitRadius * 2 } },
      X: { name: 'Truy Hồn Ngũ Cầu', desc: `Tung ${MAGE_SKILLS.X.count} cầu đuổi theo tướng địch trong tầm đánh (lính đứng chắn sẽ đỡ)`, indicator: { type: 'circle', radius: MAGE_SKILLS.X.range } },
      C: { name: 'Bạch Diệt', desc: '2 cầu bay chéo hội tụ, nổ trắng xoá', indicator: { type: 'converge', range: MAGE_SKILLS.C.range, radius: MAGE_SKILLS.C.radius, spread: MAGE_SKILLS.C.spread } }
    }
  },
  tyrant: {
    id: 'tyrant',
    name: 'Solva',
    title: 'Thiên Vương',
    role: 'Sát thủ · giáo ánh sáng, cơ động cao',
    color: '#ffd54a',
    kit: TYRANT_SKILLS,
    basic: { name: 'Thiên Thương', desc: `Bấm: đâm giáo. Giữ: đứng yên tụ Thiên Quang (trúng đòn mất 1 bậc), giữ ${(TYRANT_SKILLS.PASSIVE.secondsPerLevel * TYRANT_SKILLS.PASSIVE.maxLevel).toFixed(1)}s đủ bậc ${TYRANT_SKILLS.PASSIVE.maxLevel} thì chiêu C kế tiếp thành Thiên Vương Phán Quyết x${TYRANT_SKILLS.PASSIVE.ultMultiplier} sát thương` },
    skills: {
      Z: { name: 'Phi Thương Truy Ảnh', desc: `Phi giáo, trúng thì tốc biến tới. Trong ${TYRANT_SKILLS.Z.recastWindow}s được phi lần 2: giáo siêu xa ${TYRANT_SKILLS.Z.superRange}m, ${TYRANT_SKILLS.Z.superDamage} sát thương, không tốc biến`, indicator: { type: 'line', length: TYRANT_SKILLS.Z.range, width: TYRANT_SKILLS.Z.hitRadius * 2 } },
      X: { name: 'Thánh Vực', desc: `Vòng sáng lớn: giam địch trong vòng (vô hiệu chiêu di chuyển); bản thân miễn khống chế, +${Math.round(TYRANT_SKILLS.X.damageBonus * 100)}% sát thương`, indicator: { type: 'circle', radius: TYRANT_SKILLS.X.radius } },
      C: {
        name: 'Liệt Nhật Thiên Phạt',
        empoweredName: 'Thiên Vương Phán Quyết', // đủ Thiên Quang: đổi tên trên ô chiêu + hiện chữ to lúc bắn
        desc: `Nạp mặt trời sau lưng (kẻ địch trong vệt sáng chậm ${Math.round(TYRANT_SKILLS.C.chargeSlow * 100)}%, không lướt được), bắn tia tử nhiệt toả rộng ${TYRANT_SKILLS.C.length}m`,
        indicator: { type: 'cone', length: TYRANT_SKILLS.C.length, widthNear: TYRANT_SKILLS.C.widthNear, widthFar: TYRANT_SKILLS.C.widthFar }
      }
    }
  },
  golem: {
    id: 'golem',
    name: 'Rokka',
    title: 'Thạch Giáp Hộ Vệ',
    role: 'Đỡ đòn · Hỗ trợ · rất trâu, cõng đồng đội, khống chế diện rộng',
    color: '#c9a27a',
    kit: GOLEM_SKILLS,
    basic: { name: 'Thạch Quyền', desc: 'Đấm đá chậm nhưng đau' },
    skills: {
      Z: { name: 'Bắt Cóc', desc: `Tăng tốc ${Math.round(GOLEM_SKILLS.Z.speedBonus * 100)}% trong ${GOLEM_SKILLS.Z.duration}s; cõng đồng đội đứng gần, không có thì bắt cóc luôn đối thủ về trụ`, indicator: { type: 'circle', radius: GOLEM_SKILLS.Z.carryRange } },
      X: { name: 'Pháo Thạch', recastName: 'Thạch Thủ Quật', desc: `Lăn 3 viên đá, dừng lại thành tường chắn đường ${GOLEM_SKILLS.X.wallDuration}s; trúng thì bấm X lần nữa: Thạch Thủ Quật - túm địch quật ra sau lưng`, indicator: { type: 'fan', length: GOLEM_SKILLS.X.range, width: GOLEM_SKILLS.X.hitRadius * 2, spread: GOLEM_SKILLS.X.spread } },
      C: { name: 'Vạn Thạch Hoá', desc: `Hoá đá mọi thứ trong vùng (kể cả bản thân) ${GOLEM_SKILLS.C.duration}s, vẫn nhận sát thương`, indicator: { type: 'circle', radius: GOLEM_SKILLS.C.radius } }
    }
  },
  archer: {
    id: 'archer',
    name: 'Venya',
    title: 'Thần Tiễn Phong Vân',
    role: 'Xạ thủ · bắn xa, thả diều',
    color: '#7dffa8',
    kit: ARCHER_SKILLS,
    basic: { name: 'Phong Tiễn', desc: `Bắn tên tầm ${ARCHER_SKILLS.M1.range}m (giữ chuột để bắn liên tục). Trúng tướng thì cắm Hồn Tiễn Ấn lên người (tối đa ${ARCHER_SKILLS.PASSIVE.maxArrows} mũi)` },
    skills: {
      Z: { name: 'Phong Tiễn Trận', desc: `Vùng gió ${ARCHER_SKILLS.Z.duration}s: đứng trong vùng +${Math.round(ARCHER_SKILLS.Z.attackSpeedBonus * 100)}% tốc đánh, +${Math.round(ARCHER_SKILLS.Z.damageBonus * 100)}% sát thương`, indicator: { type: 'circle', radius: ARCHER_SKILLS.Z.radius } },
      X: { name: 'Câu Hồn Tiễn', desc: `Giật tên đang cắm: mỗi mũi kéo đối thủ ${ARCHER_SKILLS.X.pullPerArrow}m về phía mình, rồi làm chậm ${Math.round(ARCHER_SKILLS.X.slow * 100)}%`, indicator: { type: 'circle', radius: ARCHER_SKILLS.X.range } },
      C: { name: 'Thoái Bộ Tiễn Vũ', desc: `Tốc biến lùi ${ARCHER_SKILLS.C.blinkDistance}m, mưa tên ${ARCHER_SKILLS.C.waves} đợt phủ phía trước (trúng thì cắm thêm tên)`, indicator: { type: 'line', length: ARCHER_SKILLS.C.rainLength, width: ARCHER_SKILLS.C.rainWidth, offset: ARCHER_SKILLS.C.rainOffset - ARCHER_SKILLS.C.blinkDistance, range: ARCHER_SKILLS.C.rainLength } }
    }
  },
  vampire: {
    id: 'vampire',
    name: 'Noxa',
    title: 'Hấp Huyết Ma Quân',
    role: 'Sát thủ cận chiến · tốc biến, hút máu',
    color: '#ff3d5a',
    kit: VAMPIRE_SKILLS,
    basic: { name: 'Huyết Trảo', desc: `Cào móng vuốt. Nội tại Huyết Khát: mỗi lần gặm +${Math.round(VAMPIRE_SKILLS.PASSIVE.damagePerStack * 100)}% sát thương (tối đa ${VAMPIRE_SKILLS.PASSIVE.maxStacks} tầng), ${VAMPIRE_SKILLS.PASSIVE.duration}s không gặm thì mất` },
    skills: {
      Z: { name: 'Huyết Ảnh Phệ', desc: `Tốc biến ${VAMPIRE_SKILLS.Z.range}m, cắn kẻ địch ở đó ${VAMPIRE_SKILLS.Z.damage} sát thương & hồi ${VAMPIRE_SKILLS.Z.healRatio * 100}% lượng máu đã cắn. Huyết Cuồng: gặm ${VAMPIRE_SKILLS.Z.frenzyBites} lần`, indicator: { type: 'leap', range: VAMPIRE_SKILLS.Z.range, radius: VAMPIRE_SKILLS.Z.biteRadius } },
      X: {
        name: 'Nhiếp Hồn Huyết Đồng',
        recastName: 'Huyết Ảnh Bộ', // đang Huyết Cuồng: X thành tốc biến
        desc: `Choáng kẻ địch quanh người ${VAMPIRE_SKILLS.X.stun}s, vào Huyết Cuồng ${VAMPIRE_SKILLS.X.frenzyDuration}s: Z cắn trúng gặm ${VAMPIRE_SKILLS.Z.frenzyBites} lần, X thành Huyết Ảnh Bộ - tốc biến ${VAMPIRE_SKILLS.X.blinkCharges} lần`,
        indicator: { type: 'circle', radius: VAMPIRE_SKILLS.X.radius },
        recastIndicator: { type: 'line', length: VAMPIRE_SKILLS.X.blinkDistance, width: CHAMPION.hitRadius * 2 }
      },
      C: { name: 'Huyết Ấn Toả Hồn', desc: `Bản thân miễn khống chế ${VAMPIRE_SKILLS.C.immuneDuration}s, bất tử ${VAMPIRE_SKILLS.C.undyingDuration}s. Đóng ấn máu lên kẻ địch ${VAMPIRE_SKILLS.C.duration}s: nhận thêm ${Math.round(VAMPIRE_SKILLS.C.damageBonus * 100)}% sát thương từ bạn, khoá lướt ${VAMPIRE_SKILLS.C.lockDuration}s. Trong ${VAMPIRE_SKILLS.C.duration}s: Z dùng liền ${VAMPIRE_SKILLS.C.zCharges} lần không hồi chiêu, tự khoá mục tiêu vào nó`, indicator: { type: 'point', range: VAMPIRE_SKILLS.C.range, radius: VAMPIRE_SKILLS.C.pickRadius } }
    }
  },
  beast: {
    id: 'beast',
    name: 'Fera',
    title: 'Ngự Linh Pháp Sư',
    role: 'Pháp sư · triệu hồi linh thú, khống chế',
    color: '#b98cff',
    kit: BEAST_SKILLS,
    basic: { name: 'Linh Vũ', desc: `Phóng lông vũ tầm ${BEAST_SKILLS.M1.range}m. Nội tại Thú Hồn: đánh trúng tướng địch thì người đen dần (${BEAST_SKILLS.PASSIVE.maxStacks} bậc), đủ bậc ${BEAST_SKILLS.PASSIVE.maxStacks}: mọi sát thương x${BEAST_SKILLS.PASSIVE.fullMultiplier}; ${BEAST_SKILLS.PASSIVE.duration}s không trúng ai thì mất` },
    skills: {
      Z: { name: 'Kim Bằng Kích', desc: `Đại bàng lao thẳng ${BEAST_SKILLS.Z.range}m: ${BEAST_SKILLS.Z.damage} sát thương diện rộng, tê liệt ${BEAST_SKILLS.Z.paralyze}s (vẫn đi được nhưng không đánh, không dùng chiêu)`, indicator: { type: 'line', length: BEAST_SKILLS.Z.range, width: BEAST_SKILLS.Z.hitRadius * 2 } },
      X: { name: 'Lang Nha Táp', desc: `Sói lao từ sau lưng lên táp ${BEAST_SKILLS.X.damage} sát thương, hất kẻ địch văng ra xa`, indicator: { type: 'line', length: BEAST_SKILLS.X.range, width: BEAST_SKILLS.X.hitRadius * 2 } },
      C: { name: 'Tam Đầu Long Diễm', desc: `3 đầu hydra phóng tia dài ${BEAST_SKILLS.C.length}m quét từ trái sang phải, mỗi tia ${BEAST_SKILLS.C.damage} sát thương. Đang phóng thì đứng yên`, indicator: { type: 'sector', length: BEAST_SKILLS.C.length, angle: BEAST_SKILLS.C.sweepAngle } }
    }
  },
  flame: {
    id: 'flame',
    name: 'Fogo',
    title: 'Viêm Long Quyền Sư',
    role: 'Đấu sĩ · đấm lửa, quá nhiệt',
    color: '#ff7a2e',
    kit: FLAME_SKILLS,
    basic: { name: 'Hỏa Quyền', desc: `Đấm lửa. Nội tại Nhiệt Huyết: đánh trúng +${FLAME_SKILLS.PASSIVE.heatPerHit} nhiệt (chiêu +${FLAME_SKILLS.PASSIVE.heatPerSkill}); từ ${FLAME_SKILLS.PASSIVE.burnAt} nhiệt đòn đánh đốt cháy; đầy ${FLAME_SKILLS.PASSIVE.maxHeat} thì QUÁ NHIỆT ${FLAME_SKILLS.PASSIVE.overheatSeconds}s: sát thương x${FLAME_SKILLS.PASSIVE.overheatMultiplier} nhưng mỗi giây tự mất ${FLAME_SKILLS.PASSIVE.overheatSelfBurn * 100}% máu` },
    skills: {
      Z: { name: 'Hỏa Long Xung', desc: `Lao tới ${FLAME_SKILLS.Z.range}m đấm lửa ${FLAME_SKILLS.Z.damage} sát thương`, indicator: { type: 'line', length: FLAME_SKILLS.Z.range, width: FLAME_SKILLS.Z.hitRadius * 2 } },
      X: { name: 'Xả Nhiệt', desc: `Nổ lửa quanh người: ${FLAME_SKILLS.X.damage} + ${FLAME_SKILLS.X.damagePerHeat}/điểm nhiệt (tối đa ${FLAME_SKILLS.X.damage + FLAME_SKILLS.X.damagePerHeat * FLAME_SKILLS.PASSIVE.maxHeat}), làm chậm; xả sạch nhiệt (đang quá nhiệt thì tắt quá nhiệt)`, indicator: { type: 'circle', radius: FLAME_SKILLS.X.radius } },
      C: { name: 'Viêm Long Quyền', desc: `Rồng lửa bay thẳng ${FLAME_SKILLS.C.length}m: ${FLAME_SKILLS.C.damage} sát thương + đốt cháy; nhiệt lên đầy -> quá nhiệt ngay`, indicator: { type: 'line', length: FLAME_SKILLS.C.length, width: FLAME_SKILLS.C.width } }
    }
  },
  frost: {
    id: 'frost',
    name: 'Gelia',
    title: 'Hàn Thủy Y Nữ',
    role: 'Hỗ trợ · băng nước, khống chế diện rộng, hồi máu',
    color: '#8fe3ff',
    kit: FROST_SKILLS,
    basic: { name: 'Thủy Châu', desc: `Bắn giọt nước tầm ${FROST_SKILLS.M1.range}m. Nội tại Thủy Tức: trúng tướng địch tích 1 giọt, đủ ${FROST_SKILLS.PASSIVE.dropsNeeded} giọt thì phát kế tiếp là giọt nước lớn - trúng thì hồi ${FROST_SKILLS.PASSIVE.heal} máu cho bạn hoặc đồng đội ít máu nhất trong ${FROST_SKILLS.PASSIVE.allyRange}m` },
    skills: {
      Z: { name: 'Băng Phong Vạn Lý', desc: `Đóng băng vùng cực lớn bán kính ${FROST_SKILLS.Z.radius}m trong ${FROST_SKILLS.Z.duration}s: kẻ địch trong vùng chậm ${Math.round(FROST_SKILLS.Z.slow * 100)}%`, indicator: { type: 'point', range: FROST_SKILLS.Z.range, radius: FROST_SKILLS.Z.radius } },
      X: { name: 'Băng Liên', desc: `Hoa sen băng nở bán kính ${FROST_SKILLS.X.radius}m, sau ${FROST_SKILLS.X.delay}s đóng băng kẻ địch trong vùng ${FROST_SKILLS.X.freeze}s, ${FROST_SKILLS.X.damage} sát thương`, indicator: { type: 'point', range: FROST_SKILLS.X.range, radius: FROST_SKILLS.X.radius } },
      C: { name: 'Song Triều Hợp Bích', desc: `2 bức tường sóng ép vào từ 2 bên, cuốn kẻ địch về giữa; đập nhau: ${FROST_SKILLS.C.damage} sát thương, choáng ${FROST_SKILLS.C.stun}s. Đồng đội bị sóng đi qua hồi ${FROST_SKILLS.C.allyHeal} máu`, indicator: { type: 'squeeze', range: FROST_SKILLS.C.range, width: FROST_SKILLS.C.sideDistance * 2, length: FROST_SKILLS.C.wallLength } }
    }
  },
  shadow: {
    id: 'shadow',
    name: 'Selyx',
    title: 'Nguyệt Ảnh Phi Tiêu',
    role: 'Xạ thủ · phi tiêu, 2 dạng trăng, cơ động',
    color: '#9d8cff',
    kit: SHADOW_SKILLS,
    basic: { name: 'Nguyệt Tiêu', desc: `Phi phi tiêu tầm ${SHADOW_SKILLS.M1.range}m. 🌑 Trăng Khuất: tiêu bay chậm, trúng tướng cắm Ảnh Ấn - đủ ${SHADOW_SKILLS.PASSIVE.marksNeeded} ấn thì nổ thêm ${SHADOW_SKILLS.PASSIVE.burstDamage} sát thương. 🌕 Trăng Tròn: tiêu bay nhanh, xuyên qua lính` },
    skills: {
      Z: {
        name: 'Ảnh Bộ Tán Tiêu',
        desc: `Tốc biến lên trước rồi phi liên tục ${SHADOW_SKILLS.Z.waves} loạt phi tiêu hình quạt, mỗi loạt ${SHADOW_SKILLS.Z.damagePerWave} sát thương. 🌑 quạt to hơn (${SHADOW_SKILLS.Z.fanLengthDark}m) · 🌕 tốc biến xa hơn (${SHADOW_SKILLS.Z.blinkFull}m)`,
        indicator: { type: 'dashArea', dash: SHADOW_SKILLS.Z.blinkDark, length: SHADOW_SKILLS.Z.fanLengthDark, angle: SHADOW_SKILLS.Z.fanAngleDark },
        recastIndicator: { type: 'dashArea', dash: SHADOW_SKILLS.Z.blinkFull, length: SHADOW_SKILLS.Z.fanLengthFull, angle: SHADOW_SKILLS.Z.fanAngleFull }
      },
      X: {
        name: 'Nguyệt Luân Toàn Tiêu',
        desc: `Lướt tới ${SHADOW_SKILLS.X.dashDistance}m, xoay ${SHADOW_SKILLS.X.waves} vòng phi tiêu liên tục quanh người (tầm ${SHADOW_SKILLS.X.radius}m), mỗi vòng ${SHADOW_SKILLS.X.damagePerWave} sát thương. 🌕 làm chậm ${Math.round(SHADOW_SKILLS.X.slow * 100)}%`,
        indicator: { type: 'dashArea', dash: SHADOW_SKILLS.X.dashDistance, length: SHADOW_SKILLS.X.radius, angle: Math.PI * 2 }
      },
      C: {
        name: 'Nguyệt Biến',
        formNames: { dark: 'Hóa Trăng Tròn', full: 'Hóa Trăng Khuất' }, // ô C hiện dạng sẽ đổi sang
        desc: `Đổi dạng trăng. 🌑 Trăng Khuất: sát thương x${SHADOW_SKILLS.MOON.darkDamage}. 🌕 Trăng Tròn: sát thương x${SHADOW_SKILLS.MOON.fullDamage}, +${Math.round(SHADOW_SKILLS.MOON.fullSpeedBonus * 100)}% tốc chạy. Hồi ${SHADOW_SKILLS.C.cooldown}s`,
        indicator: { type: 'circle', radius: SHADOW_SKILLS.C.flashRadius }
      }
    }
  },
  axolotl: {
    id: 'axolotl',
    name: 'Axo',
    title: 'Mặc Triều Huyết Nhãn',
    role: 'Đấu sĩ · lặn đất, tích nộ hoá rồng',
    color: '#e8304f',
    kit: AXOLOTL_SKILLS,
    basic: { name: 'Huyết Vĩ', desc: `Quật đuôi cận chiến. Nội tại Tái Sinh: đang lặn hoặc đứng trên vệt mực của mình thì hồi ${Math.round(AXOLOTL_SKILLS.PASSIVE.regenPerSecond * 100)}% máu mỗi giây. NỘ: đánh trúng +${AXOLOTL_SKILLS.RAGE.perBasic}, chiêu trúng +${AXOLOTL_SKILLS.RAGE.perSkillHit} - đầy ${AXOLOTL_SKILLS.RAGE.max} thì hoá rồng (C)` },
    skills: {
      Z: {
        name: 'Lặn Mực',
        desc: `Lặn xuống đất ${AXOLOTL_SKILLS.Z.duration}s: không bị chọn làm mục tiêu, chạy nhanh x${AXOLOTL_SKILLS.Z.speedMultiplier}, để lại vệt mực làm chậm kẻ địch ${Math.round(AXOLOTL_SKILLS.Z.inkSlow * 100)}%. Trồi lên phun cột mực: ${AXOLOTL_SKILLS.Z.surfaceDamage} sát thương, hất tung. 🐉 Rồng: Long Độn - lao ngầm ${AXOLOTL_SKILLS.DRAGON_Z.distance}m xé đất, ${AXOLOTL_SKILLS.DRAGON_Z.damage} sát thương + hất tung mọi kẻ trên đường`,
        indicator: { type: 'circle', radius: AXOLOTL_SKILLS.Z.surfaceRadius },
        recastName: 'Long Độn',
        recastIndicator: { type: 'line', length: AXOLOTL_SKILLS.DRAGON_Z.distance, width: AXOLOTL_SKILLS.DRAGON_Z.width }
      },
      X: {
        name: 'Xoáy Vĩ Huyết Luân',
        desc: `Lao lên ${AXOLOTL_SKILLS.X.dashDistance}m rồi xoáy lưỡi mực ${AXOLOTL_SKILLS.X.spinTime}s (bán kính ${AXOLOTL_SKILLS.X.radius}m, vẫn đi được): ${AXOLOTL_SKILLS.X.ticks} nhịp x ${AXOLOTL_SKILLS.X.damagePerTick} + chậm ${Math.round(AXOLOTL_SKILLS.X.tickSlow * 100)}%. Đang lặn thì trồi lên ngay rồi lao. 🐉 Rồng: Long Vĩ - quật đuôi vòng ${AXOLOTL_SKILLS.DRAGON_X.radius}m, ${AXOLOTL_SKILLS.DRAGON_X.damage} sát thương, đẩy văng`,
        indicator: { type: 'dashArea', dash: AXOLOTL_SKILLS.X.dashDistance, length: AXOLOTL_SKILLS.X.radius, angle: Math.PI * 2 },
        recastName: 'Long Vĩ',
        recastIndicator: { type: 'circle', radius: AXOLOTL_SKILLS.DRAGON_X.radius }
      },
      C: {
        name: 'Hóa Huyết Long',
        desc: `Cần đầy NỘ (đánh nhau tích nộ). Gầm lên ${AXOLOTL_SKILLS.C.roarDamage} sát thương, hất văng quanh ${AXOLOTL_SKILLS.C.roarRadius}m, hoá rồng kỳ giông khổng lồ ${AXOLOTL_SKILLS.C.duration}s: hồi ${Math.round(AXOLOTL_SKILLS.C.heal * 100)}% máu, nhận ít hơn ${Math.round((1 - AXOLOTL_SKILLS.C.damageTaken) * 100)}% sát thương, Z / X thành Long Độn / Long Vĩ (hồi ${AXOLOTL_SKILLS.DRAGON_Z.cooldown}s), vồ cắn xa & đau hơn`,
        indicator: { type: 'circle', radius: AXOLOTL_SKILLS.C.roarRadius }
      }
    }
  },
  bell: {
    id: 'bell',
    name: 'Campa',
    title: 'Ngân Chung Thánh Nữ',
    role: 'Hỗ trợ · hào quang tăng giáp, hồi máu, giải khống chế',
    color: '#ffd76a',
    kit: BELL_SKILLS,
    basic: { name: 'Ngân Âm', desc: `Bắn nốt nhạc tầm ${BELL_SKILLS.M1.range}m. Nội tại Thánh Âm Hộ Thể: bạn và đồng đội trong ${BELL_SKILLS.PASSIVE.radius}m quanh bạn được +${Math.round(BELL_SKILLS.PASSIVE.armor * 100)}% giáp (giảm sát thương nhận vào). Giáp từ buff tối đa ${Math.round(ARMOR_BUFF.cap * 100)}%` },
    skills: {
      Z: { name: 'Ngân Chuông Chấn', desc: `Rung chuông phát sóng âm bay ${BELL_SKILLS.Z.range}m: kẻ địch trúng mất ${BELL_SKILLS.Z.damage} máu, chậm ${Math.round(BELL_SKILLS.Z.slow * 100)}%; bạn và đồng đội bị sóng đi qua hồi ${BELL_SKILLS.Z.heal} máu`, indicator: { type: 'line', length: BELL_SKILLS.Z.range, width: BELL_SKILLS.Z.widthEnd * 2 } },
      X: { name: 'Hộ Thể Kim Chung', desc: `Úp chuông vàng lên đồng đội gần điểm ngắm (không có thì lên bạn): +${Math.round(BELL_SKILLS.X.armor * 100)}% giáp ${BELL_SKILLS.X.duration}s, giải khống chế. Chuông chạm đất đẩy lùi kẻ địch sát cạnh, ${BELL_SKILLS.X.ringDamage} sát thương, chậm ${Math.round(BELL_SKILLS.X.ringSlow * 100)}%`, indicator: { type: 'point', range: BELL_SKILLS.X.range, radius: BELL_SKILLS.X.pickRadius } },
      C: { name: 'Thánh Ca Vạn Hưởng', desc: `Vùng thánh ca bán kính ${BELL_SKILLS.C.radius}m trong ${BELL_SKILLS.C.duration}s: tiếng chuông mở màn ${BELL_SKILLS.C.burstDamage} sát thương. Phe mình trong vùng +${Math.round(BELL_SKILLS.C.armor * 100)}% giáp, hồi ${Math.round(BELL_SKILLS.C.healPerTick * 100 / BELL_SKILLS.C.tick)}% máu/giây; kẻ địch chậm ${Math.round(BELL_SKILLS.C.slow * 100)}%, mất ${Math.round(BELL_SKILLS.C.damagePerTick / BELL_SKILLS.C.tick)} máu/giây`, indicator: { type: 'point', range: BELL_SKILLS.C.range, radius: BELL_SKILLS.C.radius } }
    }
  },
  hunter: {
    id: 'hunter',
    name: 'Kirra',
    title: 'Liệp Quỷ Sư',
    role: 'Đấu sĩ săn đuổi · roi xích + yêu thú đêm Nue',
    color: '#2fd68a',
    kit: HUNTER_SKILLS,
    basic: { name: 'Roi Xích', desc: `Quất roi tầm ${HUNTER_SKILLS.M1.range}m. Nội tại Dấu Săn: đòn trúng tướng địch để 1 dấu (${HUNTER_SKILLS.PASSIVE.markDuration}s); đủ ${HUNTER_SKILLS.PASSIVE.marksToPounce} dấu thì yêu thú Nue tự vồ: ${HUNTER_SKILLS.PASSIVE.pounceDamage} sát thương, chậm ${Math.round(HUNTER_SKILLS.PASSIVE.pounceSlow * 100)}%. Kẻ mang dấu bị lộ vị trí, kể cả trong bụi. Gây thêm ${Math.round(HUNTER_SKILLS.PASSIVE.vsNoxa * 100)}% sát thương lên Noxa` },
    skills: {
      Z: {
        name: 'Vồ Mồi',
        desc: `Nue lao ${HUNTER_SKILLS.Z.range}m theo hướng ngắm: kẻ trúng mất ${HUNTER_SKILLS.Z.damage} máu, bị ghìm chân ${HUNTER_SKILLS.Z.root}s. Trúng tướng thì trong ${HUNTER_SKILLS.Z.recastWindow}s bấm Z lần nữa: Kirra quăng roi kéo mình tới nó (${HUNTER_SKILLS.Z.pullDamage} sát thương)`,
        indicator: { type: 'line', length: HUNTER_SKILLS.Z.range, width: HUNTER_SKILLS.Z.hitRadius * 2 },
        recastName: 'Xích Kéo',
        recastIndicator: { type: 'circle', radius: 2 }
      },
      X: {
        name: 'Giật Mặt Nạ',
        desc: `Roi xích dài ${HUNTER_SKILLS.X.length}m quét một vòng quanh người: ${HUNTER_SKILLS.X.damage} sát thương; trong ${HUNTER_SKILLS.X.maskBreak}s kẻ trúng không nhận được hiệu ứng có lợi mới (miễn khống chế, bất tử, tăng tốc, giáp, giải khống chế). Hiệu ứng đang có thì giữ nguyên`,
        indicator: { type: 'circle', radius: HUNTER_SKILLS.X.length }
      },
      C: {
        name: 'Cuộc Săn Đêm',
        desc: `Vòng săn ${HUNTER_SKILLS.C.radius}m trong ${HUNTER_SKILLS.C.duration}s: kẻ địch trong vòng bị lộ, Kirra nhanh hơn ${Math.round(HUNTER_SKILLS.C.speedBonus * 100)}%, Nue to ra, mỗi đòn trúng để ${HUNTER_SKILLS.C.marksPerHit} dấu (Nue vồ dồn dập). Hết giờ Nue vồ cả vùng hình loa ${HUNTER_SKILLS.C.leapLength}m trước mặt: ${HUNTER_SKILLS.C.leapDamage} sát thương, trói chân ${HUNTER_SKILLS.C.leapRoot}s`,
        indicator: { type: 'circle', radius: HUNTER_SKILLS.C.radius }
      }
    }
  }
};

// Tên đầy đủ "Tên riêng · Danh hiệu"
export const champLabel = (c) => `${c.name} · ${c.title}`;
