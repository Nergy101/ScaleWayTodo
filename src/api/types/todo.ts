export interface Todo {
  id: string
  title: string
  completed: boolean
  dueDate?: string
  createdAt: Date
  updatedAt: Date
}

export type CreateTodoInput = Pick<Todo, 'title'> & { dueDate?: string }
export type UpdateTodoInput = Partial<Pick<Todo, 'title' | 'completed' | 'dueDate'>>
