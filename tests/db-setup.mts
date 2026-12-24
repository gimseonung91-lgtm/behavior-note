import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/** Supabase 의 역할·auth 스키마를 흉내 낸 뒤 실제 마이그레이션 파일을 그대로 실행한다. */
export async function createDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  await db.exec(readFileSync(new URL("../supabase/migrations/0001_init.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/0002_contextual_strategy_recommendations.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/0003_needs_and_inferred_fields.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/0004_co_disabilities.sql", import.meta.url), "utf8"));
  return db;
}
