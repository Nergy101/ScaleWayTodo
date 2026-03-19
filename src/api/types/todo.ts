export interface Todo {
  id: string
  title: string
  completed: boolean
  createdAt: Date
  updatedAt: Date
}

export type CreateTodoInput = Pick<Todo, 'title'>
export type UpdateTodoInput = Partial<Pick<Todo, 'title' | 'completed'>>
