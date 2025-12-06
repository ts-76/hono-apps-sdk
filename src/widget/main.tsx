/** @jsxImportSource hono/jsx */

import '../styles/todo.css';

import { render } from 'hono/jsx/dom';

import { TodoApp } from './controller.js';
import type { Todo } from './lib/types.js';
import { extractTodosFromPayload, isWidgetState } from './lib/helpers';

function getInitialTodos(): Todo[] {
  const widgetState = window.openai?.widgetState;
  if (isWidgetState(widgetState)) {
    return widgetState.todos.slice();
  }

  const todosFromToolOutput = extractTodosFromPayload(window.openai?.toolOutput);
  if (todosFromToolOutput) {
    return todosFromToolOutput;
  }

  return [];
}

const root = document.getElementById('todo-root');

if (root) {
  render(<TodoApp initialTodos={getInitialTodos()} />, root);
} else {
  console.warn('Todo root element was not found.');
}

export {};
