import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import * as store from '../store'
import type { CreateTodoInput, UpdateTodoInput } from '../types/todo'

const createBodySchema = {
  type: 'object',
  required: ['title'],
  properties: {
    title: { type: 'string', minLength: 1 },
  },
  additionalProperties: false,
} as const

const updateBodySchema = {
  type: 'object',
  properties: {
    title: { type: 'string', minLength: 1 },
    completed: { type: 'boolean' },
  },
  additionalProperties: false,
} as const

export async function todosRoutes(app: FastifyInstance): Promise<void> {
  // GET /todos
  app.get('/todos', async (_req: FastifyRequest, reply: FastifyReply) => {
    const todos = store.findAll()
    return reply.status(200).send({ todos })
  })

  // POST /todos
  app.post(
    '/todos',
    { schema: { body: createBodySchema } },
    async (
      req: FastifyRequest<{ Body: CreateTodoInput }>,
      reply: FastifyReply
    ) => {
      const todo = store.create(req.body)
      return reply.status(201).send({ todo })
    }
  )

  // GET /todos/:id
  app.get(
    '/todos/:id',
    async (
      req: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const todo = store.findById(req.params.id)
      if (!todo) {
        return reply.status(404).send({ error: 'Todo not found' })
      }
      return reply.status(200).send({ todo })
    }
  )

  // PATCH /todos/:id
  app.patch(
    '/todos/:id',
    { schema: { body: updateBodySchema } },
    async (
      req: FastifyRequest<{ Params: { id: string }; Body: UpdateTodoInput }>,
      reply: FastifyReply
    ) => {
      const updated = store.update(req.params.id, req.body)
      if (!updated) {
        return reply.status(404).send({ error: 'Todo not found' })
      }
      return reply.status(200).send({ todo: updated })
    }
  )

  // DELETE /todos/:id
  app.delete(
    '/todos/:id',
    async (
      req: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const deleted = store.remove(req.params.id)
      if (!deleted) {
        return reply.status(404).send({ error: 'Todo not found' })
      }
      return reply.status(204).send()
    }
  )
}
