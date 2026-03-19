import Fastify from 'fastify'
import cors from '@fastify/cors'
import { todosRoutes } from './routes/todos'

const app = Fastify({
  logger: true,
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
    return reply.status(200).send({ status: 'ok' })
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
  })
}
