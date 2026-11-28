# TODO – Việc cần làm (Life Arena)

> File này giữ **việc chưa làm** để `Achive.md` chỉ ghi **việc đã xong**.
> Cách dùng:
> - Có việc mới / ý tưởng để sau → thêm vào đây, không ghi vào `Achive.md`.
> - Làm xong một việc → **xoá dòng đó ở đây**, rồi ghi 1 mục ngắn vào `Achive.md`.
> - Mỗi dòng 1 việc, ngắn gọn; chi tiết dài (thiết kế, phân tích) để trong mục con.

## Đang chờ người dùng
- [ ] Tên thật 7 vị vua (sự kiện Ngục Linh Hồn).
- [ ] Ruby: làm cửa hàng (skin / tướng) khi người dùng muốn.

## LIFEQUEST (repo khác: `D:\NewHorizons20001`)
- [ ] Phát mã `LQ-G…` khi xong Chương 2 (`LQPast.isDone()`).
- [ ] Ô nhập mã `LA-A…` → trang phục Shine Emperor Aris (dùng chung `giftCode.js`).

## Chơi thử thật để kiểm chứng cân bằng
- [ ] Ảnh Sát: bot chưa biết hết mẹo ngắm X / Z ra sau lưng; xem Tiễn Nữ có khắc chế quá không (bot 0-10).
- [ ] Hỏa Quyền: chơi lại sau buff.
- [ ] Bạo Quân: bot Khó vẫn 19% – xem có yếu thật không (bot chơi Bạo Quân kém người).
- [ ] Ma Quân: bot Khó vẫn thắng 98% sau 3 lần giảm → có thể do bot Khó combo quá chuẩn hơn là chỉ số.
- [ ] Vạn Thú: chơi thử lần 2.
- [ ] Pháp Sư mới (cầu đuổi + Xóa Trắng 7m): bot đấu bot vẫn 25%; Tiễn Nữ 79% áp đảo (xem lại).
- [ ] Vàng & đồ: xem 2 pháp sư (Hư Thanh, Vạn Thú) có bị yếu đi vì đồ không (bot Thường 8-15%).
- [ ] Các thay đổi cân bằng ở mục 20 ([archive/2026-11-23_26.md](archive/2026-11-23_26.md)).
- [ ] 3 mức độ khó: chỉnh lại số nếu cần.

## Cân bằng / chỉnh số
- [ ] Xem lại sát thương đấm thường của Đấu Sĩ.
- [ ] Tăng hồi chiêu cuối (lưu ý quy tắc hồi chiêu ≤ 8s).

## Chơi qua mạng
- [ ] Thử thật 2 nhà (2 mạng khác nhau) trên Netlify sau khi sửa ping; nếu trễ khó chịu → thêm dự đoán di chuyển phía khách.
- [ ] Chủ phòng rớt mạng / thoát game → trận dừng cho khách (trận chạy trên máy chủ phòng).
- [ ] Mạng chặn kết nối trực tiếp → cần máy chủ trung chuyển (TURN).

## Chế độ 2v2 (đã bàn 26/11/2026, để làm sau)
Người dùng chọn 2v2 thay vì 3v3 (thực tế chỉ 2-4 người chơi). **Chưa chốt:** kiểu ai chơi với ai.
- Bản đồ: ~~nới rộng + thêm bụi cỏ~~ xong 28/11 (giữa hình thoi 62m, 6 bụi cỏ).
- [ ] Chơi thử bản đồ hình thoi: bot có tận dụng cánh thoi / bụi mới không; tướng tầm xa có được lợi quá không.
- Điều kiện thắng: chết đủ số mạng (có thể 7 → ~10 mạng cho cả đội).
- [ ] **Bước 1 (nặng nhất):** nền tảng nhiều tướng mỗi phe – hiện code giả định 1 tướng/phe (`world.champion(team)`, bot chỉ nhìn "đối thủ duy nhất", `HostSync`/`GuestSync` chỉ có `blue`/`red`, tỉ số theo phe). Bot chọn mục tiêu trong nhiều kẻ địch, thanh máu / tỉ số cho 4 tướng, bot đồng đội biết đi theo & hỗ trợ.
- [ ] Bước 2: chơi một mình – bạn + bot vs 2 bot.
- [ ] Bước 3: qua mạng 2 máy – hai bạn cùng phe vs 2 bot, hoặc mỗi bạn kèm 1 bot.
- [ ] Bước 4: phòng 4 người thật (chủ phòng gửi cho 3 khách) – chỉ khi nhóm đủ người chơi thường xuyên.
- Sau khi có 2v2: tướng hỗ trợ (hồi máu, khiên) mới có giá trị; có thể mở lại hệ thống lên cấp.

## Hoãn
- **Hệ thống lên cấp:** bản đồ 1v1 một đường dễ lăn cầu tuyết. Chỉ làm khi có bản đồ đông người hơn (2v2 / 3v3, nhiều đường).

---

## Giữ `Achive.md` gọn (tránh quá tải)
28/11/2026: đã tách 23–26/11 sang `archive/2026-11-23_26.md` → `Achive.md` còn ~44 KB / 233 dòng.
- [ ] Mỗi mục trong `Achive.md` tối đa ~5-8 dòng: **làm gì · số liệu chốt · kết quả test**. Bỏ quá trình thử-sai, chi tiết code đã nằm trong git.
- [ ] Không chép lại danh sách việc cần làm vào `Achive.md` – chỉ để ở file này.
- [x] Tách nhật ký cũ ra thư mục `archive/` theo đợt; `Achive.md` giữ phần gần nhất + mục lục trỏ sang file cũ.
- [ ] Số liệu chỉ số tướng không ghi lặp trong nhật ký – nguồn chuẩn là `src/skillConfig.js`.
- [ ] Khi `Achive.md` vượt ~300 dòng → chuyển phần cũ sang `archive/`.
