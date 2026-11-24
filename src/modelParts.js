import * as THREE from 'three';

// ========================================================
// CHI TIẾT MÔ HÌNH DÙNG CHUNG (mặt, tóc, giày...) - phong cách khối vuông
// Đầu nhân vật là hộp 1.25 (mặt trước ở z = +0.625), thân 2 x 2 x 1, tay/chân 1 x 1.
// Mọi vật liệu tạo ra được đưa vào owner.materials để mờ đi khi núp trong bụi cỏ.
// ========================================================

const unitBox = new THREE.BoxGeometry(1, 1, 1);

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
    if (mood === 'fierce') b.rotation.z = s * -0.35;  // nhíu mày giận dữ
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
