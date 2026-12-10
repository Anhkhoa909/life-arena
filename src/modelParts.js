import * as THREE from 'three';

// ========================================================
// CHI TIẾT MÔ HÌNH DÙNG CHUNG (mặt, tóc, giày...) - phong cách khối vuông
// Đầu nhân vật là hộp 1.25 (mặt trước ở z = +0.625), thân 2 x 2 x 1, tay/chân 1 x 1.
// Mọi vật liệu tạo ra được đưa vào owner.materials để mờ đi khi núp trong bụi cỏ.
// ========================================================

// ---------- VIỀN TỐI MÉP KHỐI (10/12/2026) ----------
// Mỗi mặt hộp tối dần về 4 mép -> khối có chiều sâu mà không cần bóng đổ (gần như không tốn GPU).
// Cách làm: vá shader MeshStandardMaterial dùng chung; chỉ hộp đã markEdges() (uv dời +2) mới bị làm tối,
// mọi hình khác (cầu, nón, bản đồ...) có uv trong [0, 1] -> không đổi.
const EDGE_VS = THREE.ShaderLib.standard.vertexShader;
if (!EDGE_VS.includes('vEdgeUv')) {
  THREE.ShaderLib.standard.vertexShader = 'varying vec2 vEdgeUv;\n' +
    EDGE_VS.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvEdgeUv = uv;');
  THREE.ShaderLib.standard.fragmentShader = 'varying vec2 vEdgeUv;\n' +
    THREE.ShaderLib.standard.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
	if ( vEdgeUv.x > 1.5 ) {
		vec2 eu = vEdgeUv - 2.0;
		float ed = min( min( eu.x, 1.0 - eu.x ), min( eu.y, 1.0 - eu.y ) );
		diffuseColor.rgb *= mix( 0.5, 1.0, smoothstep( 0.0, 0.2, ed ) );
	}`);
}

// Đánh dấu hộp được làm tối mép (dời uv sang [2, 3]). Trả lại chính geometry.
export function markEdges(geo) {
  const uv = geo.attributes.uv;
  if (!uv || geo.userData.edged) return geo;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 2, uv.getY(i) + 2);
  uv.needsUpdate = true;
  geo.userData.edged = true;
  return geo;
}

const unitBox = markEdges(new THREE.BoxGeometry(1, 1, 1));

// ---------- BÓNG GIẢ DƯỚI CHÂN (10/12/2026) ----------
// Vệt tròn tối mờ dần ra mép (thay bóng đổ thật - rẻ, chạy cả máy yếu). Texture tạo bằng mảng điểm ảnh
// (không cần canvas -> chạy được cả trong test Node).
let blobTex = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2);
    const a = d >= 1 ? 0 : Math.pow(1 - d, 1.4);
    data.set([0, 0, 0, Math.round(a * 255)], (y * N + x) * 4);
  }
  blobTex = new THREE.DataTexture(data, N, N);
  blobTex.needsUpdate = true;
  return blobTex;
}
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
// Bóng tròn đường kính size, nằm sát đất (y = 0.06). Gắn vào group của đơn vị.
export function makeBlobShadow(size, opacity = 0.45) {
  const m = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity, depthWrite: false }));
  m.scale.set(size, 1, size);
  m.position.y = 0.06;
  m.renderOrder = -1;
  m.userData.baseOpacity = opacity;
  m.userData.size = size;
  return m;
}

// Hộp kích thước (w, h, d) tại (x, y, z) gắn vào parent
export function box(parent, mat, w, h, d, x = 0, y = 0, z = 0, shadow = false) {
  const m = new THREE.Mesh(unitBox, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

export function stdMat(owner, color, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
  owner.materials.push(m);
  return m;
}

// Mặt: mắt (có đốm sáng), lông mày, miệng.
// mood: 'calm' | 'fierce' (lông mày chéo xuống) | 'proud' (lông mày hơi nhướng)
export function addFace(owner, head, {
  eye = 0x1a1a2a, brow = 0x2a1a10, mouth = 0x6a2a20, mood = 'calm', eyeGlow = null, blush = null
} = {}) {
  const z = 0.64;
  const eyeMat = eyeGlow
    ? new THREE.MeshStandardMaterial({ color: eyeGlow, emissive: eyeGlow, emissiveIntensity: 0.9 })
    : new THREE.MeshBasicMaterial({ color: eye });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshBasicMaterial({ color: brow });
  const mouthMat = new THREE.MeshBasicMaterial({ color: mouth });
  owner.materials.push(eyeMat, shineMat, browMat, mouthMat);

  for (const s of [-1, 1]) {
    box(head, eyeMat, 0.17, 0.24, 0.04, s * 0.28, 0.04, z);
    if (!eyeGlow) box(head, shineMat, 0.06, 0.07, 0.02, s * 0.28 + 0.04, 0.1, z + 0.02);
    const b = box(head, browMat, 0.3, 0.07, 0.04, s * 0.28, 0.26, z);
    // Nhíu mày giận dữ: đầu trong cụp xuống (10/12/2026 sửa: trước xoay ngược dấu -> đầu trong nhếch lên, trông lo lắng)
    if (mood === 'fierce') { b.rotation.z = s * 0.35; b.position.y = 0.24; }
    if (mood === 'proud') { b.rotation.z = s * 0.15; b.position.y = 0.29; }
  }
  const m = box(head, mouthMat, mood === 'fierce' ? 0.34 : 0.26, 0.06, 0.04, 0, -0.27, z);
  if (mood === 'proud') m.scale.x = 0.3;
  if (blush) {
    const blushMat = new THREE.MeshBasicMaterial({ color: blush });
    owner.materials.push(blushMat);
    for (const s of [-1, 1]) box(head, blushMat, 0.2, 0.09, 0.03, s * 0.44, -0.16, z - 0.005);
  }
}

// Giày: bọc phần dưới ống chân
export function addBoots(owner, mat) {
  for (const shin of [owner.leftShin, owner.rightShin]) {
    box(shin, mat, 1.08, 0.45, 1.08, 0, -0.3, 0);
    box(shin, mat, 1.02, 0.22, 0.4, 0, -0.42, 0.62); // mũi giày
  }
}

// Ống tay áo / găng: bọc phần cổ tay
export function addCuffs(owner, mat, h = 0.22, y = -0.5) {
  for (const arm of [owner.leftArm, owner.rightArm]) box(arm, mat, 1.08, h, 1.08, 0, y, 0);
}
