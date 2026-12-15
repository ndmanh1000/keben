# Kề Bên

Photobooth cho hai người ở xa nhau: tạo phòng, gửi mã cho người kia, cùng đếm ngược và nhận về một dải ảnh chung.

## Chạy thử

Cần Node.js 20 trở lên.

```bash
npm install
npm run dev
```

Mở http://localhost:3000. Để thử chụp đôi trên một máy, mở thêm một cửa sổ ẩn danh và vào phòng bằng mã.

## Tính năng

- Chụp đôi từ xa: hai máy đếm ngược và chụp cùng lúc, mỗi người một nửa khung.
- Chụp một mình: khi chưa có ai vào phòng, bấm "Chưa có ai? Chụp một mình". Mỗi ô trên dải là một ảnh nguyên.
- Nói chuyện trực tiếp qua micro trong lúc chờ, lúc chụp và lúc xem dải ảnh. Ô hình sáng viền khi có người đang nói, có dấu báo khi ai đó tắt micro.
- 14 mẫu khung (Noel, Tết…), hai bố cục dải dọc và lưới, bộ lọc màu, tải PNG/GIF, link chia sẻ 24 giờ.
- Làm đẹp: thon mặt, làm sáng, làm mịn, trang điểm. Xử lý ngay trên máy người dùng, không gửi hình đi đâu. Mô hình nhận diện khuôn mặt nằm trong `public/mediapipe/` và chỉ tải khi bật thon mặt hoặc trang điểm.

## Chạy thật

```bash
npm run build
npm start
```

Trình duyệt chỉ cho dùng camera trên `localhost` hoặc trang HTTPS, nên khi đưa lên máy chủ phải đặt sau một proxy có HTTPS (Caddy, Nginx…). Proxy không được gom (buffer) phản hồi của `/api/rooms/*/events`, vì đây là luồng sự kiện giữ kết nối lâu.

## Cấu hình

| Biến môi trường | Ý nghĩa | Mặc định |
| --- | --- | --- |
| `DATA_DIR` | Thư mục lưu phòng và ảnh | `./data` |
| `ICE_SERVERS` | Danh sách máy chủ STUN/TURN, dạng JSON | STUN công cộng của Google |

Hình và tiếng đi thẳng giữa hai máy (WebRTC). Nếu hai người ở sau mạng chặn kết nối trực tiếp (mạng công ty, một số mạng 4G) thì cần thêm máy chủ TURN:

```bash
ICE_SERVERS='[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:turn.example.com:3478","username":"ten","credential":"matkhau"}]'
```

## Video giới thiệu

Đặt một file video vào `public/video/gioi-thieu.mp4` rồi build lại (hoặc khởi động lại `npm run dev`). Trang chủ sẽ tự hiện thêm mục "Xem thử một lượt chụp" phát video này, tắt tiếng và lặp lại. Nên dùng video ngang 16:9, dưới 10 MB.

## Dữ liệu

- Mỗi phòng tối đa hai người, nằm trong `data/rooms/<MÃ>/`.
- Ảnh tự xoá sau 24 giờ kể từ lần chụp cuối; phòng bỏ không quá 6 giờ cũng bị xoá.
- Không có tài khoản. Mỗi người vào phòng nhận một khoá riêng lưu trong trình duyệt, nên tải lại trang vẫn giữ chỗ.

## Giao diện

Dùng Tailwind CSS v4. Bộ màu, phông chữ và điểm gãy khai báo trong `app/globals.css` (khối `@theme`); file này chỉ còn phần nền và các `@keyframes`. Kiểu dáng viết thẳng bằng class trong component, các chuỗi class dùng lại nhiều nơi (nút, ô nhập, khung trang, màn dải ảnh) nằm ở `components/ui.tsx`.

- `max-lg:` tablet và bố cục một cột (≤ 1020px), `max-md:` điện thoại (≤ 820px), `max-xs:` điện thoại nhỏ (≤ 380px).
- `short:` điện thoại xoay ngang, `pointer-coarse:` màn cảm ứng.
- Màn từ 2200px trở lên tự phóng cả trang.

## Cấu trúc

```
app/            trang và API
components/     giao diện (trang chủ, phòng chờ, lúc chụp, kết quả)
lib/shared.ts   kiểu dữ liệu và hằng số dùng chung
lib/server/     lưu phòng, kiểm tra quyền, giới hạn tần suất
lib/client/     camera, kết nối hai máy, ghép dải ảnh, xuất PNG/GIF
```
