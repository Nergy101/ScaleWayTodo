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

type Filter = 'all' | 'active' | 'completed'

export default function HomePage() {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [clearingCompleted, setClearingCompleted] = useState(false)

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

  async function handleAdd(title: string, dueDate?: string) {
    const data = await fetchJson<{ todo: Todo }>(`${API_BASE}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title, dueDate }),
    })
    setTodos((prev) => [data.todo, ...prev])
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

  async function handleEdit(id: string, title: string) {
    try {
      const data = await fetchJson<{ todo: Todo }>(`${API_BASE}/todos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      })
      setTodos((prev) => prev.map((t) => (t.id === id ? data.todo : t)))
    } catch (err) {
      console.error('Failed to edit todo:', err)
    }
  }

  async function handleClearCompleted() {
    const completed = todos.filter((t) => t.completed)
    if (completed.length === 0) return
    setClearingCompleted(true)
    try {
      await Promise.all(
        completed.map((t) =>
          fetchJson<undefined>(`${API_BASE}/todos/${t.id}`, { method: 'DELETE' })
        )
      )
      setTodos((prev) => prev.filter((t) => !t.completed))
    } catch (err) {
      console.error('Failed to clear completed:', err)
    } finally {
      setClearingCompleted(false)
    }
  }

  let draggedTodo: string | null = null

  function handleDragStart(e: React.DragEvent<HTMLLIElement>, id: string) {
    draggedTodo = id
    e.dataTransfer.effectAllowed = 'move'
  }

  function handleDragOver(e: React.DragEvent<HTMLLIElement>) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  function handleDrop(e: React.DragEvent<HTMLLIElement>, targetId: string) {
    e.preventDefault()
    if (!draggedTodo || draggedTodo === targetId) return

    const draggedIndex = filteredTodos.findIndex((t) => t.id === draggedTodo)
    const targetIndex = filteredTodos.findIndex((t) => t.id === targetId)

    if (draggedIndex === -1 || targetIndex === -1) return

    const newOrder = [...filteredTodos]
    const [draggedItem] = newOrder.splice(draggedIndex, 1)
    newOrder.splice(targetIndex, 0, draggedItem)

    setTodos((prev) => {
      const result = [...prev]
      const draggedFullIndex = result.findIndex((t) => t.id === draggedTodo)
      const [item] = result.splice(draggedFullIndex, 1)
      const targetFullIndex = result.findIndex((t) => t.id === targetId)
      result.splice(targetFullIndex, 0, item)
      return result
    })

    draggedTodo = null
  }

  const completedCount = todos.filter((t) => t.completed).length
  const activeCount = todos.length - completedCount
  const completionPercent = todos.length > 0 ? (completedCount / todos.length) * 100 : 0

  const filteredTodos = todos.filter((t) => {
    if (filter === 'active') return !t.completed
    if (filter === 'completed') return t.completed
    return true
  }).slice() as typeof todos

  const FILTERS: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: todos.length },
    { key: 'active', label: 'Active', count: activeCount },
    { key: 'completed', label: 'Done', count: completedCount },
  ]

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-8 sm:py-12 lg:py-16">
      <div className="w-full max-w-2xl space-y-8">

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="flex justify-center mb-2">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-violet-600 to-violet-700 shadow-lg shadow-violet-500/30 flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-slate-50 tracking-tight">Tasks</h1>
          <p className="text-slate-500 text-sm">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>

        {/* Progress stats — shown only when there are tasks */}
        {todos.length > 0 && (
          <div className="glass rounded-3xl p-6 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-slate-500 text-xs uppercase tracking-wide font-semibold">Done</p>
                <p className="text-2xl font-bold text-violet-400 tabular-nums">{completedCount}</p>
                <p className="text-xs text-slate-600">of {todos.length}</p>
              </div>
              <div className="space-y-1">
                <p className="text-slate-500 text-xs uppercase tracking-wide font-semibold">Active</p>
                <p className="text-2xl font-bold text-violet-300 tabular-nums">{activeCount}</p>
                <p className="text-xs text-slate-600">remaining</p>
              </div>
              <div className="space-y-1">
                <p className="text-slate-500 text-xs uppercase tracking-wide font-semibold">Progress</p>
                <p className="text-2xl font-bold text-violet-400 tabular-nums">{Math.round(completionPercent)}%</p>
                <p className="text-xs text-slate-600">complete</p>
              </div>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="progress-bar-fill h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Add Todo Form */}
        <div>
          <AddTodoForm onAdd={handleAdd} />
        </div>

        {/* Filter tabs + clear button */}
        {todos.length > 0 && (
          <div className="flex items-center justify-between gap-4">
            <div className="glass rounded-2xl p-1.5 flex items-center gap-1">
              {FILTERS.map(({ key, label, count }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 flex items-center gap-2 ${
                    filter === key
                      ? 'bg-gradient-to-r from-violet-600 to-violet-700 text-white shadow-md shadow-violet-500/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                  <span className={`tabular-nums text-xs font-medium ${filter === key ? 'text-violet-200' : 'text-slate-600'}`}>
                    {count}
                  </span>
                </button>
              ))}
            </div>

            {completedCount > 0 && (
              <button
                onClick={handleClearCompleted}
                disabled={clearingCompleted}
                className="text-sm text-slate-500 hover:text-violet-400 transition-colors duration-200 disabled:opacity-50 font-medium"
              >
                {clearingCompleted ? 'Clearing…' : `Clear ${completedCount}`}
              </button>
            )}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-10 h-10 rounded-full border-3 border-violet-500/20 border-t-violet-500 animate-spin" />
            <p className="text-slate-500 text-sm">Loading your tasks…</p>
          </div>
        )}

        {/* Error */}
        {fetchError && (
          <div className="glass rounded-2xl p-5 border border-red-500/30 bg-red-500/10 space-y-2">
            <p className="font-semibold text-red-300">Failed to load tasks</p>
            <p className="text-red-400/70 text-sm">{fetchError}</p>
          </div>
        )}

        {/* Empty state */}
        {!loading && !fetchError && filteredTodos.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-5">
            {filter === 'all' ? (
              <>
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-500/20 to-violet-600/10 border border-violet-500/30 flex items-center justify-center">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-violet-400">
                    <circle cx="12" cy="12" r="1" />
                    <path d="M12 1v6m0 6v6M4.22 4.22l4.24 4.24m5.08 5.08l4.24 4.24M1 12h6m6 0h6M4.22 19.78l4.24-4.24m5.08-5.08l4.24-4.24" />
                  </svg>
                </div>
                <div>
                  <p className="text-slate-100 font-bold text-lg">No tasks yet</p>
                  <p className="text-slate-500 text-sm mt-1">Create one to get started</p>
                </div>
              </>
            ) : filter === 'active' ? (
              <>
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/30 flex items-center justify-center">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-amber-400">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </div>
                <div>
                  <p className="text-slate-100 font-bold text-lg">You&apos;re all caught up!</p>
                  <p className="text-slate-500 text-sm mt-1">No active tasks right now</p>
                </div>
              </>
            ) : (
              <>
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <div>
                  <p className="text-slate-100 font-bold text-lg">No completed tasks</p>
                  <p className="text-slate-500 text-sm mt-1">Finish a task to see it here</p>
                </div>
              </>
            )}
          </div>
        )}

        {/* Todo List */}
        {!loading && filteredTodos.length > 0 && (
          <ul className="space-y-3">
            {filteredTodos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={handleToggle}
                onDelete={handleDelete}
                onEdit={handleEdit}
                draggable={true}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              />
            ))}
          </ul>
        )}

        {/* Footer hint */}
        {todos.length > 0 && !loading && (
          <p className="text-center text-slate-700 text-xs font-medium">
            {activeCount === 0
              ? '✓ All tasks complete — amazing work!'
              : `${activeCount} task${activeCount !== 1 ? 's' : ''} remaining`
            }
          </p>
        )}
      </div>
    </main>
  )
}
