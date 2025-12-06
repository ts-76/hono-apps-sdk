/** @jsxImportSource hono/jsx */

import { useCallback, useEffect, useMemo, useRef, useState } from 'hono/jsx';

import type { Todo } from './lib/types';
import { TodoListView } from './components/TodoListView';
import {
  createSafeArea,
  extractTodoFromPayload,
  extractTodosFromPayload,
  isSafeArea,
  isWidgetState,
} from './lib/helpers';
import type { DisplayMode, SafeArea } from './types';
import { useOpenAiGlobal } from './lib/use-openai-global';

export type TodoAppProps = {
  initialTodos: Todo[];
};

const isUnsupportedHostMethodError = (error: unknown): boolean => {
  return error instanceof Error && /Host API method [^\s]+ not found/i.test(error.message);
};

const getOpenAI = () => (typeof window === 'undefined' ? undefined : window.openai);

export function TodoApp({ initialTodos }: TodoAppProps) {
  const [todos, setTodos] = useState<Todo[]>(initialTodos);
  const [status, setStatus] = useState('');
  const [pendingToggleId, setPendingToggleId] = useState<number | null>(null);
  const initialOpenAI = useMemo(getOpenAI, []);
  const [displayMode, setDisplayMode] = useState<DisplayMode>(initialOpenAI?.displayMode ?? 'inline');
  const [maxHeight, setMaxHeight] = useState(initialOpenAI?.maxHeight ?? 0);
  const [safeArea, setSafeArea] = useState<SafeArea>(() => createSafeArea(initialOpenAI?.safeArea));
  const [isCallToolSupported, setIsCallToolSupported] = useState(true);
  const hasLoggedCallToolWarning = useRef(false);
  const toolOutputFromGlobals = useOpenAiGlobal('toolOutput');
  const widgetStateFromGlobals = useOpenAiGlobal('widgetState');
  const displayModeFromGlobals = useOpenAiGlobal('displayMode');
  const maxHeightFromGlobals = useOpenAiGlobal('maxHeight');
  const safeAreaFromGlobals = useOpenAiGlobal('safeArea');

  const applyTodosFromPayload = useCallback((payload: unknown, fallback?: Todo[]) => {
    const extracted = extractTodosFromPayload(payload);
    if (extracted) {
      setTodos(extracted);
      return true;
    }
    if (fallback) {
      setTodos(fallback);
    }
    return false;
  }, []);

  useEffect(() => {
    if (!toolOutputFromGlobals) {
      return;
    }

    applyTodosFromPayload(toolOutputFromGlobals, initialTodos);
  }, [toolOutputFromGlobals, applyTodosFromPayload, initialTodos]);

  useEffect(() => {
    if (isWidgetState(widgetStateFromGlobals)) {
      setTodos(widgetStateFromGlobals.todos.slice());
      return;
    }

    if (widgetStateFromGlobals === null) {
      setTodos([]);
    }
  }, [widgetStateFromGlobals]);

  useEffect(() => {
    if (displayModeFromGlobals === 'inline' || displayModeFromGlobals === 'pip' || displayModeFromGlobals === 'fullscreen') {
      setDisplayMode(displayModeFromGlobals);
    }
  }, [displayModeFromGlobals]);

  useEffect(() => {
    if (typeof maxHeightFromGlobals === 'number') {
      setMaxHeight(maxHeightFromGlobals);
    }
  }, [maxHeightFromGlobals]);

  useEffect(() => {
    if (isSafeArea(safeAreaFromGlobals)) {
      setSafeArea(createSafeArea(safeAreaFromGlobals));
      return;
    }

    if (safeAreaFromGlobals === null) {
      setSafeArea(createSafeArea(undefined));
    }
  }, [safeAreaFromGlobals]);

  const handleToggle = useCallback(async (todoId: number) => {
    const openai = getOpenAI();
    if (!openai?.callTool) {
      setStatus('ツール API が利用できません。');
      return;
    }

    if (!isCallToolSupported) {
      setStatus('この環境ではツール呼び出しがサポートされていません。チャット欄で直接依頼してください。');
      return;
    }

    setStatus('Todo を更新しています...');
    setPendingToggleId(todoId);

    try {
      const result = await openai.callTool('toggle-todo', { id: todoId });
      const updatedTodo = extractTodoFromPayload(result);
      if (updatedTodo) {
        let nextTodos: Todo[] = [];
        setTodos((previousTodos) => {
          nextTodos = previousTodos.map((todo) => (todo.id === updatedTodo.id ? updatedTodo : todo));
          return nextTodos;
        });
        setStatus('Todo の状態を更新しました。');
        await openai.setWidgetState?.({ todos: nextTodos });
      } else {
        setStatus('Todo 更新時のレスポンスを解釈できませんでした。');
      }
    } catch (error) {
      const unsupported = isUnsupportedHostMethodError(error);
      if (unsupported) {
        if (isCallToolSupported) {
          setIsCallToolSupported(false);
        }
        if (!hasLoggedCallToolWarning.current) {
          console.warn('Tool call is not supported in this host environment.');
          hasLoggedCallToolWarning.current = true;
        }
        setStatus('この環境ではツール呼び出しがサポートされていません。チャット欄で直接依頼してください。');
      } else {
        console.error('Failed to toggle todo:', error);
        setStatus('Todo の更新に失敗しました。もう一度お試しください。');
      }
    } finally {
      setPendingToggleId(null);
    }
  }, [isCallToolSupported]);

  const handleRequestAddPrompt = useCallback(async () => {
    await getOpenAI()?.sendFollowUpMessage?.({ prompt: 'todoの消化率を教えて下さい' });
  }, []);

  const handleToggleWithVoid = useCallback((id: number) => {
    void handleToggle(id);
  }, [handleToggle]);

  return (
    <TodoListView
      displayMode={displayMode}
      maxHeight={maxHeight}
      pendingToggleId={pendingToggleId}
      safeArea={safeArea}
      status={status}
      todos={todos}
      onRequestAddPrompt={handleRequestAddPrompt}
      onToggle={handleToggleWithVoid}
    />
  );
}
