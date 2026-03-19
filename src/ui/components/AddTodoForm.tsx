'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

interface AddTodoFormProps {
  onAdd: (title: string) => Promise<void>
}

export function AddTodoForm({ onAdd }: AddTodoFormProps) {
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Title cannot be empty')
      return
    }
    setError(null)
    setLoading(true)
    try {
      await onAdd(trimmed)
      setTitle('')
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add todo')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 sm:gap-2">
        <div className="flex-1 relative">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.currentTarget.value)
              if (error) setError(null)
            }}
            placeholder="Add a new task..."
            className="w-full px-5 py-3 sm:py-3 bg-white bg-opacity-10 backdrop-blur-sm border border-white border-opacity-20 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-opacity-50 focus:border-blue-400 transition-all duration-200 hover:border-white hover:border-opacity-30"
            disabled={loading}
            aria-label="Task title"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 sm:py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap shadow-lg hover:shadow-xl hover:shadow-blue-500/20"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <span>✓</span>
              <span>Add Task</span>
            </>
          )}
        </button>
      </form>
      {error && (
        <p className="mt-3 text-red-300 text-sm font-medium flex items-center gap-2">
          <span>⚠</span>
          {error}
        </p>
      )}
    </div>
  )
}
