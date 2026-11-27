# Achive – Nhật ký dự án Life Arena

## Ngày 23/11/2026

### 1. Sửa lỗi nền tảng
- **Game không chạy được**: `character.js` bị dán lặp 4 bản hàm `castSkillX` kèm dấu diff `-`/`+` → lỗi cú pháp. Đã dọn lại còn 1 bản sạch.
- **Chiêu X/C không gây sát thương**: controls truyền nhầm camera Three.js (không có `addShake`) → chiêu ném lỗi trước khi tính damage. Đã truyền đúng camera MOBA, gọi rung màn hình an toàn.
- Chiêu X trừ máu 2 lần; hình nhân chết vẫn bị kéo/choáng; nhãn sát thương ghi cứng.
- Vùng chỉ báo chiêu X chỉ ngược ra sau lưng; vùng chỉ báo không khớp hitbox.
- Đầu nhân vật bị ngửa mãi sau chiêu C; animation & camera bị vặn méo khi FPS thấp.
- Gom toàn bộ chỉ số vào `src/skillConfig.js` (một nguồn số liệu duy nhất).

### 2. Hệ thống máu kiểu Liên Quân
- Tướng 3000 máu, thanh máu có vạch chia (mỗi 100 / đậm mỗi 1000), vệt mất máu tụt chậm, ô cấp độ, tên.
- Năng lượng: chiêu tốn năng lượng, tự hồi; ô chiêu ám xanh khi thiếu.
- Hồi máu khi thoát giao tranh, bị hạ gục → đếm ngược hồi sinh.
- Số sát thương bay lên phân màu theo loại đòn (thường / chí mạng / chiêu / chiêu cuối / bị đánh / hồi máu).
- Hình nhân biết đánh trả (có vòng cảnh báo, bị choáng thì ngắt đòn).

### 3. Chế độ 1v1 một đường
- Bản đồ 1 đường có tường, sông, nhà chính hai phe (hồi máu phe mình, bắn phe địch).
- **Bụi cỏ**: núp thì địch không thấy, ra đòn bị lộ.
- **Trụ pha lê** (6000 máu): ưu tiên bắn lính, chuyển sang bắn tướng gây hấn.
- **Lính** ra theo đợt (2 cận chiến + 1 đánh xa), tự đi đường và đánh nhau.
- **Cục máu** hai bên sông.
- **Bot** điều khiển tướng đối thủ (combo, rút lui, ăn cục máu, không lao vào trụ).
- Luật: **ai chết 7 mạng trước là thua**; bảng tỉ số, màn hình Chiến thắng / Thất bại.

### 4. Sảnh & chọn tướng
- Vào game là **sảnh luyện tập với hình nhân**, nút **VÀO TRẬN 1v1**, nút **Về sảnh** trong trận.
- Bảng chọn tướng đặt dưới bảng hướng dẫn (cột trái); tướng chọn được ghi nhớ.

### 5. Tướng 2: Pháp Sư Xóa Trắng
- **Z – Thoái Cầu**: giật lùi 6m, tung cầu bay 7m ra trước → trúng thì sát thương + choáng.
- **X – Cầu Hư Vô**: cầu bay tới điểm chọn rồi nổ diện rộng.
- **C – Xóa Trắng**: 2 cầu bay chéo hội tụ, nổ trắng xoá (chớp trắng màn hình).
- Đánh thường **bắn cầu tầm xa** 11m; năng lượng 650 (nhiều hơn Đấu Sĩ).

### 6. Cân bằng
- Đấu Sĩ: sát thương ×30 theo thang Liên Quân; tầm X 24 → 16m; choáng X 1.2 → 0.75s, C 2.0 → 1.0s; đấm có giãn cách 0.5s (trước đây đấm ~4.5 phát/giây).
- Khống chế cắt ngang cú nhảy bổ (trước đây nhảy bổ miễn khống chế).
- Chống tung hứng: đang bị hất thì không bị hất cao thêm.
- Bỏ đèn khỏi đạn phép để tránh khựng hình khi bắn liên tục.

### Kiểm thử
- `node test_skills.mjs`: **134/134 đạt**. `npm run build`: thành công.
- Đã kiểm tra trên trình duyệt (Edge headless): sảnh, chọn tướng, vào trận, chiêu thức, bụi cỏ, trụ, lính.

### Cách chạy
- `npm run dev` → http://localhost:5173/ (sảnh) · http://localhost:5173/?mode=1v1 (trận)

## Ngày 24/11/2026

### 7. Git
- Đã `git init` (nhánh `main`), thêm `.gitignore` và `.gitattributes` (giữ LF).
- Commit đầu tiên `b4b2ebd` (24/11/2026), danh tính đặt riêng cho repo này (`git config user.name/user.email`, không phải `--global`).

### 8. Độ khó bot (Dễ / Thường / Khó)
- Bot cũ quá mạnh: phản xạ 0.18s, X choáng xong là nối C gần như 100% (khoá cứng người chơi), chiêu cách nhau 0.6–1.1s.
- Thêm `BOT_DIFFICULTY` trong `src/skillConfig.js`: phản xạ khi vào giao tranh, sai số ngắm, giãn cách chiêu, xác suất dùng chiêu, xác suất nối combo khi đối thủ bị choáng, nghỉ giữa các cú đấm, ngưỡng máu rút lui, có dám lao vào trụ không.
- **Khó** = bot cũ. **Thường** (mặc định): nối combo 45%, chiêu cách 1.4–2.2s. **Dễ**: nối combo 15%, chiêu cách 2.2–3.2s, đấm chậm.
- Sảnh có hàng nút chọn độ khó (ghi nhớ lựa chọn, URL `?diff=easy|normal|hard`); tên bot trong trận hiện mức độ khó.
- Kiểm thử: **140/140 đạt** (chạy lại 6 lần đều ổn định); `npm run build` thành công.
- Ghi chú cân bằng: đấm thường ~470 sát thương/giây, đứng yên ~6 giây là chết dù bot ở mức nào.

### 9. Giảm tầm kéo Đấu Sĩ
- Chiêu X (Dậm Đất): tầm kéo 16 → **12m**; bề rộng giữ 6.5m. Vùng chỉ báo và bot tự theo tầm mới.
- Thêm test "ngoài tầm kéo thì trượt"; test cũ đặt mục tiêu theo `SKILLS.X.length` thay vì số cứng. **141/141 đạt**, build thành công.

### 10. Tướng 3: Thiên Cung Bạo Quân (sát thủ, ý tưởng của người dùng)
- File `src/tyrant.js` (lớp `SunTyrant`), chỉ số `TYRANT_SKILLS` / `TYRANT_STATS` trong `skillConfig.js`.
- Chạy nhanh **×1.5**, máu 2600, năng lượng 450, cầm giáo ánh sáng; đánh thường **đâm giáo** tầm 5.5m.
- **Z – Phi Giáo**: giáo bay 13m, trúng kẻ địch đầu tiên −320 → **tốc biến tới** mục tiêu và được **phi thêm 1 lần** trong 3s (không tốn năng lượng, ô Z sáng vàng). Hồi chiêu 6s.
- **X – Thánh Vực**: vòng sáng bán kính 7.5m trong 4s; đứng trong vòng thì **miễn mọi khống chế** (choáng/kéo/hất/đẩy) và **+30% sát thương**. Hồi chiêu 12s.
- **C – Mặt Trời Phán Xét**: mặt trời vàng hiện sau lưng, nạp 1s (đứng yên, có vệt báo trên mặt đất) rồi bắn **tia tử nhiệt** dài 26m rộng 4m, −1400. Bị khống chế lúc nạp thì mất tia, trừ khi đang trong Thánh Vực. Hồi chiêu 14s.
- Lớp gốc: tốc độ chạy lấy theo chỉ số từng tướng; thêm `damageMultiplier` cho đánh thường.
- Kiểm thử: **181/181 đạt** (40 test mới); build thành công; kiểm tra trên Edge headless (sảnh + vào trận với Bạo Quân, cả 3 chiêu, không lỗi JS, xem ảnh chụp).
- Bot vẫn chỉ điều khiển Đấu Sĩ.
- Chỉnh theo chơi thử: giáo **cầm ngang** (xoay bù để luôn nằm ngang, phóng ra khi đâm, luôn đâm bằng tay phải); thêm **hiệu ứng chém** lưỡi liềm vàng viền trắng + vệt đâm; Z tầm 13 → **15m**; Thánh Vực bán kính 7.5 → **10m**; tia C rộng 4 → **7m**.

### 11. Bạo Quân: Thánh Vực giam địch + nội tại Hào Quang (ý tưởng người dùng)
- **Thánh Vực** to bằng khu đấu luyện (bán kính **18m**), hồi chiêu 12 → **16s**. Tướng địch trong vòng (kể cả bước vào sau) bị **giam**: vẫn đi lại & dùng chiêu nhưng không ra khỏi vòng; lướt Q bị khoá, nhảy bổ thành nhảy tại chỗ, Pháp Sư không giật lùi được, tốc biến của Bạo Quân bị chặn. Vòng sáng dưới chân kẻ bị giam.
- Lớp gốc: thêm `lockMobility()` / `isMobilityLocked` dùng chung cho mọi tướng.
- **Nội tại Hào Quang**: mỗi nhát đâm giáo trúng +1, 3 nhát lên 1 bậc sáng (người phát sáng vàng + quầng sáng). Đủ bậc 4 (12 nhát) → chiêu C kế tiếp **×2.5** sát thương (1400 → 3500, hạ gục tướng đầy máu), ô C rực cam; bắn xong mất hết. Ngừng đánh 4s thì tắt dần; chết thì mất.
- Máu Bạo Quân 2600 → **2000** để bù.
- Kiểm thử: **200/200 đạt** (19 test mới); build thành công; xem ảnh chụp trên Edge headless.
- **Sửa theo góp ý:** nội tại đổi thành **giữ chuột trái để tụ sáng** (không cần đánh trúng): bấm nhanh = đâm giáo; giữ quá 0.3s = giơ giáo tụ Hào Quang, đi chậm ×0.5, 0.8s/bậc → bậc 4 sau 3.2s. Thôi tụ 4s thì tắt dần 1 bậc/s. Bỏ "giữ chuột đánh liên tục".
- **Số sát thương bay lên giờ hiện toàn bộ sát thương gây ra** (trước bị cắt theo máu còn lại của mục tiêu → tưởng buff không tăng). Áp dụng tướng, hình nhân, lính, trụ.
- Kiểm thử: **205/205 đạt**; thử bằng chuột thật trên Edge headless (bấm nhanh đâm, giữ 4s đủ bậc 4, C siêu buff hiện 3500).
- **Giảm sức mạnh (người dùng thấy quá mạnh):** tụ Hào Quang phải **đứng yên** (trước: đi chậm ×0.5); đang tụ mà **trúng đòn thì mất 1 bậc** (đã thả chuột thì không mất). **208/208 đạt**, build thành công.

### 12. Bot ngẫu nhiên tướng + màn chọn tướng trước trận + nút mới
- **Bot chọn ngẫu nhiên** Đấu Sĩ hoặc Pháp Sư mỗi trận (`BOT_CHAMPION_POOL` trong `skillConfig.js`; ép bằng URL `?bot=brawler|mage`). Tên bot hiện tướng + độ khó.
- **AI Pháp Sư** (`fightMage` trong `bot.js`): thả diều giữ cách ~8.5m, bắn cầu khi trong tầm; bị áp sát (≤5.5m) thì Z giật lùi + choáng; X ném vào đối thủ; C khi đối thủ bị choáng (theo xác suất combo của độ khó) hoặc dưới 50% máu. Rút lui thì Z để thoát; dọn lính bằng X. Độ khó áp dụng như Đấu Sĩ.
- **Màn chọn tướng trước trận**: bấm VÀO TRẬN mở bảng chọn tướng (thẻ có tên, vai trò, tên 3 chiêu), độ khó bot (chuyển từ sảnh vào đây), đối thủ "Ngẫu nhiên". Bắt đầu / Enter / nhấp đúp thẻ để vào trận; Huỷ / Esc để đóng. Sảnh vẫn giữ bảng chọn tướng để luyện tập.
- **Nút VÀO TRẬN làm lại**: bỏ màu cam nhấp nháy + emoji; nền tối, viền xanh mảnh, chữ in hoa giãn cách, nhãn "1 VS 1 ›", vệt sáng quét khi rê chuột.
- Kiểm thử: **215/215 đạt** (chạy 3 lần ổn định); build thành công; thử trên Edge headless bằng chuột thật (mở bảng, chọn Pháp Sư, bắt đầu → vào đúng tướng; 6 trận bot ra 4 Pháp Sư / 2 Đấu Sĩ; bot Pháp Sư Khó giữ cách ≥9.3m, gây 1638 sát thương trong 4s).

### 13. Tướng 4: Thạch Giáp Hộ Vệ (ý tưởng của người dùng)
- File `src/golem.js` (lớp `StoneGolem`), chỉ số `GOLEM_SKILLS` / `GOLEM_STATS`. **4200 máu**, chạy ×0.85, to con (hitbox 1.35). Đánh thường **Đấm Đá**: chậm (0.8s) nhưng đau (230 / 360).
- **Z – Cõng Chạy**: +60% tốc độ trong 3s. Có tướng đồng đội trong 4.5m thì cõng trên lưng chạy cùng, hết giờ thả xuống bên cạnh (1v1 không có đồng đội → chỉ tự tăng tốc; làm sẵn cho chế độ đông người). Lớp gốc thêm `moveSpeedMultiplier` và `carriedBy`.
- **X – Pháo Thạch**: lăn 3 viên đá hình quạt 11m rồi cuộn về. Mỗi mục tiêu trúng tối đa 1 lần khi ra + 1 lần khi về (−160 mỗi lần). Trúng thì trong 3s bấm X lần nữa = **TÁT**: quạt 6.5m phía trước, −260, gạt mọi kẻ địch về cùng một bên (ô X sáng vàng).
- **C – Hoá Đá**: mọi đơn vị trong 9m (cả 2 phe, lính, kể cả bản thân) hoá đá 3s (choáng, bọc vỏ đá), kẻ địch −150. **Vẫn nhận sát thương** (theo lựa chọn của người dùng → dụ địch vào tầm trụ rồi hoá đá).
- Thêm kiểu chỉ báo `fan` (3 tia hình quạt). Bảng chọn tướng ở sảnh đổi thành lưới 2×2; bảng trước trận 4 thẻ 1 hàng.
- Hộ Vệ chưa có AI bot (bot vẫn chỉ Đấu Sĩ / Pháp Sư).
- Kiểm thử: **247/247 đạt** (32 test mới); build thành công; thử trên Edge headless (Pháo Thạch, Tát gạt hình nhân ~5m, Hoá Đá bọc cả hai, không lỗi JS).
- **Combo "bắt cóc về trụ" (ý tưởng người dùng, giữ nguyên sức mạnh):** Z không có đồng đội thì **bắt cóc luôn tướng địch** trong 4.5m lên lưng (+60%, 3s như cõng đồng đội). Con tin không di chuyển / ra chiêu được (`canAct` false khi bị địch cõng; đồng đội được cõng vẫn ra đòn). Ưu tiên cõng đồng đội. Bạo Quân trong Thánh Vực miễn. Hộ Vệ chết thì thả con tin. Bấm C khi đang cõng: quăng con tin xuống trước mặt rồi hoá đá cả hai.
- Con tin / tượng đá bị đánh dấu "gây hấn" (`aggroUntil`) → **trụ & lính phe Hộ Vệ ưu tiên bắn** (trước đây trụ bắn lính trước nên combo vô dụng).
- Kiểm thử: **262/262 đạt**; diễn lại trong trận thật bằng bàn phím trên Edge headless: bắt cóc bot → chạy về trụ → hoá đá → trụ khoá bot, bot mất 1033 máu trong 3s.
- **Sửa: ở sảnh không cõng được** vì hình nhân tập không phải tướng. Giờ Hộ Vệ cõng được cả hình nhân (`isDummy`); hình nhân khi bị cõng nằm im trên lưng (bỏ trọng lực, không đánh trả, không va chạm), hết Z thì bị quăng xuống. **267/267 đạt**; thử ở sảnh bằng phím thật.

### 14. Hộ Vệ mạnh hơn + điều khiển điện thoại
- Hộ Vệ: tầm cõng 4.5 → **7m**, máu 4200 → **4500**.
- **Chọn thiết bị** ở sảnh (Máy tính / Điện thoại), lưu lựa chọn; lần đầu tự nhận diện màn cảm ứng; ép bằng `?device=pc|mobile`. Đổi ngay không cần tải lại.
- **Điều khiển điện thoại** (`src/mobileControls.js`):
  - Joystick nổi ở nửa trái (chạm đâu hiện đó), đẩy sát mép = chạy nhanh.
  - Nút chiêu **xếp chéo** góc phải: Đánh thường to ở góc, Z / X / C theo vòng cung chéo lên, Lướt bên trái (dùng lại ô chiêu cũ, CSS xếp lại nên hồi chiêu / năng lượng / sáng khi dùng lại vẫn chạy).
  - Chạm nhanh nút chiêu: tự nhắm kẻ địch gần nhất. Giữ & kéo: ngắm theo hướng / khoảng cách kéo, có vùng chỉ báo. Kéo vào nút **Huỷ** để bỏ.
  - Nút đánh: tự quay về kẻ địch gần nhất, giữ = đánh liên tục (Bạo Quân: giữ = tụ Hào Quang). Đa chạm: vừa chạy vừa đánh.
  - Ẩn bảng hướng dẫn trên điện thoại (chạm ô trạng thái góc phải trên để xem). Cầm dọc thì hiện nhắc xoay ngang.
- `controls.js`: thêm `touchMove`, `castAt()`, `getCameraAxes()`; bỏ qua chuột giả lập khi ở chế độ điện thoại; lướt không có joystick thì theo hướng đang nhìn.
- Kiểm thử: **267/267 đạt**; build thành công; giả lập điện thoại 844×390 trên Edge headless bằng chạm thật: joystick đi 14.7m/0.8s, kéo ngắm X tung đúng, kéo vào Huỷ không tung, chạm nhanh Z tự nhảy về hình nhân (10m → 4.3m), giữ đánh 1.6s ra 4 cú, đa chạm OK, cầm dọc hiện nhắc xoay. Bản máy tính vẫn chạy bình thường.

### 15. Sửa nút Huỷ, chơi ngang trên điện thoại, camera kiểu Liên Quân
- **Nút Huỷ không huỷ được trên máy thật**: nguyên nhân khả dĩ là trình duyệt gửi `pointercancel` (toạ độ sai) mà code coi như thả tay → tung chiêu. Giờ `pointercancel` luôn huỷ; xác định "trên nút Huỷ" theo vị trí kéo cuối cùng (không phải toạ độ lúc thả); vùng bấm nút Huỷ rộng thêm 26px; đang ở trên Huỷ thì giữ nguyên điểm ngắm.
- **Sửa đế joystick lệch xuống** (trước tính theo toạ độ màn hình thay vì toạ độ trong vùng joystick).
- **Chơi ngang**: lần chạm đầu thử toàn màn hình + khoá xoay ngang (Android). Không khoá được (iPhone) mà đang cầm dọc → **xoay cả game 90° bằng CSS** (`body.force-landscape`). Thêm `src/viewport.js` (kích thước & đổi toạ độ màn hình ảo) cho renderer, thanh máu, số sát thương, joystick, nút chiêu. Bỏ màn nhắc "Xoay ngang".
- **Camera kiểu Arena of Valor** (`camera.js`): nhìn chéo 45° (nhà mình góc trái dưới, nhà địch góc phải trên), nhìn dốc 50°, góc mở 38°, tướng hơi thấp hơn giữa màn hình (thấy nhiều phía trước); ngắm chiêu tầm xa thì camera lia 35% về điểm ngắm (tối đa 7m).
- Người dùng đã xác nhận trên điện thoại thật: **nút Huỷ hoạt động**.
- Kiểm thử: **267/267 đạt**; build thành công; Edge headless: kéo vào Huỷ / pointercancel đều không tung chiêu; đế joystick đúng chỗ chạm; cầm dọc → game xoay, khung vẽ 844×390, joystick "lên" đi đúng hướng lên màn hình, kéo ngắm & Huỷ đúng sau khi xoay; bản máy tính chạy bình thường.

### 16. Bot chơi Bạo Quân và Hộ Vệ (đủ 4 tướng)
- `BOT_CHAMPION_POOL` = cả 4 tướng. `bot.js` chọn lối đánh theo `championId`; chiêu thoát thân & chiêu dọn lính theo từng tướng.
- **Bot Bạo Quân** (`fightTyrant`): đối thủ ở 10–22m, đủ máu, không trong tầm trụ địch → đứng **tụ Hào Quang** (mức Dễ không biết tụ). Giao tranh: tia C khi siêu buff / đối thủ bị giam hoặc khống chế / đủ sát thương kết liễu; phi giáo lần 2 để bám; Thánh Vực khi ≤7m để giam; phi giáo áp sát khi 5–13.5m.
- **Bot Hộ Vệ** (`fightGolem` + `kidnapRun`): đối thủ trong ~6m và có sẵn Z + C → **bắt cóc**, khiêng hết tốc về trụ nhà, vào tầm trụ (hoặc sắp hết giờ cõng) thì **Hoá Đá**. Ngoài ra: gần trụ nhà / đối thủ yếu thì Hoá Đá; Pháo Thạch ≤10m, trúng thì Tát. Rút lui dùng Cõng Chạy.
- Màn chọn tướng: "Đối thủ: Ngẫu nhiên 1 trong 4 tướng".
- Kiểm thử: **278/278 đạt** (11 test mới, chạy 3 lần ổn định); build thành công. Trận thật trên Edge headless (mức Khó, người chơi đứng im): bot Hộ Vệ bắt cóc → khiêng về sát trụ đỏ → hoá đá → hạ gục; bot Bạo Quân tụ tới bậc 3 trong 2.5s, áp sát thì Thánh Vực + tia C → hạ gục trong ~5s.

### 17. Tướng 5: Phong Linh Tiễn Nữ (xạ thủ / AD, tướng nữ đầu tiên, ý tưởng người dùng)
- Bạn của người dùng chơi xong muốn có AD. File `src/archer.js` (lớp `WindArcher`), chỉ số `ARCHER_SKILLS` / `ARCHER_STATS`. Máu **2400**, năng lượng 500.
- Mô hình nữ: tóc mái + đuôi ngựa (lắc khi chạy), mắt, má hồng, váy có viền, ống tên sau lưng, **cung** tay trái (luôn dựng đứng, bắn thì giương cung).
- **Đánh thường – Bắn Tên**: tầm **12m** (xa nhất game), 0.55s/phát, 160 (phát 4 chí mạng 240), có hỗ trợ ngắm. Máy tính: **giữ chuột trái = bắn liên tục**.
- **Nội tại – Tên Cắm**: trúng tướng (hoặc hình nhân) thì cắm 1 mũi tên lên người (thấy được), tối đa 6; ngừng cắm 4s thì rơi hết. Ô X hiện số tên đang cắm.
- **Z – Phong Tiễn Trận**: vùng gió bán kính 9m, 3.5s; đứng trong vùng **+40% tốc đánh, +20% sát thương** (chỉ buff bản thân). Hồi 6s.
- **X – Câu Hồn Tiễn**: giật hết tên trên kẻ địch trong 16m: mỗi mũi **kéo đối thủ 1.5m về phía mình** (không gần hơn 2.5m) + 80 sát thương, rồi **làm chậm 40% trong 1.5s** → không chạy về trụ kịp. Chưa có tên thì ô X tối, không dùng được. Hồi 4s.
- **C – Lùi Bước Tiễn Vũ**: **tốc biến lùi 7m**, mưa tên vùng chữ nhật 16×10m phía trước, 3 đợt × 260; mỗi đợt trúng tướng cắm thêm 1 mũi (nối X được ngay). Bị giam trong Thánh Vực thì không lùi, mưa vẫn rơi. Hồi 8s.
- **Quy tắc mới (người dùng): hồi chiêu tối đa 8s** (đề xuất ban đầu 12–14s bị chê lâu).
- Lớp gốc thêm **làm chậm** dùng chung (`applySlow` / `isSlowed` / `slowFactor`); Bạo Quân trong Thánh Vực miễn. Hình nhân bị kéo không choáng khi chiêu kéo không có choáng.
- Chỉ báo `line` nhận `offset` (vùng mưa tên vẽ đúng chỗ sau khi lùi, có vòng đánh dấu điểm lùi tới).
- **Bot Tiễn Nữ** (`fightArcher`): thả diều ~10m, cắm vùng gió khi giao tranh, đủ 4 tên (hoặc đối thủ bỏ chạy / yếu máu) thì giật X, bị áp sát ≤5.5m thì C lùi ra. Bot giờ ngẫu nhiên **1 trong 5 tướng**.
- Sảnh: thẻ tướng thứ 5 trải cả hàng; bảng chọn trước trận rộng ra cho 5 thẻ một hàng.
- Sửa: tên bay nhanh ở FPS thấp có thể xuyên qua mục tiêu → xét va chạm theo cả đoạn bay mỗi khung hình.
- Kiểm thử: **330/330 đạt** (52 test mới, chạy 3 lần ổn định); build thành công. Edge headless: sảnh (bắn cắm tên, giữ chuột 1.7s ra 4 phát, vùng gió, giật hình nhân 4.5m, mưa tên, chỉ báo C), trận với bot Tiễn Nữ Khó, giao diện điện thoại — không lỗi JS.

- **Tăng sát thương (người dùng thấy damage bé):** bắn tên 160 → **230** (chí mạng 240 → 345, ~420 sát thương/giây, ~700/giây trong vùng gió); Câu Hồn Tiễn mỗi mũi 80 → **150** (6 mũi = 900); mưa tên mỗi đợt 260 → **380** (3 đợt = 1140). Máu 2400 → **2200** để bù. **330/330 đạt**.

### 18. Làm đẹp mô hình 4 tướng cũ (người dùng: "các con kia xấu quá")
- File mới `src/modelParts.js`: dựng mặt (mắt có đốm sáng, lông mày theo tâm trạng, miệng), giày, cổ tay áo dùng chung.
- **Đấu Sĩ**: mặt nhíu mày, tóc đen dựng, băng đô phát sáng có 2 đuôi, giáp vai, găng rung chấn to có vòng sáng, đai lưng có khoá, giày; áo sáng màu hơn (trước gần như đen, lẫn vào nền).
- **Pháp Sư**: mặt, tóc bạc dài dưới mũ, áo choàng dài tới chân có viền, cổ áo, khăn thắt lưng rủ, tay áo rộng.
- **Bạo Quân** (sửa theo người dùng: sát thủ thì không mặc giáp): bỏ giáp vai / giáp ngực / váy giáp / vương miện. Tóc **hơi ngả vàng** phủ đỉnh đầu, **quả cầu cam** phát sáng lơ lửng trên đầu (nhấp nhô, sáng hơn khi tụ Hào Quang), đồ **trắng + vàng** bằng vải: áo trắng viền vàng, quần vàng, khăn quàng & đai vải vàng, áo choàng ngắn, quấn chân trắng.
- **Hộ Vệ**: gờ mày đá, hàm vuông + miệng nứt sáng, đá trên đầu, nắm đấm đá khổng lồ, đá đầu gối, chân đá, rêu xanh.
- **330/330 đạt**, build thành công; chụp cận từng tướng trên Edge headless, không lỗi JS.

### 19. Hồi chiêu tối đa 8s cho mọi tướng
- Bạo Quân: Thánh Vực 16 → **8s**, Mặt Trời Phán Xét 14 → **8s**. Hộ Vệ: Cõng Chạy 10 → **8s**, Hoá Đá 16 → **8s**.
- Giờ không chiêu nào của 5 tướng hồi quá 8s.
- Bù lại (người dùng chọn giảm thời lượng thay vì tăng hồi chiêu lên 9s): Thánh Vực giam 4 → **3s** (bị nhốt ~37% thời gian thay vì 50%), Hoá Đá 3 → **2.5s**.
- **330/330 đạt** (chạy 3 lần ổn định).

### 20. Bot đấu bot kiểm tra cân bằng
- Công cụ mới `sim_bots.mjs`: chạy trận 1v1 thật (trụ, lính, cục máu, nhà chính, 7 mạng) không vẽ hình, cả 2 bên là bot, đấu vòng tròn 5 tướng, đổi phe xen kẽ. `node sim_bots.mjs [trận/cặp=20] [hard|normal|easy] [phút tối đa=8]`. 400 trận ~50 giây.
- **Kết quả ban đầu (40 trận/cặp)**: Pháp Sư thắng **94%** (Khó) / 79% (Thường) — mạnh nhất áp đảo. Bạo Quân 24% / 13% — yếu nhất. Tiễn Nữ 26% (Khó) nhưng 50% (Thường).
- Chẩn đoán: bot Đấu Sĩ Khó dùng **Gầm Thét 7.4 lần/trận** (Thường 3.5) — bán kính **22m** gấp đôi tầm bắn xạ thủ, nối X choáng → C gần như 100% → Tiễn Nữ thua 98%. Pháp Sư 3000 máu (bằng Đấu Sĩ) dù đánh xa + 2 chiêu choáng.
- Bot Tiễn Nữ: gặp tướng cận chiến chỉ giật X khi đối thủ bỏ chạy / sắp chết (không tự kéo nó vào mặt). Không thay đổi kết quả đáng kể nhưng hợp lý hơn.
- **Đã chốt (người dùng duyệt)**: Gầm Thét 22 → **12m**; Pháp Sư máu 3000 → **2500**; Bạo Quân máu 2000 → **2500**. Sau chỉnh (Khó): Pháp Sư 74%, Đấu Sĩ 57%, Hộ Vệ 54%, Bạo Quân 30%, Tiễn Nữ 26%. (Thường): Tiễn Nữ 66%, Pháp Sư 53%, Bạo Quân 48%, Hộ Vệ 39%, Đấu Sĩ 22%.
- Nhận xét: kết quả đảo chiều mạnh theo độ khó (Đấu Sĩ 57% → 22%, Tiễn Nữ 26% → 66%) → **kỹ năng bot quyết định nhiều hơn chỉ số**. Bot không biết né chiêu → tướng có chiêu định hướng (Pháp Sư) được lợi. Chỉ dùng làm tham khảo, chơi thật mới chốt.
- Test Gầm Thét đặt hình nhân theo `SKILLS.C.radius` thay vì số cứng. **330/330 đạt**.
- **Phản hồi chơi thật của người dùng**: Bạo Quân trước đây chết rất nhanh nhưng giúp người dùng thắng rất nhiều → bot chơi Bạo Quân dở hơn người nhiều (đứng tụ sáng trong tầm bắn, không dùng Phi Giáo khi gặp Đấu Sĩ). Người dùng chọn: **Thánh Vực hồi 8 → 10s** (ngoại lệ của quy tắc 8s, giảm ~15% sức mạnh), giữ máu 2500.

### 21. Chơi với bạn qua mạng – Bước 1: phòng 5 chữ số
- Người dùng đã đưa game lên **Netlify**. Không làm đăng nhập (chưa có gì cần gắn tài khoản); thay bằng **mã phòng 5 số** (ý tưởng người dùng).
- Thư viện `peerjs@1.5.4`: 2 trình duyệt nối thẳng (WebRTC); máy chủ PeerJS công cộng miễn phí chỉ để tìm nhau bằng mã → không cần tự thuê máy chủ, chạy được trên Netlify.
- `src/net.js` (`NetRoom`): `create()` tạo mã ngẫu nhiên 10000–99999 (trùng thì tự đổi mã, thử 5 lần), `join(mã)`; đo ping mỗi giây; phòng 1v1 từ chối người thứ 3; lỗi báo tiếng Việt (sai mã, mất mạng, quá 10s).
- Sảnh: nút **Vào trận (VS BOT)** và **Với bạn (MÃ PHÒNG)** xếp cạnh nhau; bảng Sảnh đưa lên trên bảng hướng dẫn (trước đây 5 tướng đẩy nút xuống dưới mép màn hình 720px); cột trái tự cuộn khi màn thấp.
- Bảng **Phòng đấu**: Tạo phòng (hiện mã to) / Vào phòng (ô nhập chỉ nhận số, Enter để vào), trạng thái + độ trễ mạng.
- Kiểm thử: 2 trình duyệt Edge thật qua máy chủ PeerJS: tạo phòng → nhập mã → cả hai "đã kết nối", ping 2–5 ms; sai mã báo "Không tìm thấy phòng"; khách rời thì chủ phòng thấy "đã rời phòng". **330/330 đạt**, build thành công.
- **Chưa làm (bước 2–4)**: vào trận cùng nhau (chủ phòng chạy trận, khách gửi thao tác & nhận trạng thái ~20 lần/giây), đồng bộ chiêu & hiệu ứng 5 tướng, xử lý rớt mạng.

### 22. Chơi với bạn qua mạng – Bước 2: hai người cùng vào trận
- **Sảnh**: bảng Phòng đấu có chọn tướng (2 bên thấy tướng của nhau), chủ phòng bấm **Bắt đầu** → cả 2 tải trang trận `?mode=online&room=..&role=host|guest&champ=..&opp=..`, nối lại bằng đúng mã phòng (`NetRoom.reopen` thử lại mỗi giây; khách `join(mã, 12)` thử lại).
- **Kiến trúc** (`src/online.js`): chủ phòng (phe Xanh) chạy trận thật; tướng phe Đỏ nhận thao tác của khách (`HostSync`). Khách (`GuestSync`) là thế giới "con rối" (`world.puppet`): không tự tính sát thương / khống chế / hồi máu / nhà chính / cục máu, chỉ vẽ theo **ảnh chụp 20 lần/giây** (tướng, lính, trụ, cục máu, tỉ số; trượt mượt, xa > 7m thì nhảy thẳng).
- **Chiêu & đòn đánh**: chủ phòng báo sự kiện (tung chiêu / đánh / lướt, kèm vị trí & hướng) → khách **diễn lại** đúng chiêu đó trên con rối (`replaying` bỏ qua hồi chiêu / năng lượng) → hiệu ứng của cả 5 tướng hiện ra mà không gây sát thương. Đạn trụ / lính, số sát thương, hồi máu, hạ gục, kết thúc trận gửi dạng sự kiện.
- **Khách điều khiển**: bọc `castSkill / punch / dash / jump / setGathering` của tướng mình → gửi lệnh; chặn bấm lặp chờ chủ phòng xác nhận; hướng di chuyển gửi 30 lần/giây. Bàn phím, chuột, điện thoại đều dùng chung.
- Khách chơi phe Đỏ: **camera xoay 180°** (nhà mình vẫn ở góc trái dưới); bảng tỉ số & thông báo theo góc nhìn người chơi.
- Khách thoát giữa trận → **bot thay thế**, chủ phòng chơi tiếp. Chủ phòng thoát → khách thấy "Mất kết nối" + Về sảnh. Kiểm tra 2 máy dựng cùng cặp tướng (lệch → báo lỗi).
- **Lỗi tìm được khi chạy thử**: khách ngắt kết nối để vào trận trước khi chủ phòng kịp đọc tướng của khách → chủ phòng vào trận với `opp=null` (lệch tướng). Sửa: chốt tướng 2 bên ngay lúc bấm Bắt đầu.
- Kiểm thử: `node test_online.mjs` **18/18** (chủ + khách chạy chung trong Node qua kênh JSON giả, trễ 2 khung hình: đủ 25 cặp tướng không lỗi, vị trí lệch TB 0.7m, máu / lính / tỉ số khớp). `test_skills` **330/330**, build OK. **2 trình duyệt Edge thật**: sảnh → phòng → chọn tướng → vào trận; khách giữ W đi đúng hướng, Z hiện vùng gió cả 2 máy, giữ chuột bắn trúng (chủ mất 1023 máu, 2 bên khớp máu & 4 tên cắm); khách thoát → bot thay.

### 23. Chơi với bạn qua mạng – Bước 3: hiệu ứng chiêu phía khách
- Rà từng tướng, sửa những gì phía khách thiếu (do khách không tự nhận khống chế):
  - **Sao choáng** trên đầu tướng & lính bị choáng: ảnh chụp gửi thêm cờ choáng (`st`, bit 8 của lính), khách tự hiện / tắt sao.
  - **Hoá Đá**: phía khách bọc vỏ đá mọi đơn vị trong vùng trừ ai miễn khống chế (Bạo Quân trong Thánh Vực); vỏ tan theo thời gian.
  - **Mặt Trời Phán Xét bị ngắt** (Bạo Quân bị khống chế lúc nạp): chủ phòng gửi sự kiện `sunCancel`, khách huỷ tia theo (trước đây khách vẫn bắn tia).
  - **Lính bị hất tung**: gửi thêm độ cao lính.
- Test mới trong `test_online.mjs`: mỗi tướng × Z/X/C × (chủ phòng tung / khách tung) phải thấy đúng hiệu ứng bên khách (nhảy bổ, dậm đất, gầm thét, 3 loại cầu phép, giáo bay, Thánh Vực, mặt trời, cõng chạy, 3 viên đá, vỏ đá, vùng gió, tên bay ngược + mất tên cắm, mưa tên) + choáng / hất tung / hết choáng, huỷ mặt trời, vỏ đá bọc 2 tướng và tan đúng lúc. **Đã thử làm hỏng phần diễn lại → test báo lỗi** (test không "đạt cho có").
- Kiểm thử: `test_online` **34/34** (chạy 2 lần), `test_skills` **330/330**, build OK. Edge thật (khách xem chủ phòng Hộ Vệ / Bạo Quân tung chiêu): đá lăn, vỏ đá + sao choáng, bị cõng trên lưng, Thánh Vực, mặt trời + vệt báo — không lỗi JS.

### 24. Rà soát chơi qua mạng: sửa 5 lỗi (đều ở phía khách)
1. **Hộ Vệ của khách không Tát được** & 2. **Bạo Quân của khách không phi giáo lần 2**: hai chiêu này tự gọi `canCast` bên trong, bị cơ chế "chờ chủ phòng xác nhận" chặn khi khách diễn lại → `canCast` luôn cho qua khi đang diễn lại.
3. **Cục máu bên khách nhấp nháy** sau khi có người ăn: đồng hồ hồi cục máu của khách giành với ảnh chụp → phía khách không tự đếm giờ.
4. **Tỉ số cuối trận bên khách thiếu 1 mạng**: sự kiện kết thúc trận gửi kèm tỉ số & thời gian cuối.
5. **Khách tải lại trang giữa trận bị kẹt "Đang vào trận"** (bot đã thay, chủ phòng không gửi gì): khách vào lại → bot trả quyền, chủ phòng `resume()` gửi ngay ảnh chụp, xoá thao tác cũ, báo "BẠN CỦA BẠN ĐÃ QUAY LẠI!".
- 5 test mới; **chạy trên code cũ thì 3 test báo lỗi, 2 test làm chương trình dừng** → lỗi có thật, test bắt được. `test_online` **39/39**, `test_skills` **330/330**, build OK. Edge thật: khách tải lại trang giữa trận → vào lại, điều khiển tiếp bình thường.

### 25. Bạo Quân: Mặt Trời Phán Xét làm lại (người dùng: chơi người với người khó trúng)
- Phân tích: tia thẳng rộng 7m, đối thủ chỉ cần bước ngang 4.6m (~0.5s) trong khi nạp 1s + có vệt báo → người chơi biết né thì gần như không bao giờ trúng; Thánh Vực không giúp (trong vòng vẫn chạy ngang được).
- Theo ý người dùng:
  - **Tia hình loa "bắn xa, siêu to"**: dài 26 → **34m**, rộng **4m ở gần → 18m ở cuối**; vệt báo, vùng ngắm (kiểu chỉ báo mới `cone`) và tia sáng (hình nón cụt khổng lồ) đều hình loa.
  - **Lúc nạp 1s**: kẻ địch đứng trong vệt sáng bị **chậm 50%** và **không lướt / nhảy / tốc biến** được; chạy ra khỏi vệt thì hết ngay.
  - **Giảm sát thương**: 1400 → **1200** (siêu buff ×2.5 = **3000**, thêm Thánh Vực +30% = **3900**).
- Test mới: làm chậm + khoá lướt khi đứng trong vệt, ra khỏi vệt thì hết, tia toả rộng trúng mục tiêu lệch xa ở cuối nhưng ở gần thì trượt. `test_skills` **336/336**, `test_online` 39/39, build OK; ảnh Edge: vùng ngắm, vệt nạp, tia đều hình loa.
- **Chơi thử thật (người dùng)**: mạnh, nhưng ~2/10 phát bị chiêu khác ngắt lúc nạp, ~1/10 bị né → chấp nhận được, **giữ nguyên số**.

### 26. Bot biết né chiêu (50%, ý người dùng: để người chơi không nản)
- Mỗi tướng khai báo `dodgeHazards()` — chiêu **đang bay / đang nạp** né được (`src/hazards.js`: đạn thẳng, vụ nổ tròn, vùng hình bất kỳ): Nhảy Bổ (chỗ tiếp đất), Thoái Cầu, Cầu Hư Vô, Xóa Trắng, Phi Giáo, Mặt Trời Phán Xét (vệt hình loa), Pháo Thạch (3 viên lăn ra + cuộn về), Mưa Tên. Chiêu tức thời (Dậm Đất, Gầm Thét, Thánh Vực, Hoá Đá, Câu Hồn Tiễn) và đánh thường thì không né.
- Bot: mỗi chiêu "tung xu" **1 lần** (`dodgeChance` 50% ở cả 3 mức, trong `BOT_DIFFICULTY`); né thì sau `dodgeReaction` (Dễ 0.1s / Thường 0.08s / Khó 0.06s) tìm chỗ an toàn gần nhất (16 hướng × 7 vòng 2–15m), **ưu tiên chạy vuông góc hướng đạn**, đường chạy không băng qua làn đạn khác, tránh tầm trụ địch; chạy bộ không kịp thì **lướt**. Đang né thì bỏ tụ sáng / đấm.
- Lỗi gặp khi đo: né Pháo Thạch còn tệ hơn không né (bot chạy chéo vào làn viên đá bên cạnh) → thêm kiểm tra đường chạy + ưu tiên vuông góc; 3 viên đá tính chung 1 lần tung xu.
- **Đo tỉ lệ trúng khi bot né 50%** (200 lần/ô): gần như mọi chiêu ~50% ở cả 3 mức. Ngoại lệ (gần như luôn trúng): Thoái Cầu ở 5m (quá gần), và với bot Dễ/Thường: Pháo Thạch ở 8m, Phi Giáo ở 10m (bot Dễ).
- Bot đấu bot (Thường, 20 trận/cặp): Tiễn Nữ 80%, Hộ Vệ 48%, Bạo Quân 41%, Đấu Sĩ 30%, **Pháp Sư 15%** (cả 3 chiêu sát thương đều né được nên tụt mạnh). Chỉ tham khảo: đấu với người thì chỉ bot né.
- Kiểm thử: `test_skills` **364/364** (28 test mới: khai báo vùng né, không né thì trúng / luôn né thì trượt cho 7 chiêu, 50% ra khoảng một nửa), `test_online` 39/39, build OK.

### 27. Buff Pháp Sư (ý người dùng, sau khi bot biết né)
- **X – Cầu Hư Vô làm lại: 5 cầu đuổi.** Chỉ dùng được khi có **tướng địch (nhìn thấy) trong tầm đánh thường 11m** (không có thì không tung, không mất hồi chiêu / năng lượng). 5 cầu toả quạt rồi bẻ lái đuổi theo (20m/s, nhanh hơn chạy nước rút 14.5), mỗi cầu **100** (tổng 500), trúng kẻ địch đầu tiên chạm phải → **lính đứng chắn đỡ được** (cách khắc chế). Mục tiêu chết / núp cỏ / bay quá 4s thì cầu tan. Bỏ đẩy lùi của bản cũ. Không né được (không khai báo vùng né). Vùng ngắm: vòng tròn tầm 11m.
- **C – Xóa Trắng**: bán kính nổ 5.5 → **7m**, giữ 1000 sát thương (chiêu dồn sát thương duy nhất).
- Bot Pháp Sư: dùng X khi đối thủ trong 11m; bỏ dùng X dọn lính (X không nhắm lính được).
- Bot đấu bot (Thường, 20 trận/cặp): Pháp Sư **15% → 25%**; Tiễn Nữ 79%, Bạo Quân 48%, Hộ Vệ 43%, Đấu Sĩ 31%. Bạo Quân vẫn thắng Pháp Sư 95%, Tiễn Nữ thắng 100%.
- Kiểm thử: `test_skills` **368/368** (test X mới: đủ 5 cầu, ngoài tầm / chỉ có lính thì không tung, chạy nước rút vẫn trúng, lính chắn đỡ, núp cỏ thì tan, quá 4s thì tan); `test_online` 39/39 (test mạng: đưa Pháp Sư lại gần trước khi X vì Z vừa giật lùi). Một lần chạy `test_online` lỗi "chiêu & đòn đánh được diễn lại bên khách" (fxCast 3, cần > 3, trận Đấu Sĩ vs Tiễn Nữ) — chạy lại 4 lần đều đạt → test ngẫu nhiên hơi sát ngưỡng. Build OK.

### 28. Tiễn Nữ tầm 12 → 11m, Mặt Trời làm chậm 50% → 30%
- Phân tích (bot đấu bot 3 mức): Tiễn Nữ Dễ 43% / **Thường 79%** / Khó 49% → mạnh chủ yếu do cách bot chơi ở mức Thường; nhưng chỉ số có điểm thật: đánh thường tầm xa nhất (12m) **và** sát thương/giây cao nhất (~420, trong vùng gió ~700) → Pháp Sư (11m, ~345) thua 75–100%. Bạo Quân Dễ 61% / Thường 48% / Khó 39% → tổng thể ổn; điểm đáng lo: Mặt Trời siêu buff 3000 ≥ máu mọi tướng (người dùng chọn giữ).
- Người dùng chốt: **Tiễn Nữ tầm đánh 12 → 11m** (bằng Pháp Sư); **Mặt Trời Phán Xét: kẻ địch trong vệt nạp chậm 50% → 30%** ("chết không kịp ngáp"), vẫn khoá lướt.
- Lỗi test bắt được: bot Tiễn Nữ giữ khoảng cách cố định 10m, tầm mới 11m (bot bắn khi ≤ 10.2m) → đứng xa không bắn được phát nào. Sửa: giữ khoảng cách = tầm bắn − 2m.
- Bot đấu bot sau chỉnh (Thường): Tiễn Nữ vẫn **80%**, Hộ Vệ 54%, Bạo Quân 39%, Đấu Sĩ 36%, Pháp Sư 19% (Tiễn Nữ vẫn thắng Pháp Sư 100%) → cắt tầm không đổi kết quả giả lập; ưu thế của Tiễn Nữ ở mức Thường là do bot, nên chơi thật mới chốt tiếp.
- Kiểm thử: `test_skills` **368/368** (test "tầm bắn xa nhất game" đổi thành "không vượt Pháp Sư"), `test_online` 39/39, build OK.

### 29. Hộ Vệ làm lại: Pháo Thạch thành tường đá, Tát → Vật (ý người dùng: "yếu kinh khủng")
- Phân tích: Pháo Thạch cả đi lẫn về chỉ 320, Tát 260 và gạt địch sang ngang (giúp họ thoát); bộ chiêu toàn khống chế nên gặp Bạo Quân trong Thánh Vực (miễn khống chế) gần như vô dụng.
- **X – Pháo Thạch**: 3 viên lăn quạt như cũ, **không cuộn về**; trúng kẻ địch thì dừng ngay tại đó, không thì lăn hết tầm 11m (hoặc tới mép bản đồ) rồi **thành tảng đá chắn đường 4s** (`World.obstacles`: chặn cả 2 phe đang đứng dưới đất, kể cả Hộ Vệ; đang nhảy / bị hất / được cõng trên cao thì vượt qua; không chặn đạn). Sát thương 160 → **220**, mỗi mục tiêu trúng 1 lần dù 3 viên. 3 viên dừng ở hết tầm cách nhau ~3.8m → khe 1.4m, tướng (2.2m) không lọt.
- **X lần 2 – Vật** (thay Tát): túm **1** kẻ địch phía trước (ưu tiên tướng) trong tầm 6.5m, **350** sát thương, quật qua đầu ra **sau lưng Hộ Vệ 5m** (bay 0.35s) rồi **choáng 0.2s**. Hộ Vệ không bị trói → quay lại đấm ngay. Bạo Quân trong Thánh Vực miễn (vẫn mất máu).
- **C – Hoá Đá**: giữ nguyên (vẫn hoá đá cả bản thân, người dùng chọn).
- Bot: đi vòng tường đá (`steerAroundObstacles`: đá ngay phía trước thì rẽ ngang); bot Hộ Vệ dùng Vật như Tát cũ.
- Bot đấu bot (20 trận/cặp): Hộ Vệ Dễ 65% / Thường 55% / **Khó 80%** (trước 69/54/56). Khó: Bạo Quân tụt 39% → **15%** (thua Hộ Vệ 95%) — cần theo dõi.
- Kiểm thử: `test_skills` **379/379** (test mới: dừng khi trúng, 3 viên thành tường, tan sau 4s, chặn kẻ địch & chính Hộ Vệ, bay trên cao thì qua được, Vật túm tướng ưu tiên hơn lính, quật ra sau 5m + choáng, Hộ Vệ không bị trói), `test_online` 39/39, build OK.

- **Chỉnh theo chơi thử** (ảnh người dùng: đá trúng hình nhân dừng ngay cạnh nó → "ông kia vẫn chạy bình thường"; đạn ổn nhưng tầm hơi ngắn): đá **lăn xuyên qua** kẻ địch (vẫn trúng 1 lần) và chỉ dựng tường ở cuối tầm → tường nằm **sau lưng** đối thủ; tầm **11 → 14m**; dừng lại thì phình to bán kính 1.2 → **1.8m** (lần đầu thử 1.6m: test đo khe 2.23m, tướng 2.2m lách qua được → tăng lên 1.8, khe ~1.8m). Bot đấu bot: Hộ Vệ Thường 64% / Khó 78%. `test_skills` **381/381**, `test_online` 39/39, build OK.

### 30. Mặt Trời: bot né quá nhanh → phản xạ như người
- Người dùng cầm Bạo Quân: "bắn chiêu mà con bot chạy ra rất nhanh nên như không có hiệu ứng". Đo: bot phản xạ 0.08s (đặt nhanh để né được đạn bay) + chạy đúng hướng tối ưu → khi chịu né thì thoát Mặt Trời **100% ở mọi khoảng cách**.
- Vùng né có cờ `telegraph` (chiêu có vệt báo trên đất, chờ lâu): bot phản xạ `telegraphReaction` — Dễ 0.35s / Thường 0.3s / Khó 0.25s (đạn bay vẫn 0.1 / 0.08 / 0.06s). Hiện chỉ Mặt Trời Phán Xét (thử cả Mưa Tên nhưng đợt đầu rơi sau 0.3s → bot không né nổi → buff ngầm Tiễn Nữ, bỏ).
- Làm chậm lúc nạp 30% → **35%** (người dùng).
- Đo (chậm 35%, bot luôn né): phản xạ 0.3s → trúng 8m 0% · 12m 0% · 16m 13% · 20m+ 100%; phản xạ 0.4s → 8m 59% · 12m+ 100%; 0.5s → luôn trúng. Có "vách" rất gắt giữa 0.3 và 0.4s.
- `test_skills` **384/384** (3 test mới), `test_online` 39/39, build OK.

### 31. Đổi tên tướng & chiêu: Hán Việt kiếm hiệp đồng bộ + tên riêng · danh hiệu
- Người dùng thấy tên "hơi ngố" (trộn tên kiếm hiệp với tên động tác đời thường: Cõng Chạy, Vật, Nhảy Bổ...; "Pháp Sư Xóa Trắng" trùng tên chiêu cuối). Chọn hướng A (Hán Việt) + C (tên riêng).
- `CHAMPIONS[..].name` = tên riêng, thêm `title` = danh hiệu, `champLabel()` = "Tên · Danh hiệu" (bảng hướng dẫn, thẻ chọn tướng). "Vương" chỉ dành cho Bạo Quân.

| Tướng | Đánh thường | Z | X | C |
|---|---|---|---|---|
| **Hùng Chấn** · Địa Chấn Quyền Sư | Thiết Quyền | Thiên Chùy Giáng | Địa Long Cuốn | Hổ Khiếu Sơn Lâm |
| **Hư Thanh** · Bạch Diệt Pháp Sư | Hư Cầu | Thoái Bộ Phong Cầu | Truy Hồn Ngũ Cầu | Bạch Diệt |
| **Thiên Cung Bạo Quân** · Thiên Vương | Thiên Thương (nội tại Thiên Quang) | Phi Thương Truy Ảnh | Thánh Vực | Liệt Nhật Thiên Phạt / đủ Thiên Quang: **Thiên Vương Phán Quyết** |
| **Bàn Thạch** · Thạch Giáp Hộ Vệ | Thạch Quyền | **Bắt Cóc** (người dùng: để cho vui) | Pháo Thạch → lần 2: Thạch Thủ Quật | Vạn Thạch Hoá |
| **Phong Linh** · Thần Tiễn Phong Vân | Phong Tiễn (nội tại Hồn Tiễn Ấn) | Phong Tiễn Trận | Câu Hồn Tiễn | Thoái Bộ Tiễn Vũ |

- Ô chiêu đổi tên theo trạng thái: ô X Hộ Vệ thành "Thạch Thủ Quật" khi được dùng lại; ô C Bạo Quân thành "Thiên Vương Phán Quyết" khi đủ Thiên Quang; bắn tia siêu buff thì hiện chữ to **"THIÊN VƯƠNG PHÁN QUYẾT!"** (vàng: của mình, đỏ cam: của địch) qua `SunTyrant.onBeamFire`.
- Tên trong code (comment, biến) giữ nguyên để không vỡ lịch sử; chỉ đổi chữ hiển thị.
- Test mạng "chiêu & đòn đánh được diễn lại bên khách" lỗi lần 2 (fxCast 3, cần > 3): bot biết né nên ra chiêu ít hơn → trận thử 40s → **60s**, chạy 6 lần đều đạt.
- `test_skills` **392/392** (8 test tên mới), `test_online` 39/39, build OK.

### 32. Ô chiêu to hơn cho điện thoại / iPad
- Nút cảm ứng (`body.device-mobile`) to hơn ~20%: đánh thường 100 → **112px**, Z/X 66 → **80px**, C 74 → **88px**, lướt 58 → **66px**; xếp lại vị trí để các nút cách nhau ≥ 12px, khung nút 330×280 → 350×270; chữ tên chiêu 9 → 10px.
- Máy tính: ô chiêu rộng 66 → **82px** (tên chiêu Hán Việt dài như "Thiên Vương Phán Quyết").

## Ngày 25/11/2026

### 33. Tướng 6: Huyết Dạ · Hấp Huyết Ma Quân (ma cà rồng, ý tưởng người dùng)
- Sát thủ cận chiến, **1900 máu**, chạy nhanh x1.1, đánh thường **Huyết Trảo** (cào 180 / đòn 4: 270). File mới `src/vampire.js` (`BloodVampire`), số liệu `VAMPIRE_SKILLS` / `VAMPIRE_STATS`.
- **Z – Huyết Ảnh Phệ** (5s): tốc biến 9m, kẻ địch gần chỗ đáp thì cắn **350**, hồi đúng lượng máu cắn được. Đang Huyết Cuồng: cắn trúng thì **gặm 3 lần** (mỗi lần sát thương + hồi máu). Bị choáng giữa lúc gặm thì buông.
- **X – Nhiếp Hồn Huyết Đồng** (8s): 200 sát thương + **choáng 0.75s** quanh người 5.5m, vào **Huyết Cuồng 5s**: X thành **Huyết Ảnh Bộ** – tốc biến 6m, **3 lần**, không tốn năng lượng (ô X đổi tên, vùng ngắm đổi thành vệt thẳng).
- **C – Huyết Ấn Toả Hồn** (8s): đóng ấn kẻ địch gần điểm ngắm (tầm 14m) 4s: **+35% sát thương** từ Ma Quân, mục tiêu **khoá lướt 2s**, Z **tự khoá** vào mục tiêu mang ấn.
- **Nội tại Huyết Khát**: mỗi lần gặm +1 tầng, mỗi tầng **+7% mọi sát thương**, tối đa 6 tầng (+42%), 5s không gặm thì mất (số tầng hiện góc ô Z, mắt đỏ rực dần).
- Cách hiểu đã chọn: "hồi 350" = hồi đúng lượng máu đã cắn; X thành tốc biến ngay khi bật X (không cần Z trúng).
- Hạ tầng dùng chung: `recastIndicator` (vùng ngắm riêng khi chiêu ở dạng dùng lại, `indicators.show(key, recast)`), `damageAgainst(target)` trong đánh thường, `netCastState` / `netExt` để đồng bộ trạng thái riêng của tướng qua mạng, số hồi máu qua `onHeal`.
- Bot Ma Quân: C đóng ấn → X choáng → Z gặm 3 lần → X tốc biến đuổi; rút lui thì tốc biến về nhà.
- Bot đấu bot: **Khó 45%** (8 trận/cặp: thua hẳn Pháp Sư, Hộ Vệ; thắng hẳn Bạo Quân, Tiễn Nữ), **Thường 0%** (12 trận/cặp) → bot Thường (phản xạ chậm, hay bỏ combo) chơi Ma Quân rất kém; máu mỏng nên thiếu combo X→Z là chết. Cần xem lại AI hoặc chơi thử thật.
- `test_skills` **434/434** (42 test mới), `test_online` **45/45** (6 test mới), build OK, chụp màn hình trình duyệt không lỗi.

### 34. Ma Quân: Z 3 lượt sau C, hồi chiêu Z 2s, tầm Z to hơn
- Người dùng: "chiêu 1 sau khi bật C có thể đánh 3 lần, không hồi chiêu, nếu không hồi 2s; chiêu 2 ok; chiêu 1 tầm to hơn một tí".
- Bật **C** (đóng ấn thành công): Z dùng **liền 3 lần không hồi chiêu** trong 4s của ấn (nghỉ 0.3s giữa 2 lần, vẫn tốn năng lượng). Hết lượt / hết ấn thì Z về bình thường.
- Hồi chiêu Z **5 → 2s**. Tầm tốc biến **9 → 10.5m**, bán kính cắn **2.8 → 3.2m**. X giữ nguyên.
- Lưu ý: C → X → 3 lượt Z, mỗi lượt đang Huyết Cuồng gặm 3 lần → tối đa 9 lần gặm trong ~4s (combo rất đau nếu trúng đủ).
- Bot: sau C thì dùng liền 3 lượt Z. Bot đấu bot (12 trận/cặp): **Thường 0% → 42%**, **Khó 45% → 65%** (ngang Hộ Vệ, đứng đầu) → hơi mạnh ở mức Khó, theo dõi khi chơi thật.
- `test_skills` **441/441**, `test_online` **45/45**.

### 35. Ma Quân: chiêu C miễn khống chế + bất tử, năng lượng 1000
- Người dùng: "trong lúc bật chiêu 3 miễn khống và bất tử cho đến hết chiêu, cho năng lượng 1000".
- Bật **C** thành công: **4s miễn mọi khống chế** (choáng, kéo, hất, đẩy, làm chậm, khoá lướt, Hộ Vệ không bắt cóc được) và **bất tử** (máu không xuống dưới 1). Lúc bật gỡ luôn làm chậm / khoá lướt đang dính. Có lớp khiên máu dạng lưới quanh người, sắp hết thì nhấp nháy.
- Năng lượng tối đa **500 → 1000**.
- Bot đấu bot (12 trận/cặp): **Thường 42% → 72%**, **Khó 65% → 100% (60-0)** → **quá mạnh**, chờ người dùng quyết định giảm.
- `test_skills` **449/449** (8 test mới), `test_online` **45/45**.

### 36. Nút điện thoại to hơn & tránh góc Netlify; Ma Quân 1700 máu
- Nút cảm ứng to thêm ~20%: đánh thường 112 → **134px**, Z/X 80 → **96px**, C 88 → **106px**, lướt 66 → **78px**; chữ tên chiêu 10 → 11px (đánh thường 13 → 15px).
- Cả cụm nút lùi khỏi góc phải dưới (biến CSS `--mc-right: 64px`, `--mc-bottom: 18px`) để không đè lên nút Netlify ở góc màn hình trên bản đăng Netlify. Nút Huỷ ngắm dời theo.
- Ma Quân máu **1900 → 1700** (giảm sức mạnh sau khi C có bất tử).

### 37. Ma Quân: bất tử = vẫn mất máu, chỉ không chết
- Người dùng: "bất tử là vẫn mất máu nhưng không chết". Trước: số sát thương bị cắt theo phần máu trừ được (còn 1 máu thì không hiện số) → trông như không mất máu. Sửa: máu vẫn tụt bình thường, dừng ở 1; số sát thương luôn hiện đủ. Commit không chạy test (người dùng yêu cầu).

### 38. Ma Quân: bất tử 4 → 2s
- Người dùng chọn cách giảm sức mạnh: **bất tử chỉ 2s đầu** của chiêu C, **miễn khống chế vẫn 4s** (`C.undyingDuration` tách khỏi `C.immuneDuration`). Khiên máu đậm khi đang bất tử, mờ đi khi chỉ còn miễn khống chế.
- Commit không chạy test / giả lập (người dùng yêu cầu).

## Ngày 26/11/2026

### 39. Bạo Quân: giảm sức mạnh chiêu C
- Người dùng chọn: Thiên Vương Phán Quyết (C đủ Thiên Quang) **x2.5 → x2** (3000 → **2400**, trong Thánh Vực 3900 → **3120**) → một phát không còn chắc giết tướng đầy máu; hồi chiêu C **8 → 10s** (ngoại lệ quy tắc 8s như Thánh Vực).
- Test "tia siêu buff hạ gục tướng đầy máu" đổi thành kiểm tra đúng lượng sát thương. `test_skills` **449/449**.

### 40. Ma Quân: gặm 3 → 2, hồi C 10s, cắn hồi 90%
- Bot đấu bot trước khi chỉnh (8 trận/cặp): Khó **100%** (40-0), Thường 57%. Combo C → X → 3 lượt Z × 3 lần gặm = 9 lần gặm (~5000+ sát thương, hồi đầy máu).
- Người dùng chọn: gặm khi Huyết Cuồng **3 → 2** (combo đủ còn 6 lần gặm); hồi chiêu C **8 → 10s** (ngoại lệ quy tắc 8s); cắn hồi **100% → 90%** lượng máu cắn được (`Z.healRatio`, nhẹ tay vì Ma Quân máu mỏng).
- Sau chỉnh (8 trận/cặp): Khó **98%** (39-1) — gần như không đổi; Thường 60%. Bạo Quân: Khó 25%, Thường 43%.
- `test_skills` **449/449** (test "bot Dễ gây ít sát thương hơn" thỉnh thoảng trượt do ngẫu nhiên, chạy lại đạt), `test_online` **45/45**.

### 41. Tướng 7: Vạn Thú · Ngự Linh Pháp Sư (gọi linh thú, ý tưởng người dùng)
- Pháp sư đánh xa, **2500 máu**, 600 năng lượng. File `src/beast.js` (`BeastMage`), số liệu `BEAST_SKILLS` / `BEAST_STATS`. Thú chỉ hiện trong lúc tung chiêu rồi tan (không có AI riêng).
- **Đánh thường – Linh Vũ**: phóng lông vũ tầm 10m (ngắn hơn Tiễn Nữ), 190 / đòn 4: 285.
- **Z – Kim Bằng Kích** (7s): đại bàng lao thẳng 14m, rộng 3.2m, **180** sát thương (người dùng: mất máu ít) + **tê liệt 1.2s**.
- **Tê liệt** (hiệu ứng mới dùng chung ở `character.js`): vẫn đi lại / lướt, **không đánh thường, không dùng chiêu**; miễn khống chế thì miễn. Vòng tia điện tím trên đầu, đồng bộ qua mạng (`pz` trong ảnh chụp).
- **X – Lang Nha Táp** (7s): sói lao từ sau lưng lên 9m, táp **320** và hất văng kẻ địch (người dùng chọn kiểu a: đẩy địch ra).
- **C – Tam Đầu Long Diễm** (8s): 3 đầu hydra trồi lên sau lưng (0.45s, có vệt báo hình quạt), phóng 3 tia dài 16m **quét từ trái sang phải** của nhân vật trong 1.2s, quạt ~100°; mỗi tia trúng mỗi mục tiêu 1 lần, **350**/tia. Đang phóng thì đứng yên; bị khống chế thì tắt (báo cả máy khách).
- **Nội tại Thú Hồn**: trúng **tướng địch** thì +1 bậc, người đen dần; **bậc 3: mọi sát thương x1.5** (có hắc khí bao quanh); 4s không trúng tướng nào thì mất. Số bậc hiện ở góc ô C. Lưu ý: 3 tia hydra trúng một tướng là đủ bậc 3 → tướng thứ hai bị quét sau ăn x1.5.
- Vùng ngắm mới kiểu `sector` (hình quạt). Bot: thả diều ~9m, đại bàng → hydra khi đối thủ tê liệt / bị khống chế, bị áp sát thì sói hất văng.
- Cân bằng: bản đầu (2200 máu, M1 170, sói 260, tia 300) bot chỉ thắng **4–6%** → tăng lên số trên. Sau chỉnh (8 trận/cặp): **Khó 25%** (ngang Bạo Quân 23%), **Thường 10%** (gây sát thương nhiều nhất nhưng ít hạ gục — giống Ma Quân trước đây, bot Thường chơi combo kém).
- `test_skills` **489/489** (37 test mới), `test_online` **51/51** (6 test mới), build OK. Edge headless: tung đủ chiêu, không lỗi JS.

### 42. Vạn Thú: buff + làm lại hình 3 linh thú
- Người dùng chơi thử: "chiêu hơi xấu, yếu". Chọn: **C tầm rộng hơn** (tia 16 → **19m**, góc quét ~100° → **~130°**); **đại bàng to hơn, đau hơn 2 chiêu kia** (dải quét 3.2 → **4.4m**, sát thương 180 → **420**); sói trông như thỏ → làm lại hình (giữ tên chiêu).
- Hình mới: **vòng phép triệu hồi** dưới chân mỗi lần gọi thú. **Đại bàng** to x1.35, cánh 3 đốt vỗ lệch pha, đầu trắng mỏ quặp, đuôi xoè, quầng vàng, lông vũ rơi theo đường bay. **Sói linh hồn**: thân dài, mõm dài, tai nhỏ nhọn, bờm, chân có khớp phi nước đại, đuôi xù, mắt sáng, bóng mờ phía sau, há mồm khi táp. Trúng đòn có **3 vệt cào sáng**. **Hydra**: cổ rắn 14 đốt cong chữ S có vây sáng, đầu rồng có sừng, mào, hàm há, miệng tụ sáng trước khi phóng; tia có lõi + quầng lửa xanh nhấp nháy; vệt báo quạt có viền sáng.
- Bot đấu bot (8 trận/cặp): **Thường 10% → 25%**, **Khó 25% → 44%**.
- `test_skills` **489/489**, `test_online` **51/51**, build OK, Edge headless không lỗi JS.

### 43. Chất lượng đồ hoạ Cao / Thấp + sửa ping lên tới 40 giây
- **Đồ hoạ**: hàng "Đồ hoạ: Cao / Thấp" ở sảnh + nút "⚙ Đồ hoạ" trong trận (cạnh Về sảnh), đổi ngay, lưu `lifeArena.quality` (hoặc `?quality=low`). Mặc định: điện thoại **Thấp**, máy tính **Cao**. Thấp = tắt bóng đổ, độ nét 1x (màn điện thoại 3x -> vẽ ít điểm ảnh hơn ~9 lần), tắt khử răng cưa (khử răng cưa chỉ đổi được khi tải lại trang).
- **Ping 40000 ms** (người dùng thấy khi chơi qua mạng): kênh dữ liệu "chắc chắn, đúng thứ tự" + chủ phòng gửi ảnh chụp liên tục -> mạng chậm không gửi kịp thì hàng chờ dồn mãi, mọi thứ sau đó (ping, chiêu, ảnh chụp) trễ theo hàng chục giây. Sửa: hàng chờ > 32KB (`dataChannel.bufferedAmount`) thì **bỏ ảnh chụp lần đó** (chỉ cần cái mới nhất), sự kiện vẫn gửi; kênh chuyển sang định dạng **JSON** (nhẹ máy hơn định dạng nhị phân mặc định của PeerJS).
- Chưa xử lý: chủ phòng chuyển tab / thu nhỏ trình duyệt thì trận dừng (trình duyệt ngừng vẽ tab ẩn).
- `test_online` **56/56** (5 test mới), `test_skills` 489/489, build OK, Edge headless bấm nút đổi chất lượng không lỗi.

### 44. Bạo Quân: Thiên Vương Phán Quyết 2400 → 2700
- Người dùng: Bạo Quân bị nerf nặng quá; chọn siêu buff **2700** ("không quá bá mà không quá yếu"): `ultMultiplier` 2 → **2.25** (trong Thánh Vực 3510). Hồi chiêu C giữ 10s. `test_skills` 489/489.

### 45. Chủ phòng chuyển tab: trận vẫn chạy + khách được báo khi mất tín hiệu
- Trước: chủ phòng chuyển tab / thu nhỏ trình duyệt -> trình duyệt ngừng `requestAnimationFrame` ở tab ẩn -> cả trận đứng hình bên khách.
- Tách mô phỏng trận ra `simulate(dt)` (không vẽ). Tab chủ phòng bị ẩn: bộ đếm nhịp chạy trong **Web Worker** (không bị trình duyệt bóp như `setInterval` ở tab ẩn) gọi `simulate` ~30 lần/giây; quay lại tab thì vòng vẽ chạy tiếp như cũ. Mở trang vào trận khi tab đã ẩn sẵn cũng chạy nền ngay.
- Khách: > 2 giây không nhận ảnh chụp nào thì hiện dải cảnh báo "⚠ Không nhận được tín hiệu từ chủ phòng (Ns)...", có lại thì tự ẩn (`GuestSync.stallSeconds()`).
- Sửa lỗi cũ đi kèm: rời cửa sổ / chuyển tab thì **nhả hết phím & chuột** (`InputManager.releaseAll`) - trước đây đang giữ W mà chuyển tab thì nhân vật chạy mãi.
- Kiểm tra thật bằng 2 tab Edge headless nối qua máy chủ PeerJS (kênh JSON mới chạy tốt): tab chủ phòng ẩn 3s -> trận chủ phòng +3.01s, khách +3.04s, không cảnh báo; đóng băng tab chủ phòng -> khách hiện cảnh báo sau ~3s, chủ phòng chạy lại thì cảnh báo tắt; không lỗi JS.

### 46. Vàng & trang bị
- Người dùng: đánh lính không để làm gì -> đánh lính được vàng mua đồ; **mua ở bất cứ đâu**, thua khi chết **8 mạng** (7 -> 8). Không bắt đánh đòn cuối (mình chọn, người dùng không phản đối).
- **Vàng** (`GOLD`, `src/economy.js`): đầu trận 300; +3/giây; lính địch chết cách mình ≤ 14m: cận 22 / xa 16, ra đòn cuối +8; hạ tướng 150 + tiền thưởng chuỗi (mỗi mạng chuỗi của nạn nhân +40, tối đa 4); bị trụ / lính kết liễu thì tướng địch trong 20m vẫn nhận; phá trụ +200. Ước tính ~2500-3000 vàng/trận (3-4 món).
- **8 món** (`ITEMS`), mỗi món 1 lần, tối đa 4 ô, bán lại 60%: Phá Quân Kiếm (+12% sát thương, 750), Huyền Thiết Giáp (+450 máu, 700), Hộ Tâm Kính (-12% sát thương nhận, 750), Phong Hành Hài (+12% tốc chạy, 500), Thiên Cơ Thư (-15% hồi chiêu, 800), Huyết Ngọc (hút máu 10%, 750), Linh Lực Châu (+250 năng lượng, +8 hồi/giây, 450), Cuồng Huyết Đao (+8% sát thương, hút 6%, +200 máu, 1100).
- Tác dụng đặt ở chỗ dùng chung: `scaleDamage()` trong mọi `takeDamage` (tướng, lính, trụ, hình nhân, Ma Quân bất tử) -> đồ có tác dụng với mọi chiêu của mọi tướng; hút máu trong `World.notifyDamage`; hồi chiêu trong `beginCast`; tốc chạy trong `applyMovement`; máu / năng lượng trong `applyItems()`.
- Giao diện: dòng "💰 vàng · 4 ô đồ · 🛒 Cửa hàng (B)" trên thanh máu; bảng cửa hàng (phím **B**, Esc đóng), bấm món để mua, bấm đồ đang có để bán. Số vàng sáng lên khi đủ tiền mua món rẻ nhất.
- Bot mua đồ theo `BOT_BUILDS` (cả lúc đang chờ hồi sinh). Qua mạng: khách gửi lệnh mua / bán, chủ phòng quyết định; vàng & đồ 2 bên trong ảnh chụp.
- Bot đấu bot (8 trận/cặp): Thường - Ma Quân 73%, Hộ Vệ 71%, Tiễn Nữ 63%, Bạo Quân 44%, Đấu Sĩ 42%, **Vạn Thú 10%, Pháp Sư 8%**; Khó - Ma Quân 96%, Hộ Vệ 67%, ..., Vạn Thú 38%, Bạo Quân 23%, Pháp Sư 19%. Hai pháp sư tụt ở mức Thường (đổi thứ tự đồ của bot không đổi kết quả) -> cần xem lại.
- `test_skills` **519/519** (30 test mới), `test_online` **63/63** (7 test mới), build OK, Edge headless mở cửa hàng / mua / đóng không lỗi.

### 47. Đồ: mua trùng được, 35 món, chí mạng / phản sát thương / ...
- Người dùng: mua trùng món không sao; thêm đồ chí mạng, phản sát thương nhỏ, ...; ít nhất 32 món. Giữ 4 ô.
- **Chỉ số mới** (`economy.js`, `itemHit()` thay `scaleDamage()` trong mọi `takeDamage`): chí mạng (chỉ đánh thường, x1.75 + `critDamage`, số hiện kiểu chí mạng), phản sát thương `thorns` (`applyThorns` trong `World.notifyDamage`, không phản đòn phản, không phản lên trụ), tốc đánh (giãn cách đòn đánh hết nhanh hơn), sát thương đánh thường / sát thương chiêu, xuyên giáp `pen`, sát thương lên lính, kháng khống chế `tenacity` (choáng / kéo / hất / làm chậm / tê liệt / khoá lướt ngắn lại), hồi máu, vàng mỗi giây.
- Giới hạn khi mua trùng: giáp 60%, hồi chiêu 40%, kháng khống chế 60%, xuyên giáp 60%, phản 60%, chí mạng 100%.
- **35 món** (`ITEMS`, có `cat`): rẻ 300-450 (11 món), vừa 500-850 (15), đắt 1100-1300 (9). Cửa hàng có tab Tất cả / Tấn công / Phòng thủ / Phép / Khác, món đã có hiện "xN", lưới cuộn được.
- Bot: `BOT_BUILDS` có thể trùng (Pháp Sư 2 Pháp Trượng); bot mua món thứ N+1 khi đang có N món. Pháp sư mua đồ sát thương chiêu.
- Bot đấu bot (8 trận/cặp): Thường - Hộ Vệ 77%, Ma Quân 73%, Tiễn Nữ 69%, Đấu Sĩ 44%, Bạo Quân 42%, Vạn Thú 21%, Pháp Sư 13%; Khó - Ma Quân 96%, Hộ Vệ 65%, Đấu Sĩ 50%, Tiễn Nữ 46%, Vạn Thú 46%, Bạo Quân 23%, Pháp Sư 17%.
- `test_skills` **538/538** (19 test mới), `test_online` 63/63, build OK, Edge headless cửa hàng mới không lỗi.

### 48. Sảnh luyện tập: vàng vô hạn
- Người dùng: ở sảnh cho tiền vô hạn để thử build đồ. `character.infiniteGold` (chỉ bật ở sảnh): mua không cần / không trừ vàng, bỏ đồ không cộng vàng, vẫn tối đa 4 ô; giao diện hiện "💰 ∞". Trận vs bot / qua mạng không đổi. `test_skills` 541/541.

### 49. Giảm sức mạnh đồ (người dùng giao toàn quyền)
- Người dùng: lên đồ mạnh quá. Đo: bot chỉ mua 3-4 món nên trong giả lập đồ ít tác động (trận 6.0 -> 5.7 phút); chỗ quá mạnh là **dồn trùng** (thử được ở sảnh vàng vô hạn). Tìm bộ 4 món mạnh nhất (mọi tổ hợp kể cả trùng):
  | | Trước | Sau |
  |---|---|---|
  | Đánh thường | x3.10 (Phượng Hoàng + 3 Lôi Đình) | **x2.24** |
  | Chiêu | x3.00 (4 Đế Vương Quan) | **x1.99** |
  | Độ trâu (máu / (1 - giáp)) | x4.10 (4 Long Lân Giáp) | **x2.28** |
- Đã làm: (1) **giới hạn mọi chỉ số** khi dồn đồ (`BONUS_CAPS`): sát thương +30%, đánh thường +20%, chiêu +35%, chí mạng 50%, sát thương chí mạng +50%, tốc đánh +50%, giáp 35%, phản 30%, máu +1200, hút máu 20%, hồi chiêu 30%, kháng khống chế 50%, tốc chạy 25%...; (2) **giảm ~20%** 27 món mạnh (VD Phá Quân Kiếm 12 -> 10%, Đoạt Mệnh Liêm 20% chí mạng -> 15%, Huyền Thiết Giáp 450 -> 380 máu, Gai Vương Giáp phản 25 -> 18%, Pháp Trượng 15 -> 12%); (3) **chí mạng gốc** x1.75 -> **x1.6**. Bộ mạnh nhất giờ tốn ~4800-5200 vàng (một trận thường ~2500-3000).
- Bot đấu bot (8 trận/cặp): Thường - trận 7.1 phút; Khó - trận 5.7 phút; thứ hạng gần như cũ (Ma Quân, Hộ Vệ đầu; Pháp Sư, Vạn Thú cuối ở mức Thường).
- `test_skills` **545/545** (4 test mới: giới hạn dồn đồ; bỏ số cứng trong test đồ), `test_online` 63/63.

### 50. Pháp sư bắn xa hơn
- Người dùng: "pháp sư mà tầm ngắn". Trước: Hư Thanh 11m, Vạn Thú 10m, Tiễn Nữ 11m.
- **Hư Thanh** đánh thường 11 -> **13m** (Truy Hồn Ngũ Cầu theo tầm đánh thường cũng 13m); **Vạn Thú** 10 -> **12.5m**, sói Lang Nha Táp 9 -> **11m** (bot thả diều ở 10.5m vẫn thả sói được). Tiễn Nữ giữ 11m. Bot Hư Thanh đứng cách theo tầm bắn (8.5 -> 10.5m).
- Chặn phá trụ từ xa: `TOWER.siegeReach = 9.5` - đạn thường bay quá 9.5m thì không trúng trụ -> chỉ trúng trụ khi người bắn đứng trong tầm trụ bắn (13m + thân tướng). Phát hiện kèm: trước đây (tầm 11m) pháp sư đã chạm được trụ từ ~15m, ngoài tầm trụ (~14.1m) một chút - giờ hết.
- Bot đấu bot (8 trận/cặp): Thường - Pháp Sư 13% -> **38%**, Vạn Thú 19% -> **42%**; Khó - Pháp Sư 27% -> **44%**, Vạn Thú 40% -> **50%**. Bạo Quân tụt (Thường 19%, Khó **4%**) -> cần xem lại.
- `test_skills` **547/547** (2 test mới: không bắn trụ từ ngoài tầm trụ, trúng tướng / lính tới 13m), `test_online` 63/63.

### 51. Bạo Quân: buff sau khi pháp sư bắn xa hơn
- Hồi chiêu C 10 -> **8s** (siêu buff giữ 2700), máu 2500 -> **2700**, Phi Giáo (Z) hồi chiêu 6 -> **5s**. Bot đấu bot Khó: 4% -> **13%** (vẫn cuối). `test_skills` 547/547, `test_online` 63/63.

### 52. Bạo Quân: giáo siêu xa + C hồi 6s
- Người dùng: C hồi chiêu 8 -> **6s**; Phi Giáo trúng thì **lần phi 2 = giáo siêu xa**: bay **40m**, nhanh (60 m/s), giáo to x1.8, **1000 sát thương**, **không tốc biến** (lần phi đầu vẫn trúng là tốc biến tới như cũ). Mỗi giáo mang chỉ số riêng (`range/speed/hitRadius/damage`), bot né theo đúng giáo.
- Bot: phi giáo siêu xa ngay khi có (trước đây chỉ phi lần 2 khi đối thủ cách > 3m, mà vừa tốc biến tới thì đứng sát -> bỏ phí).
- Bot đấu bot Khó: 13% -> **19%**. `test_skills` **549/549** (2 test mới), `test_online` 63/63.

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

### Việc có thể làm tiếp
- LIFEQUEST: phát mã `LQ-G…` khi xong Chương 2, ô nhập mã `LA-A…` -> trang phục Shine Emperor Aris (dùng chung `giftCode.js`).
- Tên thật 7 vị vua (chờ người dùng).
- Ruby: làm cửa hàng (skin / tướng) khi người dùng muốn.
- Ảnh Sát: chơi thử thật (bot chưa biết hết mẹo ngắm X / Z ra sau lưng); xem Tiễn Nữ có khắc chế quá không (bot 0-10).
- Hỏa Quyền: chơi thử lại sau buff.
- Bạo Quân: bot Khó vẫn 19% - chơi thật xem có yếu thật không (bot chơi Bạo Quân kém người).
- Vàng & đồ: chơi thử; xem 2 pháp sư (Hư Thanh, Vạn Thú) có bị yếu đi vì đồ không (bot Thường 8-15%).
- **CHẾ ĐỘ 2v2 (đã bàn 26/11/2026, để làm sau)**. Người dùng chọn 2v2 thay vì 3v3 (thực tế chỉ 2-4 người chơi).
  - Bản đồ: giữ đường hiện tại (rộng 42m, dài ~180m), nới rộng một chút + thêm bụi cỏ đánh úp; không cần bản đồ mới.
  - Điều kiện thắng: giữ kiểu chết đủ số mạng (có thể 7 → ~10 mạng cho cả đội).
  - Bước 1 (bắt buộc, nặng nhất): nền tảng nhiều tướng mỗi phe - hiện code giả định 1 tướng/phe (`world.champion(team)`, bot chỉ nhìn "đối thủ duy nhất", `HostSync`/`GuestSync` chỉ có `blue`/`red`, tỉ số theo phe). Bot phải chọn mục tiêu trong nhiều kẻ địch, thanh máu / tỉ số cho 4 tướng, bot đồng đội biết đi theo & hỗ trợ.
  - Thứ tự đề xuất: (1) chơi một mình: bạn + bot vs 2 bot -> (2) qua mạng 2 máy: hai bạn cùng phe vs 2 bot, hoặc mỗi bạn kèm 1 bot (dùng lại phần mạng 1 chủ phòng + 1 khách) -> (3) phòng 4 người thật (chủ phòng gửi cho 3 khách) chỉ khi nhóm đủ người chơi thường xuyên.
  - Chưa chốt: người dùng chưa chọn kiểu ai chơi với ai.
  - Sau khi có 2v2: tướng hỗ trợ (hồi máu, khiên) mới có giá trị; có thể mở lại hệ thống lên cấp.
- Vạn Thú: chơi thử thật lần 2.
- Chơi qua mạng sau khi sửa ping: xem còn trễ không (2 máy khác mạng).
- Ma Quân bot Khó vẫn thắng 98% sau 3 lần giảm → có thể do bot Khó chơi combo quá chuẩn (phản xạ nhanh, choáng X gần như chắc trúng) hơn là chỉ số; cần chơi thật để so.
- Chơi thử qua mạng thật (2 nhà) trên Netlify; xem độ trễ cảm nhận được. Nếu ping cao khó chịu: thêm dự đoán di chuyển phía khách.
- Chủ phòng rớt mạng / thoát game → trận dừng cho khách (trận chạy trên máy chủ phòng; chuyển tab thì đã chạy nền được, mục 45). Mạng chặn kết nối trực tiếp → cần máy chủ trung chuyển (TURN).
- Chơi thật để kiểm chứng các thay đổi cân bằng ở mục 20.
- Chơi thử Pháp Sư mới (cầu đuổi + Xóa Trắng 7m). Bot đấu bot vẫn 25%; Tiễn Nữ 79% áp đảo (xem lại).
- Chơi thử 3 mức độ khó, chỉnh lại số nếu cần; cho bot chơi Pháp Sư.
- Xem lại sát thương đấm thường của Đấu Sĩ.
- Tăng hồi chiêu cuối.
- **Hệ thống lên cấp: hoãn** (người dùng): bản đồ 1v1 một đường dễ lăn cầu tuyết, tướng nào mạnh đầu trận / ăn lính tốt sẽ lợi thế hẳn. Chỉ làm khi có bản đồ đông người hơn (vd. 3v3, nhiều đường).
