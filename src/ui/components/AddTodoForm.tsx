'use client'

import { useState, useEffect, useRef } from 'react'
import type { FormEvent } from 'react'

interface AddTodoFormProps {
  onAdd: (title: string, dueDate?: string) => Promise<void>
}

const MAX_LENGTH = 200

export function AddTodoForm({ onAdd }: AddTodoFormProps) {
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [showDueDate, setShowDueDate] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dateInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (showDueDate) {
      dateInputRef.current?.focus()
    }
  }, [showDueDate])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Please enter a task title')
      return
    }
    setError(null)
    setLoading(true)
    try {
      await onAdd(trimmed, dueDate || undefined)
      setTitle('')
      setDueDate('')
      setShowDueDate(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add task')
    } finally {
      setLoading(false)
    }
  }

  const remaining = MAX_LENGTH - title.length
  const nearLimit = remaining <= 30

  return (
    <div className="space-y-2">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => {
                if (e.currentTarget.value.length <= MAX_LENGTH) {
                  setTitle(e.currentTarget.value)
                  if (error) setError(null)
                }
              }}
              placeholder="Add a new task..."
              className="w-full px-4 py-3.5 bg-slate-900/40 border border-violet-500/20 rounded-2xl text-slate-50 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-400/50 transition-all duration-300 hover:border-violet-400/30 text-base font-medium"
              disabled={loading}
              aria-label="New task title"
            />
            {nearLimit && (
              <span className={`absolute right-4 top-1/2 -translate-y-1/2 text-xs tabular-nums font-medium ${remaining <= 10 ? 'text-violet-400' : 'text-slate-500'}`}>
                {remaining}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowDueDate(!showDueDate)}
            className={`px-4 py-3.5 rounded-2xl transition-all duration-300 flex items-center justify-center ${
              showDueDate
                ? 'bg-violet-500/20 border border-violet-400/40 text-violet-300'
                : 'bg-slate-900/40 border border-slate-700/40 text-slate-400 hover:border-violet-400/30 hover:text-slate-300'
            }`}
            aria-label="Toggle due date picker"
            title="Add due date"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          </button>

          <button
            type="submit"
            disabled={loading || !title.trim()}
            className="px-6 py-3.5 bg-gradient-to-r from-violet-600 to-violet-700 hover:from-violet-500 hover:to-violet-600 active:from-violet-700 active:to-violet-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-2xl transition-all duration-300 flex items-center gap-2 shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:scale-105 active:scale-95 whitespace-nowrap"
          >
            {loading ? (
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="12" cy="12" r="10" strokeWidth="2" opacity="0.25" />
                <path d="M12 2a10 10 0 0 1 0 20" strokeWidth="2" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            )}
            Add
          </button>
        </div>

        {showDueDate && (
          <div className="pl-1 animate-slideInFromBottom">
            <input
              ref={dateInputRef}
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.currentTarget.value)}
              className="px-4 py-3 bg-slate-900/40 border border-violet-400/30 rounded-xl text-slate-50 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-400/50 transition-all duration-300 text-base font-medium"
              disabled={loading}
              aria-label="Due date"
            />
          </div>
        )}

        <div className="flex items-center justify-between text-xs px-1">
          {error && (
            <span className="text-violet-400 font-medium flex items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" opacity="0.8">
                <circle cx="12" cy="12" r="10" />
                <text x="12" y="16" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold">!</text>
              </svg>
              {error}
            </span>
          )}
          {!error && (
            <span className="text-slate-600">
              Press <kbd className="px-1.5 py-0.5 bg-slate-900/60 border border-slate-700 rounded text-slate-400 text-xs font-medium">⌘K</kbd> to focus
            </span>
          )}
        </div>
      </form>
    </div>
  )
}
