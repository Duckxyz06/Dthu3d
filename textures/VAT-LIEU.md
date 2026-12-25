# Vật liệu và cấp độ chi tiết

| Thành phần | Dữ liệu và cách dùng |
|---|---|
| Đường | rdasphalt.jpg 1024², asphalt-normal.jpg 2048², asphalt-rough.jpg 1024². Shader trong js/paving.js dùng UV theo mét và trộn hai tỉ lệ. road-mask.png, road-pbr.jpg và road-vien.jpg 4096 × 2400 là tài nguyên trong gói, không đại diện cho mọi bề mặt. |
| H1 và A1 | Mặt kính theo lô, độ nhám 0,185. Phản xạ dùng chung mẫu khu vực sân trong chụp từ hồ, có sai lệch thị sai ở xa. Bản đồ sơn vữa tuyến tính RGBA 256² sinh trong js/environment/finishes.js. Các kênh lần lượt điều khiển loang, vệt đứng, độ nhám và hạt mịn. |
| Bóng tiếp xúc | Dữ liệu một kênh 2048² trên máy tính và 1024² khi nhận diện di động. Vùng phủ 320 × 320 m, suy từ vật cản tĩnh sát mặt đất. Tác động lên nền, gạch, đường và nền nhà xe. Bóng chiếu hướng mặt trời và trường ánh sáng dãy B chạy riêng. |
| Hồ sen | 6 mặt JPEG 512² trong campus, hệ màu sRGB, chụp một lần từ cảnh 3D. Pháp tuyến nước thay đổi theo hai lớp gợn. Vật liệu nước bán trong, đá vôi 512² có độ gồ, đá viền 256², gạch 128², gân lá 256², họa tiết chậu 1024 × 256. |
| Nhà xe và căn tin | Biển mái vòm 2048 × 288, biển làn 640 × 104, biển căn tin 768 × 478, bảng triết lý 1024 × 544 và gạch cột 128 × 1024. CanvasTexture dùng font cục bộ Be Vietnam Pro. |
| Khát Vọng | Giữ atlas và UV gốc. H3_PowderCoat dùng chung cho bốn nhóm gờ, UV theo mét. Cấp 0 từ gần, cấp 1 từ 119 m, cấp 2 từ 185 m tính từ gốc công trình, có vùng trễ. Gờ cửa bổ sung ẩn từ 72 m. |
| Cảnh quan | Cây theo cụm giữ lần lượt 100%, 75%, 50% số lớp tán. Mốc 52 và 99 m trên máy tính, 29 và 66 m khi ở cấu hình nhẹ. js/environment/range.js chọn ba cấp cho các nhóm tĩnh H1, A1, B, cây và chậu. Mốc ra xa 37 và 83 m, lại gần 32 và 76 m tính theo tâm trừ bán kính giới hạn. Di động nhân hệ số 0,82. |
| Va chạm | Va chạm theo hộp có hướng, kiểm tra độ cao và mặt đi lại độc lập với LOD. Cột, bàn, lan can, mép hồ và cánh cửa đi bộ có vật cản riêng. Không thay lưới va chạm bằng từng tam giác. |

Ảnh trong views là hình thu nhỏ của trình chọn góc. Phông chữ, nhạc có sẵn và tài liệu pháp lý của dự án được giữ nguyên. Không thêm xe hoặc âm thanh.
