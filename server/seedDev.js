import { pathToFileURL } from 'node:url';
import { initSchema, seedPublicReferenceData } from './db.js';
import { seedAdminAccount } from './seedAdmin.js';

/**
 * Local-only initialization of canonical admin + verified public reference data.
 *
 * Intentionally creates NO fake/demo founders, investors, mentors, experts,
 * startups, or portfolios. Real user profiles are created only through normal
 * registration. Production execution is refused.
 */
export async function runDevSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('PRODUCTION_CONFIG_ERROR: seed:dev is disabled in production.');
  }
  await initSchema();
  await seedPublicReferenceData();
  const adminId = await seedAdminAccount();
  console.log('Local seed verified (canonical admin + public reference data only). Admin id:', adminId);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await runDevSeed();
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
