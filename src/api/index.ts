import Fastify from 'fastify'
import cors from '@fastify/cors'
import { todosRoutes } from './routes/todos'
import { getPool } from './db'
import { runMigrations } from './migrate'

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  },
  ajv: {
    customOptions: {
      coerceTypes: false,
    },
  },
})

function buildApp(): typeof app {
  void app.register(cors, { origin: true })
  void app.register(todosRoutes)

  app.get('/health', async (_req, reply) => {
    return reply.status(200).send({ status: 'ok', uptime: process.uptime() })
  })

  app.get('/ready', async (_req, reply) => {
    try {
      await getPool().query('SELECT 1')
      return reply.status(200).send({ status: 'ok' })
    } catch {
      return reply.status(503).send({ status: 'unavailable' })
    }
  })

  return app
}

const builtApp = buildApp()

export { builtApp as app }

// Only listen when run directly
if (require.main === module) {
  const port = parseInt(process.env['PORT'] ?? '3001', 10)
  builtApp.listen({ port, host: '0.0.0.0' }, (err) => {
    if (err) {
      builtApp.log.error(err)
      process.exit(1)
    }
    // Run migrations after the server is already listening so the container
    // stays alive (and /health returns 200) even if DATABASE_URL is not yet
    // configured. /ready will return 503 until the DB is reachable.
    runMigrations()
      .then(() => builtApp.log.info('Migrations applied successfully'))
      .catch((migErr: unknown) => {
        builtApp.log.warn({ err: migErr }, 'Migrations skipped — DATABASE_URL may not be configured yet')
      })
  })
}
