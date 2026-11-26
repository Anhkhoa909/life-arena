import * as THREE from 'three';

export class InputManager {
  // targets: World (trận đấu) hoặc 1 đơn vị lẻ - nơi chiêu thức tìm mục tiêu
  constructor(canvasElement, camera, character, vfx, targets, indicators, shakeCamera = null) {
    this.canvas = canvasElement;
    this.camera = camera;            // THREE camera: dùng để raycast chuột
    this.shakeCamera = shakeCamera;  // MOBA camera: có addShake() cho rung màn hình
    this.character = character;
    this.vfx = vfx;
    this.targets = targets;
    this.indicators = indicators;
    this.enabled = true;             // tắt khi trận đấu kết thúc

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      jump: false,
      block: false
    };

    this.aimingSkill = null;
    this.isMobile = false;           // điều khiển cảm ứng (joystick + nút) thay cho chuột
    this.touchMove = new THREE.Vector2(); // hướng joystick (x: phải, y: lên), độ lớn 0..1
    this.mouseHeld = false;          // đang giữ chuột trái
    this.mouseHeldTime = 0;          // đã giữ bao lâu (Bạo Quân: giữ lâu = tụ Hào Quang)

    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.raycaster = new THREE.Raycaster();
    this.mouseNDC = new THREE.Vector2();
    this.mouseGroundPoint = new THREE.Vector3();

    this.initListeners();
  }

  // Nhả hết phím / chuột (rời cửa sổ, chuyển tab): trình duyệt không gửi keyup cho phím đang giữ
  // -> không nhả thì nhân vật chạy mãi (nhất là khi trận vẫn chạy ở tab ẩn lúc chơi qua mạng)
  releaseAll() {
    for (const k of Object.keys(this.keys)) this.keys[k] = false;
    this.mouseHeld = false;
    this.mouseHeldTime = 0;
    this.touchMove.set(0, 0);
    this.character?.setGathering?.(false);
    this.cancelAiming();
  }

  initListeners() {
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (!this.enabled) return;

      if (code === 'KeyW' || code === 'ArrowUp') this.keys.forward = true;
      if (code === 'KeyS' || code === 'ArrowDown') this.keys.backward = true;
      if (code === 'KeyA' || code === 'ArrowLeft') this.keys.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.keys.sprint = true;
      if (code === 'Space') {
        this.keys.jump = true;
        this.character.jump();
      }
      if (code === 'KeyQ') {
        this.handleDash();
      }
      if (code === 'KeyF') {
        this.keys.block = true;
        this.character.isBlocking = true;
      }

      // Hỗ trợ cả Z/X/C và phím số 1/2/3
      // Chỉ bắt đầu ngắm khi đủ điều kiện tung (hồi chiêu, năng lượng, còn sống)
      if ((code === 'KeyZ' || code === 'Digit1') && !e.repeat && this.character.canCast('Z')) {
        this.startAiming('Z');
      }
      if ((code === 'KeyX' || code === 'Digit2') && !e.repeat && this.character.canCast('X')) {
        this.startAiming('X');
      }
      if ((code === 'KeyC' || code === 'Digit3') && !e.repeat && this.character.canCast('C')) {
        this.startAiming('C');
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;

      if (code === 'KeyW' || code === 'ArrowUp') this.keys.forward = false;
      if (code === 'KeyS' || code === 'ArrowDown') this.keys.backward = false;
      if (code === 'KeyA' || code === 'ArrowLeft') this.keys.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.keys.sprint = false;
      if (code === 'Space') this.keys.jump = false;
      if (code === 'KeyF') {
        this.keys.block = false;
        this.character.isBlocking = false;
      }

      if ((code === 'KeyZ' || code === 'Digit1') && this.aimingSkill === 'Z') {
        this.releaseCastSkill('Z');
      }
      if ((code === 'KeyX' || code === 'Digit2') && this.aimingSkill === 'X') {
        this.releaseCastSkill('X');
      }
      if ((code === 'KeyC' || code === 'Digit3') && this.aimingSkill === 'C') {
        this.releaseCastSkill('C');
      }
    });

    window.addEventListener('mousemove', (e) => {
      this.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.updateMouseGroundPoint();

      if (this.aimingSkill && this.indicators) {
        this.indicators.update(this.character.position, this.mouseGroundPoint);
      }
    });

    window.addEventListener('mousedown', (e) => {
      // Bấm chuột trái vào sàn đấu: Đấm thường nếu không đang ngắm chiêu
      if (!this.enabled || this.isMobile) return; // điện thoại: dùng nút cảm ứng
      if (e.button === 0) {
        this.mouseHeld = true;
        this.mouseHeldTime = 0;
        this.attackTowardMouse();
      } else if (e.button === 2) {
        // Chuột phải: Hủy ngắm chiêu
        if (this.aimingSkill) {
          this.cancelAiming();
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.releaseHold();
    });
    window.addEventListener('blur', () => this.releaseHold());

    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Đánh thường về phía chuột (nếu không đang ngắm chiêu)
  attackTowardMouse() {
    if (!this.enabled || this.aimingSkill || !this.character.canAct) return;
    this.updateMouseGroundPoint();
    const toMouse = this.mouseGroundPoint.clone().sub(this.character.position);
    toMouse.y = 0;
    if (toMouse.lengthSq() > 0.05) {
      const aimAngle = Math.atan2(toMouse.x, toMouse.z);
      this.character.facingAngle = aimAngle;
      this.character.currentYaw = aimAngle;
    }
    this.character.punch(this.vfx, this.targets);
  }

  releaseHold() {
    this.mouseHeld = false;
    this.character.setGathering?.(false);
  }

  // Giữ chuột trái quá ngưỡng: tướng có nội tại tụ sáng (Bạo Quân) bắt đầu tụ.
  // Tướng khác: giữ chuột không làm gì thêm (mỗi lần bấm = 1 đòn).
  updateHold(dt) {
    // Xạ thủ (Tiễn Nữ): giữ chuột trái = bắn liên tục theo nhịp tốc đánh
    if (this.character.autoFire) {
      if (this.enabled && this.mouseHeld && !this.isMobile && !this.aimingSkill && this.character.attackCooldown <= 0) {
        this.attackTowardMouse();
      }
      return;
    }
    if (!this.character.setGathering) return;
    if (this.mouseHeld) this.mouseHeldTime += dt;
    const threshold = this.character.kit.PASSIVE?.holdThreshold ?? 0.3;
    this.character.setGathering(this.enabled && this.mouseHeld && !this.aimingSkill && this.mouseHeldTime >= threshold);
  }

  startAiming(skillKey) {
    this.aimingSkill = skillKey;
    if (this.indicators) {
      this.indicators.show(skillKey, !!this.character.isRecast?.(skillKey));
      this.indicators.update(this.character.position, this.mouseGroundPoint);
    }
  }

  cancelAiming() {
    this.aimingSkill = null;
    if (this.indicators) {
      this.indicators.hide();
    }
  }

  releaseCastSkill(skillKey) {
    this.directCast(skillKey);
  }

  // Tung chiêu tại điểm cho trước (nút cảm ứng tự tính điểm ngắm, không dùng chuột)
  castAt(skillKey, point) {
    if (!this.enabled) return;
    this.mouseGroundPoint.copy(point);
    this.directCast(skillKey, false);
  }

  directCast(skillKey, useMouse = true) {
    if (!this.enabled) return;
    if (useMouse) this.updateMouseGroundPoint();
    const cam = this.shakeCamera;
    try {
      // Mỗi tướng tự giới hạn tầm / hướng theo bộ chiêu của mình
      this.character.castSkill(skillKey, this.mouseGroundPoint.clone(), this.vfx, this.targets, cam);
    } finally {
      // Luôn tắt chỉ báo, kể cả khi chiêu gặp lỗi
      this.cancelAiming();
    }
  }

  updateMouseGroundPoint() {
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const target = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, target);
    if (hit) {
      this.mouseGroundPoint.copy(target);
    }
  }

  handleDash() {
    if (!this.enabled || !this.character.canAct) return;
    const { moveDir, hasInput } = this.getMovementVector();
    let dashDir = new THREE.Vector3();

    if (hasInput) {
      dashDir.copy(moveDir);
      this.character.facingAngle = Math.atan2(dashDir.x, dashDir.z);
    } else if (this.isMobile) {
      // Điện thoại không có chuột: lướt theo hướng đang nhìn
      dashDir.set(Math.sin(this.character.facingAngle), 0, Math.cos(this.character.facingAngle));
    } else {
      this.updateMouseGroundPoint();
      const toMouse = this.mouseGroundPoint.clone().sub(this.character.position);
      toMouse.y = 0;
      if (toMouse.lengthSq() > 0.1) {
        dashDir.copy(toMouse).normalize();
        this.character.facingAngle = Math.atan2(dashDir.x, dashDir.z);
      } else {
        dashDir.set(Math.sin(this.character.facingAngle), 0, Math.cos(this.character.facingAngle));
      }
    }

    this.character.dash(dashDir, this.vfx);
  }

  // Trục màn hình trên mặt đất: lên màn hình = camForward, sang phải = camRight
  getCameraAxes() {
    const camForward = new THREE.Vector3();
    this.camera.getWorldDirection(camForward);
    camForward.y = 0;
    camForward.normalize();
    const camRight = new THREE.Vector3();
    camRight.crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize();
    return { camForward, camRight };
  }

  getMovementVector() {
    const { camForward, camRight } = this.getCameraAxes();
    const moveDir = new THREE.Vector3();

    if (this.keys.forward) moveDir.add(camForward);
    if (this.keys.backward) moveDir.sub(camForward);
    if (this.keys.right) moveDir.add(camRight);
    if (this.keys.left) moveDir.sub(camRight);

    // Joystick cảm ứng: đẩy sát mép thì chạy nhanh
    const stick = this.touchMove.length();
    let sprint = this.keys.sprint;
    if (stick > 0.15) {
      moveDir.addScaledVector(camForward, this.touchMove.y).addScaledVector(camRight, this.touchMove.x);
      if (stick > 0.92) sprint = true;
    }

    const hasInput = (moveDir.lengthSq() > 0.001);
    if (hasInput) {
      moveDir.normalize();
    }

    return {
      moveDir,
      hasInput,
      isSprinting: sprint
    };
  }
}
