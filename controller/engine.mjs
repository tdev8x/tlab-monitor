import { verificationPolicy } from './recovery.mjs';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { normalize, fields } from './evidence.mjs';
import { webhookBrief } from './brief.mjs';

export class Invalid extends Error {}
export function check(condition) {
  if (!condition) throw new Invalid('Invalid input or policy');
}
const label = (v) => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,98}$/.test(v);
const problems = fields.issue;
const canRecover = ['HttpServiceDown', 'TcpServiceDown', 'HostDown', 'ContainerDown'];

export function validatePolicy(map) {
  check(map && typeof map === 'object' && !Array.isArray(map));
  const resources = new Set();
  for (const [target, a] of Object.entries(map)) {
    check(label(target) && a && ['docker', 'lxc', 'qemu'].includes(a.type));
    check(
      Array.isArray(a.alerts) && a.alerts.length && a.alerts.every((x) => canRecover.includes(x)),
    );
    try {
      verificationPolicy(a);
    } catch {
      throw new Invalid();
    }
    check(a.auto === undefined || typeof a.auto === 'boolean');
    if (a.type === 'docker') check(label(a.name));
    else
      check(
        !a.alerts.includes('ContainerDown') &&
          label(a.node) &&
          Number.isSafeInteger(a.vmid) &&
          a.vmid >= 100,
      );
    // Audit claims are keyed by target. Keep one target per resource, even
    // across a guest migration within the single configured Proxmox cluster.
    const identity = a.type === 'docker' ? 'docker:' + a.name : 'guest:' + a.vmid;
    check(!resources.has(identity));
    resources.add(identity);
  }
  return map;
}

function planFor(cfg, target, issue) {
  const a = Object.hasOwn(cfg.targets, target) && cfg.targets[target];
  if (!a || !a.alerts.includes(issue)) return null;
  const common = {
    target,
    issue,
    type: a.type,
    verification: verificationPolicy(a),
    mode: cfg.live ? 'live' : 'simulate',
  };
  if (a.type === 'docker') return { ...common, name: a.name, action: 'restart' };
  if (!cfg.pveOrigin) return null;
  return { ...common, node: a.node, vmid: a.vmid, origin: cfg.pveOrigin, action: 'start' };
}

const small = (row) => ({
  id: row.execution_id,
  target: row.target,
  issue: row.reason,
  action: row.action,
  status: row.result,
  mode: row.approved_plan?.mode || 'observe',
});

export function engine(db, cfg, io) {
  validatePolicy(cfg.targets);
  const first = async (sql, args) => (await db.query(sql, args)).rows[0];
  async function notify(data) {
    try {
      await io.notify(data);
    } catch {
      console.warn('Notification failed');
    }
  }

  async function decide(body, automatic = false) {
    check(body && Object.keys(body).length === 2 && ['approve', 'reject'].includes(body.decision));
    check(typeof body.id === 'string' && /^[0-9a-f-]{36}$/.test(body.id));
    const approve = body.decision === 'approve';
    const row = await first(
      `UPDATE tlab_audit
      SET decision=$2, result=$3, decided_at=NOW()
      WHERE execution_id=$1 AND approved_plan IS NOT NULL AND decision IS NULL
        AND result='pending' AND proposed_at > NOW()-INTERVAL '10 minutes'
      RETURNING *`,
      [body.id, automatic ? 'auto' : body.decision, approve ? 'running' : 'cancelled'],
    );
    if (!row) return { status: 'unavailable' };
    if (!approve) {
      await notify(small(row));
      return small(row);
    }
    const plan = planFor(cfg, row.target, row.reason);
    const finish = async () => {
      let status = 'policy_changed';
      if (plan && isDeepStrictEqual(plan, row.approved_plan)) {
        status = 'simulated';
        if (cfg.live) {
          status = 'failed';
          try {
            const result = await io.execute(plan);
            if (
              ['runtime_ready', 'signal_recovered', 'precheck_failed', 'unconfirmed'].includes(
                result,
              )
            )
              status = result;
            if (
              result === 'verified' &&
              plan.verification.serviceSli &&
              plan.issue !== 'ContainerDown'
            )
              status = 'verified';
          } catch {
            console.warn('Execution or verification failed', row.execution_id);
          }
        }
      }
      await db.query(
        `WITH saved AS (
      UPDATE tlab_audit SET result=$2 WHERE execution_id=$1 AND result='running'
        AND approved_plan IS NOT NULL RETURNING *
      ) INSERT INTO tlab_memory (container,issue_type,solution,outcome,confidence,verified_plan)
        SELECT target,reason,action,'SUCCESS',0.95,approved_plan FROM saved
        WHERE result='verified'`,
        [body.id, status],
      );
      const out = small({ ...row, result: status });
      await notify(out);
      return out;
    };
    if (cfg.live && cfg.background) {
      // The claim is durable before responding. Never retry a crashed worker automatically.
      void finish().catch(() => console.error('Reconcile running action', row.execution_id));
      return small(row);
    }
    return finish();
  }

  async function propose(input, fromAlert = false) {
    const { target, issue } = input;
    check(label(target) && problems.includes(issue));
    let evidence;
    try {
      evidence = normalize({
        ...(fromAlert ? {} : input.evidence),
        issue,
        state: fromAlert ? 'firing' : 'unknown',
      });
    } catch {
      throw new Invalid();
    }
    const plan = planFor(cfg, target, issue);
    const id = randomUUID();
    // Serialize proposals for one target. Persist before notifying or acting.
    const tx = await db.connect();
    let result,
      known = false;
    try {
      await tx.query('BEGIN');
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [target]);
      const recent = await tx.query(
        `SELECT 1 FROM tlab_audit WHERE target=$1
        AND approved_plan IS NOT NULL AND
        (result='running' OR (result NOT IN ('blocked','cancelled') AND
         GREATEST(proposed_at,decided_at) > NOW()-INTERVAL '10 minutes')) LIMIT 1`,
        [target],
      );
      if (plan) {
        const match = await tx.query(
          `SELECT 1 FROM tlab_memory
          WHERE container=$1 AND issue_type=$2 AND verified_plan=$3::jsonb
            AND outcome='SUCCESS' AND confidence>=0.9 AND (
              SELECT result FROM tlab_audit WHERE target=$1 AND approved_plan=$3::jsonb
                AND decision IS NOT NULL ORDER BY id DESC LIMIT 1
            )='verified' LIMIT 1`,
          [target, issue, JSON.stringify(plan)],
        );
        known = match.rows.length > 0;
      }
      result = !plan ? 'observe' : recent.rows.length ? 'blocked' : 'pending';
      await tx.query(
        `INSERT INTO tlab_audit
        (execution_id,action,target,reason,result,approved_plan)
        VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        [id, plan?.action || 'inspect', target, issue, result, plan ? JSON.stringify(plan) : null],
      );
      await tx.query('COMMIT');
    } catch (error) {
      await tx.query('ROLLBACK');
      throw error;
    } finally {
      tx.release();
    }

    if (
      result === 'pending' &&
      fromAlert &&
      cfg.live &&
      known &&
      issue !== 'ContainerDown' &&
      cfg.targets[target].auto === true
    ) {
      return decide({ id, decision: 'approve' }, true);
    }
    const out = {
      id,
      target,
      issue,
      action: plan?.action || 'inspect',
      mode: plan?.mode || 'observe',
      status: result,
      known,
    };
    if (!known && result === 'pending') {
      // Neither raw labels nor model text may influence a recovery plan.
      try {
        out.advice = await io.advise(evidence);
      } catch {
        out.adviceUnavailable = true;
        console.warn('Advisory unavailable');
      }
    }
    await notify(out);
    return out;
  }

  return async (route, data) => {
    check(data && typeof data === 'object' && !Array.isArray(data));
    if (route === 'decision') return decide(data);
    if (route === 'propose') return propose(data);
    if (route === 'alerts') {
      check(Array.isArray(data.alerts) && data.alerts.length <= 100);
      const results = [];
      for (const a of data.alerts) {
        if (a?.status !== 'firing') continue;
        const target = a.labels?.container;
        const issue = a.labels?.alertname;
        if (!label(target) || !problems.includes(issue)) {
          results.push({ status: 'unmapped' });
          continue;
        }
        results.push(await propose({ target, issue }, true));
      }
      return { results, brief: webhookBrief(data.alerts) };
    }
    if (route === 'metrics') {
      check(data.metrics && typeof data.metrics === 'object' && !Array.isArray(data.metrics));
      const entries = Object.entries(data.metrics);
      check(entries.length > 0 && entries.length <= 500);
      const clean = entries.map(([container, v]) => {
        check(label(container) && v && Number.isFinite(v.cpu) && Number.isFinite(v.memory));
        return { container, cpu: v.cpu, memory: v.memory };
      });
      await db.query(
        `INSERT INTO tlab_events (container,cpu,memory)
        SELECT container,cpu,memory FROM jsonb_to_recordset($1::jsonb)
        AS m(container text,cpu float8,memory float8)`,
        [JSON.stringify(clean)],
      );
      return { count: clean.length };
    }
    if (route === 'history')
      return {
        history: (
          await db.query(`SELECT execution_id AS id,target,action,
        reason AS issue,decision,CASE WHEN result='pending' AND proposed_at<=NOW()-INTERVAL '10 minutes'
        THEN 'expired' ELSE result END AS result,proposed_at,decided_at,approved_plan->>'mode' AS mode
        FROM tlab_audit WHERE proposed_at>NOW()-INTERVAL '24 hours'
        ORDER BY proposed_at DESC,id DESC LIMIT 50`)
        ).rows,
      };
    if (route === 'memory') {
      check(label(data.target));
      return {
        memory: (
          await db.query(
            `SELECT container,issue_type,solution,outcome,learned_at
        FROM tlab_memory WHERE container=$1 AND verified_plan->'verification'->>'version'='2'
        ORDER BY learned_at DESC LIMIT 10`,
            [data.target],
          )
        ).rows,
      };
    }
    throw new Invalid();
  };
}
