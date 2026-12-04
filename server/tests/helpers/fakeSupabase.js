/**
 * A small in-memory stand-in for the Supabase client, for tests without a network.
 * Supports the calls the Supabase adapters make: from().select/insert/update/upsert/delete,
 * eq, not('id', 'in', '(a,b)'), order, single, maybeSingle, and select('*, scenes(*)').
 */
export function createFakeSupabase(tables = {}) {
  const db = { families: [], stories: [], scenes: [], ...structuredClone(tables) };
  const calls = [];

  function query(table) {
    const state = { table, action: 'select', filters: [], payload: null, options: {}, single: false, maybe: false, embed: false };
    const matches = (row) => state.filters.every((f) => f(row));

    const run = () => {
      calls.push({ table, action: state.action, payload: state.payload });
      const rows = (db[table] ??= []);
      if (state.action === 'insert') {
        const added = [].concat(state.payload).map((r) => ({ ...r }));
        rows.push(...added);
        return finish(added);
      }
      if (state.action === 'upsert') {
        for (const r of [].concat(state.payload)) {
          const at = rows.findIndex((x) => x.id === r.id);
          if (at < 0) rows.push({ ...r });
          else if (!state.options.ignoreDuplicates) rows[at] = { ...rows[at], ...r };
        }
        return { data: null, error: null };
      }
      if (state.action === 'update') {
        rows.forEach((r, i) => { if (matches(r)) rows[i] = { ...r, ...state.payload }; });
        return { data: null, error: null };
      }
      if (state.action === 'delete') {
        db[table] = rows.filter((r) => !matches(r));
        return { data: null, error: null };
      }
      let found = rows.filter(matches).map((r) => ({ ...r }));
      if (state.embed) found = found.map((r) => ({ ...r, scenes: db.scenes.filter((s) => s.story_id === r.id).map((s) => ({ ...s })) }));
      return finish(found);
    };
    const finish = (found) => {
      if (state.single) return found.length === 1 ? { data: found[0], error: null } : { data: null, error: { message: 'not one row' } };
      if (state.maybe) return { data: found[0] ?? null, error: null };
      return { data: found, error: null };
    };

    const builder = {
      select(columns = '*') { if (state.action === 'select') state.embed = columns.includes('scenes('); return builder; },
      insert(payload) { state.action = 'insert'; state.payload = payload; return builder; },
      update(payload) { state.action = 'update'; state.payload = payload; return builder; },
      upsert(payload, options = {}) { state.action = 'upsert'; state.payload = payload; state.options = options; return builder; },
      delete() { state.action = 'delete'; return builder; },
      eq(column, value) { state.filters.push((r) => r[column] === value); return builder; },
      not(column, op, list) {
        const values = String(list).replace(/^\(|\)$/g, '').split(',');
        state.filters.push((r) => !values.includes(r[column]));
        return builder;
      },
      order() { return builder; },
      single() { state.single = true; return builder; },
      maybeSingle() { state.maybe = true; return builder; },
      then(resolve, reject) { return Promise.resolve().then(run).then(resolve, reject); },
    };
    return builder;
  }

  return { from: (table) => query(table), db, calls };
}
