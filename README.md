# Live Vietsub

Tiện ích Chrome dịch lời thoại tiếng Anh sang tiếng Việt ngay trên máy Windows. Bản 1.5.1 dùng một nút **Tự dịch phim này** để tìm phụ đề, dịch trước hoặc nghe âm thanh khi không đọc được lời thoại.

## Cài trên máy

1. Cài Chrome 116 trở lên, Python 3.11 x64 có pip. Kiểm tra `python --version` trong Terminal.
2. Tải mã nguồn vào một thư mục cố định. Nhấp đúp **Bat Live Vietsub.cmd**. Lần đầu cần mạng để tải thư viện và mô hình. Chờ dòng **Sẵn sàng**. Bộ dịch dùng CPU và tự thoát khi không có dữ liệu khoảng 45 phút.
3. Mở `chrome://extensions`, bật chế độ dành cho nhà phát triển, chọn **Tải tiện ích đã giải nén**, chọn thư mục `extension`. Ghim Live Vietsub trên thanh công cụ.
4. Mở video có lời thoại tiếng Anh, chọn phụ đề English trên trang nếu có, rồi bấm **Live Vietsub → Tự dịch phim này**. Cho video chạy để kiểm tra. Khi chuyển phim, bấm **Dừng dịch** và bắt đầu lại.
5. Sau khi cập nhật, đóng bộ dịch cũ, chạy lại tệp cmd và bấm biểu tượng tải lại trên thẻ Live Vietsub ở trang tiện ích.

## Tiện ích chọn chế độ ra sao?

```mermaid
flowchart TD
 A[Tự dịch phim này] --> B[Tìm nguồn phụ đề Anh trong khung có video]
 B --> C[reverse-api-engineer và REA xử lý phản hồi đã lọc]
 C -->|Có lời thoại| D[Dịch từ mốc đang xem, lưu từng câu]
 C -->|Không có| E[Đọc WebVTT, SRT, JSON3 hoặc TextTrack trực tiếp]
 E -->|Có lời thoại| D
 E -->|Không đọc được| F[Nghe âm thanh tab và nhận dạng tại máy]
 D --> G[Hiển thị Vietsub theo thời gian video]
 F --> H[Dịch theo lượt nói và gắn nhãn giọng tạm]
```

- **SUB** cho biết tiện ích dịch trước theo từng nhóm 10 lượt, bắt đầu từ vị trí xem rồi quay về phần trước. Mở lại bảng để xem số câu. Chờ dịch xong trước khi tua xa. Với track có mốc sai, chọn **Căn tự động bằng âm thanh tab** để so khớp lời thoại khi xem. Dùng `[`, `]` và `\` để chỉnh sớm, muộn hoặc về 0. Khoảng chỉnh ±100 giây.
- **VI** dùng âm thanh tab. Có độ trễ nhận dạng. **Giọng A/B** là nhãn tạm, có thể nhầm khi nhiều người nói chồng. Tên trong track được ưu tiên. **Lượt 1/2** chỉ là thứ tự đối đáp.
- Có thể chọn hiển thị tiếng Anh hoặc giữ một câu trước nhỏ hơn. Mặc định 3,5 giây. Khi chữ gốc vẫn hiện, tắt phụ đề của trang sau khi nạp xong.

## Tích hợp REA và reverse-api-engineer

Tùy chọn cho máy đã có hai công cụ. Cần Node.js, `rea/dist/browser/history/HarCapture.js` cùng phụ thuộc Node của REA và `reverse-api-engineer/src/reverse_api/browser/har.py` cùng phụ thuộc Python tương thích. Chuẩn bị hai dự án theo hướng dẫn riêng, đặt cạnh nhau trong `%USERPROFILE%\Documents\Repos_and_tools` hoặc đặt biến môi trường `VIETSUB_TOOLS` trỏ tới thư mục cha trước khi chạy cmd.

`extension/auto.js` tìm track đã khai báo và tài nguyên có dấu hiệu là phụ đề Anh, đọc các phản hồi được trình duyệt cho phép. `engine/tracks.py` dùng Exchange của reverse-api-engineer để chuẩn hóa nội dung thành HAR trong bộ nhớ với URL giả, rồi REA decodeHarCapture giải mã và kiểm tra. Bảng hiện **RAE + REA** khi thành công. Không gửi cookie hoặc đường dẫn video cho hai bộ phân tích. Nếu thiếu công cụ hoặc API thay đổi, bộ đọc tích hợp vẫn hoạt động.

## Dữ liệu và giới hạn

- Chỉ dùng nội dung bạn có quyền xử lý. Không can thiệp DRM. Video trong iframe khác miền chưa cấp quyền, phụ đề đóng trên hình, nguồn chặn đọc hoặc chỉ phát từng đoạn có thể thiếu lời. Khi đó thử **Bắt đầu dịch tab này**. Chế độ tự động có thể bắt đầu nghe tab khi không tìm được chữ.
- Dịch bằng Zipformer, WeSpeaker và OPUS-MT qua sherpa-onnx, SentencePiece và CTranslate2. Tệp mô hình được tải từ GitHub và Hugging Face, kiểm tra SHA-256 trong `engine/prepare.py` và `engine/voices.py`. WebSocket chỉ lắng nghe tại 127.0.0.1:17864 và kiểm tra origin tiện ích. Không đổi khóa công khai trong manifest khi dùng cấu hình này.
- Bản dịch trước lưu trong `engine/data/translations.sqlite` với khóa băm của câu Anh và nội dung Việt dạng văn bản. Để xóa lịch sử dịch, đóng bộ dịch rồi xóa riêng tệp này. Âm thanh và nhãn giọng không lưu ra đĩa.
- Kho mã không chứa phim, tệp thoại riêng, mô hình, hồ sơ trình duyệt hay lịch sử trò chuyện. Bản biên tập Doomsday tùy chọn chỉ hiện khi có tệp cục bộ `extension/dialogue.json`.

## Kiểm thử

Chạy `python -B tests/test_tracks.py` từ gốc kho. Để kiểm tra tích hợp, dùng video HTML5 có track Anh, xác nhận SUB và tiến độ đủ số lượt, tua rồi dừng. Mở lại cùng video không có phụ đề, kiểm tra VI và lời Việt sau khi nhân vật nói. Đóng thẻ để kết thúc.

Nếu không thấy nút tự dịch sáng, kiểm tra cửa sổ cmd. Khi báo không tìm thấy khung phát, chờ video tải hoặc thử dịch âm thanh. Xem thêm [hướng dẫn](HUONG-DAN.md).
