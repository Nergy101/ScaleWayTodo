import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import supertest from 'supertest'
import { app } from '../api/index'
import { getPool, closePool } from '../api/db'
import { runMigrations } from '../api/migrate'

const request = supertest(app.server)

beforeAll(async () => {
  await runMigrations()
  await app.ready()
})

beforeEach(async () => {
  await getPool().query('TRUNCATE todos CASCADE')
})

afterAll(async () => {
  await app.close()
  await closePool()
})

describe('GET /todos', () => {
  it('returns an empty list when there are no todos', async () => {
    const res = await request.get('/todos')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ todos: [] })
  })

  it('returns all todos after creation', async () => {
    await request.post('/todos').send({ title: 'First' })
    await request.post('/todos').send({ title: 'Second' })
    const res = await request.get('/todos')
    expect(res.status).toBe(200)
    expect(res.body.todos).toHaveLength(2)
    expect(res.body.todos[0].title).toBe('First')
    expect(res.body.todos[1].title).toBe('Second')
  })
})

describe('POST /todos', () => {
  it('creates a todo and returns 201 with the new todo', async () => {
    const res = await request.post('/todos').send({ title: 'Buy groceries' })
    expect(res.status).toBe(201)
    expect(res.body.todo).toMatchObject({
      title: 'Buy groceries',
      completed: false,
    })
    expect(typeof res.body.todo.id).toBe('string')
    expect(res.body.todo.id).toBeTruthy()
  })

  it('returns 400 when title is missing', async () => {
    const res = await request.post('/todos').send({})
    expect(res.status).toBe(400)
  })

  it('returns 400 when title is empty string', async () => {
    const res = await request.post('/todos').send({ title: '' })
    expect(res.status).toBe(400)
  })

  it('returns 400 when title is not a string', async () => {
    const res = await request.post('/todos').send({ title: 123 })
    expect(res.status).toBe(400)
  })

  it('creates a todo with dueDate and returns it in the response', async () => {
    const dueDate = '2026-04-20T10:00:00Z'
    const res = await request.post('/todos').send({ title: 'Buy groceries', dueDate })
    expect(res.status).toBe(201)
    expect(res.body.todo).toMatchObject({
      title: 'Buy groceries',
      completed: false,
    })
    expect(res.body.todo.dueDate).toBe(new Date(dueDate).toISOString())
    expect(typeof res.body.todo.id).toBe('string')
    expect(res.body.todo.id).toBeTruthy()
  })

  it('creates a todo without dueDate and it is undefined in response', async () => {
    const res = await request.post('/todos').send({ title: 'Task without deadline' })
    expect(res.status).toBe(201)
    expect(res.body.todo).toMatchObject({
      title: 'Task without deadline',
      completed: false,
    })
    expect(res.body.todo.dueDate).toBeUndefined()
  })
})

describe('GET /todos/:id', () => {
  it('returns a todo by id', async () => {
    const createRes = await request.post('/todos').send({ title: 'Find me' })
    const id: string = createRes.body.todo.id as string
    const res = await request.get(`/todos/${id}`)
    expect(res.status).toBe(200)
    expect(res.body.todo.id).toBe(id)
    expect(res.body.todo.title).toBe('Find me')
  })

  it('returns 404 for a non-existent id', async () => {
    const res = await request.get('/todos/00000000-0000-0000-0000-000000000000')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Todo not found' })
  })

  it('returns 404 for an invalid id format', async () => {
    const res = await request.get('/todos/nonexistent-id-000')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Todo not found' })
  })
})

describe('PATCH /todos/:id', () => {
  it('toggles completed to true', async () => {
    const createRes = await request.post('/todos').send({ title: 'Toggle me' })
    const id: string = createRes.body.todo.id as string

    const res = await request.patch(`/todos/${id}`).send({ completed: true })
    expect(res.status).toBe(200)
    expect(res.body.todo.completed).toBe(true)
    expect(res.body.todo.id).toBe(id)
  })

  it('updates the title', async () => {
    const createRes = await request.post('/todos').send({ title: 'Old title' })
    const id: string = createRes.body.todo.id as string

    const res = await request.patch(`/todos/${id}`).send({ title: 'New title' })
    expect(res.status).toBe(200)
    expect(res.body.todo.title).toBe('New title')
  })

  it('returns 404 for a non-existent id', async () => {
    const res = await request
      .patch('/todos/00000000-0000-0000-0000-000000000000')
      .send({ completed: true })
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Todo not found' })
  })

  it('updates the dueDate', async () => {
    const createRes = await request.post('/todos').send({ title: 'Task with deadline' })
    const id: string = createRes.body.todo.id as string
    const newDueDate = '2026-05-15T14:30:00Z'

    const res = await request.patch(`/todos/${id}`).send({ dueDate: newDueDate })
    expect(res.status).toBe(200)
    expect(res.body.todo.dueDate).toBe(new Date(newDueDate).toISOString())
    expect(res.body.todo.id).toBe(id)
  })

  it('updates dueDate and title together', async () => {
    const createRes = await request.post('/todos').send({ title: 'Original title' })
    const id: string = createRes.body.todo.id as string
    const newDueDate = '2026-06-20T09:00:00Z'

    const res = await request.patch(`/todos/${id}`).send({ title: 'Updated title', dueDate: newDueDate })
    expect(res.status).toBe(200)
    expect(res.body.todo.title).toBe('Updated title')
    expect(res.body.todo.dueDate).toBe(new Date(newDueDate).toISOString())
    expect(res.body.todo.id).toBe(id)
  })
})

describe('DELETE /todos/:id', () => {
  it('deletes a todo and returns 204', async () => {
    const createRes = await request.post('/todos').send({ title: 'Delete me' })
    const id: string = createRes.body.todo.id as string

    const deleteRes = await request.delete(`/todos/${id}`)
    expect(deleteRes.status).toBe(204)

    const getRes = await request.get(`/todos/${id}`)
    expect(getRes.status).toBe(404)
  })

  it('returns 404 for a non-existent id', async () => {
    const res = await request.delete('/todos/00000000-0000-0000-0000-000000000000')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Todo not found' })
  })
})

describe('GET /health', () => {
  it('returns ok with uptime', async () => {
    const res = await request.get('/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(typeof res.body.uptime).toBe('number')
  })
})

describe('GET /ready', () => {
  it('returns ok when DB is reachable', async () => {
    const res = await request.get('/ready')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
})
