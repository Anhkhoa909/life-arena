# TODO – Việc cần làm (Life Arena)

> File này giữ **việc chưa làm** để `Achive.md` chỉ ghi **việc đã xong**.
> Cách dùng:
> - Có việc mới / ý tưởng để sau → thêm vào đây, không ghi vào `Achive.md`.
> - Làm xong một việc → **xoá dòng đó ở đây**, rồi ghi 1 mục ngắn vào `Achive.md`.
> - Mỗi dòng 1 việc, ngắn gọn; chi tiết dài (thiết kế, phân tích) để trong mục con.

## Đang chờ người dùng
- [ ] Tên thật 7 vị vua (sự kiện Ngục Linh Hồn).
- [ ] Ruby: làm cửa hàng (skin / tướng) khi người dùng muốn.

## Sự kiện Đại Tiệc Thiên Tài (thiết kế: [docs/su-kien-dai-tiec-nam-thien-tai.md](docs/su-kien-dai-tiec-nam-thien-tai.md))
- Hồi 1–4 + trận cuối Vocalt xong (10–11/12).
- [ ] Chơi thử Đêm Săn: chỉ thấy 13m mà bot Khó +20% máu có quá khó không (bot vẫn thấy người chơi).
- [ ] Chơi thử Đấu Danh Dự: không lính thì vàng ít, 3 mạng có quá nhanh / bot Khó quá mạnh không.
- [ ] Chơi thử Giao Kèo: vàng x2 cả hai bên, có làm trận quá nhanh / bot Khó quá mạnh không.
- [ ] Chơi thử trận cuối Vocalt: Ấn Ký Tím 10s / nổ 12% máu có quá gắt không; tướng tầm gần có kịp đánh trúng trong 3s không (chỉnh `MARK_RULE` trong galaEvent.js).
- [ ] Phần kết "Hai Mươi Năm Sau" (chọn 1 trong 3 skin thiên tài) → Phiên Đấu Giá.
- [ ] Chơi thử Kirra: sim 41% (thua trắng Tiễn Nữ / Ma Quân / Hỏa Quyền); cầm tay có quá mạnh không (máu 3600, Z/X 4.5s).
- [ ] Chơi thử Thử Thách Vũ Hội Mặt Nạ: bot Khó +20% máu +10% sát thương có quá khó cho hồi đầu không.
- [ ] Skin Bậc 1 "Venkai Morra · Nữ Chúa Dạ Tiệc" cho Kirra: ra sau (sự kiện / bán riêng).

## Tướng để sau
- [ ] Thân ghép khối (`src/blockBody.js`) cho 7 tướng còn lại: đã có Terro, Rokka, Solva, Selyx, Venya (cả skin), Fera. Tiếp theo: nhóm mặc váy (Gelia, Campa), tà áo dùng `clothPanel` / `swayCloth`, váy xếp tầng xem `skirtTiers` của Venya.
- [ ] `test_online` chập chờn: mục 2v2 đối đầu "máu 4 tướng khớp (lệch < 400)" thỉnh thoảng rớt (đo 20/12: bản trước Selyx 1/16, bản sau 2/16 lần chạy; lệch 1700-2200). Xem là lệch máu thật giữa 2 máy hay do chụp đúng lúc tướng vừa trúng đòn / hồi sinh.
- [ ] **Oriaris Aris** làm tướng riêng (không làm skin): thuật gia mạnh nhất, bộ chiêu **không dựa vào sát thương to** (khống chế, đọc trận, phản đòn...); ấn ký tím của Vocalt có thể làm nội tại. Ra ở sự kiện sau Đại Tiệc.

## LIFEQUEST (repo khác: `D:\NewHorizons20001`)
- [ ] Phát mã `LQ-G…` khi xong Chương 2 (`LQPast.isDone()`).
- [ ] Ô nhập mã `LA-A…` → trang phục Shine Emperor Aris (dùng chung `giftCode.js`).

## Chơi thử thật để kiểm chứng cân bằng
- [ ] Ảnh Sát: bot chưa biết hết mẹo ngắm X / Z ra sau lưng; xem Tiễn Nữ có khắc chế quá không (bot 0-10).
- [ ] Hỏa Quyền: chơi lại sau buff.
- [ ] Bạo Quân: bot Khó vẫn 19% – xem có yếu thật không (bot chơi Bạo Quân kém người).
- [ ] Ma Quân: bot Khó vẫn thắng 98% sau 3 lần giảm → có thể do bot Khó combo quá chuẩn hơn là chỉ số.
- [ ] Vạn Thú: chơi thử lần 2.
- [ ] Hắc Giông (làm lại 29/11 - Hoá Huyết Long): chơi thử – nộ đầy có nhanh / chậm quá không, rồng 5s đủ đã chưa; lặn 2s ~47m có quá dễ chạy thoát không; sim bot 64%.
- [ ] Pháp Sư mới (cầu đuổi + Xóa Trắng 7m): bot đấu bot vẫn 25%; Tiễn Nữ 79% áp đảo (xem lại).
- [ ] Vàng & đồ: xem 2 pháp sư (Hư Thanh, Vạn Thú) có bị yếu đi vì đồ không (bot Thường 8-15%).
- [ ] Các thay đổi cân bằng ở mục 20 ([archive/2026-11-23_26.md](archive/2026-11-23_26.md)).
- [ ] 3 mức độ khó: chỉnh lại số nếu cần.

## Cân bằng / chỉnh số
- [ ] Tốc chạy chung 12 (11/12, bỏ Shift chạy nhanh + Space nhảy): chơi thử nhịp trận; Bạo Quân C (chậm 35% + khoá lướt) ở gần giờ khó né hơn - xem có quá mạnh không. Chỉnh `RUN_BLEND` trong skillConfig.js.
- [ ] Xem lại sát thương đấm thường của Đấu Sĩ.
- [ ] Tăng hồi chiêu cuối (lưu ý quy tắc hồi chiêu ≤ 8s).

## Chơi qua mạng
- [ ] Thử thật 2 nhà (2 mạng khác nhau) trên Netlify sau khi sửa ping; nếu trễ khó chịu → thêm dự đoán di chuyển phía khách.
- [ ] Chủ phòng rớt mạng / thoát game → trận dừng cho khách (trận chạy trên máy chủ phòng).
- [ ] Mạng chặn kết nối trực tiếp → cần máy chủ trung chuyển (TURN).

## Chế độ 2v2 (đã bàn 26/11/2026, để làm sau)
Người dùng chọn 2v2 thay vì 3v3 (thực tế chỉ 2-4 người chơi). **Chưa chốt:** kiểu ai chơi với ai.
- Bản đồ: ~~nới rộng + thêm bụi cỏ~~ xong 28/11 (giữa hình thoi 62m, 6 bụi cỏ).
- [ ] Chơi thử bản đồ hình thoi (29/11 nới lên 88m): bot có tận dụng cánh thoi / bụi mới không; tướng tầm xa có được lợi quá không (sim: Tiễn Nữ 56 -> 76%, Băng Tâm 30 -> 13%).
- Điều kiện thắng: chết đủ số mạng (có thể 7 → ~10 mạng cho cả đội).
- Bước 1 + 2 (bạn + bot vs 2 bot): xong 28/11 (`?mode=2v2`, đội 12 mạng).
- [ ] Chơi thử 2v2 thật: bot đồng đội đi theo / hỗ trợ có hợp lý không; 12 mạng có dài / ngắn quá không.
- Bước 3 (qua mạng 2 máy): xong 28/11 – bảng phòng có "Kiểu trận": 1v1 / 2v2 Cùng phe / 2v2 Đối đầu.
- [ ] Thử thật 2v2 qua mạng 2 nhà: chủ phòng chạy 2 bot + cả trận → máy chủ phòng yếu có giật không.
- [ ] Bước 4: phòng 4 người thật (chủ phòng gửi cho 3 khách) – chỉ khi nhóm đủ người chơi thường xuyên.
- Sau khi có 2v2: tướng hỗ trợ (hồi máu, khiên) mới có giá trị; có thể mở lại hệ thống lên cấp.

## Hoãn
- **Hệ thống lên cấp:** bản đồ 1v1 một đường dễ lăn cầu tuyết. Chỉ làm khi có bản đồ đông người hơn (2v2 / 3v3, nhiều đường).

---

## Giữ `Achive.md` gọn (tránh quá tải)
28/11/2026: đã tách 23–26/11 sang `archive/2026-11-23_26.md` → `Achive.md` còn ~44 KB / 233 dòng.
10/12/2026: tách 27/11 (mục 53–77) sang `archive/2026-11-27.md` → `Achive.md` còn 112 dòng.
- [ ] Mỗi mục trong `Achive.md` tối đa ~5-8 dòng: **làm gì · số liệu chốt · kết quả test**. Bỏ quá trình thử-sai, chi tiết code đã nằm trong git.
- [ ] Không chép lại danh sách việc cần làm vào `Achive.md` – chỉ để ở file này.
- [x] Tách nhật ký cũ ra thư mục `archive/` theo đợt; `Achive.md` giữ phần gần nhất + mục lục trỏ sang file cũ.
- [ ] Số liệu chỉ số tướng không ghi lặp trong nhật ký – nguồn chuẩn là `src/skillConfig.js`.
- [ ] Khi `Achive.md` vượt ~300 dòng → chuyển phần cũ sang `archive/`.
