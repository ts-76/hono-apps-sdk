/** @jsxImportSource hono/jsx */

import type { DisplayMode, SafeArea } from '../types.js';
import type { Todo } from '../lib/types';

type TodoListViewProps = {
	todos: Todo[];
	status: string;
	pendingToggleId: number | null;
	displayMode: DisplayMode;
	maxHeight: number;
	safeArea: SafeArea;
	onToggle: (todoId: number) => void;
	onRequestAddPrompt: () => void;
};

export const TodoListView = ({
	todos,
	status,
	pendingToggleId,
	displayMode,
	maxHeight,
	safeArea,
	onToggle,
	onRequestAddPrompt,
}: TodoListViewProps) => {
	const insets = safeArea.insets;
	const availableHeight = maxHeight > 0 ? Math.max(0, maxHeight - insets.top - insets.bottom) : undefined;
	const widgetInlineStyle: Record<string, string | undefined> = {
		paddingTop: `calc(1.25rem + ${insets.top}px)`,
		paddingBottom: `calc(1.25rem + ${insets.bottom}px)`,
		paddingLeft: `calc(1.25rem + ${insets.left}px)`,
		paddingRight: `calc(1.25rem + ${insets.right}px)`,
		maxHeight: availableHeight ? `${availableHeight}px` : undefined,
	};

	return (
		<section
			class="todo-widget"
			aria-live="polite"
			data-display-mode={displayMode}
			style={widgetInlineStyle}
		>
			<header class="todo-header">
				<h1 class="todo-title-text">Todo Tracker</h1>
				<p class="todo-subtitle">チャットの流れを保ったままタスクを確認できます。</p>
			</header>
			<section class="todo-guidance">
				<p class="todo-guidance__text">
					新しいタスクを追加する場合は、「買い物リストに牛乳を追加して」のように話しかけてください。
				</p>
				<button
					class="todo-quick-action"
					type="button"
					onClick={onRequestAddPrompt}
				>
					Todoリストの消化率を尋ねる
				</button>
			</section>
			<ul data-todo-list>
				{todos.length === 0 ? (
					<li class="todo-empty">まだタスクがありません。チャットで追加を依頼してください。</li>
				) : (
					todos.map((todo) => (
						<li key={todo.id} class="todo-item">
							<label class="todo-label">
								<input
									type="checkbox"
									class="todo-checkbox"
									data-todo-id={String(todo.id)}
									checked={todo.completed}
									disabled={pendingToggleId === todo.id}
									onChange={() => {
										onToggle(todo.id);
									}}
								/>
								<span class={todo.completed ? 'todo-title todo-title--completed' : 'todo-title'}>
									{todo.title}
								</span>
							</label>
						</li>
					))
				)}
			</ul>
		</section>
	);
};
