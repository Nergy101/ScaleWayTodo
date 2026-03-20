import { Pool } from 'pg'

let _pool: Pool | null = null

export function getPool(): Pool {
  if (!_pool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL environment variable is not set')
    // Scaleway Managed Database uses a self-signed certificate. pg v8 changed
    // sslmode=require to behave like verify-full, rejecting self-signed certs.
    // When SSL is requested we disable cert verification explicitly.
    const useSSL = connectionString.includes('ssl')
    _pool = new Pool({
      connectionString,
      ...(useSSL ? { ssl: { rejectUnauthorized: false } } : {}),
    })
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
