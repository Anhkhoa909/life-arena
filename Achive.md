# Achive – Nhật ký dự án Life Arena

## Nhật ký cũ
- [23/11 → 26/11/2026 · mục 1–52](archive/2026-11-23_26.md): nền tảng, 1v1, 7 tướng đầu, bot, chơi qua mạng, vàng & đồ.
- Việc cần làm: [TODO.md](TODO.md).

## Ngày 27/11/2026

### 53. Ghép đồ: món rẻ là nguyên liệu của món lớn
- Người dùng: món rẻ phải cần thiết để lên món lớn, không món nào thừa.
- Cây đồ 3 bậc (`ITEMS[].from`): 11 món rẻ (nguyên liệu) -> 15 món vừa -> 9 món đắt. Món rẻ nào cũng ghép được ít nhất 1 món (VD Đoản Đao x2 -> Phá Quân Kiếm; Ưng Nhãn Kính + Đoản Đao -> Đoạt Mệnh Liêm; Đoạt Mệnh Liêm + Đoản Đao -> Phượng Hoàng Vũ; Pháp Trượng + Chiêu Tài Phù -> Đế Vương Quan).
- Mua món lớn khi có nguyên liệu (`planPurchase()` trong economy.js): nguyên liệu biến mất, chỉ trả **giá - giá nguyên liệu**; lồng nhiều tầng (thiếu món vừa nhưng có nguyên liệu của nó cũng dùng được); đủ 4 ô vẫn ghép được nếu ghép xong còn chỗ. Không có nguyên liệu thì mua thẳng giá đầy đủ. Giá món = tổng nguyên liệu + phí ghép (0-300).
- Chỉnh để ghép không bao giờ lỗ: Phượng Hoàng Vũ chí mạng 10 -> 15%, Nhật Thực Pháp Ấn chiêu 12 -> 15%, Cuồng Huyết Đao hút máu 5 -> 8% (+200 máu), Phong Thần Đao sát thương 8 -> 10%; Lôi Đình Kiếm 1200 -> 1250 vàng (= nguyên liệu).
- Cửa hàng: món ghép hiện "Ghép: 🔪 🔪", nguyên liệu hiện "Dùng ghép: 🗡️ 🏹…"; có nguyên liệu thì giá hiện số phải trả + gạch giá gốc, viền xanh.
- Bot: `BOT_BUILDS` = danh sách MÓN CUỐI; bot mua món to nhất mua được trong cây (`missingParts()`), thiếu vàng thì mua nguyên liệu rồi ghép dần.
- Bot đấu bot (8 trận/cặp): Thường - Hộ Vệ 71%, Tiễn Nữ 69%, Ma Quân 65%, Pháp Sư 33%, Bạo Quân 29%, Vạn Thú 25%, Đấu Sĩ 21%; Khó - Ma Quân 100%, Hộ Vệ 60%, Vạn Thú 52%, Đấu Sĩ 42%, Tiễn Nữ 33%, Pháp Sư 27%, Bạo Quân 13%.
- `test_skills` **563/563** (14 test mới), `test_online` 63/63, build OK, Edge headless cửa hàng hiện công thức & giá ghép đúng.

### 54. Tướng 8: Hỏa Quyền · Viêm Long Quyền Sư (đấu sĩ đấm lửa, người dùng chọn ý tưởng #5)
- Đấu sĩ cận chiến **2800 máu**, chạy x1.05. File `src/flame.js` (`FlameFist`), số liệu `FLAME_SKILLS` / `FLAME_STATS`. Bàn Thạch đổi nhãn vai trò thành "Đỡ đòn · Hỗ trợ" (cõng đồng đội).
- **Nội tại Nhiệt Huyết** (thanh 0-100, số nhiệt hiện ở góc ô X): đánh thường trúng +12, chiêu trúng +20; từ **50** nhiệt đòn đánh thường **đốt cháy** (40/giây, 2s); đầy **100** -> **QUÁ NHIỆT 5s: mọi sát thương x2**, mỗi giây tự mất 3% máu (không tự chết, dừng ở 1 máu); hết quá nhiệt: nhiệt về 0, **nguội 3s** (không tăng nhiệt); 3s không đánh trúng ai thì nguội dần.
- **Z – Hỏa Long Xung** (6s): lao 8m, trúng mọi kẻ trên đường 300 + đẩy lùi.
- **X – Xả Nhiệt** (7s): nổ lửa quanh 5.5m, **200 + 4/điểm nhiệt** (đầy 600, quá nhiệt x2 = 1200), làm chậm 30%; **xả sạch nhiệt**, đang quá nhiệt thì tắt quá nhiệt (vào nguội).
- **C – Viêm Long Quyền** (8s): rồng lửa bay thẳng 14m, rộng 3.2m, **450** (bật quá nhiệt trước khi trúng -> thực tế 900) + đốt 3s; **nhiệt lên đầy -> quá nhiệt ngay**. Bản đầu 600 (thực tế 1200) quá mạnh -> 450.
- Hình: tóc dựng như lửa, băng đô có đuôi, áo võ hở cổ, nắm đấm quấn băng sáng theo nhiệt; quá nhiệt có quầng lửa + tàn lửa bốc lên; rồng lửa cam đỏ 12 đốt có gai lưng (bản đầu dùng màu cộng sáng bị cháy trắng -> đổi màu đặc). Số sát thương đốt cháy màu cam.
- Bot: lao vào (Z), rồng lửa khi đã nóng / đối thủ yếu, xả nhiệt khi nóng ≥ 55 hoặc quá nhiệt sắp hết / máu thấp. Đồ bot: Phong Hành Hài, Cuồng Huyết Đao, Huyết Long Tâm, Bất Khuất Bào.
- Lỗi gặp khi làm: đặt biến `this.dash` cho cú lao đè mất hàm lướt né `dash()` của lớp gốc -> đổi thành `this.rush`.
- Bot đấu bot (8 trận/cặp, 8 tướng): Hỏa Quyền **Thường 30%, Khó 29%**. Bạo Quân Thường 23%, Khó 13% (cuối).
- `test_skills` **594/594** (31 test mới), `test_online` **65/65** (2 test mới), build OK, Edge headless đủ chiêu không lỗi JS.

### 55. Hỏa Quyền: chiêu mạnh hơn, bớt tự mất máu
- Người dùng chơi thử: "chiêu yếu mà mất nhiều máu quá". Quá nhiệt tự mất máu **3% -> 1%/giây**; Hỏa Long Xung 300 -> **380**; Xả Nhiệt 200 + 4/nhiệt -> **250 + 5/nhiệt** (đầy 750, quá nhiệt 1500); đốt cháy 40 -> **60/giây**.
- Bot đấu bot Khó: Hỏa Quyền 29% -> **54%** (thứ 4/8). `test_skills` 594/594, `test_online` 65/65.

### 56. Nâng cấp hiệu ứng chiêu - Hùng Chấn (1/6 tướng cũ)
- Người dùng: nâng cấp đồ họa cho các tướng chưa được làm (6 tướng cũ: Hùng Chấn, Hư Thanh, Bạo Quân, Bàn Thạch, Phong Linh, Huyết Dạ). Làm lần lượt, không đổi chỉ số / cách chơi.
- Hùng Chấn (`vfx.js`, chủ đề đất đá + hổ gầm):
  - **Z Thiên Chùy Giáng** tiếp đất: hố lún tối, vết nứt dung nham toả ra (gấp khúc), vòng bụi cuộn, cột bụi bốc lên, đá văng (khối đa diện, có ánh sáng) + sóng xung kích.
  - **X Địa Long Cuốn**: rãnh nứt phát sáng xanh dọc đường, hàng cột đá trồi lên lần lượt từ xa về phía người (so le như thân rồng, đỉnh đá xanh), lún xuống khi tan; đá vụn văng ở chân cột.
  - **C Hổ Khiếu Sơn Lâm**: đầu hổ khối vuông (vằn, nanh, mắt vàng, há hàm) hiện trên đầu, luôn quay mặt về camera; 3 vòm sóng âm cam -> vàng toả ra; nứt đất, vòng bụi, đá bay. Bỏ `setTimeout` (dùng `addFx(delay)`).
- Hạ tầng: `VFXManager.addFx(duration, tick, dispose, delay)`, hình dùng chung (đá, gai, cầu, hộp, tròn) không tạo / huỷ mỗi lần.
- `test_skills` 594/594, `test_online` 65/65, build OK, Edge headless 3 chiêu không lỗi JS.

### 57. Nâng cấp hiệu ứng chiêu - 5 tướng cũ còn lại (xong 6/6)
- **Hư Thanh** (trắng / hư vô): vòng ấn phép xoay dưới chân khi tung chiêu, vệt sáng sau mọi đạn phép, vụ nổ hư vô (mảnh pha lê trắng, đốm sáng bay lên); Bạch Diệt có ấn phép báo trước ở điểm nổ + cột sáng trắng + 2 vòng sóng. Trước đây vụ nổ **mượn hiệu ứng dậm đất của Hùng Chấn** (sau khi làm lại Hùng Chấn thì thành nứt dung nham, sai chủ đề) -> có hiệu ứng riêng.
- **Bạo Quân** (ánh sáng thánh vàng / trắng): giáo để lại vệt sáng (giáo siêu xa vệt cam to), trúng thì chớp sáng hình chữ thập (quay về camera); tốc biến rơi lông vũ ánh sáng; Thánh Vực có ấn mặt trời 12 tia xoay + 8 cột sáng quanh mép mọc lên + đốm sáng bay lên liên tục; mặt trời nạp có 10 tia gai xoay (quay về camera); bắn tia: sóng xung kích ở gốc, chớp chữ thập cuối tia, hạt sáng dọc tia.
- **Bàn Thạch** (đất đá, vân cam): bụi tung dưới chân khi chạy, vòng bụi khi bật Z; đá Pháo Thạch có vân cam phát sáng, lăn kéo bụi, trúng bắn đá vụn, dừng thành tường thì nứt đất + bụi; Vật tiếp đất nứt + bụi; Vạn Thạch Hoá: vòng 18 gai đá trồi quanh mép, nứt xám trắng, bụi; hết hoá đá vỏ đá vỡ vụn.
- **Phong Linh** (gió & lá): tên để lại vệt gió, trúng tung lá; vùng gió có 14 lá bay vòng nhiều tầng + 2 lớp xoáy trên cao; Câu Hồn Tiễn có sợi xích hồn xanh nối mục tiêu về tay (mắt xích chạy dọc), tên bay ngược có vệt; mưa tên có vệt gió theo tên rơi, chạm đất tung bụi gió & lá.
- **Huyết Dạ** (dơi & máu): tốc biến bung đàn dơi; cắn thì máu bắn + vũng máu loang; Nhiếp Hồn Huyết Đồng mở con mắt máu khổng lồ (đồng tử dọc) trên đầu, quay về camera; Huyết Ấn có đàn dơi bay tới mục tiêu.
- Hiệu ứng quay về camera lấy camera thật từ `vfx.camera` (tướng bot / máy khách không được truyền camera điều khiển).
- Chỉ đổi hình, không đổi chỉ số / cách chơi. `test_skills` 594/594, `test_online` 65/65, build OK, Edge headless từng tướng không lỗi JS.

### 58. Ma Quân: Huyết Ấn +35% -> +15% sát thương (tìm ra nguồn sức mạnh thật)
- Bot đấu bot trước khi sửa (10 trận/cặp): Thường - Ma Quân 63%, Hộ Vệ 57%, Hỏa Quyền 54%, Tiễn Nữ 53%, Bạo Quân 37%, Vạn Thú 33%, Đấu Sĩ 30%, Pháp Sư 19%; Khó - Ma Quân **100%** (70-0), Hộ Vệ 63%, Hỏa Quyền 53%, Đấu Sĩ 47%, Vạn Thú 40%, Pháp Sư 34%, Tiễn Nữ 30%, Bạo Quân 17%.
- Thử từng chỉ số (mức Khó): hồi chiêu Z 3 / 4s, hút máu 60%, Z 280, bất tử 0 / 1s, máu 1000, bỏ choáng X, bỏ khoá lướt -> **vẫn thắng 93-100%**. Chỉ phần chiêu C tác động: bỏ 3 lượt Z + bỏ +35% -> 55%; bỏ miễn khống chế -> 74%.
- Người dùng chọn (lần đầu biết có buff này): Huyết Ấn **+35% -> +15%**, giữ miễn khống chế 4s, 3 lượt Z, bất tử 2s. Kết quả: Thường 63% -> **47%**, Khó 100% -> **94%** (bot Khó nối combo C -> Z -> Z -> Z quá chuẩn; các bản giảm khác đều làm Thường tụt 37-44% mà Khó vẫn 81-99%).
- `sim_bots.mjs` thêm `SIM_FOCUS=vampire,tyrant` (chỉ chạy cặp có tướng đó) và `SIM_PATCH='{"VAMPIRE_SKILLS":{"C":{"damageBonus":0.15}}}'` (thử số liệu không sửa code).
- `test_skills` 594/594, `test_online` 65/65.

### 59. Bot Bạo Quân: phi giáo thay vì đứng tụ, ngắm đón đầu, ra khỏi Thánh Vực khi thua
- Đo Bạo Quân (script riêng, không sửa game): bot ưu tiên đứng tụ Hào Quang khi đối thủ cách 10-22m - đúng tầm phi giáo -> mức Thường chỉ phi giáo ~1 lần/trận; đứng tụ 45-54s/trận, bị đánh mất bậc 65-96 lần; 36% lần chết (Khó) xảy ra khi Thánh Vực đang bật (bot cứ lao vào đánh tay đôi trong vòng dù đang thua - Thánh Vực chỉ giam địch, Bạo Quân ra vào tự do).
- Sửa `bot.js` (chỉ bot Bạo Quân, không đổi chỉ số):
  - `shouldGather()`: không tụ khi giáo đã hồi & đối thủ trong tầm phi, khi đang có lượt phi 2, hoặc khi lính địch trong 11m (`MINION_THREAT_RANGE`).
  - `trackOpp()` / `leadAim()`: ước lượng vận tốc đối thủ giữa 2 lần nghĩ, phi giáo (cả giáo siêu xa) ngắm đón đầu. Mức Dễ không đón đầu.
  - Thánh Vực đang giam đối thủ cận chiến, tia C đã bắn, máu mình không hơn (tỉ lệ < đối thủ + 10%): chạy ra ngoài vòng chờ.
- Bot đấu bot (Bạo Quân, 20 trận/cặp): Thường **32% -> 63%**, Khó **14% -> 25%**. Bản bỏ luật lính: Thường 66%, Khó 19% -> giữ luật lính.
- Khó vẫn 0% với Tiễn Nữ / Ma Quân / Hỏa Quyền, 10% với Hộ Vệ; 25-30% số lần chết là lúc đứng nạp tia C.
- `test_skills` 594/594, `test_online` 65/65 (1/4 lần chạy lỗi ngẫu nhiên "máu tướng 2 bên khớp" ở trận Đấu Sĩ vs Tiễn Nữ - có từ trước, không liên quan Bạo Quân).

### 60. Bạo Quân: nạp Mặt Trời Phán Xét 1.0 -> 0.8s
- Thử trên bot đấu bot (Bạo Quân, 20 trận/cặp, sau khi sửa bot mục 59): nạp 1.0s Khó 25% / Thường 63%; 0.9s 39% / 76%; **0.8s 50% / 80%**; 0.7s 65% / 83%.
- Người dùng chọn **0.8s**: mức Khó là người chơi với nhau, chơi giỏi -> 50% là đẹp. Mức Thường thành 80% (chấp nhận).
- Hệ quả (đo bot Khó phản xạ 0.25s, luôn né, đứng giữa vệt): 1.0s né được tới 15m; **0.8s chỉ né được khi đứng sát (~4m), từ 8m trở ra trúng chắc**. Người dùng: đứng gần thì tướng cận chiến (Đấu Sĩ...) phá chiêu được.
- Test "luôn né Mặt Trời" đổi 15m -> 4m, thêm test 15m né không kịp. `test_skills` **595/595**, `test_online` 65/65.

### 61. Bot Pháp Sư học combo của người dùng: Z ngắm ra sau lưng để lao lên, rồi Xóa Trắng
- Người dùng main Pháp Sư, chưa thua trận nào; mẹo: Thoái Cầu giật lùi NGƯỢC hướng ngắm -> ngắm ra sau lưng thì lao lên 6m, rồi Xóa Trắng kết liễu kẻ bỏ chạy.
- `bot.js` `mageExecute()` (Thường / Khó): đối thủ máu ≤ 1000 (1 phát C), đã chạy ra ngoài 18m: trong tầm C (20m) thì C luôn (ngắm đón đầu theo 0.55s cầu bay); ngoài tầm C ≤ 24.5m thì Z ngắm ra sau lưng -> lượt nghĩ sau C. Không lao vào tầm trụ địch (trừ Khó).
- Bot đấu bot (Pháp Sư, 20 trận/cặp): Khó 22% -> 24%, Thường 27% -> 23% (không đổi - combo chỉ ~0.3 lần/trận vì bot đối thủ rút về khi còn ~30% máu, ít khi vừa yếu vừa đứng 20-25m). Pháp Sư yếu trong sim là do bot chơi dở ở chỗ khác, không phải do tướng.
- `test_skills` **600/600** (5 test mới), `test_online` 65/65.

### 62. Tướng 9: Băng Tâm · Hàn Thủy Y Nữ (hỗ trợ nước & băng, người dùng chọn ý tưởng #2)
- Người dùng chọn ý tưởng #2 (nữ y sư nước & băng), đổi Z thành "đóng băng một vùng cực lớn mà đối thủ hơi chậm", C thành "sóng ép lại từ 2 phía", X phải to mới nhốt được. File `src/frost.js` (`FrostHealer`), số liệu `FROST_SKILLS` / `FROST_STATS`, id `frost`.
- **Đánh thường Thủy Châu**: giọt nước tầm 12m, 210 (đòn 4: 315). **Nội tại Thủy Tức**: trúng tướng địch tích 1 giọt (lính không tính), đủ 3 giọt thì phát kế tiếp là giọt lớn xanh ngọc - trúng thì hồi 300 máu cho bản thân / đồng đội ít máu nhất (tỉ lệ) trong 8m. Số giọt hiện ở góc ô Z, giọt nước lơ lửng cạnh tay to & sáng khi đủ.
- **Z Băng Phong Vạn Lý** (8s): vùng băng bán kính **12m** tại điểm chọn (tầm 12m), 4s, kẻ địch trong vùng chậm **25%**, không sát thương.
- **X Băng Liên** (7s): hoa sen băng bán kính **4.5m** (tầm 12m), sau 0.6s đóng băng (choáng) 1s + 500; có khối băng bọc người bị đóng băng, vỡ vụn khi hết. Né được (bot né như vệt báo).
- **C Song Triều Hợp Bích** (8s): chọn điểm trong 14m, 2 bức tường sóng dài 10m hiện 2 bên (cách 8m), ép vào giữa trong 0.5s (nhanh dần), **cuốn kẻ địch về đường giữa** (miễn khống chế thì không bị cuốn); đập nhau: 1100 + choáng 1s cho kẻ địch cách đường giữa ≤ 2m; đồng đội / bản thân bị sóng đi qua hồi 300. Vùng chỉ báo mới `squeeze` (`indicators.js`): 2 bức tường + mũi tên ép vào + vạch giữa.
- Máu 3000, năng lượng 550. Hình: tóc dài xanh bạc búi cao cài trâm + hoa băng, áo dài trắng, khăn choàng vai màu phe, tay áo rộng; giơ 2 tay khi niệm chiêu.
- Bản đầu (máu 2400, tầm 10m, X 250, C 600, đánh 160, hồi 150): bot đấu bot **0 thắng / 15 trận** - hạ 0.9 chết 6.1, sát thương lên tướng ~14k/trận (tướng khác ~30k), bị tướng cận chiến áp sát mất 2000 máu trong 1s. Chỉnh: X 250 -> 500, C 600 -> 1100, tầm 10 -> 12m, đánh 160 -> 210, hồi 150 -> 300, máu 2400 -> 3000.
- Bot (`fightFrost`): thả diều cách 10m; đối thủ ≤ 8m thì X ngắm đón đầu (hoa nở chậm 0.6s nên phải tung sớm); Z phủ lên đối thủ; X khi đối thủ đang chậm; C khi đối thủ bị đóng băng / đang chậm / đủ chết. Chiêu thoát thân: X. Đồ: Thiên Cơ Thư, Thanh Liên, Huyết Long Tâm, Đế Vương Quan.
- Bot đấu bot (10 trận/cặp): **Khó 38%**, Thường 21%. Thua đậm Ma Quân (0%), Đấu Sĩ, Bạo Quân; thắng Tiễn Nữ, Pháp Sư, Vạn Thú. Là hỗ trợ: mạnh thật khi có 2v2.
- `test_skills` **622/622** (22 test mới), `test_online` **67/67** (2 test mới), build OK, Edge headless: 3 chiêu hiện đúng, không lỗi JS, hiệu ứng dọn sạch sau chiêu.

### 63. Tướng 10: Ảnh Sát · Nguyệt Ảnh Phi Tiêu (xạ thủ phi tiêu, 2 dạng trăng - ý tưởng của người dùng)
- Người dùng tự thiết kế: đánh thường phi phi tiêu; Z tốc biến lên + bùng phi tiêu hình quạt lớn; X lướt tiến (ngắn hơn Z) + phi tiêu quanh người; C đổi dạng trăng. Chốt: là **xạ thủ**; mỗi dạng đổi luôn cách chiêu hoạt động; **Trăng Tròn (ánh sáng) sát thương x1.0, Trăng Khuất (bóng tối) x1.5**. File `src/shadow.js` (`MoonShadow`), số liệu `SHADOW_SKILLS` / `SHADOW_STATS`, id `shadow`.
- **2 dạng** (C, hồi 3s, giữ dạng khi chết; bắt đầu Trăng Khuất): 🌑 Trăng Khuất x1.5, tiêu bay chậm (40 m/s), cắm **Ảnh Ấn** - đủ 3 ấn nổ thêm 160 (x1.5 = 240), 4s không cắm thì tan; Z quạt to. 🌕 Trăng Tròn x1.0, +20% tốc chạy, tiêu bay nhanh (56 m/s) **xuyên lính**; Z tốc biến xa; X làm chậm 35%. Vầng trăng sau đầu: trăng khuyết tím / trăng tròn vàng; ô C hiện dạng sẽ đổi sang ("Hóa Trăng Tròn / Hóa Trăng Khuất") & sáng khi Trăng Tròn.
- **Đánh thường Nguyệt Tiêu**: tầm 11m, 140 (đòn 4: 210), x dạng trăng.
- **Z Ảnh Bộ Tán Tiêu** (7s): tốc biến 5m (🌕 7.5m) theo hướng ngắm rồi quạt 126° dài 9m (🌕 90° / 7m), 550 (🌑 825). Bị giam thì không tốc biến, quạt vẫn bung.
- **X Nguyệt Luân Toàn Tiêu** (5s): lướt 3.5m theo hướng ngắm, vòng phi tiêu bán kính 5m, 400 (🌑 600); 🌕 chậm 35% 1.5s. Ngắm ra sau lưng = lùi mà vẫn trúng kẻ áp sát.
- Vùng chỉ báo mới `dashArea` (`indicators.js`): vệt lướt + quạt / vòng tròn tại chỗ lướt tới; Z có `recastIndicator` riêng cho Trăng Tròn (`isRecast('Z')` = đang Trăng Tròn).
- Chơi qua mạng: `netExt` gửi dạng trăng + số Ảnh Ấn trên đối thủ; `netCastState` gửi dạng lúc tung để máy khách diễn lại đúng.
- Bản đầu (máu 2100, tầm 10.5m, Z 400, X 300, tiêu tối 30 m/s): bot đấu bot **0 thắng / 90 trận**. Soi trận: tiêu chậm trượt người đang thả diều; bot tốc biến Z thẳng vào mặt đối thủ rồi bị dồn 1400 máu / 0.8s; X không dùng lần nào (bot đứng 8.5m, X chỉ với 7.5m); tướng tầm xa khác giữ ~10m nên hay đứng ngoài tầm. Sửa bot (`fightShadow`): Z chỉ để kết liễu / đuổi kẻ ra khỏi tầm; X ngắm ra sau lưng khi tướng cận chiến áp sát, ngắm tới khi đối thủ đánh xa; rút lui thì đổi Trăng Tròn + X / Z về nhà; đánh nhau ở Trăng Khuất, đuổi xa thì Trăng Tròn. Chỉnh số: tiêu 30 -> 40 m/s, tầm 10.5 -> 11m, Z 400 -> 550, X 300 -> 400, máu 2100 -> 2700.
- Bot đấu bot (10 trận/cặp): **Khó 37%**, Thường 28%. Thắng Đấu Sĩ (8-2), Bạo Quân (7-3), Pháp Sư (6-4); thua đậm **Tiễn Nữ 0-10**, Vạn Thú 1-8.
- `test_skills` **653/653** (31 test mới), `test_online` **69/69** (2 test mới), build OK, Edge headless: 3 chiêu + 2 dạng hiện đúng, không lỗi JS, hiệu ứng dọn sạch.

### 64. Ảnh Sát: Z / X phi liên tục, tầm to hơn
- Người dùng: "tầm 2 chiêu nhỏ quá, phi tiêu phải phi liên tục chứ không phải 1 phát hết".
- **Z**: quạt 9 -> **14m** (🌕 7 -> 11m); sau tốc biến phi liên tục **5 loạt** (cách 0.15s), mỗi loạt 9 phi tiêu (🌕 7) bay thật 38 m/s, loạt lẻ lệch nửa khe để phủ kín quạt; xuyên mục tiêu, mỗi loạt trúng 1 mục tiêu tối đa 1 lần, **110 / loạt** (đủ 5 loạt = 550, 🌑 825 - giữ tổng như cũ).
- **X**: vòng 5 -> **8m**; xoay **4 vòng** liên tục (cách 0.2s), mỗi vòng 10 phi tiêu toả đều, vòng sau lệch góc; **100 / vòng** (đủ = 400, 🌑 600); 🌕 trúng là chậm. Vòng & quạt phi từ chỗ đứng hiện tại (vẫn chạy được trong lúc phi).
- Bot đấu bot (Khó, 10 trận/cặp): **40%** (trước 37%). Thắng đậm Pháp Sư 10-0, Băng Tâm 8-2, Tiễn Nữ 7-3; thua sạch Bạo Quân, Ma Quân, Hỏa Quyền.
- `test_skills` **658/658**, `test_online` 69/69.

### 65. Ảnh Sát: sát thương to hơn một tí, tư thế & động tác, đồ trắng khi Trăng Tròn
- Người dùng: damage to hơn một tí; tay trước co lên trên; luôn có động tác lúc tung chiêu; bỏ vầng trăng sau đầu, đổi dạng thì đổi đồ sang màu trắng.
- Sát thương: đánh thường 140 -> **150** (đòn 4: 225), Z **130 / loạt** (đủ 5 = 650, 🌑 975), X **120 / vòng** (đủ 4 = 480, 🌑 720).
- Tư thế: tay trước (trái) luôn co lên trước mặt cầm phi tiêu; Z mỗi loạt 2 tay vung phi luân phiên, X mỗi vòng xoay người 1 vòng, C giơ 2 tay.
- Bỏ vầng trăng sau đầu; **Trăng Tròn: áo, quần, mũ trùm chuyển trắng** (viền / khăn màu phe giữ nguyên), Trăng Khuất về màu tối theo phe.
- `test_skills` 658/658, `test_online` 69/69, Edge headless không lỗi JS.

### 66. Màn hình chính (kiểu game MOBA)
- Người dùng: muốn màn hình chính, ấn vào Đấu tập hay chế độ khác thì có nút.
- Vào game (sảnh) thấy **màn hình chính** trước (`#home-screen`, `body.view-home`): logo LIFE ARENA, nút Cài đặt (thiết bị & đồ hoạ); trái: tướng đang chọn (tên, danh hiệu, vai trò, 3 chiêu, ‹ › đổi tướng, "Tất cả tướng"); giữa: tướng 3D đứng sau lớp nền trong suốt; phải: 4 chế độ - **Đấu Bot** (nổi nhất, mở bảng chọn tướng & độ khó), **Chơi với bạn** (bảng phòng 5 số), **Đấu tập** (vào sảnh luyện tập như cũ), **Đồng đội 2v2** (khoá, "sắp ra mắt").
- Sảnh luyện tập có nút "‹ Màn hình chính". `?view=practice` = vào thẳng sảnh luyện tập (đổi tướng trong sảnh, tải lại trang vẫn ở sảnh); rời trận / về sảnh -> màn hình chính. Ở màn hình chính tắt điều khiển nhân vật, phím B không mở cửa hàng; huỷ bảng Đấu Bot / Chơi với bạn thì quay lại màn hình chính.
- Edge headless (1280x720 & 844x390): không lỗi JS, các nút chuyển đúng.

### 67. Màn hình chính: hình nền & bệ trưng bày tướng
- Người dùng: thêm hình nền cho màn hình chính đẹp hơn.
- `src/homeStage.js` (`HomeStage`): hình nền **vẽ bằng code** (canvas 2D, không cần file ảnh) - bầu trời đêm tím hồng, sao, tinh vân, trăng lớn, 3 lớp núi + sương mù, 2 trụ pha lê xanh / đỏ, sàn lưới mờ, tối 2 bên cho dễ đọc chữ; đốm sáng bay lên (động).
- **Bệ trưng bày**: WebGL riêng nền trong suốt phủ cả màn hình, tướng đang chọn đứng trên bệ kim loại viền sáng màu tướng + cột sáng mờ dần, lắc nhẹ qua lại; kéo chuột / vuốt để xoay. Chỉ chạy khi màn hình chính hiện; lúc đó sân 3D chính không vẽ (đỡ tốn máy).
- `createChampion(id, opts, sc)` nhận thêm scene để dựng tướng trong bệ trưng bày.

### 68. Ruby: tiền ngoài trận
- Người dùng: hệ thống tiền để sau này mua skin, tướng... Thắng bot Dễ **50**, Thường **100**, Khó **150**, thắng người chơi **300**, thua mọi chế độ **10**. Chọn: tên **Ruby**, **không khoá tướng**, **chưa làm skin**.
- `RUBY` (`skillConfig.js`), `src/wallet.js` (`rubyReward`, `getRuby`, `addRuby`), lưu `localStorage` `lifeArena.ruby` trên máy (chơi qua mạng: mỗi máy tự cộng cho người chơi của mình). Cộng 1 lần khi trận kết thúc (`endMatch`).
- Bảng kết thúc trận hiện "+150 Ruby · Thắng bot Khó · tổng ..."; màn hình chính hiện số Ruby (viên đá đỏ vẽ bằng CSS) cạnh nút "Cửa hàng · Sắp có" (đang khoá).
- Lưu ý: trận qua mạng mà bạn bỏ trận giữa chừng (bot chủ phòng điều khiển thay) vẫn tính là thắng người chơi.
- `test_skills` **666/666** (8 test mới), Edge headless: thắng bot Khó -> +150, về màn hình chính thấy 150.

### 69. Sự kiện hợp tác LIFEQUEST × Life Arena: Ngục Linh Hồn Các Vị Vua (đợt 1)
- Người dùng là nhà phát triển "Life", làm cả LIFEQUEST AI (`D:\NewHorizons20001`, game học tiếng Anh) -> sự kiện hợp tác lấy truyện Oriaris Aris (Shine Emperor) bị quỷ Vocalt nhốt bằng 7 xiềng xích, mỗi xích giữ bởi linh hồn 1 vị vua. Người dùng chọn làm theo 3 đợt; đây là **đợt 1** (nền móng).
- **Skin** (`src/skins.js`): skin = bảng màu ghi đè + đồ thêm (áo choàng, huy hiệu...) + hào quang. Truyền qua `opts.skin` (`RobloxCharacter` áp dụng sau `buildModel`; skin sai tướng bị bỏ qua). Lưu skin đã có / đang mặc ở `localStorage lifeArena.skins`. 2 skin đầu:
  - **Shine Emperor Aris** (Thiên Cung Bạo Quân, Thần Thoại): trắng vàng, áo choàng trắng viền vàng, huy hiệu Oriaris (khiên vàng tháp nâu), vương miện ánh sáng xoay trên đầu, **đốm sáng tự bay về phía tướng** + vòng sáng dưới chân.
  - **Oriaris Gusest · Kỵ Sĩ 20 Tuổi** (Hùng Chấn, Sử Thi): áo đỏ, áo choàng đỏ viền vàng, huy hiệu Oriaris.
  - Màn hình chính có hàng **Trang phục** (Gốc / skin đã có / skin khoá kèm cách nhận). Chơi qua mạng: skin gửi kèm tin chọn tướng (`champ.skin`, `start.hostSkin`), vào trận qua `?oskin=`.
- **Sự kiện** (`src/prisonEvent.js`, `localStorage lifeArena.event.prison`): 7 phòng lần lượt, mỗi phòng 3 nhiệm vụ (chỉ phòng đang mở tính tiến độ); xong cả 3 -> vị vua yên nghỉ, 1 xích đứt + quà (phòng 1-6: 150-400 Ruby + Linh Hồn Ấn; **phòng 7: skin Gusest**); đứt đủ 7 xích: **skin Aris**. Nhiệm vụ hằng ngày cho Linh Hồn Ấn: vào game +1, chơi 2 trận +2, thắng 1 trận +3 (Cửa hàng Ngục ở đợt 2). Tên 7 vị vua & lời tiên tri giả đang tạm đặt (Vua Phương Bắc, Sa Mạc, Biển Băng, Rừng Già, Hỏa Sơn, Bóng Đêm, Vua Thời Bắc Ire) - chờ người dùng đặt.
- Số liệu trận cho nhiệm vụ: thắng/thua, chế độ, độ khó, tướng, hạ, chết, sát thương lên tướng (đếm ở `showDamage`), trụ phá (ở `announceDeath`), số món đồ, chuỗi thắng.
- Giao diện: banner sự kiện ở màn hình chính (chấm đỏ khi có xích mới đứt chưa xem); **màn hình ngục**: Aris ở giữa (sáng dần theo số xích đứt), 7 phòng quanh vòng tròn nối bằng xiềng xích (SVG), bấm phòng xem nhiệm vụ / quà; xích vừa đứt chạy hiệu ứng (2 nửa văng ra + chớp sáng) lần đầu mở; lời mở đầu lần đầu vào sự kiện (*"The emperor will come. He will conquer every land."*). Bảng kết thúc trận hiện tiến độ nhiệm vụ & quà.
- `test_skills` **682/682** (16 test mới), Edge headless: trọn luồng mở đầu -> thắng phòng 7 -> xích đứt -> mặc skin Gusest / Aris, không lỗi JS.

### 70. Xem thử skin
- Người dùng: cho xem preview skin trong game.
- `?tryskin=<id>` (chỉ ở sảnh: màn hình chính & Đấu tập): mặc thử skin kể cả **chưa sở hữu**. Hàng Trang phục: skin chưa có (viền đứt, 🔒) bấm vào là xem thử trên bệ; thanh "👁 Đang xem thử" ở trên: tên, độ hiếm, cách nhận, nút **Thử trong Đấu tập** / Về màn hình chính, **Mặc skin này** (nếu đã có), **Bỏ xem thử**. Màn hình ngục: nút "👁 Xem thử" cạnh quà skin (phòng 7, phần thưởng cuối) -> tự đổi sang đúng tướng.
- Vào trận thật (Đấu Bot / Chơi với bạn) tự bỏ xem thử (`gotoMode` xoá `tryskin`), trận chỉ mặc skin đã có. Edge headless: xem thử Aris ở màn hình chính & Đấu tập, vào trận không còn skin, xem thử Gusest từ màn hình ngục, không lỗi JS.

### 71. Làm lại skin Shine Emperor Aris
- Người dùng: "nhìn hoàng đế xấu quá". Bản đầu gần giống hệt Bạo Quân gốc (vốn đã trắng vàng) + vòng tròn & quả cầu cam lơ lửng trên đầu, đốm sáng là cầu trắng to.
- Bản mới: áo trắng ngọc + **quần xanh hoàng gia**, tóc bạch kim, **vương miện vàng 8 chóp nhọn** (chóp giữa trán cao nhất) nạm ngọc xanh, **vầng hào quang mảnh có tia sáng** sau đầu (xoay chậm), giáp vai vàng 2 lớp, giáp tay vàng, cổ lông trắng, **áo choàng hoàng gia xanh viền vàng dài chấm đất** (đứng yên vẫn xòe nhẹ), đai vàng nạm ngọc, **giáo vàng có cánh + ngọc xanh**; bỏ quả cầu cam. Đốm sáng thành hình thoi nhỏ lấp lánh, hiện dần rồi tan vào người.
- Vàng dùng kim loại vừa phải (metalness 0.35 + phát sáng): kim loại quá bóng mà không có cảnh phản chiếu thì tối thành nâu đất.
- Người dùng thêm: sau mặt trời có **thêm 1 vòng to hơn, xoay nhanh hơn** (vòng ngoài bán kính 1.3, 16 tia, xoay ngược chiều 2.2 rad/s; vòng trong 0.8 rad/s - `champ.skinSpin`), **tóc kiểu Gojo**: tóc trắng dựng ngược, 13 mũi tóc cao vượt hẳn qua vương miện, ngả nhẹ ra sau, mái trắng rủ trước trán (chỉ lấy phong cách tóc trắng dựng ngược, không chép nhân vật - LIFEQUEST đã ghi rủi ro bản quyền Jujutsu Kaisen).

### 72. Hoạt cảnh riêng của skin Shine Emperor Aris
- Người dùng: làm đoạn animation cho skin, **riêng skin Aris thôi**.
- `arisShowcase` (`skins.js`, `skin.showcase`), chiếu trên bệ trưng bày màn hình chính (`HomeStage.playShowcase`), ~5.8s: camera tiến gần, Aris cúi đầu, 2 vòng mặt trời tắt -> 46 đốm sáng từ khắp nơi đổ về ngực (quầng ngực lớn dần) -> giơ giáo lên trời, **cột sáng từ trời giáng xuống + chớp trắng** -> **2 vòng mặt trời bùng ra** (vượt cỡ rồi co về, vòng ngoài quay nhanh gấp 10 rồi chậm dần), áo choàng tung, sóng vàng loang trên bệ, đốm sáng bung ra -> chữ **SHINE EMPEROR ARIS · "Ánh sáng tự tìm đến ngài"** -> camera lùi về, trở về đứng.
- Tự chiếu 1 lần khi vừa bấm xem thử / mặc skin (hẹn qua `sessionStorage lifeArena.showcase`); nút **▶ Hoạt cảnh** ở hàng Trang phục để xem lại; bấm vào màn hình để bỏ qua. Lúc chiếu ẩn chữ & nút màn hình chính.

### 73. Sự kiện Ngục Linh Hồn: đợt 2 (5 skin, Cửa hàng Ngục, giao diện ngục, khung tên, danh hiệu)
- Người dùng: "làm đợt 2 đi".
- **5 skin mới** (`skins.js`):
  - **Tường Đá Oriaris** (Bàn Thạch, Hiếm, quà phòng 1): đá xám nâu, mạch vữa so le, lỗ châu mai trên 2 vai & quanh đầu (như tháp canh), huy hiệu Oriaris vàng, vết nứt vàng.
  - **Thuật Gia Hoàng Gia** (Hư Thanh, Sử Thi, quà phòng 3): đồng phục trường chuyên thuật gia LIFEQUEST - áo trắng, cổ đứng khoanh cao viền vàng, tà áo chéo từ cổ xuống sườn trái, cổ tay viền vàng, phù hiệu 3 chấm ngực phải; bỏ mũ phù thuỷ, tóc bạc rẽ ngôi; cầu phép vàng.
  - **Người Mang Cờ Quyết Thắng** (Phong Linh, Sử Thi, quà phòng 5): áo nâu vàng, cờ Oriaris sau lưng xoè ngang (huy hiệu 2 mặt, bay phấp phới), mũi tên lông vàng gắn cờ nhỏ (`champ.arrowExtra`).
  - **Vua Đen Vocalt** (Huyết Dạ, Sử Thi, 40 Linh Hồn Ấn): đen tím, vương miện quân vua đen có thập tự, xích chéo ngực + quấn eo, cùm & xích lủng lẳng 2 cổ tay, khí quỷ tím toả RA (`makeAura(..., outward)`).
  - **Sứ Giả Vocalt** (Ảnh Sát, Sử Thi, 30 Linh Hồn Ấn): đen đỏ, phi tiêu = 2 mắt xích lồng nhau (`champ.shotGeo`), Ảnh Ấn thành **ổ khoá đỏ** (`markGeo/markColor`), xích quấn người; Trăng Tròn đổi áo tím nhạt.
  - Móc nối mới cho skin: `champ.skinTicks` (hoạt ảnh riêng mỗi khung hình), hình dùng chung đánh dấu `geometry.userData.shared` để không bị huỷ theo phi tiêu / mũi tên.
- Người đã qua phòng 1/3/5 từ đợt 1: vào game là **nhận bù** skin (`syncRewards` trong `checkInDaily`).
- **Cửa hàng Ngục** (tab trong màn hình ngục, `PRISON_SHOP`): Vua Đen Vocalt 40 ✦, Sứ Giả Vocalt 30 ✦, Khung "Thiên Cùng Bạo Quân" 20 ✦, Giao diện "Ngục Linh Hồn" 15 ✦ (tổng 105 ✦ ≈ 14 ngày nhiệm vụ hằng ngày + quà phòng). Thiếu Ấn: **đổi 100 Ruby -> 1 ✦**. Aris **không bán**.
- **Hồ sơ người chơi** (`src/profile.js`, `localStorage lifeArena.profile`): thẻ góc trên trái (chữ cái đầu tên trong khung tròn + tên + danh hiệu); bấm mở bảng đổi tên (≤16 ký tự), chọn khung / giao diện / danh hiệu. Đồ trang trí mới nhận tự dùng luôn.
  - **Khung "Thiên Cùng Bạo Quân"**: vòng tròn rỗng vàng phát sáng + vòng mảnh xoay (phù hiệu bậc 8 LIFEQUEST).
  - **Danh hiệu "Người Giải Phóng"**: thêm vào phần thưởng cuối (đứt đủ 7 xích).
  - **Giao diện "Ngục Linh Hồn"** (`HomeStage.drawPrison`): tường gạch đá tối, 2 cửa phòng giam song sắt có lửa hồn tím, 7 xích treo từ trần (xích đã đứt: gãy ngắn, ánh vàng), cột sáng vàng rọi xuống bệ; mỗi xích đứt cả ngục ấm & sáng hơn; đốm hồn tím bay lên.
- `test_skills` **709/709** (27 test mới), `test_online` 69/69, build OK. Edge headless: 5 skin trên bệ, giao diện ngục, mua ở cửa hàng, bảng hồ sơ - không lỗi JS.

### 74. Chiêu riêng của skin Shine Emperor Aris
- Người dùng: mặc skin Aris thì chiêu "siêu đẹp". Chỉ thêm hình ảnh (`skin.fx = 'shine'`, `SunTyrant.shine`), **sát thương / tầm / hồi chiêu y hệt bản gốc** (test so 2 bản).
- Chủ đề: vàng ròng + trắng + **xanh ngọc bích**, vòng mặt trời có tia (như 2 vòng sau đầu), cột sáng từ trời, ánh sáng tự bay về phía ngài.
  - **Đánh thường**: thêm lưỡi chém ngọc bích, lấp lánh 4 cánh dọc mép; đòn cuối toả tia nắng + vòng mặt trời bùng ra.
  - **Z Phi Giáo**: giáo có cánh vàng, ngọc xanh, vòng mặt trời quay quanh thân giáo, đuôi sao chổi, lông vũ & đốm ngọc bay theo. Trúng: **cột sáng giáng xuống mục tiêu** + tia nắng + vòng mặt trời bùng. Tốc biến: tan thành lông vũ, hiện ra trong cột sáng, ánh sáng đổ về.
  - **X Thánh Vực**: lúc bật cột sáng giáng lên Aris + tia nắng toả khắp vòng; sàn có vòng hào quang 24 tia xoay ngược, vòng ngọc bích, **vòng mặt trời khổng lồ lơ lửng trên trời**, vòm sáng mờ, ánh sáng rơi từ trời vào vòng.
  - **C Mặt Trời Phán Xét**: thêm vòng mặt trời ngoài quay, lõi ngọc bích, ánh sáng khắp nơi đổ về mặt trời khi nạp; bắn: tia thần thánh mảnh quanh tia chính, chuỗi vòng sáng chạy dọc đường bắn, tia nắng ở gốc, cột sáng + vòng mặt trời khổng lồ ở cuối tia, lông vũ rơi dọc vệt.
  - **Tụ Hào Quang** (giữ chuột): ánh sáng từ xung quanh bay về ngực.
- `test_skills` 713/713 (4 test mới), Edge headless: Đấu tập thử đủ chiêu, không lỗi JS.

### 75. Làm lại 6 skin: đổi gần hoàn toàn ngoại hình (như Aris)
- Người dùng: các skin "chỉ là nhân vật thêm tí vào", muốn đổi gần hoàn toàn ngoại hình; **không giữ mặt gốc**.
- `stripGear(champ, keep)`: giấu mọi đồ gốc (tóc, mũ, **mặt**, giáp, áo, giày, đồ trên tay), chỉ giữ khung thân khối, bàn tay và vũ khí chính (cung, cầu phép, phi tiêu). Mỗi skin dựng lại mặt mới (`addFace`), **màu da riêng**, tóc, quần áo, phụ kiện:
  - **Gusest**: da người, mắt nâu, sẹo má, tóc nâu vuốt gọn, vòng trán bạc hồng ngọc; giáp ngực bạc + áo khoác đỏ huy hiệu tháp, giáp vai nhiều lớp, găng & ống chân bạc, kiếm dài đeo hông, áo choàng đỏ.
  - **Tường Đá**: không còn mặt người - đầu là **tháp canh mái ngói nhọn** có cờ, mắt là 2 khe bắn tên sáng vàng, miệng là cổng gỗ đai sắt; vai là 2 pháo đài có lỗ châu mai; thân xây đá mạch vữa, 2 ngọn đuốc cháy trên ngực, nắm đấm khối đá đai sắt, thường xuân.
  - **Thuật Gia Hoàng Gia**: tóc bạc ngắn, mắt xanh, kính một mắt dây vàng; áo đuôi tôm trắng, cầu vai vàng có tua, hàng cúc, găng trắng, quần sọc vàng, ủng xanh đen; **sách phép mở bay cạnh tay** với 3 vòng phù văn, vòng phù văn quanh cầu phép.
  - **Người Mang Cờ**: tóc vàng dài **bím tóc đung đưa**, mắt xanh lá, hàng mi, vòng trán cài lông vũ; giáp ngực đồng, váy giáp 8 mảnh, giáp vai trái, cung vàng ngọc đỏ, ống tên mới, cờ Oriaris.
  - **Vua Đen Vocalt**: da xám tím, mắt tím rực, **con mắt thứ 3**, 4 nanh, **sừng quỷ cong**, tóc đen dài vệt tím, vương miện quân vua; giáp đen gai, thập tự tím phát sáng trên ngực, móng pha lê, áo choàng rách; **7 quân hậu đen bay vòng quanh** (7 vị vua bị lừa).
  - **Sứ Giả Vocalt**: mũ trùm nhọn, **mặt nạ sứ trắng mắt đỏ có lỗ khoá**, găng đen; áo khoác dài viền đỏ, khăn đỏ 2 đuôi bay, ổ khoá đồng & chùm chìa khoá ở đai.
- `test_skills` 715/715; Edge headless: 6 skin trên bệ, không lỗi JS.

### 76. Sự kiện Ngục Linh Hồn: đợt 3 (Thử Thách Vua, mã quà chéo LIFEQUEST, hiệu ứng hạ gục, tên qua mạng)
- Người dùng: "làm đợt 3 đi".
- **Thử Thách Vua** (`src/kingTrial.js`, vào trận `?mode=1v1&trial=<0..6>`): đấu "linh hồn vị vua" = bot Khó **+30% máu, +15% sát thương** (`powerMult` trong `itemHit`), trận **5 mạng**, kèm 1 luật riêng:
  1. Gió Bấc: cứ 8s bạn bị chậm 35% trong 2,5s (thông báo + sương giá phủ màn hình).
  2. Hạn Hán: không có gói hồi máu, hồi máu của bạn x0,5 (`Vital.regenMult`).
  3. Mặt Băng: trượt theo đà (vận tốc đuổi dần theo hướng muốn đi; lướt / tốc biến không trượt).
  4. Hơi Thở Rừng Già: linh hồn vua không bị đánh 3s thì hồi 2,5% máu/giây.
  5. Mưa Thiên Thạch: cứ 4,5s một thiên thạch rơi quanh bạn, vòng đỏ báo trước 1,2s, trúng mất 9% máu.
  6. Đêm Đen: chỉ thấy trong 13m (lớp phủ tối quanh người, tướng địch ngoài tầm bị ẩn; HUD vẫn rõ).
  7. Đội Kỵ Sĩ Bắc Ire: phe vua thêm 2 lính cận chiến mỗi đợt.
  - Trong màn hình ngục, mỗi phòng có khung Thử Thách Vua (luật, nút "Đấu với linh hồn vua"); đấu được phòng đang mở & phòng đã giải phóng (đấu lại không có quà). **Thắng phòng đang mở: giải thoát ngay** (xong cả 3 nhiệm vụ, nhận quà phòng). **Thua: +1 Linh Hồn Ấn**. Băng luật hiện đầu trận; bảng kết thúc trận ghi kết quả.
- **Hiệu ứng hạ gục "Xích Đứt"** (`src/chainBurst.js`, đồ trang trí `killfx-chain`): hạ tướng địch -> vòng xích vàng siết quanh người rồi vỡ tung, mắt xích văng & nảy trên đất, chớp sáng + sóng vàng. Nhận khi **thắng Thử Thách Vua lần đầu**; bật / tắt trong Hồ sơ (hàng "Hạ gục").
- **Mã quà tặng chéo** (`src/giftCode.js`, không phụ thuộc gì - chép sang LIFEQUEST dùng chung): dạng `LQ-GXXX-XXXX` / `LA-AXXX-XXXX`, 4 ký tự ngẫu nhiên + 3 ký tự kiểm tra (FNV-1a + muối), bảng 32 ký tự bỏ I/O/0/1; không phân biệt hoa thường / gạch. Life Arena: ô "Mã quà" trong màn hình ngục, mã **G** (LIFEQUEST tặng khi xong Chương 2) -> skin Gusest, mỗi máy dùng 1 mã 1 lần; giải phóng đủ 7 vua -> hiện mã **A** (lưu cố định) để nhập bên LIFEQUEST (trang phục Shine Emperor Aris), có nút Chép. Mã mẫu để thử: `LQ-GGUS-EV4P`.
  - **Phía LIFEQUEST chưa làm** (khác repo): cần phát mã G khi `LQPast.isDone()` (Chương 2 xong) và ô nhập mã A -> trang phục Aris.
- **Chơi qua mạng**: gửi tên + danh hiệu trong hồ sơ cho đối thủ (`champ.name`, `start.hostName`, `?oname=`), thanh máu đối thủ hiện "Life · Người Giải Phóng · <tướng>" (đã thoát HTML).
- `test_skills` **743/743** (28 test mới: mã quà, kết quả thử thách, 7 luật), `test_online` 69/69. Edge headless: khung thử thách, Đêm Đen, Mưa Thiên Thạch, Xích Đứt, ô nhập mã - không lỗi JS.

### 77. Vua Đen Vocalt: mặt mới + chiêu hiệu ứng riêng
- Người dùng: mặt skin Vocalt "xấu quá"; đây là 1 trong 2 skin chính nên chiêu phải đẹp.
- **Mặt mới**: da trắng tái, **mặt nạ đen** che nửa trên có 2 cánh vểnh, khe mắt tím rực xếch (sáng dần theo tầng Huyết Khát - `champ.eyeMat`), ngọc tím giữa trán, viền tím; nửa dưới môi tím nhếch mép, 1 nanh nhỏ, vân quỷ trên má. Bỏ con mắt thứ 3 & 4 răng nanh.
- **Chiêu** (`skin.fx = 'vocalt'`, `BloodVampire.vocalt`; chỉ hình ảnh, số liệu y hệt - test so 2 bản):
  - Toàn bộ máu đỏ của chiêu -> **khí quỷ tím** (`cBlood/cDark`): vết cào, máu bắn, hút máu, sóng mắt, mắt khổng lồ, khói, ấn; quầng Huyết Cuồng & khiên bất tử tím.
  - Đánh thường: vệt cào tím phát sáng phủ thêm; đòn cuối loang **sàn cờ** trước mặt.
  - Z: **cổng hư không** (đĩa đen viền tím, đốm sáng bay lên) ở chỗ đi & chỗ đến; mỗi lần cắn: **vòng xích siết** quanh con mồi + sàn cờ dưới chân.
  - X: **sàn cờ đen tím loang ra** cả vùng choáng + **7 quân hậu đen trồi lên** quanh vòng rồi chìm; ai bị choáng có vòng xích trói.
  - C: **sợi xích** phóng thẳng tới mục tiêu + xích siết; ấn trên đầu thành **thập tự quân vua đen** xoay, dưới chân có **vòng xích** xoay.
- `test_skills` 748/748 (5 test mới). Edge headless: mặt mới (phóng to), Z / X / C / đánh thường, không lỗi JS.

## Ngày 28/11/2026

### 78. Bản đồ: giữa phình hình thoi + làm lại đồ hoạ
- Người dùng: giữa bản đồ rộng ra hình thoi cho rộng chỗ tung chiêu; đồ hoạ cũ (lưới neon) "nhìn giả".
- **Hình thoi** (`MAP.midHalfWidth` 31, `diamondFlat` 6, `diamondEnd` 40; hàm `laneHalfWidthAt(z)`): rộng 42m ở hai đầu -> **62m ở sông**, thu dần về trước trụ. `World.clampToBounds` chặn theo bề rộng tại z (mọi chiêu lướt / kéo / đẩy đi qua hàm này), sảnh luyện tập vẫn hình chữ nhật. Bụi cỏ 4 -> 6 (2 bụi to ở cánh thoi bên sông, 2 bụi nhỏ mép thoi), cục máu dời ra x = ±27.
- **Đồ hoạ** (`map.js`, hoạ tiết vẽ bằng canvas, hạt giống cố định): sàn đá lát so le + lớp loang đất / rêu trộn trong shader; vách đá khối thấp đa giác 2 hàng theo viền thoi, rêu; suối nước động (shader gợn sóng, bọt bờ, sỏi); bệ nhà chính bằng đá có khắc ngữ phát sáng; pha lê lớn sau vách cuối; đuốc màu phe dọc vách; ~170 cây thông, đá tảng, cỏ bên ngoài; ánh nắng chiều ấm + ánh trời.
- Edge headless: 60 FPS ở cả đồ hoạ Cao lẫn Thấp (~47k tam giác, 184 lệnh vẽ). `test_skills` **750/750** (thêm test cạnh xiên hình thoi).

### 79. Chế độ 2v2 với bot (Bước 1 + 2): bạn + 1 bot đồng đội đấu 2 bot
- Màn hình chính: nút **Đồng đội · 2 vs 2** mở bảng chọn tướng (`?mode=2v2`, ép tướng bot: `&ally=frost&bots=mage,tyrant`). 3 bot là 3 tướng ngẫu nhiên khác nhau, khác tướng của bạn; đội chết đủ **12 mạng** (`MATCH.teamDeathsToLose`) là thua.
- Bot nhiều kẻ địch: `pickTarget()` (gần, ít máu, đang bị khống chế, đang đánh đồng đội; giữ mục tiêu cũ), né chiêu của mọi tướng địch, chạy tới giúp đồng đội từ 32m, bị 2 đánh 1 thì rút sớm (`outnumbered()`), đi đường theo đồng đội và đứng lệch trái/phải (`laneSide`).
- Vàng hỗ trợ 60 (`GOLD.assist`) cho đồng đội đứng gần người hạ. Băng Tâm hồi cho bạn hiện số hồi máu; thông báo "ĐỒNG ĐỘI ĐÃ BỊ HẠ GỤC".
- Sim 2v2 bot Thường 40 trận: Xanh 20 – Đỏ 20, TB 6.1 phút, ~19 mạng/trận, không hết giờ. `test_skills` 750/750, build OK, Edge headless `?mode=2v2`: 4 tướng, 24 chấm mạng, không lỗi JS.

### 80. 2v2 qua mạng (Bước 3): 2 bạn cùng phe vs 2 bot, hoặc mỗi bạn kèm 1 bot
- Bảng "Chơi với bạn" thêm dòng **Kiểu trận** (chủ phòng chọn, khách thấy theo): **1 vs 1** · **2v2 Cùng phe** (2 bạn vs 2 bot) · **2v2 Đối đầu** (mỗi bạn + 1 bot). Chủ phòng bốc 2 tướng bot (khác tướng 2 bạn) + dùng độ khó của mình, gửi trong lệnh bắt đầu (`?fmt=coop|vs&bots=..&diff=..`).
- `online.js`: tướng định danh theo ô `netSlot` (`b0 b1 r0 r1`; 1v1 vẫn `blue`/`red`), ảnh chụp / sự kiện lặp mọi ô; `HostSync` nhận `remote` (tướng của khách); trạng thái riêng (dấu tên Tiễn Nữ, ấn Ảnh Sát, Huyết Ấn Ma Quân) gửi theo **từng kẻ địch** (`ex[]`). Bot chạy trên máy chủ phòng; khách thoát thì bot thay tướng khách như 1v1.
- Ruby: 2v2 Cùng phe tính như thắng bot (đối thủ là bot), Đối đầu tính như thắng người.
- `test_online` **86/86** (17 test 2v2 mới: cả 2 kiểu, khớp vị trí / máu 4 tướng, sự kiện hạ gục, dấu tên đúng kẻ địch thứ 2). Edge headless 2 tab nối thật qua PeerJS: cùng phe, đối đầu, 1v1 đều khớp 2 máy, không lỗi JS. `test_skills` 750/750.

## Ngày 29/11/2026

### 81. Hình thoi to hơn: 62m -> 88m ở sông
- Người dùng vẫn muốn thoi to hơn. `MAP.midHalfWidth` 31 -> **44** (88m), `diamondFlat` 6 -> **10** (đoạn rộng nhất dài 20m); `diamondEnd` giữ 40 (trước trụ vẫn hẹp 42m). Vách / sàn / cây tự dựng theo viền mới.
- Bụi cỏ 6 -> **8**: 2 bụi sông ra x = ±27 (to hơn 11×14), 2 bụi mép thoi ra (±27, ±17), thêm 2 bụi giữa thoi gần sông (±10, ±11); cục máu ra x = ±38.
- Sim 1v1 bot Thường (6 trận/cặp, so với thoi cũ): độ dài trận không đổi (7.4 phút); Tiễn Nữ 56 -> 76%, Pháp Sư 30 -> 43%, Băng Tâm 30 -> 13%, Bạo Quân 78 -> 65%, Hộ Vệ 78 -> 59% (mẫu nhỏ, dao động lớn). Sim 2v2: Xanh 19 – Đỏ 21, 6.1 phút.
- `test_skills` 750/750 (test cầu đuổi đổi hướng chạy vì bụi mới ở (10, -11) che mất mục tiêu - đúng luật bụi), `test_online` 86/86.

### 82. Tướng 11: Hắc Giông · Mặc Triều Huyết Nhãn (kỳ giông axolotl đen mắt đỏ - ý tưởng của người dùng)
- Người dùng đưa ngoại hình + chiêu 1 (lặn đất, mực, gợn sóng đỏ), chọn các chiêu còn lại trong bảng: Z lặn lâu hơn / chậm hơn, X "lao lên xoáy vòng vòng lớn", C Huyết Triều, nội tại tái sinh khi lặn. File `src/axolotl.js` (`BlackAxolotl`), số liệu `AXOLOTL_SKILLS` / `AXOLOTL_STATS`, đấu sĩ cận chiến **2900 máu**.
- **Nội tại Tái Sinh:** đang lặn hoặc đứng trên vệt mực của mình hồi **3% máu/giây** (hiện số hồi mỗi giây).
- **Z – Lặn Mực** (7s): lặn **2s**, chạy **x2.5 tốc đi bộ** (nước rút không cộng), **không bị chọn làm mục tiêu / không nhận sát thương / phe địch không thấy** (chỉ thấy vệt mực + gợn sóng đỏ), nhả vệt mực làm chậm 30%; trồi lên gợn sóng đỏ **320** + hất nhẹ. Lớp gốc thêm `isUntargetable` (`World.enemiesOf` bỏ qua, `canSee` trả false, `takeDamage` = 0).
- **X – Xoáy Vĩ Huyết Luân** (6s): lao lên 7m rồi xoáy vòng bán kính 5m trong 1.2s (vẫn đi được, x0.75 tốc): **3 nhịp × 180** + chậm 35%. Đang lặn dùng X thì trồi lên ngay (có gợn sóng) rồi lao.
- **C – Huyết Triều** (8s, tầm 12m): xoáy nước đỏ bán kính 6m kéo dần kẻ địch vào tâm (7 m/giây) trong 1.5s, rồi kỳ giông khổng lồ ngoi lên đớp **700** + hất tung. Bot né được (vùng nguy hiểm).
- Hình: đầu bè, mắt đỏ phát sáng, 3 cặp mang đỏ phập phồng, đuôi 5 đốt có vây viền đỏ đong đưa; lặn thì chìm hẳn xuống đất, chỉ còn đôi mắt đỏ (phe mình thấy).
- Bot: lặn áp sát -> tới sát thì X trồi lên xoáy; C khi đối thủ đang bị hất / đứng sát; rút lui thì lặn về nhà (hồi máu). Bản đầu sim chỉ thắng 10% -> tăng gợn sóng 250 -> 320, nhịp xoáy 140 -> 180 + chậm, C 600 -> 700, kéo 4.5 -> 7 m/giây, máu 2700 -> 2900 -> **40%** (bot Thường, 8 trận/cặp).
- `test_skills` **784/784** (34 test mới), `test_online` **88/88** (121 cặp tướng diễn lại chiêu không lỗi). Edge headless: mô hình, lặn (chìm hẳn), xoáy, Huyết Triều + kỳ giông khổng lồ, không lỗi JS.

### 83. Hắc Giông: bỏ miệng, ngực bụng đỏ sẫm, bỏ dải màu phe; tăng sức (người dùng: yếu)
- Hình: bỏ miệng; thân đen, ngực + bụng đỏ sẫm (bản đỏ tươi quá chói); bỏ dải màu phe xanh ở cổ tay (2 phe như nhau, nhận phe qua thanh máu).
- Số: Z hồi 7 -> **6s**, gợn sóng 320 -> **380**, choáng khi trồi 0.4 -> **0.6s**; X mỗi nhịp 180 -> **200**; C 700 -> **800**; đánh thường 180/270 -> **200/300**; máu 2900 -> **3000**.
- Sim (bot Thường): 40% -> ~**65%** (thử 76% với X 230 / C 850 / máu 3100 -> lùi lại). `test_skills` 784/784, `test_online` 88/88.

### 84. Hắc Giông làm lại: hướng HOÁ HUYẾT LONG + làm lại toàn bộ hiệu ứng
- Người dùng: "đánh không đau, đồ hoạ chiêu hơi xấu, chưa có combo, có thể thay đổi chiêu" -> chọn hướng **Hoá Huyết Long** (bỏ Huyết Triều).
- **NỘ** (số ở góc ô C): đánh thường trúng tướng +6, mỗi lần chiêu trúng tướng +15, bị tướng đánh +3; 4s không đánh nhau thì tụt. Đầy 100 mới dùng được C.
- **C – Hoá Huyết Long** (8s): gầm 300 + hất văng quanh 6m, hoá rồng **5s**: to x1.75 (sừng, gai lưng, móng vuốt, gân đỏ), hồi 15% máu, nhận 75% sát thương, chạy x1.1, vồ cắn tầm 5.8 / 240 (360). Ô Z / X đổi tên + vùng ngắm:
  - **Long Độn** (Z rồng, hồi 3s): lặn ngầm lao 12m (không bị chọn làm mục tiêu), gai đỏ đen xé đất dọc đường, **380** + hất tung mọi kẻ trên đường.
  - **Long Vĩ** (X rồng, hồi 3s): quật đuôi một vòng 8m, **450** + đẩy văng + chậm 40%.
- Hiệu ứng mới: trồi lên **phun cột mực** (vỏ đen lõi đỏ) + gai mực; X **lưỡi mực xoáy** (lưỡi liềm viền đỏ) thay vòng tròn; vũng mực loang có ánh bóng; vệt cào mực mỗi đòn đánh; trúng đòn toé mực; hoá rồng có cột xoáy đỏ đen + vòng gai; Long Độn để lại vết nứt đỏ.
- Giao diện: ô Z đổi tên khi là rồng (`recastName`), ô X hiện năng lượng chiêu rồng (`recastCost`), thanh máu nâng theo thân rồng (`barLift`). Qua mạng: gửi kèm dạng rồng khi tung chiêu (`netCastState`) để khách diễn lại đúng chiêu.
- Cân bằng (bot Thường): bản đầu 76% -> nộ khó tích hơn, rồng 6 -> 5s, hồi máu 25 -> 15% -> **64%** (dạng thường riêng ~57%).
- `test_skills` **802/802**, `test_online` **92/92** (4 test mới: khách thấy hoá rồng, Long Độn, Long Vĩ, hết giờ về dạng thường). Edge: chụp từng chiêu, không lỗi JS.

### 85. Hắc Giông: thanh NỘ + sửa không hoá rồng được ở sảnh luyện tập
- Lỗi (người dùng báo): nộ chỉ tính khi trúng **tướng** -> đánh hình nhân luyện tập nộ mãi bằng 0. Sửa: hình nhân tính như tướng, lính được 1/4 (`RAGE.minionFactor`), trụ không có.
- **Thanh nộ** dưới thanh năng lượng (chỉ hiện với tướng có nộ): `NỘ x / 100`; đầy thì viền đỏ nhấp nháy "NỘ ĐẦY · BẤM C HOÁ RỒNG"; đang là rồng thì đếm ngược "🐉 RỒNG 4.3s".
- Edge (sảnh luyện tập): đánh hình nhân + 3 lần X -> đầy nộ -> bấm C hoá rồng. `test_skills` 804/804, `test_online` 92/92, sim 67%.

### 86. Hắc Giông: nộ tụt chậm hơn
- Người dùng: hết nộ nhanh. Nguyên nhân: nộ tụt sau 4s không đánh trúng, mà X hồi 6s -> chờ chiêu là tụt. Sửa: tụt sau **8s**, **4/giây** (trước 8/giây).
- Sim bot Thường 67% -> 73% (bot hoá rồng thường hơn); để người dùng chơi thử trước rồi mới bù. `test_skills` 804/804.

### 87. Hắc Giông: rồng 5s -> 8s
- Người dùng: tăng thời gian rồng. Rồng **8s** (sim 84%) -> bù bằng phòng thủ: nhận 75% -> **90%** sát thương, hồi khi hoá 15% -> **10%** máu (không đụng tích nộ / chiêu rồng) -> sim ~**76%**.
- `test_online` chờ hết rồng theo thời gian thật (trước cố định 6s). `test_skills` 804/804, `test_online` 92/92.

### 88. Hắc Giông: dồn sức mạnh sang dạng thường (01/12/2026)
- Người dùng: cầm con mực múa cả bộ chiêu chưa biến hình chưa tới 1/3 máu địch; sim 69% là ảo vì bot chỉ rút khi mất ~1/3 máu -> đứng ăn đòn tới lúc rồng.
- Z trồi lên 380 -> **480**, X 200 -> **250**/nhịp, gầm hoá rồng 300 -> **450**, đánh thường 215 / 320. Bù: Long Độn 340, Long Vĩ 400, hồi máu khi lặn 3% -> **2%**, nộ 5 / 12. Sim bot Khó 69% -> 74%. Người dùng chơi thử: ổn.

### 89. Khoá tướng + Cửa hàng tướng (01/12/2026)
- Người dùng chốt: **miễn phí** Đấu Sĩ, Pháp Sư, Hộ Vệ, Tiễn Nữ · **Ma Quân** tặng khi thắng trận đầu (bất kỳ trận nào) · **Bạo Quân 200 Ruby** (Tân thủ) · Vạn Thú, Hỏa Quyền, Băng Tâm, Ảnh Sát, Hắc Giông **1400 Ruby**. Số liệu: `CHAMP_SHOP` (skillConfig.js).
- `src/champOwnership.js`: lưu `lifeArena.champs` (tự lên Supabase). Có skin của tướng nào = có tướng đó. **Người chơi cũ** (đã có dữ liệu `lifeArena.*` trước bản này) được mở hết 11 tướng; nhận diện lúc nạp module, trước khi main.js ghi gì.
- Đấu tập thử được mọi tướng. Đấu Bot / Đồng đội / Thử Thách Vua / Chơi với bạn chỉ chọn tướng đã có (thẻ khoá hiện giá, bấm thì mở cửa hàng; URL `?mode=1v1&champ=<khoá>` tự đổi sang tướng đã có).
- Nút 🛒 Cửa hàng ở màn hình chính (trước là "Sắp có"): mua, "Thử ở Đấu tập". Màn hình chính hiện 🔒 + giá dưới tên tướng chưa có. Thắng trận đầu: dòng "🎉 Mở khoá tướng mới" ở màn kết quả.
- Kiểm thử logic 16/16 (Node, localStorage giả), `test_skills` 804/804, `test_online` 92/92, build ổn. Chưa chạy thử giao diện trên trình duyệt.

### 90. Màn hình chính gọn lại (01/12/2026)
- Thanh trên chỉ còn Ruby, Cửa hàng, Cài đặt. Tài khoản / Giftcode / Góp ý chuyển vào bảng Cài đặt (dòng "Khác"); nút Cài đặt viền cam khi lưu lên mạng lỗi.
- Đấu Bot + Đấu tập: 2 hình thang vuông ghép theo đường chéo (`.hs-mode-pair`). Banner Ngục Linh Hồn chuyển lên trên cột chế độ: hết đè hàng nút "Tất cả tướng".

### 91. Đổi tên tướng sang tên ngắn kiểu tiếng Anh (01/12/2026)
- Terro, Albo, Solva, Rokka, Venya, Noxa, Fera, Fogo, Gelia, Selyx, Axo (từ tự ghép theo gốc Latin / Tây Ban Nha / Bồ Đào Nha, người dùng chọn). Danh hiệu tiếng Việt giữ làm dòng phụ.

### 92. Sảnh luyện tập: danh sách tướng hàng ngang (01/12/2026)
- Mỗi tướng 1 hàng (tên · danh hiệu), bỏ khung ô; vai trò hiện khi rê chuột.

### 93. Cửa hàng tướng toàn màn hình (01/12/2026)
- Mỗi ô chỉ avatar (chụp từ mô hình 3D) + tên + giá; bấm ô giá để mua. Kiểm tra bằng ảnh chụp Edge headless (1600x900, 844x390).

### 94. Tướng 12: Campa · Ngân Chung Thánh Nữ - hỗ trợ hồi máu + tăng giáp (05/12/2026)
- Người dùng: chưa có tướng buff hồi máu / tăng giáp -> chọn hướng #2 (hào quang chuông). `src/bell.js`, số liệu `BELL_SKILLS` / `BELL_STATS`, 1400 Ruby.
- **Giáp từ buff dùng chung** (character.js): `applyArmorBuff(key, ratio, giây)` - mỗi nguồn 1 giá trị, nguồn khác cộng dồn, trần **40%** (`ARMOR_BUFF.cap`); cộng giáp đồ tối đa **60%** (tính trong `itemHit`). `cleanseCC()`: hết choáng / kéo / chậm / tê liệt / giam (đang bị hất vẫn rơi xuống).
- **Nội tại Thánh Âm Hộ Thể**: bản thân + đồng đội trong 7m **+8% giáp**. Đánh thường: nốt nhạc tầm 11m, 215 / 320.
- **Z – Ngân Chuông Chấn** (6s): sóng âm hình cung bay 12m: địch **480** + chậm 30%; bản thân + đồng đội bị sóng đi qua hồi **260**.
- **X – Hộ Thể Kim Chung** (7s): chuông vàng úp lên đồng đội gần điểm ngắm (không có thì lên bản thân): **+30% giáp 2.5s**, giải khống chế; chuông chạm đất đẩy lùi + **260** + chậm 40% kẻ địch trong 3.5m.
- **C – Thánh Ca Vạn Hưởng** (8s): vùng 6m trong 4s: chuông mở màn **450**; phe mình +20% giáp, hồi 4% máu/giây; địch chậm 35%, mất 200 máu/giây.
- Bot: thả diều; X cứu đồng đội đang bị khống chế / yếu máu, hoặc lên bản thân khi bị áp sát; C đặt sao cho cả mình lẫn đối thủ trong vùng; **không đuổi qua trụ địch còn đứng** (bản đầu đuổi vào tận suối địch rồi chết).
- Sim bot Khó (8 trận/cặp): bản đầu **10%** (ép địch còn ít máu mà không kết liễu được) -> tăng sát thương + chậm ở X -> **40%** (35-30-23; Băng Tâm cùng sim 28%). Vẫn thua nặng Ma Quân / Hắc Giông (cận chiến); thắng Pháp Sư 8-0 (nghi bot Pháp Sư trước).
- `test_skills` **839/839** (35 test mới), `test_online` **94/94**. Edge headless: sảnh luyện tập Z / X / C + màn hình chính, không lỗi JS.

### Việc có thể làm tiếp
- Đã chuyển sang [TODO.md](TODO.md) (28/11/2026). Việc chưa làm ghi ở đó; file này chỉ ghi việc đã xong.
