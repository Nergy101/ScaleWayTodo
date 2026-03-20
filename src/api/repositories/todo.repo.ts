import { getPool } from '../db'
import type { Todo, CreateTodoInput, UpdateTodoInput } from '../types/todo'

interface TodoRow {
  id: string
  title: string
  completed: boolean
  due_date: Date | null
  created_at: Date
  updated_at: Date
}

function mapRow(row: TodoRow): Todo {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    ...(row.due_date != null ? { dueDate: row.due_date.toISOString() } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function isPgInvalidUuid(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === '22P02'
  )
}

export async function findAll(): Promise<Todo[]> {
  const result = await getPool().query<TodoRow>(
    'SELECT * FROM todos ORDER BY created_at ASC'
  )
  return result.rows.map(mapRow)
}

export async function findById(id: string): Promise<Todo | undefined> {
  try {
    const result = await getPool().query<TodoRow>(
      'SELECT * FROM todos WHERE id = $1',
      [id]
    )
    return result.rows[0] ? mapRow(result.rows[0]) : undefined
  } catch (err) {
    if (isPgInvalidUuid(err)) return undefined
    throw err
  }
}

export async function create(input: CreateTodoInput): Promise<Todo> {
  const result = await getPool().query<TodoRow>(
    'INSERT INTO todos (title, due_date) VALUES ($1, $2) RETURNING *',
    [input.title, input.dueDate ?? null]
  )
  return mapRow(result.rows[0])
}

export async function update(id: string, input: UpdateTodoInput): Promise<Todo | undefined> {
  try {
    const sets: string[] = ['updated_at = now()']
    const values: unknown[] = []
    let idx = 1

    if (input.title !== undefined) {
      sets.push(`title = $${idx++}`)
      values.push(input.title)
    }
    if (input.completed !== undefined) {
      sets.push(`completed = $${idx++}`)
      values.push(input.completed)
    }
    if (input.dueDate !== undefined) {
      sets.push(`due_date = $${idx++}`)
      values.push(input.dueDate)
    }

    values.push(id)
    const result = await getPool().query<TodoRow>(
      `UPDATE todos SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    )
    return result.rows[0] ? mapRow(result.rows[0]) : undefined
  } catch (err) {
    if (isPgInvalidUuid(err)) return undefined
    throw err
  }
}

export async function remove(id: string): Promise<boolean> {
  try {
    const result = await getPool().query(
      'DELETE FROM todos WHERE id = $1',
      [id]
    )
    return (result.rowCount ?? 0) > 0
  } catch (err) {
    if (isPgInvalidUuid(err)) return false
    throw err
  }
}
