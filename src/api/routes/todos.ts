import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import * as store from '../store'
import type { CreateTodoInput, UpdateTodoInput } from '../types/todo'

const todoResponseProperties = {
  id: { type: 'string' },
  title: { type: 'string' },
  completed: { type: 'boolean' },
  dueDate: { type: 'string' },
  createdAt: { type: 'string' },
  updatedAt: { type: 'string' },
} as const

const createBodySchema = {
  type: 'object',
  required: ['title'],
  properties: {
    title: { type: 'string', minLength: 1 },
    dueDate: { type: 'string' },
  },
  additionalProperties: false,
} as const

const updateBodySchema = {
  type: 'object',
  properties: {
    title: { type: 'string', minLength: 1 },
    completed: { type: 'boolean' },
    dueDate: { type: 'string' },
  },
  additionalProperties: false,
} as const

const todoResponseSchema = {
  type: 'object',
  properties: todoResponseProperties,
} as const

const todoListResponseSchema = {
  type: 'object',
  properties: {
    todos: {
      type: 'array',
      items: todoResponseSchema,
    },
  },
} as const

const singleTodoResponseSchema = {
  type: 'object',
  properties: {
    todo: todoResponseSchema,
  },
} as const

export async function todosRoutes(app: FastifyInstance): Promise<void> {
  // GET /todos
  app.get(
    '/todos',
    { schema: { response: { 200: todoListResponseSchema } } },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const todos = store.findAll()
      return reply.status(200).send({ todos })
    }
  )

  // POST /todos
  app.post(
    '/todos',
    { schema: { body: createBodySchema, response: { 201: singleTodoResponseSchema } } },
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
    { schema: { response: { 200: singleTodoResponseSchema } } },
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
    { schema: { body: updateBodySchema, response: { 200: singleTodoResponseSchema } } },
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
