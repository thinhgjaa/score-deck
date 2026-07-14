# Score Deck

Web app lưu **điểm đánh bài** theo phiên và **ghi nợ tiền** với các thành viên. Data nằm trên máy bạn (`localStorage`), chạy tĩnh trên **GitHub Pages**.

## Tính năng

- Quản lý danh sách thành viên dùng chung
- **Score session** — nhập điểm theo vòng, tự cộng tổng, xem lại lịch sử
- **Debt note** — ghi nhanh nợ lúc chơi (thiếu tiền lẻ), số dư theo người, tất toán
- Lịch sử chi tiết; export / import JSON để backup hoặc chuyển máy

## Tài liệu build

Chi tiết sản phẩm, data model, UI và deploy: xem **[SPEC.md](SPEC.md)**.

## Chạy local

```bash
npm install
npm run dev
```

Build production:

```bash
npm run build
npm run preview
```

## Deploy GitHub Pages

App Vite **bắt buộc** deploy bản `dist/` qua GitHub Actions — không publish nhánh `main` (file nguồn).

### Cấu hình đúng (một lần)

1. Push lên `main` → workflow **Deploy GitHub Pages** chạy.
2. Repo → **Settings** → **Pages**:
   - **Source:** **GitHub Actions** (không chọn Deploy from a branch / `main` / `gh-pages`)
3. Đợi Actions xanh (~1–2 phút).
4. Mở `https://<user>.github.io/score-deck/` và hard refresh (`Ctrl+Shift+R`).

**Kiểm tra View Source:** phải thấy `/score-deck/assets/index-….js` và `….css`.  
Nếu thấy `/src/main.js` hoặc thiếu CSS → đang deploy sai / cache cũ.

Local: `npm run dev` → `http://localhost:5173/score-deck/` (có `/score-deck/` giống production).

Data chỉ nằm trên từng máy (localStorage). Nên **Export JSON** trước khi xoá data hoặc đổi máy.
## License

MIT — xem [LICENSE](LICENSE).
