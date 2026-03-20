import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import { getPool, closePool } from './db'

const MIGRATIONS_DIR = join(__dirname, 'migrations')

export async function runMigrations(): Promise<void> {
  const pool = getPool()

  await pool.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name       TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)

  const applied = await pool.query<{ name: string }>('SELECT name FROM _migrations ORDER BY name')
  const appliedNames = new Set(applied.rows.map(r => r.name))

  const files = (await readdir(MIGRATIONS_DIR))
    .filter(f => f.endsWith('.sql'))
    .sort()

  for (const file of files) {
    if (appliedNames.has(file)) continue
    const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8')
    await pool.query(sql)
    await pool.query('INSERT INTO _migrations (name) VALUES ($1)', [file])
    console.log(`Applied migration: ${file}`)
  }
}

if (require.main === module) {
  runMigrations()
    .then(async () => { console.log('Migrations complete'); await closePool() })
    .catch(err => { console.error('Migration failed:', err); process.exit(1) })
}
