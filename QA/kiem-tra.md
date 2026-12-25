# Kiểm tra và tái lập

## Phạm vi

Đã giải nén 210 tệp, đọc cấu trúc và quét toàn bộ tập mã, kiểm tra cú pháp 51 tệp JavaScript gồm cả thư viện, đọc bảng mesh và vật liệu của 15 GLB, giải mã các ảnh rời, kiểm tra các nhánh liên quan tới camera, ánh sáng, dựng cảnh, vật cản và dẫn đường. Phân tích mã theo mô-đun và các đoạn liên quan, không kiểm định thủ công từng dòng thư viện. Game sử dụng Three.js r170, WebGL 2, ES modules, GLTFLoader, CanvasTexture, Blender và lưới đi bộ riêng. Không có dự án Unreal trong gói.

## Lỗi ưu tiên ban đầu

1. Chốt nhỏ mái đỏ thay cho nhà xe số 1, thiếu mặt tiền căn tin Chị Cương. Tuyến tự động dừng cách tim cổng 6 m. Thiếu vật cản sát phần bản lề và hộp động cơ.
2. Gạch thành hồ xanh đậm, kính đục, mép đá thiếu bo, thân cây ở đường B đen do lưới thiếu UV và thứ tự đỉnh sai. Ba cặp tán trong nhóm chậu và cây cắt tỉa quá gần theo ước lượng hình tròn. Giờ đã tách. Thảm thực vật ở xa vẫn có thể lộ mặt phẳng lá.
3. Góc hồ vẽ cả chi tiết nhỏ ở cổng D và A7, nhiều mesh và vật liệu trùng, chuyển LOD Khát Vọng muộn. Số lượng vẫn còn cao trên máy yếu.

## Hồ sơ

- logs/before.json và logs/after.json gồm thông số camera, cấu hình, bộ đếm, kết quả đi bộ và thời gian khung hình. mob0.json và mob4.json là cấu hình mô phỏng di động. Trường gpu của WebKit có thể bị che tên. Máy chạy đã đặt LIBGL_ALWAYS_SOFTWARE=1. Không suy ra hãng GPU thiết bị từ chuỗi đó.
- logs/cameras.json lưu 34 cặp ảnh cùng tọa độ, đích ngắm, FOV, giờ và tỉ lệ pixel. Tên thư mục trong trường folder ghi đợt đo gốc. Ảnh được tập hợp vào before và after. Ảnh cận cuahang chỉ có ở bản mới. launch.jpg là cửa sổ trình duyệt thật ở bước mở điều khoản. Không tự chấp nhận thay cho người chơi.
- logs/round1.json đến round3.json là các mẫu trung gian đã bỏ danh sách điểm đến và đường đi. Vòng 4 là after.json. Số đối tượng tính cả nhóm và đối tượng ẩn, số vật liệu theo tham chiếu duy nhất. Số instance là tổng count đang đặt khi quét. Đếm texture trực tiếp trên vật liệu, không gồm toàn bộ uniform tùy chỉnh. Số tam giác và lượt vẽ lấy tại khung chụp từ renderer.info.render. Nhân vật, cờ và thời gian hoạt ảnh có thể khác nhau.
- logs/geometry.json lưu hộp va chạm tại các khu liên quan, tán đã đo, danh sách cây cảnh, tổng instance của các lô đã xét LOD và ba đường thử bán kính 0,4 m. Mỗi đường thử 81 điểm. Kiểm tra tán nhóm cây lớn dùng đỉnh mesh khi dựng, cây cảnh dùng bán kính ước lượng. Không kiểm tra giao nhau từng cặp tam giác ở tất cả các trạng thái gió.
- Dữ liệu ảnh và video tham chiếu do người dùng cung cấp không đóng gói lại. Mốc trong báo cáo lấy từ các khung hình đại diện. Không có thông số ống kính hay mốc tọa độ thực địa để giải camera chính xác.
- Video media/huong-dan.mp4 thuộc phiên bản cũ. Khoảng 0–35 giây trình bày tổng quan và cài đặt, 35–65 giây di chuyển ở cổng, 65–100 giây cảnh đêm và xe đạp, 100–130 giây trò chơi và bản đồ, 130–180 giây menu và thao tác. Dùng để đối chiếu giao diện.

## Chạy lại

Dùng Linux có display, Python 3, WebKitGTK 4.1 MiniBrowser và WebGL 2. Chạy từ thư mục DThU. Đổi đường dẫn MiniBrowser trong QA/tools/runner.py nếu bản phân phối đặt ở nơi khác. Với trình duyệt không có GPU vật lý, đặt LIBGL_ALWAYS_SOFTWARE=1 và WEBKIT_DISABLE_DMABUF_RENDERER=1. Không cần bộ kiểm tra để chơi bình thường.

```sh
python3 QA/tools/runner.py . ../qa-full kvwing,kvside,kvfoyer,sanhh1,daya1,hosen,vienho,futsal,gateb,b1,b3,b5,arch,loia1,gatebout,lotus,h1walk,a1sign,kv,caheo,b2,b4,b5dem,gatec,honbo,nhaxe1,canteenfront,b5side,canteen,parking,endmap,cuahang
python3 QA/tools/runner.py . ../qa-small gateb,hosen,kvwing,futsal,nhaxe1,canteenfront mob
python3 QA/tools/runner.py . ../qa-probe px,nx,py,ny,pz,nz skip bake
```

Trình thử tạo máy chủ loopback tạm, đặt hạt ngẫu nhiên cố định, đưa thân hàm animation loop vào hàm tick chỉ trong đáp ứng HTTP để gọi từng khung. Nó bấm nút Khám phá bằng mã, đi bằng stepOnFoot ở bước 1/30 giây, gọi navTo cho các chặng, chụp hai chế độ đi bộ tại A1 và đọc canvas WebGL. Mẫu FPS ở cổng B có 4 khung làm nóng và 16 khung đo, đồng bộ bằng readPixels, tính 16000 chia tổng mili giây trong tick và đọc điểm ảnh. Không tính thời gian chờ requestAnimationFrame. Đây là phép thử thông lượng dựng hình có kiểm soát. Kiểm tra giao diện thật bằng start.py chạy nguyên vòng lặp.

Bộ thử đo mobile bằng user agent Android và khung 740 × 360 với độ phân giải thích ứng. Không có dữ liệu nhiệt, cảm ứng hay FPS từ điện thoại vật lý. Ảnh chụp đăng ký trước khi đo có thể dùng DPR khác. Lệnh bake xuất lại sáu mặt ảnh từ cảnh đang mở, dùng mã gốc chưa nâng cấp để tái lập đầu vào cũ. Thư mục đầu ra thử nên là thư mục mới.

QA/tools/inventory.py đọc tệp, kích thước và kiểm tra cú pháp, cần Pillow và Node.js. Khi chạy với đối số DThU từ thư mục cha, nó xuất DThU-inventory.json bên cạnh thư mục. Không ghi đè model. Các tệp logs/nguon-goc.json và logs/ban-moi.json lưu kiểm kê phần dự án, không tính thư mục QA trong bản mới.
