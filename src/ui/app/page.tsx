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
  const completionPercent = todos.length > 0 ? (completedCount / todos.length) * 100 : 0

  return (
    <main className="min-h-screen flex flex-col">
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 text-white px-4 py-16 sm:py-20">
        <div className="max-w-3xl mx-auto text-center">
          <div className="mb-6 text-5xl">✓</div>
          <h1 className="text-4xl sm:text-5xl font-bold mb-3 tracking-tight">
            TaskFlow
          </h1>
          <p className="text-blue-100 text-lg">
            Stay organized and get things done
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 px-4 py-8 sm:py-12">
        <div className="max-w-3xl mx-auto">
          {/* Stats and Progress */}
          {todos.length > 0 && (
            <div className="mb-8 bg-white bg-opacity-10 backdrop-blur-sm rounded-xl p-6 border border-white border-opacity-10">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-slate-300 text-sm font-medium mb-1">Progress</p>
                  <p className="text-white text-2xl font-bold">
                    {completedCount} of {todos.length} completed
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-blue-300 text-3xl font-bold">
                    {Math.round(completionPercent)}%
                  </p>
                </div>
              </div>
              {/* Progress Bar */}
              <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-blue-400 to-cyan-400 h-full transition-all duration-500 ease-out"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Add Todo Form */}
          <div className="mb-8">
            <AddTodoForm onAdd={handleAdd} />
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-12 h-12 rounded-full border-4 border-slate-600 border-t-blue-400 animate-spin mb-4" />
              <p className="text-slate-400">Loading your tasks...</p>
            </div>
          )}

          {/* Error State */}
          {fetchError && (
            <div className="bg-red-500 bg-opacity-10 border border-red-500 border-opacity-30 rounded-xl p-4 text-red-300">
              <p className="font-medium">Error loading tasks</p>
              <p className="text-sm text-red-200 mt-1">{fetchError}</p>
            </div>
          )}

          {/* Empty State */}
          {!loading && !fetchError && todos.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="text-6xl mb-4 opacity-50">📝</div>
              <p className="text-slate-300 text-lg font-medium mb-2">No tasks yet</p>
              <p className="text-slate-400 max-w-xs text-center">
                Start by adding a task above. Stay organized and accomplish your goals.
              </p>
            </div>
          )}

          {/* Todo List */}
          {todos.length > 0 && (
            <ul className="space-y-3">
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
        </div>
      </div>
    </main>
  )
}
