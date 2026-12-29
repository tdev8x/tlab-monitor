// A small model chooses which comparison to try first. Only reviewed copy is shown.
const cards = {
  exporter: [
    [
      'Exporter stopped listening or changed its binding.',
      'The monitoring path may be filtered.',
      'Compare the listener inside the guest with the scrape from the monitoring network. A local response with a failed remote scrape points to the network path. A missing listener points to the exporter.',
    ],
    [
      'Exporter có thể đã dừng hoặc đổi địa chỉ lắng nghe.',
      'Đường mạng giám sát có thể bị chặn.',
      'Đối chiếu cổng trong máy khách với kết quả từ máy giám sát. Nếu chỉ truy cập nội bộ thành công, xem đường mạng. Nếu cổng không lắng nghe, xem exporter.',
    ],
  ],
  http: [
    [
      'The application may be returning an unexpected response.',
      'The probe may be checking a different host or route.',
      'Compare the expected status and response identity for the same hostname and route. A mismatch only at the probe suggests a routing or configuration issue. Matching failures point to the service path.',
    ],
    [
      'Ứng dụng có thể trả về nội dung ngoài dự kiến.',
      'Bộ dò có thể đang kiểm tra nhầm máy hoặc đường dẫn.',
      'Đối chiếu mã và nội dung phản hồi trên cùng tên miền và đường dẫn. Chỉ bộ dò thấy khác thì xem cấu hình và định tuyến. Nếu cả hai đều lỗi, xem đường phục vụ ứng dụng.',
    ],
  ],
  tcp: [
    [
      'The service may be bound to a different interface.',
      'A network path may be dropping connections.',
      'Compare the listening interface with reachability from two approved networks. One failing path suggests filtering. A missing listener suggests a service or binding issue.',
    ],
    [
      'Dịch vụ có thể lắng nghe trên giao diện mạng khác.',
      'Một đường mạng có thể làm mất kết nối.',
      'Đối chiếu cổng lắng nghe với kết quả từ hai mạng được phép. Nếu chỉ một đường lỗi, xem bộ lọc. Nếu thiếu cổng, xem dịch vụ và địa chỉ lắng nghe.',
    ],
  ],
  cpu: [
    [
      'Runnable work may exceed available CPU.',
      'A virtual CPU limit or contention on the host may be delaying the guest.',
      'Compare the runnable queue and process CPU with throttling and steal time. High process demand points to workload pressure. Rising steal or throttling with flat demand suggests contention or limits.',
    ],
    [
      'Nhu cầu xử lý có thể vượt khả năng CPU.',
      'Máy khách có thể bị giới hạn CPU hoặc tranh chấp tài nguyên.',
      'Đối chiếu hàng đợi, CPU theo tiến trình, throttling và steal time. Nhu cầu thực tăng gợi ý quá tải. Nếu nhu cầu ổn định mà steal hoặc throttling tăng, xem giới hạn và tranh chấp.',
    ],
  ],
  memory: [
    [
      'The workload may be hitting its memory limit.',
      'The entire host may be under memory pressure.',
      'Compare changes in cgroup memory events with host memory pressure over the same minutes. Local events with spare host capacity favor a workload limit. Concurrent pressure across peers suggests a wider issue.',
    ],
    [
      'Tác vụ có thể chạm giới hạn bộ nhớ riêng.',
      'Máy chủ có thể thiếu bộ nhớ trên diện rộng.',
      'Đối chiếu biến động sự kiện bộ nhớ cgroup với áp lực bộ nhớ máy chủ cùng thời điểm. Nếu chỉ một nhóm gặp lỗi khi máy còn dư bộ nhớ, xem giới hạn riêng. Nhiều nhóm cùng bị ảnh hưởng gợi ý lỗi rộng hơn.',
    ],
  ],
  storage: [
    [
      'The affected mount may be short of free space.',
      'Inodes or a workload quota may be exhausted.',
      'Map the failing path to its mount. Falling available bytes across writers suggests capacity pressure. Spare bytes with inode or quota errors suggests a narrower limit.',
    ],
    [
      'Phân vùng liên quan có thể gần hết dung lượng.',
      'Có thể đã hết inode hoặc chạm hạn ngạch riêng.',
      'Xác định phân vùng của đường dẫn lỗi. Nếu nhiều tác vụ cùng thiếu dung lượng, xem sức chứa. Nếu dung lượng còn dư nhưng gặp lỗi inode hoặc hạn ngạch, xem giới hạn tương ứng.',
    ],
  ],
  runtime: [
    [
      'The workload may have stopped unexpectedly.',
      'The process may be running while readiness checks fail.',
      'Compare start and exit times with health history and a representative request. New exits point to runtime instability. A stable process with failing requests suggests readiness or dependency trouble.',
    ],
    [
      'Tiến trình có thể đã dừng bất thường.',
      'Tiến trình có thể vẫn chạy nhưng chưa sẵn sàng phục vụ.',
      'Đối chiếu mốc chạy và dừng với lịch sử sức khỏe và giao dịch đại diện. Thoát liên tiếp gợi ý lỗi tiến trình. Tiến trình ổn định nhưng giao dịch lỗi thì xem mức sẵn sàng và dịch vụ phụ thuộc.',
    ],
  ],
  telemetry: [
    [
      'Collection may have stopped or changed labels.',
      'The monitored endpoint itself may be failing.',
      'Compare raw sample times and target labels with scrape errors. A missing series under an old label suggests a collection change. Fresh failing measurements on the intended target support a real probe failure.',
    ],
    [
      'Bộ thu thập có thể đã ngừng hoặc đổi nhãn.',
      'Điểm cuối được theo dõi có thể đang lỗi.',
      'Đối chiếu thời điểm mẫu gốc và nhãn mục tiêu với lỗi thu thập. Mất chuỗi dưới nhãn cũ gợi ý thay đổi giám sát. Mẫu lỗi mới trên đúng đích cho thấy phép đo vẫn thất bại.',
    ],
  ],
  scope: [
    [
      'The failure may be limited to one route or region.',
      'Several routes may share an unhealthy dependency.',
      'Compare representative request failures across routes in the same time window. A single affected route narrows the scope. Simultaneous failures across routes warrant checking the shared dependency.',
    ],
    [
      'Lỗi có thể chỉ ảnh hưởng một đường truy cập hoặc khu vực.',
      'Nhiều đường truy cập có thể cùng phụ thuộc vào một dịch vụ đang lỗi.',
      'So sánh giao dịch đại diện giữa các đường truy cập trong cùng khoảng thời gian. Một đường lỗi giúp khoanh vùng. Nếu nhiều đường cùng lỗi, xem dịch vụ phụ thuộc chung.',
    ],
  ],
  recovery: [
    [
      'A recent success could be transient.',
      'Recovery may be sustained while the alert still reflects earlier failures.',
      'Compare distinct fresh measurements and representative transactions over the agreed window. Any relapse keeps recovery open. Sustained success supports reviewing the rule window and notification timing.',
    ],
    [
      'Kết quả tốt gần nhất có thể chỉ là tạm thời.',
      'Dịch vụ có thể đã ổn định nhưng cảnh báo vẫn phản ánh lỗi trước đó.',
      'Đối chiếu các mẫu mới có mốc thời gian riêng và giao dịch đại diện trong khoảng theo dõi. Nếu lỗi tái diễn, tiếp tục theo dõi. Nếu ổn định, kiểm tra cửa sổ đánh giá và thời điểm gửi cảnh báo.',
    ],
  ],
};
const byIssue = {
  HostDown: 'exporter',
  HttpServiceDown: 'http',
  TcpServiceDown: 'tcp',
  HostHighCPU: 'cpu',
  HostLowMemory: 'memory',
  HostDiskAlmostFull: 'storage',
  ContainerDown: 'runtime',
  ManualReview: 'telemetry',
};
export function guided(e) {
  const choices = new Set();
  if (e.independent === 'failed' || ['degraded', 'outage'].includes(e.impact)) choices.add('scope');
  if (e.sample === 'gap' || e.sample === 'ambiguous') choices.add('telemetry');
  if (e.sample === 'single' || e.sample === 'healthy') choices.add('recovery');
  if (['exit137', 'oom'].includes(e.detail)) choices.add('memory');
  if (e.detail === 'storage') choices.add('storage');
  if (e.detail === 'unhealthy') choices.add('runtime');
  // A fresh refusal provides stronger evidence than a generic missing-series fallback.
  if (e.sample === 'failing' && e.detail === 'refused' && e.issue === 'HostDown')
    choices.add('tcp');
  choices.add(byIssue[e.issue]);
  if (choices.size === 1) choices.add(choices.has('telemetry') ? 'scope' : 'telemetry');
  const ids = [...choices];
  return {
    prompt:
      'Choose one focus for the next read-only check. Prioritize affected users (scope), missing data (telemetry) and isolated successes (recovery) over generic alert names. ' +
      ids.map((id) => id + ' = ' + cards[id][0][2]).join(' '),
    schema: {
      type: 'object',
      properties: { focus: { type: 'string', enum: ids } },
      required: ['focus'],
      additionalProperties: false,
    },
    read(text) {
      if (typeof text !== 'string' || text.length > 128) throw Error('Invalid focus');
      const row = JSON.parse(text);
      if (!row || !choices.has(row.focus) || Object.keys(row).length !== 1)
        throw Error('Invalid focus');
      const [hypothesis, alternative, discriminator] =
        cards[row.focus][e.language === 'vi' ? 1 : 0];
      return { hypothesis, alternative, discriminator };
    },
  };
}
