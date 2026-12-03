# Hướng dẫn Chạy Local trên Cloudflare Workers (`wrangler dev`)

Dự án **Toán Học Khai Sáng (`toankhaisang.app`)** sử dụng kiến trúc **Edge-First Unified Hono + Durable Objects + D1 + KV + R2** tại `src/worker.ts` & `src/worker/honoApp.ts`.

## 1. Chuẩn bị biến môi trường cục bộ (`.dev.vars`)

Tạo tệp `.dev.vars` ở thư mục gốc (không commit lên Git — đã có trong `.gitignore`), sao chép các khóa cần thiết từ `.env.example`:

```dotenv
# Chế độ Code Thuần 100% vẫn hoạt động hoàn hảo ngay cả khi để trống GEMINI_API_KEY
GEMINI_API_KEY=""
ADMIN_TOKEN="dev-local-admin-token-change-in-prod"
APP_URL="http://localhost:8787"
FIREBASE_PROJECT_ID="gen-lang-client-0128606853"
CLOUDFLARE_CALLS_APP_SECRET=""
CLOUDFLARE_STREAM_WHIP_URL=""
CLOUDFLARE_STREAM_WEBHOOK_SECRET=""
```

## 2. Áp dụng Migration D1 cục bộ (Local SQLite)

Chạy đầy đủ schema khởi tạo và bản nâng cấp ZPD v2.0 (`zpd_events`, `student_skill_mastery`):

```bash
npx wrangler d1 execute toan-hoc-khai-sang-85f075-0262645-db --local --file=schema.sql
npx wrangler d1 migrations apply toan-hoc-khai-sang-85f075-0262645-db --local
```

## 3. Build Frontend & Khởi chạy Wrangler Edge Local

```bash
npm run build
npx wrangler dev
```

Mặc định Wrangler mô phỏng đầy đủ:
- **Hono Edge API Router**: `http://localhost:8787/api/*` (bao gồm `/api/zpd/edge-info`, `/api/zpd/events`, `/api/zpd/skill-mastery`).
- **Durable Object WebSocket (`ZpdRoomDO`)**: `ws://localhost:8787/ws/zpd-whiteboard?roomId=tks-zpd-room-1` với Hibernation API, Radar Snapshot 3s, 40ms Stroke Batching, và `principal:whisper` cách ly hoàn toàn.
- **D1 / KV / R2 Local Persistence** trong `.wrangler/state/`.

## 4. Triển khai Production lên Cloudflare Edge

```bash
npx wrangler d1 migrations apply toan-hoc-khai-sang-85f075-0262645-db --remote
npm run build && npx wrangler deploy
```

> Lưu ý: Tệp `server.ts` và `server/fullstackRoutes.ts` chỉ được duy trì để tương thích preview trực tiếp trong Google AI Studio; toàn bộ traffic sản xuất chạy trên Cloudflare Workers (`src/worker.ts` + `src/worker/honoApp.ts`).
