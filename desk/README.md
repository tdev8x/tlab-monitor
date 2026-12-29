# TLab Monitor · Incident Desk

**English** · [Tiếng Việt](#tiếng-việt)

## Open your first incident

1. Extract the entire archive. Use Node.js 22.9 or later on a trusted single-user computer. In the folder containing both `desk` and `controller`, run `node desk/server.mjs`.
2. Open [Incident Desk](http://127.0.0.1:4788). English is the default for new sessions. Choose **VI** for Vietnamese. The selected language applies to the interface, requests and exports.
3. Select **Shift handoff** from the example menu. The group with reported transaction failures appears first. Choose **Save checkpoint**, change the user evidence, then save again to compare observations. Try **Export shift handoff** to download the whole queue as Markdown.
4. Stop the server with Ctrl+C. Refreshing, changing examples, resetting or importing another batch replaces unsaved work. Reports and clipboard contents may contain operational information. Keep them private.

## Work through a shift

Import an anonymized Alertmanager payload or array with up to 100 alerts and 512,000 characters. The browser groups matching label sets, fingerprints and cycles. Each number identifies the first row of the group. A group may contain several notifications. Verify actual impact and rule state separately. Imported alert classes and notification states are locked.

Save up to 50 distinct checkpoints per group. Timestamps represent the time you recorded an observation in UTC. They do not prove fresh samples arrived. A single report can include the current AI response. The shift report keeps operator observations and rule-based guidance separate from model output and excludes AI replies.

## SLO burn rate

Enter eligible requests and bad events for the last hour and the last five minutes, ending together and covering the same service. Each multiple is the observed failure fraction divided by the allowed error fraction. The paired example requires both values strictly above the threshold. Comparisons use exact scaled integers before display rounding. Replace the example objective and threshold with your own. If your policy uses other windows or logic, consult that policy directly.

Counts stay in the current browser session. Reports can include the objective, ratios and threshold. Counts are excluded from AI requests and checkpoints. No traffic means the rate is unknown. A positive pair blocks a closure recommendation. Real user impact still takes priority. See [Google’s SRE Workbook](https://sre.google/workbook/alerting-on-slos/) for the method and its limits.

## Optional models

AI starts off. The local rules, calculator and handoffs work without a model. To connect one, put a private `desk.env` beside the `desk` folder, then run `node --env-file=desk.env desk/server.mjs`. Never share this file. Review the destination before sending. Use only approved systems.

```ini
TLAB_DESK_PROVIDER=ollama
TLAB_MODEL=qwen2.5-coder:1.5b
TLAB_GUIDED=true
```

- **Guided mode** is designed for smaller local models. The model selects a diagnostic comparison from a restricted list. TLab supplies the bilingual wording. Set `TLAB_GUIDED=false` to ask a capable model to write its own assessment. Quality varies. Verification remains with the operator.
- **Open WebUI** supports the same mode. Set `TLAB_DESK_PROVIDER=openwebui`, `TLAB_WEBUI_ORIGIN=https://models.example.org` and `TLAB_WEBUI_KEY` for a verified gateway with an authenticated `/ollama/api/chat` endpoint. Use a canonical origin without a trailing slash. The isolated lab setting `TLAB_ALLOW_HTTP_LAB=true` allows cleartext HTTP to a private IPv4 address. It exposes the key on the network. Use HTTPS for deployments.
- **OpenRouter** requires `TLAB_DESK_PROVIDER=openrouter`, `TLAB_MODEL`, `TLAB_AI_KEY` and guided mode off. Use a model that supports structured output and ZDR routing. External calls can incur charges.

Only fixed guidance, categorical evidence and a derived priority enter model messages. The server listens on loopback. Other local processes may access it. Keep it off shared hosts and public proxies. This application cannot run infrastructure changes.

## Synthetic example

```json
{"alerts":[{"status":"firing","startsAt":"2026-01-02T12:00:00Z","labels":{"instance":"example-A","alertname":"HostDown"}}]}
```

Choose a failed independent check and widespread transaction failures. The initial assessment should escalate service impact. Change only the user signal to unknown and the independent check to passed. The assessment should now favor further investigation.

## Tiếng Việt

1. Giải nén gói đầy đủ. Dùng Node.js 22.9 trở lên trên máy riêng. Trong thư mục có cả `desk` và `controller`, chạy `node desk/server.mjs`. Giữ cửa sổ này mở.
2. Truy cập http://127.0.0.1:4788. Mặc định là tiếng Anh. Chọn **VI** để chuyển sang tiếng Việt. Chọn ca mẫu hoặc nhập dữ liệu đã ẩn danh. Khi đổi ngôn ngữ, các quan sát vẫn giữ nguyên. Bấm **Đặt lại** để xóa phiên và **Ctrl+C** ở cửa sổ lệnh để dừng ứng dụng.
3. Ô nhập nhận JSON Alertmanager có mảng `alerts` hoặc mảng trực tiếp, tối đa 100 cảnh báo và 512.000 ký tự. Ứng dụng nhóm theo nhãn đầy đủ, fingerprint nếu có và thời điểm bắt đầu. Số # là vị trí cảnh báo đầu tiên trong mảng, tính từ 1. Khi thiếu định danh hoặc thời điểm, các mục được giữ riêng. Chỉ trạng thái thông báo và loại cảnh báo được dùng để điền biểu mẫu. Trạng thái quy tắc hiện tại cần kiểm tra riêng trên Prometheus. Một mẫu tốt chưa đủ xác nhận phục hồi. Bạn tự đối chiếu các quan sát còn lại. Nhập lần mới sẽ thay phiên hiện tại.
4. Tải báo cáo trước khi đóng trang. Tệp xuất và clipboard có thể chứa thông tin vận hành. Hãy bảo vệ chúng. Không dán dữ liệu thật chưa ẩn danh.

Chọn **Bàn giao ca trực** để thử ba nhóm cảnh báo. Ghi nhận tối đa 50 mốc mỗi nhóm, xem thay đổi rồi xuất báo cáo cả ca. Giờ UTC là lúc nhập dữ liệu. Máy tính SLO so sánh hai cửa sổ 1 giờ và 5 phút cùng kết thúc, cùng phạm vi. Số đếm không đi vào yêu cầu AI. Kiểm tra chính sách của đội trước khi áp dụng.

### Tùy chọn AI

Với mô hình nhỏ, đặt `TLAB_GUIDED=true` cho Ollama hoặc Open WebUI. AI chọn hướng kiểm tra, ứng dụng cung cấp diễn giải song ngữ đã soạn trước. Để mô hình tự viết, đặt `TLAB_GUIDED=false`. Không bật chế độ này với OpenRouter.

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
