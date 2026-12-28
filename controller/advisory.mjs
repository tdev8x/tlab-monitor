import { isIPv4 } from 'node:net';
import { guided } from './guided.mjs';
import { normalize, priority } from './evidence.mjs';

const properties = {
  hypothesis: {
    type: 'string',
    description: 'A plausible explanation tied to the facts, with uncertainty.',
  },
  alternative: {
    type: 'string',
    description: 'A competing explanation that still fits the evidence.',
  },
  discriminator: {
    type: 'string',
    description: 'One read-only comparison and what its two outcomes would mean.',
  },
};
const schema = {
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
};

const instruction = `You help an on-call SRE interpret sanitized categorical evidence. The operator retains all decisions.
Write in the requested language (vi = Vietnamese, en = English). Under 45 words per field.
State denotes the last notice. Rule is current alert state, distinct from a notification.
Sample refers to the original measurement. Single is just one positive point. Ambiguous means multiple matching series. Neither confirms sustained health.
Independent denotes a separate check of this service. Impact describes real user transactions.
Unknown means no evidence. Detail is a reported clue, not a proven cause. Use only supplied facts.
HostDown concerns an exporter scrape. A probe failure concerns only its tested path. Missing telemetry is not recovery.
A resolved notification is not proof of service health. A process exit alone cannot prove a host OOM.
Write two different plausible causes in complete sentences. Explain how to compare two observations and which result would favor each cause. Do not repeat these instructions, use placeholders or return bare metric labels. Respect the supplied triage priority.
Never advise actions that change state, invoke tools or claim a check was performed. No commands, links, credentials, percentages, invented names, approvals, closure or severity decisions. Return only the requested JSON object.`;

function webuiOrigin(cfg) {
  let url;
  try {
    url = new URL(cfg.webuiOrigin);
  } catch {
    throw Error('Set TLAB_WEBUI_ORIGIN');
  }
  const privateIP =
    isIPv4(url.hostname) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname);
  const lab = cfg.allowHttpLab === true && privateIP && url.protocol === 'http:';
  if (url.origin !== cfg.webuiOrigin || (url.protocol !== 'https:' && !lab))
    throw Error('Use an HTTPS origin without a path or credentials');
  if (typeof cfg.webuiKey !== 'string' || !/^[!-~]{1,4096}$/.test(cfg.webuiKey))
    throw Error('Set TLAB_WEBUI_KEY');
  return url.origin;
}

export function providerOf(cfg) {
  const provider = cfg.provider || (cfg.aiKey ? 'openrouter' : 'off');
  if (!['off', 'openrouter', 'ollama', 'openwebui'].includes(provider))
    throw Error('Unknown AI provider');
  if (provider === 'off') return provider;
  if (cfg.compact && provider === 'openrouter') throw Error('Guided mode requires Ollama');
  if (typeof cfg.model !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,149}$/.test(cfg.model))
    throw Error('Set TLAB_MODEL');
  if (provider === 'openrouter' && !cfg.aiKey) throw Error('Set TLAB_AI_KEY');
  if (provider === 'openwebui') webuiOrigin(cfg);
  if (provider !== 'openrouter' && /cloud/i.test(cfg.model))
    throw Error('Use a local Ollama model');
  return provider;
}

function validate(text) {
  if (typeof text !== 'string' || text.length > 4000) throw Error('Malformed advice');
  const parsed = JSON.parse(text);
  if (!parsed || Object.keys(parsed).length !== schema.required.length)
    throw Error('Unexpected fields');
  const result = {};
  const seen = new Set();
  for (const key of schema.required) {
    const value = parsed[key];
    // Defense in depth only. Render as untrusted plain text and never pass to an executor.
    if (
      typeof value !== 'string' ||
      !value.trim() ||
      value.length > 600 ||
      /[<>`\u0000-\u001f\u202a-\u202e\u2066-\u2069]|https?:|\b(?:sudo|curl|wget|reboot|restart|shut ?down|delete|approve|password|api[_ -]?key|bearer)\b|khởi động lại|phê duyệt|mật khẩu|xóa /iu.test(
        value,
      )
    )
      throw Error('Invalid advice');
    // Small models sometimes satisfy the JSON schema by echoing a label or
    // filling all fields with the same phrase. Keep the rules-only assessment.
    const words =
      value
        .normalize('NFKC')
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) || [];
    const phrase = words.join(' ');
    if (
      new Set(words).size < (key === 'discriminator' ? 4 : 2) ||
      seen.has(phrase) ||
      /…|\.{3}|\b(?:placeholder|todo)\b/iu.test(value) ||
      instruction.toLowerCase().includes(value.trim().toLowerCase())
    )
      throw Error('Insufficient advice');
    seen.add(phrase);
    result[key] = value.trim();
  }
  return result;
}

async function readResponse(res) {
  if (!res.ok || !res.body) throw Error('Provider unavailable');
  const parts = [];
  let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.byteLength;
    if (bytes > 65536) throw Error('Oversize response');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

export function advisor(cfg, send = fetch) {
  const provider = providerOf(cfg);
  const local = provider === 'ollama' || provider === 'openwebui';
  const gateway = provider === 'openwebui' ? webuiOrigin(cfg) : null;
  const gatewayKey = gateway && cfg.webuiKey;
  let pending = 0;
  let times = [];
  return async (raw) => {
    const evidence = normalize(raw);
    if (provider === 'off') return undefined;
    const now = Date.now();
    times = times.filter((t) => now - t < 60000);
    if (pending >= 2 || times.length >= 6) throw Error('Advisory busy');
    times.push(now);
    pending++;
    try {
      const guide = cfg.compact ? guided(evidence) : null;
      const messages = [
        { role: 'system', content: guide?.prompt ?? instruction },
        { role: 'user', content: JSON.stringify({ ...evidence, priority: priority(evidence) }) },
      ];
      const body = { model: cfg.model, messages, stream: false };
      const headers = { 'Content-Type': 'application/json' };
      if (local) {
        if (gateway) headers.Authorization = 'Bearer ' + gatewayKey;
        body.format = guide?.schema ?? schema;
        body.options = { temperature: 0, num_predict: guide ? 48 : 500 };
      } else {
        headers.Authorization = 'Bearer ' + cfg.aiKey;
        body.max_tokens = 500;
        body.provider = { require_parameters: true, zdr: true };
        body.response_format = {
          type: 'json_schema',
          json_schema: { name: 'triage', strict: true, schema },
        };
      }
      const url = local
        ? gateway
          ? gateway + '/ollama/api/chat'
          : 'http://127.0.0.1:11434/api/chat'
        : 'https://openrouter.ai/api/v1/chat/completions';
      const res = await send(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(cfg.timeoutMs || 25000),
      });
      const data = await readResponse(res);
      if (local && (data.done !== true || data.done_reason === 'length')) throw Error('Incomplete');
      if (!local && data.choices?.[0]?.finish_reason !== 'stop') throw Error('Incomplete');
      if (guide) return guide.read(data.message?.content);
      return validate(local ? data.message?.content : data.choices[0].message?.content);
    } finally {
      pending--;
    }
  };
}
