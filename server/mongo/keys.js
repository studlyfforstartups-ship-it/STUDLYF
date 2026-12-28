export const SINGLE_KEY_TABLES = new Set([
  'founder_profiles', 'investor_profiles', 'institution_profiles',
]);

export const COMPOSITE_KEY_TABLES = {
  saved_grants: ['user_id', 'grant_id'],
  shortlist_items: ['shortlist_id', 'startup_id'],
  founder_journey_progress: ['user_id', 'stage_key', 'step_key'],
};

export function primaryKeyField(table) {
  if (COMPOSITE_KEY_TABLES[table]) return COMPOSITE_KEY_TABLES[table][0];
  return SINGLE_KEY_TABLES.has(table) ? 'user_id' : 'id';
}
