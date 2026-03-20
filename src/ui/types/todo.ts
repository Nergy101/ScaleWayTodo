export interface Todo {
  id: string
  title: string
  completed: boolean
  createdAt: string
  updatedAt: string
  dueDate?: string
}

export interface TodosResponse {
  todos: Todo[]
}

export interface TodoResponse {
  todo: Todo
}
