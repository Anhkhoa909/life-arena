import * as THREE from 'three';

// ========================================================
// AVATAR SKIN (người dùng, 29/11/2026): thẻ trang phục có hình nhân vật, chụp thẳng từ mô hình 3D
// Dựng tướng (đúng skin) trong một cảnh ẩn, để tư thế đứng yên, xoay chéo 3/4, chụp nửa người trên
// -> ảnh PNG (dataURL). Sửa / thêm skin thì avatar tự khớp, không cần vẽ tay.
// Chụp lần lượt từng cái (không đứng hình màn hình chính), nhớ kết quả trong phiên.
// WebGL riêng: dùng xong một lúc thì giải phóng.
// ========================================================

const W = 176, H = 232;           // ảnh 2x cho thẻ ~88 x 116
const FOV = 24;
const cache = new Map();          // key -> dataURL
const waiting = new Map();        // key -> [resolve...]
const queue = [];
let gl = null, busy = false, freeTimer = 0;

// Chỉnh khung hình riêng từng tướng nếu cần: dy dời tâm (đơn vị mô hình), zoom > 1 là gần hơn
const FRAME = {};

function renderer() {
  if (gl) return gl;
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.setSize(W, H, false);
  gl.setClearColor(0x000000, 0);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.2;
  return gl;
}

// Điểm cao nhất của các khối đang hiện trong obj (bỏ qua quầng sáng cộng màu như vầng hào quang)
const _b = new THREE.Box3();
function visibleTop(obj, fallback) {
  let top = -Infinity;
  obj.traverseVisible(o => {
    if (!o.isMesh || o.material?.blending === THREE.AdditiveBlending) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    top = Math.max(top, _b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).max.y);
  });
  return Number.isFinite(top) ? top : fallback;
}

function shoot({ createChampion, champId, skin, color }) {
  const scene = new THREE.Scene();
  // Ánh sáng "ảnh tướng" (10/12/2026, người dùng chê ảnh cũ trông trẻ con): đèn chính gắt chiếu chéo một bên,
  // bên kia chìm tối; viền sáng màu tướng từ sau 2 bên tách hình khỏi nền
  const c = new THREE.Color(color || '#5fe3ff');
  scene.add(new THREE.HemisphereLight(0x9fb4e8, 0x0c0814, 0.8));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4);
  key.position.set(8, 7, 9);
  scene.add(key);
  const rim = new THREE.DirectionalLight(c, 3.2);
  rim.position.set(-7, 5, -7);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight(c, 1.6);
  rim2.position.set(8, 3, -6);
  scene.add(rim2);

  const champ = createChampion(champId, { team: 'blue', name: '', skin }, scene);
  champ.group.position.set(0, 0, 0);
  champ.isMoving = false;
  champ.animTime = 0.4;
  champ.updateAnimations?.(1 / 60);
  champ.root.rotation.y = -0.7;              // xoay chéo 3/4 (hào quang skin chưa update -> đốm sáng ẩn, không lọt vào ảnh)
  scene.updateMatrixWorld(true);

  // Khung hình: đỉnh đầu thật (tóc, mũ, vương miện... phần đang hiện) -> ngang hông: lấy cả vai & thân
  // để đầu không chiếm hết ảnh; máy quay hạ thấp nhìn hơi ngước lên cho tướng trông "to"
  const head = new THREE.Vector3(), torso = new THREE.Vector3();
  champ.head.getWorldPosition(head);
  champ.torso.getWorldPosition(torso);
  const headTop = Math.min(visibleTop(champ.head, head.y + 0.7), head.y + 2.4); // tóc dựng cao quá thì cắt bớt
  const f = FRAME[champId] || {};
  const top = headTop + 0.7, bottom = torso.y - 1.15;
  const span = (top - bottom) / (f.zoom || 1);
  const cy = (top + bottom) / 2 + (f.dy || 0);
  const dist = (span / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 100);
  cam.position.set(head.x + dist * 0.12, cy - dist * 0.12, head.z + dist);
  cam.lookAt(head.x, cy, head.z);

  const r = renderer();
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
}

function pump() {
  if (busy) return;
  const job = queue.shift();
  if (!job) {
    // Rảnh 3s: giải phóng WebGL riêng
    clearTimeout(freeTimer);
    freeTimer = setTimeout(() => { if (!queue.length && gl) { gl.dispose(); gl.forceContextLoss(); gl = null; } }, 3000);
    return;
  }
  busy = true;
  clearTimeout(freeTimer);
  setTimeout(() => {
    let url = '';
    try { url = shoot(job); } catch (e) { console.warn('[skinPortrait]', job.key, e); }
    if (url) cache.set(job.key, url);
    for (const res of waiting.get(job.key) ?? []) res(url);
    waiting.delete(job.key);
    busy = false;
    pump();
  }, 0);
}

// Ảnh avatar của tướng champId mặc skin (null = Gốc). Trả về Promise<dataURL> ('' nếu lỗi).
export function skinPortrait(createChampion, champId, skin, color) {
  const key = `${champId}|${skin?.id ?? ''}`;
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  return new Promise((res) => {
    if (waiting.has(key)) { waiting.get(key).push(res); return; }
    waiting.set(key, [res]);
    queue.push({ key, createChampion, champId, skin, color });
    pump();
  });
}
