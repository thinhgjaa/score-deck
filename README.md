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

1. Đảm bảo `vite.config.js` có `base: '/score-deck/'` (đúng tên repo).
2. Commit cả `package-lock.json` (workflow dùng `npm ci`).
3. Push lên `main` — Actions build & deploy.
4. Repo → **Settings** → **Pages** → Source: **GitHub Actions**.
5. URL: `https://<user>.github.io/score-deck/`.

Data chỉ nằm trên từng máy (localStorage). Nên **Export JSON** trước khi xoá data hoặc đổi máy.
## License

MIT — xem [LICENSE](LICENSE).
