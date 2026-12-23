import http from 'node:http';
import { seedAdminAccount } from './seedAdmin.js';

/**
 * Test harness for the isolated MongoDB Atlas persistence test.
 * Boots an admin account only inside the isolated test database.
 */
if (process.env.STUDLYF_ATLAS_TEST_ADMIN && process.env.STUDLYF_ATLAS_TEST_PASSWORD) {
  process.env.STUDLYF_ADMIN_USERNAME = process.env.STUDLYF_ATLAS_TEST_ADMIN;
  process.env.STUDLYF_ADMIN_PASSWORD = process.env.STUDLYF_ATLAS_TEST_PASSWORD;
  await seedAdminAccount();
}

const { app } = await import('./index.js');
const server = http.createServer(app);
server.listen(0, '127.0.0.1', () => {
  process.stdout.write(`READY:${server.address().port}\n`);
});
