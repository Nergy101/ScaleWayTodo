'use client'

import { useEffect, useState, useCallback } from 'react'
import type { Todo } from '../types/todo'
import { TodoItem } from '../components/TodoItem'
import { AddTodoForm } from '../components/AddTodoForm'

const API_BASE = '/api'

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }
  if (res.status === 204) return undefined as unknown as T
  return res.json() as Promise<T>
}

export default function HomePage() {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const loadTodos = useCallback(async () => {
    try {
      const data = await fetchJson<{ todos: Todo[] }>(`${API_BASE}/todos`)
      setTodos(data.todos)
      setFetchError(null)
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to load todos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTodos()
  }, [loadTodos])

  async function handleAdd(title: string) {
    const data = await fetchJson<{ todo: Todo }>(`${API_BASE}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    })
    setTodos((prev) => [...prev, data.todo])
  }

  async function handleToggle(id: string, completed: boolean) {
    try {
      const data = await fetchJson<{ todo: Todo }>(`${API_BASE}/todos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed }),
      })
      setTodos((prev) => prev.map((t) => (t.id === id ? data.todo : t)))
    } catch (err) {
      console.error('Failed to toggle todo:', err)
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetchJson<undefined>(`${API_BASE}/todos/${id}`, { method: 'DELETE' })
      setTodos((prev) => prev.filter((t) => t.id !== id))
    } catch (err) {
      console.error('Failed to delete todo:', err)
    }
  }

  const completedCount = todos.filter((t) => t.completed).length

  return (
    <main className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Todo List</h1>
      {todos.length > 0 && (
        <p className="text-sm text-gray-500 mb-6">
          {completedCount} of {todos.length} completed
        </p>
      )}

      <div className="mb-6">
        <AddTodoForm onAdd={handleAdd} />
      </div>

      {loading && (
        <p className="text-gray-400 text-center py-8">Loading todos...</p>
      )}

      {fetchError && (
        <p className="text-red-500 text-center py-4">{fetchError}</p>
      )}

      {!loading && !fetchError && todos.length === 0 && (
        <p className="text-gray-400 text-center py-8">
          No todos yet. Add one above!
        </p>
      )}

      {todos.length > 0 && (
        <ul className="space-y-2">
          {todos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={handleToggle}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </main>
  )
}
