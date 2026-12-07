import { database, setup } from './store.mjs'

try {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing')
  const sql = database(process.env.DATABASE_URL)
  await setup(sql)
  console.log('Pennywise database is ready.')
} catch (error) {
  console.error('Database setup failed:', error.code || (process.env.DATABASE_URL ? error.name : error.message))
  process.exitCode = 1
}
