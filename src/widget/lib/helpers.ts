import type { SafeArea, StructuredContent, Todo, WidgetState } from './types.js';

const STRUCTURED_CONTENT_KEYS = [
  'structuredContent',
  'structured_content',
  'structuredOutput',
  'structured_output',
] as const;

const ADDITIONAL_PAYLOAD_KEYS = ['result', 'data', 'json', 'payload'] as const;

// ====================
// Type Guards
// ====================

export function isTodo(value: unknown): value is Todo {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'number' &&
    typeof record.title === 'string' &&
    typeof record.completed === 'boolean'
  );
}

/**
 * WidgetState と StructuredContent は同じ構造のため、統合ガード関数を使用
 */
export function isTodoListPayload(value: unknown): value is StructuredContent | WidgetState {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as { todos?: unknown };
  if (!Array.isArray(record.todos)) return false;
  return record.todos.every((todo) => isTodo(todo));
}

/** @deprecated isTodoListPayload を使用してください */
export const isStructuredContent = isTodoListPayload;

/** @deprecated isTodoListPayload を使用してください */
export const isWidgetState = isTodoListPayload;

export function isSafeArea(value: unknown): value is SafeArea {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as { insets?: unknown };
  if (typeof record.insets !== 'object' || record.insets === null) return false;
  const insets = record.insets as Record<string, unknown>;
  return ['top', 'bottom', 'left', 'right'].every((key) => typeof insets[key] === 'number');
}

// ====================
// SafeArea Utilities
// ====================

export function createSafeArea(value: unknown): SafeArea {
  if (isSafeArea(value)) {
    return {
      insets: {
        top: value.insets.top,
        bottom: value.insets.bottom,
        left: value.insets.left,
        right: value.insets.right,
      },
    };
  }

  return {
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  };
}

// ====================
// Payload Extraction - 共通BFSロジック
// ====================

const enqueueIfPresent = (queue: unknown[], value: unknown) => {
  if (value !== undefined && value !== null) {
    queue.push(value);
  }
};

type ExtractMode = 'todos' | 'todo';

function extractFromPayloadBFS<T>(
  value: unknown,
  mode: ExtractMode,
  matcher: (current: unknown) => T | null
): T | null {
  const queue: unknown[] = [value];
  const seen = new Set<unknown>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined || current === null) {
      continue;
    }

    if (seen.has(current)) {
      continue;
    }
    seen.add(current);

    const matched = matcher(current);
    if (matched !== null) {
      return matched;
    }

    if (Array.isArray(current)) {
      if (mode === 'todos' && current.every((item) => isTodo(item))) {
        return current.slice() as T;
      }
      queue.push(...current);
      continue;
    }

    if (typeof current !== 'object') {
      continue;
    }

    const record = current as Record<string, unknown>;

    if (mode === 'todos' && Array.isArray(record.todos) && record.todos.every((item) => isTodo(item))) {
      return (record.todos as Todo[]).slice() as T;
    }

    if (mode === 'todo' && isTodo(record.todo)) {
      return { ...(record.todo as Todo) } as T;
    }

    for (const key of STRUCTURED_CONTENT_KEYS) {
      if (key in record) {
        enqueueIfPresent(queue, record[key]);
      }
    }

    if (Array.isArray(record.content)) {
      queue.push(...record.content);
    }

    for (const key of ADDITIONAL_PAYLOAD_KEYS) {
      if (key in record) {
        enqueueIfPresent(queue, record[key]);
      }
    }
  }

  return null;
}

export function extractTodosFromPayload(value: unknown): Todo[] | null {
  return extractFromPayloadBFS<Todo[]>(value, 'todos', (current) => {
    if (isTodoListPayload(current)) {
      return current.todos.slice();
    }
    return null;
  });
}

export function extractTodoFromPayload(value: unknown): Todo | null {
  return extractFromPayloadBFS<Todo>(value, 'todo', (current) => {
    if (isTodo(current)) {
      return { ...current };
    }
    return null;
  });
}
