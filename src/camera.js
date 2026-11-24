import * as THREE from 'three';

// ========================================================
// CAMERA GÓC NHÌN THỨ 3 KIỂU ARENA OF VALOR (LIÊN QUÂN)
// - Nhìn chéo 45°: nhà phe mình ở GÓC TRÁI DƯỚI, nhà địch ở GÓC PHẢI TRÊN
//   (đường đi chạy chéo từ dưới-trái lên trên-phải màn hình).
// - Nhìn dốc từ trên xuống (~50°), góc mở hẹp như Liên Quân.
// - Tướng đứng hơi thấp hơn giữa màn hình để thấy nhiều phía trước (về phía địch).
// - Ngắm chiêu tầm xa: camera lia nhẹ về phía điểm ngắm.
// Phe Xanh (người chơi) ở +Z, phe Đỏ ở -Z.
// ========================================================

export const CAMERA_FOV = 38;          // góc mở dọc (độ)
const DISTANCE = 52;                   // khoảng cách camera tới tướng
const PITCH_DEG = 50;                  // góc nhìn xuống
const AZIMUTH_DEG = 45;                // lệch 45° về phía Đông (+X) -> đường chạy chéo màn hình
const LEAD = 3.0;                      // đẩy tâm nhìn về phía địch (tướng đứng thấp hơn giữa màn hình)
const AIM_PAN = 0.35;                  // khi ngắm: lia camera bao nhiêu phần về điểm ngắm
const AIM_PAN_MAX = 7.0;               // ...nhưng không quá bấy nhiêu mét

export class MOBAIsometricCamera {
  // flip: người chơi phe Đỏ (chơi qua mạng) -> xoay camera 180° để nhà mình vẫn ở góc trái dưới
  constructor(camera, { flip = false } = {}) {
    this.camera = camera;

    const pitchRad = THREE.MathUtils.degToRad(PITCH_DEG);
    const azimuthRad = THREE.MathUtils.degToRad(AZIMUTH_DEG + (flip ? 180 : 0));
    const groundDist = DISTANCE * Math.cos(pitchRad);
    const height = DISTANCE * Math.sin(pitchRad);

    // Camera đặt ở phía Đông-Nam (+X, +Z) của tướng, nhìn về Tây-Bắc
    this.offset = new THREE.Vector3(
      groundDist * Math.sin(azimuthRad),
      height,
      groundDist * Math.cos(azimuthRad)
    );

    // Hướng "lên màn hình" trên mặt đất (ngược hướng offset) -> đẩy tâm nhìn về phía trước
    const up = new THREE.Vector3(-this.offset.x, 0, -this.offset.z).normalize();
    this.lookAtOffset = new THREE.Vector3(0, 1.0, 0).addScaledVector(up, LEAD);

    this.currentPosition = new THREE.Vector3();
    this.currentTarget = new THREE.Vector3();
    this.aimPan = new THREE.Vector3();

    this.shakeIntensity = 0;
  }

  addShake(amount) {
    this.shakeIntensity = Math.min(this.shakeIntensity + amount, 0.3);
  }

  // aimPoint: điểm đang ngắm chiêu (null nếu không ngắm)
  update(dt, targetPosition, aimPoint = null) {
    // Lia về phía điểm ngắm (mượt, có giới hạn)
    const wantPan = new THREE.Vector3();
    if (aimPoint) {
      wantPan.set(aimPoint.x - targetPosition.x, 0, aimPoint.z - targetPosition.z).multiplyScalar(AIM_PAN);
      if (wantPan.length() > AIM_PAN_MAX) wantPan.setLength(AIM_PAN_MAX);
    }
    this.aimPan.lerp(wantPan, Math.min(1, 6.0 * dt));

    const desiredTarget = targetPosition.clone().add(this.lookAtOffset).add(this.aimPan);
    const follow = Math.min(1, 12.0 * dt); // giới hạn để không vọt quá khi FPS thấp
    this.currentTarget.lerp(desiredTarget, follow);

    const desiredCamPos = this.currentTarget.clone().add(this.offset);

    if (this.shakeIntensity > 0.001) {
      desiredCamPos.x += (Math.random() - 0.5) * this.shakeIntensity;
      desiredCamPos.y += (Math.random() - 0.5) * this.shakeIntensity;
      desiredCamPos.z += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.lerp(this.shakeIntensity, 0, 10.0 * dt);
    }

    this.camera.position.lerp(desiredCamPos, follow);
    this.camera.lookAt(this.currentTarget);
  }
}
