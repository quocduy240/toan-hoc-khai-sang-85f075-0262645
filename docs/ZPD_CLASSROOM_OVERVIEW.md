# Tóm tắt Hệ thống Lớp học ZPD (`toankhaisang.app`)

> **Mục đích tài liệu:** Cung cấp bản đặc tả kỹ thuật và chức năng đầy đủ, có cấu trúc rõ ràng về phân hệ **Lớp học Vùng Phát Triển Gần (ZPD Multi-Board Classroom)** trong dự án **Toán Học Khai Sáng (`toankhaisang.app`)** để Gemini và kỹ sư nhanh chóng đọc hiểu kiến trúc, luồng dữ liệu, giao thức realtime và danh sách module hiện có.

---

## 1. Triết lý Sư phạm & Mô hình Lớp học ZPD

Lớp học ZPD triển khai lý thuyết **Vùng Phát Triển Gần (Zone of Proximal Development — Lev Vygotsky)** cho mô hình **1 Giáo viên dạy đồng thời nhiều học sinh thuộc 4 khối lớp (THCS–THPT)** trên cùng một phòng học trực tuyến:

- **4 Vai trò trong phòng học (`ClassroomRole`):**
  - `teacher`: Điều phối toàn bộ 4 bảng, phân cụm bảng, định tuyến âm thanh, mở giàn giáo ZPD, phát trực tiếp đa nền tảng, cấp quyền micro và chấm bài.
  - `student`: Học trên bảng được phân bổ theo trạng thái ZPD, vẽ bảng trắng, làm bài kiểm chứng đại số, bấm máy tính chuẩn Bộ GD&ĐT, đặt câu hỏi đa phương thức và giơ tay.
  - `parent`: Chế độ quan sát không làm phiền lớp, xem báo cáo ấm áp theo buổi học và nhận bản tin Zalo 3 tầng kèm link video/phiếu PDF.
  - `principal`: Dự giờ ẩn danh (`silent`) hoặc chủ động (`active`), gửi tin nhắn thì thầm riêng cho giáo viên (`principal:whisper`), chấm phiếu quan sát 4 tiêu chí và duyệt yêu cầu ghép lớp.
- **3 Trạng thái ZPD của học sinh (`StudentZpdState`):**
  - `independent` (*Vùng Độc lập*): Tự chủ kiến thức, mở tầng thử thách mở rộng (`stretch`), cho phép tự viết bảng.
  - `in_zpd` (*Vùng Phát Triển Gần mục tiêu*): Đồng bộ bảng & đồ thị theo giáo viên, mở sẵn giàn giáo Nấc 1/3.
  - `stuck` (*Đang bế tắc*): Tự động điều hướng sang **Bảng Cầu nối Tri thức Xuyên cấp (`bridge`)** và bật giàn giáo Nấc 2/3.
- **Giàn giáo 3 nấc (`Scaffold Step 1/3 → 2/3 → 3/3`):**
  - **Nấc 1:** Phân tích giả thiết, điều kiện xác định và đặt câu hỏi mở.
  - **Nấc 2:** Gợi ý chiến lược, định lý hoặc đường phụ trung gian.
  - **Nấc 3:** Kiểm chứng, chốt lời giải hoàn chỉnh và rút ra bài học tư duy tổng quát.

---

## 2. Các Tính năng Hiện có của Lớp học ZPD

### 2.1. Không gian 4 Bảng Đa Khối & Ma trận Phân phối ZPD
- **Quản lý 4 bảng gốc (`board-1` → `board-4`) + Bảng Cầu nối (`bridge`):** Cho phép hiển thị lưới 4 bảng song song hoặc phóng to 1 bảng tiêu điểm (`focus_single`, `grid_4_zpd`, `qa_grading`).
- **Gộp / Tách cụm bảng linh hoạt (`BoardClusterControlBar`):** Giáo viên gộp nhiều bảng thành cụm (`cluster-1` → `cluster-4`), tách bảng ra khỏi cụm, lưu/nạp bộ Preset cụm bảng và nhận gợi ý phân cụm ZPD tự động.
- **Ma trận phân phối ZPD (`ZpdDistributionMatrix`):** Cấu hình quy tắc tự động theo từng nhóm học sinh (`independent` / `in_zpd` / `stuck`): chọn bảng đích, tầng bài tập, nấc giàn giáo tối thiểu, chế độ theo sát giáo viên hay độc lập và quyền vẽ bảng.
- **Tiêu điểm đồng bộ (`workspace:spotlight`):** Giáo viên ghim sự chú ý của học sinh vào đúng khối nội dung (`problem`, `graph`, `whiteboard`, `scaffold`, `bridge`), kèm khả năng thu phóng từng khối (`ZoomableClassroomBlock`) và cửa sổ nổi kéo thả (`DraggableFloatingSurface`).

### 2.2. Bảng trắng Cộng tác Realtime (`SharedWhiteboardCanvas`)
- **11 công cụ vẽ chuẩn toán học (`WhiteboardTool`):** Bút tự do (`pen`), bút thông minh (`smart_pen`), bút nhớ (`highlighter`), đường thẳng (`line`), mũi tên (`arrow`), hình chữ nhật (`rect`), hình tròn (`circle`), tam giác (`triangle`), góc (`angle`), sơ đồ tư duy (`mindmap`) và tẩy (`eraser`).
- **Đa trang & Hệ lưới toán học:** Mỗi bảng hỗ trợ nhiều trang (`pages[]`), chọn nền lưới (`dots`, `grid`, `axes`, `blank`), chèn ghi chú chữ/công thức LaTeX (`WhiteboardNote`), nút sơ đồ tư duy (`WhiteboardMindmapNode`), hoàn tác (`undo`) và xóa bảng (`clear`).
- **Chuẩn hóa tọa độ `0..1`:** Đảm bảo hiển thị đồng nhất trên mọi kích thước màn hình (máy tính, iPad, điện thoại).
- **Tích hợp ảnh nền / Google Drive (`googleDriveBoardService.ts`):** Chèn hình ảnh đề bài hoặc tài liệu bài giảng làm nền bảng trắng.

### 2.3. Đồ thị Tương tác & Kiểm chứng Đại số Tự động
- **Đồ thị hàm số tương tác (`Mafs`):** Đồng bộ tham số đồ thị trực tiếp giữa thầy và trò (`slopeParam`, `interceptParam`, `tangentX`) giúp minh họa hệ số góc, Parabol, tiếp tuyến và cầu nối kiến thức từ lớp 5 đến lớp 12.
- **Kiểm chứng biểu thức toán học (`@cortex-js/compute-engine`):** Tự động so sánh tương đương đại số giữa đáp án học sinh nhập vào và đáp án chuẩn, loại bỏ sai sót khi so sánh chuỗi thông thường.
- **Hiển thị công thức chuẩn (`MathFormula` / KaTeX):** Render sắc nét ký hiệu toán học và LaTeX.

### 2.4. Phòng Thí nghiệm Hình học Không gian 3D (`SpatialGeometry3DStudio`)
- **8 khối không gian chuẩn THPT:** Chóp có cạnh bên vuông góc đáy (`pyramid_perp`), chóp tứ giác đều (`pyramid_square`), tứ diện (`tetrahedron`), lăng trụ tam giác (`prism_tri`), hình lập phương (`cube`), hình nón (`cone`), hình trụ (`cylinder`) và mặt cầu (`sphere`).
- **Tương tác trực quan 3D (`SpatialGeometry3DCanvas`):** Xoay tự do hoặc bay tới góc nhìn chuẩn sách giáo khoa 3/4, bật chế độ X-Ray phân biệt nét liền/nét đứt, trải phẳng khối đa diện (`unfoldProgress`), dựng thiết diện theo tỷ lệ $k$, hiển thị đường cao và góc nhị diện / góc đường-mặt.
- **Chiếu từ 3D sang Bảng trắng 2D:** Xuất hình chiếu nét liền/nét đứt trực tiếp lên `SharedWhiteboardCanvas` để thầy giảng và học sinh chép bài.
- **Đồng bộ góc nhìn 3D Realtime (`geometry3d:sync`):** Đồng bộ góc xoay, mặt cắt và nhãn đỉnh giữa giáo viên và học sinh.
- **Phân tích đề bài tiếng Việt tự động (`POST /api/spatial-geometry/parse-problem`):** Trích xuất khối hình, kích thước cạnh/chiều cao, góc $30^\circ/45^\circ/60^\circ$, tỷ lệ thiết diện $k$ và tính sẵn công thức diện tích/thể tích bằng bộ parser toán học thuần.

### 2.5. Máy tính Cầm tay Chuẩn Bộ GD&ĐT & Đồng bộ Phím bấm (`MoetCalculatorWidget`)
- **Mô phỏng máy tính khoa học (kiểu Casio fx-580VN X):** Hỗ trợ kiểm tra chế độ góc `DEG`/`RAD`, nhật ký lịch sử bấm phím và chế độ khóa phòng thi.
- **Phản chiếu phím bấm Realtime (`calc:keystroke`):** Khi giáo viên bấm hướng dẫn kiểm chứng nghiệm trên máy tính, chuỗi phím bấm và kết quả hiển thị đồng bộ trên màn hình học sinh.

### 2.6. Hỏi đáp Đa phương thức & Hỗ trợ Đồng đẳng (`MultimodalQuestionHub`)
- **Học sinh gửi câu hỏi đa dạng:** Văn bản, ảnh chụp vở nháp (`imageDataUrl`), ảnh chụp bảng vẽ (`sketchSnapshotUrl`) và ghi âm giọng nói (`audioDataUrl`).
- **Cộng tác học sinh với nhau:** Upvote câu hỏi hay (`question:upvote`) và gửi gợi ý đồng đẳng (`question:peer_hint`).
- **Điều phối câu hỏi của Giáo viên:** Ghim câu hỏi để giải riêng (`private`), chiếu cho cả lớp (`class`) hoặc đưa lên Bảng Cầu nối (`bridge`), kèm đánh dấu đã đọc và chốt phản hồi (`question:resolve`).

### 2.7. Quản trị Micro, Giơ tay & Định tuyến Âm thanh 4 Khối
- **Chế độ Trật tự (`MicGovernanceState`):** Mặc định tắt tiếng học sinh (`masterMuteStudents`), quản lý hàng đợi giơ tay (`handRaiseQueue` / `hand:toggle`), cấp hoặc thu hồi micro từng học sinh.
- **Micro khẩn cấp (Emergency Mic):** Cho phép học sinh xin phát biểu nhanh tối đa 20 giây khi gặp nút thắt đột xuất, tự động trả mic và áp dụng thời gian hồi chiêu (`emergencyCooldownMinutes`).
- **Bộ định tuyến âm thanh theo cụm ZPD (`audio:route`):** Giáo viên chuyển vùng phát/nghe âm thanh giữa Toàn lớp (`all`), từng cụm khối (`cluster-1` → `cluster-4`) hoặc nhóm Cầu nối (`bridge`) để giảng riêng từng nhóm mà không làm nhiễu nhóm khác.

### 2.8. Học trực tuyến, Livestream Đa nền tảng & Lưu trữ Tự động (Cloudflare Stack)
- **3 Chế độ truyền tải Media (`LiveTransportMode`):**
  1. `cloudflare_sfu`: Kết nối **Cloudflare Realtime SFU** + **Managed TURN** (`cloudflareSfuClient.ts`, `LiveMeetStage.tsx`) cho lớp học đông người ổn định trên web.
  2. `google_meet_addon`: Nhúng trực tiếp trong Google Meet (`GoogleMeetAddonShell`, `GoogleMeetExamStage`).
  3. `p2p_cloudflare_stun`: Chế độ P2P kèm STUN/TURN dự phòng.
- **Giám sát sức khỏe luồng & Tự điều chỉnh chất lượng:** Đo RTT, packet loss, jitter, bitrate, FPS (`StreamHealthSnapshot`), tự động hạ/nâng mức chất lượng (`720p` / `480p` / `360p` / `audio_only`) và tự động kết nối lại.
- **Phát trực tiếp WHIP & Simulcast Đa nền tảng (`WhipLiveStudioModal`):**
  - Đẩy luồng trực tiếp từ trình duyệt vào **Cloudflare Stream Live Input (WHIP)** qua proxy máy chủ (không lộ khóa bí mật ra client).
  - Phân phối đồng thời (**Simulcast Outputs**) lên **YouTube Live, Facebook Live, TikTok Live và Custom RTMPS**.
  - **Bảo vệ quyền riêng tư học sinh (`hideStudentsEnforced`):** Bố cục phát công khai tự động ẩn camera/thông tin học sinh trong lớp.
- **Trang xem Live Công khai (`PublicLiveWatchPage`):** Phát HLS/Iframe từ Cloudflare Stream, hỗ trợ chat trực tiếp cho phụ huynh/khách, dẫn link YouTube/Facebook/Zalo OA và thu nhận đăng ký đánh giá ZPD (`liveLeads`).
- **Tự động lưu bản ghi VOD (`POST /api/cloudflare/stream/webhook`):** Xác thực chữ ký **HMAC-SHA256**, tự động ghi nhận video xem lại vào danh mục Recordings (D1 + R2) cho học sinh ôn bài.

### 2.9. Khép kín Chu trình Học tập: Bản đồ ZPD, Thi trực tuyến, Clip 9:16 & Bản tin Zalo
- **Bản đồ làm chủ ZPD (`ZpdMasteryRadarPanel`, `zpdMasteryService.ts`):** Theo dõi điểm làm chủ (0–100%) theo từng chuyên đề GDPT 2018, phân loại 3 vùng (`frustration` / `zpd_optimal` / `comfort`) và sinh **Phiếu bài tập ZPD 3 câu thích ứng**.
- **Phòng thi & Soạn đề (`MathExamAuthoringStudio`, `GoogleMeetExamStage`, `OnlineExamGradingModal`):** Chấm điểm tự động kết hợp kiểm tra nhật ký phím máy tính và cảnh báo rời tab, chờ giáo viên phê duyệt điểm cuối.
- **Cẩm nang ZPD Tương tác (`InteractiveZpdHandbook`):** Bôi đen bất kỳ thuật ngữ toán học/hệ thống nào để xem giải thích 3 nấc (Độc lập → ZPD → Làm chủ).
- **Hậu kỳ sau buổi học (`AiShortClipAndZaloDigestPanel`):**
  - Tự động tách 3 kịch bản **Video ngắn 9:16** (YouTube Shorts / TikTok / Reels) kèm công thức LaTeX, phụ đề theo mốc giây (xuất được `.srt`) và đường dẫn R2.
  - Dựng **Báo cáo Zalo 3 Tầng gửi Phụ huynh** sau buổi học 10 phút kèm trọng tâm bài học, lỗi hay gặp, lộ trình 15 phút tại nhà, link video Cloudflare R2 (0đ egress) và phiếu bài tập PDF.

### 2.10. Kiến trúc 100% Code Thuần (Deterministic-First) & Công tắc AI trong Backend
- **Mặc định vận hành 100% Code Thuần (`mode: 'deterministic_only'`):** Hệ thống chạy hoàn toàn bằng thuật toán toán học, parser hình học tọa độ, kho tri thức GDPT 2018 và bộ template cấu trúc trong `src/core/` (0 LLM SDK, 0 Node imports, phản hồi < 5ms, không cần `GEMINI_API_KEY`).
- **Bảng Công tắc Quản trị AI (`#backend` → Trung tâm Quản trị → `BackendAiPolicyPanel`):**
  - Công tắc tổng giữa **100% Code Thuần** và **Bật AI từng Module**.
  - 5 công tắc độc lập cho 5 module: `tutor`, `adaptiveWorksheet`, `spatial3d`, `handbook`, `liveClipsDigest`.
  - Khi Admin bật AI cho một module cụ thể (và máy chủ đã nạp `GEMINI_API_KEY` trong Secrets), hệ thống gọi tăng cường bằng **`gemini-4-hydrogen`**; luôn gắn nhãn nguồn xử lý minh bạch (`deterministic_core` hoặc `ai_enhanced`) và hỗ trợ tự động dự phòng về Code Thuần nếu AI quá tải.
  - Nút **Chạy kiểm thử 100% Code Thuần (`POST /api/admin/ai-policy/self-test`)** kiểm tra trực tiếp 5 động cơ kèm độ trễ (`ms`) thực tế.
  - Yêu cầu phân quyền **Admin/SuperAdmin (RBAC)** và ghi vết đầy đủ vào **Nhật ký Kiểm toán (`tks_audit_logs`)**.

---

## 3. Sơ đồ Kiến trúc Tổng thể

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                      FRONTEND SPA (React + TypeScript)                     │
│  ZpdMultiBoardClassroom                                                    │
│   ├── BoardClusterControlBar · ZpdDistributionMatrix · SharedWhiteboard    │
│   ├── Mafs Graph + ComputeEngine · SpatialGeometry3DStudio · MoetCalc      │
│   ├── LiveMeetStage (Cloudflare SFU/TURN) · WhipLiveStudioModal            │
│   ├── MultimodalQuestionHub · ParentObserverAndPrincipalPanel              │
│   └── Backend (#backend): EdgeGovernanceCenter (BackendAiPolicyPanel)      │
│                           CloudflareRealtimeStreamControlCenter            │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │ HTTP REST (/api/*) & WebSocket (/ws/zpd-whiteboard)
                                ▼
┌────────────────────────────────────────────────────────────────────────────┐
│        EDGE & BACKEND LAYER (Cloudflare Workers `src/worker.ts`            │
│                    & Express Dev Parity `server.ts`)                       │
│                                                                            │
│  ┌──────────────────────────────┐  ┌────────────────────────────────────┐  │
│  │ Realtime Room State          │  │ Clean Architecture Core `src/core/`│  │
│  │ • Durable Object `ZpdRoomDO` │  │ • Policy Gatekeeper (100% Code     │  │
│  │ • WS Sync: strokes, notes,   │  │   Thuần mặc định)                  │  │
│  │   clusters, audio:route,     │  │ • Math Tutor & ZPD Solver          │  │
│  │   sfu:tracks, hand:toggle,   │  │ • GDPT 2018 ZPD Worksheet Engine   │  │
│  │   geometry3d, calc:keystroke │  │ • Spatial 3D Regex/Coord Parser    │  │
│  └──────────────────────────────┘  │ • Handbook & Clip/Zalo Engine      │  │
│                                    │ • Optional AI Adapter (Gemini 4)   │  │
│  ┌──────────────────────────────┐  └────────────────────────────────────┘  │
│  │ Cloudflare Media & Storage   │                                          │
│  │ • D1 (State, RBAC, Policy,   │  • Realtime SFU & TURN Proxy             │
│  │   Mastery, Audit, Orders)    │  • Stream WHIP Proxy & Simulcast Outputs │
│  │ • KV (Hot Cache, Rate Limit) │  • Stream Auto-VOD HMAC Webhook          │
│  │ • R2 (Recordings, PDFs)      │                                          │
│  └──────────────────────────────┘                                          │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Danh mục API & Giao thức Realtime Chính

### 4.1. WebSocket Phòng học ZPD (`/ws/zpd-whiteboard?roomId=...`)
- **Phiên & Hiện diện:** `presence:identify`, `session:init`, `session:hydrate`, `presence:update`, `ws:ping`/`ws:pong`.
- **Bảng trắng & Cụm bảng:** `classroom:patch`, `distribution:update`, `distribution:replace_all`, `whiteboard:add_stroke`, `whiteboard:add_note`, `whiteboard:undo`, `whiteboard:clear`, `whiteboard:replace_board`, `workspace:spotlight`.
- **Học cụ chuyên sâu:** `geometry3d:sync` / `geometry3d:synced`, `calc:keystroke`.
- **Hỏi đáp & Điều hành lớp:** `question:submit`, `question:route`, `question:resolve`, `question:upvote`, `question:peer_hint`, `principal:whisper`, `enrollment:submit`, `enrollment:approve`, `report:update`.
- **Âm thanh, Mic & Media SFU:** `broadcast:update`, `audio:route` / `audio:routed`, `hand:toggle` / `hand:updated`, `sfu:track_announce` / `sfu:track_remove` / `sfu:tracks_updated`, `mic:teacher_*`, `mic:student_*`, `webrtc:signal`.

### 4.2. REST API Học thuật, Media & Quản trị
- **Học thuật (100% Code Thuần mặc định, bật AI từng mục trong Backend):**
  - `POST /api/tutor` — Gia sư Toán ZPD 3 bước.
  - `POST /api/ai/adaptive-worksheet` — Sinh phiếu bài tập ZPD 3 tầng GDPT 2018.
  - `POST /api/spatial-geometry/parse-problem` — Phân tích đề bài Hình học 3D.
  - `POST /api/handbook/explain-term` — Giải thích thuật ngữ Sổ tay 3 nấc.
  - `POST /api/live-suite/clips/generate` — Sinh 3 kịch bản Video ngắn 9:16.
  - `POST /api/live-suite/zalo-digest/generate` — Dựng bản tin Zalo Phụ huynh.
  - `GET / POST /api/zpd/mastery` — Lưu & đọc đồ thị làm chủ ZPD theo học sinh.
  - `GET /api/zpd/rooms/:roomId/snapshot` — Lấy bản chụp trạng thái phòng học từ Durable Object.
- **Cloudflare Realtime SFU, TURN & Stream Live:**
  - `GET /api/cloudflare/media/config`, `PUT /api/cloudflare/media/settings`
  - `POST /api/cloudflare/turn/credentials`
  - `POST /api/cloudflare/sfu/session`, `POST /api/cloudflare/sfu/tracks`
  - `POST /api/live-suite/whip/proxy`, `POST /api/cloudflare/stream/live-input`
  - `GET / POST / PATCH / DELETE /api/cloudflare/stream/outputs`
  - `POST /api/cloudflare/stream/webhook` (HMAC-SHA256 Auto-VOD)
  - `GET /api/live-suite/state`, `GET / POST /api/live-suite/watch/chat`, `POST /api/live-suite/watch/leads`
- **Quản trị Hệ thống & Chính sách AI (`#backend`, RBAC Admin):**
  - `GET / PUT /api/admin/ai-policy`
  - `POST /api/admin/ai-policy/self-test`
  - `GET / PUT /api/admin/rbac`, `GET /api/admin/audit-logs`, `GET /api/admin/cron-logs`

---

## 5. Bản đồ Tệp Mã nguồn Trọng yếu (Cho Gemini Tra cứu Nhanh)

| Nhóm chức năng | Đường dẫn tệp chính |
|---|---|
| **Khung Lớp học ZPD chính** | `src/components/ZpdMultiBoardClassroom.tsx`, `src/types/zpdWhiteboard.ts`, `src/services/zpdRealtimeService.ts` |
| **Bảng trắng & Phân phối ZPD** | `src/components/SharedWhiteboardCanvas.tsx`, `src/components/ZpdDistributionMatrix.tsx`, `src/components/BoardClusterControlBar.tsx` |
| **Hình học 3D & Máy tính Bộ GD** | `src/components/SpatialGeometry3DStudio.tsx`, `src/components/SpatialGeometry3DCanvas.tsx`, `src/components/MoetCalculatorWidget.tsx` |
| **Realtime SFU, WHIP & Live Watch** | `src/services/cloudflareSfuClient.ts`, `src/components/LiveMeetStage.tsx`, `src/components/WhipLiveStudioModal.tsx`, `src/components/PublicLiveWatchPage.tsx` |
| **Hỏi đáp, Phụ huynh, Hiệu trưởng** | `src/components/MultimodalQuestionHub.tsx`, `src/components/ParentObserverAndPrincipalPanel.tsx`, `src/components/PrincipalLiveObservationBar.tsx` |
| **Hậu kỳ Clip 9:16, Zalo & ZPD Radar** | `src/components/AiShortClipAndZaloDigestPanel.tsx`, `src/components/ZpdMasteryRadarPanel.tsx`, `src/components/InteractiveZpdHandbook.tsx` |
| **Lõi Clean Architecture 100% Code Thuần** | `src/core/policy/aiGovernancePolicy.ts`, `src/core/services/classroomIntelligenceOrchestrator.ts`, `src/core/domain/mathTutorEngine.ts`, `src/core/domain/zpdWorksheetEngine.ts`, `src/core/domain/spatialGeometryParser.ts`, `src/core/domain/handbookAndDigestEngine.ts` |
| **Backend & Cloudflare Edge** | `src/worker.ts`, `src/worker/zpdRoomDO.ts`, `src/worker/cloudflareMedia.ts`, `src/worker/edgeAuth.ts`, `server.ts`, `server/fullstackRoutes.ts`, `server/liveSuiteBridge.ts`, `server/aiPolicyStore.ts` |
| **Bảng điều khiển Quản trị (`#backend`)** | `src/components/BackendAiPolicyPanel.tsx`, `src/components/EdgeGovernanceCenter.tsx`, `src/components/CloudflareRealtimeStreamControlCenter.tsx`, `src/components/CloudflareEdgeAndMeetPanel.tsx` |
