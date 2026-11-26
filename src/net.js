import Peer from 'peerjs';

// ========================================================
// CHƠI VỚI BẠN QUA MẠNG - PHÒNG 5 CHỮ SỐ (không cần đăng nhập)
// Hai trình duyệt nối thẳng với nhau (WebRTC) qua PeerJS.
// Máy chủ PeerJS công cộng (miễn phí) chỉ dùng để 2 bên tìm thấy nhau bằng mã phòng;
// dữ liệu trận đấu đi thẳng giữa 2 máy, không qua máy chủ nào của mình.
//   Chủ phòng: create()  -> nhận mã 5 số, chờ bạn vào
//   Người vào: join(mã)  -> nối tới chủ phòng
// ========================================================

const ID_PREFIX = 'lifearena-room-';   // tránh trùng mã với ứng dụng khác dùng chung máy chủ PeerJS
const PING_INTERVAL = 1000;

export function randomRoomCode() {
  return String(10000 + Math.floor(Math.random() * 90000)); // 5 chữ số, không bắt đầu bằng 0
}

export function isValidRoomCode(code) {
  return /^[1-9]\d{4}$/.test(String(code).trim());
}

// Thông báo lỗi PeerJS -> tiếng Việt dễ hiểu
function describeError(err) {
  switch (err?.type) {
    case 'peer-unavailable': return 'Không tìm thấy phòng này. Kiểm tra lại mã, hoặc chủ phòng đã thoát.';
    case 'unavailable-id': return 'Mã phòng đang bị dùng.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed': return 'Không kết nối được máy chủ tìm phòng. Kiểm tra mạng rồi thử lại.';
    case 'browser-incompatible': return 'Trình duyệt này không hỗ trợ chơi qua mạng.';
    default: return `Lỗi kết nối (${err?.type || err?.message || 'không rõ'}).`;
  }
}

export class NetRoom {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.role = null;        // 'host' | 'guest'
    this.code = null;
    this.ping = null;        // ms
    this.pingTimer = null;
    this.closed = false;

    // Callback cho giao diện / trận đấu
    this.onStatus = null;    // (text, kind: 'wait' | 'ok' | 'error')
    this.onConnected = null; // ()
    this.onMessage = null;   // (msg) - mọi tin nhắn không phải ping
    this.onPing = null;      // (ms)
    this.onDisconnected = null;
  }

  get connected() {
    return !!(this.conn && this.opened && this.conn.open);
  }

  status(text, kind = 'wait') {
    this.onStatus?.(text, kind);
  }

  // ---------- CHỦ PHÒNG ----------
  // Thử lần lượt vài mã ngẫu nhiên phòng khi mã bị trùng
  create(preferredCode = null, attempts = 5) {
    this.role = 'host';
    const code = preferredCode && isValidRoomCode(preferredCode) ? String(preferredCode) : randomRoomCode();
    this.status('Đang tạo phòng...');
    this.destroyPeer();
    const peer = new Peer(ID_PREFIX + code);
    this.peer = peer;
    peer.on('open', () => {
      this.code = code;
      this.status(`Phòng ${code} đã sẵn sàng. Gửi mã này cho bạn của bạn.`);
    });
    peer.on('connection', (conn) => {
      // Phòng 1v1: đã có người thì từ chối người thứ 2
      if (this.connected) {
        conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); });
        return;
      }
      this.attach(conn);
    });
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id' && attempts > 1) {
        this.create(null, attempts - 1); // trùng mã: đổi mã khác
        return;
      }
      this.status(describeError(err), 'error');
    });
    peer.on('disconnected', () => {
      // Mất kết nối máy chủ tìm phòng (không ảnh hưởng trận đang đấu) -> thử nối lại để người khác còn vào được
      if (!this.closed && !this.peer.destroyed) this.peer.reconnect();
    });
  }

  // Mở lại đúng mã phòng cũ (sau khi tải trang vào trận). Máy chủ PeerJS có thể chưa kịp
  // giải phóng mã của trang trước -> thử lại mỗi giây.
  reopen(code, tries = 20) {
    this.role = 'host';
    this.destroyPeer();
    const peer = new Peer(ID_PREFIX + code);
    this.peer = peer;
    peer.on('open', () => {
      this.code = code;
      this.status(`Phòng ${code}: đang chờ bạn của bạn vào trận...`);
    });
    peer.on('connection', (conn) => {
      if (this.connected) { conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); }); return; }
      this.attach(conn);
    });
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id' && tries > 1 && !this.closed) {
        this.status('Đang mở lại phòng...');
        setTimeout(() => !this.closed && this.reopen(code, tries - 1), 1000);
        return;
      }
      this.status(describeError(err), 'error');
    });
    peer.on('disconnected', () => { if (!this.closed && !peer.destroyed) peer.reconnect(); });
  }

  // ---------- NGƯỜI VÀO PHÒNG ----------
  // retries: số lần thử lại khi chưa thấy phòng (lúc vào trận, chủ phòng có thể mở lại phòng chậm hơn)
  join(code, retries = 0) {
    code = String(code).trim();
    if (!isValidRoomCode(code)) {
      this.status('Mã phòng gồm 5 chữ số (VD: 48213).', 'error');
      return;
    }
    this.role = 'guest';
    this.code = code;
    this.status(`Đang tìm phòng ${code}...`);
    this.destroyPeer();
    const peer = new Peer();
    this.peer = peer;
    let failed = false;
    peer.on('open', () => {
      // JSON: nhẹ máy hơn định dạng nhị phân mặc định (gói nhỏ, gửi 20 lần/giây)
      const conn = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'json' });
      this.attach(conn);
      // Không có phản hồi trong 10 giây: coi như không vào được
      setTimeout(() => {
        if (!failed && !this.connected && this.peer === peer && !this.closed) {
          if (retries > 0) { this.join(code, retries - 1); return; }
          this.status('Không vào được phòng (quá thời gian). Kiểm tra lại mã rồi thử lại.', 'error');
        }
      }, 10000);
    });
    peer.on('error', (err) => {
      failed = true;
      if (err.type === 'peer-unavailable' && retries > 0 && !this.closed) {
        this.status('Đang chờ chủ phòng...');
        setTimeout(() => !this.closed && this.join(code, retries - 1), 1500);
        return;
      }
      this.status(describeError(err), 'error');
    });
  }

  // ---------- KÊNH DỮ LIỆU ----------
  attach(conn) {
    this.conn = conn;
    this.opened = false;
    conn.on('open', () => {
      if (this.conn !== conn) return;
      this.opened = true;
      this.status(this.role === 'host' ? 'Bạn của bạn đã vào phòng!' : `Đã vào phòng ${this.code}!`, 'ok');
      this.startPing();
      this.onConnected?.();
    });
    conn.on('data', (msg) => { if (this.conn === conn) this.handle(msg); });
    // Chỉ coi là mất kết nối khi đúng kênh đang dùng và kênh đó đã từng mở
    conn.on('close', () => { if (this.conn === conn) this.lost(); });
    conn.on('error', () => { if (this.conn === conn) this.lost(); });
  }

  handle(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ping') { this.send({ t: 'pong', ts: msg.ts }); return; }
    if (msg.t === 'pong') {
      this.ping = Math.round(performance.now() - msg.ts);
      this.onPing?.(this.ping);
      return;
    }
    if (msg.t === 'full') {
      this.status('Phòng đã đủ 2 người.', 'error');
      return;
    }
    this.onMessage?.(msg);
  }

  send(msg) {
    if (this.connected) this.conn.send(msg);
  }

  // Số byte đang chờ gửi trên kênh dữ liệu (mạng chậm thì tăng dần)
  get backlog() {
    return this.conn?.dataChannel?.bufferedAmount ?? 0;
  }

  startPing() {
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => this.send({ t: 'ping', ts: performance.now() }), PING_INTERVAL);
    this.send({ t: 'ping', ts: performance.now() });
  }

  lost() {
    if (this.closed) return;
    const wasConnected = this.opened;
    clearInterval(this.pingTimer);
    this.conn = null;
    this.opened = false;
    this.ping = null;
    if (wasConnected) {
      this.status(this.role === 'host' ? 'Bạn của bạn đã rời phòng. Đang chờ người khác vào...' : 'Mất kết nối với chủ phòng.', 'error');
      this.onDisconnected?.();
    }
  }

  destroyPeer() {
    clearInterval(this.pingTimer);
    this.conn = null;      // xoá trước để sự kiện 'close' của kênh cũ bị bỏ qua
    this.opened = false;
    if (this.peer && !this.peer.destroyed) this.peer.destroy();
    this.peer = null;
  }

  close() {
    this.closed = true;
    this.destroyPeer();
  }
}
