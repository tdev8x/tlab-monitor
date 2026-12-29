# TLab Monitor Community

[English](README.md) · [Ca trực mẫu](docs/quick-tour.md) · [Skill cộng đồng](marketplace/tlab-monitor-triage/SKILL.md) · [Vận hành](docs/operations.md)

**Cảnh báo đã im, dịch vụ đã phục hồi chưa?** Thử bốn thông báo mẫu để phân biệt lần khôi phục cũ với lỗi mới và xem khi nào cần báo sự cố dù quy tắc SLO chưa kích hoạt.

1. Với Node.js 22.9 trở lên, chạy `node tools/check-community.mjs` từ thư mục gốc để kiểm tra ngoại tuyến.
2. Chạy `node desk/server.mjs`, chọn **VI** rồi nhập [tệp mẫu](examples/shift.json). Bốn thông báo tạo thành ba nhóm. Khi ghi nhận lỗi giao dịch diện rộng ở nhóm 2, nhóm này sẽ lên đầu.
3. Nếu đã cài bản cũ, hãy đọc mục **Nâng cấp từ v1.1** trước khi thay workflow hay khởi động Compose. Đường dẫn phê duyệt và thông tin xác thực đã thay đổi.

TLab Monitor nhận cảnh báo Prometheus qua n8n và lưu quyết định vào PostgreSQL. Bộ điều khiển nội bộ có thể khởi động lại container Docker hoặc bật máy khách Proxmox đang tắt. **Bản xem trước mặc định chỉ mô phỏng và chưa cấp quyền cho tài nguyên nào.** Skill riêng chỉ phân tích văn bản người dùng cung cấp.

## Ứng dụng Incident Desk

Chạy `node desk/server.mjs` với Node.js 22.9+ rồi mở [giao diện trên máy](http://127.0.0.1:4788). Ứng dụng mặc định dùng tiếng Anh. Chọn **VI** rồi chọn **Bàn giao ca trực** để thử xếp hạng sự cố, so sánh mốc và tính mức tiêu hao ngân sách lỗi. Bạn có thể nhập JSON Alertmanager đã ẩn danh, đối chiếu bằng chứng và xuất báo cáo tiếng Việt hoặc tiếng Anh ngay cả khi chưa có Docker hay API key. [Hướng dẫn dùng AI](desk/README.md) · [Cơ sở kỹ thuật và kiểm thử](docs/triage.md).

## Chạy thử trên máy cá nhân

Cần Node.js 22+ và Docker Compose v2+. Dùng thư mục riêng trên máy tin cậy. Chỉ mở giao diện và webhook trên máy cục bộ. Nếu cần truy cập từ xa, dùng đường hầm có xác thực. Nếu đã có hệ thống cũ, xem phần nâng cấp trước.

1. Chạy `node setup.mjs` để tạo các tệp còn thiếu. Bảo vệ `.env`, `targets.json`, thư mục `secrets/` và các bản sao lưu. Trên Windows, giới hạn quyền truy cập cho tài khoản của bạn. Trên Linux, giữ quyền 0700 cho thư mục chứa khóa và bảo đảm từng tệp được container tương ứng đọc được.
2. Để thử, ghi `{"preview":{"type":"docker","name":"preview","alerts":["ContainerDown"],"auto":false}}` vào `targets.json`. Giữ `TLAB_LIVE=false` và để trống các tích hợp.
3. Chạy `docker compose config --quiet` rồi `docker compose up -d --build`. PostgreSQL tự khởi tạo khi ổ dữ liệu trống. Mở [n8n](http://127.0.0.1:5678) và tạo tài khoản quản trị.
4. Tạo ba thông tin xác thực **Header Auth** trong n8n, lần lượt cho `ingest`, `approve` và `read`. Đặt tên header là `Authorization`. Giá trị gồm `Bearer ` kèm nội dung tệp tương ứng trong `secrets/`. Khóa `db_app` chỉ dành cho bộ điều khiển và PostgreSQL.
5. Nhập bốn [workflow](n8n-workflows). Gán đúng khóa cho **cả hai nút trong mỗi cặp** theo tên nút. Kiểm tra xác thực webhook trước khi kích hoạt. Giới hạn người có quyền sửa workflow và giữ chế độ tắt lưu dữ liệu thực thi.
6. Chạy `node smoke.mjs` trên bản thử mới. Lệnh tạo dữ liệu mẫu, kiểm tra sáu đường dẫn và xác nhận quyết định chỉ dùng được một lần. Chờ mười phút trước khi thử lại. Bỏ mục preview và tạo lại container điều khiển sau khi thử.

## Webhook

Gửi JSON cho POST. Trước khi duyệt, đối chiếu tài nguyên, sự cố, hành động và chế độ với cấu hình trên máy. Bất kỳ ai giữ khóa approve đều có thể duyệt yêu cầu đang chờ.

| OC | HTTP | /webhook/ | Key | JSON or query |
| --- | --- | --- | --- | --- |
| 1 | POST | tlab-propose | ingest | `{"target":"preview","issue":"ContainerDown"}` |
| 2 | POST | tlab-decision | approve | `{"id":"<uuid>","decision":"approve"}` / `reject` |
| 3 | POST | prometheus-alerts | ingest | `{"alerts":[{"status":"firing","labels":{"alertname":"HttpServiceDown","container":"metabase"}}]}` |
| 4 | POST | tlab-save-metrics | ingest | `{"metrics":{"preview":{"cpu":10,"memory":25}}}` |
| 4 | GET | tlab-get-history | read | 24 h · 50 |
| 4 | GET | tlab-get-memory | read | `?target=preview` · 10 |

Mã yêu cầu có hiệu lực mười phút và dùng một lần. Hệ thống chỉ ghi nhận cảnh báo tài nguyên hoặc mục chưa ánh xạ. Khi một thao tác đang chạy, hệ thống chặn yêu cầu mới cho cùng mục tiêu. Nếu bị gián đoạn, kiểm tra máy thật và nhật ký trước khi xử lý thủ công. Kết quả xác minh thất bại vẫn có thể xảy ra sau khi lệnh đã chạy.

## Kết nối homelab

- Điền địa chỉ exporter và nhãn `container` riêng cho từng tài nguyên trong [Prometheus](prometheus/prometheus.yml). Mặc định chỉ giám sát chính Prometheus. Tự cung cấp Node Exporter và cAdvisor khi cần. Muốn dò HTTP hoặc TCP, dùng `docker compose --profile blackbox up -d --build` cho bộ dò nội bộ hoặc sửa cả hai địa chỉ Blackbox nếu đã có bộ dò riêng. Chỉ cấu hình đích bạn quản lý. Mẫu HTTP yêu cầu mã 2xx và không tự theo chuyển hướng. Kiểm tra [danh sách đích](http://127.0.0.1:9090/targets) và [Alertmanager](http://127.0.0.1:9093).
- Tham khảo [targets.example.json](targets.example.json). Mỗi tài nguyên chỉ nên có một ánh xạ. Tạo lại container điều khiển sau khi sửa. Chỉ bật `TLAB_LIVE=true` sau khi thử trong môi trường cách ly. Khi duyệt chạy thật, hệ thống trả `running` rồi tiếp tục xác minh. Xem lịch sử trước khi xử lý thêm. Hệ thống cần đúng một chuỗi dữ liệu gốc và nhiều mẫu mới ổn định. HostDown có thể do lỗi exporter.
- Proxmox cần `PVE_ORIGIN` dạng `https://pve.example:8006` không có dấu gạch chéo cuối và `PVE_TOKEN` dạng `user@realm!id=secret`. Cấu hình chứng chỉ tin cậy và giới hạn token ở quyền xem trạng thái và bật máy khách cần quản lý.
- Trên Linux, để dùng Docker, khai báo `DOCKER_GID` bằng mã nhóm của socket rồi chạy `docker compose -f docker-compose.yml -f compose.docker.yml up -d --build`. **Quyền truy cập socket cho phép điều khiển máy chủ.** ContainerDown cần người duyệt. Bộ điều khiển kiểm tra lại và chỉ khởi động lại khi container đã thoát hoặc báo unhealthy. Mỗi tên Docker hoặc VMID Proxmox chỉ được ánh xạ một lần.
- Muốn bật `auto:true`, bạn phải cung cấp thêm chỉ số `tlab_service_sli_ok` đo giao dịch người dùng. Hệ thống chặn thao tác khi thiếu chỉ số. Mặc định cần ít nhất 3 mẫu mới theo chu kỳ 15 giây. Chỉ kết quả `verified` mới cho phép dùng lại phương án. Xem [quy tắc xác minh](docs/triage.md#recovery-contract). Sau lỗi hoặc từ chối phải duyệt lại. Dữ liệu cũ và mô phỏng không cấp quyền chạy thật. Nên giữ chế độ duyệt thủ công cho dịch vụ quan trọng.
- Có thể dùng `NTFY_URL` (chủ đề HTTPS riêng tư) và `NTFY_TOKEN` để gửi thông tin sự cố, gồm tên mục tiêu và mã yêu cầu. Giữ `TLAB_AI_PROVIDER=off` để tắt AI. Khi bật, bộ điều khiển **tự gửi** dữ liệu phân loại cho các kế hoạch mới chưa có tiền lệ, kể cả khi mô phỏng. Xem [cấu hình Open WebUI, OpenRouter và Proxmox](docs/operations.md). Có thể phát sinh phí. Gợi ý chỉ xuất hiện trong phản hồi.

## Nâng cấp từ v1.1

Sao lưu PostgreSQL, dữ liệu n8n và cấu hình. Giữ tên dự án Compose, thông tin kết nối và ổ dữ liệu. Vô hiệu hóa workflow cũ, dừng hệ thống cũ và gỡ proxy Docker cũ. Đổi token từng bị lộ. Kiểm tra phiên bản n8n tương thích trước khi nâng cấp. Chạy `node setup.mjs`, đối chiếu với [.env.example](.env.example) và giữ chế độ mô phỏng.

**Chỉ dùng cho cơ sở dữ liệu cũ đã khởi tạo.** Sau lệnh đầu tiên, đợi PostgreSQL sẵn sàng. Chạy lần lượt 002 và 003 một lần. Nếu tài khoản tlab_controller đã tồn tại, dừng để kiểm tra chủ sở hữu.

```sh
docker compose up -d tlab-db
docker compose exec -T tlab-db sh -ec 'for file in /docker-entrypoint-initdb.d/0[23]-*.sql; do psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$file"; done'
docker compose up -d --build
```

Nhập lại workflow và gán khóa theo hướng dẫn trên. Cập nhật ứng dụng gọi webhook vì bản mới yêu cầu ánh xạ rõ ràng và duyệt qua POST có xác thực. Nếu phải khôi phục, dùng bộ sao lưu đồng nhất và giữ các đường dẫn công khai cũ ở trạng thái tắt.

## Kiểm thử

Chạy `cd controller`, `npm ci --ignore-scripts` rồi `npm test`. Bộ kiểm thử dùng PostgreSQL nhúng và dịch vụ giả lập. Kiểm tra toàn bộ sáu webhook cần chạy hệ thống thử ở trên.

## Bàn giao sự cố

Chạy `node tools/incident-brief.mjs --demo` để xem báo cáo JSON từ dữ liệu mẫu. [Hướng dẫn xuất ngoại tuyến và đọc kết quả webhook](docs/incident-brief.md). Không cần tài khoản trả phí.

## Đóng gói

Chạy `python tools/package.py` bằng Python 3.10 trở lên để tạo ba gói cộng đồng trong `dist/`.

[TLab Monitor Community License v1.0](LICENSE) cho phép dùng miễn phí cho cá nhân, học tập, nghiên cứu và vận hành nội bộ doanh nghiệp, kể cả sửa đổi nội bộ. Mã nguồn được công khai có điều kiện. Xem [quyền phân phối và dịch vụ](COMMERCIAL-LICENSE.md), [thương hiệu](TRADEMARK.md) và [thông báo](NOTICE). Quyền đã cấp trước đây và điều khoản của bên thứ ba vẫn giữ nguyên.
