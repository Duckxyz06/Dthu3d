# DThu3D · Retro điện ảnh

Chạy từ thư mục gốc bằng `python -m http.server 8000`. Mở [game](http://localhost:8000/) hoặc [phòng mẫu](http://localhost:8000/studio.html). Dự án chứa Three.js r170 và bốn mô-đun bổ trợ theo giấy phép MIT trong vendor/three. Font Be Vietnam Pro còn dùng Google Fonts và có thể hiển thị bằng font dự phòng.

## Cài đặt

Bấm logo DThU trong game. Chọn Retro cổ điển để thấy lưới điểm ảnh rõ, Retro điện ảnh để giảm rung cạnh, hoặc Điện ảnh hiện đại để bỏ giới hạn màu và làm tròn đỉnh. Các hiệu ứng áp dụng trên vật liệu tiêu chuẩn. Giao diện HTML giữ độ phân giải màn hình.

Bật chu kỳ ngày đêm để mỗi giây mô phỏng tương ứng một phút trong trường. Thanh giờ dùng được từ nửa đêm. Khi tắt chu kỳ, thanh giờ giữ nguyên thời điểm đã chọn.

| Mức | Tỉ lệ bộ đệm so với kích thước CSS | Bóng | Giới hạn FPS mặc định |
|---|---|---|---|
| Thấp | 0,65–0,9 | 512 | 30 |
| Trung bình | 0,85–1,15 | 1024 | 30 |
| Cao | đến 1,5 | 2048 | Theo màn hình |
| Rất cao | đến 2 | 4096 | Theo màn hình |

RAM, mật độ điểm ảnh, chế độ cổ điển và hiệu năng thực tế có thể giảm các giới hạn trên. Tự động trên điện thoại bắt đầu ở Thấp hoặc Trung bình. Bật FPS để xem khung hình đã vẽ, lượt vẽ và tam giác của cảnh chính trước khi vẽ camera điện thoại.

## Nhân vật

Chọn Sơ mi trắng trong Trang phục. Balo và bình nằm trong Túi đồ. Khi đeo cả hai, bình đi theo balo lúc đi bộ và vào giỏ xe lúc đạp xe. Kính bật riêng trong Cài đặt. Phòng mẫu cho phép tải ảnh sáu góc.

[Ảnh nam](PM.png) · [Ảnh nữ](PF.png)

Bản di động student-mobile.glb dùng lại khuôn mặt, logo và điểm xoay của plglb.glb. File giảm từ 2.833.648 xuống 766.744 byte. Mẫu gần mặc đồng phục trường gồm 12.047 tam giác nam và 12.560 tam giác nữ, chưa tính phụ kiện, lưới bù khi ngồi và thay đổi theo trang phục. Máy tính vẫn dùng mẫu gốc. Game tạo khớp tay chân, kính, thẻ và biến thể quần tây nữ trong JavaScript. File GLB chứa các bộ phận rời, không phải bộ xương humanoid hoàn chỉnh.

## Kiểm tra và tái tạo

- Node.js 24 chạy `node tools/graphics-test.mjs` để kiểm tra bộ giới hạn FPS, giờ qua nửa đêm, FOV, chỉ số đỉnh và số tam giác.
- Cài meshoptimizer@0.22.0 vào môi trường phát triển, chạy `node tools/student-lod.cjs` để tái tạo GLB từ bản gốc. Game không cần thư viện này khi chạy.
- Kiểm tra thủ công ở cổng A, H1, sân bóng và hồ bơi. Đổi giờ, trang phục, giới tính và góc nhìn, đi bộ rồi đạp xe. So sánh bộ đếm ở cùng vị trí trước và sau khi đổi mức. Đo trên Android và iOS thật trước khi kết luận về tốc độ, nhiệt và RAM.

## Giới hạn

Hai mức chi tiết nhân vật. Chưa có chuỗi bốn LOD, bộ atlas PBR 1024 mới, retopology quad, KTX2, SSAO hoặc bloom hậu kỳ. Hiện tại dùng quầng sáng đèn, ánh sáng bán cầu và phản xạ Fresnel mô phỏng. Tòa nhà và đường đi giữ bố cục dự án gốc. Chưa đối chiếu kích thước với bản vẽ thực địa.
