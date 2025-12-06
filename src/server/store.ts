import { z } from 'zod';

import type { Todo } from '../shared/types.js';

export type { Todo, TodoListPayload } from '../shared/types.js';

export const addTodoSchema = z.object({
  title: z.string().min(1)
});

export const toggleTodoSchema = z.object({
  id: z.number().int().positive()
});

export class InMemoryTodoStore {
  private todos: Todo[] = [
    { id: 1, title: 'Review MCP spec updates', completed: false },
    { id: 2, title: 'Draft hono/jsx widget', completed: true },
    { id: 3, title: 'Wire up callTool integration', completed: false }
  ];

  getAll(): Todo[] {
    return [...this.todos];
  }

  add(title: string): Todo {
    const nextId = this.todos.length === 0 ? 1 : Math.max(...this.todos.map((todo) => todo.id)) + 1;
    const newTodo: Todo = { id: nextId, title, completed: false };
    this.todos = [...this.todos, newTodo];
    return newTodo;
  }

  toggle(id: number): Todo {
    let updated: Todo | null = null;
    this.todos = this.todos.map((todo) => {
      if (todo.id !== id) return todo;
      updated = { ...todo, completed: !todo.completed };
      return updated;
    });

    if (!updated) {
      throw new Error(`Todo with id ${id} not found`);
    }

    return updated;
  }
}