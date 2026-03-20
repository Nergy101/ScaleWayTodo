import { Pool } from 'pg'

let _pool: Pool | null = null

export function getPool(): Pool {
  if (!_pool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL environment variable is not set')
    _pool = new Pool({ connectionString })
  }
  return _pool
}

export async function closePool(): Promise<void> {
  if (_pool) {
    const p = _pool
    _pool = null
    await p.end()
  }
}
