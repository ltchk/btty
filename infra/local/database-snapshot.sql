-- Aggregate fingerprints only. Never return individual rows or credentials.
CREATE FUNCTION pg_temp.btty_snapshot() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE t record; n bigint; h text; result jsonb := '{}'::jsonb;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
    ORDER BY tablename
  LOOP
    EXECUTE format(
      'SELECT count(*), md5(coalesce(string_agg(row_hash, '''' ORDER BY row_hash), '''')) FROM (SELECT md5(row_to_json(r)::text) AS row_hash FROM public.%I r) s',
      t.tablename) INTO n, h;
    result := result || jsonb_build_object(t.tablename, jsonb_build_object('rows', n, 'hash', h));
  END LOOP;
  RETURN result;
END $$;
SELECT pg_temp.btty_snapshot();
