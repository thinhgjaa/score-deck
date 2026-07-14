# Score Deck — Product & Build Spec

Blueprint để implement web app **Score Deck**: lưu điểm đánh bài và ghi nợ tiền với thành viên. Data local, deploy GitHub Pages.

## 1. Mục tiêu sản phẩm

- Web tĩnh dùng trên điện thoại/máy tính khi chơi bài hoặc theo dõi nợ giữa các thành viên.
- **Hai chế độ riêng**: Score session (điểm bài) và Debt note (nợ tiền).
- **Thành viên dùng chung** giữa hai chế độ.
- Không server, không login; data lưu trên browser (`localStorage`).
- Có lịch sử để xem lại, xóa từng mục, và export/import JSON để chuyển máy.

## 2. Stack kỹ thuật

| Mục | Chọn |
|-----|------|
| Build | Vite |
| UI | Vanilla HTML / CSS / JS (ES modules) |
| Backend | Không |
| Persistence | `localStorage` |
| Hosting | GitHub Pages (static `dist/`) |

Không dùng framework (React/Vue/…) trừ khi sau này refactor có lý do rõ; MVP giữ vanilla để deploy Pages đơn giản.

## 3. Cấu trúc repo đề xuất

```text
score-deck/
├── index.html
├── package.json
├── vite.config.js
├── .github/workflows/deploy-pages.yml
├── src/
│   ├── main.js
│   ├── styles/
│   ├── lib/
│   │   ├── storage.js      # load/save localStorage, export/import
│   │   ├── id.js           # generate id (crypto.randomUUID hoặc fallback)
│   │   └── money.js        # format số tiền (VND)
│   ├── data/
│   │   └── models.js       # shape helpers / defaults
│   └── views/
│       ├── members.js
│       ├── scores.js
│       ├── debts.js
│       └── history.js
├── SPEC.md
├── README.md
└── LICENSE
```

Tên file có thể chỉnh nhẹ miễn là tách rõ: storage, members, scores, debts, history.

## 4. Hai chế độ

### 4.1 Score session (Điểm bài)

Luồng:

1. Vào màn **Điểm bài** → tạo phiên chơi → chọn ≥ 2 thành viên.
2. Nhập điểm theo **vòng (round)**: mỗi round là điểm của từng `memberId` (số nguyên, có thể âm).
3. Có thể thêm round tiếp; app tính **tổng (totals)** = tổng các round theo từng người.
4. Sửa được vòng mới nhất (có confirm). Xóa phiên / đổi tên trong màn chơi.

Yêu cầu UI tối thiểu:

- Form tạo phiên + multi-select thành viên.
- Bảng điểm: hàng = round, cột = thành viên.
- Nút thêm round, sửa vòng mới, xóa round.

### 4.2 Debt note (Nợ tiền)

Thiết kế cho lúc chơi bài / thiếu tiền lẻ: ghi **nhiều giao dịch liên tục** với từng người.

Luồng nhanh:

1. Chọn **người** (ô lưới hiện số dư đang mở với người đó).
2. Chọn **Tôi nợ họ** / **Họ nợ tôi**.
3. Chạm chip số tiền (10k–500k; chạm thêm = cộng dồn) hoặc nhập tay → **Ghi giao dịch**.
4. Giữ nguyên người + hướng để ghi tiếp; chỉ reset số tiền.
5. **Tất toán** với người đang chọn: đánh dấu hết giao dịch `open` của người đó thành `paid` (có confirm).
6. Mỗi lần ghi là một dòng lịch sử; có thể sửa / đánh dấu đã trả / xóa từng giao dịch.

Ghi chú tuỳ chọn (thu gọn). Filter: còn nợ / đã trả / tất cả.

## 5. Thành viên dùng chung

- CRUD: thêm (tên bắt buộc, trim), sửa tên, xóa.
- Khi xóa thành viên: chặn nếu đang được dùng trong bất kỳ `scoreSessions` hoặc `debtNotes` chưa xóa; hoặc cascade theo lựa chọn implement — **MVP: chặn xóa và báo lỗi rõ ràng**.
- Cả Score session và Debt note chỉ chọn từ danh sách này.

## 6. History

Hai tab hoặc hai section trong một màn **Lịch sử**:

| Tab | Nội dung tóm tắt |
|-----|------------------|
| Phiên điểm | Ngày, title (hoặc “Phiên không tên”), danh sách tên người chơi, totals ngắn |
| Nợ tiền | Ngày, from → to, amount, status |

Hành động:

- Xem chi tiết (read-only hoặc đi tới màn edit).
- Xóa một session / một debt (confirm).
- **Xóa toàn bộ data local** (confirm mạnh) + **Export JSON** / **Import JSON** (ghi đè hoặc merge — MVP: **import ghi đè toàn bộ** sau confirm).

## 7. Data model

Key `localStorage`: `score-deck:v1`

Hình dạng root object:

```json
{
  "appMeta": { "version": 2 },
  "members": [
    { "id": "uuid", "name": "An", "createdAt": "ISO-8601" }
  ],
  "scoreSessions": [
    {
      "id": "uuid",
      "title": "Tối thứ 6",
      "memberIds": ["uuid1", "uuid2"],
      "rounds": [
        { "scores": { "uuid1": 10, "uuid2": -5 } }
      ],
      "totals": { "uuid1": 10, "uuid2": -5 },
      "createdAt": "ISO-8601",
      "updatedAt": "ISO-8601"
    }
  ],
  "debtNotes": [
    {
      "id": "uuid",
      "memberId": "uuid1",
      "direction": "owe",
      "amount": 50000,
      "note": "Tiền cafe",
      "status": "open",
      "createdAt": "ISO-8601",
      "updatedAt": "ISO-8601"
    }
  ]
}
```

Quy ước:

- `id`: string UUID.
- `amount`: số nguyên VND (không dấu phẩy trong storage).
- `direction`: `"owe"` (tôi nợ họ) | `"owed"` (họ nợ tôi); `memberId` là người đối ứng.
- `status`: chỉ `"open"` | `"paid"`.
- `totals` luôn được recalculate từ `rounds` khi lưu — không tin totals từ UI mà không tính lại.
- Khi load, nếu key thiếu hoặc JSON lỗi: khởi tạo store rỗng + `appMeta.version = 2` (không crash).
- Legacy debt `fromMemberId`/`toMemberId` được normalize sang model mới khi load.
### Export / Import (MVP)

- **Export**: download file `score-deck-backup-YYYYMMDD.json` chứa toàn bộ root object.
- **Import**: chọn file JSON → validate shape cơ bản (`members` / `scoreSessions` / `debtNotes` là array) → confirm → ghi đè `localStorage` → reload UI.

## 8. UI / UX shell

Mobile-first. Navigation chính (bottom nav hoặc top nav):

1. **Thành viên**
2. **Điểm bài**
3. **Nợ tiền**
4. **Lịch sử** (trong đó có export/import và xóa hết data)

Yêu cầu chung:

- Form validation: tên không trống; điểm là số hợp lệ; amount > 0; from ≠ to; ít nhất 2 người trong score session.
- Feedback lỗi inline hoặc toast ngắn.
- Không bắt buộc dark mode / design system nặng; CSS sạch, đọc được trên mobile.

## 9. Vite & GitHub Pages

### `vite.config.js`

- `base: '/score-deck/'` khi deploy **project site** `https://<user>.github.io/score-deck/`.
- Nếu sau này dùng user/org site ở root, đổi `base: '/'`.

### Scripts `package.json`

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

### Workflow (đề xuất)

File `.github/workflows/deploy-pages.yml`:

- Trigger: push lên `main`.
- Job: checkout → setup Node → `npm ci` → `npm run build`.
- Deploy thư mục `dist` lên GitHub Pages (actions/upload-pages-artifact + deploy-pages, hoặc peaceiris/actions-gh-pages).

### Bật Pages (thủ công một lần)

1. Repo Settings → Pages.
2. Source: **GitHub Actions** (nếu dùng workflow artifact).
3. Đợi workflow xanh sau push `main`.
4. URL: `https://thinhgjaa.github.io/score-deck/` (điều chỉnh theo owner/repo).

## 10. Acceptance criteria (done khi)

- [x] Thêm / sửa / xóa (có chặn) thành viên; danh sách dùng được ở cả hai chế độ.
- [x] Tạo score session, thêm nhiều round, totals đúng; refresh trang vẫn còn.
- [x] Tạo debt note, đổi `open` ↔ `paid`; refresh vẫn còn.
- [x] History liệt kê hai loại; xem chi tiết; xóa từng mục.
- [x] Export / import JSON hoạt động; xóa toàn bộ data sau confirm.
- [x] `npm run build` thành công; app chạy trên GitHub Pages với base path đúng (asset không 404).

## 11. Out of scope

- Backend, database, sync cloud, multi-device realtime.
- Auth / multi-user account.
- PWA offline phức tạp (service worker) — không bắt buộc MVP.
- Đa ngôn ngữ i18n; UI tiếng Việt là đủ.
- Luật điểm theo từng game bài cụ thể (chỉ lưu số điểm người nhập).

## 12. Ghi chú implement

- Viết code theo module ES; một entry `main.js` route view theo hash (ví dụ `#/members`, `#/scores`, `#/scores/<id>`, `#/debts`, `#/debts/<id>`, `#/history`).
- Mọi ghi `localStorage` đi qua `storage.js` (không `localStorage.setItem` rải rác).
- Deep-link: refresh giữ phiên điểm / giao dịch nợ đang mở.
- Ưu tiên đúng data + luồng; polish UI sau nếu còn thời gian.
