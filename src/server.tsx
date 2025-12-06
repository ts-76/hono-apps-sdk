import { Hono } from 'hono';
import { StreamableHTTPTransport } from '@hono/mcp';
import {
    CallToolRequestSchema,
    ListResourceTemplatesRequestSchema,
    ListResourcesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
    type CallToolRequest,
    type ListResourceTemplatesRequest,
    type ListResourcesRequest,
    type ListToolsRequest,
    type ReadResourceRequest,
    type Resource,
    type ResourceTemplate,
    type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { loadAssetMap, type AssetBindings } from './server/assets.js';
import { renderWidgetHtml } from './server/widget.js';
import {
    InMemoryTodoStore,
    addTodoSchema,
    toggleTodoSchema,
} from './server/store.js';

const todoStore = new InMemoryTodoStore();

async function renderWidget(assetBindings?: AssetBindings): Promise<string> {
    const assets = await loadAssetMap(assetBindings);
    return renderWidgetHtml(assets);
}

function widgetMeta() {
    return {
        'openai/outputTemplate': 'ui://widget/todo-list.html',
        'openai/toolInvocation/invoking': 'Rendering todo list…',
        'openai/toolInvocation/invoked': 'Todo list ready',
        'openai/widgetAccessible': true,
        'openai/resultCanProduceWidget': true,
    } as const;
}

function createTodoServer(assetBindings?: AssetBindings): Server {
    const server = new Server(
        { name: 'hono-todo', version: '0.1.0' },
        {
            capabilities: {
                resources: {},
                tools: {},
            },
        }
    );

    const resources: Resource[] = [
        {
            uri: 'ui://widget/todo-list.html',
            name: 'Todo List Widget',
            description: 'Interactive todo list powered by hono/jsx',
            mimeType: 'text/html+skybridge',
            _meta: widgetMeta(),
        },
    ];

    const resourceTemplates: ResourceTemplate[] = resources.map((resource) => ({
        uriTemplate: resource.uri,
        name: resource.name,
        description: resource.description,
        mimeType: resource.mimeType,
        _meta: resource._meta,
    }));

    const tools: Tool[] = [
        {
            name: 'todo-list',
            description: 'Display the todo list widget',
            title: 'Show Todo List',
            inputSchema: {
                type: 'object',
                additionalProperties: false,
            },
            _meta: widgetMeta(),
        },
        {
            name: 'add-todo',
            description: 'Add a new todo item',
            title: 'Add Todo',
            inputSchema: {
                type: 'object',
                properties: {
                    title: {
                        type: 'string',
                        description: 'Todo title',
                    },
                },
                required: ['title'],
                additionalProperties: false,
            },
            _meta: {
                'openai/toolInvocation/invoking': 'Adding todo…',
                'openai/toolInvocation/invoked': 'Todo added',
            },
        },
        {
            name: 'toggle-todo',
            description: 'Toggle the completion status of a todo item',
            title: 'Toggle Todo',
            inputSchema: {
                type: 'object',
                properties: {
                    id: {
                        type: 'number',
                        description: 'Todo identifier',
                    },
                },
                required: ['id'],
                additionalProperties: false,
            },
            _meta: {
                'openai/toolInvocation/invoking': 'Updating todo…',
                'openai/toolInvocation/invoked': 'Todo updated',
            },
        },
    ];

    server.setRequestHandler(
        ListResourcesRequestSchema,
        async (_request: ListResourcesRequest) => ({ resources })
    );

    server.setRequestHandler(
        ReadResourceRequestSchema,
        async (request: ReadResourceRequest) => {
            if (request.params.uri !== 'ui://widget/todo-list.html') {
                throw new Error(`Unknown resource: ${request.params.uri}`);
            }

            return {
                contents: [
                    {
                        uri: 'ui://widget/todo-list.html',
                        mimeType: 'text/html+skybridge',
                        text: await renderWidget(assetBindings),
                        _meta: widgetMeta(),
                    },
                ],
            };
        }
    );

    server.setRequestHandler(
        ListResourceTemplatesRequestSchema,
        async (_request: ListResourceTemplatesRequest) => ({
            resourceTemplates,
        })
    );

    server.setRequestHandler(
        ListToolsRequestSchema,
        async (_request: ListToolsRequest) => ({ tools })
    );

    server.setRequestHandler(
        CallToolRequestSchema,
        async (request: CallToolRequest) => {
            switch (request.params.name) {
                case 'todo-list': {
                    const todos = todoStore.getAll();
                    return {
                        content: [
                            {
                                type: 'text',
                                text: 'Todo list rendered.',
                            },
                        ],
                        structuredContent: {
                            todos,
                        },
                        _meta: widgetMeta(),
                    };
                }
                case 'add-todo': {
                    const parsed = addTodoSchema.parse(
                        request.params.arguments ?? {}
                    );
                    const todo = todoStore.add(parsed.title);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Added todo: ${todo.title}`,
                            },
                        ],
                        structuredContent: todo,
                    };
                }
                case 'toggle-todo': {
                    const parsed = toggleTodoSchema.parse(
                        request.params.arguments ?? {}
                    );
                    const todo = todoStore.toggle(parsed.id);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Toggled todo #${todo.id}`,
                            },
                        ],
                        structuredContent: todo,
                    };
                }
                default:
                    throw new Error(`Unknown tool: ${request.params.name}`);
            }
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
