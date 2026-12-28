const {
  mkdirSync: mkdir,
  copyFileSync: copy,
  readFileSync: read,
  writeFileSync: write,
  readdirSync: ls,
} = require('node:fs');
const { join } = require('node:path');
const { execFileSync: exec } = require('node:child_process');
const src = join(__dirname, '..');
const yaml = require('node:module').createRequire(join(src, 'controller/package.json'))('yaml');
if (!process.env.RUNNER_TEMP || process.env.GITHUB_ACTIONS !== 'true')
  throw Error('Use a disposable GitHub runner');
const base = join(process.env.RUNNER_TEMP, 'tlab-smoke');
mkdir(base, { mode: 0o700 });
process.chdir(base);
for (const dir of ['controller', 'prometheus', 'database', 'fixture/secrets'])
  mkdir(dir, { recursive: true });
for (const name of ['setup.mjs', '.env.example']) copy(join(src, name), name);
for (const dir of ['controller', 'prometheus', 'database'])
  for (const f of ls(join(src, dir))) {
    if (/(\.sql|\.yml|\.mjs|^Dockerfile|^\.dockerignore|^package(-lock)?\.json)$/.test(f))
      copy(join(src, dir, f), join(dir, f));
  }
exec(process.execPath, ['setup.mjs']);
write(
  'targets.json',
  JSON.stringify({
    preview: { name: 'preview', alerts: ['ContainerDown'], type: 'docker', auto: false },
  }),
);
const ids = {};
const credentials = ['ingest', 'approve', 'read'].map((role, i) => {
  const id = 'testCredential0' + i;
  ids[role] = { id, name: 'TLab ' + role };
  copy('secrets/' + role, 'fixture/secrets/' + role);
  return {
    ...ids[role],
    type: 'httpHeaderAuth',
    data: { name: 'Authorization', value: 'Bearer ' + read('secrets/' + role, 'utf8').trim() },
  };
});
const flows = [1, 2, 3, 4].map((i) => {
  const flow = JSON.parse(read(join(src, 'n8n-workflows', 'OC-' + i + '.json')));
  flow.id = 'TlabLabWorkflow' + i;
  for (const node of flow.nodes) {
    const role = node.name.match(/\((ingest|read|approve)\)$/)[1];
    node.credentials = { httpHeaderAuth: ids[role] };
  }
  return flow;
});
write('fixture/credentials.json', JSON.stringify(credentials));
write('fixture/flows.json', JSON.stringify(flows));
copy(join(src, 'smoke.mjs'), 'fixture/smoke.mjs');
copy(join(src, 'tools/monitor-check.mjs'), 'fixture/monitor-check.mjs');
const data = yaml.parse(read(join(src, 'docker-compose.yml'), 'utf8'));
for (const service of Object.values(data.services)) {
  delete service.ports;
  service.restart = 'no';
}
for (const network of Object.values(data.networks)) network.internal = true;
const s = data.services;

s.controller.environment = {
  PGHOST: 'tlab-db',
  PGUSER: 'tlab_controller',
  PGDATABASE: 'tlab_db',
  TLAB_LIVE: 'false',
};
s['tlab-db'].environment = {
  POSTGRES_DB: 'tlab_db',
  POSTGRES_USER: 'tlab_user',
  POSTGRES_PASSWORD: read('.env', 'utf8').match(/^DB_PASSWORD=([a-f0-9]{64})/m)[1],
};
const n = s['tlab-engine'];
n.environment = {
  ...n.environment,
  N8N_DIAGNOSTICS_ENABLED: 'false',
  N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
  N8N_TEMPLATES_ENABLED: 'false',
  N8N_PERSONALIZATION_ENABLED: 'false',
};
n.volumes.push('./fixture:/lab:ro');
n.entrypoint = ['/bin/sh', '-ec'];
n.command = [
  'n8n import:credentials --input=/lab/credentials.json && n8n import:workflow --input=/lab/flows.json && ' +
    flows.map((f) => 'n8n publish:workflow --id=' + f.id).join(' && ') +
    ' && exec n8n start',
];
write('compose.yml', yaml.stringify(data));
console.log(
  'Prepared private simulation fixtures with four inactive source workflows, isolated Docker networks and no host ports.',
);
