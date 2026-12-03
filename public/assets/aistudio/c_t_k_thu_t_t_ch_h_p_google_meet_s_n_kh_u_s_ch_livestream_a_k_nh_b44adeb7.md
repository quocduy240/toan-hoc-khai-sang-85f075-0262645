# ĐẶC TẢ KỸ THUẬT: TÍCH HỢP GOOGLE MEET, SÂN KHẤU SẠCH & LIVESTREAM ĐA KÊNH (`toankhaisang.app/#zpd`)

> **Phiên bản:** v1.0 (Meet + ZPD Clean Stage + Unified WHIP Simulcast)
> **Hệ quy chiếu bắt buộc:** Tuân thủ tuyệt đối `ZPD_AISTUDIO_RULES.md` (Master Rules v3.0) và `ZPD_CLASSROOM_OVERVIEW.md`.
> **Cách dùng trên Google AI Studio:** Đính kèm tệp này cùng `ZPD_CLASSROOM_OVERVIEW.md` (trong khi `ZPD_AISTUDIO_RULES.md` đã ghim ở System Instructions), sau đó chạy tuần tự **Batch 1 → Batch 5** ở Mục 5.

---

## 1. Mục tiêu Kiến trúc & Nguyên tắc Bất biến

Chuyển hóa mô hình dạy học kết hợp Google Meet thành kiến trúc **"1 Buồng Lái — 1 Sân Khấu Sạch — Đa Kênh Phân Phối"**:

1. **Tách tuyệt đối Buồng lái Giáo viên và Sân khấu Chia sẻ (`ZpdCleanStageView`):** Giáo viên không bao giờ share trực tiếp màn hình Cockpit (nơi chứa Radar Đỏ, trạng thái `stuck`, tin nhắn `principal:whisper`, ma trận phân phối) lên Google Meet hay Livestream.
2. **Xóa bỏ "nhảy tab" cho học sinh:** Hỗ trợ 2 chế độ mượt mà — **Meet Add-on (Main Stage)** cho máy tính và **Web ZPD + Meet PiP / Âm thanh nền** kèm link vào lớp 1 chạm cho điện thoại/iPad.
3. **1 Kênh Âm thanh Tại 1 Thời điểm (Single Active Audio Rule):** Triệt tiêu vọng âm (echo) và tranh chấp micro giữa Google Meet và `cloudflare_sfu`.
4. **1 Luồng WHIP — Đa Nhóm Kênh (Cloud Simulcast):** Máy giáo viên chỉ mã hóa duy nhất 1 luồng `1080p 30fps` từ Sân khấu Sạch đẩy lên Cloudflare Stream WHIP; Cloudflare tự nhân bản song song ra **Nhóm kênh Cá nhân Thầy** và **Nhóm kênh Trung tâm Toán Khai Sáng**.
5. **Bảo vệ Quyền riêng tư Cứng (`hideStudentsEnforced`):** Mặc định khóa cứng không đưa camera, tên thật hay giọng nói học sinh từ Meet ra luồng livestream công khai; chỉ mở âm thanh giao lưu khi giáo viên chủ động bật cổng *On-Air Audio Guard*.

---

## 2. Bản đồ Tệp Tác động (Create vs Modify)

| Nhóm | Đường dẫn tệp | Hành động | Mô tả nâng cấp chính |
| :--- | :--- | :--- | :--- |
| **Core Contracts** | `src/core/contracts/wsProtocol.ts` | **CẬP NHẬT** | Thêm schema sự kiện `teacher:cursor`, `stage:sync_config`, `audio:mode_switch`. |
| **Core Domain** | `src/core/domain/stageSanitizer.ts` | **TẠO MỚI** | Hàm thuần lọc sạch 100% dữ liệu nhạy cảm (`principal:whisper`, Radar Đỏ, tên thật học sinh) trước khi cấp cho `ZpdCleanStageView` và `PublicLiveWatchPage`. |
| **Edge / DO** | `src/worker/zpdRoomDO.ts` | **CẬP NHẬT** | Hỗ trợ vai trò kết nối `clean_stage` (chỉ đọc, đã lọc sạch), chuyển tiếp `teacher:cursor` (throttle 30–50ms), đồng bộ `audioMode`. |
| **Edge / API** | `src/worker/honoApp.ts` (hoặc `src/worker.ts`) | **CẬP NHẬT** | Hỗ trợ phân nhóm `channelGroup` (`teacher_personal` / `center_toankhaisang`) cho Cloudflare Stream Simulcast Outputs và endpoint sinh link vào lớp 1 chạm. |
| **UI — Clean Stage** | `src/components/ZpdCleanStageView.tsx` | **TẠO MỚI** | Cửa sổ Sân khấu Sạch 16:9 chuyên để Share lên Google Meet và làm nguồn phát WHIP (tự theo `workspace:spotlight`, con trỏ laser, PiP camera thầy, mã QR Sandbox). |
| **UI — Meet Add-on** | `src/components/GoogleMeetAddonShell.tsx` | **CẬP NHẬT** | Mở rộng thêm chế độ **Học ZPD Tinh gọn** chạy ngay trong Main Stage của Google Meet, tự động khóa `cloudflare_sfu` để dùng âm thanh Meet. |
| **UI — Classroom** | `src/components/ZpdMultiBoardClassroom.tsx` | **CẬP NHẬT** | Thêm nút mở `ZpdCleanStageView` (cửa sổ phụ), bật/tắt con trỏ laser, nút copy link vào lớp 1 chạm dán vào chat Meet, và bộ chuyển **Giao thức Âm thanh Lai**. |
| **UI — Livestream** | `src/components/WhipLiveStudioModal.tsx` | **CẬP NHẬT** | Quản lý Simulcast theo 2 nhóm kênh (Thầy / Trung tâm), lấy nguồn trực tiếp từ `ZpdCleanStageView`, thêm **On-Air Audio Guard** kiểm soát mic công khai. |
| **UI — Public Watch** | `src/components/PublicLiveWatchPage.tsx` | **CẬP NHẬT** | Thêm chế độ **Khách trải nghiệm ZPD Sandbox** (tương tác thử đồ thị `Mafs`/3D đồng bộ và trả lời 1 câu nhanh để thu `liveLeads`). |

---

## 3. Đặc tả Chi tiết 5 Gói Nâng cấp (M1 → M5)

### M1. Sân khấu Sạch (`ZpdCleanStageView`) & Con trỏ Laser Đồng bộ (`teacher:cursor`)

1. **Tuyến truy cập chuyên dụng:** `#zpd-stage?roomId=<roomId>&token=<stageToken>` mở trong tab/cửa sổ phụ của giáo viên (khung hình khóa tỷ lệ chuẩn `16:9` để Share lên Google Meet không bị viền đen).
2. **Lọc dữ liệu ở tầng Core (`src/core/domain/stageSanitizer.ts`):**
   * Tuyệt đối loại bỏ: `principal:whisper`, toàn bộ mảng `RadarEvaluationResult` (Đỏ/Xanh), nhãn `stuck`, danh sách tên thật học sinh chưa được ẩn danh, và bảng điều khiển quản trị.
   * Chỉ giữ lại: nội dung bảng đang được `workspace:spotlight` (Đề bài, `SharedWhiteboardCanvas`, đồ thị `Mafs`, `SpatialGeometry3DCanvas`, `MoetCalculatorWidget`), câu hỏi đã được giáo viên ghim lên `class` hoặc `bridge` (đã ẩn tên thật thành `"Câu hỏi từ lớp"`).
3. **Con trỏ Laser Đồng bộ (`teacher:cursor`):**
   * Khi giáo viên bật chế độ Laser trên Cockpit, tọa độ chuột chuẩn hóa `(x, y)` trong vùng `0..1` cùng `blockId` được gửi qua WebSocket (gom/throttle `35ms`).
   * Hiển thị chấm sáng laser mượt trên cả `ZpdCleanStageView` lẫn màn hình học sinh đang mở web ZPD, giúp học sinh theo dõi chính xác từng ký hiệu toán học mà không cần nhìn màn hình share video mờ.
4. **Lớp phủ chuyên nghiệp (Broadcast Overlay) trên Sân khấu Sạch:**
   * Góc dưới bên phải: Khung hình Camera giáo viên dạng PiP nhỏ gọn (tùy chọn bật/tắt).
   * Góc dưới bên trái: Khung **QR Code + Link ngắn** trỏ tới `PublicLiveWatchPage` (ẩn tự động khi chỉ dùng để dạy nội bộ trên Meet, bật tự động khi đang phát Livestream WHIP).

### M2. Mở rộng `GoogleMeetAddonShell` & Luồng Vào lớp 1 Chạm

1. **Chế độ Học ZPD Tinh gọn trong Google Meet Add-on:**
   * Nâng cấp `GoogleMeetAddonShell.tsx` để ngoài chế độ phòng thi (`GoogleMeetExamStage`), hỗ trợ thêm chế độ `zpd_learning`.
   * Khi mở trong Main Stage của Google Meet: tự động bật **Student Zen Mode** (ẩn thanh điều hướng thừa, giữ lại không gian Bảng trắng / Đồ thị / 3D / Nấc Trợ lực / Bài song sinh), đồng thời tự động đặt `audioMode = 'google_meet_only'` để không khởi tạo kết nối âm thanh `cloudflare_sfu`.
2. **Nút "Gửi Link Vào lớp 1 Chạm" cho Giáo viên:**
   * Trên thanh đầu trang `ZpdMultiBoardClassroom`, thêm nút copy nhanh mẫu tin nhắn dán vào khung chat Google Meet gồm: Link trực tiếp vào đúng `roomId` + hướng dẫn 1 dòng cho học sinh dùng điện thoại/iPad (bật Meet thu nhỏ PiP hoặc nghe âm thanh nền, làm Toán trực tiếp trên web ZPD).

### M3. Giao thức Âm thanh Lai (Hybrid Audio Protocol)

Định nghĩa rõ 2 chế độ âm thanh trong phiên học (`audioMode: 'google_meet_only' | 'zpd_cluster_sfu'`), đồng bộ qua sự kiện `audio:mode_switch`:

| Chế độ | Khi nào dùng | Hành vi hệ thống bắt buộc |
| :--- | :--- | :--- |
| **`google_meet_only`** *(Mặc định khi dạy kèm Meet)* | Khởi động chung, chữa bài đồng khối, tổng kết buổi học. | Tắt hoàn toàn luồng mic/loa của `cloudflare_sfu` trên web để tránh vọng âm (echo) và tiết kiệm CPU/pin. Chỉ dùng âm thanh 2 chiều của Google Meet. |
| **`zpd_cluster_sfu`** | Nhịp thực chiến 4 khối cần giảng thoại tách cụm (`cluster-1..4`, `bridge`). | Kích hoạt `audio:route` qua `cloudflare_sfu` và hiển thị banner cảnh báo rõ trên màn hình giáo viên & học sinh: *"Đang dùng âm thanh tách cụm ZPD — Vui lòng tắt mic bên Google Meet"*. |

### M4. Hợp nhất Livestream 1 Luồng WHIP — Đa Nhóm Kênh & On-Air Audio Guard

Nâng cấp `WhipLiveStudioModal.tsx` và tầng API Cloudflare Stream Outputs:

1. **Phân nhóm Kênh Phát (Simulcast Groups):**
   * Cho phép gắn nhãn `channelGroup: 'teacher_personal' | 'center_toankhaisang'` cho từng đích RTMPS (YouTube, Facebook, TikTok, Custom RTMPS).
   * Giao diện phát live có 2 công tắc tổng bật/tắt nhanh: **[Bật Nhóm Kênh Thầy]** và **[Bật Nhóm Kênh Trung tâm Toán Khai Sáng]** trước khi bấm *Phát trực tiếp*.
   * Máy giáo viên chỉ đẩy **duy nhất 1 luồng WHIP** (nguồn từ `ZpdCleanStageView`, chuẩn `1080p @ 30fps`) lên Cloudflare Stream; Cloudflare tự nhân bản ra toàn bộ các đích đang bật và kích hoạt Auto-VOD về R2/D1.
2. **Cổng Kiểm soát Âm thanh Công khai (`On-Air Audio Guard`):**
   * Cờ `hideStudentsEnforced = true` luôn khóa cứng ở lớp nguồn hình ảnh (chỉ lấy canvas `ZpdCleanStageView` + camera giáo viên).
   * Về âm thanh phát ra mạng xã hội: mặc định chọn **`teacher_mic_only`** (chỉ thu micro của giáo viên, tuyệt đối không thu âm thanh tab Google Meet để bảo vệ quyền riêng tư giọng nói học sinh).
   * Bổ sung nút gạt chủ động **`allowMeetAudioOnAir`** (mặc định `false`, có hộp xác nhận màu cam khi bật) chỉ dùng khi đến phần hỏi–đáp công khai đã được sự đồng ý của lớp.

### M5. Khán giả Livestream Tương tác ZPD Sandbox (`PublicLiveWatchPage`)

* Khi giáo viên phát live từ `ZpdCleanStageView`, khán giả trên YouTube/Facebook quét mã QR góc màn hình sẽ vào `PublicLiveWatchPage` kèm tham số `?mode=sandbox&roomId=...`.
* Bổ sung tab **"Thử tư duy ZPD cùng Thầy"** ngay cạnh khung video HLS và chat:
  * Đồng bộ ở chế độ chỉ đọc + tự thử nghiệm cục bộ (*local sandbox*) đúng đồ thị `Mafs` hoặc khối 3D mà thầy đang giảng (khán giả kéo thử tham số trên máy mình không ảnh hưởng lớp thật).
  * Hiển thị 1 câu hỏi kiểm tra nhanh của bài đang live kèm nút nhận phản hồi ZPD sơ bộ (chạy 100% Code Thuần `< 5ms`) và biểu mẫu đăng ký đánh giá ZPD (`POST /api/live-suite/watch/leads`).

---

## 4. Mở rộng Schema D1 (Append-Only) & Hợp đồng WebSocket

### 4.1. SQL Migration (`migrations/00xx_meet_stage_and_simulcast_groups.sql`)

```sql
-- Bổ sung phân nhóm kênh phát cho bảng quản lý Simulcast Outputs (nếu đã tồn tại bảng quản lý output)
CREATE TABLE IF NOT EXISTS live_simulcast_channels (
  channel_id TEXT PRIMARY KEY,
  cloudflare_output_id TEXT,
  channel_group TEXT NOT NULL CHECK (channel_group IN ('teacher_personal', 'center_toankhaisang')),
  platform TEXT NOT NULL, -- youtube | facebook | tiktok | custom_rtmps
  display_name TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_live_simulcast_channels_group
  ON live_simulcast_channels (channel_group, is_enabled);
```

### 4.2. Sự kiện WebSocket Mới (`src/core/contracts/wsProtocol.ts`)

```ts
export type AudioMode = 'google_meet_only' | 'zpd_cluster_sfu';

export interface TeacherCursorPayload {
  type: 'teacher:cursor';
  blockId: 'problem' | 'graph' | 'whiteboard' | 'geometry3d' | 'calculator' | 'bridge';
  x: number; // Chuẩn hóa 0..1
  y: number; // Chuẩn hóa 0..1
  isActive: boolean;
  timestampMs: number;
}

export interface AudioModeSwitchPayload {
  type: 'audio:mode_switch';
  audioMode: AudioMode;
  switchedBy: string;
  timestampMs: number;
}

export interface StageSyncConfigPayload {
  type: 'stage:sync_config';
  showTeacherPiP: boolean;
  showSandboxQr: boolean;
  publicWatchUrl: string | null;
}
```

---

## 5. Bộ 5 Batch Prompt Triển khai Tuần tự cho Google AI Studio

> **Lưu ý:** Gửi từng Batch một, kiểm tra biên dịch (`tsc --noEmit`) và chạy thử không lỗi trước khi sang Batch kế tiếp.

### Batch 1 — Lõi Lọc Sân khấu Sạch (`stageSanitizer`) & Hợp đồng WebSocket

```text
Tuân thủ ZPD_AISTUDIO_RULES.md (v3.0) và dựa trên ZPD_MEET_STAGE_LIVESTREAM_SPEC.md (M1, M3, Mục 4.2):
1. Tạo tệp Pure TypeScript `src/core/domain/stageSanitizer.ts` (0 LLM, 0 Node built-ins) chứa các hàm lọc sạch 100% dữ liệu nhạy cảm (`principal:whisper`, Radar Đỏ/Xanh, nhãn `stuck`, tên thật học sinh) trước khi cấp cho `ZpdCleanStageView` và `PublicLiveWatchPage`.
2. Cập nhật `src/core/contracts/wsProtocol.ts` bổ sung schema kiểm định cho `teacher:cursor`, `audio:mode_switch`, `stage:sync_config`.
3. Cập nhật `src/worker/zpdRoomDO.ts` để hỗ trợ kết nối vai trò `clean_stage` (chỉ đọc qua `stageSanitizer`), chuyển tiếp `teacher:cursor` và đồng bộ `audio:mode_switch` mà không làm ảnh hưởng các sự kiện hiện có.
```

### Batch 2 — Xây dựng `ZpdCleanStageView` & Con trỏ Laser Đồng bộ

```text
Tuân thủ ZPD_AISTUDIO_RULES.md (v3.0) và dựa trên ZPD_MEET_STAGE_LIVESTREAM_SPEC.md (M1):
1. Tạo `src/components/ZpdCleanStageView.tsx` (tuyến `#zpd-stage?roomId=...`) khóa tỷ lệ 16:9 chuẩn để giáo viên Share lên Google Meet và làm nguồn phát WHIP:
   - Tự động phóng to đúng khối đang được `workspace:spotlight`.
   - Hiển thị con trỏ laser đồng bộ từ `teacher:cursor`.
   - Hỗ trợ lớp phủ Camera Thầy PiP (góc dưới phải) và QR Sandbox (góc dưới trái, tự bật khi phát live).
   - Tuyệt đối không render bất kỳ dữ liệu Radar Đỏ, trạng thái `stuck` hay tin nhắn Hiệu trưởng nào.
2. Cập nhật `src/components/ZpdMultiBoardClassroom.tsx` thêm nút "Mở Sân khấu Sạch (Share Meet/Live)" và công tắc bật/tắt con trỏ laser (throttle 35ms).
```

### Batch 3 — Nâng cấp `GoogleMeetAddonShell` & Giao thức Âm thanh Lai

```text
Tuân thủ ZPD_AISTUDIO_RULES.md (v3.0) và dựa trên ZPD_MEET_STAGE_LIVESTREAM_SPEC.md (M2, M3):
1. Cập nhật `src/components/GoogleMeetAddonShell.tsx` bổ sung chế độ `zpd_learning` (Học ZPD Tinh gọn chạy ngay trong Main Stage của Google Meet, tự động bật Student Zen Mode và đặt `audioMode = 'google_meet_only'`).
2. Cập nhật `src/components/ZpdMultiBoardClassroom.tsx`:
   - Thêm bộ chuyển Giao thức Âm thanh Lai (`google_meet_only` vs `zpd_cluster_sfu`): khi ở `google_meet_only` tự động ngắt luồng âm thanh `cloudflare_sfu` để tránh vọng tiếng; khi chuyển sang `zpd_cluster_sfu` hiện banner nhắc tắt mic bên Google Meet.
   - Thêm nút "Copy Link Vào lớp 1 Chạm" (kèm hướng dẫn ngắn cho học sinh điện thoại bật Meet PiP) để giáo viên dán thẳng vào khung chat Meet.
```

### Batch 4 — Hợp nhất Livestream 1 Luồng WHIP — Đa Nhóm Kênh & On-Air Audio Guard

```text
Tuân thủ ZPD_AISTUDIO_RULES.md (v3.0) và dựa trên ZPD_MEET_STAGE_LIVESTREAM_SPEC.md (M4, Mục 4.1):
1. Tạo tệp SQL migration `migrations/00xx_meet_stage_and_simulcast_groups.sql` cho bảng `live_simulcast_channels`.
2. Cập nhật API quản lý Cloudflare Stream Simulcast Outputs để hỗ trợ nhóm `teacher_personal` và `center_toankhaisang`.
3. Nâng cấp `src/components/WhipLiveStudioModal.tsx`:
   - Cho phép bật/tắt nhanh 2 nhóm kênh (Kênh Thầy / Kênh Trung tâm Toán Khai Sáng) đẩy từ duy nhất 1 luồng WHIP lấy nguồn `ZpdCleanStageView`.
   - Cố định `hideStudentsEnforced = true` ở tầng nguồn hình ảnh và thêm cổng `On-Air Audio Guard` mặc định `teacher_mic_only` (chỉ thu mic thầy, có xác nhận rõ ràng nếu giáo viên muốn mở `allowMeetAudioOnAir`).
```

### Batch 5 — Khán giả Livestream Tương tác ZPD Sandbox (`PublicLiveWatchPage`)

```text
Tuân thủ ZPD_AISTUDIO_RULES.md (v3.0) và dựa trên ZPD_MEET_STAGE_LIVESTREAM_SPEC.md (M5):
1. Cập nhật `src/components/PublicLiveWatchPage.tsx` hỗ trợ tham số `?mode=sandbox&roomId=...` với tab "Thử tư duy ZPD cùng Thầy".
2. Cho phép khán giả tương tác cục bộ (local sandbox, không ghi ngược vào phòng học thật) với đồ thị `Mafs` hoặc khối 3D đồng bộ từ Sân khấu Sạch, trả lời 1 câu hỏi nhanh nhận đánh giá ZPD sơ bộ bằng Code Thuần (< 5ms) và nối thẳng vào luồng thu `liveLeads`.
```

---

## 6. Checklist Nghiệm thu (Definition of Done)

- [ ] **An toàn Sân khấu Sạch:** Mở `#zpd-stage` trong khi Cockpit đang có học sinh báo Đỏ và có tin nhắn `principal:whisper` $\rightarrow$ xác nhận trên Sân khấu Sạch và trong DevTools Network hoàn toàn không có dữ liệu nhạy cảm nào lọt qua.
- [ ] **Chống vọng âm:** Chạy đồng thời Google Meet và web ZPD ở chế độ `google_meet_only` $\rightarrow$ xác nhận `cloudflare_sfu` không chiếm micro và không phát sinh echo.
- [ ] **Độ mượt Con trỏ Laser:** Thầy di chuyển con trỏ laser trên Cockpit $\rightarrow$ chấm sáng hiển thị mượt trên `ZpdCleanStageView` và màn hình học sinh mà không làm giật bảng vẽ.
- [ ] **Livestream 1 Luồng Đa Nhóm Kênh:** Bật đồng thời nhóm kênh Thầy và nhóm kênh Trung tâm trên `WhipLiveStudioModal` $\rightarrow$ chỉ có 1 kết nối WHIP đi lên từ trình duyệt giáo viên, mặc định chỉ thu mic thầy và không lộ camera/tên học sinh.
- [ ] **Trải nghiệm Khán giả Sandbox:** Quét QR từ Sân khấu Sạch mở `PublicLiveWatchPage` $\rightarrow$ tương tác thử đồ thị/câu hỏi nhanh chạy tức thì không cần `GEMINI_API_KEY` và gửi được lead thành công.