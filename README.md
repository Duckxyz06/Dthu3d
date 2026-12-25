# Đại học Đồng Tháp · Khuôn viên 3D

Bản cải tiến từ Dthu3d-main (2).zip, giữ dự án Three.js gốc và các cơ chế đi bộ, bản đồ, sổ hành trình, xe đạp và trò chơi nhỏ. Dự án sinh viên. Ảnh sau chỉnh sửa lấy từ WebGL.

## Khởi động

1. Giải nén trọn gói và mở thư mục DThU. Cần Python 3.8 trở lên và trình duyệt bật WebGL 2. Không cần cài Node, Blender hoặc npm để chơi.
2. Trên Windows chạy Chay-game.cmd. Cũng có thể chạy `python start.py` hoặc `python3 start.py` trong thư mục này. Trình duyệt mở ở nhà xe số 1. Đóng máy chủ bằng Ctrl+C. Nếu cổng 3000 bận, dùng `python start.py --port 8080`.
3. Khi game hiện điều khoản ban đầu, hãy đọc và chọn theo ý bạn. Chọn **Địa điểm** để chuyển góc, **Khám phá** để đi bộ và **Tìm đường** để chọn điểm đến. Không mở trực tiếp index.html bằng file:// vì trình duyệt cần tải module và GLB qua HTTP.
4. Máy chủ khởi động sẵn chỉ nghe trên 127.0.0.1. Để thử từ điện thoại, có thể dùng máy chủ tĩnh trong mạng riêng có sẵn hoặc triển khai phần web vào thư mục riêng trên máy chủ của bạn. Không cần phục vụ source, tools hay QA để chơi.

## Các tuyến cần kiểm tra

| Góc | Đường dẫn cục bộ | Cách kiểm tra |
|---|---|---|
| Nhà xe | [Nhà xe 1](http://127.0.0.1:3000/?view=nhaxe1) | Nhìn thẳng qua khúc cua. Lối ra bên trái, lối vào bên phải. |
| Căn tin | [Mặt tiền](http://127.0.0.1:3000/?view=canteenfront) · [Biển Chị Cương](http://127.0.0.1:3000/?view=cuahang) | Đọc dòng CHỊ CƯƠNG trên nền cam. Căn tin B5 ở phía đối diện. |
| Futsal | [Tuyến cổng B](http://127.0.0.1:3000/?view=condao) | Nhấn Khám phá từ góc này để đi tự động qua cổng. Xoay bằng chuột, di chuyển thủ công để rời tuyến. |
| Dãy B | [Ngoài cổng](http://127.0.0.1:3000/?view=gatebout) · [Trong cổng](http://127.0.0.1:3000/?view=gateb) · [B5](http://127.0.0.1:3000/?view=b5) | Đi dọc đường, chọn Tìm đường, lần lượt đến B2, B5, nhà xe và căn tin. |
| H1 | [Sảnh](http://127.0.0.1:3000/?view=sanhh1) · [Hồ](http://127.0.0.1:3000/?view=hosen) · [Đá và sen](http://127.0.0.1:3000/?view=honbo) | Kiểm tra cửa kính, vòng quanh hồ và quan sát nước, đá, ống và gạch viền. |
| A1 | [Dãy A1](http://127.0.0.1:3000/?view=daya1) · [Đường trước A1](http://127.0.0.1:3000/?view=loia1) | Đổi giữa hai góc đi bộ, xem cột, cửa, mái che và chậu cây. |
| Khát Vọng | [Cánh trái](http://127.0.0.1:3000/?view=kvwing) · [Sảnh](http://127.0.0.1:3000/?view=kvfoyer) · [Hông](http://127.0.0.1:3000/?view=kvside) | Đến gần cửa trượt, sau đó lùi xa để xem chuyển cấp độ chi tiết. |

WASD hoặc các mũi tên để đi. Shift để chạy. Space để nhảy. Escape để thoát đi bộ. Kéo chuột để nhìn quanh. Nút **Góc nhìn** chuyển từ sau lưng qua phía trước rồi đến mắt nhân vật. Trên màn hình cảm ứng dùng cần ảo và kéo để nhìn. Nút cài đặt có mức đồ họa và bộ đếm FPS. Máy chậm nên thử mức Thấp hoặc Trung bình trước.

## Mô hình và nội dung

- Mở source/KhatVong.blend bằng Blender 4.3.2. Tệp chứa mô hình nhập từ GLB gốc, 14 ảnh đã đóng gói, 4 đối tượng H3_Drip và hai cấp xa đã ẩn. Lưu riêng nếu muốn giữ chỉnh sửa thủ công. Từ thư mục DThU, chạy `blender -b --factory-startup --python tools/build_h3.py` để tái tạo tệp Blender và models/h3-detail.glb. Lệnh ghi lại hai tệp đầu ra. models/h3.glb tiếp tục cung cấp công trình gốc.
- js/north-court.js dựng nhà xe và căn tin. js/row-b.js xử lý hành lang chính. js/h1-west.js, js/a1.js, js/h1-court.js và js/lotus-garden.js dựng phía tây. Các phần này là hình học sinh lúc chạy trong Three.js.
- Xem textures/VAT-LIEU.md để tra cứu vật liệu và LOD. Báo cáo so sánh trong QA/doi-chieu.html mở trực tiếp được. Ảnh 1120 × 630 trong QA/before và QA/after. QA/tep-thay-doi.txt liệt kê các tệp trong bản phát hành. QA/kiem-tra.md mô tả phép đo, kịch bản và giới hạn.

Bản web gốc được sinh từ một dự án khác. Gói nhận được không có trình tạo build-web.mjs của dự án đó. Nếu tái xuất web từ dự án ngoài, cần chuyển các chỉnh sửa sang nguồn tương ứng trước.
