// These are the upstream package start commands, supervised inside one local container.
module.exports = {
  apps: [
    { name: 'backend', cwd: '/app/apps/backend', script: '/usr/local/bin/node', args: '--experimental-require-module ./dist/apps/backend/src/main.js', interpreter: 'none' },
    { name: 'frontend', cwd: '/app/apps/frontend', script: '/app/node_modules/next/dist/bin/next', args: 'start -p 4200', interpreter: '/usr/local/bin/node' },
    { name: 'orchestrator', cwd: '/app/apps/orchestrator', script: '/usr/local/bin/node', args: '--experimental-require-module ./dist/apps/orchestrator/src/main.js', interpreter: 'none' },
    { name: 'nginx', script: '/usr/sbin/nginx', args: '-g "daemon off;"', interpreter: 'none' },
  ].map(app => ({ ...app, instances: 1, exec_mode: 'fork', time: true, kill_timeout: 30000 })),
};
