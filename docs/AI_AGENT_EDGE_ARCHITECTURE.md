# Kiến trúc Tích hợp Google AI Agent (Edge-First) — Toán Học Khai Sáng (`toankhaisang.app`)

> **Project ID:** `proj_e334d7f7ab536eb6`  
> **Nguyên tắc lõi:** **Deterministic-First (`src/core/` 100% Code Thuần, < 5ms)** kết hợp **Edge-to-AI Bridge (`src/services/agent/`, Zero-Node.js, `3000ms` Timeout Guard & Graceful Fallback)** chạy đồng nhất trên **Cloudflare Workers + Hono + D1 + KV + R2 + Durable Objects** và **Express Local Parity**.

---

## Bước 01: Kiểm toán Hạ tầng & Luồng Dữ liệu (Audit & Userflow)

### 1.1. Sơ đồ Luồng Kiến trúc Edge & AI Bridge

```mermaid
flowchart LR
  subgraph Client["Trình duyệt (React 19 + Vite + KaTeX + 3D Canvas)"]
    UI["Lớp học 4 Bảng ZPD / Exam Studio / Admin /admin"]
  end

  subgraph Edge["Cloudflare Workers Edge (src/worker/honoApp.ts + ZpdRoomDO)"]
    AUTH["edgeAuth.ts (Firebase JWT / Admin Token / 5-Role RBAC)"]
    RL["KV Rate Limiter (30 req/60s)"]
    SAN["sanitizer.ts (Input Cap + Prompt Injection Guard)"]
    GOV["AiGovernancePolicy (Mặc định: 100% Code Thuần)"]
    KV[("Cloudflare KV\nSHA-256 Prompt Cache")]
    CORE["src/core/domain/*\n100% Code Thuần (<5ms)"]
    BRIDGE["agentClient.ts\nfetch REST + AbortController 3000ms + SSE TransformStream"]
    TOOLS["tools.ts\nRow-Level Auth + Parameterized SQL"]
    D1[("Cloudflare D1\n19 bảng + ai_usage_logs")]
    R2[("Cloudflare R2\nagent-artifacts/*.json")]
  end

  subgraph GoogleAI["Google Gemini REST API"]
    GEM["gemini-2.5-flash\nJSON responseSchema + Function Calling + safetySettings"]
  end

  UI --> AUTH --> RL --> SAN --> GOV
  GOV -->|"deterministic_only / module OFF"| CORE
  GOV -->|"selective_ai + module ON"| KV
  KV -->|"Cache Hit (<20ms)"| UI
  KV -->|"Cache Miss"| BRIDGE
  BRIDGE -->|"fetch <= 3000ms"| GEM
  BRIDGE <-->|"Group C Tools"| TOOLS --> D1
  GEM -->|"429 / 5xx / >3000ms / Bad JSON"| CORE
  BRIDGE -.->|"ctx.waitUntil()"| D1
  BRIDGE -.->|"Payload > 1.6KB"| R2
  CORE --> UI
  BRIDGE --> UI
```

### 1.2. Cảnh báo Tương thích Cloudflare Workers & Điểm nghẽn Đã Xử lý

| Hạng mục | Rủi ro trên Edge Runtime | Giải pháp đã triển khai |
|---|---|---|
| **Zero-Node.js Built-ins** | Không có `fs`, `path`, `node:crypto`, `buffer`, `process` trên Cloudflare Workers | Toàn bộ `src/services/agent/` dùng 100% Web Standard (`fetch`, `AbortController`, `crypto.subtle`, `TransformStream`, `TextEncoder`) |
| **3000ms Timeout Guard** | Cuộc gọi LLM dài làm nghẽn trải nghiệm hoặc vượt ngưỡng phản hồi nhanh | Cố định `TIMEOUT_GUARD_MS = 3000` qua `AbortController`, tự động hạ cấp về `fallback.ts` (`degradedMode: true`) và hỗ trợ SSE Streaming (`stream: true`) |
| **D1 Write Contention** | Ghi log sử dụng AI trực tiếp trên luồng chính làm tăng độ trễ phản hồi | Ghi `ai_usage_logs` bất đồng bộ qua `ctx.waitUntil()` bằng SQL tham số hóa (`?`) |
| **R2 / D1 Payload phình to** | JSON đầu ra agent lớn làm phình bảng D1 | Tự động đẩy payload > 1.6KB sang R2 (`agent-artifacts/<task>/<logId>.json`) và chỉ lưu `r2_artifact_key` trong D1 |

---

## Bước 02: Ma trận Phân loại 100% Tính năng (AI Ratio < 40%)

Tổng cộng **42 hạng mục chức năng cốt lõi** của `toankhaisang.app` được phân loại rạch ròi theo nguyên tắc chống lạm dụng AI:

- **Nhóm A — 100% Code Thuần (`34 / 42` = `81.0%`):**
  1. Xác thực Firebase JWT & 5-Role RBAC (`edgeAuth.ts`, `securityGuard.ts`).
  2. Kiểm định chữ ký HMAC-SHA256 webhook Cloudflare Stream & VietQR.
  3. Rate Limiting trượt/cố định trên KV & Express.
  4. CRUD Đơn hàng, Học phí, Lịch sử thanh toán (`tks_orders`, `tks_payments`).
  5. Quản trị CMS trang chủ, Khóa học, Gói học, Nạp/Xóa dữ liệu mẫu Admin (`/admin`).
  6. Quản trị Thư viện học liệu, Thư mục & Upload/Stream tệp R2.
  7. Đồng bộ Bảng trắng 4 bảng thời gian thực chuẩn hóa tọa độ `0..1` (`ZpdRoomDO`).
  8. Định tuyến âm thanh 1-1 / Toàn lớp / Kênh Giám hiệu (`principal:whisper`).
  9. Bảo mật Phòng học & Ẩn học sinh trên luồng WHIP/Simulcast (`hideStudentsEnforced`).
  10. Động cơ Toán học thuần giải phương trình bậc 1/2, đạo hàm, biểu thức (`mathTutorEngine.ts`).
  11. Bộ phân tích Hình học Không gian 3D thuần 8 khối cơ bản (`spatialGeometryParser.ts`).
  12. Bộ sinh Phiếu bài tập thích ứng ZPD 3 nấc GDPT 2018 (`zpdWorksheetEngine.ts`).
  13. Bộ sinh Bài toán Song sinh TL0 khóa gợi ý (`twinProblemGenerator.ts`).
  14. Máy trạng thái ZPD 3 vùng (`LOCKED` / `ASSISTED_YELLOW` / `MASTERED_BLUE`) (`zpdTransitionEngine.ts`).
  15. Bộ sinh Sổ tay thuật ngữ 3 tầng & Bản tin Zalo thuần (`handbookAndDigestEngine.ts`).
  16. Bộ lọc Anti-Stigma & chuẩn hóa thuật ngữ Trợ lực — Hạ trợ lực (`sanitizer.ts`, `stageSanitizer.ts`).
  17. Chống Hint Gaming (khóa Trợ lực 20 giây đầu bài).
  18. Trình soạn thảo Đề thi `#exam-studio` (KaTeX, Máy tính Casio, In ấn A4/A5, Lưu template D1, Xuất `.doc`/PDF).
  19. Chấm điểm trắc nghiệm & đúng/sai tự động tuyệt đối.
  20. Quản trị lịch đặt học thử (`tks_bookings`) & Nhật ký kiểm toán (`tks_audit_logs`).
  21–34. Các tác vụ định tuyến, đồng bộ KV hot-cache, lưu trữ bản ghi lớp học, cấu hình Simulcast đa kênh, Cron dọn dẹp hệ thống, xuất báo cáo CSV/JSON, Self-test 100% Code Thuần.

- **Nhóm B — Gemini Single-Call JSON (`7 / 42` = `16.7%`, Strict `responseSchema` + Graceful Fallback):**
  1. `classify_upgrade_proposal` — Phân loại đề xuất nâng cấp cộng đồng thành danh mục, độ ưu tiên, checklist.
  2. `extract_math_problem_structure` — Trích xuất cấu trúc đề Toán tự do & tạo 3 nấc Trợ lực — Hạ trợ lực.
  3. `generate_zalo_parent_summary` — Soạn bản tin tiến bộ gửi phụ huynh qua Zalo (tuân thủ Anti-Stigma).
  4. `score_essay_rubric_draft` — Chấm nháp tự luận theo rubric (luôn khóa `teacherReviewRequired: true`).
  5. Gợi mở gia sư Socratic nâng cao khi Admin bật module `math_tutor`.
  6. Diễn giải Sổ tay Toán học nâng cao khi Admin bật module `handbook_explainer`.
  7. Tạo kịch bản Clip ngắn 9:16 từ bài giảng khi Admin bật module `short_clip_script`.

- **Nhóm C — Multi-Step Google AI Agent (`1 / 42` = `2.4%`, Function Calling + Row-Level Auth):**
  1. `zpd_study_planner_agent` — Agent lập lộ trình học tập ZPD cá nhân hóa đa bước: gọi `get_student_zpd_mastery` (kiểm tra quyền sở hữu dòng) $\rightarrow$ `search_library_resources` $\rightarrow$ `generate_adaptive_worksheet_tool` (Code Thuần) $\rightarrow$ xuất JSON lộ trình chuẩn.

> **Tổng tỷ lệ sử dụng AI:** `(7 + 1) / 42 = 19.0%` (**đạt chuẩn `< 40%`**). Khi ở chế độ mặc định `deterministic_only`, tỷ lệ gọi LLM thực tế là **`0%`**.

### 2.1. Hai Đề xuất Tự động hóa ROI Cao (Bám sát Sư phạm ZPD)
1. **Tự động lập Lộ trình ZPD sau buổi học (`zpd_study_planner_agent`):** Gom kết quả từ `tks_zpd_mastery`, khớp học liệu sẵn có trong `tks_library_resources`, sinh phiếu ôn tập 3 bậc bằng Code Thuần — tiết kiệm ~15 phút soạn bài thủ công/học sinh cho giáo viên.
2. **Tự động phân loại & tóm tắt Đề xuất Nâng cấp (`classify_upgrade_proposal`):** Chuẩn hóa góp ý văn bản tự do của giáo viên/học sinh thành hạng mục kỹ thuật + checklist hành động để Ban quản trị duyệt nhanh trong `/admin`.

---

## Bước 03 & 04: Cấu trúc Lớp Cô lập `src/services/agent/` & Endpoint

| Tệp | Vai trò |
|---|---|
| `src/services/agent/sanitizer.ts` | Giới hạn độ dài (`4000` ký tự), chặn Prompt Injection (Anh + Việt), bọc `<untrusted_user_input>`, lọc Anti-Stigma & cấm từ `"Giàn giáo"`, băm khóa KV SHA-256 |
| `src/services/agent/schemas.ts` | Định nghĩa `responseSchema` (OpenAPI subset) và bộ kiểm định runtime `validateAgentOutput()` cho cả 5 tác vụ Nhóm B & C |
| `src/services/agent/fallback.ts` | Động cơ Graceful Fallback 100% Code Thuần tái sử dụng `src/core/domain/*`, luôn trả về `degradedMode: true` khi AI lỗi/timeout |
| `src/services/agent/tools.ts` | Khai báo Tool Function Calling + `verifyStudentRowAccess()` (Row-Level Authorization trước mọi truy vấn SQL D1) |
| `src/services/agent/agentClient.ts` | Cầu nối REST `fetch` tới `gemini-2.5-flash`, `AbortController` `3000ms`, KV cache, R2 artifact, `safetySettings`, vòng lặp Function Calling & SSE `TransformStream` |
| `src/services/agent/telemetry.ts` | Ghi `ai_usage_logs` bất đồng bộ qua `ctx.waitUntil()`, tính `p95LatencyMs`, ước tính chi phí USD & phát cảnh báo khi tiệm cận `3000ms` |
| `src/services/agent/index.ts` | Barrel export & `runAgentVerificationSuite()` kiểm thử tự động 4 tình huống bảo mật & chịu lỗi |

### Danh sách Endpoint Mới (Tương thích ngược 100% trên cả Cloudflare Workers & Express)
- `POST /api/agent/execute` — Thực thi tác vụ Nhóm B/C (hỗ trợ JSON chuẩn và SSE Streaming khi `stream: true` hoặc `Accept: text/event-stream`, giới hạn 30 req/60s).
- `GET /api/agent/telemetry` — Chỉ dành cho Admin (`401` nếu chưa xác thực). Trả về tổng lượt gọi, p95 độ trễ so với ngưỡng `3000ms`, tổng token, chi phí USD, tỷ lệ Graceful Fallback & cảnh báo.
- `POST /api/agent/self-test` — Chỉ dành cho Admin. Chạy bộ kiểm thử 4 ca (Happy Path Schema, Timeout > 3000ms $\rightarrow$ Graceful Fallback, Prompt Injection Blocked, Row-Level Auth Blocked).

---

## Bước 05: Checklist Triển khai Cloudflare Production (`wrangler`)

> Chạy các lệnh sau từ thư mục gốc dự án sau khi đã đăng nhập `npx wrangler login`:

1. **Áp dụng Migration D1 (Append-Only, an toàn dữ liệu hiện có):**
   ```bash
   npx wrangler d1 migrations apply toan-hoc-khai-sang-85f075-0262645-db --remote
   ```
   *(Hoặc chạy toàn bộ schema idempotent nếu khởi tạo mới / đồng bộ đầy đủ 19 bảng:)*
   ```bash
   npx wrangler d1 execute toan-hoc-khai-sang-85f075-0262645-db --remote --file=schema.sql
   ```

2. **Nạp Secret phía máy chủ (Tuyệt đối không đưa vào mã nguồn hay UI):**
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put ADMIN_TOKEN
   ```

3. **Kiểm tra biên dịch TypeScript & Build Production:**
   ```bash
   npx tsc --noEmit
   npm run build
   ```

4. **Kiểm thử cục bộ bằng Wrangler Edge Emulation:**
   ```bash
   npx wrangler dev --local --port 8787
   ```

5. **Triển khai lên Cloudflare Workers Production:**
   ```bash
   npx wrangler deploy
   ```

6. **Kiểm chứng sau khi Deploy:**
   - Truy cập `/admin` $\rightarrow$ Tab **Chính sách AI & Code Thuần**:
     - Bấm **Chạy kiểm thử 100% Code Thuần** (kỳ vọng `5/5 ĐẠT`, độ trễ `< 5ms`).
     - Bấm **Chạy Kiểm thử Edge AI Agent (4 Ca)** (kỳ vọng `4/4 ĐẠT`: Schema, Timeout Fallback `degradedMode=true`, Prompt Injection bị chặn, Row-Level Auth bị chặn).
     - Theo dõi thẻ **Telemetry 3000ms Guard & Ngân sách Token** cập nhật trực tiếp từ bảng D1 `ai_usage_logs`.
