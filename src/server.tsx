import { Hono } from 'hono';
import { StreamableHTTPTransport } from '@hono/mcp';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { loadAssetMap, type AssetBindings } from './server/assets.js';
import { renderWidgetHtml } from './server/widget.js';
import { InMemoryTodoStore } from './server/store.js';

const todoStore = new InMemoryTodoStore();

async function renderWidget(assetBindings?: AssetBindings): Promise<string> {
    const assets = await loadAssetMap(assetBindings);
    return renderWidgetHtml(assets);
}

function createTodoServer(assetBindings?: AssetBindings): McpServer {
    const server = new McpServer({
        name: 'hono-todo',
        version: '0.1.0',
    });

    // Register the todo list widget resource
    server.registerResource(
        'todo-list-widget',
        'ui://widget/todo-list.html',
        {
            title: 'Todo List Widget',
            description: 'Interactive todo list powered by hono/jsx',
            mimeType: 'text/html+skybridge',
        },
        async (uri) => ({
            contents: [
                {
                    uri: uri.href,
                    mimeType: 'text/html+skybridge',
                    text: await renderWidget(assetBindings),
                    _meta: {
                        'openai/widgetPrefersBorder': true,
                    },
                },
            ],
        })
    );

    // Register todo-list tool
    server.registerTool(
        'todo-list',
        {
            title: 'Show Todo List',
            description: 'Display the todo list widget',
            inputSchema: {},
            _meta: {
                'openai/outputTemplate': 'ui://widget/todo-list.html',
                'openai/toolInvocation/invoking': 'Rendering todo list…',
                'openai/toolInvocation/invoked': 'Todo list ready',
                'openai/widgetAccessible': true,
                'openai/resultCanProduceWidget': true,
            },
        },
        async () => {
            const todos = todoStore.getAll();
            return {
                content: [
                    {
                        type: 'text' as const,
                        text: 'Todo list rendered.',
                    },
                ],
                structuredContent: {
                    todos,
                },
                _meta: {
                    'openai/outputTemplate': 'ui://widget/todo-list.html',
                    'openai/toolInvocation/invoking': 'Rendering todo list…',
                    'openai/toolInvocation/invoked': 'Todo list ready',
                    'openai/widgetAccessible': true,
                    'openai/resultCanProduceWidget': true,
                },
            };
        }
    );

    // Register add-todo tool
    server.registerTool(
        'add-todo',
        {
            title: 'Add Todo',
            description: 'Add a new todo item',
            inputSchema: {
                title: z.string().min(1).describe('Todo title'),
            },
            _meta: {
                'openai/outputTemplate': 'ui://widget/todo-list.html',
                'openai/toolInvocation/invoking': 'Adding todo…',
                'openai/toolInvocation/invoked': 'Todo added',
                'openai/widgetAccessible': true,
            },
        },
        async ({ title }) => {
            const todo = todoStore.add(title);
            return {
                content: [
                    {
                        type: 'text' as const,
                        text: `Added todo: ${todo.title}`,
                    },
                ],
                structuredContent: todo,
                _meta: {
                    'openai/toolInvocation/invoking': 'Adding todo…',
                    'openai/toolInvocation/invoked': 'Todo added',
                },
            };
        }
    );

    // Register toggle-todo tool
    server.registerTool(
        'toggle-todo',
        {
            title: 'Toggle Todo',
            description: 'Toggle the completion status of a todo item',
            inputSchema: {
                id: z.number().int().positive().describe('Todo identifier'),
            },
            _meta: {
                'openai/outputTemplate': 'ui://widget/todo-list.html',
                'openai/toolInvocation/invoking': 'Updating todo…',
                'openai/toolInvocation/invoked': 'Todo updated',
                'openai/widgetAccessible': true,
            },
        },
        async ({ id }) => {
            const todo = todoStore.toggle(id);
            return {
                content: [
                    {
                        type: 'text' as const,
                        text: `Toggled todo #${todo.id}`,
                    },
                ],
                structuredContent: todo,
                _meta: {
                    'openai/toolInvocation/invoking': 'Updating todo…',
                    'openai/toolInvocation/invoked': 'Todo updated',
                },
            };
        }
    );

    return server;
}

type Env = {
    Bindings: AssetBindings;
};

const app = new Hono<Env>();

app.get('/', (c) =>
    c.json({
        status: 'ok',
        message:
            'hono-todo MCP server. Use /mcp to connect via Streamable HTTP transport.',
    })
);

app.all('/mcp', async (c) => {
    const transport = new StreamableHTTPTransport();
    const server = createTodoServer(c.env);

    transport.onclose = async () => {
        await server.close();
    };

    try {
        await server.connect(transport);
    } catch (error) {
        console.error('Failed to start MCP session', error);
        return c.json({ error: 'Failed to start MCP session' }, 500);
    }

    return transport.handleRequest(c);
});

export default app;
