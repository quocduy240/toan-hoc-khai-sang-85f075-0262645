# Phân Tích Chuyên Sâu Kiến Trúc & Công Nghệ Xây Dựng `noctorium.vn`

> **Đối tượng phân tích:** `https://noctorium.vn/` (Ngân hàng đề Toán 39.263 câu · Vật lí 10.167 câu · Hoá học 10.049 câu · 842 công cụ minh họa Toán tương tác)  
> **Phương pháp & Công cụ:** Áp dụng quy trình phân tích tĩnh đa tầng dựa trên bằng chứng của **[REA — Reverse Engineer Anything (`morluto/rea`)](https://github.com/morluto/rea)** (`npx rea-agents analyze-javascript-application` trên 16 JS bundle công khai từ Turbopack), kết hợp kiểm tra thụ động HTTP Edge headers, luồng React Server Components (RSC), CSS design tokens, `sitemap.xml`, `robots.txt`, và kiến trúc micro-app tĩnh `/noctorium/cong-cu-tinh/`.  
> **Phạm vi tuân thủ:** Chỉ phân tích các tài nguyên công khai trình duyệt nhận được trên bề mặt công cộng, tuân thủ đầy đủ `robots.txt` (không truy cập `/api/`, `/admin/`, `/ngan-hang`, `/noctorium/kho`).

---

## 1. Tóm Tắt Kiến Trúc Tổng Thể (Executive Architecture)

`noctorium.vn` được xây dựng theo **kiến trúc lai 2 động cơ (Hybrid Dual-Engine Architecture)** cực kỳ thực dụng và thông minh cho sản phẩm EdTech quy mô lớn tại Việt Nam:

```text
                        ┌──────────────────────────────────────────────┐
                        │  Fastly Edge CDN + Google Frontend (HTTP/3)  │
                        │  Firebase Hosting / Firebase App Hosting     │
                        │  Cache: public, max-age=0, s-maxage=300      │
                        └──────────────────────┬───────────────────────┘
                                               │
                 ┌─────────────────────────────┴─────────────────────────────┐
                 ▼                                                           ▼
┌─────────────────────────────────────────┐     ┌────────────────────────────────────────────┐
│  ĐỘNG CƠ 1: Nền tảng chính (Core App)   │     │  ĐỘNG CƠ 2: 842 Micro-Apps Minh Họa Toán   │
│  • Next.js 16.1.6 (App Router + RSC)    │     │  • Tĩnh hoàn toàn (/noctorium/cong-cu-tinh)│
│  • React 19.3.0-canary + Turbopack      │     │  • Nhúng qua <iframe> vào trang SEO Next   │
│  • Tailwind CSS v4 + Radix UI + Lucide  │     │  • Zero-build-step Native ES Modules       │
│  • MathJax 4.1.0 (Lazy-load có điều kiện)│    │  • Import Maps → Three.js 0.160.0 (3D)     │
│  • Firebase Auth, Firestore, Storage,   │     │  • KaTeX 0.16.9 + Math.js 12.4.2           │
│    App Check (reCAPTCHA) & GA4          │     │  • Framework riêng: shared/kich-ban.js     │
│  • Xuất Word MathType & Thanh toán      │     │    + shared/giu-shader.js (Depth-Dashed)   │
└─────────────────────────────────────────┘     └────────────────────────────────────────────┘
```

Điểm đột phá lớn nhất của kiến trúc này:
1. **Tách rời hoàn toàn hệ thống 842 công cụ mô phỏng Toán khỏi chu kỳ biên dịch của Next.js**: mỗi bài minh họa là một ứng dụng tĩnh độc lập viết bằng ES Modules thuần (`app.js` + `bai.js`), được nhúng vào trang Next.js SEO (`/cong-cu/[slug]`) qua `<iframe>`. Thêm 100 công cụ minh họa mới không làm chậm tốc độ build Next.js hay phình bundle chính.
2. **Tối ưu tốc độ hiển thị công thức bằng 2 engine riêng biệt**: trang nội dung/ngân hàng dùng **MathJax 4.1.0** tải lười có điều kiện để xử lý đầy đủ môi trường LaTeX phức tạp, còn các công cụ đồ thị/3D tương tác kéo thả 60fps dùng **KaTeX 0.16.9** để cập nhật công thức tức thì không giật.

---

## 2. Ma Trận Công Nghệ & Bằng Chứng Xác Thực (REA Evidence Matrix)

Mỗi kết luận dưới đây đều gắn trực tiếp với dấu vết kỹ thuật thu được qua quá trình phân tích tĩnh bằng `morluto/rea` (`rea-agents` AST/Semantic/Projection graph) và kiểm tra HTTP/DOM:

| Tầng hệ thống | Công nghệ xác định | Bằng chứng kỹ thuật cụ thể |
| :--- | :--- | :--- |
| **Web Framework** | **Next.js `16.1.6`** (App Router + RSC) | Chuỗi `version:"16.1.6"` trong JS chunk; header `vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch`; payload `self.__next_f.push(...)` (không dùng `__NEXT_DATA__` của Pages Router). |
| **UI Runtime** | **React `19.3.0-canary`** | Chuỗi semver `19.3.0-canary-f93b9fd4-20251217` trong runtime bundle. |
| **Bundler** | **Turbopack** (Production build) | Chunk runtime `/_next/static/chunks/turbopack-0a3ea4702b649e78.js` cùng 16 JS chunks (~1,19 MB tổng chưa nén) và 4 CSS chunks (~278,7 KB). |
| **Hosting & Edge CDN** | **Firebase App Hosting / Hosting** + **Google Frontend** + **Fastly CDN** | Header `server: Google Frontend`, `vary: ..., x-fh-requested-host` (đặc trưng Firebase Hosting), `x-served-by: cache-nrt-rjtt7900045-NRT`, `x-cache: HIT`, `alt-svc: h3=":443"` (HTTP/3 QUIC), `strict-transport-security: max-age=31556926`. |
| **Backend & Cloud SDK** | **Firebase Modular SDK** (`Auth`, `Firestore`, `Storage`, `App Check`, `Analytics`) | 269 tham chiếu Firebase trong bundle gồm `@firebase/auth` (`identitytoolkit.googleapis.com`), `@firebase/firestore` (`firestore.googleapis.com`), `@firebase/storage` (`firebasestorage.googleapis.com`), `@firebase/app-check` (82 tham chiếu `recaptcha`), `@firebase/analytics` (GA4 `G-VB6NW7LHD6`). |
| **CSS & UI Kit** | **Tailwind CSS v4** + **Radix UI** + **Lucide Icons** | Cấu trúc `@layer theme`, biến `--spacing:`, `--color-*`; thuộc tính `data-radix` / `radix-ui`; icon `lucide`. |
| **Typography** | **4 Variable Fonts tự host** qua `next/font/google` | HTTP `Link: rel=preload` cho 10 file `.woff2` thuộc 4 họ chữ: **Archivo**, **Quicksand**, **Montserrat**, **JetBrains Mono** (`--font-archivo`, `--font-mono-chi-muc`). |
| **Toán học (Core App)** | **MathJax `4.1.0`** (Lazy-loaded) | Module `MathJaxProvider` & `napMathJaxNeuCan` tự chèn `https://cdn.jsdelivr.net/npm/mathjax@4.1.0/tex-mml-chtml.js` khi phát hiện `$` trong `[data-mathjax-cham]`. |
| **Toán học (842 Micro-Apps)** | **KaTeX `0.16.9`** + **Math.js `12.4.2`** | Nạp qua jsDelivr CDN bên trong `/noctorium/cong-cu-tinh/tools/*/index.html`. |
| **Đồ họa 3D (Micro-Apps)** | **Three.js `0.160.0`** + `OrbitControls` + Shader Depth tùy chỉnh | Khai báo `<script type="importmap">` trỏ `three@0.160.0/build/three.module.js` và `three/addons/`; kết hợp module riêng `shared/giu-shader.js` xử lý nét liền/nét đứt khuất theo bộ đệm độ sâu. |
| **Xuất tài liệu & Thương mại** | **Word MathType** + API Đơn hàng/Ưu đãi | Các endpoint client gọi tới `/api/payment/orders`, `/api/noctorium/ma-uu-dai`; luồng sản phẩm gồm `/noctorium/kho`, `/noctorium/soan-de`, `/noctorium/bien-dich`. |

### 2.1. Nhật Ký Xác Thực Từ `morluto/rea` (`rea-agents`)
Chạy trực tiếp công cụ phân tích tĩnh `npx -y rea-agents@latest analyze-javascript-application` trên toàn bộ 16 JS chunk công khai của `noctorium.vn` (không thực thi mã, phân tích AST + đồ thị ngữ nghĩa + niêm phong bằng chứng):
- **Parent Evidence ID:** `ev_fb379c5b713bcb1059abe786ec01e17908d7de523e93ee39bf76cebe0199ba7d`
- **Summary View Evidence ID:** `ev_4bd600bf7c8e95dfc8e4851e1c82da4783e0ace02a763bf7062b0c74e355c322`
- **Root Artifact SHA-256:** `700d9efda8638829b59bea60e7305e2012c9001a557ad1aca27328941e53d536`
- **Thống kê phân tích tĩnh:** `16/16` tệp JS phân tích cú pháp hoàn chỉnh (`parse_failures: 0`), tổng `1.226.217` bytes mã nguồn, duyệt **`349.041` nút AST**, trích xuất **`112` phát hiện (findings)**, độ phủ view `111/111` (`complete-within-view`, chế độ tĩnh hoàn toàn — không chạy bootstrap code).

---

## 3. Phân Tích Chuyên Sâu Các Kỹ Thuật Nổi Bật

### 3.1. Cơ Chế Tải Lười MathJax v4.1.0 Thông Minh (`napMathJaxNeuCan`)
Thay vì nạp sẵn thư viện MathJax nặng ngay khi mở trang, `noctorium.vn` xây dựng một `MathJaxProvider` có cơ chế **kiểm tra ngữ cảnh trước khi tải**:
- Đánh dấu vùng chứa công thức bằng thuộc tính DOM `data-mathjax-cham` và loại trừ vùng văn bản thường qua `ignoreHtmlClass: "khong-mathjax|mathjax_ignore"`.
- Hàm `napMathJaxNeuCan()` chỉ kích hoạt tải script `mathjax@4.1.0/tex-mml-chtml.js` khi `innerText` của phần tử đang hiển thị thực sự chứa dấu `$` (và trì hoãn qua `requestIdleCallback` để không chặn luồng chính).
- Tích hợp cơ chế bảo vệ dọn dẹp DOM an toàn khi chuyển trang SPA (`__wisdemyTeardownSafe`, đồng thời hé lộ nền tảng kế thừa/dùng chung lõi kỹ thuật với hệ sinh thái **Wisdemy**).

### 3.2. Hệ Thống Thiết Kế Bìa Vải & CSS Hiện Đại (Editorial Design System)
Điểm rất ấn tượng ở tầng giao diện là tư duy đặt tên token hoàn toàn bằng tiếng Việt có ngữ nghĩa chất liệu in ấn truyền thống, tách biệt rõ ràng trong lớp `.the-gioi-so-tra-cuu`:
- **Bảng màu vật liệu thật:** `--vai-do: #7E0F2E` (bìa vải đỏ rượu), `--vai-do-sau: #68091F`, `--muc-den: #131820` (mực in cắt mạch thị giác), `--giay: #F7F8FA` (nền giấy đọc đề), `--nhu-vang: #E7BE84` (chữ nhũ dập trên bìa).
- **Kỹ thuật CSS thế hệ mới:**
  - Dùng `interpolate-size: allow-keywords` cục bộ trong phạm vi `.the-gioi-so-tra-cuu` (không rò ra `:root`) để tạo hiệu ứng đóng/mở mục lục `height: auto` mượt mà thuần CSS không cần JavaScript đo kích thước.
  - Dùng `color-mix(in srgb, var(--chu-tren-vai) 16%, transparent)` để tạo viền, lưới chấm bi nền (`radial-gradient`) và độ tương phản đồng nhất khi đổi bảng màu.
  - Dùng `font-variant: small-caps` (`font-feature-settings: "smcp" 1`) cho phong cách chữ mục lục sách học thuật.

### 3.3. Kiến Trúc 842 Công Cụ Minh Họa & Kịch Bản Giảng 3D (`cong-cu-tinh`)
Đây là phần kiến trúc đáng học hỏi nhất của `noctorium.vn`, đặc biệt ở nhóm công cụ Hình học Không gian và Ứng dụng Tích phân (ví dụ `/cong-cu/the-tich-thiet-dien` $\rightarrow$ `/noctorium/cong-cu-tinh/tools/cross-section/index.html?dang=the-tich-thiet-dien&kieu=S&co=kieu`):

1. **Tái sử dụng 1 engine cho nhiều dạng bài qua Query String:** Một thư mục công cụ tĩnh (như `derivative-graph`, `cross-section`) phục vụ nhiều trang SEO `/cong-cu/[slug]` khác nhau chỉ bằng tham số `?dang=...&kieu=...`.
2. **Tách biệt 3 lớp cực sạch (Zero-DOM Math Logic):**
   - `shared/kich-ban.js` (`taoKichBan`): Dựng khung giao diện kịch bản giảng từng bước, thanh kéo tham số và đồng bộ chủ đề (`shared/theme.js`, `shared/scene-theme.js`).
   - `bai.js`: Chứa **thuần dữ liệu đề bài, công thức và từng dòng lời giải** (không đụng tới DOM), mỗi dòng lời giải gắn một thẻ trạng thái `lo`.
   - `app.js`: Chỉ lo dựng cảnh 3D **Three.js `0.160.0`** và đọc bước hiện tại (`kb.kq.buoc`) để xoay, cắt thiết diện, hiện trục tọa độ hoặc chia lát mỏng thể tích đồng bộ theo đúng dòng lời giải thầy đang bấm!
3. **Kỹ thuật Nét Liền / Nét Đứt Tự Động Bằng Depth Buffer (`shared/giu-shader.js`):**
   - Trong chú thích mã nguồn công cụ 3D nêu rõ nguyên lý: *"chỗ nhìn thấy vẽ liền, chỗ bị khối che vẽ đứt — khối ghi độ sâu trước, nét so độ sâu với nó"*.
   - Thay vì chỉ tính tích vô hướng pháp tuyến mặt phẳng (vốn chỉ đúng cho đa diện phẳng), kỹ thuật ghi depth-pass của khối 3D trước rồi vẽ đường nét hai lượt (`DepthFunc` thuận cho nét liền, `DepthFunc` nghịch cho nét đứt) giúp vẽ đúng nét khuất cho **cả khối tròn xoay và mặt cong parabol** (cái nêm, đường hầm, mái lều, hình trụ nội tiếp mặt cầu)!

---

## 4. Chiến Lược SEO Chương Trình Hóa, Hiệu Năng & Bảo Vệ Dữ Liệu

### 4.1. Programmatic SEO (888 URL trong `sitemap.xml`)
Cấu trúc bản đồ trang thể hiện chiến lược kéo lưu lượng tìm kiếm tự nhiên cực kỳ bài bản:
- `/` — Trang chủ ngân hàng Toán (39.263 câu / 418 dạng bài)
- `/vat-ly`, `/hoa-hoc` — Trang đích cho Vật lí (10.167 câu) và Hoá học (10.049 câu)
- `/de-mau` + **42 trang đề mẫu chi tiết** (`/de-mau/toan-10-gki-2024-2025`, ...)
- `/cong-cu` + **841 trang công cụ minh họa** (`/cong-cu/[slug]`) — mỗi trang có ảnh bìa WebP riêng (`/noctorium/cong-cu-tinh/anh-bia/[slug].webp`), dữ liệu có cấu trúc JSON-LD (`Organization`, `WebSite`), còn trang `index.html` bên trong `<iframe>` đặt `<meta name="robots" content="noindex, indexifembedded">` để Google lập chỉ mục nội dung nhúng nhưng chỉ xếp hạng URL chuẩn `/cong-cu/[slug]`.

### 4.2. Phòng Thủ Dữ Liệu Bản Quyền Chống AI Crawler
Vì tài sản cốt lõi là 59.479+ câu hỏi phân dạng kèm lời giải chi tiết, `noctorium.vn` áp dụng phòng thủ 2 lớp:
- **HTTP Header:** `x-robots-tag: noai, noimageai`.
- **`robots.txt`:** Chặn tường minh hơn 20 bot huấn luyện AI (`GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-Web`, `anthropic-ai`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`, `CCBot`, `Bytespider`, `Amazonbot`, `meta-externalagent`, `FacebookBot`, `Diffbot`, `cohere-ai`...), đồng thời khóa toàn bộ vùng nghiệp vụ `/api/`, `/admin/`, `/ngan-hang`, `/noctorium/kho`.

### 4.3. Nhận Xét Về Đánh Đổi Hiệu Năng (Performance Trade-offs)
- **Điểm mạnh:** Edge caching 5 phút trên Fastly (`s-maxage=300`) giúp thời gian phản hồi thực tế khi `x-cache: HIT` cực thấp (`VE3` ~3ms ở node edge Tokyo); hỗ trợ HTTP/3 QUIC; ảnh bìa dùng `.webp` và font chữ được preload ngay từ HTTP header.
- **Điểm cần lưu ý:** Tệp HTML trang chủ nặng khoảng **1,08 MB** (trong đó ~610 KB là 180 chunk luồng RSC `self.__next_f` nhúng sẵn cấu trúc mục lục 418 dạng bài và câu mẫu). Cách làm này giúp thao tác lọc/tra cứu ngay trên trang chủ diễn ra tức thì không cần gọi API, nhưng làm tăng dung lượng tải lần đầu trên mạng di động yếu nếu chưa bật nén Brotli tối ưu.

---

## 5. Gợi Ý Kỹ Thuật Đáng Học Hỏi Cho Nền Tảng EdTech Toán Học

1. **Kịch bản giảng 3D đồng bộ từng dòng lời giải (`bai.js` $\leftrightarrow$ `app.js`):** Khi giáo viên hoặc học sinh bấm từng bước lập luận ZPD, mô hình 3D tự động chuyển góc camera, bật đường cao, tô màu thiết diện và hiện công thức tương ứng.
2. **Nét liền/nét đứt bằng Depth Buffer cho cả mặt cong:** Nâng cấp thuật toán nét đứt không chỉ cho đa diện phẳng mà áp dụng cho cả hình nón, hình trụ, mặt cầu và vật thể tròn xoay bằng kỹ thuật 2-pass depth test trong Three.js.
3. **Kiến trúc công cụ tĩnh tham số hóa cho Programmatic SEO:** Tạo hàng trăm trang công cụ mini theo từng dạng bài cụ thể (Lớp 8–12) tái sử dụng chung một vài engine mô phỏng lõi qua query params, vừa tối ưu SEO dài hạn vừa không làm phình ứng dụng chính.
4. **Cơ chế chống cào dữ liệu AI chuẩn mực:** Kết hợp `x-robots-tag: noai, noimageai` và danh sách AI crawler trong `robots.txt` để bảo vệ kho đề thi và bài giảng độc quyền.
