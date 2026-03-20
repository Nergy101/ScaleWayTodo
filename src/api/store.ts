import { randomUUID } from 'crypto'
import type { Todo, CreateTodoInput, UpdateTodoInput } from './types/todo.js'

const store = new Map<string, Todo>()

export function findAll(): Todo[] {
  return Array.from(store.values()).sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  )
}

export function findById(id: string): Todo | undefined {
  return store.get(id)
}

export function create(input: CreateTodoInput): Todo {
  const now = new Date()
  const todo: Todo = {
    id: randomUUID(),
    title: input.title,
    completed: false,
    ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
    createdAt: now,
    updatedAt: now,
  }
  store.set(todo.id, todo)
  return todo
}

export function update(id: string, input: UpdateTodoInput): Todo | undefined {
  const existing = store.get(id)
  if (!existing) return undefined
  const updated: Todo = {
    ...existing,
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.completed !== undefined ? { completed: input.completed } : {}),
    ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
    updatedAt: new Date(),
  }
  store.set(id, updated)
  return updated
}

export function remove(id: string): boolean {
  return store.delete(id)
}

/** Clear store — used in tests */
export function clear(): void {
  store.clear()
}
