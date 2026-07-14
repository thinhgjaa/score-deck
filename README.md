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

Site **phải** phục vụ bản Vite build (thư mục `dist`), không phải file nguồn trên `main`.

### Cấu hình đúng (một lần)

1. Push code lên `main` — workflow **Deploy GitHub Pages** sẽ build và đẩy lên nhánh `gh-pages`.
2. Repo → **Settings** → **Pages**:
   - **Source:** Deploy from a branch
   - **Branch:** `gh-pages` · folder `/ (root)`
   - bấm **Save**
3. **Không** chọn branch `main` (chọn `main` = trang trắng + vòng xanh vì CSS/JS không load).
4. Đợi ~1–2 phút, mở: `https://<user>.github.io/score-deck/` rồi hard refresh (`Ctrl+Shift+R`).

Kiểm tra nhanh: View Source trang live phải có dòng dạng `/score-deck/assets/index-….js` — nếu vẫn thấy `/src/main.js` là đang deploy nhầm nhánh `main`.

Data chỉ nằm trên từng máy (localStorage). Nên **Export JSON** trước khi xoá data hoặc đổi máy.
## License

MIT — xem [LICENSE](LICENSE).
