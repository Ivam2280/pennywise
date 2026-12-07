import { neon } from '@neondatabase/serverless'
import { emptyData, withDefaultCategories } from '../src/model.js'

export function database(connectionString) {
  return neon(connectionString)
}

export async function setup(sql) {
  await sql`CREATE TABLE IF NOT EXISTS pennywise_ledgers (
    owner_id text PRIMARY KEY,
    revision integer NOT NULL CHECK (revision > 0),
    payload jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`
}

export async function readLedger(sql, uid) {
  const [record] = await sql`
    SELECT revision, payload AS data FROM pennywise_ledgers WHERE owner_id = ${uid}
  `
  return record ? { revision: record.revision, data: withDefaultCategories(record.data) } : { revision: 0, data: emptyData() }
}

export async function writeLedger(sql, uid, revision, data) {
  const payload = JSON.stringify(data)
  const [record] = revision === 0
    ? await sql`INSERT INTO pennywise_ledgers (owner_id, revision, payload)
        VALUES (${uid}, 1, ${payload}::jsonb)
        ON CONFLICT (owner_id) DO NOTHING RETURNING revision`
    : await sql`UPDATE pennywise_ledgers
        SET revision = revision + 1, payload = ${payload}::jsonb, updated_at = now()
        WHERE owner_id = ${uid} AND revision = ${revision} RETURNING revision`
  return record ?? null
}
