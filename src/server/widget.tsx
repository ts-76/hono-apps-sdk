import { raw } from 'hono/html';
import { renderToString } from 'hono/jsx/dom/server';

import type { AssetMap } from './assets.js';

export type WidgetProps = {
    assets: AssetMap;
};

const TodoWidget = ({ assets }: WidgetProps) => (
    <>
        <div id="todo-root"></div>
        {(assets.stylesheetContents ?? []).map((content: string) => (
            <style>{raw(content)}</style>
        ))}
        {assets.scriptContent ? (
            <script>{raw(assets.scriptContent)}</script>
        ) : null}
    </>
);

export function renderWidgetHtml(assets: AssetMap): string {
    return renderToString(<TodoWidget assets={assets} />);
}
