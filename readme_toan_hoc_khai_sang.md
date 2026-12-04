# Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)

> **Tài liệu quét trực tiếp từ mã nguồn thực tế** (không suy diễn tính năng chưa triển khai).

---

# 1. Tổng quan & Mục tiêu Dự án

- **Tên dự án:** Toán Học Khai Sáng (`toankhaisang.app` / Worker `toankhaisang-edge`).
- **Mục tiêu cốt lõi:** Nền tảng giáo dục Toán tư duy lớp 4–12 tích hợp vận hành trung tâm toàn diện theo phương pháp **Vùng Phát Triển Gần (ZPD — Trợ lực & Hạ trợ lực)**:
  - **Lớp học Đa bảng ZPD thời gian thực (4 bảng song song, tối đa 60 HS/phòng):** Bảng trắng vẽ nét chuẩn hóa tọa độ `0..1`, Hình học Không gian 3D tương tác, Máy tính GD&ĐT (Casio/Vinacal/Flexio), Radar phân tầng ZPD (Đỏ/Xanh lá/Xanh dương/Offline), Bài toán Song sinh kiểm chứng tự chủ (`TL0`), định tuyến âm thanh theo cụm bảng, và chế độ Sân khấu Sạch (`Clean Stage`) hỗ trợ Livestream đa nền tảng & nhúng Google Meet Add-on.
  - **Học liệu, Soạn đề & Đánh giá:** Trình soạn thảo Đề thi chuẩn Bộ GD&ĐT (`#exam-studio`) xuất PDF/Word `.doc`, lưu mẫu trang in cá nhân hóa (miễn phí & Pro), chèn minh họa 2D/3D/hình vẽ, giao bài thi trực tuyến & chấm điểm, Thư viện số, Kho Video bài giảng, Sổ tay ZPD tương tác và Gia sư Toán 3 nấc vận hành mặc định **100% Code Thuần** (`deterministic_only`), bật AI có chọn lọc từng module trong trang quản trị.
  - **Quản trị Vận hành & ERP Nội bộ (`/admin`):** Quản trị CMS & giao diện Frontend, Tuyển sinh/Booking, Nhân sự/Lớp/Lịch học, POS đa sản phẩm (Khóa học, Học liệu, Máy tính, Gói GV Pro), Sổ quỹ & ước tính thuế (Doanh nghiệp VAT/CIT & Hộ kinh doanh TT40), Chiến dịch khuyến mãi/Affiliate, Nhật ký công việc giáo viên, Phân quyền RBAC 5 vai trò & Giám sát hạ tầng Cloudflare.
- **Đối tượng người dùng chính:**
  - **Học sinh (Lớp 4–12):** Làm bài kiểm tra tư duy, tham gia lớp học ZPD 4 bảng, dùng Gia sư Toán/3D/Máy tính GD&ĐT, làm đề online, tra cứu thư viện & video.
  - **Phụ huynh:** Đăng ký đánh giá đầu vào, theo dõi lộ trình học tập, nhận bản tin Zalo/email, quan sát lớp học ở chế độ im lặng (không hiển thị trạng thái tới học sinh).
  - **Giáo viên / Mentor:** Điều phối lớp học 4 bảng, theo dõi Radar ZPD, định tuyến âm thanh/mic, soạn & giao đề thi, chấm duyệt bài, quản lý giáo án & nhật ký công việc ngày.
  - **Hiệu trưởng / Quản lý chuyên môn (`principal`):** Dự giờ trực tuyến, gửi ghi chú thì thầm riêng tư (`principal:whisper`) tới giáo viên, ghi nhận đánh giá tiết học.
  - **Quản trị viên (`admin` / `superadmin`):** Quản trị cổng `/admin` (CMS, giao diện Frontend, ERP/POS, phân quyền RBAC, công tắc chính sách AI, nạp/xoá dữ liệu mẫu, đồng bộ hạ tầng Cloudflare).
- **Môi trường triển khai:**
  - **Production Edge:** Cloudflare Workers (`toankhaisang-edge`, tên miền chính thức `https://toankhaisang.app`, CDN media `https://media.toankhaisang.app`), phục vụ SPA tĩnh qua `ASSETS` binding kết hợp D1 (APAC), KV, R2 và Durable Objects.
  - **Dev / Preview:** Node.js + Express (`server.ts`, cổng `3000`) chạy Vite middleware ở môi trường dev và bản build `dist/` ở môi trường prod; hỗ trợ chạy giả lập Edge local bằng `npx wrangler dev`.

---

# 2. Tech Stack & Hạ tầng (Infrastructure)

## 2.1. Frontend & Backend Framework
- **Frontend:**
  - `react` `^19.0.1`, `react-dom` `^19.0.1`, `typescript` `^7.0.2`
  - Build & PWA: `vite` `^8.3.0`, `@vitejs/plugin-react` `^6.1.1`, `vite-plugin-pwa` `^2.0.0` (Workbox offline cache cho `/api/cms`, `/api/library`, `/api/files/*`, Google Fonts)
  - Styling & Animation: `tailwindcss` `^4.3.3`, `@tailwindcss/vite` `^4.3.3`, `motion` `^12.23.24`, `lucide-react` `^0.546.0`
  - Toán học, Đồ thị, 3D & Tài liệu: `katex` `^0.19.1`, `@cortex-js/compute-engine` `^0.201.1`, `mafs` `^0.21.0`, `three` `^0.187.0`, `recharts` `^3.11.1`, `pdfjs-dist` `^6.5.438`
  - State & Data Fetching: `useSyncExternalStore` tự viết tách lát cắt (`src/stores/zpdClassroomSlices.ts`), `@tanstack/react-query` `^5.108.4`
  - Auth & Realtime DB phụ trợ: `firebase` `^13.4.0` (Google Sign-In + Cloud Firestore)
  - Tích hợp Meet: `@googleworkspace/meet-addons` `^1.2.0`
- **Backend (Kiến trúc song song Edge + Local Express):**
  - **Cloudflare Edge Production (`src/worker.ts` + `src/worker/honoApp.ts` + `src/worker/edgeErpRoutes.ts`):** `hono` `^4.13.23` chạy trên Cloudflare Workers (`compatibility_date: 2026-12-01`, cờ `nodejs_compat`), Durable Object `ZpdRoomDO` (WebSocket Hibernation API). Tích hợp sẵn tập lệnh vận hành Cloudflare trong `package.json`: `cf:dev`, `cf:migrate:remote`, `cf:deploy`, `cf:check` (kiểm chứng bundle `workerd` không rò rỉ Node.js built-ins).
  - **Local / AI Studio Runtime (`server.ts` + `server/*.ts`):** `express` `^4.21.2`, `ws` `^8.23.0`, `tsx` `^4.21.0`, `dotenv` `^17.2.3`.
  - **Edge AI Agent Bridge (`src/services/agent/*`) & AI Adapter tùy chọn:** Gọi trực tiếp Gemini REST API (`gemini-2.5-flash`) bằng Web-Standard `fetch` + `AbortController` Timeout Guard (`3000ms`) + SSE `TransformStream`, đi qua công tắc RBAC (`aiGovernancePolicy.ts`) và tự động lùi về lõi Code Thuần khi AI tắt/lỗi/timeout; `@google/genai` `^3.6.1` chỉ dùng tùy chọn ở tầng Express cục bộ.

## 2.2. Hạ tầng Cloudflare & Bindings (`wrangler.jsonc`)
| Dịch vụ | Binding / Cấu hình | Định danh thực tế trong `wrangler.jsonc` | Vai trò |
| :--- | :--- | :--- | :--- |
| **Workers + Static Assets** | `ASSETS` (`./dist`) | `toankhaisang-edge` (`main: src/worker.ts`, `not_found_handling: single-page-application`, `placement.mode: smart`, `observability.enabled: true`) | Phục vụ SPA React và định tuyến đồng bộ 100% `/api/*`, `/ws/zpd-whiteboard` |
| **Cloudflare D1 (SQLite Edge)** | `DB` (`migrations_dir: cloudflare`) | `toan-hoc-khai-sang-85f075-0262645-db` (vùng `apac`) | Lưu trữ quan hệ & JSON collections (**19 nhóm bảng** đồng bộ giữa `schema.sql`, `cloudflare/d1-schema.sql` & migrations `0002`–`0005`) |
| **Cloudflare Workers KV** | `KV` | `toan-hoc-khai-sang-85f075-0262645-kv` (TTL mặc định `300s`) | Hot-cache API đọc nhanh, cache JWKS Google (`3600s`), rate-limit theo IP (`rl:*` gồm cả `/api/agent/execute`), cache phản hồi AI theo khóa SHA-256 (`ai:agent:v1:*`) |
| **Cloudflare R2** | `R2` | `toan-hoc-khai-sang-85f075-0262645-r2` (`https://media.toankhaisang.app`) | Lưu & phát tệp (`/api/upload`, `/api/files/*`) hỗ trợ chuẩn **HTTP `Range` (`206 Partial Content`)**, **`ETag` / `If-None-Match` (`304 Not Modified`)**, **`HEAD`**; lưu checkpoint bảng trắng `zpd-checkpoints/*` & artifact AI lớn `agent-artifacts/*` |
| **Durable Objects** | `ZPD_ROOM` (`new_sqlite_classes: ZpdRoomDO`) | Class `ZpdRoomDO` (`src/worker/zpdRoomDO.ts`) | Trạng thái nóng realtime lớp 4 bảng, WebSocket Hibernation, Radar ZPD, phòng học |
| **Cron Triggers** | `triggers.crons` | `*/10 * * * *` và `0 12 * * SUN` | Nhắc lịch học T-10m, dọn bản ghi `ai_usage_logs` quá 30 ngày, hâm nóng `cache:collection:cms_config` trên KV & tổng hợp báo cáo ZPD Chủ nhật hàng tuần |
| **Cloudflare Calls SFU / TURN / RealtimeKit** | Vars + Secrets | `CLOUDFLARE_CALLS_APP_ID`, `CLOUDFLARE_REALTIMEKIT_APP_ID` | Truyền âm thanh/video lớp học đa bảng & sinh ICE/TURN vượt NAT |
| **Cloudflare Stream Live** | Vars + Secrets | `toan-khai-sang-live` (`CLOUDFLARE_STREAM_LIVE_INPUT_UID`) | Nhận luồng WebRTC WHIP, phát đa kênh RTMP (YouTube/Facebook/TikTok), nhận webhook Auto-VOD (HMAC-SHA256) |
| **Cloudflare Turnstile** | Secret `TURNSTILE_SECRET_KEY` | Endpoint `challenges.cloudflare.com/turnstile/v0/siteverify` | Xác minh chống spam tùy chọn trên form booking công khai |

> **Lưu ý thực tế:** Dự án hiện **không** dùng Cloudflare Queues hay Cloudflare Pages (triển khai trực tiếp qua Workers + Static Assets).

## 2.3. Dịch vụ & API bên thứ ba
- **Firebase Auth & Cloud Firestore:** Đăng nhập Google (`signInWithPopup`), phát hành Firebase ID Token RS256 xác thực qua Google JWKS/X.509 (`securetoken@system.gserviceaccount.com`), và lưu các collection vận hành trên Firestore (`firestore.rules`).
- **Google Gemini API (`@google/genai` & REST `generativelanguage.googleapis.com`):** Gia sư Toán, sinh phiếu ZPD, phân tích 3D, giải thích sổ tay, cắt kịch bản clip/bản tin Zalo, tạo đề thi AI, nhận diện chữ viết tay sang LaTeX, SEO/kiểm duyệt video, tạo đặc tả đề xuất nâng cấp.
- **Google Drive API & Google Picker (`src/services/googleDriveBoardService.ts`):** Chọn file, xuất PDF/ảnh thumbnail Google Drive để đưa lên bảng trắng hoặc đề thi.
- **Google Meet Add-ons SDK (`@googleworkspace/meet-addons`):** Nhúng không gian lớp học ZPD & phòng thi vào Google Meet (`GET /api/integrations/google-meet/manifest.json`).
- **Google Forms -> Google Sheets:** Đẩy tự động đơn đăng ký học thử sang endpoint `docs.google.com/forms/d/.../formResponse` theo cấu hình trường `entry.*`.
- **Resend Email API (`api.resend.com/emails`):** Gửi email cảnh báo P1, nhắc lịch học trước 10 phút và báo cáo duyệt video YouTube.
- **YouTube Studio / Data API v3 (Metadata & Cấu hình):** Quản trị metadata SEO, trạng thái duyệt video và đường dẫn xuất bản kênh YouTube.
- **Thanh toán Việt Nam & Webhook VietQR:** Hỗ trợ quy trình 5 phương thức trong POS (`vietqr`, `vnpay`, `momo`, `zalopay`, `cash_cod`) kèm webhook đối soát tự động `POST /api/webhooks/vietqr` xác thực chữ ký **HMAC-SHA256** (tương thích SePay/PayOS/Casso). *Chưa tích hợp SDK thanh toán trực tiếp tới API VNPay/MoMo/ZaloPay hoặc KiotViet.*

---

# 3. Kiến trúc & Cấu trúc Thư mục (Codebase Map)

## 3.1. Cây thư mục chính (tối đa 3 cấp)
```text
.
├── src/                        # Mã nguồn Frontend React + Lõi Code Thuần + Cloudflare Worker
│   ├── core/                   # Lõi 100% TypeScript thuần (0 LLM SDK, 0 React/DOM, 0 Node built-ins)
│   │   ├── contracts/          # Schema & bộ kiểm định giao thức WebSocket (wsProtocol.ts)
│   │   ├── domain/             # Động cơ toán/ZPD thuần: giải toán, sinh phiếu, 3D parser, Radar, Twin, Sanitizer
│   │   ├── policy/             # Chính sách quản trị AI & công tắc từng module (aiGovernancePolicy.ts)
│   │   └── services/           # Bộ điều phối Deterministic-First + fallback AI (classroomIntelligenceOrchestrator.ts)
│   ├── worker/                 # Module Edge Cloudflare Workers (Pure Web Standard, 0 Node built-ins)
│   │   ├── honoApp.ts          # Router Hono v2 cho ZPD v2.0, Simulcast, Exam Print, AI Agent Bridge, ERP Edge
│   │   ├── edgeErpRoutes.ts    # Full Edge D1/KV parity cho verify-admin, health-deep, Meet manifest, ERP/POS/Tax & Seed/Clear
│   │   ├── edgeAuth.ts         # Xác thực Firebase JWT (JWKS), ADMIN_TOKEN, RBAC 5 vai trò, Rate-limit KV, Turnstile, HMAC
│   │   ├── zpdRoomDO.ts        # Durable Object phòng học 4 bảng (WebSocket Hibernation, Radar, Checkpoint)
│   │   └── cloudflareMedia.ts  # Proxy TURN, Calls SFU, Stream Live WHIP/Outputs, kiểm tra Webhook Stream
│   ├── worker.ts               # Entrypoint Cloudflare Worker (fetch + scheduled cron + D1/KV/R2 Range/ETag handlers)
│   ├── components/             # ~75 React UI components (Classroom, ERP/CMS Admin, Exam Studio, 3D, Store, Live)
│   ├── services/               # Client API services, interceptor authFetch.ts & Edge AI Agent Bridge
│   │   └── agent/              # Edge AI Agent Bridge (sanitizer, schemas, fallback, tools, telemetry, agentClient, index)
│   ├── stores/                 # External store tách lát cắt chống re-render chéo (zpdClassroomSlices.ts)
│   ├── hooks/                  # Custom hooks (useOnlineStatus, usePWAInstall)
│   ├── types/                  # Khai báo TypeScript theo từng miền nghiệp vụ (app, erpPosSystem, zpdWhiteboard...)
│   ├── utils/                  # Tiện ích thuần (xuất PDF/Word/CSV, QR SVG, Casio engine, toán 3D, lazy retry)
│   ├── data/                   # Dữ liệu khởi tạo chuẩn (content, handbookCatalog, interactiveMathScripts, zpdClassroomData)
│   └── assets/images/          # Ảnh tĩnh sản phẩm máy tính & minh họa giáo dục
├── server/                     # Các module phụ trợ cho Node/Express local runtime
│   ├── securityGuard.ts        # Xác thực Firebase X.509, RBAC middleware, rate limiter, chống prompt-injection, atomic write
│   ├── fullstackRoutes.ts      # Route đồng bộ Layer 1–6 (RBAC, Audit, AI Policy, Agent Bridge, VietQR webhook, ZPD Mastery, Media)
│   ├── cloudflareBridge.ts     # Kết nối thử nghiệm/đồng bộ D1, KV, R2, SFU, TURN từ Express
│   ├── liveSuiteBridge.ts      # Quản lý trạng thái Live Watch, WHIP proxy, Clip/Zalo digest, chấm thi Meet
│   └── aiPolicyStore.ts        # Lưu trữ local chính sách công tắc AI
├── server.ts                   # Máy chủ Express + WebSocket + Vite dev server (cổng 3000)
├── cloudflare/                 # Migration D1 được khai báo trong wrangler.jsonc (0002–0005, d1-schema.sql, r2-cors)
├── migrations/                 # Bản sao migration SQL append-only (0002–0005)
├── public/                     # PWA icons, tài sản công khai
├── docs/                       # Tài liệu vận hành Cloudflare local & kiến trúc AI Agent Edge (AI_AGENT_EDGE_ARCHITECTURE.md)
├── schema.sql                  # Schema D1 tổng hợp idempotent (19 nhóm bảng, đồng bộ với cloudflare/d1-schema.sql)
├── firestore.rules             # Quy tắc bảo mật Firestore (default-deny, kiểm tra schema từng trường)
├── wrangler.jsonc              # Cấu hình Cloudflare Workers, D1, KV, R2, Durable Objects, Cron
└── vite.config.ts              # Cấu hình Vite + Tailwind v4 + VitePWA Workbox
```

## 3.2. Danh sách API Routes & Endpoints quan trọng

> **Ghi chú kiến trúc song song:** Các nhóm có ký hiệu `[Edge]` chạy trên Cloudflare Worker (`src/worker.ts` / `src/worker/honoApp.ts`); ký hiệu `[Express]` chạy trên `server.ts` / `server/fullstackRoutes.ts`.

### A. Hệ thống, Xác thực, RBAC & Quản trị AI
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health`, `/api/system/health-deep` | `[Edge + Express]` | Kiểm tra sức khỏe dịch vụ, đo độ trễ D1 `SELECT 1`, số bảng/telemetry, trạng thái bindings KV/R2/DO/ASSETS & `cf.colo` |
| `GET` | `/api/me` | `[Edge + Express]` | Trả thông tin người dùng & vai trò RBAC hiện tại |
| `GET` | `/api/auth/verify-admin` | `[Edge + Express]` | Xác minh tài khoản Google Quản trị viên (`Firebase JWT` / `ADMIN_TOKEN`) cho cổng `/admin` |
| `GET/POST/PUT` | `/api/admin/rbac` | `[Edge + Express]` | Danh sách & gán vai trò RBAC 5 cấp (Admin only) |
| `GET` | `/api/admin/audit-logs`, `/api/admin/cron-logs` | `[Edge + Express]` | Tra cứu nhật ký kiểm toán bất biến & lịch sử chạy Cron |
| `GET/PUT` | `/api/admin/ai-policy` | `[Edge + Express]` | Đọc/cập nhật chế độ `deterministic_only` / `selective_ai` và công tắc 5 module AI |
| `POST` | `/api/admin/ai-policy/self-test` | `[Edge + Express]` | Chạy bộ kiểm thử tự động xác nhận lõi Code Thuần `< 5ms` |
| `POST/GET` | `/api/agent/execute`, `/api/agent/telemetry`, `/api/agent/self-test` | `[Edge + Express]` | Cầu nối **Edge AI Agent** (JSON + SSE `TransformStream`), telemetry D1 `ai_usage_logs` & kiểm thử fallback Code Thuần |
| `GET/POST` | `/api/system/seed-summary`, `/api/system/seed-all`, `/api/system/clear-sample-data` | `[Edge + Express]` | Xem tóm tắt, nạp đầy đủ dữ liệu mẫu FE+BE hoặc xoá dữ liệu mẫu trên D1/KV (tuyệt đối giữ nguyên `cms_config` Frontend) |

### B. CMS Frontend, Tuyển sinh, Học vụ, Thư viện & Video
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET/PUT/POST` | `/api/cms`, `/api/cms/reset` | `[Edge + Express]` | Đọc/cập nhật nội dung trang chủ, liên hệ, giao diện (màu, logo, ẩn/hiện section) |
| `GET/PUT` | `/api/academy` | `[Edge + Express]` | Quản lý danh sách giáo viên, học sinh, phụ huynh, nhóm học & lịch học |
| `POST/GET` | `/api/academy/quick-join`, `/api/academy/reminders/check`, `/api/academy/schedules/:scheduleId/ics` | `[Express]` | Vào lớp nhanh theo email, gửi email nhắc lịch T-10m, tải lịch `.ics` |
| `POST/GET` | `/api/booking`, `/api/bookings`, `/api/leads/summary` | `[Edge + Express]` | Nhận đơn đăng ký học thử (có Turnstile/rate-limit) & đồng bộ Google Form |
| `GET/PUT/POST` | `/api/integrations/google-form`, `/api/integrations/google-form/test` | `[Express]` | Cấu hình & kiểm thử bắn dữ liệu sang Google Form -> Google Sheets |
| `GET` | `/api/integrations/google-meet/manifest.json` | `[Edge + Express]` | Trả manifest chuẩn `@googleworkspace/meet-addons` cho Google Meet |
| `GET/POST/PUT/DELETE` | `/api/library`, `/api/library/resources(/:id)`, `/api/library/folders(/:id)` | `[Edge + Express]` | CRUD tài liệu & thư mục học tập (chia sẻ trung tâm & cá nhân) |
| `POST/GET/HEAD/DELETE` | `/api/upload`, `/api/files`, `/api/files/:key` | `[Edge]` | Tải tệp lên Cloudflare R2 (tối đa 25MB), liệt kê & phát tệp hỗ trợ `Range 206` + `ETag 304` |
| `GET/POST/PUT/DELETE` | `/api/recordings(/:id)`, `/api/recordings/config`, `/api/recordings/ai-seo`, `/api/recordings/ai-moderate` | `[Edge + Express]` | Quản lý kho video buổi học, SEO/kiểm duyệt AI & gửi email duyệt |

### C. Lớp học ZPD Realtime, Gia sư Code Thuần/AI & Sân khấu Sạch
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `WS` | `/ws/zpd-whiteboard?roomId=...` | `[Edge DO + Express WS]` | Giao thức realtime 4 bảng: nét vẽ batch, Radar ZPD, Twin Problem, 3D sync, mic/audio route, `principal:whisper`, laser cursor |
| `GET` | `/api/zpd/edge-info`, `/api/zpd/rooms/:roomId/snapshot`, `/api/zpd/stage-snapshot` | `[Edge + Express]` | Thông tin Edge Hono, snapshot phòng học & snapshot Sân khấu Sạch (0 PII) |
| `POST/GET` | `/api/zpd/events`, `/api/zpd/skill-mastery`, `/api/zpd/mastery` | `[Edge + Express]` | Ghi nhận sự kiện sư phạm ZPD v2.0 & đồ thị làm chủ 3 trạng thái (`LOCKED` / `ASSISTED_YELLOW` / `MASTERED_BLUE`) |
| `POST` | `/api/tutor`, `/api/ai/adaptive-worksheet`, `/api/spatial-geometry/parse-problem`, `/api/handbook/explain-term` | `[Edge + Express]` | 4 cổng học thuật chạy lõi Code Thuần mặc định + AI tùy chọn theo chính sách |
| `POST` | `/api/diagnostic`, `/api/zpd/handwriting-to-latex`, `/api/calculator/diagnose-keylog`, `/api/zpd/analyze-session`, `/api/zpd/suggest-clusters`, `/api/explanations/tier1|tier3` | `[Express]` | Đánh giá đầu vào, OCR chữ viết tay sang LaTeX (6MB), chẩn đoán bấm máy Casio, phân tích tiết dạy, giải thích 3 tầng |
| `GET/POST/DELETE` | `/api/zpd/simulcast-channels(/:id)`, `/api/zpd/simulcast-channels/toggle-group` | `[Edge + Express]` | Quản lý kênh phát song song theo nhóm (GV cá nhân vs Trung tâm) |

### D. Trình Soạn Đề Thi (`#exam-studio`) & Chấm thi Online
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET/POST` | `/api/exam-studio/templates`, `/api/exam-studio/assignments` | `[Edge + Express]` | Lưu đề thi mẫu chuẩn Bộ GD&ĐT & giao bài thi trực tuyến |
| `GET/POST/DELETE` | `/api/exam-studio/print-templates(/:id)` | `[Edge + Express]` | Quản lý mẫu trang in cá nhân hóa A4/A5 (giới hạn gói Thường vs Pro) |
| `POST/PUT` | `/api/exam-studio/submissions`, `/api/exam-studio/submissions/:id/approve` | `[Edge + Express]` | Học sinh nộp bài thi & giáo viên duyệt/chấm bài |
| `GET/POST` | `/api/exam-studio/agent-state`, `/api/exam-studio/ai-generate-exam`, `/api/exam-studio/agent-request-upgrade`, `/api/exam-studio/agent-approve` | `[Express]` | Quản lý hạn mức AI soạn đề của giáo viên & sinh/trộn đề biến thể |

### E. ERP POS, Thương mại, Kế toán Thuế & Cloudflare Media
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/erp/bootstrap` | `[Edge + Express]` | Tải toàn bộ dữ liệu ERP + động cơ tính thuế Việt Nam (VAT/CIT/TT40) từ D1 (tự dự phòng trạng thái sạch chống 500, che PII nếu chưa là Staff/Admin) |
| `POST/PUT/PATCH` | `/api/erp/pos/orders(/:id)`, `/api/erp/catalog(/:id)`, `/api/erp/cashbook`, `/api/erp/campaigns(/:id)`, `/api/erp/affiliates/*`, `/api/erp/teacher-work/*`, `/api/erp/notifications/read` | `[Edge + Express]` | Toàn bộ nghiệp vụ POS (ghi kép `erp_bootstrap` + `tks_orders` cho VietQR), tồn kho, thu chi sổ quỹ, chiến dịch, hoa hồng affiliate, giáo án/nhật ký GV trên D1 |
| `POST/GET` | `/api/orders/checkout`, `/api/orders`, `/api/webhooks/vietqr` | `[Edge + Express]` | Tạo đơn hàng chuẩn hóa & đối soát tự động webhook VietQR (HMAC-SHA256, chống trùng `external_tx_id`) |
| `GET/POST/PUT/PATCH/DELETE` | `/api/cloudflare/media/config`, `/api/cloudflare/media/settings`, `/api/cloudflare/turn/credentials`, `/api/cloudflare/sfu/*`, `/api/cloudflare/stream/outputs(/:uid)`, `/api/cloudflare/stream/webhook` | `[Edge + Express]` | Cấu hình Cloudflare Realtime SFU/TURN, quản lý đầu ra Stream Simulcast & nhận webhook Auto-VOD (HMAC-SHA256) |
| `GET/POST/PUT` | `/api/live-suite/state`, `/api/live-suite/session`, `/api/live-suite/whip/proxy`, `/api/live-suite/watch/chat`, `/api/live-suite/watch/leads`, `/api/live-suite/clips/generate`, `/api/live-suite/zalo-digest/generate` | `[Edge + Express]` | Vận hành phiên livestream công khai, proxy SDP WHIP, chat trực tiếp, thu lead, tạo clip 9:16 & bản tin Zalo |
| `GET/POST/PATCH` | `/api/upgrade-proposals(/:id/*)`, `/api/platform/config`, `/api/principal/*`, `/api/parent/*` | `[Edge / Express]` | Đề xuất nâng cấp có SLA, cấu hình quản trị nền tảng, radar hiệu trưởng, thông báo phụ huynh |

---

# 4. Mô hình Dữ liệu & Lưu trữ (Data Schema)

## 4.1. Cơ sở dữ liệu Cloudflare D1 (`schema.sql`, `cloudflare/d1-schema.sql` & `0002..0005`)
D1 sử dụng SQLite tại vùng APAC với **19 nhóm bảng** đồng bộ tuyệt đối với các truy vấn SQL trong `src/worker.ts` & `src/worker/edgeErpRoutes.ts` (dùng `CREATE TABLE IF NOT EXISTS`, chiến lược migration chỉ mở rộng):

1. **Nhóm Collection, Telemetry AI & Hạ tầng Edge:**
   - `tks_d1_collections` (`collection_key` PK, `domain_tier`, `category`, `payload_json`, `record_count`, `size_bytes`, `sha256_hash`, `is_public_kv_safe`, `updated_at`): Lưu JSON các miền cấu hình lớn (`cms_config`, `academy_state`, `erp_bootstrap`, `platform_config`, `commerce_store`, `live_suite_state`, `ai_governance_policy`...).
   - `tks_kv_cache_index` (`kv_key` PK, `source_collection`, `ttl_seconds`, `is_public_safe`, `last_warmed_at`).
   - `tks_r2_media_objects` (`object_key` PK, `bucket_name`, `source_collection`, `original_name`, `content_type`, `size_bytes`, `public_url`, `sha256_hash`).
   - `tks_migration_runs`, `tks_scheduled_jobs_log` (`detail_json`): Nhật ký đồng bộ dữ liệu & lịch sử thực thi Cron.
   - `ai_usage_logs` (`id` PK, `request_id`, `role`, `task_type`, `provider`, `model`, `prompt_hash`, `cache_hit`, `fallback_used`, `latency_ms`, `tokens_in`, `tokens_out`, `status`, `r2_artifact_key`, `error_code`, `created_at` — tự động dọn bản ghi > 30 ngày qua Cron).
2. **Nhóm Học liệu, Tuyển sinh, Video & Đề thi:**
   - `tks_library_folders` (`id` PK, `parent_id` tham chiếu phân cấp, `grade`, `sort_order`) $\leftarrow$ 1:N $\rightarrow$ `tks_library_resources` (`id` PK, `folder_id`, `r2_object_key`, `file_url`, `payload_json`, `is_published`).
   - `tks_bookings` (`id` PK, `ticket_code`, `student_name`, `phone`, `grade`, `package_name`, `status`).
   - `tks_recordings` (`id` PK, `title`, `video_url`, `r2_object_key`, `status`, `payload_json`).
   - `tks_exam_templates` (`id` PK) $\leftarrow$ 1:N $\rightarrow$ `tks_exam_assignments` (`id` PK, `template_id`, `due_at`, `status`) $\leftarrow$ 1:N $\rightarrow$ `tks_exam_submissions` (`id` PK, `assignment_id`, `student_name`, `score`, `approval_status`).
   - `exam_print_templates` (`id` PK, `owner_email`, `paper_size` `A4|A5`, `orientation`, `columns_count`, `payload_json`, `is_default`).
   - `tks_upgrade_proposals` (`id` PK, `category`, `priority`, `status`, `payload_json`).
3. **Nhóm Phân quyền, Kiểm toán & Đơn hàng Thanh toán:**
   - `tks_users_rbac` (`uid` PK, `email` UNIQUE, `display_name`, `role`, `status`, `version`, `created_at`, `updated_at`).
   - `tks_audit_logs` (`id` PK, `actor_email`, `actor_role`, `action`, `target_table`, `target_id`, `summary`, `diff_json`, `ip_hash`, `created_at` — chỉ ghi nối thêm).
   - `tks_orders` (`id` PK, `order_code` UNIQUE, `buyer_name`, `buyer_email`, `buyer_phone`, `items_json`, `subtotal_vnd`, `discount_vnd`, `total_vnd`, `payment_method`, `payment_status`, `affiliate_code`, `version`, `paid_at`, `created_at`, `updated_at`) $\leftarrow$ 1:N theo `order_code` $\rightarrow$ `tks_payments` (`id` PK, `order_code`, `provider`, `external_tx_id` UNIQUE, `amount_vnd`, `status`, `raw_payload_json`, `created_at`).
4. **Nhóm Lớp học ZPD v2.0 & Phát sóng:**
   - `tks_live_sessions` (`session_id` PK, `room_id`, `transport_mode`, `share_policy`, `youtube_live_url`, `facebook_live_url`, `cloudflare_hls_url`).
   - `live_simulcast_channels` (`id` PK, `channel_group` `teacher_personal|center_toankhaisang`, `platform`, `cf_output_id`, `public_watch_url`, `is_enabled`).
   - `tks_zpd_mastery` (`id` PK, UNIQUE `(student_email, topic_key)`, `student_name`, `grade`, `topic_label`, `mastery_score`, `zpd_zone`, `attempts_count`, `last_source`, `last_note`, `version`, `updated_at`).
   - `zpd_events` (`event_id` PK, `session_id`, `room_id`, `student_id`, `group_id`, `problem_id`, `event_type`, `scaffold_level`, `duration_ms`, `payload_json`, `created_at` Unix ms).
   - `student_skill_mastery` (PK `(student_id, skill_id)`, `mastery_state` `LOCKED|ASSISTED_YELLOW|MASTERED_BLUE`, `last_scaffold_used`, `twin_pass_count`, `autonomy_score`, `updated_at` Unix ms).

## 4.2. Cloud Firestore (`firestore.rules`) & Local JSON Files (Dev)
- **Firestore collections:** `admins`, `users`, `enrollments`, `roadmaps`, `knowledge_proposals`, `audit_logs`, `site_cms`, `zpd_sessions`, `zpd_class_requests`, `teachers_roster`, `students_roster`, `parents_roster`, `study_groups`, `class_schedules`, `library_resources`, `library_folders`, `class_recordings`, `youtube_publish_config`, `platform_governance_config`, `handbook_annotations`, `upgrade_proposals`, `referral_attributions`. Toàn bộ được khóa bằng luật kiểm tra đầy đủ key/kiểu/độ dài.
- **Tệp JSON nguyên tử cục bộ (chỉ dùng khi chạy Express `server.ts`):** `.tks-cms-state.json`, `.tks-erp-pos-state.json`, `.tks-live-suite.json`, `.tks-moet-templates.json`, `.tks-online-assignments.json`, `.tks-online-submissions.json`, `.tks-ai-agent-licenses.json`, `.tks-upgrade-proposals.json`, `.tks-sample-data-status.json`, `data/fullstack-store.json` (ghi bằng `writeJsonFileAtomic` qua file `.tmp` + `renameSync`).

## 4.3. Dữ liệu trên KV, R2, Durable Object & LocalStorage
- **Cloudflare KV:**
  - Hot-cache dữ liệu đọc (TTL mặc định `300s`, tự xóa khi ghi & tự hâm nóng `cms_config` qua Cron): `cache:collection:*`, `cache:library:all`, `cache:bookings:list`, `cache:recordings:list`, `cache:orders:list`, `cache:exam:templates|assignments|submissions`, `cache:files:*`, `cache:admin:ai_policy`, `cache:cloudflare:media:config`.
  - Xác thực, Chống lạm dụng & Cache AI: `cache:auth:firebase_jwks_v1` (TTL `3600s`), `rl:<bucket>:<ipHash>:<windowSlot>` (rate limit gồm cả `rl:agent_exec:*`), `ai:agent:v1:<task>:<sha256>` (cache phản hồi Edge AI Agent theo mã băm SHA-256 prompt), `ai:cache:<namespace>:<promptHash>`.
- **Cloudflare R2:**
  - Tệp người dùng tải lên theo tiền tố an toàn (`uploads/`, `recordings/`, `clips/`, `worksheets/`, `exams/`, `media/`), phát qua `GET/HEAD /api/files/*` hỗ trợ `Accept-Ranges: bytes`, `HTTP 206 Partial Content` (tua mượt video/audio/PDF), và `ETag / If-None-Match` (`304 Not Modified`).
  - Bản sao lưu trạng thái bảng trắng theo chu kỳ 50 thao tác: `zpd-checkpoints/<roomId>/v<version>.json`.
  - Lưu trữ artifact AI cỡ lớn (`> 4096 bytes`): `agent-artifacts/<task>/<id>.json`.
- **Durable Object Storage (`ZpdRoomDO`):** Trạng thái nóng phòng học (`roomState`: 4 bảng trắng, thông số 3D, phân bổ ZPD, telemetry/radar học sinh, danh sách track SFU, trạng thái mic/giơ tay) kèm WebSocket attachment theo từng peer.
- **Browser `localStorage` & `sessionStorage`:**
  - `tks_teacher_layout_v1` (bố cục khung giao diện giáo viên), `tks-be-sidebar-collapsed` (thu gọn thanh điều hướng `/admin`), `tks-float-pos:*` & `tks-float-zoom:*` (vị trí/thu phóng cửa sổ nổi), `tks-launcher-bottom-px` & `tks-launcher-side` (vị trí dock nổi).
  - `thks_ops_p1_push_enabled` (bật cảnh báo P1), ghi chú/đánh dấu Sổ tay ZPD (`handbookAndUpgradesService`), bản nháp đồng bộ giữa tab chính và tab `#exam-studio` (`examExportAndPrint`), và khóa chống reload lặp chunk (`sessionStorage` trong `lazyWithRetry.ts`).

---

# 5. Luồng Người dùng & Luồng Dữ liệu (Userflow & Dataflow)

## 5.1. Luồng 1 — Đăng ký học thử & Tuyển sinh
1. Phụ huynh/HS truy cập trang chủ `/` (tải cấu hình giao diện/khóa học từ `GET /api/cms`) $\rightarrow$ điền form `BookingWidget` (tên, SĐT, lớp, gói học, khung giờ, ghi chú).
2. Frontend gửi `POST /api/booking` (kèm token Turnstile nếu bật).
3. Backend kiểm tra rate-limit & validate đầu vào $\rightarrow$ tạo mã phiếu $\rightarrow$ lưu D1 `tks_bookings` (hoặc store Express) + đẩy bất đồng bộ sang Google Form (`formResponse`) nếu đã cấu hình $\rightarrow$ tạo bản ghi đối chiếu trên Firestore `enrollments` nếu đã đăng nhập.
4. Trả mã phiếu xác nhận ra UI & hiển thị trong cổng vận hành / `/admin`.

## 5.2. Luồng 2 — Lớp học Đa bảng ZPD Realtime & Vòng lặp Trợ lực – Hạ trợ lực
1. Giáo viên/Học sinh/Phụ huynh/Hiệu trưởng kết nối `WS /ws/zpd-whiteboard?roomId=...` và gửi `presence:identify` (kèm Firebase ID Token nếu có vai trò đặc quyền).
2. `ZpdRoomDO` (hoặc Express WS) xác thực, gửi `session:init` (ẩn hoàn toàn kết nối `parent` khỏi danh sách `peers` gửi tới `student`, không bao giờ nhúng `principal:whisper` vào snapshot).
3. Trong giờ học:
   - Nét vẽ bảng trắng gom gói mỗi `40ms` (`whiteboard:add_stroke_batch`, tọa độ `0..1`) $\rightarrow$ validate qua `wsProtocol.ts` $\rightarrow$ phát tới phòng & tự động checkpoint sau mỗi 50 thao tác.
   - Học sinh gửi `zpd:telemetry` (thời gian làm, số lần sai, nấc Trợ lực `TL0–TL3`, cảm nhận tự đánh giá) $\rightarrow$ `zpdTransitionEngine.ts` tính trạng thái `RED / GREEN / BLUE / OFFLINE` (có ân hạn 60s & độ trễ chống nhấp nháy) $\rightarrow$ đẩy `zpd:radar_snapshot` lên bảng điều khiển GV (phía HS chỉ thấy nhãn tích cực: *Trạm Khởi động*, *Trạm Chinh phục*, *Trạm Thử thách*).
   - Khi HS hoàn thành nhờ Trợ lực Nấc 2/3 $\rightarrow$ ghi mức `ASSISTED_YELLOW`; khi tự giải đúng Bài toán Song sinh (`twin:assign` $\rightarrow$ `twin:submit`, khóa gợi ý `TL0`, kiểm chứng bằng `@cortex-js/compute-engine` / bộ kiểm chứng thuần) $\rightarrow$ nâng mức `MASTERED_BLUE` và ghi bền vững vào D1 `zpd_events` & `student_skill_mastery`.
   - Âm thanh/Video: Thiết lập phiên WebRTC qua `POST /api/cloudflare/sfu/session` & `/tracks` (hoặc chế độ âm thanh Google Meet), hỗ trợ phát WHIP lên Cloudflare Stream ở chế độ Sân khấu Sạch (`hideStudentsEnforced` loại bỏ luồng/tên học sinh trước khi phát).

## 5.3. Luồng 3 — Gia sư Toán, Hình học 3D & Học liệu (Deterministic-First)
1. Học sinh/GV nhập bài toán, thuật ngữ hoặc đề 3D (text tự do, biểu thức LaTeX, hoặc ảnh chụp chữ viết tay base64 ở `/api/tutor` & `/api/zpd/handwriting-to-latex`).
2. `classroomIntelligenceOrchestrator.ts` chạy động cơ **Code Thuần** trong `src/core/domain/` trước (`< 5ms`), sau đó đối chiếu `AiGovernancePolicy`:
   - Nếu `mode === 'deterministic_only'` (mặc định) hoặc module đang tắt: trả ngay kết quả Code Thuần có gắn nhãn `engine: 'deterministic_core'`.
   - Nếu `mode === 'selective_ai'`, module bật và có `GEMINI_API_KEY`: bọc dữ liệu đầu vào bằng `<untrusted_data>`, gọi Gemini, lọc đầu ra chống rò rỉ/XSS (`sanitizeLlmOutputText`), cache kết quả trên KV; nếu AI lỗi/timeout tự động lùi về kết quả Code Thuần.

## 5.4. Luồng 4 — Soạn đề `#exam-studio`, Xuất file & Giao bài thi
1. Giáo viên mở Trình soạn đề (trong trang hoặc tab mới toàn màn hình `#exam-studio`, đồng bộ bản nháp qua `localStorage`).
2. Soạn câu hỏi KaTeX, chèn minh họa 2D/3D/đồ thị, tùy chỉnh mẫu trang in A4/A5 (`POST /api/exam-studio/print-templates`), xuất in trực tiếp PDF / tải `.doc` hoặc lưu giao bài (`POST /api/exam-studio/assignments`).
3. Học sinh làm bài và nộp (`POST /api/exam-studio/submissions`), giáo viên xem/chấm và duyệt điểm (`PUT /api/exam-studio/submissions/:id/approve`).

## 5.5. Luồng 5 — Quản trị `/admin`, Thanh toán POS & Tuỳ chỉnh Frontend
1. Quản trị viên vào `/admin` $\rightarrow$ bắt buộc đăng nhập Google (`signInWithPopup`) $\rightarrow$ `authFetch.ts` tự gắn `Authorization: Bearer <Firebase ID Token>` cho mọi yêu cầu `/api/*` $\rightarrow$ máy chủ xác minh token (`GET /api/auth/verify-admin` / `resolveEdgeAuthContext`).
2. Admin có thể:
   - Tuỳ chỉnh thông tin thương hiệu, liên hệ, bảng màu, logo (`< 250KB`), ẩn/hiện section trang chủ (`PUT /api/cms` lưu tách biệt khỏi dữ liệu mẫu).
   - Nạp/Xoá dữ liệu mẫu (`POST /api/system/seed-all`, `POST /api/system/clear-sample-data`) mà không ảnh hưởng cấu hình Frontend.
   - Tạo đơn POS / Checkout (`POST /api/erp/pos/orders`, `POST /api/orders/checkout`); khi đối tác thanh toán bắn webhook `POST /api/webhooks/vietqr` kèm chữ ký HMAC-SHA256 hợp lệ, hệ thống tự xác nhận đơn đã thanh toán và ghi sổ `tks_payments` + `tks_audit_logs`.

## 5.6. Các điểm dữ liệu phi cấu trúc đi qua hệ thống
- **Văn bản tự do & LaTeX:** Đề bài gửi Gia sư Toán, mô tả đề Hình học 3D, ghi chú tuyển sinh, câu hỏi đa phương thức trong lớp, chat Livestream, đề xuất nâng cấp, bài tự luận thi online, giáo án Markdown.
- **Hình ảnh & Nét vẽ:** Ảnh bài toán/chữ viết tay gửi OCR (tối đa `6MB` trên Express), ảnh logo tuỳ chỉnh CMS (base64 data URL `< 250KB`), chuỗi điểm nét vẽ vector bảng trắng (`strokes`), ảnh xuất từ đồ thị 2D/3D chèn vào đề thi.
- **Tệp tài liệu & Đa phương tiện:** PDF, DOCX, PPTX, XLSX, âm thanh, video tải lên R2 (tối đa `25MB` trên Worker) hoặc nhập từ Google Drive; luồng WebRTC Audio/Video (SFU) và WebRTC WHIP livestream.

---

# 6. Điểm nghẽn Thủ công & Cơ hội Tự động hóa (Quan trọng cho AI Agent)

## 6.1. Các khâu đang hardcoded hoặc thao tác thủ công nhiều bước
1. **Một số nhánh AI đa phương thức & tích hợp phụ trợ vẫn chỉ chạy trên Express (`server.ts`):**
   - Toàn bộ cổng `/admin` (`verify-admin`, `health-deep`, nạp/xoá dữ liệu mẫu), hệ thống ERP/POS/Thuế/Sổ quỹ/Chiến dịch/Affiliate/Nhật ký GV (`src/worker/edgeErpRoutes.ts`), Google Meet manifest và Cầu nối Edge AI Agent (`/api/agent/*`) đã chạy đồng nhất **100% trực tiếp trên Cloudflare Edge (`D1 + KV + R2 + DO`)**.
   - Hiện chỉ còn một số nhánh phụ trợ/AI đa phương thức chuyên biệt (`/api/zpd/handwriting-to-latex`, `/api/exam-studio/ai-generate-exam`, `/api/academy/quick-join`, `/api/integrations/google-form`) vẫn nằm trên Express `server.ts`.
2. **Đối soát thanh toán & đơn hàng thủ công khi chưa nối cổng:**
   - Các phương thức `vnpay`, `momo`, `zalopay`, `cash_cod` (và `vietqr` khi chưa cấu hình `VIETQR_WEBHOOK_SECRET`) yêu cầu Admin đối soát sao kê và bấm xác nhận từng đơn (`PATCH /api/erp/pos/orders/:id`).
3. **Danh sách quản trị viên khởi tạo & dữ liệu mẫu tĩnh trong mã nguồn:**
   - Email `SuperAdmin` / `Admin` mặc định đang khai báo cứng trong `server/securityGuard.ts`, `firestore.rules` (chỉ có biến `SUPERADMIN_EMAILS` trên Worker để mở rộng).
   - Các bộ dữ liệu khởi tạo như `OUTCOME_STORIES`, `FALLBACK_CMS`, `INITIAL_ZPD_BOARDS` nằm tĩnh trong mã nguồn Frontend/Backend.
4. **Quy trình hậu kỳ video & duyệt bài tự luận:**
   - Video buổi học sau khi sinh metadata SEO vẫn cần Admin/người duyệt kiểm tra thủ công và tải lên YouTube Studio (chưa có luồng OAuth upload YouTube tự động khép kín trên Edge).
   - Bài thi online có câu tự luận vẫn cần giáo viên mở từng bài để duyệt điểm (`PUT /api/exam-studio/submissions/:id/approve`).
5. **Bản tin Zalo Phụ huynh & chăm sóc tuyển sinh:**
   - Hệ thống tạo sẵn mẫu nội dung tin nhắn Zalo (`zaloTemplateText`, `zalo-digest/generate`), nhưng nhân viên/giáo viên vẫn phải copy dán gửi thủ công vì chưa nối Zalo OA API.

## 6.2. Phân định ranh giới: Bắt buộc giữ Code Thuần vs. Tiềm năng AI Agent

| Nhóm tác vụ | Quyết định kiến trúc | Lý do kỹ thuật & Sư phạm |
| :--- | :--- | :--- |
| **Thanh toán, Sổ quỹ, Tồn kho, Tính thuế (VAT/CIT/TT40), Đối soát HMAC VietQR** | **Bắt buộc 100% Code Thuần** | Tuyệt đối không được sai số hay ảo giác; yêu cầu tính tiền chính xác, chống ghi trùng (`external_tx_id`) và lưu vết kiểm toán. |
| **RBAC, Xác thực JWT/HMAC, Validate WebSocket (`wsProtocol`), Anti-Stigma & Ẩn PII (`stageSanitizer`)** | **Bắt buộc 100% Code Thuần** | Là ranh giới bảo mật và quyền riêng tư cứng, độ trễ `< 1ms`, kiểm chứng tất định. |
| **Radar ZPD (`zpdTransitionEngine`), Bài toán Song sinh (`twinProblemGenerator`), Kiểm chứng đại số (`@cortex-js/compute-engine`), Đồ thị/Toạ độ 3D & Bảng trắng** | **Bắt buộc giữ lõi 100% Code Thuần** | Phản hồi tức thì `< 5ms` trong lớp realtime, vận hành ổn định không phụ thuộc mạng/quota AI và bảo toàn chuẩn sư phạm *Hạ trợ lực*. |
| **CRUD chuẩn (CMS, Thư viện, Lịch học, Mẫu in, Đơn hàng)** | **Bắt buộc 100% Code Thuần** | Lưu trữ cấu trúc D1/KV/R2 nhất quán, có optimistic locking (`_expectedUpdatedAt` / `version`). |
| **Phân loại & lập đặc tả đề xuất nâng cấp, gom lỗi SLA, soạn giáo án/đề thi đa dạng ngữ cảnh thực tế** | **Tiềm năng AI Agent (qua công tắc RBAC)** | Xử lý dữ liệu phi cấu trúc (văn bản dài, ngữ cảnh lớp học), đã có sẵn cơ chế đề xuất Markdown & SLA triage. |
| **Chấm gợi ý bài tự luận ảnh chụp (`handwriting-to-latex` + rubric) & Gợi ý nhóm ZPD sau buổi học** | **Tiềm năng AI Agent (Human-in-the-loop)** | Giảm tải thời gian đọc bài chụp viết tay cho giáo viên; giáo viên giữ quyền bấm duyệt cuối cùng. |
| **Soạn bản tin Zalo cá nhân hóa theo tiến độ ZPD tuần, cắt kịch bản Clip 9:16 & SEO YouTube** | **Tiềm năng AI Agent (tự động hóa kết hợp Cron + Webhook)** | Chuyển dữ liệu học tập tuần thành nội dung truyền thông & chăm sóc phụ huynh; có sẵn fallback Template Code Thuần trong `handbookAndDigestEngine.ts`. |

---

# 7. Ràng buộc Kỹ thuật, Xác thực & Bảo mật

## 7.1. Cơ chế Đăng nhập, Xác thực & Phân quyền hiện tại
- **Đăng nhập người dùng:** Firebase Authentication với Google Sign-In (`signInWithPopup`, `prompt: 'select_account'`).
- **Tự động đính kèm phiên:** `src/services/authFetch.ts` cài interceptor cho `window.fetch` để tự động gắn `Authorization: Bearer <Firebase ID Token>` vào mọi request cùng nguồn `/api/*` (không chạm tới URL bên thứ ba).
- **Xác thực phía máy chủ (Zero-Trust):**
  - **Trên Cloudflare Edge (`src/worker/edgeAuth.ts`):**
    1. Hỗ trợ `ADMIN_TOKEN` tĩnh (so sánh hằng thời gian `constantTimeEqualStr`) cho CI/CD hoặc máy chủ nội bộ $\rightarrow$ gán quyền `superadmin`.
    2. Xác thực chữ ký `RS256` của Firebase ID Token bằng `crypto.subtle` đối chiếu trực tiếp Google JWKS (cache trong KV 1 giờ), kiểm tra `aud`, `iss`, `exp`, `iat`, `email_verified === true`.
    3. Tra cứu vai trò trong bảng D1 `tks_users_rbac` (hoặc danh sách `SUPERADMIN_EMAILS`).
  - **Trên Express (`server/securityGuard.ts`):** Xác thực chữ ký `RSA-SHA256` của Firebase ID Token bằng chứng chỉ X.509 công khai của Google (`securetoken@system.gserviceaccount.com`), bảo vệ tuyến quản trị bằng `requireVerifiedAdmin`, `requireVerifiedStaff`, `requireVerifiedUser`.
- **Mô hình phân quyền 5 vai trò:** `superadmin`, `admin`, `teacher`, `student`, `parent` (và `guest` cho khách vãng lai).
- **Cô lập quyền riêng tư & chống lạm dụng:**
  - `principal:whisper`: chỉ gửi tới socket `teacher` đã xác thực, không lưu trong snapshot chung.
  - `parent`: chế độ quan sát im lặng, bị lọc khỏi danh sách `peers` trả về cho `student`.
  - Che PII (SĐT/Email) ở các endpoint trả về khi chưa xác thực Admin/Staff (`maskPhoneNumber`, `maskEmailAddress`).
  - Webhook ngoài (`POST /api/webhooks/vietqr`, `POST /api/cloudflare/stream/webhook`) xác thực chữ ký **HMAC-SHA256** hằng thời gian.
  - Chống Prompt Injection & rò rỉ dữ liệu AI: bọc đầu vào người dùng trong `<untrusted_data>`, lọc thẻ `<script>`/`<iframe>`/`<img>`/Markdown ảnh ngoài và che mẫu khóa API (`AIza...`, `Bearer ...`) bằng `sanitizeLlmOutputText`.
  - Chống SSRF & Path Traversal: khóa WHIP chỉ cho phép `https://*.cloudflarestream.com`, khóa đường dẫn R2 cấm `..` và giới hạn tiền tố hợp lệ, chặn MIME nguy hiểm (`image/svg+xml`, `text/html`, `application/javascript`).

## 7.2. Danh sách Biến Môi trường & Secrets (Chỉ ghi tên biến)
- **AI & Hệ thống chung:**
  - `GEMINI_API_KEY`, `ADMIN_TOKEN`, `APP_URL`, `NODE_ENV`, `PORT`, `DISABLE_HMR`
- **Xác thực, Phân quyền, Chống spam & Thanh toán:**
  - `FIREBASE_PROJECT_ID`, `GOOGLE_CLOUD_PROJECT`, `SUPERADMIN_EMAILS`, `TURNSTILE_SECRET_KEY`, `VIETQR_WEBHOOK_SECRET`
  - Client Firebase tùy chọn (nếu tách khỏi `firebase-applet-config.json`): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_DATABASE_ID`
- **Hạ tầng Cloudflare (D1 / KV / R2 / SFU / TURN / Stream):**
  - `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_D1_JURISDICTION`
  - `CLOUDFLARE_KV_NAMESPACE_ID`, `CLOUDFLARE_KV_NAMESPACE_NAME`, `CLOUDFLARE_EDGE_CACHE_TTL`
  - `CLOUDFLARE_R2_BUCKET`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_PUBLIC_BASE_URL`
  - `CLOUDFLARE_CALLS_APP_ID`, `CLOUDFLARE_CALLS_APP_SECRET`, `CLOUDFLARE_REALTIMEKIT_APP_ID`, `CLOUDFLARE_TURN_TOKEN_ID`, `CLOUDFLARE_TURN_API_TOKEN`
  - `CLOUDFLARE_STREAM_LIVE_INPUT_NAME`, `CLOUDFLARE_STREAM_LIVE_INPUT_UID`, `CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN`, `CLOUDFLARE_STREAM_WHIP_URL`, `CLOUDFLARE_STREAM_WEBHOOK_SECRET`
- **Email, YouTube, Google Form & Google Meet:**
  - `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `OPS_MANAGER_EMAIL`, `YOUTUBE_REPORT_EMAIL`
  - `YOUTUBE_CHANNEL_NAME`, `YOUTUBE_CHANNEL_URL`, `YOUTUBE_STUDIO_UPLOAD_URL`, `YOUTUBE_API_KEY`, `YOUTUBE_OAUTH_CLIENT_ID`, `YOUTUBE_OAUTH_CLIENT_SECRET`
  - `GOOGLE_FORM_ACTION_URL`, `GOOGLE_FORM_ENTRY_TICKET`, `GOOGLE_FORM_ENTRY_NAME`, `GOOGLE_FORM_ENTRY_PHONE`, `GOOGLE_FORM_ENTRY_GRADE`, `GOOGLE_FORM_ENTRY_PACKAGE`, `GOOGLE_FORM_ENTRY_SLOT`, `GOOGLE_FORM_ENTRY_NOTE`
  - `GOOGLE_MEET_CLOUD_PROJECT_NUMBER`, `VITE_GOOGLE_MEET_CLOUD_PROJECT_NUMBER`

## 7.3. Giới hạn Kỹ thuật & Ràng buộc Hiệu năng cần lưu ý
- **Giới hạn kích thước Payload & Upload:**
  - Cloudflare Worker (`src/worker.ts`): JSON body tối đa **2 MB** (`MAX_JSON_BODY_BYTES`), tệp upload R2 tối đa **25 MB** (`MAX_UPLOAD_BYTES`).
  - Express (`server.ts`): JSON mặc định **128 KB**, riêng tuyến đa phương thức `/api/tutor` & `/api/zpd/handwriting-to-latex` tối đa **6 MB**; WebSocket `maxPayload` **4 MB**; giới hạn bộ đệm gửi mỗi kết nối `WS_BACKPRESSURE_LIMIT_BYTES` **512 KB**; ảnh logo CMS giới hạn `< 250 KB`.
- **Giới hạn Quy mô Lớp học Realtime:**
  - Tối đa **60 học sinh/phòng** (`MAX_STUDENTS_PER_ROOM = 60`), tối đa **200 phòng đồng thời** trên bộ nhớ Express (`MAX_CONCURRENT_ROOMS = 200`, tự giải phóng phòng rỗng lâu hoạt động).
  - Bảng trắng chuẩn hóa tọa độ `0..1`, tối đa `4.000` điểm/nét vẽ, gom gói sự kiện `40ms` và checkpoint trạng thái mỗi `50` thao tác để tránh tràn bộ nhớ/ghi lưu trữ quá mức.
- **Giới hạn Tốc độ (Rate Limiting):**
  - Express: tối đa **25 req/phút/IP** cho tất cả tuyến AI; **90 req/phút/IP** cho các thao tác ghi (`POST/PUT/PATCH/DELETE`).
  - Cloudflare Worker (lưu trên KV theo IP hash): Edge AI Agent `/api/agent/execute` **`30 req/60 giây`**, Booking `8 req/5 phút`, Live leads `8 req/5 phút`, Live chat `25 req/5 phút`, TURN/SFU `30 req/5 phút`.
- **Ràng buộc Edge Runtime, AI Agent & Cơ sở dữ liệu:**
  - Không dùng Node.js built-ins trong `src/core/`, `src/worker*` và `src/services/agent/`; kiểm chứng trực tiếp bằng `npm run cf:check` (`esbuild --platform=neutral --conditions=workerd`).
  - Toàn bộ thuật toán lõi trong `src/core/` phải hoàn tất `< 5ms`; Cầu nối Edge AI Agent áp dụng Timeout Guard `3000ms` (JSON) và SSE `TransformStream`, tự động lùi về Code Thuần khi AI lỗi/quá tải/timeout.
  - Không ghi trực tiếp vào D1 cho từng sự kiện chuột/nhịp tim realtime; dữ liệu nóng nằm trong `ZpdRoomDO`, chỉ đồng bộ sự kiện học tập/kết quả xuống D1 hoặc checkpoint R2 định kỳ; Cron tự động dọn `ai_usage_logs` quá 30 ngày và hâm nóng `cms_config` trên KV.
  - Truy vấn danh sách trên D1 đều có trần `LIMIT` (`50`–`500` bản ghi) để giữ độ trễ thấp và tránh chạm ngưỡng bộ nhớ Worker.
  - Cache PWA Workbox giới hạn kích thước tệp cache tối đa `15 MB`, chặn fallback HTML cho các đường dẫn `/api/*`, `/ws/*`, `/assets/*`.
