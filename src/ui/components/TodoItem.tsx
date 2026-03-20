'use client'

import { useState, useRef, useEffect } from 'react'
import type { Todo } from '../types/todo'

interface TodoItemProps {
  todo: Todo
  onToggle: (id: string, completed: boolean) => void
  onDelete: (id: string) => void
  onEdit: (id: string, title: string) => void
  onDragStart?: (e: React.DragEvent<HTMLLIElement>, id: string) => void
  onDragOver?: (e: React.DragEvent<HTMLLIElement>) => void
  onDrop?: (e: React.DragEvent<HTMLLIElement>, id: string) => void
  draggable?: boolean
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `${diffH}h ago`
  const diffD = Math.floor(diffH / 24)
  if (diffD < 7) return `${diffD}d ago`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

interface DueDateStatusResult {
  label: string
  colorClass: string
  badgeClass: string
}

function getDueDateStatus(dueDate: string | undefined): DueDateStatusResult {
  if (!dueDate) return { label: '', colorClass: '', badgeClass: '' }
  const due = new Date(dueDate)
  const now = new Date()
  due.setHours(0, 0, 0, 0)
  now.setHours(0, 0, 0, 0)
  const diffTime = due.getTime() - now.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  if (diffDays < 0) {
    return { label: 'Overdue', colorClass: 'text-red-400', badgeClass: 'bg-red-500/15 border border-red-500/30' }
  }
  if (diffDays === 0) {
    return { label: 'Today', colorClass: 'text-amber-400', badgeClass: 'bg-amber-500/15 border border-amber-500/30' }
  }
  if (diffDays === 1) {
    return { label: 'Tomorrow', colorClass: 'text-violet-400', badgeClass: 'bg-violet-500/15 border border-violet-500/30' }
  }
  return { label: `${diffDays}d away`, colorClass: 'text-slate-400', badgeClass: 'bg-slate-500/10 border border-slate-500/20' }
}

export function TodoItem({
  todo,
  onToggle,
  onDelete,
  onEdit,
  onDragStart,
  onDragOver,
  onDrop,
  draggable = false,
}: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(todo.title)
  const editInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    if (isEditing) {
      editInputRef.current?.focus()
      editInputRef.current?.select()
    }
  }, [isEditing])

  function handleEditSave(): void {
    const trimmed = editValue.trim()
    if (trimmed && trimmed !== todo.title) {
      onEdit(todo.id, trimmed)
    }
    setEditValue(todo.title)
    setIsEditing(false)
  }

  function handleEditCancel(): void {
    setEditValue(todo.title)
    setIsEditing(false)
  }

  function handleEditKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter') handleEditSave()
    if (e.key === 'Escape') handleEditCancel()
  }

  function handleDragStart(e: React.DragEvent<HTMLLIElement>): void {
    setIsDragging(true)
    if (onDragStart) onDragStart(e, todo.id)
  }

  function handleDragEnd(): void {
    setIsDragging(false)
  }

  const dueDateStatus = getDueDateStatus(todo.dueDate)

  return (
    <li
      className={`group todo-enter relative flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-300 ${
        todo.completed
          ? 'bg-slate-900/20 border border-slate-700/30'
          : 'glass glass-hover hover:shadow-xl hover:shadow-violet-500/5'
      } ${
        isDragging
          ? 'opacity-50 bg-violet-500/10 border-violet-400/30 shadow-lg shadow-violet-500/20'
          : ''
      } ${
        draggable ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
      draggable={draggable}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop ? (e) => onDrop(e, todo.id) : undefined}
    >
      {/* Checkbox */}
      <input
        type="checkbox"
        checked={todo.completed}
        onChange={() => onToggle(todo.id, !todo.completed)}
        className="checkbox-custom flex-shrink-0"
        aria-label={`Mark "${todo.title}" as ${todo.completed ? 'incomplete' : 'complete'}`}
      />

      {/* Text content */}
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <input
            ref={editInputRef}
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.currentTarget.value)}
            onBlur={handleEditSave}
            onKeyDown={handleEditKeyDown}
            className="w-full px-3 py-2 text-base bg-violet-500/10 border border-violet-500/40 rounded-xl text-slate-50 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-400/50 transition-all duration-200 font-medium"
            aria-label="Edit task title"
          />
        ) : (
          <>
            <span
              onClick={() => setIsEditing(true)}
              className={`block text-base leading-snug cursor-text transition-all duration-200 ${
                todo.completed
                  ? 'text-slate-500 line-through'
                  : 'text-slate-50 font-medium hover:text-violet-300'
              }`}
            >
              {todo.title}
            </span>
            <div className="flex items-center gap-3 mt-2.5 text-xs flex-wrap">
              <span className="text-slate-500">
                {formatDate(todo.createdAt)}
              </span>
              {dueDateStatus.label && (
                <span className={`px-2.5 py-1 rounded-lg font-medium ${dueDateStatus.badgeClass} ${dueDateStatus.colorClass}`}>
                  {dueDateStatus.label}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Action buttons */}
      {!isEditing && (
        <div className="flex items-center gap-2 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all duration-300">
          <button
            onClick={() => setIsEditing(true)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-violet-400 hover:bg-violet-500/10 transition-all duration-200 focus:opacity-100"
            aria-label={`Edit "${todo.title}"`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
          </button>
          <button
            onClick={() => onDelete(todo.id)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200 focus:opacity-100"
            aria-label={`Delete "${todo.title}"`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h16zM10 11v6M14 11v6" />
            </svg>
          </button>
        </div>
      )}
    </li>
  )
}
