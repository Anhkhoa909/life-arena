# Achive – Nhật ký dự án Life Arena

## Nhật ký cũ
- [23/11 → 26/11/2026 · mục 1–52](archive/2026-11-23_26.md): nền tảng, 1v1, 7 tướng đầu, bot, chơi qua mạng, vàng & đồ.
- [27/11/2026 · mục 53–77](archive/2026-11-27.md): ghép đồ, Hỏa Quyền, Băng Tâm, Ảnh Sát, hiệu ứng chiêu, màn hình chính, Ruby, sự kiện Ngục Linh Hồn & skin.
- Việc cần làm: [TODO.md](TODO.md).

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

### 95. Skin Hắc Giông: Huyết Giáp Cuồng Long + mua skin bằng Ruby (10/12/2026)
- Người dùng gửi ảnh tham khảo kỵ sĩ giáp đen cuồng chiến -> làm thiết kế riêng (không chép): giáp sắt đen nhiều lớp như vảy, mũ giáp đầu kỳ giông khe mắt đỏ, mang thành gai sắt đầu than hồng, áo choàng ngắn rách, giáp đuôi. Giữ dáng kỳ giông. Sử Thi, **1500 Ruby** (`price` trong skins.js).
- Hoá rồng: giáp nứt lộ dung nham (thêm vào `dragonParts`). `axolotl.js`: màu hiệu ứng đọc qua `fxBlood / fxInk / ...` (skin đặt `fxColors`) -> than hồng + sắt, mực thành mảnh giáp vụn, va chạm toé tia lửa (`spawnSparks`).
- Mua: nút "Mua · 1500 Ruby" trên thanh Đang xem thử (`buySkin`), mua xong mặc luôn. Thanh xem thử xuống 2 dòng trên màn nhỏ.
- `test_skills` **848/848** (9 test mới: sát thương y hệt, dọn sạch hiệu ứng, mua Ruby), `test_online` 94/94. Edge headless 1600 / 1280 / 844: hiển thị ổn.

### 96. Làm đẹp phong cách khối không tốn máy: bóng giả, viền khối, hoạt ảnh (10/12/2026)
- Người dùng thử xem mô hình người 3D (X Bot + đồ gắn xương) -> "nhìn hơi ngố" -> giữ khối, làm đẹp mà không bật bóng đổ (lag).
- **Bóng giả** (`makeBlobShadow`, modelParts.js): vệt tròn mờ dưới tướng / lính / trụ; tướng nhảy thì nhỏ + mờ đi, chết / lặn thì ẩn.
- **Viền tối mép khối**: vá shader MeshStandardMaterial dùng chung; chỉ hộp đã `markEdges()` (uv dời +2) mới tối mép -> bản đồ, cầu, nón không đổi.
- **Hoạt ảnh**: chạy đổ người + nhún theo bước, nghiêng khi rẽ, đứng thở, tiếp đất khuỵu gối, dừng chạy ngả nhẹ, trúng đòn giật người + chớp trắng (dựa vào máu tụt -> chơi qua mạng cũng thấy; chỉ chớp vật liệu không phát sáng).
- `test_skills` 848/848, `test_online` 94/94. Edge headless: so trước / sau trong trận & màn hình chính.

### 97. Sự kiện Đại Tiệc Năm Thiên Tài: khung + Hồi 1 (10/12/2026)
- Thiết kế: [docs/su-kien-dai-tiec-nam-thien-tai.md](docs/su-kien-dai-tiec-nam-thien-tai.md). Code: `src/galaEvent.js` (4 sảnh, nhiệm vụ, Thiệp Mời ✉, hằng ngày, Giờ Khiêu Vũ 20h–22h x2). `OPEN_HALLS = 1`: hồi 2–4 hiện "Sắp mở".
- Banner màn hình chính đổi sang Đại Tiệc; Ngục Linh Hồn mở qua nút trong màn hình sự kiện, vẫn tính tiến độ song song.
- Thử Thách Gia Tộc `?mode=1v1&gala=0`: bot Khó +20% máu +10% sát thương, 5 mạng; **Vũ Hội Mặt Nạ** ẩn tên + thanh máu đối thủ (`unit.masked`, unitBars.js). Thua +1 ✉, thắng qua hồi ngay.
- Skin quà sảnh chưa làm: phát bù khi thêm vào skins.js (`syncGalaRewards`).
- `test_skills` **859/859** (11 test mới), `test_online` 94/94. Edge headless 1600 / 844: ổn.

### 98. Màn hình chính = tranh sự kiện, chọn tướng qua nút (10/12/2026)
- Tranh do người dùng gửi (`public/art/gala-keyart.jpg`, nén PNG 3,1 MB -> JPG 417 KB): neo trái, mờ dần sang phải, phóng nhẹ chậm; tiêu đề "Đại Tiệc Năm Thiên Tài" góc dưới trái.
- Bệ tướng 3D + khối tên tướng + thanh chân dung chỉ hiện khi bấm nút **Tướng đang chọn** (`.picking`); nút thành "✓ Xong", Esc cũng về. Lúc xem tranh thì tắt vòng vẽ 3D cho nhẹ máy.
- Đổi tướng (tải lại trang) vẫn ở chế độ chọn tướng (sessionStorage 1 lần); xem thử skin / hoạt cảnh tự mở bệ tướng.
- Edge headless 1600 / 1280×1000 / 844: ổn (màn cao thì người thứ 4 trong tranh bị bảng chế độ che một phần).

### 99. Đại Tiệc: mở Hồi 2 · Bàn Cược Vàng (11/12/2026)
- `OPEN_HALLS = 2`. Nhiệm vụ: đủ 4 món · 30.000 sát thương lên tướng · thắng bot Thường/Khó (Dễ & online không tính). Quà 200 Ruby + 3 ✉ (skin Fogo "Vệ Sĩ Sòng Bài" chưa làm, phát bù sau).
- Thử Thách **Giao Kèo** `?mode=1v1&gala=1`: `champ.goldMult = 2` cho cả người chơi lẫn khách (Economy.give + vàng theo giây); chết mất nửa vàng đang có (world.onDeath). Người chơi thấy dòng "💰 Giao Kèo: mất X vàng" trong màn hạ gục; khách mất vàng hiện số vàng nổi trên đầu.
- `test_skills` **865/865** (+6 test), `test_online` 94/94. Edge headless: banner, mất vàng khi chết, bản đồ sảnh 2 mở: ổn.

### 100. Nút Sự kiện + sảnh sự kiện (11/12/2026)
- Nút ở màn hình chính thành nút **Sự kiện** chung: "Sự kiện · N đang diễn ra", tên sự kiện hot (Đại Tiệc 🔥 HOT), 2 dòng tình hình (hồi Đại Tiệc đang mở / phòng Ngục đang mở). Chấm đỏ khi bên nào có hồi / phòng mới xong chưa xem.
- Bấm vào: màn hình Sự kiện `#hs-events` **toàn màn hình, tỉ lệ 2:8**. Cột trái: ô **Thiên Tài** (Đại Tiệc, mặc định) và ô **Hợp Tác** (Ngục Linh Hồn, LIFEQUEST × Life Arena), mỗi ô hiện tiến độ, tiền sự kiện, nhiệm vụ hằng ngày, chấm đỏ; nút "Về sảnh" ở đáy. Khung phải: bảng sự kiện đang chọn (`#hs-gala` / `#hs-prison` nằm trong `.ev-stage`), bấm ô bên trái là đổi ngay. Bỏ nút Đóng riêng trong từng sự kiện và nút "⛓ Ngục Linh Hồn" trong màn Đại Tiệc; Esc đóng hết.
- Edge headless 1600×900 / 844×390: ổn.

### 101. Đổi tên sự kiện thành "Đại Tiệc Thiên Tài" (11/12/2026)
- "Đại Tiệc Năm Thiên Tài" dễ bị đọc thành "5 thiên tài" (năm = số 5) trong khi chỉ có 4. Đổi mọi chữ người chơi thấy + tài liệu; danh hiệu "Khách Quý Năm Thiên Tài" -> "Khách Quý Đại Tiệc". Tên file tài liệu giữ nguyên.

### 102. Đại Tiệc Hồi 3 + Kho đồ / Hòm Đại Tiệc (11/12/2026)
- `OPEN_HALLS = 3`. Thử Thách **Đấu Danh Dự** `?mode=1v1&gala=2`: `deaths: 3` (ai hạ đối thủ 3 lần trước thắng), không có lính (`NO_MINIONS` bỏ qua `spawner.update`).
- Quà sảnh đổi từ skin cố định sang **Hòm Đại Tiệc** (`src/inventory.js`, khoá `lifeArena.inventory`, tự đồng bộ mạng). Qua sảnh nhận 1 hòm vào **Kho đồ** (nút 🎒 thanh trên, số hòm chưa mở). Mở lúc nào cũng được: chọn 1 trong 4 skin quà sảnh chưa có → Xem thử / Nhận. Skin chưa có trong skins.js hiện "Sắp ra", chưa chọn được.
- Người đã qua sảnh ở bản cũ: mở game phát bù hòm (`chestsGiven`, không phát trùng).
- `test_skills` **874/874** (+9), Edge headless: Kho đồ (danh sách, mở hòm), Đấu Danh Dự (3 mạng, 0 lính): ổn.

### 103. Kho đồ toàn màn hình + 4 skin Hòm Đại Tiệc (11/12/2026)
- Kho đồ phủ kín màn hình; lựa chọn trong hòm thành thẻ lớn (tối đa 260px), giữa màn hình.
- 4 skin (skins.js, nhãn Sự kiện, nguồn "Hòm Đại Tiệc"): **Ca Sĩ Nhà Leonidas** (Venya, Bậc 3: mặt nạ vàng, hoa hồng, váy nhung 3 tầng, nốt nhạc bay quanh đầu, lông tên hồng) · **Vệ Sĩ Sòng Bài Abihinho** (Fogo, Bậc 3: comple đen gi-lê vàng, kính đen, tai nghe, phỉnh sòng bài, nhẫn đấm vàng, giữ lửa nắm đấm) · **Cận Vệ Oriaris** (Terro, Bậc 3: quân phục lễ trắng ngà, cầu vai tua rua, mũ lễ huy hiệu tháp, khiên tháp vàng tay trái) · **Vệ Sĩ Báo Đen Venkai** (Axo, Bậc 2: tai báo, vương miện, áo lông thú, ngọc lục bảo, đuôi vằn vàng; hiệu ứng chiêu lục bảo qua fxColors + hào quang).
- `test_skills` 874/874, `test_online` 94/94. Edge headless: 4 skin trên bệ, mở hòm chọn skin -> nhận, còn 2 hòm: ổn.

### 104. Ẩn nút chế độ khi chọn tướng + chế độ thử localhost (11/12/2026)
- Màn chọn tướng (`#home-screen.picking`) ẩn cột nút chế độ / sự kiện bên phải; chỉ còn nút XONG.
- `src/devFree.js`: `FREE_ALL` bật khi chạy `npm run dev` (không có `?real`): mở hết tướng, skin, đồ trang trí; Ruby hiện 999.999 (không ghi); tắt đồng bộ Supabase để không đụng tài khoản thật. Bản build/deploy không đổi.
- Hòm Đại Tiệc vẫn xét skin đã sở hữu thật (`ownsSkinSaved`), không bị "Đã có" hết khi đang ở chế độ thử.
- `test_skills` 874/874. Edge headless: build 0 Ruby + khóa bình thường; dev 999.999 Ruby + nhãn thử + không khóa; chọn tướng ẩn nút: ổn.

### 105. Hiệu ứng chiêu cho 4 skin Hòm Đại Tiệc (11/12/2026)
- Người dùng: "các skin chưa có hiệu ứng, vẫn cũ". Leonidas, Abihinho, Oriaris lên **Bậc 2** (đổi màu hiệu ứng chiêu + hào quang), Venkai đậm hơn.
- Móc màu theo `skin.fxColors` (giống Hắc Giông): archer.js `fxWind/fxLeaves/fxArc`; flame.js `fxFire/fxHot/fxEmber` + `fxColors.dragon`; vfx.js `spawnSlamImpact/spawnFissureTrail/spawnRoarBlast/buildTigerHead` nhận `fx`, `spawnDashGhost` nhận màu (Đấu Sĩ truyền `this.skin?.fxColors`). Không có skin thì giữ màu cũ.
- Leonidas: gió hồng, lá thành cánh hoa hồng, vệt xoáy vàng. Abihinho: lửa vàng kim, tàn lửa đỏ, rồng vàng vảy đen mắt đỏ. Oriaris: nứt / chấn động / bóng lướt vàng, đầu hổ thành sư tử vàng bờm nâu. Venkai: mực lục thẫm + mảnh vụn + tia vàng.
- `test_skills` 874/874, `test_online` 94/94. Edge headless trong Đấu tập: cả 4 skin đổi màu chiêu rõ, bản gốc không đổi.

### 106. Abihinho: Xả Nhiệt thành "Jackpot" (11/12/2026)
- Người dùng chê "chỉ thay màu", gợi ý chiêu 2 của Fogo bắn tia lên trời. Làm: `fxColors.jackpot` -> flame.js `spawnJackpot`: tia lửa vàng vút lên trời (trụ sáng cao 26), rồi 10-28 phỉnh đỏ / đen + đồng vàng rơi lộn vòng khắp vùng Xả Nhiệt, nằm trên sàn rồi mờ dần. Nhiệt càng cao tia càng to, rơi càng nhiều. Chỉ hình ảnh, không đổi sát thương / vùng.
- `test_skills` 874/874. Edge headless: thấy tia + phỉnh rơi, nằm sàn: ổn.

### 107. Trang phục ra ngoài màn chọn tướng (11/12/2026)
- Danh sách skin (`#hs-skins`) chuyển từ bảng "Chiêu thức & Trang phục" ra cột **Trang phục** bên phải màn chọn tướng (chỗ cột chế độ đã ẩn), lưới 3 thẻ, cuộn dọc khi nhiều; nút trái đổi tên "Chiêu thức".
- Bấm mặc / xem thử skin: trang tải lại nhưng vẫn ở màn chọn tướng (nhớ qua sessionStorage `lifeArena.homePicking`).
- Edge headless máy tính 1400x800 + điện thoại ngang 844x390: ổn.
- Sửa (người dùng báo "không chọn được skin"): canvas 3D `.hs-stage` đè lên cột -> thêm `.hs-wardrobe` vào nhóm `z-index: 2` (và ẩn khi chiếu hoạt cảnh). Kiểm bằng bấm chuột thật (CDP Input), không dùng `.click()` nữa.

### 108. Đại Tiệc Hồi 4: Cuộc Săn Trong Vườn Đêm (11/12/2026)
- `OPEN_HALLS = 4`. Nhiệm vụ (đã có sẵn): thắng bằng Fera / Axo · thắng mà chết ≤ 3 mạng · thắng 3 trận liên tiếp. Quà 300 Ruby, 5 Thiệp Mời, 1 Hòm Đại Tiệc.
- Thử Thách **Đêm Săn** (`?mode=1v1&gala=3`): tách luật Đêm Đen thành `nightCanSee` / `nightScreen` (kingTrial.js) dùng chung; main.js `GALA_NIGHT` ẩn địch ngoài 13m + phủ tối màn hình.
- Xong 4 hồi: nút sự kiện ghi "trận cuối Vị Khách Không Mời sắp mở" (thay "đã khép lại").
- `test_skills` 880/880 (+6 test Hồi 4 / Đêm Săn). Edge headless: bản đồ Hồi 4, địch 20m ẩn / 8m hiện, xong 4 hồi: ổn.

### 109. Bỏ phím Shift (chạy nhanh) + Space (nhảy), một tốc chạy chung (11/12/2026)
- controls.js bỏ Shift / Space; joystick không còn "đẩy sát mép = chạy nhanh".
- Mọi tướng (người, bot, điện thoại) chạy `runSpeed = walk + RUN_BLEND·(sprint - walk)`, `RUN_BLEND = 0.5` -> 12.0 (13.0 bị chê nhanh quá). Tướng nhanh / chậm giữ tỉ lệ. Hắc Giông lặn vẫn 2.5x tốc đi bộ.
- Hệ quả: Bạo Quân C (chậm 35% + khoá lướt) ở 4m bot Khó chạy không thoát nữa -> test chỉ kiểm "không né thì trúng"; ghi TODO chơi thử.
- `test_skills` 879/879, `test_online` 94/94.

### 110. Bản đồ sự kiện "Sảnh Khiêu Vũ" (11/12/2026)
- `LaneMap(scene, { theme: 'ballroom' })`: chỉ đổi hình, giữ nguyên đường, trụ, bụi, sông (không buff / cơ chế mới).
- Sàn đá cẩm thạch ca-rô + viền vàng, thảm đỏ giữa đường, hoa văn vàng giữa sân (vòng + tia + 4 viên kim cương màu gia tộc), tường cung điện kem + cột + rèm đỏ, đuốc thành cột đèn vàng, bàn tiệc trắng có nến, bụi cỏ thành rèm nhung.
- Dùng cho Thử Thách Gia Tộc của Đại Tiệc và `?map=ballroom` (vd `?mode=1v1&map=ballroom`). Map thường không đổi.

### 111. Đại Tiệc: trận cuối "Vị Khách Không Mời" (11/12/2026)
- Mở khi xong 4 hồi (`?mode=1v1&gala=final`), ô Trận cuối ở bản đồ sự kiện (tự cuộn tới, bấm chiếc nôi cũng tới). Đối thủ quỷ Vocalt = bot Khó Noxa mặc Vua Đen Vocalt, +30% máu +15% sát thương, 5 mạng, map Sảnh Khiêu Vũ.
- Luật 🟣 Ấn Ký Tím (`galaFinal.js`, số trong `MARK_RULE`): lần đầu sau 6s rồi cứ 10s gieo ấn (Vocalt phải trong 18m), 3s sau nổ: mất 12% máu tối đa + chậm 40% 1.5s; bạn đánh trúng Vocalt trước thì ấn tan. Vòng tím dưới chân + thanh đếm ngược trên HUD.
- Thắng: `finalWon` + danh hiệu "Khách Quý Đại Tiệc" (lần đầu), kể đoạn kết + lời kết. Kirra phát khi tướng ra mắt (dựa vào `finalWon`). Thua: +1 Thiệp Mời.
- `test_skills` 891/891 (+12), `test_online` 94/94. Edge headless: ô trận cuối, bấm chuột thật vào trận, ấn gieo / nổ (−264 = 12%), màn thắng, sau khi thắng: ổn.

### 112. Tướng 13: Kirra · Liệp Quỷ Sư (12/12/2026)
- Quà thắng trận cuối Đại Tiệc (`GALA_FINAL.rewardChamp`, `grantChamp`); ai đã có `finalWon` thì được phát bù lúc vào sự kiện. Không bán: cửa hàng hiện "🎭 Quà sự kiện" (`CHAMP_SHOP.event`).
- `src/hunter.js`: roi xích 7m, nội tại Dấu Săn (3 dấu thì Sable vồ, kẻ mang dấu bị lộ cả trong bụi), Z Vồ Mồi (ghìm chân, `applyRoot`) + Xích Kéo, X Giật Mặt Nạ (`applyMaskBreak`: chặn buff mới 1.5s), C Cuộc Săn Đêm (dồn dấu, gầm choáng). Bot `fightHunter`.
- Cân bằng: bản đầu bot chỉ thắng **6%** (roi 247 DPS, chiêu 6-7s). Chỉnh: roi 0.55s/210, Z & X hồi 4.5s (380 / 420), gầm 500, vồ 300, máu 3600; bot kéo khi địch cách > 3.5m, dùng C để đuổi. Giờ **41%** (+6 hoà / 96 trận); thua trắng Tiễn Nữ, Ma Quân, Hỏa Quyền (khắc cứng, chấp nhận).
- `test_skills` 920/920, `test_online` 96/96. Edge headless: thẻ Kirra trong cửa hàng ổn.

### 113. Terro: thân ghép khối (19/12/2026)
- Người dùng tự vẽ mẫu thân trên Tinkercad: lấy khối cơ bản xoay / lặp / cắt qua nhau thành khối phức tạp. `src/blockBody.js`: thân = 1 tấm vát xoay 4 lần; tay chân, găng, giày cũng ghép từ tấm vát; mỗi màu trong một khớp gộp 1 mesh.
- Thêm khớp khuỷu tay & cổ chân; chạy thì gối gập thật, đấm thì tay duỗi. Chân dài hơn nửa người (cao thêm 0.6, thanh máu nâng theo). Không có mặt (người dùng chọn). Chỉ số & tầm trúng đòn không đổi.
- 2 skin Gusest, Cận Vệ Oriaris dựng lại theo thân mới (màu từng phần: `skin.block`); tà áo Gusest dài tới cổ chân, 2 khúc bay theo chân.
- Thế đứng võ sĩ (người dùng chê chân chụm "hèn"): dạng chân rộng bằng vai, mũi chân mở, chân trái bước lên trước, lưng thẳng, tay hơi giang; chạy thì chân khép lại.
- `test_skills` 925/925, `test_online` 96/96. Edge headless: chạy, Z / X / C, lướt ở cả 3 ngoại hình, không lỗi.

### 114. Rokka: thân ghép khối (19/12/2026)
- Lùn, bè, nặng: thân 3 tấm đá dày, lưng gù phủ rêu, đầu nhỏ thụt giữa vai, tay dài quá gối, nắm đấm tảng đá, chân cột ngắn. Không có mặt. Màu phe ở vết nứt ngực & vòng cổ tay.
- `blockBody.js`: số đo chân & dáng đứng / dáng chạy tách thành thông số riêng từng tướng (`finishBody`: dim + style). Rokka đứng tấn rộng, chạy lắc người, cõng thì cúi tới trước.
- Skin Tường Đá Cổ dựng lại theo thân mới: đầu tháp canh, vai pháo đài, lưng là bệ tường có lỗ châu mai, mạch vữa, đai sắt, đuốc, dây leo; bỏ mắt khe tên & miệng cổng gỗ.
- `test_skills` 925/925, `test_online` 96/96. Edge headless: Bắt Cóc, Pháo Thạch + Vật, Vạn Thạch Hoá, lướt, không lỗi.

### 115. Solva: thân ghép khối + giáo mới + Shine Emperor (19/12/2026)
- Cao, mảnh, chân dài; thân trên để trần (cơ ngực, bụng, bả vai bằng khối), vòng cổ mặt trời, bao cổ tay vàng. Không có mặt. Da đổi từ vàng sang ngăm ấm cho khỏi lẫn vào vải vàng.
- Tà áo nhiều lớp: 1 lớp ngắn, 4 tà chéo, tà trước & sau 2 khúc dài tới cổ chân; chân đá về phía nào thì tà phía đó bay lên (`swayCloth`).
- Giáo ghép khối: lưỡi có lõi sáng, 2 ngạnh cong, mặt trời ở cổ giáo, chỗ nắm quấn da, đốc nhọn; giáo bay của chiêu Z cũng là cây này. Bình thường vác chéo sau lưng (mũi chúc xuống bên tay cầm, đuôi nhô trên vai trái), ra đòn thì vung ra trước, 0,8 giây sau mới thu về (`poseSpear`).
- Shine Emperor dựng lại theo thân mới: áo ngọc kín người, giáp vai vàng, tà xanh hoàng gia, tà sau rộng thay áo choàng, giáo lõi xanh. Hoạt cảnh: giơ giáo dựng đứng lên trời, camera lùi ra cho thấy trọn mũi giáo.
- `test_skills` 925/925 (sửa 1 kiểm tra: skin Aris giờ có tà áo dài thay cho áo choàng), `test_online` 96/96. Edge headless: đánh thường, Z, X, C, tụ sáng, hoạt cảnh, không lỗi.

### 116. Selyx: thân ghép khối + Sứ Giả Vocalt (20/12/2026)
- Ninja gọn, khom người thủ thế: mũ trùm sâu chỉ thấy bóng tối (không mặt), phù hiệu trăng khuyết trên vành mũ đổi màu theo dạng trăng, vạt áo bắt chéo, khăn quàng 2 đuôi nhiều khúc lượn sóng, đại phi tiêu 4 cánh đeo sau lưng (chỉ trang trí).
- Có khuỷu tay: tay trước co lại cầm phi tiêu, lúc phi thì giật qua vai rồi quất thẳng ra. Trăng Tròn vẫn đổi áo trắng, viền màu phe giữ nguyên. Chỉ số & chiêu không đổi.
- Skin Sứ Giả Vocalt dựng lại theo thân mới: áo khoác dài viền đỏ, mặt nạ sứ thon cằm, mũ chóp dài, ổ khoá & chùm chìa khoá ở đai, chìa khoá ngục khổng lồ sau lưng thay đại phi tiêu.
- Tà áo (`clothPanel`, `swayCloth`) chuyển từ `tyrant.js` sang `blockBody.js` để các tướng mặc váy dùng chung.
- `test_skills` 925/925. `test_online` 96/96, đôi lúc rớt "máu 4 tướng khớp" (bản cũ cũng vậy, xem TODO). Edge headless: trận 1v1 đánh thường, Z, X, C, không lỗi.

### 117. Venya: thân ghép khối + động tác kéo cung + 2 skin (20/12/2026)
- Người dùng chốt kiểu pha: thân & tay chân là khối tổng (tấm vát xoay chồng), váy & phụ kiện là khối ngang xếp tầng. Dáng mảnh, eo thon, bốt cao, váy 3 tầng viền sáng, 2 tà gió phía sau, đuôi ngựa 4 đốt, giáp vai lá, ống tên. Không có mặt.
- Kéo cung thật (`poseBow`): người xoay nghiêng, tay phải nắm đúng dây (`reach`: tự tính góc vai & khuỷu), dây cong theo tay, có mũi tên lắp sẵn; nhịp kéo theo hồi chiêu đòn thường nên tốc đánh nhanh thì kéo nhanh. Chiêu C ngắm lên trời. Buông cung thì cầm bên hông. Chỉ số & chiêu không đổi.
- Người Mang Cờ và Ca Sĩ Nhà Leonidas (váy dài 3 tầng, giữ mặt nạ vàng) dựng lại theo thân mới.
- `ribbon` (dải vải / tóc nhiều khúc) chuyển sang `blockBody.js` dùng chung với Selyx.
- `test_skills` 925/925, `test_online` 96/96. Edge headless: trận 1v1 đánh thường, Z, C không lỗi; X kiểm bằng script (cả 3 ngoại hình).

### 118. Ca Sĩ Nhà Leonidas: đầm dạ hội quý tộc (20/12/2026)
- Người dùng muốn váy kiêu sa hơn, đậm chất quý tộc. Thay váy 3 tầng bằng đầm chuông dài chấm gót (`buildGown` trong `archer.js`, bật bằng `skin.block.gown`): 16 nếp gấp, xẻ trước lộ lụa ngà thêu vàng, gấu ren, nơ to sau eo, đuôi váy 2 khúc kéo lê.
- Áo trễ vai, corset đan dây vàng, cổ quạt ren sau gáy, vòng cổ ngọc đỏ, tay phồng, găng dài, vương miện. Ống tên thu nhỏ.
- Dáng đứng / chạy riêng (`LADY`): thẳng người, bước ngắn. Chân bị váy che nên ẩn đi để không chọc thủng váy. Chỉ số không đổi.
- `test_skills` 925/925, `test_online` 96/96. Edge headless: mặc skin này đánh trận 1v1 (đánh thường, Z, X, C), không lỗi.

### 119. Fera: thân ghép khối (20/12/2026)
- Pháp sư bộ tộc mang dấu 3 linh thú: mũ trùm nguyên da đầu sói (mõm, nanh, tai) & áo choàng lông 4 khúc; vai trái lông vũ đại bàng; vai phải vảy hydra. Váy 2 tầng viền lông, 4 tà dài, vòng cổ nanh thú. Không có mặt.
- Gậy mới: 3 vuốt xương ôm ngọc linh hồn. Đứng thì chống gậy, chạy thì chĩa ra trước, đánh thường vung đầu gậy, Z / X / C giơ cao; lúc phóng C tay trái chỉ theo tia quét.
- 3 viên ngọc ở đai sáng dần theo bậc Thú Hồn (không bị tối theo người). Chỉ số & chiêu không đổi; 3 linh thú gọi ra vẫn là mô hình cũ.
- `test_skills` 925/925, `test_online` 96/96. Edge headless: trận 1v1 đánh thường, Z, X, C, không lỗi.

### Việc có thể làm tiếp
- Đã chuyển sang [TODO.md](TODO.md) (28/11/2026). Việc chưa làm ghi ở đó; file này chỉ ghi việc đã xong.
