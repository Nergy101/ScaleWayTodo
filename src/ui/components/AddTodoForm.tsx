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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add todo')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
        placeholder="What needs to be done?"
        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 text-gray-800"
        disabled={loading}
      />
      <button
        type="submit"
        disabled={loading}
        className="px-5 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition-colors font-medium"
      >
        {loading ? 'Adding...' : 'Add'}
      </button>
      {error && (
        <p className="w-full text-red-500 text-sm mt-1">{error}</p>
      )}
    </form>
  )
}
