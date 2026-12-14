// BTTY startup never infers a baseline or pushes a schema. Existing databases
// must first pass the explicit backup/restore/adoption procedure.
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const root = path.resolve(__dirname, '../..');
const schema = path.join(root, 'libraries/nestjs-libraries/src/database/prisma/schema.prisma');
const migrations = path.join(path.dirname(schema), 'migrations');

function cli(args) {
  const result = spawnSync(path.join(root, 'node_modules/.bin/prisma'), args,
    { cwd: root, env: process.env, stdio: 'inherit' });
  if (result.status !== 0) throw new Error('BTTY migration/schema verification failed; workers remain stopped.');
}

async function checkHistory(prisma) {
  const [present] = await prisma.$queryRaw`SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS present`;
  if (!present.present) return;
  const rows = await prisma.$queryRaw`SELECT migration_name, checksum, finished_at, rolled_back_at FROM public._prisma_migrations`;
  for (const row of rows.filter(r => !r.rolled_back_at)) {
    const file = path.join(migrations, row.migration_name, 'migration.sql');
    if (!row.finished_at || !fs.existsSync(file) || createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== row.checksum) {
      throw new Error('BTTY migration history mismatch; workers remain stopped.');
    }
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const prisma = new PrismaClient();
  try {
    await checkHistory(prisma);
    cli(['migrate', 'deploy', '--schema', schema]);
    await checkHistory(prisma);
    cli(['migrate', 'diff', '--from-schema-datasource', schema, '--to-schema-datamodel', schema, '--exit-code']);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch(() => {
  // Avoid serializing a Prisma error containing the connection URL or data.
  console.error('BTTY migration gate failed. Inspect private database diagnostics; application/worker startup is blocked.');
  process.exitCode = 1;
});
