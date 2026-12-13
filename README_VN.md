# 🦖 TLab Monitor (Homelab Auto-Healing System)

**TLab Monitor** là một hệ thống giám sát và tự phục hồi hạ tầng tự động, ứng dụng Trí tuệ Nhân tạo (Agentic AI) được thiết kế đặc biệt cho các hệ thống máy chủ tự lưu trữ (self-hosted) và môi trường Homelab, chạy trên nền tảng **n8n**.

Hệ thống có khả năng nhận diện cảnh báo từ Prometheus, tự động khám phá tài nguyên (Proxmox/Docker), truy vấn "trí nhớ" RAG để tìm giải pháp tức thời, hoặc nhường quyền cho AI (LLM) suy luận và tự động bắn lệnh cứu hộ với cơ chế chống Crash Loop an toàn tuyệt đối.

## 🚀 Các Tính Năng Cốt Lõi
* **Zero-Token RAG Bypass:** Tự động truy xuất bài học khắc phục sự cố thành công trong quá khứ để tự sửa lỗi (0ms delay, không tốn token AI).
* **Multi-Executor:** Tự động nhận diện `asset_type` và điều hướng lệnh chuẩn xác qua Proxmox API (QEMU/LXC) hoặc Docker Engine API.
* **Smart Guardrails:** Cơ chế Circuit Breaker chặn đứng thảm họa Crash Loop (Khóa tự động nếu ứng dụng sập > 1 lần / 10 phút).
* **Human-in-the-Loop:** Tích hợp Ntfy Push Notification kèm các nút tương tác để kỹ sư duyệt lệnh rủi ro cao ngay trên điện thoại.

## 🏗️ Kiến Trúc Hệ Thống
* **Automation Engine:** n8n
* **Database & AI Memory:** PostgreSQL (Lưu Audit Log & RAG Memory)
* **Observability:** Prometheus, Alertmanager, cAdvisor
* **AI Model Gateway:** OpenRouter (`ling-3.0-flash` hoặc các model tương đương)
* **Compute Targets:** Docker, Proxmox VE (QEMU/LXC)

<a name="cai-dat"></a>
## 🛠️ Cài đặt nhanh

[English guide](README.md#quick-start)

### 1. Chuẩn bị cấu hình

Trên máy chủ đã cài Git và Docker Compose, chạy các lệnh sau.

```bash
git clone https://github.com/tdev8x/tlab-monitor.git
cd tlab-monitor
cp .env.example .env
```

Mở `.env`, đặt mật khẩu cơ sở dữ liệu và điền thông tin xác thực cho các dịch vụ bạn dùng. Giữ kín tệp này.

Trước khi chạy Compose, mở [prometheus/prometheus.yml](prometheus/prometheus.yml). Thay `<SERVER_IP>` và `<APP_SERVER_IP>` bằng địa chỉ mà container Prometheus truy cập được. Xóa các mục tiêu mẫu bạn không cần giám sát.

Cấu hình mẫu dùng Node Exporter ở cổng `9100`, cAdvisor ở cổng `8080` và Blackbox Exporter tại `blackbox-exporter:9115`. Compose không khởi chạy ba dịch vụ này. Nếu Blackbox Exporter dùng địa chỉ khác, hãy sửa `replacement` trong cả hai mục `blackbox` và `blackbox-tcp`.

### 2. Khởi động các dịch vụ

```bash
docker compose up -d
docker compose ps
```

Khi khởi động lần đầu với vùng lưu trữ PostgreSQL trống, container cơ sở dữ liệu tự chạy [init.sql](database/init.sql).

### 3. Kết nối n8n và nhập quy trình

1. Trong mạng nội bộ, mở `http://<IP_MÁY_CHỦ>:5678` và tạo tài khoản quản trị n8n.
2. Trong n8n, tạo kết nối PostgreSQL tên `PostgreSQL Homelab`. Với cơ sở dữ liệu đi kèm, dùng máy chủ `tlab-db`, cổng `5432` và các giá trị `DB_NAME`, `DB_USER`, `DB_PASSWORD` trong `.env`.
3. Nhập lần lượt [OC-1](n8n-workflows/OC-1.json), [OC-2](n8n-workflows/OC-2.json), [OC-3](n8n-workflows/OC-3.json) và [OC-4](n8n-workflows/OC-4.json). Kiểm tra thông tin xác thực và máy chủ đích của từng quy trình trước khi kích hoạt.

## 📚 Tài liệu kỹ thuật

Mở tệp HTML trong thư mục dự án trên máy bằng trình duyệt.

[Tiếng Việt](docs/TLabMonitor_VN.html) · [English](docs/TLabMonitor_EN.html)

## 📜 Giấy phép

Dự án mã nguồn mở phục vụ cộng đồng quản trị hệ thống và DevOps.
