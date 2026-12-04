# KẾ HOẠCH TÍCH HỢP AI AGENT TỔNG THỂ — Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)

- **Project ID:** `proj_e334d7f7ab536eb6`
- **Tiến độ Pipeline:** 0/5 bước hoàn thành
- **Hạ tầng Cloudflare:** Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)
- **Chính sách AI:** balanced | **Model:** gemini-2.5-flash | **Timeout Guard:** 3000ms
- **Xuất bản lúc:** 2026-12-04T16:31:55.252Z

## Tóm tắt Giám sát Telemetry
- Tác vụ Code thuần (Nhóm A): **34**
- Tác vụ Gemini Single-Call (Nhóm B): **7**
- Tác vụ Google AI Agent (Nhóm C): **1**
- Ước tính Token / Userflow: **7,092 tokens**
- Mức độ rủi ro Edge: **MEDIUM**


---

## Prompt 01: Kiểm toán Hạ tầng & Userflow
- **Trạng thái:** pending
- **Cập nhật lần cuối:** 2026-12-04T16:31:35.091Z

### Prompt đã sinh
```markdown
# VAI TRÒ: KIẾN TRÚC SƯ HỆ THỐNG CLOUDFLARE EDGE & GOOGLE AI AGENT
Dự án mục tiêu: Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)
Hạ tầng Cloudflare kích hoạt: Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)
Ngưỡng bảo vệ độ trễ Edge (Timeout Guard): 3000ms
Chính sách chống lạm dụng AI: CÂN BẰNG (Balanced): Tách bạch rõ Code thuần (65-75% tính năng) với Gemini Single-Call JSON & AI Agent (25-35% tính năng). Không dùng LLM cho tác vụ deterministic.
Chiến lược phân tầng Model: Model mặc định: gemini-2.5-flash (tối ưu độ trễ Edge & chi phí). Chỉ nâng cấp lên Pro cho tác vụ lập kế hoạch đa bước nếu thật sự cần thiết.

## RÀNG BUỘC KỸ THUẬT BẮT BUỘC
1. Tuyệt đối KHÔNG dùng thư viện Node.js thuần (fs, net, tls, node:crypto, speakeasy); mọi mã backend phải chạy chuẩn Web Standards API / Web Crypto API trên Cloudflare Workers.
2. Tách bạch tuyệt đối giữa Code thuần (CRUD, validate, auth, math, state machine) và AI Agent (suy luận đa bước, Tool Calling, dữ liệu phi cấu trúc).
3. Mọi lời gọi AI vượt ngưỡng 3000ms phải chuyển sang Streaming (SSE) hoặc chạy nền qua ctx.waitUntil().

---
## NHIỆM VỤ BƯỚC 01: KIỂM TOÁN HẠ TẦNG & USERFLOW HIỆN TẠI
Hãy đọc toàn bộ mã nguồn hiện có trong Google AI Studio cùng tài liệu README.md đính kèm bên dưới để thực hiện:

1. **Vẽ sơ đồ Userflow & Dataflow hiện tại** (dạng ASCII / Mermaid) từ Frontend -> Backend API -> Database/Storage.
2. **Kiểm kê toàn bộ tính năng đã nhận diện**:
  1. Tên dự án: Toán Học Khai Sáng (toankhaisang.app / Worker toankhaisang-edge).
  2. Mục tiêu cốt lõi: Nền tảng giáo dục Toán tư duy lớp 4–12 tích hợp vận hành trung tâm toàn diện theo phương pháp Vùng Phát Triển Gần (ZPD — Trợ lực & Hạ trợ lực):
  3. Lớp học Đa bảng ZPD thời gian thực (4 bảng song song, tối đa 60 HS/phòng): Bảng trắng vẽ nét chuẩn hóa tọa độ 0..1, Hình học Không gian 3D tương tác, Máy tính GD&ĐT (Casio/Vinacal/Flexio), Radar phân tầng ZPD (Đỏ/Xanh lá/Xanh dương/Offline), Bài toán Song sinh kiểm chứng tự chủ (TL0), định tuyến âm thanh theo cụm bảng, và chế độ Sân khấu Sạch (Clean Stage) hỗ trợ Livestream đa nền tảng & nhúng Google Meet Add-on.
  4. Học liệu, Soạn đề & Đánh giá: Trình soạn thảo Đề thi chuẩn Bộ GD&ĐT (#exam-studio) xuất PDF/Word .doc, lưu mẫu trang in cá nhân hóa (miễn phí & Pro), chèn minh họa 2D/3D/hình vẽ, giao bài thi trực tuyến & chấm điểm, Thư viện số, Kho Video bài giảng, Sổ tay ZPD tương tác và Gia sư Toán 3 nấc vận hành mặc định 100% Code Thuần (deterministiconly), bật AI có chọn lọc từng module trong trang quản trị.
  5. Quản trị Vận hành & ERP Nội bộ (/admin): Quản trị CMS & giao diện Frontend, Tuyển sinh/Booking, Nhân sự/Lớp/Lịch học, POS đa sản phẩm (Khóa học, Học liệu, Máy tính, Gói GV Pro), Sổ quỹ & ước tính thuế (Doanh nghiệp VAT/CIT & Hộ kinh doanh TT40), Chiến dịch khuyến mãi/Affiliate, Nhật ký công việc giáo viên, Phân quyền RBAC 5 vai trò & Giám sát hạ tầng Cloudflare.
  6. Đối tượng người dùng chính:
  7. Học sinh (Lớp 4–12): Làm bài kiểm tra tư duy, tham gia lớp học ZPD 4 bảng, dùng Gia sư Toán/3D/Máy tính GD&ĐT, làm đề online, tra cứu thư viện & video.
  8. Phụ huynh: Đăng ký đánh giá đầu vào, theo dõi lộ trình học tập, nhận bản tin Zalo/email, quan sát lớp học ở chế độ im lặng (không hiển thị trạng thái tới học sinh).
  9. Giáo viên / Mentor: Điều phối lớp học 4 bảng, theo dõi Radar ZPD, định tuyến âm thanh/mic, soạn & giao đề thi, chấm duyệt bài, quản lý giáo án & nhật ký công việc ngày.
  10. Hiệu trưởng / Quản lý chuyên môn (principal): Dự giờ trực tuyến, gửi ghi chú thì thầm riêng tư (principal:whisper) tới giáo viên, ghi nhận đánh giá tiết học.
  11. Quản trị viên (admin / superadmin): Quản trị cổng /admin (CMS, giao diện Frontend, ERP/POS, phân quyền RBAC, công tắc chính sách AI, nạp/xoá dữ liệu mẫu, đồng bộ hạ tầng Cloudflare).
  12. Môi trường triển khai:
  13. Production Edge: Cloudflare Workers (toankhaisang-edge, tên miền chính thức https://toankhaisang.app, CDN media https://media.toankhaisang.app), phục vụ SPA tĩnh qua ASSETS binding kết hợp D1 (APAC), KV, R2 và Durable Objects.
  14. Dev / Preview: Node.js + Express (server.ts, cổng 3000) chạy Vite middleware ở môi trường dev và bản build dist/ ở môi trường prod; hỗ trợ chạy giả lập Edge local bằng npx wrangler dev.
  15. Frontend:
  16. react ^19.0.1, react-dom ^19.0.1, typescript ^7.0.2
  17. Build & PWA: vite ^8.3.0, @vitejs/plugin-react ^6.1.1, vite-plugin-pwa ^2.0.0 (Workbox offline cache cho /api/cms, /api/library, /api/files/, Google Fonts)
  18. Styling & Animation: tailwindcss ^4.3.3, @tailwindcss/vite ^4.3.3, motion ^12.23.24, lucide-react ^0.546.0
  19. Toán học, Đồ thị, 3D & Tài liệu: katex ^0.19.1, @cortex-js/compute-engine ^0.201.1, mafs ^0.21.0, three ^0.187.0, recharts ^3.11.1, pdfjs-dist ^6.5.438
  20. State & Data Fetching: useSyncExternalStore tự viết tách lát cắt (src/stores/zpdClassroomSlices.ts), @tanstack/react-query ^5.108.4
  21. Auth & Realtime DB phụ trợ: firebase ^13.4.0 (Google Sign-In + Cloud Firestore)
  22. Tích hợp Meet: @googleworkspace/meet-addons ^1.2.0
  23. Backend (Kiến trúc song song Edge + Local Express):
  24. Cloudflare Edge Production (src/worker.ts + src/worker/honoApp.ts): hono ^4.13.23 chạy trên Cloudflare Workers (compatibilitydate: 2026-12-01, cờ nodejscompat), Durable Object ZpdRoomDO (WebSocket Hibernation API).
3. **Phát hiện điểm nghẽn thủ công & rủi ro Edge**:
   - Chỉ ra các bước người dùng đang phải thao tác tay lặp đi lặp lại có thể tự động hóa.
   - Cảnh báo các tác vụ có nguy cơ vượt CPU limit (10-30s) hoặc vượt Timeout Guard (3000ms) trên Cloudflare Workers.
   - Kiểm tra xem code hiện tại có đang phụ thuộc module Node.js không tương thích Edge hay không.
4. **Đầu ra kỳ vọng (Tóm tắt có cấu trúc để làm ngữ cảnh cho Bước 02)**:
   - Danh sách luồng dữ liệu chính.
   - Danh sách 3-7 điểm nghẽn ưu tiên xử lý.
   - Danh sách cảnh báo tương thích Cloudflare (Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)).

---
## TÀI LIỆU README.MD GỐC CỦA DỰ ÁN
```markdown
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
  - **Cloudflare Edge Production (`src/worker.ts` + `src/worker/honoApp.ts`):** `hono` `^4.13.23` chạy trên Cloudflare Workers (`compatibility_date: 2026-12-01`, cờ `nodejs_compat`), Durable Object `ZpdRoomDO` (WebSocket Hibernation API).
  - **Local / AI Studio Runtime (`server.ts` + `server/*.ts`):** `express` `^4.21.2`, `ws` `^8.23.0`, `tsx` `^4.21.0`, `dotenv` `^17.2.3`.
  - **AI Adapter tùy chọn:** `@google/gen

... [README đã được rút gọn bớt phần dư để tối ưu context]
```
```

### Kết quả tóm tắt từ Google AI Studio
_Chưa ghi nhận kết quả cho bước này._

---

## Prompt 02: Ma trận Code Thuần vs. AI Agent
- **Trạng thái:** pending
- **Cập nhật lần cuối:** 2026-12-04T16:31:35.091Z

### Prompt đã sinh
```markdown
# VAI TRÒ: KIẾN TRÚC SƯ HỆ THỐNG CLOUDFLARE EDGE & GOOGLE AI AGENT
Dự án mục tiêu: Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)
Hạ tầng Cloudflare kích hoạt: Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)
Ngưỡng bảo vệ độ trễ Edge (Timeout Guard): 3000ms
Chính sách chống lạm dụng AI: CÂN BẰNG (Balanced): Tách bạch rõ Code thuần (65-75% tính năng) với Gemini Single-Call JSON & AI Agent (25-35% tính năng). Không dùng LLM cho tác vụ deterministic.
Chiến lược phân tầng Model: Model mặc định: gemini-2.5-flash (tối ưu độ trễ Edge & chi phí). Chỉ nâng cấp lên Pro cho tác vụ lập kế hoạch đa bước nếu thật sự cần thiết.

## RÀNG BUỘC KỸ THUẬT BẮT BUỘC
1. Tuyệt đối KHÔNG dùng thư viện Node.js thuần (fs, net, tls, node:crypto, speakeasy); mọi mã backend phải chạy chuẩn Web Standards API / Web Crypto API trên Cloudflare Workers.
2. Tách bạch tuyệt đối giữa Code thuần (CRUD, validate, auth, math, state machine) và AI Agent (suy luận đa bước, Tool Calling, dữ liệu phi cấu trúc).
3. Mọi lời gọi AI vượt ngưỡng 3000ms phải chuyển sang Streaming (SSE) hoặc chạy nền qua ctx.waitUntil().

---
## NGỮ CẢNH TỪ CÁC BƯỚC TRƯỚC
(Chưa có kết quả tóm tắt từ bước trước — hãy bám sát README.md và mã nguồn hiện tại trong Workspace.)

---
## NHIỆM VỤ BƯỚC 02: LẬP MA TRẬN CODE THUẦN VS. AI AGENT
Dựa trên kết quả kiểm toán ở Bước 01 và chính sách "balanced", hãy phân loại **100% tính năng** của dự án "Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)" vào đúng 3 nhóm dưới đây (không bỏ sót tính năng nào):

1. **Nhóm A — 100% Code Thuần (Deterministic Logic)**:
   - Auth, RBAC, CRUD D1 SQL, Validation (Zod), tính toán công thức, lọc/tìm kiếm xác định, State Machine.
   - Yêu cầu: KHÔNG gọi LLM ở nhóm này để đảm bảo độ trễ < 20ms và chi phí = $0.
2. **Nhóm B — Gemini Single-Call JSON (1-Shot Structured Output)**:
   - Tác vụ phân loại, trích xuất thực thể từ văn bản phi cấu trúc, chuẩn hóa dữ liệu đầu vào với `responseSchema`.
   - Đề xuất dùng `gemini-2.5-flash` kết hợp cache kết quả lặp trên Cloudflare KV.
3. **Nhóm C — Google AI Agent Đa Bước (Tool Use / Function Calling)**:
   - Chỉ dành cho tác vụ cần lập kế hoạch động, gọi nhiều tool nối tiếp hoặc tổng hợp đa nguồn.

## ĐỊNH DẠNG ĐẦU RA BẮT BUỘC (Để hệ thống đo Telemetry tự động)
Hãy xuất bảng Ma trận kèm dòng tổng kết chính xác theo mẫu sau:
- `Nhóm A (Code thuần): <số lượng> tính năng`
- `Nhóm B (Single-Call AI): <số lượng> tính năng`
- `Nhóm C (AI Agent): <số lượng> tính năng`
- `Tỷ lệ AI: <phần trăm>%` (Cảnh báo nếu vượt quá 40%!)
- Đề xuất thêm tối đa 2 cơ hội tự động hóa có ROI cao đang bị bỏ sót trong README.
```

### Kết quả tóm tắt từ Google AI Studio
_Chưa ghi nhận kết quả cho bước này._

---

## Prompt 03: Kiến trúc Cầu nối Google AI & Cloudflare
- **Trạng thái:** pending
- **Cập nhật lần cuối:** 2026-12-04T16:31:35.091Z

### Prompt đã sinh
```markdown
# VAI TRÒ: KIẾN TRÚC SƯ HỆ THỐNG CLOUDFLARE EDGE & GOOGLE AI AGENT
Dự án mục tiêu: Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)
Hạ tầng Cloudflare kích hoạt: Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)
Ngưỡng bảo vệ độ trễ Edge (Timeout Guard): 3000ms
Chính sách chống lạm dụng AI: CÂN BẰNG (Balanced): Tách bạch rõ Code thuần (65-75% tính năng) với Gemini Single-Call JSON & AI Agent (25-35% tính năng). Không dùng LLM cho tác vụ deterministic.
Chiến lược phân tầng Model: Model mặc định: gemini-2.5-flash (tối ưu độ trễ Edge & chi phí). Chỉ nâng cấp lên Pro cho tác vụ lập kế hoạch đa bước nếu thật sự cần thiết.

## RÀNG BUỘC KỸ THUẬT BẮT BUỘC
1. Tuyệt đối KHÔNG dùng thư viện Node.js thuần (fs, net, tls, node:crypto, speakeasy); mọi mã backend phải chạy chuẩn Web Standards API / Web Crypto API trên Cloudflare Workers.
2. Tách bạch tuyệt đối giữa Code thuần (CRUD, validate, auth, math, state machine) và AI Agent (suy luận đa bước, Tool Calling, dữ liệu phi cấu trúc).
3. Mọi lời gọi AI vượt ngưỡng 3000ms phải chuyển sang Streaming (SSE) hoặc chạy nền qua ctx.waitUntil().

---
## NGỮ CẢNH TỪ CÁC BƯỚC TRƯỚC
(Chưa có kết quả tóm tắt từ bước trước — hãy bám sát README.md và mã nguồn hiện tại trong Workspace.)

---
## NHIỆM VỤ BƯỚC 03: THIẾT KẾ KIẾN TRÚC CẦU NỐI GOOGLE AI & CLOUDFLARE EDGE
Từ Ma trận phân tách ở Bước 02, hãy thiết kế bản đặc tả kiến trúc tích hợp chuẩn Production cho "Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)":

1. **Cầu nối Edge-to-AI (Zero Node.js Dependencies)**:
   - Dùng chuẩn `fetch` REST API tới Vertex AI Agent Platform / Gemini API (`generativelanguage.googleapis.com` hoặc Vertex endpoint), tuyệt đối tương thích Cloudflare Workers.
   - Quản lý API Key / Service Account Token qua `wrangler secret put` (`env.GEMINI_API_KEY` hoặc OAuth2 JWT ký bằng `crypto.subtle`), KHÔNG lộ ra client.
2. **Chiến lược Độ trễ & Lưu trữ Cloudflare**:
   - Nếu ước tính thời gian chạy > `3000ms`: thiết kế luồng **Streaming SSE** (`TransformStream`) trả token theo thời gian thực về React UI.
   - Tác vụ hậu xử lý/ghi log/cập nhật trạng thái: chạy nền qua `ctx.waitUntil(...)`.
   - Thiết kế tầng Cache trên Cloudflare KV (hash prompt + params bằng SHA-256) với TTL hợp lý để giảm 40-70% chi phí API.
   - Lưu log hội thoại/artifact lớn trên Cloudflare R2 và chỉ lưu metadata + index vào D1.
3. **Đặc tả Danh sách Tools (TypeScript Function Declarations)**:
   - Liệt kê chi tiết từng Tool cho Nhóm C (tên hàm, Zod/JSON schema tham số, hàm Code thuần thực thi bên dưới, và giới hạn quyền truy cập dữ liệu).
```

### Kết quả tóm tắt từ Google AI Studio
_Chưa ghi nhận kết quả cho bước này._

---

## Prompt 04: Sinh mã nguồn MVP & Cơ chế Fallback
- **Trạng thái:** pending
- **Cập nhật lần cuối:** 2026-12-04T16:31:35.091Z

### Prompt đã sinh
```markdown
# VAI TRÒ: KIẾN TRÚC SƯ HỆ THỐNG CLOUDFLARE EDGE & GOOGLE AI AGENT
Dự án mục tiêu: Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)
Hạ tầng Cloudflare kích hoạt: Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)
Ngưỡng bảo vệ độ trễ Edge (Timeout Guard): 3000ms
Chính sách chống lạm dụng AI: CÂN BẰNG (Balanced): Tách bạch rõ Code thuần (65-75% tính năng) với Gemini Single-Call JSON & AI Agent (25-35% tính năng). Không dùng LLM cho tác vụ deterministic.
Chiến lược phân tầng Model: Model mặc định: gemini-2.5-flash (tối ưu độ trễ Edge & chi phí). Chỉ nâng cấp lên Pro cho tác vụ lập kế hoạch đa bước nếu thật sự cần thiết.

## RÀNG BUỘC KỸ THUẬT BẮT BUỘC
1. Tuyệt đối KHÔNG dùng thư viện Node.js thuần (fs, net, tls, node:crypto, speakeasy); mọi mã backend phải chạy chuẩn Web Standards API / Web Crypto API trên Cloudflare Workers.
2. Tách bạch tuyệt đối giữa Code thuần (CRUD, validate, auth, math, state machine) và AI Agent (suy luận đa bước, Tool Calling, dữ liệu phi cấu trúc).
3. Mọi lời gọi AI vượt ngưỡng 3000ms phải chuyển sang Streaming (SSE) hoặc chạy nền qua ctx.waitUntil().

---
## NGỮ CẢNH TỪ CÁC BƯỚC TRƯỚC
(Chưa có kết quả tóm tắt từ bước trước — hãy bám sát README.md và mã nguồn hiện tại trong Workspace.)

---
## NHIỆM VỤ BƯỚC 04: SINH MÃ NGUỒN MVP & CƠ CHẾ GRACEFUL FALLBACK
Hãy viết mã nguồn TypeScript sạch, modular, không phá vỡ các route và UI hiện có của dự án "Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)":

1. **Cô lập hoàn toàn tầng AI vào `/src/services/agent/`**:
   - `agentClient.ts`: Wrapper gọi Gemini/Vertex REST API trên Edge với `AbortController` tôn trọng chặt chẽ Timeout Guard `3000ms`.
   - `schemas.ts`: Ép buộc `generationConfig.responseMimeType = "application/json"` và `responseSchema` chặt chẽ cho Nhóm B & Nhóm C.
   - `tools.ts`: Implement các Tool thuần TypeScript (parameterized D1 queries, validation) chỉ đọc/ghi đúng phạm vi được cấp phép.
   - `fallback.ts`: **Cơ chế Graceful Fallback bắt buộc** — khi AI trả về HTTP 429/5xx, timeout > `3000ms`, hoặc JSON sai schema, hệ thống tự động chuyển về xử lý bằng Code thuần (rule-based fallback) và gắn cờ `degradedMode: true` thay vì làm sập luồng người dùng.
2. **Cập nhật Endpoint & UI tối thiểu**:
   - Tạo route `/api/agent/execute` hỗ trợ SSE Streaming (nếu cần) và validation đầu vào.
   - Giữ nguyên 100% tính năng Code thuần Nhóm A.

Hãy trình bày rõ cấu trúc file tạo mới/chỉnh sửa và code hoàn chỉnh cho từng file.
```

### Kết quả tóm tắt từ Google AI Studio
_Chưa ghi nhận kết quả cho bước này._

---

## Prompt 05: Bảo mật, Giám sát & Triển khai
- **Trạng thái:** pending
- **Cập nhật lần cuối:** 2026-12-04T16:31:35.091Z

### Prompt đã sinh
```markdown
# VAI TRÒ: KIẾN TRÚC SƯ HỆ THỐNG CLOUDFLARE EDGE & GOOGLE AI AGENT
Dự án mục tiêu: Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)
Hạ tầng Cloudflare kích hoạt: Cloudflare Workers (Edge Compute), Cloudflare D1 (SQLite), Cloudflare KV (Session/Cache), Cloudflare R2 (Object Storage)
Ngưỡng bảo vệ độ trễ Edge (Timeout Guard): 3000ms
Chính sách chống lạm dụng AI: CÂN BẰNG (Balanced): Tách bạch rõ Code thuần (65-75% tính năng) với Gemini Single-Call JSON & AI Agent (25-35% tính năng). Không dùng LLM cho tác vụ deterministic.
Chiến lược phân tầng Model: Model mặc định: gemini-2.5-flash (tối ưu độ trễ Edge & chi phí). Chỉ nâng cấp lên Pro cho tác vụ lập kế hoạch đa bước nếu thật sự cần thiết.

## RÀNG BUỘC KỸ THUẬT BẮT BUỘC
1. Tuyệt đối KHÔNG dùng thư viện Node.js thuần (fs, net, tls, node:crypto, speakeasy); mọi mã backend phải chạy chuẩn Web Standards API / Web Crypto API trên Cloudflare Workers.
2. Tách bạch tuyệt đối giữa Code thuần (CRUD, validate, auth, math, state machine) và AI Agent (suy luận đa bước, Tool Calling, dữ liệu phi cấu trúc).
3. Mọi lời gọi AI vượt ngưỡng 3000ms phải chuyển sang Streaming (SSE) hoặc chạy nền qua ctx.waitUntil().

---
## NGỮ CẢNH TỪ CÁC BƯỚC TRƯỚC
(Chưa có kết quả tóm tắt từ bước trước — hãy bám sát README.md và mã nguồn hiện tại trong Workspace.)

---
## NHIỆM VỤ BƯỚC 05: BẢO MẬT, GIÁM SÁT TELEMETRY & TRIỂN KHAI PRODUCTION
Hoàn thiện lớp phòng thủ và vận hành cho "Tài liệu Kiến trúc Kỹ thuật — Toán Học Khai Sáng (`toankhaisang.app`)" trước khi đưa lên Cloudflare Production:

1. **Bảo mật & Chống Prompt Injection**:
   - Viết middleware lọc và chuẩn hóa input (Input Sanitization, giới hạn độ dài ký tự, chặn ký tự điều khiển) trước khi đưa vào prompt.
   - Cấu hình `safetySettings` / Model Armor và kiểm tra quyền sở hữu dữ liệu (Row-level Authorization) trong mọi Tool trước khi thực thi.
   - Thiết lập Rate Limiting trên Cloudflare KV theo IP/User.
2. **Giám sát Chi phí Token & Độ trễ Edge**:
   - Ghi nhận `promptTokenCount`, `candidatesTokenCount`, `latencyMs`, `fallbackTriggered` bất đồng bộ vào bảng `ai_usage_logs` trong Cloudflare D1 thông qua `ctx.waitUntil()`.
   - Cảnh báo khi độ trễ p95 tiệm cận `3000ms` hoặc chi phí ngày vượt ngưỡng.
3. **Bộ Test Case & Checklist `wrangler deploy`**:
   - Viết test case kiểm chứng: (a) Happy path AI trả JSON đúng schema, (b) Timeout/Lỗi AI kích hoạt Graceful Fallback về Code thuần thành công, (c) Prompt Injection bị chặn.
   - Liệt kê từng lệnh `wrangler d1 migrations apply`, `wrangler secret put`, và `wrangler deploy` chính xác theo `wrangler.jsonc`.
```

### Kết quả tóm tắt từ Google AI Studio
_Chưa ghi nhận kết quả cho bước này._


---

## Phụ lục: README.md gốc của dự án
```markdown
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
  - **Cloudflare Edge Production (`src/worker.ts` + `src/worker/honoApp.ts`):** `hono` `^4.13.23` chạy trên Cloudflare Workers (`compatibility_date: 2026-12-01`, cờ `nodejs_compat`), Durable Object `ZpdRoomDO` (WebSocket Hibernation API).
  - **Local / AI Studio Runtime (`server.ts` + `server/*.ts`):** `express` `^4.21.2`, `ws` `^8.23.0`, `tsx` `^4.21.0`, `dotenv` `^17.2.3`.
  - **AI Adapter tùy chọn:** `@google/genai` `^3.6.1` (chỉ gọi ở tầng server/worker khi chính sách AI bật `selective_ai` và có `GEMINI_API_KEY`).

## 2.2. Hạ tầng Cloudflare & Bindings (`wrangler.jsonc`)
| Dịch vụ | Binding / Cấu hình | Định danh thực tế trong `wrangler.jsonc` | Vai trò |
| :--- | :--- | :--- | :--- |
| **Workers + Static Assets** | `ASSETS` (`./dist`) | `toankhaisang-edge` (`main: src/worker.ts`, `not_found_handling: single-page-application`, `placement.mode: smart`) | Phục vụ SPA React và định tuyến `/api/*`, `/ws/zpd-whiteboard` |
| **Cloudflare D1 (SQLite Edge)** | `DB` (`migrations_dir: cloudflare`) | `toan-hoc-khai-sang-85f075-0262645-db` (vùng `apac`) | Lưu trữ quan hệ & JSON collections (18 nhóm bảng trong `schema.sql`) |
| **Cloudflare Workers KV** | `KV` | `toan-hoc-khai-sang-85f075-0262645-kv` (TTL mặc định `300s`) | Hot-cache API đọc nhanh, cache JWKS Google, rate-limit cố định theo IP, cache phản hồi AI |
| **Cloudflare R2** | `R2` | `toan-hoc-khai-sang-85f075-0262645-r2` (`https://media.toankhaisang.app`) | Lưu file tải lên (`/api/upload`, `/api/files/*`) & checkpoint bảng trắng `zpd-checkpoints/*` |
| **Durable Objects** | `ZPD_ROOM` (`new_sqlite_classes: ZpdRoomDO`) | Class `ZpdRoomDO` (`src/worker/zpdRoomDO.ts`) | Trạng thái nóng realtime lớp 4 bảng, WebSocket Hibernation, Radar ZPD, phòng học |
| **Cron Triggers** | `triggers.crons` | `*/10 * * * *` và `0 12 * * SUN` | Quét nhắc lịch học trước 10 phút & tổng hợp báo cáo ZPD Chủ nhật hàng tuần |
| **Cloudflare Calls SFU / TURN / RealtimeKit** | Vars + Secrets | `CLOUDFLARE_CALLS_APP_ID`, `CLOUDFLARE_REALTIMEKIT_APP_ID` | Truyền âm thanh/video lớp học đa bảng & sinh ICE/TURN vượt NAT |
| **Cloudflare Stream Live** | Vars + Secrets | `toan-khai-sang-live` (`CLOUDFLARE_STREAM_LIVE_INPUT_UID`) | Nhận luồng WebRTC WHIP, phát đa kênh RTMP (YouTube/Facebook/TikTok), nhận webhook Auto-VOD |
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
│   ├── worker/                 # Module Edge Cloudflare Workers (Pure Web Standard)
│   │   ├── honoApp.ts          # Router Hono v2 cho ZPD v2.0, Simulcast, Exam Print Templates + ủy quyền legacy
│   │   ├── edgeAuth.ts         # Xác thực Firebase JWT (JWKS), ADMIN_TOKEN, RBAC 5 vai trò, Rate-limit KV, Turnstile, HMAC
│   │   ├── zpdRoomDO.ts        # Durable Object phòng học 4 bảng (WebSocket Hibernation, Radar, Checkpoint)
│   │   └── cloudflareMedia.ts  # Proxy TURN, Calls SFU, Stream Live WHIP/Outputs, kiểm tra Webhook Stream
│   ├── worker.ts               # Entrypoint Cloudflare Worker (fetch + scheduled cron + D1/KV/R2 handlers)
│   ├── components/             # ~75 React UI components (Classroom, ERP/CMS Admin, Exam Studio, 3D, Store, Live)
│   ├── services/               # Client API services & interceptor tự gắn Firebase Bearer Token (authFetch.ts)
│   ├── stores/                 # External store tách lát cắt chống re-render chéo (zpdClassroomSlices.ts)
│   ├── hooks/                  # Custom hooks (useOnlineStatus, usePWAInstall)
│   ├── types/                  # Khai báo TypeScript theo từng miền nghiệp vụ (app, erpPosSystem, zpdWhiteboard...)
│   ├── utils/                  # Tiện ích thuần (xuất PDF/Word/CSV, QR SVG, Casio engine, toán 3D, lazy retry)
│   ├── data/                   # Dữ liệu khởi tạo chuẩn (content, handbookCatalog, interactiveMathScripts, zpdClassroomData)
│   └── assets/images/          # Ảnh tĩnh sản phẩm máy tính & minh họa giáo dục
├── server/                     # Các module phụ trợ cho Node/Express local runtime
│   ├── securityGuard.ts        # Xác thực Firebase X.509, RBAC middleware, rate limiter, chống prompt-injection, atomic write
│   ├── fullstackRoutes.ts      # Route đồng bộ Layer 1–6 (RBAC, Audit, AI Policy, VietQR webhook, ZPD Mastery, Media)
│   ├── cloudflareBridge.ts     # Kết nối thử nghiệm/đồng bộ D1, KV, R2, SFU, TURN từ Express
│   ├── liveSuiteBridge.ts      # Quản lý trạng thái Live Watch, WHIP proxy, Clip/Zalo digest, chấm thi Meet
│   └── aiPolicyStore.ts        # Lưu trữ local chính sách công tắc AI
├── server.ts                   # Máy chủ Express + WebSocket + Vite dev server (cổng 3000)
├── cloudflare/                 # Migration D1 được khai báo trong wrangler.jsonc (0002–0004, d1-schema.sql, r2-cors)
├── migrations/                 # Bản sao migration SQL append-only (0002–0004)
├── public/                     # PWA icons, tài sản công khai
├── docs/                       # Tài liệu vận hành & hướng dẫn chạy Cloudflare local
├── schema.sql                  # Schema D1 tổng hợp idempotent (18 nhóm bảng)
├── firestore.rules             # Quy tắc bảo mật Firestore (default-deny, kiểm tra schema từng trường)
├── wrangler.jsonc              # Cấu hình Cloudflare Workers, D1, KV, R2, Durable Objects, Cron
└── vite.config.ts              # Cấu hình Vite + Tailwind v4 + VitePWA Workbox
```

## 3.2. Danh sách API Routes & Endpoints quan trọng

> **Ghi chú kiến trúc song song:** Các nhóm có ký hiệu `[Edge]` chạy trên Cloudflare Worker (`src/worker.ts` / `src/worker/honoApp.ts`); ký hiệu `[Express]` chạy trên `server.ts` / `server/fullstackRoutes.ts`.

### A. Hệ thống, Xác thực, RBAC & Quản trị AI
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health`, `/api/system/health-deep` | `[Edge / Express]` | Kiểm tra sức khỏe dịch vụ & thông số phòng/bảo mật |
| `GET` | `/api/me` | `[Edge + Express]` | Trả thông tin người dùng & vai trò RBAC hiện tại |
| `GET` | `/api/auth/verify-admin` | `[Express]` | Xác minh tài khoản Google Quản trị viên cho cổng `/admin` |
| `GET/POST/PUT` | `/api/admin/rbac` | `[Edge + Express]` | Danh sách & gán vai trò RBAC 5 cấp (Admin only) |
| `GET` | `/api/admin/audit-logs`, `/api/admin/cron-logs` | `[Edge + Express]` | Tra cứu nhật ký kiểm toán bất biến & lịch sử chạy Cron |
| `GET/PUT` | `/api/admin/ai-policy` | `[Edge + Express]` | Đọc/cập nhật chế độ `deterministic_only` / `selective_ai` và công tắc 5 module AI |
| `POST` | `/api/admin/ai-policy/self-test` | `[Edge + Express]` | Chạy bộ kiểm thử tự động xác nhận lõi Code Thuần `< 5ms` |
| `GET/POST` | `/api/system/seed-summary`, `/api/system/seed-all`, `/api/system/clear-sample-data` | `[Express]` | Xem tóm tắt, nạp đầy đủ dữ liệu mẫu FE+BE hoặc xoá dữ liệu mẫu (giữ nguyên cấu hình CMS/giao diện Frontend) |

### B. CMS Frontend, Tuyển sinh, Học vụ, Thư viện & Video
| Method | Path | Runtime | Chức năng |
| :--- | :--- | :--- | :--- |
| `GET/PUT/POST` | `/api/cms`, `/api/cms/reset` | `[Edge + Express]` | Đọc/cập nhật nội dung trang chủ, liên hệ, giao diện (màu, logo, ẩn/hiện section) |
| `GET/PUT` | `/api/academy` | `[Edge + Express]` | Quản lý danh sách giáo viên, học sinh, phụ huynh, nhóm học & lịch học |
| `POST/GET` | `/api/academy/quick-join`, `/api/academy/reminders/check`, `/api/academy/schedules/:scheduleId/ics` | `[Express]` | Vào lớp nhanh theo email, gửi email nhắc lịch T-10m, tải lịch `.ics` |
| `POST/GET` | `/api/booking`, `/api/bookings`, `/api/leads/summary` | `[Edge + Express]` | Nhận đơn đăng ký học thử (có Turnstile/rate-limit) & đồng bộ Google Form |
| `GET/PUT/POST` | `/api/integrations/google-form`, `/api/integrations/google-form/test` | `[Express]` | Cấu hình & kiểm thử bắn dữ liệu sang Google Form -> Google Sheets |
| `GET/POST/PUT/DELETE` | `/api/library`, `/api/library/resources(/:id)`, `/api/library/folders(/:id)` | `[Edge + Express]` | CRUD tài liệu & thư mục học tập (chia sẻ trung tâm & cá nhân) |
| `POST/GET/DELETE` | `/api/upload`, `/api/files`, `/api/files/:key` | `[Edge]` | Tải tệp lên Cloudflare R2 (tối đa 25MB), liệt kê & phát tệp |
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
| `GET` | `/api/erp/bootstrap` | `[Edge D1 + Express]` | Tải toàn bộ dữ liệu ERP (catalog, đơn hàng, sổ quỹ, thuế, chiến dịch, affiliate, giáo án, thông báo); che PII nếu chưa là Admin |
| `POST/PUT/PATCH` | `/api/erp/pos/orders(/:id)`, `/api/erp/catalog(/:id)`, `/api/erp/cashbook`, `/api/erp/campaigns(/:id)`, `/api/erp/affiliates/*`, `/api/erp/teacher-work/*`, `/api/erp/notifications/read` | `[Express]` | Toàn bộ nghiệp vụ POS, cập nhật tồn kho/đơn, thu chi sổ quỹ, chiến dịch, hoa hồng affiliate, giáo án/nhật ký GV |
| `POST/GET` | `/api/orders/checkout`, `/api/orders`, `/api/webhooks/vietqr` | `[Edge + Express]` | Tạo đơn hàng chuẩn hóa & đối soát tự động webhook VietQR (HMAC-SHA256, chống trùng `external_tx_id`) |
| `GET/POST/PUT/PATCH/DELETE` | `/api/cloudflare/media/config`, `/api/cloudflare/media/settings`, `/api/cloudflare/turn/credentials`, `/api/cloudflare/sfu/*`, `/api/cloudflare/stream/outputs(/:uid)`, `/api/cloudflare/stream/webhook` | `[Edge + Express]` | Cấu hình Cloudflare Realtime SFU/TURN, quản lý đầu ra Stream Simulcast & nhận webhook Auto-VOD (HMAC-SHA256) |
| `GET/POST/PUT` | `/api/live-suite/state`, `/api/live-suite/session`, `/api/live-suite/whip/proxy`, `/api/live-suite/watch/chat`, `/api/live-suite/watch/leads`, `/api/live-suite/clips/generate`, `/api/live-suite/zalo-digest/generate` | `[Edge + Express]` | Vận hành phiên livestream công khai, proxy SDP WHIP, chat trực tiếp, thu lead, tạo clip 9:16 & bản tin Zalo |
| `GET/POST/PATCH` | `/api/upgrade-proposals(/:id/*)`, `/api/platform/config`, `/api/principal/*`, `/api/parent/*` | `[Edge / Express]` | Đề xuất nâng cấp có SLA, cấu hình quản trị nền tảng, radar hiệu trưởng, thông báo phụ huynh |

---

# 4. Mô hình Dữ liệu & Lưu trữ (Data Schema)

## 4.1. Cơ sở dữ liệu Cloudflare D1 (`schema.sql` & `cloudflare/0002..0004`)
D1 sử dụng SQLite tại vùng APAC với 18 nhóm bảng (dùng `CREATE TABLE IF NOT EXISTS`, chiến lược migration chỉ mở rộng):

1. **Nhóm Collection & Hạ tầng Edge:**
   - `tks_d1_collections` (`collection_key` PK, `domain_tier`, `category`, `payload_json`, `record_count`, `size_bytes`, `sha256_hash`, `is_public_kv_safe`, `updated_at`): Lưu JSON các miền cấu hình lớn (`cms_config`, `academy_state`, `erp_bootstrap`, `platform_config`, `commerce_store`, `live_suite_state`, `ai_governance_policy`...).
   - `tks_kv_cache_index` (`kv_key` PK, `source_collection`, `ttl_seconds`, `is_public_safe`, `last_warmed_at`).
   - `tks_r2_media_objects` (`object_key` PK, `bucket_name`, `source_collection`, `original_name`, `content_type`, `size_bytes`, `public_url`, `sha256_hash`).
   - `tks_migration_runs`, `tks_scheduled_jobs_log`: Nhật ký đồng bộ dữ liệu & lịch sử thực thi Cron.
2. **Nhóm Học liệu, Tuyển sinh, Video & Đề thi:**
   - `tks_library_folders` (`id` PK, `parent_id` tham chiếu phân cấp, `grade`, `sort_order`) $\leftarrow$ 1:N $\rightarrow$ `tks_library_resources` (`id` PK, `folder_id`, `r2_object_key`, `file_url`, `payload_json`, `is_published`).
   - `tks_bookings` (`id` PK, `ticket_code`, `student_name`, `phone`, `grade`, `package_name`, `status`).
   - `tks_recordings` (`id` PK, `title`, `video_url`, `r2_object_key`, `status`, `payload_json`).
   - `tks_exam_templates` (`id` PK) $\leftarrow$ 1:N $\rightarrow$ `tks_exam_assignments` (`id` PK, `template_id`, `due_at`, `status`) $\leftarrow$ 1:N $\rightarrow$ `tks_exam_submissions` (`id` PK, `assignment_id`, `student_name`, `score`, `approval_status`).
   - `exam_print_templates` (`id` PK, `owner_email`, `paper_size` `A4|A5`, `orientation`, `columns_count`, `payload_json`, `is_default`).
   - `tks_upgrade_proposals` (`id` PK, `category`, `priority`, `status`, `payload_json`).
3. **Nhóm Phân quyền, Kiểm toán & Đơn hàng Thanh toán:**
   - `tks_users_rbac` (`uid` PK, `email` UNIQUE, `role`, `status`, `version`).
   - `tks_audit_logs` (`id` PK, `actor_email`, `actor_role`, `action`, `target_table`, `target_id`, `diff_json`, `ip_hash`, `created_at` — chỉ ghi nối thêm).
   - `tks_orders` (`id` PK, `order_code` UNIQUE, `buyer_name`, `items_json`, `subtotal_vnd`, `discount_vnd`, `total_vnd`, `payment_method`, `payment_status`, `affiliate_code`, `version`, `paid_at`) $\leftarrow$ 1:N theo `order_code` $\rightarrow$ `tks_payments` (`id` PK, `order_code`, `provider`, `external_tx_id` UNIQUE, `amount_vnd`, `raw_payload_json`).
4. **Nhóm Lớp học ZPD v2.0 & Phát sóng:**
   - `tks_live_sessions` (`session_id` PK, `room_id`, `transport_mode`, `share_policy`, `youtube_live_url`, `facebook_live_url`, `cloudflare_hls_url`).
   - `live_simulcast_channels` (`id` PK, `channel_group` `teacher_personal|center_toankhaisang`, `platform`, `cf_output_id`, `public_watch_url`, `is_enabled`).
   - `tks_zpd_mastery` (`id` PK, UNIQUE `(student_email, topic_key)`, `mastery_score`, `zpd_zone`, `attempts_count`, `version`).
   - `zpd_events` (`event_id` PK, `session_id`, `room_id`, `student_id`, `group_id`, `problem_id`, `event_type`, `scaffold_level`, `duration_ms`, `payload_json`, `created_at` Unix ms).
   - `student_skill_mastery` (PK `(student_id, skill_id)`, `mastery_state` `LOCKED|ASSISTED_YELLOW|MASTERED_BLUE`, `last_scaffold_used`, `twin_pass_count`, `autonomy_score`, `updated_at` Unix ms).

## 4.2. Cloud Firestore (`firestore.rules`) & Local JSON Files (Dev)
- **Firestore collections:** `admins`, `users`, `enrollments`, `roadmaps`, `knowledge_proposals`, `audit_logs`, `site_cms`, `zpd_sessions`, `zpd_class_requests`, `teachers_roster`, `students_roster`, `parents_roster`, `study_groups`, `class_schedules`, `library_resources`, `library_folders`, `class_recordings`, `youtube_publish_config`, `platform_governance_config`, `handbook_annotations`, `upgrade_proposals`, `referral_attributions`. Toàn bộ được khóa bằng luật kiểm tra đầy đủ key/kiểu/độ dài.
- **Tệp JSON nguyên tử cục bộ (chỉ dùng khi chạy Express `server.ts`):** `.tks-cms-state.json`, `.tks-erp-pos-state.json`, `.tks-live-suite.json`, `.tks-moet-templates.json`, `.tks-online-assignments.json`, `.tks-online-submissions.json`, `.tks-ai-agent-licenses.json`, `.tks-upgrade-proposals.json`, `.tks-sample-data-status.json`, `data/fullstack-store.json` (ghi bằng `writeJsonFileAtomic` qua file `.tmp` + `renameSync`).

## 4.3. Dữ liệu trên KV, R2, Durable Object & LocalStorage
- **Cloudflare KV:**
  - Hot-cache dữ liệu đọc (TTL mặc định `300s`, tự xóa khi ghi): `cache:collection:*`, `cache:library:all`, `cache:bookings:list`, `cache:recordings:list`, `cache:orders:list`, `cache:exam:templates|assignments|submissions`, `cache:files:*`, `cache:admin:ai_policy`, `cache:cloudflare:media:config`.
  - Xác thực & Chống lạm dụng: `cache:auth:firebase_jwks_v1` (TTL `3600s`), `rl:<bucket>:<ipHash>:<windowSlot>` (rate limit), `ai:cache:<namespace>:<promptHash>` (cache câu trả lời AI).
- **Cloudflare R2:**
  - Tệp người dùng tải lên theo tiền tố an toàn (`uploads/`, `recordings/`, `clips/`, `worksheets/`, `exams/`, `media/`), phát qua `GET /api/files/*` (`Cache-Control: public, max-age=86400`).
  - Bản sao lưu trạng thái bảng trắng theo chu kỳ 50 thao tác: `zpd-checkpoints/<roomId>/v<version>.json`.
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
1. **Độ lệch tính năng giữa Express (`server.ts`) và Cloudflare Edge (`src/worker.ts`):**
   - Nhiều API quản trị & ERP chi tiết (`/api/auth/verify-admin`, `/api/system/seed-all`, `/api/system/clear-sample-data`, các mutation `/api/erp/pos/orders`, `/api/erp/cashbook`, `/api/erp/catalog`, `/api/erp/campaigns`, `/api/academy/quick-join`, `/api/zpd/handwriting-to-latex`...) hiện mới có trên Express `server.ts`, còn trên `src/worker.ts` mới dừng ở đọc/ghi collection JSON tổng (`tks_d1_collections`). Việc đồng bộ dữ liệu từ Express lên Cloudflare hiện cần Admin bấm nút thủ công (`/api/cloudflare/migration/push-all`).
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
  - Cloudflare Worker (lưu trên KV theo IP hash): Booking `8 req/5 phút`, Live leads `8 req/5 phút`, Live chat `25 req/5 phút`, TURN/SFU `30 req/5 phút`.
- **Ràng buộc Edge Runtime & Cơ sở dữ liệu:**
  - Không dùng Node.js built-ins trong `src/core/` và `src/worker*`; toàn bộ thuật toán lõi trong `src/core/` phải hoàn tất `< 5ms` để tránh vượt giới hạn CPU Time của Cloudflare Workers.
  - Không ghi trực tiếp vào D1 cho từng sự kiện chuột/nhịp tim realtime; dữ liệu nóng nằm trong `ZpdRoomDO`, chỉ đồng bộ sự kiện học tập/kết quả xuống D1 hoặc checkpoint R2 định kỳ.
  - Truy vấn danh sách trên D1 đều có trần `LIMIT` (`50`–`500` bản ghi) để giữ độ trễ thấp và tránh chạm ngưỡng bộ nhớ Worker.
  - Cache PWA Workbox giới hạn kích thước tệp cache tối đa `15 MB`, chặn fallback HTML cho các đường dẫn `/api/*`, `/ws/*`, `/assets/*`.
```
