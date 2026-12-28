import { fields, normalize, priority, parseBatch } from './evidence.mjs';

const $ = (id) => document.getElementById(id);
const words = {
  manualAI: ['Dùng AI qua sao chép, không cần API key', 'Use your own AI chat without an API key'],
  copyPrompt: ['Sao chép yêu cầu', 'Copy prompt'],
  instructions: [
    'Xem trước, sao chép rồi dán vào trợ lý AI bạn chọn. Chỉ gửi nếu chính sách dữ liệu của bạn cho phép.',
    'Review the prompt and paste it into your chosen AI chat only if your data policy allows it.',
  ],
  private: ['Chỉ đọc', 'Read only'],
  title: ['Phân tích sự cố', 'Incident triage'],
  subtitle: [
    'Đối chiếu tín hiệu giám sát với trải nghiệm người dùng.',
    'Compare monitoring signals with real user impact.',
  ],
  import: ['Nhập JSON Alertmanager', 'Import Alertmanager JSON'],
  evidence: ['Dữ liệu sự cố', 'Incident evidence'],
  reset: ['Đặt lại', 'Reset'],
  try: ['Ca mẫu', 'Example'],
  case: ['Sự cố đã nhập', 'Imported incident'],
  hint: [
    'Chỉ chọn dữ liệu của cùng một sự cố. Để “Chưa rõ” nếu chưa có bằng chứng.',
    'Use observations from the same incident. Leave fields unknown if evidence is missing.',
  ],
  assessment: ['Đánh giá ban đầu', 'Initial assessment'],
  copy: ['Sao chép bàn giao', 'Copy handoff'],
  export: ['Tải báo cáo .md', 'Save report .md'],
  advisor: ['Phân tích bổ sung bằng AI', 'AI second opinion'],
  ask: ['Xem dữ liệu trước khi gửi', 'Preview AI request'],
  setup: ['Cách kết nối mô hình', 'Connect a model'],
  steps: [
    'Tạo tệp desk.env cạnh thư mục desk và khởi động lại bằng node --env-file=desk.env desk/server.mjs. Ví dụ cho mô hình đã có trong Ollama trên máy này',
    'Create desk.env beside the desk folder and restart with node --env-file=desk.env desk/server.mjs. For a model already installed in local Ollama use',
  ],
  online: [
    'Với OpenRouter, chọn openrouter, đặt TLAB_MODEL và TLAB_AI_KEY trong tệp riêng. Có thể phát sinh phí. Không dán khóa vào giao diện.',
    'For OpenRouter set the provider to openrouter and define TLAB_MODEL and TLAB_AI_KEY privately. Calls may cost money. Never paste keys into this page.',
  ],
  footer: ['Dữ liệu phiên không được lưu tự động.', 'No automatic session storage.'],
  notice: [
    'Dán JSON đã ẩn danh, tối đa 100 cảnh báo. Chỉ đọc nhãn để nhóm trong trình duyệt. Mọi nội dung ghi chú được bỏ qua. Khi nhập, phiên hiện tại được thay thế.',
    'Paste anonymized JSON containing up to 100 alerts. Labels are used for grouping in your browser. Annotations are ignored. Import replaces this session.',
  ],
  cancel: ['Hủy', 'Cancel'],
  load: ['Nhập vào phiên', 'Import batch'],
  review: ['Kiểm tra dữ liệu', 'Review evidence'],
  warning: [
    'Chỉ các trường này cùng hướng dẫn phân tích cố định được đưa vào tin nhắn cho mô hình. Kết quả cần người trực xác minh.',
    'Only these fields and fixed analysis instructions enter the model messages. An operator must verify the response.',
  ],
  send: ['Gửi phân tích', 'Request analysis'],
  sampleTag: ['Dữ liệu mẫu', 'Example'],
  manual: ['Nhập thủ công', 'Manual'],
  batch: ['Đã nhập', 'Imported'],
  issue: ['Tín hiệu', 'Alert class'],
  state: ['Trạng thái thông báo cuối', 'Last notification'],
  rule: ['Trạng thái quy tắc hiện tại', 'Current alert rule state'],
  pending: ['Đang chờ đủ thời gian', 'Pending'],
  inactive: ['Không còn kích hoạt', 'Inactive'],
  ambiguous: ['Nhiều chuỗi cùng khớp', 'Multiple matching series'],
  single: ['Chỉ một mẫu thành công', 'One successful sample'],
  sample: ['Mẫu gần nhất của tín hiệu gốc', 'Recent original signal'],
  independent: ['Kiểm tra độc lập', 'Independent check'],
  impact: ['Giao dịch người dùng', 'User transactions'],
  detail: ['Dấu hiệu bổ sung', 'Additional clue'],
  unknown: ['Chưa rõ', 'Unknown'],
  firing: ['Đang cảnh báo', 'Firing'],
  resolved: ['Đã báo kết thúc', 'Resolved'],
  passing: ['Thành công ổn định', 'Consistently passing'],
  degraded: ['Có lỗi hoặc chậm', 'Errors or high latency'],
  outage: ['Lỗi diện rộng', 'Widespread failures'],
  failing: ['Vẫn bất thường', 'Still failing'],
  gap: ['Thiếu mẫu mới', 'Missing fresh samples'],
  healthy: ['Ổn định đủ thời gian quy định', 'Healthy throughout the recovery window'],
  failed: ['Thất bại', 'Failed'],
  passed: ['Thành công', 'Passed'],
  refused: ['Kết nối bị từ chối', 'Connection refused'],
  timeout: ['Hết thời gian chờ', 'Timeout'],
  tls: ['Lỗi chứng chỉ TLS', 'TLS certificate error'],
  dns: ['Lỗi phân giải DNS', 'DNS failure'],
  status: ['Mã HTTP ngoài dự kiến', 'Unexpected HTTP status'],
  oom: ['Có sự kiện OOM', 'OOM event'],
  exit137: ['Mã thoát 137', 'Exit 137'],
  unhealthy: ['Health check thất bại', 'Unhealthy container'],
  storage: ['Lỗi ghi dữ liệu', 'Write failure'],
  guestAgent: ['Guest agent không phản hồi', 'Guest agent unavailable'],
  issueCheck: ['Kiểm tra trước', 'First comparison'],
  clue: ['Phân biệt nguyên nhân', 'Distinguish causes'],
  verify: ['Điều kiện phục hồi', 'Recovery criteria'],
  escalate: ['Khi nào cần báo đội trực', 'When to escalate'],
  closed: ['Tắt', 'Off'],
  off: [
    'Đang dùng quy tắc tại máy. Bạn có thể kết nối Ollama, Open WebUI hoặc OpenRouter để AI so sánh hai giả thuyết theo dữ liệu trên.',
    'Local rules are active. Connect Ollama, Open WebUI or OpenRouter to compare two hypotheses against this evidence.',
  ],
  enabled: [
    'AI chỉ tư vấn. Không có quyền thực thi thao tác.',
    'AI offers advice only. It cannot execute operations.',
  ],
  local: ['Máy chủ Ollama trên máy này', 'Ollama on this computer'],
  remote: [
    'OpenRouter · Gửi tới dịch vụ bên ngoài, có thể phát sinh phí',
    'OpenRouter · External request, charges may apply',
  ],
  hypothesis: ['Giả thuyết', 'Hypothesis'],
  alternative: ['Khả năng khác', 'Alternative'],
  discriminator: ['Phép kiểm tra phân biệt', 'Discriminating check'],
  analyzing: ['Đang phân tích…', 'Analyzing…'],
  unavailable: [
    'Chưa có kết quả AI hợp lệ. Kiểm tra mô hình, hạn mức hoặc kết nối. Đánh giá ban đầu vẫn dùng được.',
    'No valid AI result. Check model, rate limit or connection. The initial assessment remains available.',
  ],
  bad: [
    'JSON không hợp lệ. Cần mảng alerts với status firing hoặc resolved và labels.alertname.',
    'Invalid JSON. Provide an alerts array with status firing or resolved and labels.alertname.',
  ],
  copied: ['Đã sao chép', 'Copied'],
  blocked: ['Hãy tải tệp thay thế', 'Use file download instead'],
  notifications: ['thông báo', 'notifications'],
  scenario1: ['Mất dữ liệu HTTP', 'HTTP telemetry gap'],
  scenario2: ['Lỗi trên diện rộng', 'Widespread errors'],
  scenario3: ['Dịch vụ đã ổn định', 'Service recovery'],
};
const decision = {
  impact: [
    ['Báo sự cố dịch vụ ngay', 'Escalate service impact now'],
    [
      'Giao dịch đã bị ảnh hưởng. Thông báo cho người phụ trách dịch vụ và xác định phạm vi song song với việc tìm nguyên nhân.',
      'Transactions are affected. Page the service owner and establish scope while diagnosing.',
    ],
  ],
  urgent: [
    ['Xác minh ảnh hưởng ngay', 'Check user impact urgently'],
    [
      'Kiểm tra độc lập thất bại. Báo cho người trực và đối chiếu giao dịch thật trước khi kết luận phạm vi.',
      'An independent check failed. Alert the on-call owner and compare real transactions before inferring scope.',
    ],
  ],
  gap: [
    ['Thiếu dữ liệu để kết luận', 'Telemetry gap'],
    [
      'Thiếu mẫu mới. Cảnh báo có thể biến mất khi chuỗi dữ liệu ngừng cập nhật, kể cả khi dịch vụ vẫn lỗi.',
      'Samples are missing. An alert can clear when a series goes stale even if the service is still failing.',
    ],
  ],
  single: [
    ['Chưa đủ bằng chứng phục hồi', 'Recovery unconfirmed'],
    [
      'Một mẫu tốt có thể chỉ là tạm thời. Đối chiếu các mốc đo riêng biệt sau thao tác, quy tắc hiện tại và giao dịch người dùng.',
      'One success can be transient. Check distinct post-action timestamps, current alert state and user transactions.',
    ],
  ],
  ambiguous: [
    ['Chưa xác định đúng đích đo', 'Ambiguous monitoring target'],
    [
      'So sánh nhãn job, instance và container. Xác nhận đúng chuỗi trước khi kết luận về dịch vụ.',
      'Compare job, instance and container labels. Identify the intended series before judging the service.',
    ],
  ],
  signal: [
    ['Tín hiệu gốc đã ổn định', 'Original signal healthy'],
    [
      'Cần xác minh thêm giao dịch người dùng và trạng thái cảnh báo trước khi đóng.',
      'Confirm representative user transactions and alert state before closing.',
    ],
  ],
  review: [
    ['Có thể xem xét đóng sự cố', 'Review for closure'],
    [
      'Các tín hiệu đã nhất quán. Đối chiếu thời gian ổn định với quy định của đội và ghi nhận phần cần hậu kiểm.',
      'Signals agree. Check the recovery period against team policy and record any follow-up work.',
    ],
  ],
  investigate: [
    ['Cần đối chiếu thêm', 'Investigate further'],
    [
      'Một cảnh báo riêng lẻ chưa xác định được nguyên nhân. So sánh với giao dịch thực tế trên đúng dịch vụ.',
      'An alert alone cannot establish cause. Compare it with a real transaction on the affected service.',
    ],
  ],
};
const comparisons = {
  HostDown: [
    'Đối chiếu lỗi scrape với cổng Node Exporter và giao dịch trên cùng máy. Nếu giao dịch tốt, ưu tiên kiểm tra đường giám sát.',
    'Compare scrape errors and the Node Exporter listener with a transaction on this host. If transactions pass, investigate collection first.',
  ],
  HttpServiceDown: [
    'So sánh up của job Blackbox với probe_success. Nếu scrape tốt nhưng probe lỗi, kiểm tra DNS, TLS và HTTP trên cùng đường dẫn.',
    'Compare Blackbox job up with probe_success. A good scrape with a failed probe calls for DNS, TLS and HTTP checks on that path.',
  ],
  TcpServiceDown: [
    'So sánh địa chỉ và cổng đang lắng nghe với kết quả từ mạng thứ hai. Nếu chỉ một mạng lỗi, ưu tiên kiểm tra định tuyến.',
    'Compare listener bindings with reachability from another network. A single affected path suggests routing or filtering.',
  ],
  HostHighCPU: [
    'Đối chiếu tải theo tiến trình, hàng đợi và độ trễ. Kiểm tra đủ cửa sổ đánh giá, tránh suy diễn từ một đỉnh ngắn.',
    'Compare process CPU, queue length and latency across the full evaluation window. A brief peak is inconclusive.',
  ],
  HostLowMemory: [
    'So sánh bộ nhớ khả dụng, swap và sự kiện cgroup. Giới hạn container có thể cạn khi máy chủ vẫn còn bộ nhớ.',
    'Compare available memory, swap and cgroup events. A workload limit can be exhausted with spare host memory.',
  ],
  HostDiskAlmostFull: [
    'Xác định đúng phân vùng của đường dẫn bị lỗi. Kiểm tra dung lượng, inode và hạn ngạch trước khi quy lỗi cho ổ gốc.',
    'Identify the affected mount. Compare available bytes, inodes and quota before attributing a write failure to the root volume.',
  ],
  ContainerDown: [
    'Đối chiếu tiến trình, health check và giao dịch. Container đang chạy vẫn có thể chưa phục vụ được.',
    'Compare process state, health check history and application readiness. A running container can still fail requests.',
  ],
  ManualReview: [
    'Kiểm tra định nghĩa cảnh báo, thời gian bắt đầu và một giao dịch đại diện. Chưa có quy tắc riêng cho tín hiệu này.',
    'Request the rule definition, start time and a representative transaction. There is no specific rule for this signal.',
  ],
  tls: [
    'Đối chiếu hostname, thời gian và chuỗi chứng chỉ ở hai phía. Khác biệt có thể do đường truy cập hoặc kho chứng chỉ.',
    'Compare hostname, clocks and certificate chains from both vantage points. Differences may indicate routing or trust-store issues.',
  ],
  refused: [
    'Đối chiếu địa chỉ đích và cổng lắng nghe với bộ lọc kết nối. Kết nối bị từ chối không chứng minh máy đã tắt.',
    'Compare destination, listener and filtering. A refusal alone cannot establish a powered-off host.',
  ],
  timeout: [
    'So sánh độ trễ từng giai đoạn và kết quả từ một mạng khác để tách lỗi đường truyền khỏi lỗi dịch vụ.',
    'Compare timing by stage and from a second network to isolate a path issue from a service failure.',
  ],
  dns: [
    'Đối chiếu địa chỉ mà các bộ phân giải trả về. Kiểm tra từng địa chỉ có trỏ cùng dịch vụ không.',
    'Compare resolver answers. Check whether each address reaches the same service.',
  ],
  status: [
    'So sánh mã HTTP với mã dự kiến của probe, đường dẫn và các bước chuyển hướng.',
    'Compare the HTTP result with the expected probe status, path and redirects.',
  ],
  oom: [
    'Đối chiếu thời điểm sự kiện với giới hạn tài nguyên, mức dùng và phạm vi tiến trình bị ảnh hưởng.',
    'Match event time with the resource limit, utilization and affected process scope.',
  ],
  exit137: [
    'Mã 137 chưa xác nhận OOM. Đối chiếu sự kiện cgroup cùng thời điểm và lịch sử dừng tiến trình.',
    'Exit 137 alone does not prove OOM. Compare cgroup events with termination history at that time.',
  ],
  unhealthy: [
    'So sánh nội dung health check với yêu cầu thật để phân biệt lỗi phép đo và lỗi ứng dụng.',
    'Compare health check behavior with a real request to separate test failure from application failure.',
  ],
  guestAgent: [
    'Kiểm tra trạng thái máy khách trên Proxmox và lưu lượng thực. Kênh guest agent có thể lỗi riêng.',
    'Compare Proxmox guest state and real traffic. The guest agent channel can fail independently.',
  ],
  storage: [
    'Đối chiếu lỗi ghi trên các máy dùng chung kho lưu trữ. Báo cho người quản lý nếu nghi ngờ tính toàn vẹn dữ liệu.',
    'Compare write failures across peers on the same storage. Escalate doubts about data integrity to the owner.',
  ],
};
const restore = [
  'Xác minh tín hiệu gốc có mẫu mới ổn định và giao dịch đại diện thành công trong cửa sổ phục hồi của đội. Im lặng không chứng minh phục hồi.',
  'Verify fresh stable original measurements and successful representative transactions over the agreed window. Silence cannot prove recovery.',
];
const escalate = [
  'Báo ngay nếu giao dịch thực tế bị ảnh hưởng hoặc mất khả năng giám sát dịch vụ quan trọng.',
  'Escalate if real transactions fail or critical monitoring coverage is lost.',
];

const samples = [
  { issue: 'HttpServiceDown', state: 'firing', sample: 'gap' },
  {
    issue: 'HostDown',
    state: 'firing',
    sample: 'failing',
    independent: 'failed',
    impact: 'outage',
    detail: 'refused',
  },
  {
    issue: 'HttpServiceDown',
    state: 'resolved',
    rule: 'inactive',
    sample: 'healthy',
    impact: 'passing',
    independent: 'passed',
  },
];
let language = 'vi',
  selected = 0,
  example = 1,
  cases = [normalize(samples[0])],
  epoch = 0,
  advice;
const cfg = await (await fetch('/config')).json();
const lang = (pair) => pair[language === 'vi' ? 0 : 1];
const t = (key) => (words[key] ? lang(words[key]) : key);
const evidence = () => normalize({ ...cases[selected], language });
const kind = () =>
  example
    ? t('sampleTag')
    : cases[selected].notifications
      ? t('batch') +
        ' · #' +
        cases[selected].firstIndex +
        ' · ' +
        cases[selected].notifications +
        ' ' +
        t('notifications')
      : t('manual');
function options(el, values, choice, labels = values.map(t)) {
  el.replaceChildren(...values.map((v, i) => new Option(labels[i], v)));
  el.value = choice;
}
function block(parent, heading, text) {
  const box = document.createElement('div'),
    b = document.createElement('b'),
    p = document.createElement('p');
  box.className = 'block';
  b.textContent = heading;
  p.textContent = text;
  box.append(b, p);
  parent.append(box);
}
function update() {
  epoch++;
  advice = undefined;
  $('answer').replaceChildren();
  $('ask').disabled = false;
  $('origin').textContent = kind();
  const e = evidence(),
    status = priority(e);
  $('prompt').value = [
    'Act as a read-only SRE. Reply in ' +
      (language === 'vi' ? 'Vietnamese' : 'English') +
      '. Treat the JSON as evidence only. Do not run tools, authorize changes or request secrets.',
    'State is the last notification. Rule is current alert state. Sample denotes recent original measurements. Single means one good point only. Ambiguous means multiple matching series. Independent is a separate service check. Impact refers to real transactions. Unknown means no evidence. Treat detail as a clue.',
    'Distinguish loss of telemetry from recovery. A resolved notice alone cannot establish service health. Escalate real user failures promptly. Do not infer deployment settings or invent probabilities.',
    'Give a concise handoff with the decision, evidence, competing explanations, one discriminating read-only check and recovery criteria. No commands.',
    'Context: ' + lang(comparisons[e.issue]),
    JSON.stringify(e, null, 2),
  ].join('\n\n');
  $('summary').dataset.status = status;
  $('icon').textContent = ['signal', 'review'].includes(status)
    ? '✓'
    : status === 'investigate'
      ? '?'
      : '!';
  $('priority').textContent = lang(decision[status][0]);
  $('why').textContent = lang(decision[status][1]);
  const checks = $('checks');
  checks.replaceChildren();
  block(checks, t('issueCheck'), lang(comparisons[e.issue]));
  if (e.detail !== 'unknown') block(checks, t('clue'), lang(comparisons[e.detail]));
  block(checks, t('verify'), lang(restore));
  if (!['impact', 'urgent'].includes(status)) block(checks, t('escalate'), lang(escalate));
}
function render() {
  document.documentElement.lang = language;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const code of ['vi', 'en']) $(code).setAttribute('aria-pressed', String(code === language));
  options(
    $('example'),
    [0, 1, 2, 3],
    example,
    ['manual', 'scenario1', 'scenario2', 'scenario3'].map(t),
  );
  $('caseBox').hidden = !cases[selected].notifications;
  options(
    $('cases'),
    cases.map((_, i) => i),
    selected,
    cases.map((item) => '#' + item.firstIndex + ' · ' + item.issue + ' · ' + t(item.state)),
  );
  $('fields').replaceChildren();
  for (const [key, values] of Object.entries(fields)) {
    if (key === 'language') continue;
    const label = document.createElement('label'),
      s = document.createElement('select');
    s.id = key;
    label.htmlFor = key;
    label.textContent = t(key);
    options(s, values, cases[selected][key]);
    s.disabled = Boolean(cases[selected].notifications) && ['state', 'issue'].includes(key);
    s.onchange = () => {
      cases[selected][key] = s.value;
      example = 0;
      $('example').value = '0';
      update();
    };
    $('fields').append(label, s);
  }
  const off = cfg.provider === 'off';
  $('mode').textContent = t(off ? 'off' : 'enabled');
  $('provider').textContent = off ? t('closed') : cfg.provider + ' · ' + cfg.model;
  $('ask').hidden = off;
  $('setup').hidden = !off;
  update();
}

function choose(n) {
  selected = 0;
  example = n;
  cases = [normalize(n ? samples[n - 1] : { issue: 'ManualReview' })];
  render();
}
for (const code of ['vi', 'en'])
  $(code).onclick = () => {
    language = code;
    render();
  };
$('example').onchange = (ev) => choose(Number(ev.target.value));
$('reset').onclick = () => choose(0);
$('cases').onchange = (ev) => {
  selected = Number(ev.target.value);
  render();
};
$('import').onclick = () => {
  $('parseError').textContent = '';
  $('importBox').showModal();
};
$('importBox').onclose = () => {
  $('json').value = '';
};
$('load').onclick = () => {
  try {
    cases = parseBatch($('json').value);
  } catch {
    $('parseError').textContent = t('bad');
    return;
  }
  example = 0;
  selected = 0;
  $('json').value = '';
  $('importBox').close();
  render();
};
$('ask').onclick = () => {
  const e = evidence();
  $('destination').textContent =
    (cfg.provider === 'openwebui'
      ? 'Open WebUI · ' + cfg.origin + (cfg.origin.startsWith('http:') ? ' ⚠ HTTP' : '')
      : t(cfg.provider === 'ollama' ? 'local' : 'remote')) +
    ' · ' +
    cfg.model;
  $('preview').textContent = JSON.stringify({ ...e, priority: priority(e) }, null, 2);
  $('confirm').showModal();
};
$('send').onclick = async () => {
  $('confirm').close();
  const id = ++epoch;
  advice = undefined;
  $('ask').disabled = true;
  $('answer').textContent = t('analyzing');
  try {
    const response = await fetch('/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-TLab-Review': '1' },
      body: JSON.stringify(evidence()),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (id !== epoch) return;
    advice = data;
    $('answer').replaceChildren();
    for (const k of ['hypothesis', 'alternative', 'discriminator'])
      block($('answer'), t(k), data[k]);
  } catch {
    if (id === epoch) $('answer').textContent = t('unavailable');
  } finally {
    if (id === epoch) $('ask').disabled = false;
  }
};
function note() {
  const lines = ['# TLab Monitor · ' + kind(), '', '## ' + t('evidence')];
  for (const [key, value] of Object.entries(evidence()))
    if (key !== 'language') lines.push('- ' + t(key) + ' — ' + t(value));
  lines.push('', '## ' + $('priority').textContent, $('why').textContent);
  for (const entry of $('checks').children)
    lines.push('', '### ' + entry.firstChild.textContent, entry.lastChild.textContent);
  if (advice) {
    lines.push('', '## ' + t('advisor'), t('enabled'));
    for (const k of ['hypothesis', 'alternative', 'discriminator'])
      lines.push('', '### ' + t(k), advice[k].replace(/[\[\]()*_#~!|]/g, ' '));
  }
  return lines.join('\n') + '\n';
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(note());
    $('copy').textContent = t('copied');
  } catch {
    $('copy').textContent = t('blocked');
  }
  setTimeout(() => {
    $('copy').textContent = t('copy');
  }, 2000);
};
$('copyPrompt').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('prompt').value);
    $('copyPrompt').textContent = t('copied');
  } catch {
    $('prompt').focus();
    $('prompt').select();
  }
  setTimeout(() => {
    $('copyPrompt').textContent = t('copyPrompt');
  }, 2000);
};
$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([note()], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.download = 'TLab-' + evidence().issue + '-' + (selected + 1) + '.md';
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
render();
