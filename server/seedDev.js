/**
 * Development seed utility — DISABLED.
 *
 * STUDLYF no longer ships fake accounts or fake business records. Real users
 * are created through Google OAuth / registration, and real grants, opportunities
 * and site content are created through the Admin Portal. The landing page keeps
 * its own frontend-only visual demo data in src/data/startupMapDemoData.js; that
 * data is never persisted to MongoDB.
 *
 * This export remains so legacy imports do not break, but it intentionally
 * refuses to create any records.
 */
export function runDevSeed() {
  throw new Error(
    'seedDev is disabled: fake accounts and demo records are no longer seeded. ' +
      'Use Google sign-in / registration and the Admin Portal instead.'
  );
}

export default runDevSeed;
