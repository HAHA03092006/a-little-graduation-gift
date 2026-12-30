# The Little Graduation Garden

Một khu vườn kể chuyện bằng ảnh tốt nghiệp, viết bằng JavaScript, Three.js và Vite. Trang tĩnh trên [GitHub Pages](https://haha03092006.github.io/a-little-graduation-gift/) chỉ hiển thị cổng khi thiếu phần mời riêng. Đừng dán liên kết mời, mã QR hoặc ảnh riêng tư vào Issues, README hay Actions.

## Chỉnh sửa trên máy người tặng

Mở **Chinh-sua.cmd** bằng cách nhấp đúp trên Windows hoặc chạy `npm run editor` trong kho Git gốc. Công cụ cần Node.js 24, thư mục `../private-garden` của người tặng và các gói được cài bằng `npm ci`. Nếu trình duyệt không tự mở, dùng liên kết tạm hiện ở cửa sổ lệnh. Không chia sẻ liên kết đó.

1. Nhập tên, ngày, lời chúc, nội dung thư, chữ ký và phần kết. Các ô tên và ngày có thể bỏ trống. Tiêu đề trong công cụ áp dụng sau khi mở khóa. Tiêu đề xem trước công khai nằm trong `index.html`.
2. Chọn ảnh, sửa danh mục, kéo ảnh để đổi thứ tự. Chọn nhạc MP3 của bạn nếu muốn. Nhạc tùy chỉnh thay nhạc sau khi mở khóa. Mặc định dùng bản nhạc không lời sáng tác riêng, chuyển đoạn theo từng cảnh.
3. Nhập từng mật khẩu thành một dòng, giữ nguyên số 0 đầu và dấu nối. Thay mật khẩu sẽ không thay địa chỉ mời. Nhấn lưu để mã hóa, mở xem trước rồi thử với mật khẩu mới. Có thể khôi phục phiên bản liền trước. Tắt máy chủ quản lý bằng Ctrl+C sau khi xong.
4. Mở **Cap-nhat.cmd** hoặc chạy `node tools/publish.mjs` từ kho Git gốc. Công cụ chỉ thêm dữ liệu đã mã hóa trong `public/vault` vào Git. Đợi [Actions](https://github.com/HAHA03092006/a-little-graduation-gift/actions) báo thành công, sau đó tải lại liên kết mời cũ. Cần xác thực Git với quyền ghi vào kho này.

## Thay tệp ảnh

Giữ đúng mã ảnh và đuôi ảnh ban đầu ở thư mục cha. Sao lưu ảnh trước khi thay. Chạy `python -m pip install pillow pillow-heif`, sau đó `python tools/photos.py --source .. --out ../private-garden --force`. Nếu ảnh mới đổi kích thước, cập nhật width, height của ảnh tương ứng trong `../private-garden/content.json` theo `images.json`. Chạy `npm run seal`, thử lại rồi cập nhật. Không thêm ảnh gốc hoặc thư mục riêng vào Git. Nút tải trên website lưu WebP chất lượng cao đã bỏ dữ liệu vị trí.

## Dữ liệu và bảo mật

- Chỉ chia sẻ liên kết mời đầy đủ, có phần sau dấu #. Gửi mật khẩu qua kênh riêng. Một số ứng dụng có thể cắt phần này, khi đó hãy dùng QR hoặc sao chép đầy đủ sang trình duyệt.
- Ảnh hiển thị, ảnh nhỏ và nội dung nằm trong các gói AES-256-GCM. Trình duyệt kết hợp mã mời ngẫu nhiên 32 byte với mật khẩu qua PBKDF2-SHA256 để mở khóa dữ liệu. Khóa và mật khẩu không nằm trong mã nguồn công khai. Chỉ biểu tượng, đồ họa khu vườn, nhạc mặc định, mô hình, tiêu đề và hình xem trước là công khai.
- Đây là trang tĩnh. Không có máy chủ xác thực hoặc giới hạn số lần thử ở máy chủ. Có thời gian chờ trong giao diện. Người có đầy đủ liên kết hoặc mã QR có thể thử đoán mật khẩu ngoại tuyến. Người đã xem có thể lưu ảnh. Đổi mật khẩu không thu hồi dữ liệu đã lưu hoặc mã hóa từ lịch sử Git. Nếu mã mời bị lộ, cần tạo bộ khóa mới, mã hóa lại và chủ động thay liên kết.
- Khu quản lý chỉ chạy tại 127.0.0.1, có mã truy cập ngẫu nhiên riêng mỗi lần khởi động. Cất giữ bản sao riêng của `content.json`, `keys.json`, `images.json`, nhạc tùy chỉnh, ảnh gốc và hai thư mục WebP. Không chuyển các tệp này vào thư mục mã nguồn.
- Khi bật thống kê, bản đã xuất bản gửi số lượt mở quà thành công và xem ảnh tới bộ đếm. Báo cáo ghi thời gian mở theo phút và tổng theo ngày. Không gửi tên, mật khẩu, liên kết mời hay mã ảnh vào báo cáo. Tùy chọn âm thanh và mã ảnh yêu thích nằm trong localStorage. Tệp tải qua mạng là bản mã. Bản giải mã được sử dụng trong phiên trình duyệt.

## Phát triển

Chạy `npm ci`, `npm test`, `npm run build` và `npm run dev`. CI trên nhánh main xuất bản riêng thư mục dist với đường dẫn tương đối. Bộ kiểm thử `node tools/verify.mjs live` cần Chrome và thư mục riêng để kiểm tra link mời, vì vậy không chạy trong CI. Ảnh chụp luôn nằm ngoài kho. Lệnh `npm run qr` chỉ dùng sau khi đã thử link thật. Mô hình và chuyển động nằm trong `src/frog.js` cùng bản xuất `public/froggy.glb`.

Phông Lora, Dancing Script và Be Vietnam Pro từ Fontsource theo SIL OFL. Biểu tượng Lucide, Three.js và Vite được cài qua npm. Nhạc và hiệu ứng được tạo với Sound, nền hồ sen được tạo với ImageGen. GitHub Pages và GitHub Actions là các dịch vụ vận hành. Báo cáo riêng dùng Sites và cơ sở dữ liệu D1 độc lập. Món quà vẫn hoạt động khi không kết nối được bộ đếm.

