import type { HandbookChapter } from '../types/handbookAndUpgrades';

export const FRONTEND_HANDBOOK_CHAPTERS: HandbookChapter[] = [
  {
    id: 'fe-zpd-classroom',
    surface: 'frontend',
    contextKey: 'zpd',
    roleTier: 'all',
    roleLabel: 'Giáo viên · Học sinh · Phụ huynh',
    numberLabel: '01',
    title: 'Lớp Học Thông Minh Đa Bảng (#zpd) & Văn Hóa Tôn Trọng',
    subtitle:
      'Làm chủ 4 bảng đa trình độ, quyền điều khiển mic, tín hiệu giơ tay khẩn cấp, phóng to tài liệu và nhật ký diễn tuyến lớp học.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Vào lớp và thao tác trong 30 giây',
        durationLabel: '30 giây',
        steps: [
          'Nhấn nút Vào lớp nhanh (hoặc đăng nhập Gmail) để hệ thống tự đưa vào đúng phòng học đang diễn ra hoặc sắp bắt đầu trước 10 phút.',
          'Học sinh làm bài ngay trên bảng được phân bổ; khi giáo viên đang tắt mic để giảng ý trọng tâm, học sinh cần gấp hãy nhấn Giơ tay khẩn cấp hoặc gửi câu hỏi nhanh vào ô tương tác.',
          'Phụ huynh dự thính luôn ở chế độ im lặng (không mở mic để giữ không gian tập trung cho lớp) nhưng có thể gửi bình luận khích lệ và theo dõi sát quá trình tư duy của con.',
          'Giáo viên có thể phóng to/thu nhỏ từng thành phần riêng lẻ (Đề bài, Biểu đồ Mafs, Bảng vẽ CAD, Cầu nối ZPD) từ 85%–150% hoặc mở Toàn màn hình (đóng nhanh bằng nút Đóng ✕ màu đỏ hoặc phím Esc), sắp xếp lại bố cục làm việc (3 mẫu sẵn, ẩn/hiện khung, đảo thứ tự Bảng–Biểu đồ) rồi nhấn Lưu bố cục để hệ thống ghi nhớ tự động cho mọi buổi dạy sau.',
          'Học sinh cũng có nút phóng to/thu nhỏ riêng cho Đề bài, Biểu đồ, Bảng nháp và Giàn giáo ZPD, kèm Chế độ Học Tập trung (Focus Mode) ẩn các khung phụ; khi hỏi bài có 2 tab riêng: Bảng Nháp Câu Hỏi Riêng (tự chụp PNG gửi thầy) và Bảng Chung Của Lớp (xem lời giải thầy, gợi ý bạn bè và nhấn +1 Em cũng vướng ý này).',
        ],
        keyTerms: [
          'Vào lớp nhanh bằng Gmail',
          'Lưu bố cục làm việc cá nhân của Giáo viên',
          'Chế độ Học Tập trung & Phóng to từng khung',
          'Bảng Nháp Riêng & Bảng Chung Của Lớp',
          'Nút Đóng màu đỏ khi phóng to tài liệu',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Hiểu bản chất & Liên hệ đa chiều',
        whyItWorks:
          'Lớp học Khai Sáng vận hành theo thuyết Vùng Phát Triển Gần của Vygotsky: thay vì ép mọi học sinh học cùng một tốc độ, giáo viên điều phối 4 bảng song song (Độc lập – Đang trong ZPD – Cần gợi mở) để học sinh nào cũng được tôn trọng nhịp tư duy riêng.',
        multidimensionalInsights: [
          'Liên kết Spotlight đồng bộ ↔ Tập trung học thuật: Khi giáo viên bấm nút "Chiếu Spotlight" trên Đề bài hay Biểu đồ nào, màn hình toàn bộ học sinh lập tức nhận dải tiêu điểm hướng mắt về đúng vùng đang giảng, tránh xao nhãng.',
          'Liên kết Bảng Chung Của Lớp ↔ Trí tuệ tập thể: Khi nhiều học sinh cùng bấm "+1 Em cũng vướng ý này" trên một câu hỏi, giáo viên phát hiện ngay điểm nghẽn chung của lớp để giảng chốt một lần cho cả tập thể.',
          'Liên kết Văn hóa Nhẫn nại ↔ Tôn trọng nhịp tư duy: Khi thầy tắt mic để hoàn tất một mạch chứng minh, hệ thống gom gọn tín hiệu Giơ tay khẩn cấp thành lời nhắc mềm để thầy chủ động chọn thời điểm dừng hợp lý.',
          'Liên kết Diễn tuyến lớp học ↔ Kho Video: Mọi vấn đề, đề bài, lời giải trên bảng đều được ghi nhận theo mốc thời gian để cuối buổi tự động tạo Timeline gắn trực tiếp vào tài liệu tương ứng trong Thư viện.',
        ],
        keyTerms: [
          'Vùng Phát Triển Gần (ZPD)',
          'Spotlight đồng bộ Giáo viên sang Học sinh',
          'Bảng Chung Của Lớp & Bình chọn +1 điểm nghẽn',
          'Nhật ký diễn tuyến lớp học',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Xử lý tình huống nâng cao & Tối ưu giảng dạy',
        advancedScenarios: [
          'Giáo viên chọn bố cục "Tập trung 2 bảng" hoặc "Chuyên sâu Biểu đồ", chỉnh tỷ lệ zoom ưa thích cho Biểu đồ lên 115% rồi nhấn Lưu bố cục (đồng bộ máy chủ + trình duyệt) để lần sau vào lớp giữ nguyên không gian làm việc quen thuộc.',
          'Khi Hiệu trưởng hoặc Quản lý chuyên môn dự giờ trực tiếp và gửi "Lời nhắc kín" (Whisper), thông điệp chỉ hiển thị riêng trên màn hình Giáo viên (tuyệt đối ẩn với Học sinh và Phụ huynh) để hỗ trợ sư phạm tinh tế.',
          'Giáo viên cấp mic đồng thời cho 2 học sinh tranh biện một bài hình học, sau đó bấm Tắt mic toàn lớp chỉ với 1 chạm để chốt phương pháp phân tích ngược.',
        ],
        proTips: [
          'Dùng phím Esc để đóng tức thì mọi cửa sổ phóng to Đề bài, Biểu đồ, Bảng vẽ hay Máy tính mà không cần rê chuột xa.',
          'Học sinh làm bài dài nên bật "Chế độ Học Tập trung" để mở rộng tối đa Bảng viết và ẩn các thanh thông báo phụ.',
        ],
        keyTerms: [
          'Cầu nối ZPD liên khối',
          'Lời nhắc kín từ Hiệu trưởng (chỉ Giáo viên thấy)',
          'Kiểm soát Bảo mật lớp học',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-moet-calculator',
        targetSurface: 'frontend',
        label: 'Máy tính chuẩn Bộ GD&ĐT & Thị phạm phím',
        connectionReason: 'Mở trực tiếp ngay trong bảng #zpd và đồng bộ từng phím bấm từ thầy sang trò.',
      },
      {
        targetChapterId: 'fe-security-parent',
        targetSurface: 'frontend',
        label: 'Bảo mật 1 thiết bị học sinh & 2 suất Cha–Mẹ',
        connectionReason: 'Kiểm soát ngay trên thanh bảo mật đầu trang lớp học #zpd.',
      },
      {
        targetChapterId: 'be-teacher-tier',
        targetSurface: 'backend',
        label: 'Cẩm nang Phân cấp Giáo viên (Backend)',
        connectionReason: 'Cách giáo viên tổ chức nhóm ZPD, đẩy tài liệu và duyệt Timeline video sau buổi dạy.',
      },
    ],
    masteryChecklist: [
      'Biết cách phóng to tài liệu và đóng nhanh bằng nút Đóng ✕ màu đỏ hoặc phím Esc',
      'Thử gửi tín hiệu Giơ tay khẩn cấp và biểu tượng cảm xúc tương tác',
      'Hiểu rõ quyền dự thính im lặng (không mở mic, được gửi bình luận) của Phụ huynh',
    ],
    quickAction: { label: 'Mở Lớp học Thông minh #zpd', actionId: 'open_zpd' },
  },
  {
    id: 'fe-moet-calculator',
    surface: 'frontend',
    contextKey: 'calculator',
    roleTier: 'all',
    roleLabel: 'Giáo viên · Học sinh · Phòng thi',
    numberLabel: '02',
    title: 'Máy Tính Cầm Tay Chuẩn Bộ GD&ĐT & Thị Phạm Phím Thời Gian Thực',
    subtitle:
      'Casio fx-580VN X, Casio fx-880BTG, Vinacal 680EX Plus, Thiên Long Flexio Fx799VN kèm đồng bộ phím bấm Thầy → Trò và AI soi lỗi phòng thi.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Mở máy tính và tính nhanh chuẩn thi cử',
        durationLabel: '30 giây',
        steps: [
          'Nhấn nút Máy tính GD&ĐT ngay trên thanh công cụ lớp học #zpd, chế độ đọc Thư viện hoặc môi trường Bài kiểm tra nhanh.',
          'Chọn dòng máy quen thuộc đang được Backend cho phép (Casio fx-580VN X, fx-880BTG, Vinacal 680EX Plus hoặc Flexio Fx799VN).',
          'Bấm biểu thức tự nhiên, nhấn S⇔D để chuyển đổi mượt giữa phân số tối giản và số thập phân, hoặc chuyển tab EQN, TABLE, Đạo hàm/Tích phân/Lim và Vector Oxyz.',
          'Nhấn Chèn vào Bảng / Nháp để đưa ngay biểu thức và đáp số lên bảng viết lớp học.',
        ],
        keyTerms: [
          'Chuyển đổi phân số S⇔D',
          'Chế độ góc DEG và RAD',
          'Bảng giá trị TABLE f(x)',
          'Tích có hướng Vector Oxyz',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Học bằng mắt thấy tay làm & Tự soi lỗi',
        whyItWorks:
          'Rất nhiều học sinh hiểu đúng định lý nhưng mất điểm thi vì bấm nhầm chế độ góc RAD/DEG, thiếu ngoặc hoặc quên quy trình bấm hệ phương trình. Cơ chế Thị phạm Phím và Nhật ký Bấm máy biến máy tính thành công cụ rèn kỷ luật tư duy.',
        multidimensionalInsights: [
          'Thầy bấm — Trò thấy từng phím (Keystroke Mirror): Khi giáo viên bật công tắc Thị phạm trong #zpd, mỗi phím thầy chạm sẽ phát sáng thời gian thực trên máy học sinh kèm dải chuỗi phím lịch sử, giúp học sinh nắm đúng thứ tự phím chỉ sau 1 lượt xem.',
          'Gói mẫu bấm nhanh chuyên đề Lớp 9 & Lớp 12: Học sinh luyện tập hàng ngày có thể nhấn gợi ý mẫu (Đỉnh Parabol, Tích phân, Vector Oxyz) để hình thành phản xạ, nhưng khi vào Phòng thi (Khóa thi chuẩn Bộ GD), toàn bộ gói mẫu tự động ẩn để đảm bảo công bằng tuyệt đối.',
          'AI Soi lỗi Nhật ký bấm máy sau bài kiểm tra: Thay vì chỉ báo sai đáp số, hệ thống phân tích chuỗi biểu thức học sinh đã bấm để phân biệt rõ lỗi bấm nhầm kỹ thuật với lỗi hiểu sai bản chất toán.',
        ],
        keyTerms: [
          'Thị phạm phím bấm Thầy sang Trò',
          'Khóa phòng thi chuẩn Bộ GD&ĐT',
          'Nhật ký bấm máy phòng thi',
          'AI soi lỗi bấm nhầm DEG/RAD',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Kết hợp biến nhớ A/B/C/X & kiểm chứng ngược',
        advancedScenarios: [
          'Lưu kết quả trung gian Ans vào các thanh ghi nhớ A, B, C, X để kiểm chứng nghiệm phương trình bậc 3 hay tính giá trị biểu thức nhiều bước không bị sai số làm tròn.',
          'Dùng tab Lim x→a trên Vinacal 680EX Plus hoặc Vector Oxyz trên Flexio Fx799VN để đối chiếu nhanh đáp án hình học giải tích không gian lớp 12.',
          'Quản trị viên có thể bổ sung ngay dòng máy tính mới theo công văn cập nhật hàng năm của Bộ GD&ĐT trong Backend mà không cần viết lại ứng dụng.',
        ],
        proTips: [
          'Luôn kiểm tra chỉ báo DEG (độ) hay RAD (radian) ở góc trên màn hình LCD trước khi bấm sin, cos, tan.',
          'Sau mỗi bài kiểm tra nhanh, mở mục Phân tích Nhật ký bấm máy để rút kinh nghiệm thao tác ngay.',
        ],
        keyTerms: [
          'Thanh ghi nhớ A B C X',
          'Cập nhật danh mục máy tính theo công văn Bộ GD&ĐT',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'be-admin-tier',
        targetSurface: 'backend',
        label: 'Quản trị danh mục Máy tính GD&ĐT & Khóa phòng thi',
        connectionReason: 'Admin bật/tắt dòng máy cho Frontend và cập nhật công văn mới của Bộ GD&ĐT.',
      },
      {
        targetChapterId: 'fe-zpd-classroom',
        targetSurface: 'frontend',
        label: 'Lớp học thông minh #zpd',
        connectionReason: 'Kênh WebSocket lớp học truyền đồng bộ phím bấm trực tiếp từ giáo viên sang học sinh.',
      },
    ],
    masteryChecklist: [
      'Thử chuyển đổi qua lại giữa Casio fx-580VN X và Flexio Fx799VN',
      'Thử tính phân số và chuyển đổi S⇔D, lưu kết quả vào biến nhớ A',
      'Hiểu quy tắc tự động ẩn Gói mẫu chuyên đề khi bật Khóa phòng thi',
    ],
    quickAction: { label: 'Thử Máy tính trong Lớp #zpd', actionId: 'open_zpd' },
  },
  {
    id: 'fe-library-3tier',
    surface: 'frontend',
    contextKey: 'library',
    roleTier: 'all',
    roleLabel: 'Giáo viên · Học sinh · Phụ huynh',
    numberLabel: '03',
    title: 'Thư Viện Cá Nhân & Trung Tâm — Giải Thích 3 Tầng & Phiếu In A4 Gắn Mã QR',
    subtitle:
      'Tổ chức đề bài, bài giảng, nhúng đoạn video đúng vị trí kiến thức, giải đáp 3 tầng sâu sắc và in phiếu A4 có sẵn mã QR ôn tập.',
    readTimeLabel: '5 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Tìm, đọc, tải, in A4 và lưu vào kệ cá nhân',
        durationLabel: '45 giây',
        steps: [
          'Chuyển nhanh giữa 3 không gian: Thư viện Chung Trung tâm, Kệ Cá nhân của tôi và Mục Yêu thích.',
          'Nhấn vào bất kỳ đề thi, tài liệu hay video nào để mở Chế độ Đọc Sắc Nét (tùy chọn nền Sáng / Giấy Kem / Tối, chỉnh cỡ chữ, mở Máy tính GD&ĐT ngay cạnh đề bài).',
          'Nhấn In phiếu A4 (có tự động gắn Mã QR ở góc chân trang) hoặc tải về dạng Word/HTML để học offline.',
          'Nhấn "Thêm tài liệu" để mở Trình Soạn Đề Thi & Học Liệu chuẩn Google Docs tích hợp sẵn: Khung biểu mẫu đề chuẩn Bộ GD&ĐT (THPT 2025–2026 3 phần, Thi vào 10, CV 7991) có nhúng 1 chạm & tải .doc, Thanh gõ công thức KaTeX, Máy tính GD&ĐT nhúng, tải tệp trực tiếp từ Google Drive cá nhân và AI Agent Soạn Đề (Free & Pro).',
          'Nhấn "Giao bài Online cho Nhóm" từ trình soạn thảo hoặc mở "Bài Kiểm Tra Online & Chấm AI" để học sinh làm bài trực tuyến (có máy tính GD&ĐT), nộp bài cho AI chấm sơ bộ + phân tích đúng/sai & lộ trình bổ túc trước khi thầy cô phê duyệt điểm chính thức.',
          'Ngay trong Máy tính GD&ĐT hoặc Thư viện có nút "Mua Máy Tính GD&ĐT" mở cửa hàng POS chính hãng (giảm 10% cho Giáo viên, 12% cho Học sinh học tốt, 15% cho nhóm từ 3 máy, hỗ trợ Link Affiliate 5%–8% cho thầy và trò).',
        ],
        keyTerms: [
          'Trình soạn đề chuẩn Bộ GD&ĐT (Google Docs + KaTeX)',
          'AI Agent Soạn Đề & Giao bài Online tự chấm',
          'Cửa hàng POS Máy tính & Link Affiliate Thầy – Trò',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Nhúng Video Thông Minh & Giải Thích 3 Tầng',
        whyItWorks:
          'Một bài toán khó không chỉ cần đáp án cuối cùng. Hệ thống kết hợp Video nhúng đúng mốc thời gian (Timeline) với luồng Giải thích 3 tầng để không học sinh nào bị bỏ lại phía sau khi tự học ở nhà.',
        multidimensionalInsights: [
          'Tầng 1 — AI Hệ thống (hiểu phương pháp Khai Sáng): Giải thích tức thì theo trình độ và bản chất toán học; nếu học sinh/phụ huynh bấm Đã hiểu OK thì dừng gọn tại đây.',
          'Tầng 2 — Chuyên môn / Giáo viên / Học sinh lớp trên năng lực cao: Nếu Tầng 1 chưa đủ sáng tỏ, hệ thống chuyển mượt sang cộng đồng chuyên môn hoặc anh chị lớp trên phù hợp để hỗ trợ.',
          'Tầng 3 — AI Chuyên môn cao hoặc Giáo viên giỏi giảng trực tiếp (thu âm lời giảng + vẽ tương tác trên đề bài): Bảo đảm giải quyết triệt để điểm nghẽn đến khi học sinh thực sự thông suốt.',
          'Mã QR trên phiếu giấy A4: Khi học sinh in đề ra giấy làm bài cùng bạn bè, chỉ cần quét mã QR góc cuối trang là mở thẳng vào đúng lời giải 3 tầng và đoạn video giảng bài tương ứng.',
        ],
        keyTerms: [
          'Luồng Giải thích 3 tầng',
          'Nhúng video theo Timeline bài toán',
          'Quét mã QR phiếu A4 về Giải thích 3 tầng',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Chia sẻ có kiểm duyệt & Xây dựng kho học liệu sống',
        advancedScenarios: [
          'Giáo viên/Admin bật nút Cho phép MXH cho những chuyên đề hay để học sinh và phụ huynh chia sẻ Thẻ tài liệu kèm liên kết giới thiệu lên Facebook/Zalo.',
          'Đóng góp đánh giá, câu hỏi phản biện trực tiếp dưới từng tài liệu để kho tri thức của trung tâm ngày càng sắc bén theo dữ liệu học thực tế.',
        ],
        proTips: [
          'Dùng tính năng Nhân bản về Kệ Cá nhân trước khi ghi chú riêng để không làm thay đổi bản gốc của trung tâm.',
          'Kiểm tra trạng thái Cho phép MXH / Khóa MXH để bảo vệ bộ đề thi nội bộ chưa công bố.',
        ],
        keyTerms: [
          'Cho phép MXH và Khóa MXH',
          'Kho học liệu sống phản hồi thực tế',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-viral-sharing',
        targetSurface: 'frontend',
        label: 'Lan tỏa Mạng xã hội, Thẻ Vinh Danh & Mã giới thiệu',
        connectionReason: 'Tài liệu được Admin bật Cho phép MXH sẽ có ngay nút tạo Thẻ PNG và gắn mã giới thiệu.',
      },
      {
        targetChapterId: 'fe-recordings-youtube',
        targetSurface: 'frontend',
        label: 'Kho Video Buổi học & Tự động xuất bản YouTube',
        connectionReason: 'Các mốc Timeline từ Kho Video được nhúng thông minh thẳng vào đúng tài liệu tại Thư viện.',
      },
    ],
    masteryChecklist: [
      'Mở một tài liệu ở Chế độ Đọc và thử đổi nền Giấy Kem + mở Máy tính GD&ĐT',
      'Xem trước Phiếu In A4 có tích hợp Mã QR ở chân trang',
      'Trải nghiệm gửi 1 câu hỏi và kiểm tra quy trình Giải thích 3 tầng',
    ],
    quickAction: { label: 'Mở Thư viện Số Khai Sáng', actionId: 'open_library' },
  },
  {
    id: 'fe-security-parent',
    surface: 'frontend',
    contextKey: 'security',
    roleTier: 'all',
    roleLabel: 'Học sinh · Phụ huynh · Giáo viên',
    numberLabel: '04',
    title: 'Vào Lớp Nhanh Gmail, Chống Chia Sẻ Tài Khoản & 2 Suất Cha–Mẹ Dự Thính',
    subtitle:
      'Vào đúng lớp không cần nhớ mã phòng, bảo vệ nghiêm ngặt 1 tài khoản học sinh/1 thiết bị và cho phép Cha & Mẹ dự thính đồng thời từ 2 nơi khác nhau.',
    readTimeLabel: '3 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Vào lớp 1 chạm & Nắm rõ giới hạn thiết bị',
        durationLabel: '30 giây',
        steps: [
          'Nhấn nút Vào lớp nhanh ngay trên thanh điều hướng, đăng nhập Gmail đã đăng ký để hệ thống tự khớp đúng lớp sắp học (trước 10 phút) hoặc lớp đang diễn ra (kể cả khi vào trễ).',
          'Mỗi tài khoản học sinh chỉ hoạt động trên tối đa 1 thiết bị tại cùng một thời điểm.',
          'Phụ huynh của mỗi học sinh được cấp tối đa 2 suất dự thính đồng thời (Suất 1/2 cho Cha và Suất 2/2 cho Mẹ) ngay cả khi đang ở 2 địa điểm và 2 mạng Internet khác nhau.',
        ],
        keyTerms: [
          'Vào lớp nhanh trước 10 phút',
          'Giới hạn 1 thiết bị trên 1 học sinh',
          '2 suất dự thính đồng thời Cha và Mẹ',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Vì sao bảo mật đi đôi với công bằng & minh bạch',
        whyItWorks:
          'Cơ chế kiểm soát phiên ở máy chủ kết hợp địa chỉ mạng đã ẩn danh một phần, dấu vân tay trình duyệt và nhịp kiểm tra định kỳ 25 giây giúp ngăn tình trạng dùng chung tài khoản gây thất thu học phí, đồng thời bảo đảm quyền đồng hành trọn vẹn của cả Cha và Mẹ.',
        multidimensionalInsights: [
          'Khi phát hiện tài khoản học sinh đăng nhập cùng lúc ở 2 nơi khác nhau: Máy chủ lập tức chặn phiên thứ 2 (hoặc đẩy phiên cũ tùy cấu hình Backend) và bật cảnh báo thời gian thực cho Giáo viên/Admin.',
          'Xử lý linh hoạt khi học sinh thực sự đổi máy (hết pin iPad sang laptop): Giáo viên chỉ cần nhấn 1 nút Chấp thuận đổi máy trên thanh Bảo mật lớp học để học sinh vào học tiếp ngay lập tức.',
          'Bảo vệ quyền riêng tư: Mọi địa chỉ IP đều được ẩn bớt trước khi ghi log (ví dụ 113.161.*.*), không lưu dữ liệu nhạy cảm thừa.',
        ],
        keyTerms: [
          'Dấu vân tay trình duyệt (Device Fingerprint)',
          'Chấp thuận đổi máy 1 chạm',
          'Ẩn danh một phần địa chỉ IP',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Quản trị quy tắc bảo mật & Kiểm thử trực tiếp',
        advancedScenarios: [
          'Giáo viên hoặc Quản trị viên sử dụng 2 nút Kiểm thử nhanh ngay trong Thanh Bảo mật Lớp học để kiểm chứng tức thì tình huống trùng 2 IP học sinh và tình huống Phụ huynh thứ 3 bị chặn sau khi Cha + Mẹ đã vào đủ 2/2 suất.',
          'Admin điều chỉnh chính sách Chặn phiên thứ 2 hay Đẩy phiên cũ trong Backend mà không cần khởi động lại lớp học.',
        ],
        proTips: [
          'Nhắc phụ huynh dùng đúng Gmail đã khai báo trong hồ sơ CRM Cha–Mẹ để hệ thống cấp suất dự thính tự động chính xác.',
        ],
        keyTerms: [
          'Chính sách Chặn phiên thứ 2',
          'Hồ sơ CRM Phụ huynh Cha Mẹ',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'be-admin-tier',
        targetSurface: 'backend',
        label: 'CRM Học sinh – Phụ huynh Cha/Mẹ & Bảo mật Backend',
        connectionReason: 'Liên kết 1-nhiều giữa Phụ huynh và Học sinh giúp phân bổ đúng 2 suất dự thính.',
      },
    ],
    masteryChecklist: [
      'Thử mở cửa sổ Vào lớp nhanh bằng Gmail',
      'Hiểu sự khác biệt giữa giới hạn 1 thiết bị (Học sinh) và 2 suất khác IP (Cha & Mẹ)',
      'Biết cách giáo viên xử lý khi học sinh cần Chấp thuận đổi máy giữa buổi',
    ],
    quickAction: { label: 'Mở Vào Lớp Nhanh', actionId: 'open_quick_join' },
  },
  {
    id: 'fe-viral-sharing',
    surface: 'frontend',
    contextKey: 'sharing',
    roleTier: 'all',
    roleLabel: 'Học sinh · Phụ huynh · Cộng đồng',
    numberLabel: '05',
    title: 'Thẻ Vinh Danh Cuối Tuần, Chia Sẻ Mạng Xã Hội & Mã Giới Thiệu Phụ Huynh',
    subtitle:
      'Lan tỏa thành tích tiến bộ ZPD và tài liệu chất lượng lên Facebook/Zalo hoàn toàn miễn phí, đẹp mắt và có đo lường giới thiệu.',
    readTimeLabel: '3 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Tạo và chia sẻ Thẻ Ảnh PNG trong 2 chạm',
        durationLabel: '30 giây',
        steps: [
          'Tại góc Phụ huynh dự thính, khai báo số Zalo và Email nhận Học bạ, bảng điểm & báo cáo buổi học rồi nhấn Lưu (sau khi lưu, biểu mẫu tự thu gọn thành dòng tóm tắt ẩn thông tin nhạy cảm kèm nút Chỉnh sửa bên cạnh để giao diện luôn gọn sạch).',
          'Cuối buổi học, xem Báo cáo 3 định dạng tự động: (1) Tóm tắt đa phương tiện tự nhúng link YouTube chính thống của trung tâm nếu video đã xuất bản, (2) Kiến thức cốt lõi hiển thị công thức toán KaTeX sắc nét, (3) Sơ đồ Mindmap tiến trình trực quan có nút tải ảnh PNG.',
          'Nhấn "Chia sẻ buổi học lên MXH" để mở bộ đóng gói 4 nền tảng: Facebook (1200×630), Zalo, TikTok (9:16 dọc 1080×1920) và Instagram (1:1 vuông 1080×1080) kèm nút Bảo vệ quyền riêng tư (ẩn điểm số chi tiết & họ đầy đủ của con) trước khi tải PNG hoặc sao chép bài đăng.',
        ],
        keyTerms: [
          'Đăng ký nhận Học bạ qua Zalo & Email tự thu gọn',
          'Báo cáo buổi học 3 định dạng (YouTube · KaTeX · Mindmap)',
          'Đóng gói 4 nền tảng Facebook · Zalo · TikTok · Instagram',
          'Bảo vệ quyền riêng tư khi chia sẻ MXH',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Lan tỏa tự nhiên dựa trên giá trị thật',
        whyItWorks:
          'Phụ huynh luôn tự hào chia sẻ sự tiến bộ thực chất của con mình. Khi mỗi buổi học được đóng gói gọn đẹp thành 3 định dạng báo cáo, gắn sẵn link video YouTube chính thống và sơ đồ tư duy tiến trình, bài đăng của gia đình trở thành lời giới thiệu trung tâm hoàn toàn miễn phí và giàu tin cậy.',
        multidimensionalInsights: [
          'Đồng bộ Video YouTube chính thống tự động: Ngay khi bài giảng của buổi học được xuất bản lên kênh YouTube trung tâm, hệ thống tự nhúng đường dẫn xác thực vào Báo cáo đa phương tiện và bài đăng chia sẻ 4 nền tảng.',
          'Cơ chế Mã Giới Thiệu (Referral Attribution): Khi bạn bè của phụ huynh nhấp vào liên kết chia sẻ hoặc quét QR, nền tảng tự động hiển thị lời chào tặng 1 suất Đánh giá năng lực ZPD miễn phí và ghi nhận công giới thiệu vào CRM.',
          'Kiểm soát biên tập từ Admin: Chỉ những tài liệu và hoạt động được Quản trị viên bật Cho phép MXH mới hiển thị nút chia sẻ công khai, bảo vệ tuyệt đối bản quyền học liệu nội bộ.',
        ],
        keyTerms: [
          'Tự động nhúng link YouTube chính thống',
          'Ghi nhận giới thiệu vào CRM',
          'Suất Đánh giá ZPD miễn phí cho bạn bè',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Kết hợp Báo cáo Mindmap + Thẻ 4 nền tảng để lan tỏa cộng đồng',
        advancedScenarios: [
          'Phụ huynh bật công tắc "Bảo vệ quyền riêng tư" rồi tải thẻ TikTok 9:16 hoặc Instagram 1:1 kèm tóm tắt Mindmap kiến thức để chia sẻ hành trình học Toán của con mà vẫn giữ kín thông tin nhạy cảm.',
          'Theo dõi thống kê lượt giới thiệu thành công trong phân hệ CRM Phụ huynh tại Backend để tri ân kịp thời.',
        ],
        proTips: [
          'Tải ảnh PNG trước rồi đính kèm cùng đoạn nội dung đã sao chép (có sẵn link YouTube trung tâm và Hashtag) khi đăng lên nhóm Zalo, Facebook hoặc TikTok để đạt độ lan tỏa cao nhất.',
        ],
        keyTerms: [
          'Chế độ Bảo vệ quyền riêng tư khi chia sẻ',
          'Tri ân phụ huynh giới thiệu',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-library-3tier',
        targetSurface: 'frontend',
        label: 'Phiếu in A4 gắn Mã QR trong Thư viện',
        connectionReason: 'Tài liệu giấy truyền tay nhau vẫn dẫn học sinh mới về Giải thích 3 tầng trên nền tảng.',
      },
      {
        targetChapterId: 'be-superadmin-tier',
        targetSurface: 'backend',
        label: 'Cấu hình Hashtag & Quyền Chia sẻ MXH (Backend)',
        connectionReason: 'Quản trị viên bật/tắt chia sẻ toàn cục và tùy biến Hashtag thương hiệu.',
      },
    ],
    masteryChecklist: [
      'Thử tạo 1 Thẻ Vinh Danh Cuối Tuần và xem trước ảnh PNG 1080×640',
      'Kiểm tra liên kết chia sẻ đã tự động gắn tham số mã giới thiệu (ref=...)',
    ],
    quickAction: { label: 'Mở Thư viện để thử Chia sẻ & QR', actionId: 'open_library' },
  },
  {
    id: 'fe-recordings-youtube',
    surface: 'frontend',
    contextKey: 'recordings',
    roleTier: 'all',
    roleLabel: 'Giáo viên · Phụ huynh · Học sinh · Hiệu trưởng',
    numberLabel: '06',
    title: 'Kho Video Buổi Học, Timeline Thông Minh & Xuất Bản YouTube Có Kiểm Duyệt',
    subtitle:
      'Xem lại từng bài giảng theo lớp và mốc kiến thức, góp ý chuyên môn trực tiếp và tự động tối ưu SEO YouTube.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Tìm và xem lại đúng đoạn giảng cần ôn',
        durationLabel: '30 giây',
        steps: [
          'Mở Kho Video Buổi Học (#recordings), lọc theo lớp học, giáo viên hoặc thời gian.',
          'Nhấn trực tiếp vào từng mốc Timeline (chỉ báo thời gian theo chủ đề) để nhảy thẳng tới phút thầy giảng bài toán cần xem lại.',
          'Hiệu trưởng, phụ trách chuyên môn hoặc phụ huynh có thể để lại góp ý trực tiếp theo đúng mốc thời gian trên video.',
        ],
        keyTerms: [
          'Chỉ báo thời gian Timeline',
          'Góp ý theo mốc thời gian video',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Từ video thô thành tài sản tri thức SEO',
        whyItWorks:
          'Buổi dạy trực tuyến sẽ rất lãng phí nếu chỉ trôi qua một lần. AI phân tích nội dung buổi học để tự sinh tiêu đề, mô tả chuẩn SEO YouTube & Website, gắn thẻ chuyên mục và tự động nhúng đúng phân đoạn video vào tài liệu liên quan trong Thư viện.',
        multidimensionalInsights: [
          'Ba chế độ duyệt xuất bản linh hoạt: Hiệu trưởng duyệt tay, Ủy quyền người phụ trách chuyên môn, hoặc giao AI Agent kiểm duyệt tự động khi đạt ngưỡng điểm chất lượng.',
          'Báo cáo tự động qua Email cấu hình ngay sau khi video được đăng lên kênh YouTube chỉ định của trung tâm.',
        ],
        keyTerms: [
          'AI Agent kiểm duyệt xuất bản YouTube',
          'Tối ưu SEO YouTube và Website',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Kết nối đồng bộ Kho Video ↔ Thư viện ↔ Phụ huynh',
        advancedScenarios: [
          'Học sinh mới vào lớp giữa học kỳ có thể xem lại các đoạn giảng cốt lõi được nhúng ngay trong đề cương Thư viện mà không phải dò từng video dài 90 phút.',
        ],
        proTips: [
          'Đặt tên chủ đề buổi học rõ ràng ngay khi lên lịch để AI sinh mốc Timeline và thẻ SEO chính xác nhất.',
        ],
        keyTerms: [
          'Ôn tập tăng tốc cho học sinh vào sau',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'be-superadmin-tier',
        targetSurface: 'backend',
        label: 'Cấu hình Kênh YouTube & Email Báo cáo (SuperAdmin)',
        connectionReason: 'SuperAdmin chỉ định kênh YouTube, ngưỡng duyệt AI và danh sách email nhận báo cáo.',
      },
    ],
    masteryChecklist: [
      'Lọc video theo giáo viên và nhảy thử tới 1 mốc Timeline',
      'Hiểu quy trình kiểm duyệt 3 chế độ trước khi xuất bản YouTube',
    ],
    quickAction: { label: 'Mở Kho Video Buổi Học', actionId: 'open_recordings' },
  },
  {
    id: 'fe-smart-board-tools-drive-mic',
    surface: 'frontend',
    contextKey: 'zpd',
    roleTier: 'all',
    roleLabel: 'Giáo viên · Học sinh · Phụ huynh',
    numberLabel: '07',
    title: 'Bảng Toán Thông Minh (Đơn giản / Nâng cao), Máy Tính Kéo Thả, Google Drive & Quản Trị Micro',
    subtitle:
      'Gọi máy tính GD&ĐT ngay trên bảng và thu gọn góc không mất phép tính, gõ công thức LaTeX, nắn hình AI, Sơ đồ tư duy, chia sẻ Google Drive cá nhân và cơ chế Mic ưu tiên khẩn cấp.',
    readTimeLabel: '5 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Thao tác nhanh ngay trên Bảng cá nhân trong 30 giây',
        durationLabel: '30 giây',
        steps: [
          'Nhấn nút "Máy tính GD&ĐT" màu vàng ngay trên thanh đầu mỗi bảng (của Thầy hoặc của Trò). Cầm thanh tiêu đề để kéo máy tính tới vị trí thoáng, hoặc bấm "Thu gọn góc" để xem đề bài rồi mở lại bấm tiếp mà không mất biến nhớ Ans hay lịch sử.',
          'Bấm "T Gõ chữ & Công thức", chọn nhanh các ký hiệu Toán học (phân số, căn bậc, tích phân, giới hạn, hệ phương trình, góc, vectơ...) và xem trước KaTeX sắc nét trước khi dán lên bảng.',
          'Bấm nút "Google Drive" trên bảng để chọn trực tiếp ảnh chụp bài làm, PDF hoặc Google Docs/Slides từ Google Drive cá nhân của bạn lên bảng (hoặc dán link chia sẻ) để thầy trò trao đổi trực quan.',
          'Khi muốn phát biểu, học sinh nhấn "Giơ tay xin Mic" để xếp hàng chờ Thầy cấp phép. Nếu gặp tình huống thật sự khẩn cấp, nhấn "Nói ưu tiên khẩn cấp (1 lần)" để mở mic tức thì trong 20 giây rồi tự trả mic về Thầy.',
        ],
        keyTerms: [
          'Máy tính GD&ĐT kéo thả và thu gọn góc',
          'Gõ chữ kèm công thức LaTeX trực quan',
          'Chia sẻ Google Drive cá nhân lên bảng',
          'Giơ tay xếp hàng và Nói ưu tiên khẩn cấp 1 lần',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Chế độ Đơn giản vs Nâng cao & Kỷ luật Micro',
        whyItWorks:
          'Giao diện bảng tách rõ 2 nấc "Đơn giản" (ít xao nhãng cho học sinh nhỏ tuổi hoặc lúc ghi nhanh) và "Nâng cao" (mở khóa trọn bộ công cụ hình học, sơ đồ tư duy và AI nhận dạng chữ viết tay) để phù hợp mọi vùng ZPD từ lớp 5 đến lớp 12.',
        multidimensionalInsights: [
          'Bộ công cụ Toán Nâng cao: Dùng "Nắn hình AI" để vẽ phác tay thành đường thẳng/đường tròn/tam giác chuẩn; bật "Thước kẻ cm" và "Thước đo góc 180°" có thể kéo xoay trực tiếp trên hình; chèn "Bảng biến thiên" và "Trục số xét dấu" chỉ với 1 chạm.',
          'Sơ đồ tư duy Toán (Quick Mindmap) & AI Nét vẽ → LaTeX: Tạo nhanh các nhánh tư duy chứng minh hình học hoặc bấm "Nét vẽ → LaTeX (AI)" để chuyển ngay chữ viết tay trên bảng thành công thức chuẩn mực.',
          'Cơ chế Cooldown chống lạm dụng Mic khẩn cấp: Sau 1 lần giành mic ưu tiên, máy chủ tự khóa quyền này trong 5–10 phút (chống tải lại trang F5 để lách luật) trừ khi Giáo viên chủ động bấm mở khóa lượt 2 ngay trên bảng điều khiển.',
        ],
        keyTerms: [
          'Chế độ Đơn giản và Nâng cao',
          'Nắn hình AI và Thước đo góc 180°',
          'Sơ đồ tư duy Toán và AI Nét vẽ sang LaTeX',
          'Thời gian chờ Cooldown Mic ưu tiên tại máy chủ',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Kết hợp đa công cụ để giải thích sắc sảo & giữ nhịp lớp',
        advancedScenarios: [
          'Học sinh chụp ảnh bài làm trên vở lưu trong Google Drive, đẩy thẳng lên bảng cá nhân, bấm mở Máy tính GD&ĐT thu gọn góc để bấm kiểm tra lại nghiệm rồi giơ tay mời Thầy chấm trực tiếp.',
          'Giáo viên giữ quyền điều phối Micro tối cao: vừa xem hàng đợi giơ tay theo thứ tự trước-sau, vừa linh hoạt thay đổi thời gian hồi quyền Mic ưu tiên (Chỉ GV mở lại / 5 phút / 10 phút) ngay trong lớp học.',
        ],
        proTips: [
          'Sau khi bấm "Nét vẽ → LaTeX (AI)", bạn có thể chọn "Dán công thức & Dọn nét viết tay" để bảng luôn sạch đẹp như sách giáo khoa.',
          'Quyền đọc Google Drive chỉ giữ tạm trong bộ nhớ phiên học hiện tại và tự xóa hoàn toàn khi bạn đăng xuất.',
        ],
        keyTerms: [
          'Điều phối Micro tối cao của Giáo viên',
          'Bảo mật phiên Google Drive trong bộ nhớ',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-moet-calculator',
        targetSurface: 'frontend',
        label: 'Chuyên sâu Máy tính chuẩn Bộ GD&ĐT & Thị phạm phím',
        connectionReason: 'Xem cách dùng đủ 4 dòng máy Casio, Vinacal, Flexio cùng phím nhớ A/B/C/X.',
      },
      {
        targetChapterId: 'be-admin-tier',
        targetSurface: 'backend',
        label: 'Đồng bộ chính sách Bảng vẽ, Google Drive & Micro từ Backend',
        connectionReason: 'Admin và SuperAdmin cấu hình mặc định chế độ bảng, bật/tắt Drive, AI OCR và Cooldown Mic.',
      },
    ],
    masteryChecklist: [
      'Thử mở Máy tính GD&ĐT ngay trên thanh bảng, kéo sang góc trái rồi bấm Thu gọn góc',
      'Thử chuyển sang chế độ Nâng cao để mở Thước kẻ cm, Bảng biến thiên và Sơ đồ tư duy',
      'Thử gõ công thức toán với thanh ký hiệu nhanh và kiểm tra nút Giơ tay / Nói ưu tiên',
    ],
    quickAction: { label: 'Trải nghiệm ngay trong Lớp #zpd', actionId: 'open_zpd' },
  },
  {
    id: 'fe-teacher-meet-cloudflare-live',
    surface: 'frontend',
    contextKey: 'zpd',
    roleTier: 'teacher',
    roleLabel: 'Giáo viên đứng lớp · 1 Thầy – 20 Trò',
    numberLabel: '08',
    title: 'Hướng Dẫn Chi Tiết Cho Thầy Cô: Dạy 20 Trò Trên Google Meet 4 Bảng, Cloudflare & Livestream Đa Nền Tảng',
    subtitle:
      'Quy trình từng bước nhúng nguyên Lớp học 4 Bảng ZPD vào Google Meet (0đ phí video), đo mạng trước khi lên sóng, bật Livestream YouTube/Facebook/Zalo không rung lắc và kiểm soát quyền chia sẻ thời gian thực.',
    readTimeLabel: '5 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Khởi động lớp 1 Thầy – 20 Trò mượt mà trong 60 giây',
        durationLabel: '60 giây',
        steps: [
          'Cách 1 — Nhúng 4 Bảng vào Google Meet (Khuyên dùng, 0đ phí Video cho 20 học sinh): Tại lớp học #zpd, nhấn nút "Nhúng Google Meet (0đ)" hoặc mở tiện ích Toán Học Khai Sáng ở thanh bên (Side Panel) trong phòng Google Meet → kiểm tra Mã phòng đồng bộ 4 bảng → nhấn "Mở Lớp 4 Bảng lên Màn hình Chính Google Meet". Toàn bộ 20 học sinh sẽ thấy ngay 4 bảng toán tương tác giữa màn hình Meet trong khi Google Meet gánh 100% camera, micro và khử ồn.',
          'Cách 2 — Chạy trực tiếp trên web bằng Cloudflare Edge SFU/TURN: Mở khung "Video PiP kéo thả" (kéo tự do tới góc trống để không che bảng toán) → nhấn nút "Đo mạng trước khi Live" để xác nhận độ trễ Ping ổn định (< 120ms) trước khi bật Camera/Micro.',
          'Thu gọn mọi yếu tố gây rối: Thanh công cụ tầng 3 (An ninh IP, Tương tác) mặc định thu gọn thành 1 dòng mỏng; Thầy có thể bấm Thu gọn / Phóng to từng khối (Đề bài, Biểu đồ, Bảng vẽ) hoặc bật Chế độ Tập trung (Zen Focus) để tối ưu diện tích giảng bài.',
          'Bật Livestream & Quyền chia sẻ cho Học sinh/Phụ huynh: Trong khung Video, nhấn "Bật Livestream Đa Nền Tảng" rồi chọn 1 trong 3 mức quyền chia sẻ: (1) Khóa nội bộ · (2) Cho HS/PH chia sẻ Live công khai (tự ẩn mặt & tên học sinh) · (3) Cho chia sẻ kèm Mã giới thiệu Phụ huynh.',
        ],
        keyTerms: [
          'Nhúng Lớp 4 Bảng vào Google Meet Main Stage (0đ Video)',
          'Cloudflare Edge STUN/TURN (1.000 GB/tháng miễn phí)',
          'Đo mạng Pre-Flight trước khi lên sóng',
          'Công tắc 3 mức Quyền chia sẻ Live cho HS & Phụ huynh',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Vì sao Livestream đa nền tảng không bị giật lag hay lộ học sinh',
        whyItWorks:
          'Nếu máy tính cá nhân của Thầy vừa dạy 20 em vừa tự đẩy 3 luồng video lên YouTube, Facebook và Zalo cùng lúc, đường truyền upload sẽ nghẽn và video bị rung giật ngay. Kiến trúc Cloudflare Stream Simulcast kết hợp Google Meet Add-on tách hoàn toàn gánh nặng truyền tải ra khỏi máy Thầy.',
        multidimensionalInsights: [
          '1 luồng lên — Đa nền tảng xuống (Simulcast trên Cloud): Máy Thầy chỉ cần gửi duy nhất 1 luồng ổn định (qua Cloudflare Stream hoặc OBS → Cloudflare) để máy chủ biên Cloudflare tự nhân bản song song sang YouTube Live (RTMPS), Facebook Fanpage (RTMPS) và luồng LL-HLS tốc độ cao gắn vào thông báo Zalo OA.',
          'Nguyên tắc Bảo vệ Quyền riêng tư Trẻ em tự động: Khung hình xuất ra Livestream công khai luôn ưu tiên Bảng Toán ZPD + Camera & Giọng giảng của Thầy, tuyệt đối ẩn camera, họ tên đầy đủ và điểm số cá nhân của 20 học sinh.',
          'Tách biệt luồng Bảng Toán và Camera: Khi giảng công thức phức tạp, giữ độ phân giải bảng sắc nét (1080p, tốc độ khung vừa phải) kết hợp phóng to từng khối 115%–130% giúp người xem Livestream trên điện thoại vẫn đọc rõ từng dấu căn và phân số.',
        ],
        keyTerms: [
          'Simulcast đa nền tảng trên Cloud (1 luồng ra nhiều kênh)',
          'Tự động ẩn thông tin & khuôn mặt học sinh khi Live',
          'Zalo OA Broadcast + Đường link xem LL-HLS',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Checklist chống rung lắc chuẩn phòng thu & Kiểm soát tình huống thực chiến',
        advancedScenarios: [
          'Kịch bản dạy kết hợp công khai & nội bộ: 30 phút đầu Thầy giảng lý thuyết tổng quan và mở chế độ "Cho HS/PH chia sẻ Live + Mã giới thiệu" để lan tỏa buổi học. Khi chuyển sang 60 phút sau chữa bài kiểm tra nội bộ, Thầy chỉ cần gạt công tắc về "Khóa (Nội bộ)" — nút chia sẻ lập tức biến mất trên màn hình toàn bộ Học sinh & Phụ huynh theo thời gian thực.',
          'Đảm bảo chất lượng video không rung lắc: Cắm dây mạng LAN trực tiếp (hạn chế Wi-Fi), đặt webcam/camera trên giá đỡ rời khỏi bàn viết bảng để nét bút không làm rung ống kính, bật chống nháy 50Hz theo điện lưới Việt Nam và chuẩn bị 1 bộ phát 4G/5G dự phòng.',
          'Lưu trữ 0đ băng thông sau buổi dạy: Đồng bộ bài giảng, đề thi và video xem lại sang Cloudflare R2 (10 GB miễn phí, 0đ phí tải xuống) & YouTube Studio để học sinh ôn tập không giới hạn.',
        ],
        proTips: [
          'Luôn chạy nút "Đo mạng trước khi Live" 5 phút trước giờ học; nếu Ping vượt 120ms, chuyển ngay sang chế độ Nhúng Google Meet hoặc hạ luồng video xuống 720p@30fps CBR để giữ âm thanh tiếng giảng trong trẻo tuyệt đối.',
          'Kéo khung Video PiP sang góc trống phía trên bên phải hoặc bấm Thu gọn khi cần viết trọn 4 bảng cùng lúc.',
        ],
        keyTerms: [
          'Checklist chống rung lắc 50Hz & Dây mạng LAN',
          'Thu hồi quyền chia sẻ Live trong 1 chạm',
          'Lưu trữ bài giảng 0đ băng thông trên Cloudflare R2',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-parent-companion-live-share',
        targetSurface: 'frontend',
        label: 'Hướng dẫn Phụ huynh Dự giờ An tâm 10 giây & Chia sẻ Live',
        connectionReason: 'Thầy cô nắm rõ góc nhìn của Phụ huynh khi nhận quyền chia sẻ buổi Live và đọc thẻ Tóm tắt 10 giây.',
      },
      {
        targetChapterId: 'be-cloudflare-google-meet-infra',
        targetSurface: 'backend',
        label: 'Cấu hình Hạ tầng Cloudflare Free Tier & Google Meet Add-on',
        connectionReason: 'Xem cách Admin/SuperAdmin chuyển dữ liệu D1/R2 và tải Manifest nhúng Google Meet.',
      },
    ],
    masteryChecklist: [
      'Thử bấm nút "Nhúng Google Meet (0đ)" để xem trước giao diện Side Panel và Main Stage 4 Bảng',
      'Thử bấm "Đo mạng trước khi Live" trong khung Video PiP kéo thả',
      'Thử chuyển đổi 3 nấc Quyền chia sẻ buổi Live (Khóa · Công khai · Kèm mã giới thiệu)',
    ],
    quickAction: { label: 'Mở Lớp học 4 Bảng #zpd', actionId: 'open_zpd' },
  },
  {
    id: 'fe-parent-companion-live-share',
    surface: 'frontend',
    contextKey: 'parent_observer',
    roleTier: 'parent',
    roleLabel: 'Phụ huynh · Cha & Mẹ đồng hành',
    numberLabel: '09',
    title: 'Hướng Dẫn Chi Tiết Cho Phụ Huynh: Dự Giờ An Tâm 10 Giây, Dùng Mượt Trên Điện Thoại & Chia Sẻ Buổi Live An Toàn',
    subtitle:
      'Cách nắm trọn tình hình học của con chỉ trong 10 giây, dùng giao diện điện thoại gọn gàng không che chữ, chia sẻ buổi học hay của Thầy lên Zalo/Facebook mà vẫn bảo vệ tuyệt đối quyền riêng tư của con.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Xem con học & Chia sẻ buổi Live trên điện thoại trong 10 giây',
        durationLabel: '10 giây',
        steps: [
          'Vào dự giờ không làm phiền con: Bấm "Vào lớp nhanh" bằng Gmail đã đăng ký với trung tâm (hệ thống tự động cấp tối đa 2 suất dự thính đồng thời cho cả Bố và Mẹ dù đang ở 2 nơi khác nhau; Micro và Camera của Phụ huynh luôn khóa im lặng để giữ không gian tập trung cho lớp).',
          'Đọc thẻ "Tóm Tắt An Tâm 10 Giây" ngay đầu trang: Chỉ 1 ánh nhìn nắm rõ 3 ý cốt lõi — (1) Con đang học chủ đề gì & đang tập trung hay đang được Thầy kèm sát, (2) Trạng thái nhận Học bạ 3 tầng qua Zalo/Email, (3) Trạng thái dự giờ & video bài giảng.',
          'Thao tác mượt trên Smartphone: Khi mở Hộp công cụ, Hỗ trợ Zalo hoặc Cẩm nang trên điện thoại, khung cửa sổ tự trượt gọn từ đáy màn hình (Bottom Sheet) vừa vặn chiều ngang, không bị tràn mép hay che khuất bảng toán của con.',
          'Chia sẻ buổi Live của Thầy lên Zalo/Facebook khi được phép: Ngay khi Thầy mở quyền chia sẻ, nút đỏ "Chia sẻ buổi Live của Thầy" sẽ sáng lên trên thanh công cụ — bấm 1 chạm để gửi cho bạn bè, nhóm phụ huynh kèm ảnh bìa đẹp mắt.',
        ],
        keyTerms: [
          'Thẻ Tóm Tắt An Tâm 10 Giây cho Phụ huynh',
          'Giao diện điện thoại Bottom Sheet không tràn viền',
          '2 suất dự giờ đồng thời cho Bố và Mẹ',
          'Chia sẻ buổi Live của Thầy 1 chạm lên Zalo & Facebook',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — An tâm tuyệt đối về Bảo mật Trẻ em & Quyền lợi Gia đình',
        whyItWorks:
          'Phụ huynh thường có 2 nỗi lo lớn khi chia sẻ buổi học của con lên mạng xã hội: sợ người lạ bấm vào làm loạn phòng học và sợ lộ hình ảnh, điểm số riêng tư của con. Hệ thống giải quyết triệt để cả 2 nỗi lo này ở cấp độ kiến trúc.',
        multidimensionalInsights: [
          'An toàn tuyệt đối khi chia sẻ Live: Đường link được tạo khi Phụ huynh bấm "Chia sẻ buổi Live của Thầy" KHÔNG BAO GIỜ là link vào phòng học nội bộ của 20 học sinh — đó luôn là đường link Kênh phát công khai (YouTube Live / Facebook Live / Trang chỉ xem) đã ẩn hoàn toàn mặt, họ tên đầy đủ và điểm số của các con.',
          'Tự động ghi nhận Mã Giới Thiệu Tri Ân: Khi Thầy bật chế độ "Chia sẻ + Mã giới thiệu", đường link Phụ huynh chia sẻ lên Zalo/Facebook sẽ tự đính kèm mã giới thiệu gia đình; nếu bạn bè đăng ký đánh giá ZPD hoặc mua khóa học/máy tính, hệ thống tự tích lũy ưu đãi học phí và hoa hồng tri ân cho gia đình.',
          'Nghệ thuật đồng hành theo ZPD: Khi thấy trạng thái con chuyển sang "Đang được Thầy hỗ trợ trực tiếp", cha mẹ hãy yên tâm đó là khoảnh khắc quý giá nhất trong Vùng Phát Triển Gần — tránh nhắc bài hộ ở bên cạnh mà hãy gửi lời khen động viên qua khung bình luận dự giờ.',
        ],
        keyTerms: [
          'Link xem công khai tách biệt hoàn toàn với phòng học nội bộ',
          'Chế độ ẩn mặt & ẩn điểm số chi tiết khi chia sẻ',
          'Mã giới thiệu Phụ huynh tích lũy ưu đãi học phí',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Khai thác Học bạ 3 định dạng, Kho Video R2/YouTube & Cửa hàng ưu đãi',
        advancedScenarios: [
          'Khai báo hoặc cập nhật số Zalo & Email trong góc Phụ huynh để tự động nhận Báo cáo buổi học 3 định dạng (Tóm tắt kèm Video YouTube chính thống · Kiến thức KaTeX · Sơ đồ tư duy Mindmap PNG lưu thẳng về điện thoại cho con ôn trước kỳ thi).',
          'Khi con học giỏi đạt thành tích tốt, Phụ huynh mở Cửa hàng Toán Học Khai Sáng ngay trong ứng dụng để đặt mua máy tính cầm tay chuẩn Bộ GD&ĐT chính hãng (hưởng ưu đãi giảm 12% cho Học sinh học tốt hoặc 15% khi rủ 3 phụ huynh mua chung, giao tận nhà).',
          'Nếu cần hỗ trợ kỹ thuật vào lớp hoặc đổi lịch học, bấm biểu tượng Công cụ nổi góc màn hình (có thể kéo di chuyển tới vị trí thuận tay) để nhắn trực tiếp Zalo/Chat với Giáo vụ.',
        ],
        proTips: [
          'Khi chia sẻ Thẻ Vinh Danh hoặc Báo cáo buổi học lên Facebook/Zalo/TikTok, hãy bật sẵn công tắc "Bảo vệ quyền riêng tư" để tự động che họ đầy đủ và điểm số chi tiết của con.',
          'Nếu nút "Chia sẻ buổi Live của Thầy" không hiển thị, nghĩa là buổi học đang ở phần chữa bài nội bộ riêng tư và Thầy đang tạm khóa chia sẻ để bảo vệ lớp.',
        ],
        keyTerms: [
          'Học bạ 3 định dạng gửi Zalo & Email tự động',
          'Ưu đãi mua Máy tính GD&ĐT chính hãng cho học sinh học tốt',
          'Nút Công cụ nổi kéo thả thuận tay trái/phải',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-security-parent',
        targetSurface: 'frontend',
        label: 'Bảo mật 1 thiết bị học sinh & 2 suất Cha–Mẹ',
        connectionReason: 'Xem chi tiết cách dùng Gmail dự giờ đồng thời cho cả Bố và Mẹ ở 2 địa điểm khác nhau.',
      },
      {
        targetChapterId: 'fe-viral-sharing',
        targetSurface: 'frontend',
        label: 'Thẻ Vinh Danh Cuối Tuần & Đóng gói 4 nền tảng MXH',
        connectionReason: 'Cách tải ảnh PNG đẹp cho Facebook, Zalo, TikTok, Instagram kèm nút bảo vệ quyền riêng tư.',
      },
    ],
    masteryChecklist: [
      'Đọc thử thẻ "Tóm Tắt An Tâm 10 Giây" ở chế độ Phụ huynh trong lớp học #zpd',
      'Kiểm tra và lưu số Zalo / Email nhận Học bạ 3 định dạng sau mỗi buổi học',
      'Hiểu rõ link chia sẻ buổi Live luôn là link công khai ẩn mặt học sinh, an toàn tuyệt đối',
    ],
    quickAction: { label: 'Vào góc Phụ huynh Lớp #zpd', actionId: 'open_zpd' },
  },
];

export const BACKEND_HANDBOOK_CHAPTERS: HandbookChapter[] = [
  {
    id: 'be-superadmin-tier',
    surface: 'backend',
    contextKey: 'governance',
    roleTier: 'superadmin',
    roleLabel: 'Phân cấp 1 · SuperAdmin',
    numberLabel: 'B1',
    title: 'Quản Trị Tối Cao: Phân Quyền, Kênh YouTube, Bảo Mật Lõi & Duyệt Đề Xuất .md',
    subtitle:
      'Toàn quyền điều phối cấu trúc hệ thống, kiểm duyệt đề xuất nâng cấp qua AI Studio .md và bảo vệ tính toàn vẹn của nền tảng.',
    readTimeLabel: '5 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — 4 việc SuperAdmin kiểm soát hàng tuần',
        durationLabel: '1 phút',
        steps: [
          'Mục Quản trị & Phân quyền: Cấp hoặc thu hồi vai trò Admin, Giáo viên, Phụ huynh, Học sinh và theo dõi Nhật ký kiểm toán (Audit Log).',
          'Mục Kênh YouTube & AI Agent: Chỉ định đường dẫn kênh YouTube lưu kho bài giảng, cấu hình email nhận báo cáo và ngưỡng điểm AI tự duyệt.',
          'Mục Máy tính GD&ĐT · Bảo mật · MXH · Bảng & Micro: Khóa chế độ phòng thi, cấu hình chế độ Bảng vẽ mặc định (Đơn giản/Nâng cao), bật/tắt Google Drive cá nhân, AI Nét vẽ → LaTeX và thời gian hồi quyền Mic ưu tiên khẩn cấp (5–10 phút hoặc chỉ GV mở lại).',
          'Mục Hộp thư Đề xuất .md AI Studio: Đọc ý kiến gốc song song bản đặc tả .md do AI dịch, bấm Đã tiếp nhận / Đã nâng cấp hoặc ghi rõ lý do Chưa thực hiện, rồi sao chép .md đưa vào AI Studio nâng cấp.',
        ],
        keyTerms: [
          'Nhật ký kiểm toán (Audit Log)',
          'Hộp thư Đề xuất .md AI Studio',
          'Gộp nhiều .md thành Gói Phát Hành',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Nâng cấp liên tục mà KHÔNG xung đột hệ thống',
        whyItWorks:
          'Khi nhiều giáo viên và giáo vụ cùng góp ý, việc sửa code rời rạc dễ gây đứt gãy tính năng đang chạy ổn định (như WebSocket lớp học hay luật phân quyền Firestore). Luồng dịch sang .md chống xung đột giúp SuperAdmin kiểm soát chặt mọi thay đổi.',
        multidimensionalInsights: [
          'Chế độ trình bày song song (Ý kiến gốc | Đặc tả .md): SuperAdmin đối chiếu nhanh xem AI đã hiểu đúng ý người góp ý chưa; nếu cần điều chỉnh có thể bấm Tái tạo .md bằng AI.',
          'Chỉ báo Rủi ro Xung đột (Thấp / Trung bình / Cao): Tự động cảnh báo những đề xuất đụng chạm tới lớp bảo mật 1-học-sinh/2-phụ-huynh hoặc cơ sở dữ liệu dùng chung.',
          'Phản hồi nhân văn & Biểu tượng cảm xúc: Khi từ chối một đề xuất, việc giải thích minh bạch lý do (ví dụ tránh làm rối màn hình học sinh) kèm thả biểu cảm cảm ơn giúp đội ngũ vẫn hào hứng đóng góp lâu dài.',
        ],
        keyTerms: [
          'Chỉ báo Rủi ro Xung đột',
          'Chế độ trình bày song song Ý kiến gốc và .md',
          'Văn hóa đồng kiến tạo minh bạch',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Xuất Batch Release .md & Quy trình phát hành an toàn',
        advancedScenarios: [
          'Tick chọn 3–5 đề xuất đã duyệt có cùng nhóm chức năng và bấm Xuất 1 file .md Gói Phát Hành Tổng Hợp để AI Studio xử lý đồng bộ trong 1 lượt mà không đè mã lẫn nhau.',
          'Sau khi AI Studio triển khai xong, chuyển trạng thái hàng loạt sang Đã nâng cấp kèm ghi chú phiên bản để mọi người góp ý nhận được thông báo hoàn tất.',
        ],
        proTips: [
          'Luôn rà soát mục Các phân hệ ảnh hưởng trong file .md trước khi dán vào AI Studio.',
          'Với đề xuất chưa phù hợp giai đoạn hiện tại, dùng sẵn mẫu lý do và gợi ý cách làm thay thế ngay trên hệ thống hiện có.',
        ],
        keyTerms: [
          'Xuất Gói Phát Hành Batch .md',
          'Kiểm soát phiên bản nâng cấp',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'be-admin-tier',
        targetSurface: 'backend',
        label: 'Phân cấp 2 · Admin & Giáo vụ vận hành',
        connectionReason: 'Phối hợp giữa SuperAdmin (kiến trúc & duyệt nâng cấp) với Admin (vận hành hàng ngày).',
      },
      {
        targetChapterId: 'fe-security-parent',
        targetSurface: 'frontend',
        label: 'Trải nghiệm Bảo mật & 2 suất Cha–Mẹ ngoài Frontend',
        connectionReason: 'Hiểu tác động trực tiếp của các nút công tắc bảo mật lên buổi học thực tế.',
      },
    ],
    masteryChecklist: [
      'Mở Hộp thư Đề xuất .md AI Studio và xem thử chế độ song song Ý kiến gốc | .md',
      'Thử thả biểu cảm cảm xúc và kiểm tra luồng cập nhật trạng thái Đã tiếp nhận → Đã nâng cấp',
      'Thử chọn nhiều đề xuất để xuất 1 file .md Gói Phát Hành tổng hợp',
    ],
    quickAction: { label: 'Mở Hộp thư Đề xuất .md AI Studio', actionId: 'open_backend_inbox' },
  },
  {
    id: 'be-admin-tier',
    surface: 'backend',
    contextKey: 'academy_roster',
    roleTier: 'admin',
    roleLabel: 'Phân cấp 2 · Admin & Giáo vụ',
    numberLabel: 'B2',
    title: 'Vận Hành CRM Học Sinh – Phụ Huynh Cha/Mẹ – Giáo Viên, Lịch Học & Máy Tính GD&ĐT',
    subtitle:
      'Quản lý dữ liệu 5 phân hệ gọn nhẹ, xuất báo cáo CSV tức thì, theo dõi học phí, mã giới thiệu và kiểm duyệt danh mục máy tính.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Quản lý danh bạ 5 phân hệ & Lịch học trong 1 phút',
        durationLabel: '1 phút',
        steps: [
          'Vào mục DS GV · HS · Phụ huynh để thêm/sửa hồ sơ Học sinh, Phụ huynh (Cha & Mẹ liên kết 1-nhiều với con), Giáo viên, Nhóm học ZPD và Lịch học.',
          'Sử dụng thanh lọc đa chiều (theo trạng thái học phí, khối lớp, mức ZPD, khóa thiết bị) và bấm Xuất CSV khi cần đối chiếu kế toán hoặc báo cáo Ban giám hiệu.',
          'Vào mục Máy tính GD&ĐT · Bảo mật · MXH: Bật/tắt dòng máy tính được phép dùng trên Frontend/Phòng thi, đồng thời đồng bộ Mục 4 (Điều phối Bảng vẽ Toán, Google Drive cá nhân & Chính sách Micro chủ động) trực tiếp tới các phòng học #zpd đang diễn ra.',
          'Vào mục POS Máy tính · Affiliate & AI Agent: Tiếp nhận tức thì đơn đặt mua máy tính giao tận nhà (COD/QR), theo dõi lãi gộp, đối soát hoa hồng Affiliate cho Giáo viên (8%) & Học sinh tiêu biểu (5%), duyệt gói AI Agent Soạn Đề (Tháng/Năm/Tổ Bộ Môn) theo mô hình mua sỉ phân phối lẻ và cập nhật biểu mẫu đề chuẩn Bộ GD&ĐT mới nhất.',
          'Nếu thấy thao tác nào còn chậm hoặc thiếu trường dữ liệu, bấm ngay nút Đề xuất nâng cấp mục này ở góc trên để gửi yêu cầu tự động dịch sang .md cho SuperAdmin.',
        ],
        keyTerms: [
          'POS Máy tính giao tận nhà & Hoa hồng Affiliate',
          'Phân phối Gói AI Agent Soạn Đề (Giá sỉ → Gói Tháng/Năm)',
          'Cập nhật Biểu mẫu đề chuẩn Bộ GD&ĐT',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Sự liên thông dữ liệu CRM ↔ Lớp học ↔ Viral',
        whyItWorks:
          'Mọi dữ liệu Admin cập nhật trong Backend đều phát huy tác dụng trực tiếp ngoài Frontend mà không cần nhập liệu 2 lần.',
        multidimensionalInsights: [
          'CRM Phụ huynh ↔ 2 Suất Dự thính: Khai báo đúng Gmail Cha và Gmail Mẹ trong thẻ Phụ huynh giúp hệ thống tự động nhận diện 2 suất dự thính hợp lệ từ 2 địa điểm khác nhau.',
          'CRM Học sinh ↔ Vào lớp nhanh Gmail: Chỉ cần gán Học sinh vào đúng Nhóm học và Lịch học, các em quên mã phòng vẫn tự động vào đúng lớp chỉ bằng 1 chạm Gmail.',
          'Báo cáo Mã Giới Thiệu ↔ Tuyển sinh 0 đồng: Theo dõi danh sách phụ huynh chia sẻ Thẻ Vinh Danh / Tài liệu mang về học viên đăng ký đánh giá ZPD mới.',
        ],
        keyTerms: [
          'Đồng bộ CRM với Vào lớp nhanh',
          'Theo dõi nguồn giới thiệu phụ huynh',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Điều hành Hiệu trưởng, Dự giờ trực tiếp & Chăm sóc học sinh mới',
        advancedScenarios: [
          'Thầy Hiệu trưởng và cán bộ quản lý phân quyền mở bảng Radar Lớp học 3 mốc thời gian (Đang diễn ra / Sắp bắt đầu / Lịch học thời gian tới), lọc theo giáo viên hoặc sắp xếp theo sĩ số và số học sinh mới, rồi nhấn 1 chạm "Dự giờ ngay" để vào bất kỳ lớp nào đang chạy.',
          'Khi dự giờ, Hiệu trưởng chọn chế độ "Dự giờ im lặng" (ẩn danh không làm ảnh hưởng nhịp lớp) hoặc "Tham gia hỗ trợ", gửi Lời nhắc kín (Whisper) chỉ riêng Giáo viên thấy, theo dõi riêng các Học sinh mới (Buổi 1–4) để hỗ trợ kịp thời và chấm Phiếu dự giờ ZPD 4 tiêu chí lưu trực tiếp lên máy chủ.',
          'Khi chuẩn bị đợt thi thử học kỳ, Admin bật Khóa phòng thi trên mục Máy tính GD&ĐT để ẩn toàn bộ gói mẫu bấm nhanh và ghi nhật ký phím bấm của thí sinh.',
        ],
        proTips: [
          'Ưu tiên bấm "Dự giờ ngay" vào các lớp có gắn nhãn Học sinh mới (Buổi 1–4) hoặc trạng thái "Cần chú ý" để kịp thời hỗ trợ các em hòa nhập môi trường học mới.',
          'Luôn kiểm tra cột Trạng thái thiết bị khi phụ huynh báo con không vào được lớp do quên đăng xuất trên máy cũ.',
        ],
        keyTerms: [
          'Bảng Radar Lớp học 3 mốc thời gian (Hiệu trưởng)',
          'Dự giờ im lặng & Lời nhắc kín tới Giáo viên',
          'Theo dõi khả năng thích nghi Học sinh mới (Buổi 1–4)',
          'Phiếu dự giờ ZPD 4 tiêu chí',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'be-superadmin-tier',
        targetSurface: 'backend',
        label: 'Quy trình SuperAdmin tiếp nhận Đề xuất .md',
        connectionReason: 'Mọi ý kiến nâng cấp Admin gửi từ các tab CRM đều chảy thẳng vào Hộp thư SuperAdmin.',
      },
      {
        targetChapterId: 'fe-security-parent',
        targetSurface: 'frontend',
        label: 'Bảo mật lớp học & 2 suất Cha–Mẹ',
        connectionReason: 'Dữ liệu Gmail trong CRM quyết định trực tiếp quyền vào lớp nhanh và dự thính.',
      },
    ],
    masteryChecklist: [
      'Lọc danh sách Phụ huynh Cha–Mẹ và thử xuất file CSV',
      'Kiểm tra danh mục 4 dòng Máy tính Bộ GD&ĐT và công tắc Khóa phòng thi',
      'Thử gửi 1 Đề xuất cải tiến theo ngữ cảnh và xem bản .md AI vừa dịch',
    ],
    quickAction: { label: 'Mở CRM Học sinh · Phụ huynh · GV', actionId: 'open_backend_roster' },
  },
  {
    id: 'be-teacher-tier',
    surface: 'backend',
    contextKey: 'teacher_ops',
    roleTier: 'teacher',
    roleLabel: 'Phân cấp 3 · Giáo viên & Chuyên môn',
    numberLabel: 'B3',
    title: 'Điều Phối Học Liệu, Duyệt Giải Thích 3 Tầng & Phản Hồi Cải Tiến Chuyên Môn',
    subtitle:
      'Tối ưu quy trình chuẩn bị đề bài, kiểm duyệt chia sẻ MXH, theo dõi Timeline video và đề xuất công cụ sư phạm mới.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Quy trình 3 bước trước – trong – sau buổi dạy',
        durationLabel: '45 giây',
        steps: [
          'Trước giờ dạy: Chuẩn bị tài liệu chuẩn trong Thư viện, gắn đúng vùng ZPD và tùy chỉnh sẵn Bố cục làm việc cá nhân (3 mẫu sẵn, ẩn/hiện khung, đảo thứ tự Bảng–Biểu đồ, cỡ zoom) rồi bấm Lưu bố cục để mọi buổi dạy sau giữ nguyên đúng ý thầy cô.',
          'Trong giờ dạy (#zpd): Dùng quyền Quản trị Micro tối cao, phóng to/thu nhỏ từng thành phần riêng lẻ, bật "Chiếu Spotlight" đồng bộ ánh nhìn cả lớp, mở Bảng vẽ Nâng cao + Máy tính GD&ĐT kéo thả, và theo dõi Lời nhắc kín từ Ban giám hiệu khi có dự giờ.',
          'Sau giờ dạy: Kiểm tra Timeline video AI tạo tự động, trả lời các câu hỏi trên Bảng Chung Của Lớp (ưu tiên câu có nhiều lượt +1), và gửi Đề xuất cải tiến công cụ giảng dạy khi phát hiện nhu cầu thực tế.',
        ],
        keyTerms: [
          'Lưu bố cục làm việc cá nhân của Giáo viên',
          'Phóng to từng thành phần & Chiếu Spotlight đồng bộ',
          'Trả lời Bảng Chung Của Lớp & Duyệt giải thích 3 tầng',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Biến trải nghiệm đứng lớp thành nâng cấp sản phẩm',
        whyItWorks:
          'Giáo viên là người trực tiếp cảm nhận từng giây vướng mắc trên bảng vẽ, công thức LaTeX hay tương tác với học sinh. Hệ thống Đề xuất Ngữ cảnh biến ý tưởng sư phạm của thầy cô thành đặc tả kỹ thuật .md chuẩn xác mà thầy cô không cần biết lập trình.',
        multidimensionalInsights: [
          'Góp ý ngay tại chỗ: Khi đang đọc Cẩm nang hoặc xem công cụ, thầy cô chỉ cần mô tả tình huống sư phạm (ví dụ "Cần thêm mẫu bấm hệ 3 ẩn cho lớp 10"), AI tự phiên dịch sang cấu trúc kỹ thuật kèm kiểm tra không làm hỏng bài thi hiện có.',
          'Theo dõi tiến độ minh bạch: Trong mục Đề xuất của tôi, thầy cô thấy ngay khi SuperAdmin thả tim cảm ơn, tiếp nhận và hoàn thành nâng cấp.',
        ],
        keyTerms: [
          'Chuyển hóa ý tưởng sư phạm sang đặc tả .md',
          'Mục Đề xuất của tôi',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Phối hợp Chuyên môn & Bồi dưỡng học sinh dẫn dắt',
        advancedScenarios: [
          'Đề cử học sinh lớp trên có năng lực tư duy tốt tham gia hỗ trợ giải đáp ở Tầng 2 (Peer Scaffolding), giúp chính các em củng cố kiến thức sâu hơn gấp đôi.',
          'Dùng dữ liệu Nhật ký bấm máy phòng thi của học sinh để cá nhân hóa buổi phụ đạo 15 phút đầu giờ tiếp theo.',
        ],
        proTips: [
          'Dùng nút Khoanh tròn và Ghi chú lề ngay trong Cẩm nang này để lưu bộ quy trình đứng lớp riêng của mình.',
        ],
        keyTerms: [
          'Peer Scaffolding — Học sinh lớp trên hỗ trợ',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-zpd-classroom',
        targetSurface: 'frontend',
        label: 'Lớp học thông minh đa bảng #zpd',
        connectionReason: 'Áp dụng trực tiếp quy trình giảng dạy, mic và thị phạm máy tính.',
      },
      {
        targetChapterId: 'be-superadmin-tier',
        targetSurface: 'backend',
        label: 'Hộp thư SuperAdmin tiếp nhận góp ý giáo viên',
        connectionReason: 'Xem cách SuperAdmin phản hồi và lên lịch nâng cấp các ý tưởng của giáo viên.',
      },
    ],
    masteryChecklist: [
      'Nắm vững quy trình 3 bước Trước – Trong – Sau buổi dạy',
      'Thử dùng nút Đề xuất nâng cấp để gửi 1 ý tưởng sư phạm và xem tiến độ',
    ],
    quickAction: { label: 'Mở Lớp học #zpd', actionId: 'open_zpd' },
  },
  {
    id: 'be-parent-student-tier',
    surface: 'backend',
    contextKey: 'parent_student_guide',
    roleTier: 'parent',
    roleLabel: 'Phân cấp 4 · Phụ huynh & Học sinh',
    numberLabel: 'B4',
    title: 'Hướng Dẫn Đồng Hành: Dự Thính Minh Bạch, Ôn Tập 3 Tầng & Gửi Góp Ý Trải Nghiệm',
    subtitle:
      'Quyền lợi, nghĩa vụ và cách phụ huynh – học sinh phối hợp cùng trung tâm để tạo môi trường học tập văn minh, hạnh phúc.',
    readTimeLabel: '3 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Những quyền lợi thiết yếu của gia đình',
        durationLabel: '30 giây',
        steps: [
          'Đăng nhập bằng Gmail đã đăng ký để dùng nút Vào lớp nhanh (học sinh) hoặc vào dự thính im lặng tối đa 2 suất Cha & Mẹ từ 2 nơi khác nhau.',
          'Phụ huynh khai báo Zalo và Email nhận Học bạ, bảng điểm & báo cáo học tập 2 chiều (sau khi lưu sẽ tự thu gọn kèm nút Chỉnh sửa bên cạnh); cuối buổi có sẵn Báo cáo 3 định dạng (Đa phương tiện kèm YouTube trung tâm · Kiến thức KaTeX · Mindmap PNG) và Bộ chia sẻ 4 nền tảng Facebook/Zalo/TikTok/Instagram.',
          'Học sinh có thể phóng to từng khung học tập, bật Chế độ Học Tập trung, vẽ nháp gửi câu hỏi riêng cho thầy và theo dõi lời giải, gợi ý cùng bạn bè trên Bảng Chung Của Lớp.',
          'Khi mong muốn nền tảng thuận tiện hơn cho con hoặc phụ huynh, bấm Đề xuất cải tiến để gửi thẳng tới Ban điều hành (SuperAdmin) và theo dõi phản hồi công khai.',
        ],
        keyTerms: [
          'Dự thính Cha và Mẹ từ 2 nơi khác nhau',
          'Đăng ký nhận Học bạ Zalo & Email tự thu gọn',
          'Báo cáo 3 định dạng & Chia sẻ 4 nền tảng MXH',
          'Bảng Nháp Riêng & Bảng Chung Của Lớp',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Đồng hành nhẫn nại, tôn trọng nhịp lớn lên của con',
        whyItWorks:
          'Khi phụ huynh hiểu triết lý ZPD — cho phép con có thời gian im lặng tư duy và vấp ngã an toàn trước khi thầy gợi mở từng nấc — con sẽ hình thành sự tự tin bền vững thay vì học vẹt đối phó.',
        multidimensionalInsights: [
          'Bình luận dự thính tinh tế: Thay vì nhắc bài trực tiếp cho con, cha mẹ gửi lời động viên hoặc nhắn riêng cho thầy qua ô bình luận dự thính để thầy điều chỉnh mức gợi mở phù hợp.',
          'Lan tỏa niềm vui học tập: Tải Thẻ Vinh Danh Cuối Tuần của con để ghi nhận nỗ lực đúng lúc, khuyến khích thói quen học tập tự giác.',
        ],
        keyTerms: [
          'Tôn trọng nhịp tư duy của con',
          'Bình luận dự thính tinh tế',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Kết nối 3 bên Gia đình – Thầy cô – Hệ thống',
        advancedScenarios: [
          'Đánh giá chất lượng lời giải 3 tầng và góp ý trải nghiệm trên di động/máy tính bảng để SuperAdmin liên tục tối ưu giao diện học cho con.',
        ],
        proTips: [
          'Lưu trang #handbook hoặc bấm biểu tượng Cẩm nang bất cứ khi nào cần tra cứu nhanh thao tác.',
        ],
        keyTerms: [
          'Kết nối 3 bên Gia đình Thầy cô Hệ thống',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-viral-sharing',
        targetSurface: 'frontend',
        label: 'Thẻ Vinh Danh Cuối Tuần & Mã giới thiệu',
        connectionReason: 'Ghi nhận tiến bộ của con và tặng suất đánh giá ZPD miễn phí cho bạn bè.',
      },
    ],
    masteryChecklist: [
      'Nắm rõ nguyên tắc dự thính im lặng và tối đa 2 suất Cha–Mẹ',
      'Biết cách gửi góp ý cải tiến và xem trạng thái phản hồi từ SuperAdmin',
    ],
    quickAction: { label: 'Mở Lịch học & Nhắc trước 10 phút', actionId: 'open_schedule' },
  },
  {
    id: 'be-cloudflare-google-meet-infra',
    surface: 'backend',
    contextKey: 'cloudflare_edge',
    roleTier: 'superadmin',
    roleLabel: 'Phân cấp 1 · SuperAdmin & Hạ tầng',
    numberLabel: 'B5',
    title: 'Hạ Tầng Tiết Kiệm Tối Đa: Cloudflare Free Tier (SFU 1TB · R2 · D1 · Stream) & Google Meet 4 Bảng',
    subtitle:
      'Quản trị định tuyến video 1 Thầy – 20 Trò với chi phí gần như 0 đồng, xuất gói chuyển dữ liệu sang Cloudflare D1/R2 chỉ bằng 1 chạm và kích hoạt Google Meet Add-on cho toàn trung tâm.',
    readTimeLabel: '4 phút đọc',
    zpdContent: {
      level1Independent: {
        headline: 'Nấc 1 · Vùng Độc Lập — Truy cập & chuyển đổi hạ tầng trong 60 giây',
        durationLabel: '60 giây',
        steps: [
          'Trong Backend 4 trụ cột, bấm phím tắt Ctrl+K (hoặc vào mục 4. Hệ thống & Bảo mật → Trung tâm Hệ thống & Cloudflare → tab phụ "Cloudflare Edge & Google Meet").',
          'Chọn kênh Video mặc định cho lớp 20 học sinh: "Nhúng Lớp 4 Bảng vào Google Meet (0đ phí Video)" hoặc "Cloudflare Realtime SFU + TURN (1.000 GB/tháng miễn phí)".',
          'Bấm các nút "Test TURN/STUN Edge", "Test SFU 1TB", "Test Stream Live" và "Test R2 SigV4" để kiểm tra trực tiếp tình trạng sẵn sàng của biến môi trường trên máy chủ (tuyệt đối bảo mật, không nhập khóa API trên trình duyệt).',
          'Bấm "Xuất SQL nạp Cloudflare D1 (.sql)" và "Tải cấu hình wrangler.toml" để chuyển toàn bộ dữ liệu CRM, POS, Lịch học, Kho tài liệu sang Cloudflare D1 (5 GB miễn phí) và Media sang Cloudflare R2 (10 GB miễn phí, 0đ phí băng thông).',
        ],
        keyTerms: [
          'Phím tắt Ctrl+K tìm nhanh mọi phân hệ Backend',
          'Cloudflare Realtime SFU + TURN (1.000 GB/tháng miễn phí)',
          'Xuất SQL Cloudflare D1 & Cấu hình wrangler.toml 1 chạm',
          'Cloudflare R2 (10 GB miễn phí · 0đ phí Egress)',
        ],
      },
      level2ZpdDeep: {
        headline: 'Nấc 2 · Vùng Phát Triển Gần (ZPD) — Chiến lược 0 đồng Video + 0 đồng Egress dễ mở rộng',
        whyItWorks:
          'Chi phí lớn nhất của một nền tảng EdTech không nằm ở giao diện web mà nằm ở băng thông Video trực tiếp và băng thông tải lại bài giảng/PDF. Kết hợp Google Meet Add-on + Cloudflare R2/D1 giúp trung tâm vận hành hàng chục lớp 20 học sinh ở mức chi phí sát 0 đồng nhưng vẫn sẵn sàng nâng cấp lên quy mô hàng nghìn học viên.',
        multidimensionalInsights: [
          'Hai đường song song linh hoạt: Dùng Google Meet Add-on để tận dụng hạ tầng họp miễn phí của Google cho lớp 20–100 người, đồng thời giữ sẵn cầu nối Cloudflare Realtime SFU (1 TB/tháng miễn phí) nếu muốn lớp học chạy khép kín 100% trong domain toankhaisang.app.',
          'Di chuyển dữ liệu không khóa chặt nhà cung cấp (Zero Vendor Lock-in): Công cụ Migration Inventory tự kiểm kê toàn bộ tập dữ liệu và đóng gói thành chuẩn SQL SQLite cho Cloudflare D1 chỉ với 1 lệnh wrangler.',
          'Đồng bộ đường link Livestream công khai: Cấu hình sẵn link YouTube Live, Facebook Fanpage Live và Zalo OA tại một nơi duy nhất để toàn bộ phòng học tự động sử dụng khi Thầy bật quyền chia sẻ cho Phụ huynh.',
        ],
        keyTerms: [
          'Kiến trúc song song Google Meet Add-on và Cloudflare SFU',
          'Zero Egress Fees với Cloudflare R2',
          'Quản trị tập trung link Livestream đa nền tảng',
        ],
      },
      level3Mastery: {
        headline: 'Nấc 3 · Vùng Làm Chủ — Triển khai thật Google Meet Add-on & Nâng cấp quy mô lớn',
        advancedScenarios: [
          'Tải file google-meet-addon-manifest.json trực tiếp từ Backend, nạp vào Google Workspace Marketplace SDK với Project Number trong Secrets máy chủ để cài đặt tiện ích "Lớp Học 4 Bảng ZPD" cho toàn bộ tài khoản giáo viên và học sinh.',
          'Khi số lượng lớp tăng vượt 1.000 GB/tháng miễn phí của Cloudflare Realtime, phí vượt hạn mức chỉ $0.05/GB (rẻ hơn 5–10 lần các dịch vụ video trả phí theo phút) mà không cần sửa bất kỳ dòng code phòng học nào.',
        ],
        proTips: [
          'Dùng nút "Mở Side Panel" và "Mở Main Stage" ngay trong tab Cloudflare Edge & Google Meet để tập huấn cho giáo viên trước khi đưa vào dạy thật.',
          'Luôn chạy sao lưu xuất file tks-d1-migration.sql định kỳ cuối tuần trước các đợt tuyển sinh lớn.',
        ],
        keyTerms: [
          'Triển khai Google Workspace Marketplace Manifest',
          'Mở rộng Cloudflare Realtime $0.05/GB vượt hạn mức miễn phí',
        ],
      },
    },
    crossLinks: [
      {
        targetChapterId: 'fe-teacher-meet-cloudflare-live',
        targetSurface: 'frontend',
        label: 'Cẩm nang Giáo viên dạy Google Meet 4 Bảng & Livestream',
        connectionReason: 'Hướng dẫn thao tác thực tế ngoài phòng học cho giáo viên sau khi Admin bật hạ tầng.',
      },
      {
        targetChapterId: 'be-superadmin-tier',
        targetSurface: 'backend',
        label: 'Quản trị Tối cao: Phân quyền & Hộp thư Đề xuất .md',
        connectionReason: 'Phối hợp phân quyền SuperAdmin và tiếp nhận đề xuất tối ưu hạ tầng từ đội ngũ.',
      },
    ],
    masteryChecklist: [
      'Mở tab Cloudflare Edge & Google Meet và chạy thử nút "Test TURN/STUN Edge"',
      'Tải thử file google-meet-addon-manifest.json và xem trước chế độ Side Panel / Main Stage',
      'Xuất thử file tks-d1-migration.sql và wrangler.toml để kiểm tra bảng kiểm kê dữ liệu',
    ],
    quickAction: { label: 'Mở Quản trị Hạ tầng & Bảo mật', actionId: 'open_backend_platform' },
  },
];

export const ALL_HANDBOOK_CHAPTERS: HandbookChapter[] = [
  ...FRONTEND_HANDBOOK_CHAPTERS,
  ...BACKEND_HANDBOOK_CHAPTERS,
];
