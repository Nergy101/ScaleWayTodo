'use client'

import { useState } from 'react'
import type { Todo } from '../types/todo'

interface TodoItemProps {
  todo: Todo
  onToggle: (id: string, completed: boolean) => void
  onDelete: (id: string) => void
}

export function TodoItem({ todo, onToggle, onDelete }: TodoItemProps) {
  const [isHovered, setIsHovered] = useState(false)

  return (
    <li
      className="group relative bg-white bg-opacity-10 backdrop-blur-sm border border-white border-opacity-20 rounded-xl px-5 py-4 transition-all duration-200 hover:bg-opacity-15 hover:border-opacity-30 hover:shadow-lg hover:shadow-blue-500/10"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex items-center gap-4">
        {/* Custom Checkbox */}
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={() => onToggle(todo.id, !todo.completed)}
          className="checkbox-custom flex-shrink-0"
          aria-label={`Mark ${todo.title} as ${todo.completed ? 'incomplete' : 'complete'}`}
        />

        {/* Todo Title */}
        <span
          className={`flex-1 text-lg transition-all duration-200 ${
            todo.completed
              ? 'text-slate-500 line-through'
              : 'text-white font-medium'
          }`}
        >
          {todo.title}
        </span>

        {/* Delete Button - Icon only, visible on hover or if completed */}
        <button
          onClick={() => onDelete(todo.id)}
          className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-200 ${
            isHovered || todo.completed
              ? 'bg-red-500 bg-opacity-20 text-red-300 hover:bg-opacity-30 hover:text-red-200'
              : 'text-slate-500 hover:text-red-300 hover:bg-red-500 hover:bg-opacity-10'
          }`}
          aria-label={`Delete ${todo.title}`}
        >
          <span className="text-xl leading-none">×</span>
        </button>
      </div>
    </li>
  )
}
