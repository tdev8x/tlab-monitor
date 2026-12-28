# TLab Monitor · Incident Desk

## Tiếng Việt

1. Giải nén gói đầy đủ. Dùng Node.js 22.9 trở lên trên máy riêng. Trong thư mục có cả `desk` và `controller`, chạy `node desk/server.mjs`. Giữ cửa sổ này mở.
2. Truy cập http://127.0.0.1:4788. Chọn ca mẫu hoặc nhập dữ liệu đã ẩn danh. Khi đổi ngôn ngữ, các quan sát vẫn giữ nguyên. Bấm **Đặt lại** để xóa phiên và **Ctrl+C** ở cửa sổ lệnh để dừng ứng dụng.
3. Ô nhập nhận JSON Alertmanager có mảng `alerts` hoặc mảng trực tiếp, tối đa 100 cảnh báo và 512.000 ký tự. Ứng dụng nhóm theo nhãn đầy đủ, fingerprint nếu có và thời điểm bắt đầu. Số # là vị trí cảnh báo đầu tiên trong mảng, tính từ 1. Khi thiếu định danh hoặc thời điểm, các mục được giữ riêng. Chỉ trạng thái thông báo và loại cảnh báo được dùng để điền biểu mẫu. Trạng thái quy tắc hiện tại cần kiểm tra riêng trên Prometheus. Một mẫu tốt chưa đủ xác nhận phục hồi. Bạn tự đối chiếu các quan sát còn lại. Nhập lần mới sẽ thay phiên hiện tại.
4. Tải báo cáo trước khi đóng trang. Tệp xuất và clipboard có thể chứa thông tin vận hành. Hãy bảo vệ chúng. Không dán dữ liệu thật chưa ẩn danh.

### Ba cách dùng AI

- **Không cần API key**. Mở phần sao chép yêu cầu, đọc nội dung rồi tự dán vào trợ lý được phép sử dụng.
- **Ollama**. Trên máy đã có Ollama và mô hình cục bộ hỗ trợ JSON Schema, tạo tệp riêng `desk.env` cùng cấp thư mục `desk`. Thay giá trị mẫu bằng tên mô hình đã có trên máy. Tắt tính năng đám mây phía Ollama nếu chính sách bắt buộc xử lý hoàn toàn tại máy.

```ini
TLAB_DESK_PROVIDER=ollama
TLAB_MODEL=your-local-model
```

- **OpenRouter**. Dùng cấu hình dưới đây với mô hình hỗ trợ phản hồi có cấu trúc và nhà cung cấp đủ điều kiện ZDR. Yêu cầu được gửi ra ngoài khi bấm xác nhận và có thể mất phí. Không đặt khóa vào mã nguồn, báo cáo hay giao diện.

```ini
TLAB_DESK_PROVIDER=openrouter
TLAB_MODEL=provider/model
TLAB_AI_KEY=
```

- **Open WebUI**. Dùng máy chủ đã xác minh có hỗ trợ đường dẫn `/ollama/api/chat` và quyền dùng mô hình. Chỉ đặt địa chỉ gốc HTTPS, không thêm dấu gạch chéo cuối. Khóa dùng riêng cho Open WebUI.

```dotenv
TLAB_DESK_PROVIDER=openwebui
TLAB_WEBUI_ORIGIN=https://models.example.org
TLAB_WEBUI_KEY=replace-with-a-private-key
TLAB_MODEL=qwen2.5-coder:1.5b
```

Với mạng thử nghiệm cách ly, chỉ khi đã xác minh đúng máy và chấp nhận rủi ro lộ khóa, có thể bật `TLAB_ALLOW_HTTP_LAB=true` cho địa chỉ IPv4 riêng. HTTP truyền khóa dạng rõ. Không dùng nếu trùng IP. Dùng HTTPS khi cung cấp dịch vụ.

Khởi động lại bằng `node --env-file=desk.env desk/server.mjs`. Tệp cấu hình chỉ để trên máy, đặt quyền đọc riêng và không chia sẻ. Tắt tích hợp bằng `TLAB_DESK_PROVIDER=off`. Các biến môi trường đang có của tiến trình được ưu tiên. Tệp này độc lập với `.env` của hệ thống n8n.

## English

From the extracted root use Node.js 22.9+ and run `node desk/server.mjs`. Open http://127.0.0.1:4788, choose EN and try a sample. Stop with Ctrl+C. No additional packages are needed. Import a sanitized Alertmanager webhook or array of up to 100 alerts (512,000 characters). The number identifies the first row of the group, starting at one. Complete the observations for that incident. Export before replacing a session or closing the tab.

AI is off by default. Copy a sanitized brief into an approved chat, or configure a private `desk.env` next to the desk folder using one of the examples above and start with `node --env-file=desk.env desk/server.mjs`. Select a locally installed Ollama model with structured outputs, or a compatible OpenRouter model with ZDR routing. Open WebUI requires an authenticated Ollama proxy at `/ollama/api/chat` with schema support. Use a trusted HTTPS origin without a trailing slash. Only the desktop lab option `TLAB_ALLOW_HTTP_LAB=true` permits cleartext HTTP to a private IPv4 literal. It exposes the key on the network. Avoid it on shared networks or whenever endpoint identity is uncertain. Review the destination before each request. External requests can incur charges. Keep secrets private. The local server checks Host and Origin, but is intended only for a trusted single-user computer. Other local processes can access it. Never expose it through a reverse proxy or shared host.

The browser groups alerts locally. Model messages contain fixed instructions, eight categorical fields and a priority derived from them. The model does not receive the raw alert body, machine names or annotations. Model suggestions are untrusted text and cannot trigger operations. Check all advice with the incident owner. Responses can be wrong or unavailable. The desk does not monitor continuously or store sessions. Reports and copied text remain under your control.

## Synthetic example

```json
{"alerts":[{"status":"firing","startsAt":"2026-01-02T12:00:00Z","labels":{"instance":"example-A","alertname":"HostDown"}}]}
```

Choose a failed independent check and widespread transaction failures. The initial assessment should escalate service impact. Change only the user signal to unknown and the independent check to passed. The assessment should now favor further investigation.
