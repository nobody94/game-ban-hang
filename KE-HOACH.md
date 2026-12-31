# Kế hoạch: game Siêu Thị Mini

## 1. Điểm chính của game

Mỗi lần nhập hàng là một lựa chọn: **mua gần thì nhanh nhưng đắt, mua xa thì rẻ nhưng lâu và tốn ship.** Mỗi nơi lại chỉ bán một số mặt hàng.

Vòng chơi: xem kho → đặt hàng → bày kệ, đặt giá → bán → tổng kết ngày → hàng đang đi đường đến gần hơn.

## Màn bắt đầu game

Có hai nút: **Chơi mới** và **Chơi tiếp** (hiện khi đã có game lưu).

Chơi mới gồm 3 bước:
1. Chọn nhân vật chủ cửa hàng (4 nhân vật để chọn).
2. Đặt tên chủ cửa hàng.
3. Đặt tên cửa hàng, tên này hiện trên bảng hiệu trong game.

Bỏ trống tên thì game dùng tên có sẵn. Chơi mới khi đã có game lưu thì hỏi lại trước khi xóa.

## Hướng dẫn chơi (tutorial)

Chạy ở ngày đầu, mỗi bước chỉ làm một việc, chỗ cần bấm sáng lên:

1. Xem kho đang có gì.
2. Đặt hàng ở đại lý đầu ngõ.
3. Nhận thùng hàng và bày lên kệ.
4. Đặt giá bán.
5. Mở cửa, đón khách đầu tiên.
6. Tính tiền và thối tiền.
7. Xem tổng kết ngày.
8. Giới thiệu chợ đầu mối và kho tổng.

Người chơi bấm được nút "Bỏ qua".

## 2. Hình ảnh

Theo hình mẫu người chơi đưa: cửa hàng nhìn chéo từ trên xuống, dạng khối 3D, ánh đèn ấm, có bóng đổ mềm.

| Đồ trong cửa hàng | Dùng để |
|-------------------|---------|
| Sạp rau | Rau củ, trái cây |
| Tủ đông, tủ kính | Thịt, cá |
| Tủ mát | Trứng, sữa, nước ngọt |
| Kệ 3 tầng | Gạo, mì, bánh, kẹo, bim bim, trà, nước mắm, dầu ăn |
| Kệ đồ dùng | Dầu gội, sữa tắm, kem đánh răng, bột giặt, giấy vệ sinh |
| Quầy thu ngân, máy tính tiền | Tính tiền, thối tiền |
| Giỏ đỏ, thùng carton | Khách lấy hàng, hàng mới về chờ bày |

Hàng trên kệ vơi dần khi bán, nhìn vào là biết món nào sắp hết. Hình tự làm mới, không dùng lại ảnh mẫu.

## 3. Ba nơi nhập hàng

| Nơi | Giá hàng | Phí ship mỗi đơn | Thời gian giao |
|-----|----------|------------------|----------------|
| Đại lý đầu ngõ | 100% | 5.000đ | Ngay trong ngày (khoảng 1 phút chơi) |
| Chợ đầu mối | 85% | 30.000đ | Sáng hôm sau |
| Kho tổng ngoại thành | 70% | 80.000đ | Sau 3 ngày |

## 4. Nơi nào bán gì

| Nhóm hàng | Mặt hàng | Đầu ngõ | Chợ đầu mối | Kho tổng |
|-----------|----------|:---:|:---:|:---:|
| Tươi sống | Rau củ, trái cây | x | x |  |
| Tươi sống | Thịt, cá |  | x |  |
| Tươi sống | Trứng | x | x |  |
| Đồ khô, gia vị | Gạo, nước mắm, dầu ăn | x | x | x |
| Ăn uống đóng gói | Mì, bánh, kẹo, bim bim, trà | x |  | x |
| Đồ uống | Sữa, nước ngọt | x |  | x |
| Đồ dùng | Dầu gội, sữa tắm, kem đánh răng, bột giặt, giấy vệ sinh | x |  | x |

**Mở dần hàng:** ngày đầu chỉ bán rau, trứng, gạo, mì, bánh, sữa, nước ngọt, nước mắm. Thịt, cá mở khi mua được tủ đông. Các món còn lại mở theo uy tín của cửa hàng.

## 5. Những thứ giữ cho lựa chọn không quá dễ

- Kho chứa và tủ lạnh có giới hạn.
- Hạn dùng: rau, thịt, cá 2 ngày; trứng 5 ngày; sữa 7 ngày; bánh 10 ngày.
- Đồ tươi sắp hỏng có thể giảm giá để bán nhanh.
- Vốn đầu game ít, đặt đơn lớn là kẹt tiền.
- Khách hỏi món đã hết thì bỏ về và cửa hàng mất uy tín.

## Tiền thuê mặt bằng

Thu 150.000đ cuối mỗi ngày, hiện ở màn tổng kết. Chia nhỏ theo ngày để người chơi ít ngày cũng gặp. Không đủ tiền thì trả hết số đang có, phần thiếu cộng vào hôm sau và cửa hàng mất 1 uy tín.

## 6. Các giai đoạn làm

| GĐ | Làm gì | Xong khi |
|----|--------|----------|
| 1 | Dựng cảnh cửa hàng theo hình mẫu | Bạn xem và ưng kiểu hình |
| 2 | Luật nhập hàng: giá, ship, thời gian giao, kho, hàng hỏng | Test tự động chạy đúng |
| 3 | Màn đặt hàng và danh sách đơn đang giao | Đặt được đơn, qua ngày thì hàng về |
| 4 | Bán hàng: khách vào, chọn món, trả tiền, thối tiền | Chơi trọn được một ngày |
| 5 | Tổng kết ngày, lưu game | Tắt mở lại không mất tiến trình |
| 6 | Màn bắt đầu: chọn nhân vật, đặt tên chủ và tên cửa hàng | Tên và nhân vật hiện đúng trong game, còn sau khi mở lại |
| 7 | Hướng dẫn chơi theo bước | Người chưa biết game chơi trọn được ngày đầu |
| 8 | Thuê nhân viên | Thuê được, trả lương, nhân viên tự làm việc |
| 9 | Âm thanh, khách hàng đẹp hơn, cân bằng giá | Chơi 10 ngày thấy cả ba nơi đều đáng dùng |

## Thuê nhân viên (giai đoạn 8)

| Vị trí | Làm gì |
|--------|--------|
| Thu ngân | Tính tiền và thối tiền giúp |
| Xếp kệ | Bày hàng mới về lên kệ |
| Giao nhận | Đi lấy hàng, rút ngắn thời gian chờ |

Mỗi nhân viên nhận lương cuối ngày. Mở khi cửa hàng đủ uy tín.

## 7. Công nghệ

HTML, CSS, JavaScript, chơi trên trình duyệt máy tính và điện thoại. Cảnh 3D dùng thư viện Three.js (miễn phí), chép sẵn vào thư mục game để chạy được khi không có mạng.

## 8. Để bản sau

Sổ nợ khách quen, thời tiết, giá nhập lên xuống theo ngày, thêm nơi nhập.
