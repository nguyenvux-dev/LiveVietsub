# Live Vietsub · Tiếng Anh → Tiếng Việt

Bản 1.5.1 cho Chrome trên Windows. Chrome đang dùng trực tiếp thư mục `extension` bên cạnh tệp này. Hãy giữ thư mục ở nguyên vị trí.

## Tự dịch phim mới

Mở Bat Live Vietsub.cmd rồi chọn **Tự dịch phim này** trên tab video. Bảng tiến độ cho biết nguồn phụ đề và số lượt đã dịch. Nếu không đọc được phụ đề, tiện ích chuyển sang nghe âm thanh tab. Chọn **Dừng dịch** để kết thúc. Xem [README](README.md) về bộ nhớ đệm và cách cấu hình hai công cụ tùy chọn.

## Bản dịch trước cho Doomsday (chỉ khi có tệp riêng)

Mở tab phim dài 2 giờ 21 phút 39 giây trên trình phát CineSrc. Chọn phụ đề tiếng Anh của trang để lấy mốc theo cảnh, bấm Live Vietsub rồi chọn **Bản dịch trước · Doomsday**. Nếu Chrome hiện hộp quyền cho cinesrc.st, sau khi đồng ý hãy mở lại tiện ích và bấm nút này lần nữa nếu chưa thấy nhãn **SRT**.

Nhãn **SRT** báo chế độ dịch trước đang bật. Mặc định tiện ích đọc thời gian phát và hiển thị chữ trong khung phim, không cần thu âm tab hoặc chạy tệp .cmd. Bản dịch gồm 1.569 lượt, bỏ qua lời hát và dòng ghi công. Có 122 đoạn dùng chung mốc cho hai câu. Điểm chuyển câu trong các đoạn đó được ước lượng theo độ dài lời tiếng Anh. Tên nhân vật được suy ra từ ngữ cảnh ở một số đoạn. **Lượt 1** và **Lượt 2** chỉ thứ tự trong cặp câu. Tải lại trang sẽ kết thúc phiên.

### Tùy chọn căn theo lời thoại

Khi thấy lệch thay đổi theo cảnh, chạy `Bat Live Vietsub.cmd`, bật bản dịch trước, mở lại tiện ích và bấm **Căn tự động bằng âm thanh tab**. Âm thanh được xử lý trên máy. Khi ít nhất hai câu có từ đầu khớp rõ trong vòng 40 giây và cho độ lệch gần nhau, tiện ích chỉnh dần thời điểm của những câu tiếp theo. Tính năng này tìm trong phạm vi ±35 giây quanh mốc gốc ở tốc độ 0,75–1,3×. Nên xem ở 1×. Khi tua, tiện ích đo lại. Nếu có phụ đề tiếng Anh đang hiện, tiện ích so khớp câu với bản dịch và tạm ẩn dòng gốc đã khớp. Có thể tắt tiếng Anh trên trang nếu thấy hai lớp chữ. Thanh chỉnh tay vẫn cộng thêm vào mức tự căn. Bấm **Tắt căn theo âm thanh** để trở về mốc gốc cùng mức chỉnh tay.

Khi tua hay tạm dừng, chữ đi theo thời gian video. Câu trước hiện nhỏ hơn khi hai câu nối tiếp nhau và còn đủ chỗ. Mặc định giữ tối đa 3,5 giây. Chọn **Hiện thêm tiếng Anh** nếu muốn xem câu gốc thay cho câu trước.

## Đồng bộ ±100 giây
Lần đầu cập nhật, phụ đề hiện sớm 0,5 giây. Mở tiện ích để chỉnh trong khoảng sớm hoặc muộn 100 giây. Khi khung phim đang nhận bàn phím, bấm `[` để hiện sớm hơn 0,1 giây, `]` để hiện muộn hơn 0,1 giây và `\` để về 0. Mức chỉnh được lưu trên máy, kể cả khi tua hoặc mở lại. Khi dịch trực tiếp từ âm thanh, chỉ có thể chỉnh muộn.

## Dịch trực tiếp từ âm thanh

1. Nếu biểu tượng **L** trên thanh Chrome đã có nhãn **VI**, bấm phát phim. Nếu chưa có nhãn, mở biểu tượng **L** có tên **Live Vietsub**.
2. Nếu thấy **Chưa kết nối**, chạy `Bat Live Vietsub.cmd` bằng cách nhấp đúp. Giữ cửa sổ đó mở. Khi hiện **Sẵn sàng**, chọn **Bắt đầu dịch tab này** trong tiện ích.
3. Bấm ra ngoài bảng để xem. Mở lại tiện ích để bật **Hiện thêm tiếng Anh**, đổi cỡ chữ, khoảng cách từ đáy và độ đậm nền. Mục **Hiện muộn thêm** nên để 0 giây trừ khi cần lùi chữ.
4. Bấm **Dừng dịch** khi xem xong. Đóng hoặc tải lại tab sẽ dừng phiên dịch. Để chuyển sang tab khác, dừng rồi bắt đầu ở tab mới.

## Nhịp hiển thị khi dịch âm thanh

Nhãn **Giọng A**, **Giọng B**… dựa trên độ giống nhau của giọng nói qua mô hình WeSpeaker chạy trên máy. Nhãn tạm thời có thể thay đổi sau khoảng im lặng hoặc khi tua. Mẫu giọng chỉ nằm trong bộ nhớ của phiên. Lần đầu chạy, bộ dịch tải mô hình nếu chưa có. Nếu không tải được, vẫn dịch được. Câu quá ngắn hoặc khó xác định có thể không có nhãn. Khi nhiều người nói cùng lúc trên cùng kênh âm thanh, bộ nhận dạng vẫn có thể ghép hoặc bỏ sót lời.

Bộ nhận dạng cập nhật từng cụm từ. Câu đang dịch có thể đổi chữ khi nhận thêm ngữ cảnh. Khi lời thoại ngừng, câu gần nhất ở lại từ 4,8 đến 7,5 giây. Khi có câu mới, **Giữ câu trước** cho hiện tối đa một câu cũ nhỏ hơn phía trên trong 3,5 giây. Bạn có thể chọn 2 giây, 5 giây hoặc tắt. Nếu dòng cũ quá dài, tiện ích chỉ hiển thị tối đa hai dòng. Chế độ song ngữ và câu hiện tại quá dài sẽ tự ẩn câu trước để tránh che phim.

## Khi gặp trục trặc

- **Thấy hai bản dịch** — Tắt phụ đề của trang phim. Nếu vẫn có cửa sổ phụ đề riêng của Chrome, đóng bằng dấu × trong cửa sổ đó.
- **Chưa kết nối** — Bộ dịch chạy trong nền lần đầu trên máy này. Sau khi khởi động lại Windows hoặc bộ dịch tự thoát sau khoảng 45 phút không nhận dữ liệu, chạy lại tệp .cmd. Không cần cài lại tiện ích.
- **Không hiện chữ** — Kiểm tra phim có lời thoại tiếng Anh và âm thanh đang phát. Thử thoát toàn màn hình rồi dùng F11 nếu trình phát nhúng che lớp chữ. Tiện ích chỉ dùng trên trang HTTP hoặc HTTPS, một tab mỗi lần.
- **Chữ đến sau lời nói** — Phần mềm cần nghe một đoạn để đoán câu và sửa lại khi nhân vật nói tiếp. Tiếng nhạc lớn, giọng lẫn nhau, tiếng nhỏ, tên riêng và lời thoại nhanh có thể khiến phụ đề sai hoặc thiếu. Khi tua trong trình phát nhúng, câu cũ có thể còn hiện vài giây.

## Dữ liệu và kỹ thuật

Tiện ích lấy âm thanh từ tab bạn chọn, không dùng micro. Âm thanh mono 16 kHz được chuyển qua WebSocket nội bộ tại 127.0.0.1 trên cổng 17864. Máy chủ chỉ nhận kết nối trình duyệt từ mã tiện ích này. Live Vietsub không ghi âm thanh hoặc nội dung phụ đề ra tệp. Các cài đặt hiển thị được lưu trong Chrome. Những dịch vụ phụ đề khác đã bật trong trình duyệt hoạt động độc lập.

Bản này dùng [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) với [Zipformer tiếng Anh](https://huggingface.co/csukuangfj/sherpa-onnx-streaming-zipformer-en-2023-06-26), [OPUS-MT Anh–Việt](https://huggingface.co/Helsinki-NLP/opus-mt-en-vi) qua [bản INT8 của dekthedev](https://huggingface.co/dekthedev/opus-mt-en-vi-ct2-int8), SentencePiece và CTranslate2. Nhận dạng và dịch chạy trên CPU của máy.

## Nếu cần cài lại từ mã nguồn

Dùng Python 3.11 x64 có pip và Chrome 116 trở lên. Giải nén vào thư mục cố định. Chạy `Bat Live Vietsub.cmd` để chuẩn bị thư viện và mô hình. Lần đầu cần mạng nếu thiếu thành phần. Mở `chrome://extensions`, bật chế độ dành cho nhà phát triển, chọn **Tải tiện ích đã giải nén** và trỏ đến thư mục `extension`. Ghim Live Vietsub từ menu tiện ích. Không cần cung cấp khóa API.
