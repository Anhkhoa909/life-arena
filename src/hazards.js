// ========================================================
// VÙNG NGUY HIỂM (để bot né chiêu)
// Mỗi tướng có dodgeHazards(): danh sách chiêu đang bay / đang nạp có thể né được.
// Mỗi vùng: { ref, hits(pos, r), timeTo(pos) }
//   ref    : vật thể ổn định của chiêu đó (để bot chỉ "tung xu" né 1 lần cho mỗi chiêu)
//   hits   : vị trí pos (bán kính thân r) có bị trúng không
//   timeTo : còn bao lâu chiêu chạm tới pos (giây)
// Chiêu tức thời (Dậm Đất, Gầm Thét, Thánh Vực...) và đòn đánh thường không né được -> không khai báo.
// ========================================================

// Đạn bay thẳng: từ `from` theo `dir` (đã chuẩn hoá), còn bay thêm `reach` mét, nửa bề rộng `half`
export function lineHazard(ref, from, dir, reach, half, speed) {
  const fx = from.x, fz = from.z, dx = dir.x, dz = dir.z;
  return {
    ref,
    dir: { x: dx, z: dz }, // hướng bay: bot ưu tiên né vuông góc với hướng này
    hits(pos, r) {
      const tx = pos.x - fx, tz = pos.z - fz;
      const along = tx * dx + tz * dz;
      if (along < -(half + r) || along > reach + half + r) return false;
      return Math.abs(tx * dz - tz * dx) <= half + r;
    },
    timeTo(pos) {
      const along = (pos.x - fx) * dx + (pos.z - fz) * dz;
      return Math.max(0, along) / speed;
    }
  };
}

// Vụ nổ hình tròn sau `time` giây
export function circleHazard(ref, center, radius, time) {
  const cx = center.x, cz = center.z;
  return {
    ref,
    hits(pos, r) {
      const x = pos.x - cx, z = pos.z - cz;
      return x * x + z * z <= (radius + r) * (radius + r);
    },
    timeTo() { return Math.max(0, time); }
  };
}

// Vùng hình bất kỳ (tia hình loa, mưa tên...): hàm kiểm tra riêng.
// telegraph: chiêu có vệt báo trên mặt đất & thời gian chờ dài -> bot phản xạ chậm như người
// (telegraphReaction) thay vì phản xạ tức thì (người dùng: bot chạy ra khỏi Mặt Trời quá nhanh)
export function shapeHazard(ref, hitsFn, time, telegraph = false) {
  return { ref, telegraph, hits: hitsFn, timeTo() { return Math.max(0, time); } };
}
