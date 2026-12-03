# ĐẶC TẢ KỸ THUẬT NÂNG CẤP HỆ THỐNG LỚP HỌC ZPD (`toankhaisang.app/#zpd`)

> **Phiên bản:** v2.0 (ZPD Trợ lực — Hạ trợ lực & Radar Điều phối Đa khối)  
> **Đối tượng thực thi:** Google AI Studio / Kỹ sư Fullstack  
> **Tài liệu nền tham chiếu:** `ZPD_CLASSROOM_OVERVIEW.md`  
> **Cách sử dụng với AI Studio:** Đính kèm tệp này vào phiên làm việc của AI Studio, sau đó chạy tuần tự từng **Prompt Triển khai (Batch 1 → Batch 6)** ở Mục 6. Không yêu cầu AI Studio thực hiện toàn bộ tài liệu trong một lần duy nhất để đảm bảo an toàn biên dịch và không phá vỡ tính năng đang chạy.

---

## 1. Quy tắc Bất biến (Hard Constraints — Bắt buộc tuân thủ)

AI Studio **PHẢI** giữ nguyên các ràng buộc kiến trúc sau trong suốt quá trình nâng cấp:

1. **Bảo toàn lõi 100% Code Thuần (`src/core/`):**
   - Mọi module đặt trong `src/core/` (bao gồm các file mới tạo) **tuyệt đối không** import SDK LLM, **không** dùng API riêng của Node.js (`fs`, `path`, `crypto` của Node...), chỉ dùng TypeScript thuần chuẩn Web/ECMAScript.
   - Độ trễ xử lý mặc định `< 5ms`, vận hành hoàn toàn bình thường khi `mode: 'deterministic_only'` và không có `GEMINI_API_KEY`.
   - Không làm gãy nút kiểm thử `POST /api/admin/ai-policy/self-test`.
2. **Tương thích ngược giao thức hiện hữu:**
   - Giữ nguyên các sự kiện WebSocket đang chạy trên `/ws/zpd-whiteboard` (`presence:identify`, `session:init`, `classroom:patch`, `whiteboard:*`, `geometry3d:sync`, `calc:keystroke`, `audio:route`, `sfu:*`, `mic:*`, `question:*`). Chỉ **bổ sung mở rộng** payload tùy chọn hoặc thêm sự kiện mới có namespace rõ ràng (`zpd:*`, `twin:*`).
3. **Chuẩn hóa thuật ngữ sư phạm & Chống kỳ thị (Anti-Stigma Policy):**
   - Thay thế toàn bộ văn bản hiển thị (UI copy) từ **"Giàn giáo"** sang hệ thuật ngữ **"Trợ lực — Hạ trợ lực"** (áp dụng cho `ZpdMultiBoardClassroom`, `ZpdDistributionMatrix`, `InteractiveZpdHandbook`, `AiShortClipAndZaloDigestPanel`).
   - **Tuyệt đối không** hiển thị các từ mang nhãn tiêu cực như `"Bế tắc"`, `"Stuck"`, `"Nhóm yếu"`, `"Frustration"` trên giao diện của vai trò `student` và `parent`.
   - Ánh xạ tên hiển thị thân thiện phía học sinh:
     - `bridge` / `stuck` $\rightarrow$ **Trạm Khởi động (Đường băng)**
     - `in_zpd` $\rightarrow$ **Trạm Chinh phục**
     - `independent` $\rightarrow$ **Trạm Thử thách**
4. **Ràng buộc Bảo mật & Quyền riêng tư cứng ở tầng Edge:**
   - Sự kiện `principal:whisper` chỉ được gửi tới đúng kết nối WebSocket có vai trò `teacher` đã xác thực qua `src/worker/edgeAuth.ts`; tuyệt đối không lưu hoặc trả về trong `session:hydrate` chung.
   - Vai trò `parent` là chế độ quan sát im lặng: không phát bất kỳ thông báo hay biểu tượng "Phụ huynh đang xem" nào xuống giao diện học sinh.
   - Cờ `hideStudentsEnforced` khi phát WHIP/Simulcast công khai phải loại bỏ luồng camera và tên học sinh ngay từ lớp ghép đầu vào (compositor/source), không chỉ ẩn bằng CSS.

---

## 2. Bản đồ Tệp Tác động (Create vs Modify)

| Nhóm | Đường dẫn tệp | Hành động | Mô tả nâng cấp chính |
| :--- | :--- | :--- | :--- |
| **Core Domain** | `src/core/domain/zpdTransitionEngine.ts` | **TẠO MỚI** | Bộ máy phân loại trạng thái `RED`/`GREEN`/`BLUE`/`OFFLINE`, tính điểm ưu tiên Radar, phát hiện *Hint Gaming*, cơ chế ân hạn 60s. |
| **Core Domain** | `src/core/domain/twinProblemGenerator.ts` | **TẠO MỚI** | Bộ sinh **Bài toán Song sinh** thuần thuật toán (khóa Trợ lực về 0) để kiểm chứng chuyển đổi Vàng $\rightarrow$ Xanh. |
| **Core Contracts** | `src/core/contracts/wsProtocol.ts` | **TẠO MỚI** | Schema kiểm định tập trung (runtime validator) cho toàn bộ thông điệp WebSocket `/ws/zpd-whiteboard`. |
| **Core Store** | `src/stores/zpdClassroomSlices.ts` | **TẠO MỚI** | Tách state thành các lát cắt độc lập (Radar, Whiteboard, Audio/Cluster, Media/SFU, Tools) để chống re-render dây chuyền. |
| **Edge / DO** | `src/worker/zpdRoomDO.ts` | **CẬP NHẬT** | Chạy vòng lặp đánh giá `zpdTransitionEngine`, cô lập `principal:whisper`, gom gói nét vẽ 40ms, checkpoint định kỳ, chuẩn bị WS Hibernation. |
| **Edge / Router** | `src/worker.ts` & `src/worker/honoApp.ts` | **TẠO MỚI / CẬP NHẬT** | Gom toàn bộ REST API về 1 router Hono chuẩn Web Standard chạy chung Production và `wrangler dev`, từng bước loại bỏ trùng lặp ở `server.ts`. |
| **UI — Radar** | `src/components/ZpdLiveRadarDrawer.tsx` | **TẠO MỚI** | Màn hình Radar ZPD 3 vùng (Thanh nhịp lớp, Bản đồ nhóm nổi điểm Đỏ, Ngăn Điều phối 1 chạm). |
| **UI — Classroom** | `src/components/ZpdMultiBoardClassroom.tsx` | **CẬP NHẬT** | Chuyển sang Phase-Based Cockpit (3 nhịp buổi học), tích hợp Radar, phím tắt 1 tay, Khóa Âm thanh–Thị giác, Student Zen Mode. |
| **UI — Whiteboard** | `src/components/SharedWhiteboardCanvas.tsx` | **CẬP NHẬT** | Thêm tính năng **Scan-to-Canvas** (tách nền trắng ảnh chụp vở nháp) và gửi nét vẽ theo lô (stroke batching 40ms). |
| **UI — Matrix & Bars** | `src/components/BoardClusterControlBar.tsx`, `src/components/ZpdDistributionMatrix.tsx` | **CẬP NHẬT** | Đổi thuật ngữ Trợ lực — Hạ trợ lực, nhãn Anti-Stigma, viền phát sáng đồng bộ `audio:route`. |
| **UI — Q&A** | `src/components/MultimodalQuestionHub.tsx` | **CẬP NHẬT** | Kết nối vòng lặp **Micro-MKO** (học sinh `independent` viết câu hỏi gợi mở ẩn danh, giáo viên duyệt 1 chạm). |
| **UI — Tools & Digest** | `src/components/MoetCalculatorWidget.tsx`, `src/components/AiShortClipAndZaloDigestPanel.tsx`, `src/components/ZpdMasteryRadarPanel.tsx` | **CẬP NHẬT** | Khóa Casio theo bước đại số; thêm **Chỉ số Tăng trưởng Tự chủ** vào Zalo Digest; phân biệt trạng thái `ASSISTED_YELLOW` và `MASTERED_BLUE`. |

---

## 3. Đặc tả Chi tiết Các Gói Nâng cấp (P0 → P1 → P2)

### GIAI ĐOẠN P0 — KHÓA LÕI SƯ PHẠM ZPD, RADAR ĐỎ/XANH & BẢO MẬT PHÒNG HỌC

#### P0.1. Động cơ Phân loại Trạng thái ZPD (`src/core/domain/zpdTransitionEngine.ts`)

Xây dựng bộ hàm thuần (*pure functions*) chạy được đồng thời trên `ZpdRoomDO` (chốt nguồn sự thật) và Frontend (mô phỏng/xem trước).

**Hợp đồng dữ liệu TypeScript:**

```ts
export type RadarStatus = 'RED' | 'GREEN' | 'BLUE' | 'OFFLINE';
export type ScaffoldLevel = 0 | 1 | 2 | 3; // 0: Tự chủ | 1: Chạm điểm tắc | 2: Gợi mở | 3: Dẫn hướng
export type TwinStatus = 'NONE' | 'PENDING' | 'PASSED';
export type SelfFeel = 'EASY' | 'JUST_RIGHT' | 'OVERLOADED' | null;
export type SkillMasteryState = 'LOCKED' | 'ASSISTED_YELLOW' | 'MASTERED_BLUE';

export interface ZpdThresholds {
  idleWarningSec: number;         // Mặc định 120s (hoặc clamp 60..180 theo 0.6 * targetStepDurationSec)
  maxConsecutiveErrors: number;   // Mặc định 3
  hintGamingWindowSec: number;    // Mặc định 15s giữa 2 lần bấm mở trợ lực không kèm chỉnh sửa nháp
  initialScaffoldLockSec: number; // Mặc định 20s khóa nút Trợ lực 1 đầu mỗi bài
  gracePeriodSec: number;         // Mặc định 60s ân hạn sau khi GV bấm "Đã hỗ trợ"
  offlineTimeoutSec: number;      // Mặc định 20s mất kết nối / 30s rời tab
}

export interface StudentTelemetry {
  studentId: string;
  displayName: string;
  groupId: string;
  online: boolean;
  disconnectedSec: number;
  tabBlurredSec: number;

  currentProblemId: string;
  stepIndex: number;
  totalSteps: number;
  targetStepDurationSec: number;

  scaffoldLevel: ScaffoldLevel;
  hintsUsedInStep: number;
  lastHintAt: number | null;
  lastScratchpadEditAt: number | null;
  lastActiveAt: number;
  stepStartedAt: number;

  consecutiveErrors: number;
  selfFeel: SelfFeel;
  helpRequested: boolean;
  twinStatus: TwinStatus;
  completionRatioToTarget: number | null; // VD: 0.65 nghĩa là hoàn thành trong 65% thời gian chuẩn

  graceUntil: number | null;
  pairedPeerId: string | null;
}

export interface RadarEvaluationResult {
  status: RadarStatus;
  recommendedZpdState: 'stuck' | 'in_zpd' | 'independent';
  reasonCode:
    | 'OFFLINE'
    | 'TAB_BLURRED'
    | 'HELP_REQUESTED'
    | 'OVERLOADED_SELF_REPORT'
    | 'STUCK_AT_TL3'
    | 'HINT_GAMING'
    | 'IDLE_TIMEOUT'
    | 'CONSECUTIVE_ERRORS'
    | 'GRACE_PERIOD'
    | 'FAST_MASTERY'
    | 'TWIN_PASSED'
    | 'TWIN_IN_PROGRESS'
    | 'ON_TRACK';
  reasonLabelVi: string; // Nhãn ngắn 2-4 chữ hiển thị trên thẻ Radar
  priorityScore: number; // 0..100, chỉ > 0 khi status === 'RED'
  hintGamingFlag: boolean;
  scaffoldUnlockCountdownSec: number;
}
```

**Quy tắc phân loại theo thứ tự ưu tiên tuyệt đối (1 → 4):**
1. **`OFFLINE` (Xám):** `online === false && disconnectedSec >= 20` HOẶC `tabBlurredSec >= 30`. *(Tách biệt sự cố kỹ thuật khỏi cảnh báo học thuật Đỏ).*
2. **Kiểm tra Ân hạn (`graceUntil > now`):** Nếu giáo viên vừa xác nhận hỗ trợ và chưa hết 60 giây $\rightarrow$ tạm giữ ở **`GREEN`** (`reasonCode: 'GRACE_PERIOD'`, nhãn `"Đã hỗ trợ • Ân hạn"`), trừ khi học sinh bấm `helpRequested` lại lần nữa.
3. **`RED` (Quá tải / Tắc cứng):** Kích hoạt nếu thỏa mãn **ít nhất 1** điều kiện:
   - `helpRequested === true` hoặc `selfFeel === 'OVERLOADED'`
   - `scaffoldLevel === 3 && consecutiveErrors >= 1`
   - `hintGamingFlag === true` (mở 2 nấc trợ lực liên tiếp trong `< hintGamingWindowSec` giây mà `lastScratchpadEditAt < lastHintAt`)
   - `idleSec >= adaptiveIdleThreshold` với $\text{adaptiveIdleThreshold} = \text{clamp}(0.6 \times \text{targetStepDurationSec},\, 60,\, 180)$
   - `consecutiveErrors >= maxConsecutiveErrors`
   - **Công thức tính `priorityScore` (làm tròn 0..100):**
     $$P = 40 \cdot \mathbb{I}(\text{helpRequested}) + 30 \cdot \mathbb{I}(\text{stuckAtTL3}) + 20 \cdot \min\left(\frac{\text{idleSec}}{180},\, 1\right) + 10 \cdot \mathbb{I}(\text{hintGamingFlag})$$
   - **Cơ chế chống nhấp nháy (Hysteresis):** Học sinh đang `RED` không tự chuyển về `GREEN` chỉ vì di chuột; chỉ thoát `RED` khi nộp đúng bước hiện tại, hoặc giáo viên bấm **"Đã hỗ trợ (+60s)"**.
4. **`BLUE` (Vùng an toàn / Tự chủ):** Kích hoạt khi thỏa mãn đồng thời:
   - `(scaffoldLevel === 0 && stepIndex >= totalSteps)` HOẶC `twinStatus === 'PASSED'`
   - `(completionRatioToTarget !== null && completionRatioToTarget < 0.7)` HOẶC `selfFeel === 'EASY'`
   - `consecutiveErrors === 0`
5. **`GREEN` (Đúng vùng ZPD):** Mọi trường hợp đang thao tác tích cực còn lại (vấp 1–2 lần, đang dùng `TL1–TL2`, hoặc `twinStatus === 'PENDING'`).

---

#### P0.2. Bộ sinh Bài toán Song sinh Khóa Trợ lực (`src/core/domain/twinProblemGenerator.ts`)

Đóng vòng lặp **Hạ trợ lực về 0** hoàn toàn bằng thuật toán (0 LLM):

- **Điều kiện kích hoạt:** Khi học sinh hoàn thành một bài tập nhưng trước đó đã dùng `scaffoldLevel >= 1` (đặc biệt Nấc 2 hoặc Nấc 3).
- **Cơ chế trạng thái:**
  - Hoàn thành bài gốc có trợ lực $\rightarrow$ ghi nhận kỹ năng ở mức `ASSISTED_YELLOW` (*"Hiểu khi có trợ lực"*), mở tự động **Bài song sinh** với `twinStatus = 'PENDING'` và **khóa cứng toàn bộ nút Trợ lực (`TL0`)**.
  - Vượt qua Bài song sinh (được xác thực tương đương đại số qua `@cortex-js/compute-engine`) $\rightarrow$ nâng cấp kỹ năng lên `MASTERED_BLUE` (*"Đã tự chủ"*).
  - Nếu làm sai bài song sinh 2 lần liên tiếp $\rightarrow$ không hiển thị nhãn thất bại; tự động mở lại Trợ lực mức 1 (chạm điểm tắc) và đẩy cảnh báo lên Radar GV.
- **Thuật toán sinh biến thể thuần túy:** Định nghĩa kho template tham số hóa cho các chuyên đề cốt lõi THCS–THPT (Phương trình/Hệ phương trình, Hệ thức Vi-ét, Hàm số bậc hai/tiếp tuyến, Đạo hàm/Khảo sát hàm số, Thể tích/Góc Hình học 3D) với hàm `generateTwinProblem(sourceTemplateId, seed, constraints)` bảo đảm sinh nghiệm đẹp/hợp lệ (`Δ >= 0`, mẫu khác 0, hình khối tồn tại).

---

#### P0.3. Ma sát Lành mạnh Phía Học sinh (Anti-Hint-Gaming UX)

Trong giao diện bài làm phía học sinh:
- **Khóa Trợ lực 20 giây đầu:** Nút `Mở Trợ lực 1` hiển thị đồng hồ đếm ngược nhẹ `20s` khi học sinh vừa nhận bài mới (nhãn: *"Dành 20 giây tự định hướng trước khi bật trợ lực"*).
- **Điều kiện mở Nấc 2:** Học sinh phải có ít nhất 1 thao tác nháp trên bảng trắng hoặc chọn 1 giả thiết/hướng đi trước khi nút `Trợ lực 2` sáng lên.
- **Nút cảm giác nhận thức 1 chạm cuối bài:** 3 nút gọn mất 1 giây bấm: `Dễ quá` (`EASY`) | `Vừa sức phải nghĩ` (`JUST_RIGHT`) | `Hơi rối` (`OVERLOADED`), gửi thẳng về `ZpdRoomDO` để cập nhật Radar.
- **Thanh đo Tự chủ (Autonomy Bar):** Hiển thị song song 2 chỉ số thân thiện: *Tiến độ bài* và *Tỷ lệ Tự chủ (TL0)* để khích lệ học sinh tự hạ trợ lực.

---

#### P0.4. Màn hình Radar ZPD & Buồng lái Theo Nhịp (`ZpdLiveRadarDrawer.tsx` & `ZpdMultiBoardClassroom.tsx`)

1. **Chuyển đổi 3 Nhịp Buổi học (Phase-Based Cockpit) trên thanh đầu trang giáo viên:**
   - **Nhịp 1 — Khởi động (3 phút):** Chạy mini-test chẩn đoán 3 câu nhanh $\rightarrow$ hệ thống tự gợi ý chia nhóm trên `BoardClusterControlBar` và điền `ZpdDistributionMatrix`.
   - **Nhịp 2 — Thực chiến Đa bảng:** Ẩn cấu hình thừa; hiển thị 3 vùng không cuộn thừa:
     - *Thanh nhịp lớp (Top Bar):* Bộ đếm `Đỏ | Xanh lá | Xanh dương | Xám`, thanh tỷ lệ phân đoạn ngang, bộ lọc nhóm, 2 thanh chỉnh nhanh ngưỡng tắc (`60s–180s`) và số lần sai (`2–4`).
     - *Bản đồ Nhóm ZPD (65%):* Trong mỗi khung nhóm, thẻ học sinh **tự động sắp xếp cố định `RED` trên cùng $\rightarrow$ `GREEN` $\rightarrow$ `BLUE` $\rightarrow$ `OFFLINE` cuối cùng**. Mỗi thẻ chỉ hiện đúng 4 dữ kiện: Tên + viền màu, Chặng (`B2/4` / `Song sinh`), Mức trợ lực (`TL0..TL3`), Lý do ngắn. Hỗ trợ kéo-thả chuyển nhóm động.
     - *Ngăn Điều phối (35%):* Tab **Hàng đợi Đỏ** (xếp giảm dần theo `priorityScore`) và khung chi tiết học sinh đang chọn kèm **4 nút hành động 1 chạm**:
       1. `Vào bảng / mở kênh thoại riêng`
       2. `Bơm bài đệm trực quan` (đẩy xuống `bridge` hoặc bật bài đệm)
       3. `Ghép bạn Xanh dương` (tự chọn 1 học sinh `BLUE` đang rảnh trong nhóm)
       4. `Đã hỗ trợ (+60s)` (kích hoạt `graceUntil = now + 60000`)
   - **Nhịp 3 — Chốt & Hậu kỳ:** Phóng to bảng tổng kết lỗi phổ biến và mở nhanh `AiShortClipAndZaloDigestPanel`.

2. **Khóa Âm thanh – Thị giác (`audio:route`) & Phím tắt 1 tay:**
   - Khi giáo viên chọn vùng phát âm thanh (`all`, `cluster-1..4`, `bridge`), viền khung bảng/cụm tương ứng phải phát sáng màu nhấn kèm biểu tượng sóng âm đang hoạt động; các bảng không nhận âm thanh hạ nhẹ độ tương phản viền.
   - Gắn listener phím tắt toàn cục cho vai trò `teacher` (chỉ hoạt động khi không focus vào ô `<input>`/`<textarea>`):
     - `Alt + 0`: Âm thanh Toàn lớp (`all`)
     - `Alt + 1` → `Alt + 4`: Âm thanh Cụm 1 → Cụm 4
     - `Alt + B`: Âm thanh Bảng Cầu nối (`bridge`)
     - `Alt + S`: Ghim `workspace:spotlight` vào khối đang chọn
     - Giữ `Space`: Push-to-talk nhanh vào cụm đang chọn

3. **Chế độ Tối giản Học sinh (Student Zen Mode):**
   - Tự động ẩn nút/khung `SpatialGeometry3DStudio` và `MoetCalculatorWidget` nếu bài toán hiện tại không gắn thẻ `requires3D: true` hoặc `allowCalculator: true`.

---

#### P0.5. Gia cố Bảo mật `ZpdRoomDO` & Quyền riêng tư Livestream

- **`principal:whisper` Isolation:** Trong `src/worker/zpdRoomDO.ts`, xác thực `client.role === 'principal'` khi nhận sự kiện và chỉ `ws.send(...)` tới các socket có `client.role === 'teacher'`. Tuyệt đối không đưa mảng whisper vào bản chụp `session:hydrate` hay `/api/zpd/rooms/:roomId/snapshot` công khai cho vai trò khác.
- **`hideStudentsEnforced` Media Isolation:** Trong `WhipLiveStudioModal.tsx` và nguồn ghép luồng gửi WHIP, khi bật cờ bảo vệ quyền riêng tư, lọc bỏ hoàn toàn các track video/tên người dùng thuộc vai trò `student` khỏi danh sách đầu vào của canvas compositor trước khi gọi `captureStream()` gửi vào Cloudflare Stream.

---

### GIAI ĐOẠN P1 — CHUẨN HÓA KIẾN TRÚC, TỐI ƯU CHỊU TẢI & ĐẦU VÀO DI ĐỘNG

#### P1.1. Hợp đồng WebSocket Tập trung (`src/core/contracts/wsProtocol.ts`)
- Định nghĩa schema kiểm định đầu vào/đầu ra bằng bộ validator gọn nhẹ (Zod hoặc validator thuần không phụ thuộc nặng) cho toàn bộ các thông điệp `/ws/zpd-whiteboard`, bao gồm các sự kiện mới:
  - `zpd:telemetry` (client $\rightarrow$ DO: gửi nhịp hoạt động, bước hiện tại, lỗi, `selfFeel`, `tabBlurred`)
  - `zpd:radar_snapshot` (DO $\rightarrow$ teacher: đẩy danh sách đã chấm `RadarEvaluationResult` mỗi 3–5 giây hoặc ngay khi có học sinh chuyển sang `RED`)
  - `zpd:teacher_action` (teacher $\rightarrow$ DO: `MARK_HELPED`, `PUSH_REMEDIAL`, `PAIR_PEER`, `MOVE_GROUP`, `UPDATE_THRESHOLDS`)
  - `twin:assign` / `twin:submit` (giao và nộp bài toán song sinh khóa gợi ý)
- Mọi gói tin không hợp lệ bị từ chối sạch ở biên `ZpdRoomDO` và trả về `ws:error` có mã lỗi rõ ràng, không làm crash phòng học.

#### P1.2. Tối ưu Hiệu năng `ZpdRoomDO` & Tách Lát cắt `ZpdMultiBoardClassroom.tsx`
- **Stroke Batching (40ms):** Trên `SharedWhiteboardCanvas.tsx`, gom các điểm tọa độ `0..1` phát sinh trong cửa sổ `40ms` thành một gói `whiteboard:add_stroke_batch` thay vì gửi từng điểm `pointermove`.
- **Checkpointing:** Trong `ZpdRoomDO`, cứ sau mỗi `50` thao tác bảng trắng hoặc khi chuyển trang, nén snapshot trạng thái bảng và đẩy lưu bất đồng bộ vào R2/D1; giữ RAM của DO gọn nhẹ.
- **WebSocket Hibernation API:** Chuẩn hóa quản lý kết nối WebSocket trong `ZpdRoomDO` theo `state.acceptWebSocket(ws)` + `webSocketMessage` / `webSocketClose` để tận dụng ngủ đông của Cloudflare Durable Objects khi lớp nghe giảng ít thao tác.
- **Sliced Frontend Store (`src/stores/zpdClassroomSlices.ts`):** Tách `ZpdMultiBoardClassroom.tsx` thành vỏ điều phối mỏng; các khối `SharedWhiteboardCanvas`, `SpatialGeometry3DCanvas`, `LiveMeetStage`, `ZpdLiveRadarDrawer` chỉ đăng ký (subscribe) đúng lát cắt state của mình để nét vẽ trên bảng không kích hoạt re-render video SFU hay các bảng khác.

#### P1.3. Hợp nhất Router Edge bằng Hono (`src/worker/honoApp.ts`)
- Tạo ứng dụng Hono chuẩn Web Standard Fetch API gom toàn bộ route `/api/*` (học thuật, Cloudflare media, RBAC, AI Policy, Mastery).
- `src/worker.ts` chỉ còn nhiệm vụ ủy quyền HTTP sang `honoApp` và điều hướng `/ws/zpd-whiteboard` vào `ZpdRoomDO`.
- Cấu hình kịch bản phát triển cục bộ chạy thẳng `npx wrangler dev` (dùng `.dev.vars` và local D1/R2/DO) để loại bỏ dần sự trùng lặp giữa `src/worker.ts` và `server.ts`.

#### P1.4. Scan-to-Canvas (Chụp vở nháp tách nền trên trình duyệt)
- Trong `SharedWhiteboardCanvas.tsx` (kết nối với nút tải/chụp ảnh hiện có): thêm tùy chọn **"Tách nền vở nháp"**.
- Xử lý trực tiếp trên `<canvas>` ẩn phía client (0 chi phí server): chuyển thang xám thích ứng $\rightarrow$ tăng tương phản nét bút $\rightarrow$ đặt kênh alpha `0` cho các điểm ảnh nền giấy sáng vượt ngưỡng $\rightarrow$ chèn lên bảng trắng như một lớp ảnh trong suốt chuẩn hóa tọa độ `0..1` để giáo viên dùng bút đỏ khoanh sửa trực tiếp.

---

### GIAI ĐOẠN P2 — KHUẾCH ĐẠI HIỆU QUẢ SƯ PHẠM & PHỤ HUYNH

#### P2.1. Vòng lặp Trợ giảng Vi mô (Micro-MKO) trong `MultimodalQuestionHub.tsx`
- Khi học sinh đạt trạng thái `BLUE` / `independent`, hiển thị thẻ gợi ý không bắt buộc: *"Giúp 1 bạn gỡ nút thắt (Ẩn danh)"*.
- Hệ thống chọn 1 câu hỏi đang mở cùng chuyên đề, **ẩn hoàn toàn tên người hỏi**.
- Ô nhập gợi ý áp đặt quy tắc Socratic: hiển thị nhắc nhở *"Chỉ đặt 1 câu hỏi gợi mở hoặc chỉ ra định lý cần dùng — không viết đáp số cuối"*.
- Khi gửi (`question:peer_hint`), gợi ý đi qua hàng đợi duyệt 1 chạm của giáo viên trước khi hiển thị cho người hỏi, đảm bảo chuẩn xác sư phạm 100%.

#### P2.2. Khóa Ngữ cảnh `MoetCalculatorWidget.tsx` & Chỉ số Tự chủ Zalo Digest
- **Chế độ "Biến đổi trước — Kiểm chứng Casio sau":** Thêm cờ `calculatorGateMode: 'FREE' | 'AFTER_ALGEBRA_STEP' | 'LOCKED'` trên `classroom:patch`. Khi bật `AFTER_ALGEBRA_STEP`, máy tính hiển thị trạng thái khóa nhẹ và tự động mở ngay khi `@cortex-js/compute-engine` xác nhận học sinh đã vượt qua bước rút gọn đại số mục tiêu.
- **Nâng cấp `AiShortClipAndZaloDigestPanel.tsx` & `ZpdMasteryRadarPanel.tsx`:**
  - Hiển thị 3 màu làm chủ rõ ràng trên Radar kỹ năng: Đỏ (Cần đệm nền), Vàng (`ASSISTED_YELLOW` — Đã hiểu khi có trợ lực), Xanh (`MASTERED_BLUE` — Đã tự chủ ở TL0).
  - Trong Bản tin Zalo 3 tầng gửi phụ huynh sau buổi học, bổ sung khối **"Chỉ số Tăng trưởng Tự chủ"** (so sánh mức Trợ lực trung bình đầu buổi và cuối buổi, liệt kê số bài vượt qua ở mức `TL0`), giữ văn phong ấm áp, ghi nhận tiến bộ quá trình.

---

## 4. Mở rộng Schema Cơ sở Dữ liệu D1 (`migrations/00xx_zpd_radar_and_twin.sql`)

Chỉ bổ sung bảng/cột mới bằng câu lệnh an toàn (`CREATE TABLE IF NOT EXISTS` / `ALTER TABLE`), không làm hỏng dữ liệu hiện có:

```sql
-- Nhật ký sự kiện sư phạm có giá trị (chỉ ghi khi chuyển bước, mở trợ lực, bài song sinh, GV can thiệp)
CREATE TABLE IF NOT EXISTS zpd_events (
  event_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  problem_id TEXT NOT NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  event_type TEXT NOT NULL, -- STEP_PASS | STEP_FAIL | HINT_OPEN | TWIN_ASSIGN | TWIN_PASS | TEACHER_INTERVENE | PEER_PAIR
  scaffold_level INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_zpd_events_session_student
  ON zpd_events (session_id, student_id, created_at DESC);

-- Bảng làm chủ kỹ năng phân tách rõ Hiểu có trợ lực (Vàng) và Tự chủ hoàn toàn (Xanh)
CREATE TABLE IF NOT EXISTS student_skill_mastery (
  student_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  mastery_state TEXT NOT NULL CHECK (mastery_state IN ('LOCKED', 'ASSISTED_YELLOW', 'MASTERED_BLUE')),
  last_scaffold_used INTEGER NOT NULL DEFAULT 0,
  twin_pass_count INTEGER NOT NULL DEFAULT 0,
  autonomy_score INTEGER NOT NULL DEFAULT 0, -- 0..100
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, skill_id)
);
```

---

## 5. Bộ 6 Prompt Triển khai Tuần tự cho Google AI Studio

> **Hướng dẫn:** Đính kèm file `ZPD_UPGRADE_SPEC_AISTUDIO.md` và `ZPD_CLASSROOM_OVERVIEW.md`, sau đó gửi **từng Batch một**. Sau mỗi Batch, kiểm tra không có lỗi TypeScript và test chạy ổn trước khi sang Batch kế tiếp.

### Batch 1 — Lõi Pure TypeScript (`zpdTransitionEngine`, `twinProblemGenerator`, `wsProtocol`)
```text
Dựa trên tệp đặc tả ZPD_UPGRADE_SPEC_AISTUDIO.md (Mục 1, P0.1, P0.2 và P1.1), hãy triển khai 3 tệp Pure TypeScript mới:
1. `src/core/domain/zpdTransitionEngine.ts`
2. `src/core/domain/twinProblemGenerator.ts` (tích hợp sẵn tối thiểu 5 template bài toán Toán THCS-THPT phổ biến và tương thích kiểm chứng qua `@cortex-js/compute-engine`)
3. `src/core/contracts/wsProtocol.ts`

Ràng buộc bắt buộc:
- 0 import LLM SDK, 0 import Node.js built-ins, độ trễ xử lý < 5ms.
- Không sửa giao diện ở bước này.
- Bổ sung case kiểm thử cho 2 động cơ mới vào luồng self-test 100% Code Thuần (`/api/admin/ai-policy/self-test`) mà không làm gãy 5 động cơ hiện tại.
```

### Batch 2 — Gia cố `ZpdRoomDO`, Bảo mật Whisper/WHIP & Migration D1
```text
Dựa trên ZPD_UPGRADE_SPEC_AISTUDIO.md (P0.5, P1.1, P1.2 và Mục 4), hãy nâng cấp:
1. `src/worker/zpdRoomDO.ts`:
   - Tích hợp `zpdTransitionEngine.ts` để tính toán `RadarEvaluationResult` theo thời gian thực và hỗ trợ các sự kiện `zpd:telemetry`, `zpd:radar_snapshot`, `zpd:teacher_action`, `twin:assign`, `twin:submit`.
   - Cô lập tuyệt đối `principal:whisper`: chỉ gửi tới socket role `teacher` đã xác thực, không đưa vào `session:hydrate` hay snapshot chung.
   - Hỗ trợ nhận gói `whiteboard:add_stroke_batch` (tương thích ngược hoàn toàn với `whiteboard:add_stroke`).
2. Tạo tệp SQL migration `migrations/00xx_zpd_radar_and_twin.sql` cho bảng `zpd_events` và `student_skill_mastery`.
3. Kiểm tra và gia cố `WhipLiveStudioModal.tsx` để cờ `hideStudentsEnforced` loại bỏ luồng/tên học sinh ngay tại lớp đầu vào compositor trước khi mã hóa gửi WHIP.
```

### Batch 3 — Radar ZPD 3 Vùng, Phase Cockpit, Phím tắt & Anti-Stigma UI
```text
Dựa trên ZPD_UPGRADE_SPEC_AISTUDIO.md (Mục 1.3, P0.3 và P0.4), hãy nâng cấp giao diện:
1. Tạo mới `src/components/ZpdLiveRadarDrawer.tsx` theo đúng bố cục 3 vùng (Thanh nhịp lớp, Bản đồ nhóm tự động nổi Đỏ lên trên, Ngăn Điều phối 1 chạm với 4 nút: Vào bảng riêng, Bơm bài đệm, Ghép bạn Xanh dương, Đã hỗ trợ +60s) và 2 thanh trượt chỉnh ngưỡng tắc/số lần sai.
2. Cập nhật `src/components/ZpdMultiBoardClassroom.tsx`, `src/components/BoardClusterControlBar.tsx`, `src/components/ZpdDistributionMatrix.tsx`, `src/components/InteractiveZpdHandbook.tsx`:
   - Đổi toàn bộ nhãn UI từ "Giàn giáo" sang "Trợ lực — Hạ trợ lực" và áp dụng tên Anti-Stigma cho học sinh (Trạm Khởi động / Trạm Chinh phục / Trạm Thử thách).
   - Bổ sung thanh chuyển 3 Nhịp buổi học (Khởi động 3p / Thực chiến Đa bảng / Chốt & Hậu kỳ).
   - Bổ sung Khóa Âm thanh–Thị giác (viền phát sáng theo `audio:route`) và phím tắt toàn cục cho giáo viên (`Alt+0..4`, `Alt+B`, `Alt+S`).
   - Phía học sinh: khóa nút Trợ lực 1 trong 20 giây đầu, nút cảm giác nhận thức 1 chạm cuối bài, kích hoạt Bài song sinh khóa gợi ý, và Student Zen Mode ẩn công cụ 3D/Casio khi bài không yêu cầu.
```

### Batch 4 — Tách Store Lát cắt, Stroke Batching 40ms & Scan-to-Canvas
```text
Dựa trên ZPD_UPGRADE_SPEC_AISTUDIO.md (P1.2 và P1.4), hãy tối ưu hiệu năng frontend và bảng trắng:
1. Tạo `src/stores/zpdClassroomSlices.ts` và tái cấu trúc `src/components/ZpdMultiBoardClassroom.tsx` để tách các lát cắt state độc lập (Radar, Whiteboard, Cluster/Audio, LiveMedia), bảo đảm vẽ nét bút trên bảng không làm re-render `LiveMeetStage` hay các bảng khác.
2. Cập nhật `src/components/SharedWhiteboardCanvas.tsx`:
   - Gom gói tọa độ nét vẽ mỗi 40ms gửi qua `whiteboard:add_stroke_batch`.
   - Thêm tính năng "Scan-to-Canvas" xử lý trên `<canvas>` ẩn phía trình duyệt để tăng tương phản và tách nền trắng trong suốt cho ảnh chụp vở nháp trước khi đưa lên bảng tọa độ `0..1`.
```

### Batch 5 — Hợp nhất Router Edge bằng Hono (Khử trùng lặp `worker.ts` / `server.ts`)
```text
Dựa trên ZPD_UPGRADE_SPEC_AISTUDIO.md (P1.3), hãy tái cấu trúc lớp HTTP API:
1. Tạo `src/worker/honoApp.ts` sử dụng Hono (Web Standard Fetch API) gom toàn bộ các route `/api/*` hiện đang chia tách giữa `src/worker.ts` và `server/fullstackRoutes.ts`, giữ nguyên 100% đường dẫn, chữ ký payload, xác thực RBAC và xác thực HMAC-SHA256 webhook Cloudflare Stream.
2. Cập nhật `src/worker.ts` ủy quyền REST sang `honoApp` và giữ nguyên điều hướng WebSocket sang `ZpdRoomDO`.
3. Đánh dấu deprecation rõ ràng cho lớp Express dự phòng và cập nhật hướng dẫn chạy local bằng `npx wrangler dev` với `.dev.vars`.
```

### Batch 6 — Vòng lặp Micro-MKO, Khóa Casio theo Bước & Chỉ số Tự chủ Zalo
```text
Dựa trên ZPD_UPGRADE_SPEC_AISTUDIO.md (P2.1 và P2.2), hãy hoàn thiện 3 tính năng khuếch đại sư phạm:
1. `src/components/MultimodalQuestionHub.tsx`: Thêm hàng đợi gợi mở ẩn danh cho học sinh `independent` (Micro-MKO), nhắc quy tắc Socratic không đưa đáp số cuối, kèm nút duyệt 1 chạm của giáo viên.
2. `src/components/MoetCalculatorWidget.tsx`: Thêm cờ `calculatorGateMode` (`FREE` | `AFTER_ALGEBRA_STEP` | `LOCKED`) đồng bộ qua `classroom:patch` và tự mở khóa khi `@cortex-js/compute-engine` xác nhận xong bước rút gọn đại số.
3. `src/components/ZpdMasteryRadarPanel.tsx` & `src/components/AiShortClipAndZaloDigestPanel.tsx`: Hiển thị tách biệt 3 màu làm chủ (Đỏ / Vàng có trợ lực / Xanh tự chủ TL0) và bổ sung khối "Chỉ số Tăng trưởng Tự chủ" vào Bản tin Zalo 3 tầng gửi phụ huynh. Đảm bảo vai trò `parent` không bao giờ phát tín hiệu hiển thị lên màn hình học sinh.
```

---

## 6. Tiêu chí Nghiệm thu (Definition of Done Checklist)

- [ ] **Kiểm thử Code Thuần:** `POST /api/admin/ai-policy/self-test` trả về PASS cho toàn bộ 5 động cơ cũ + `zpdTransitionEngine` + `twinProblemGenerator` với thời gian `< 5ms`, không cần `GEMINI_API_KEY`.
- [ ] **Kiểm chứng Vòng lặp ZPD:** Học sinh mở Trợ lực Nấc 2/3 để hoàn thành bài $\rightarrow$ trạng thái kỹ năng ghi nhận Vàng $\rightarrow$ tự động nhận Bài song sinh khóa nút Trợ lực $\rightarrow$ giải đúng mới chuyển Xanh.
- [ ] **Kiểm chứng Radar & Chống nhiễu:** Kéo ngưỡng tắc hoặc để học sinh sai 3 lần $\rightarrow$ thẻ tự động nhảy lên đầu nhóm ở trạng thái Đỏ $\rightarrow$ Giáo viên bấm `Đã hỗ trợ (+60s)` $\rightarrow$ chuyển về Xanh lá và không bật lại Đỏ trong 60 giây.
- [ ] **Kiểm chứng Bảo mật:** Mở DevTools ở phiên đăng nhập `student`, xác nhận không nhận được bất kỳ gói tin `principal:whisper` nào và không có dấu hiệu thông báo khi `parent` vào quan sát.
- [ ] **Kiểm chứng Hiệu năng:** Vẽ liên tục đồng thời trên 2 bảng trong khi `LiveMeetStage` đang chạy video SFU không làm giật khung hình hoặc rớt kết nối WebSocket.
- [ ] **Kiểm chứng UI Copy:** Không còn từ `"Giàn giáo"` hay nhãn `"Bế tắc/Stuck"` xuất hiện trên màn hình của học sinh.