const PROD_SCRIPT = 'assets/todo-widget.js';
const PROD_STYLES: string[] = ['assets/todo-widget.css'];
export type AssetMap = {
  scriptContent?: string;
  stylesheetContents?: string[];
};

type AssetFetcher = {
  fetch(request: Request): Promise<Response>;
};

export type AssetBindings = {
  ASSETS?: AssetFetcher;
};

const assetCache: { value: AssetMap | null } = { value: null };

function ensureFetcher(bindings?: AssetBindings): AssetFetcher {
  const fetcher = bindings?.ASSETS;
  if (!fetcher) {
    throw new Error('Static asset binding (ASSETS) is not configured.');
  }
  return fetcher;
}

async function fetchAssetText(fetcher: AssetFetcher, path: string): Promise<string> {
  const url = new URL(path.replace(/^\/+/, ''), 'https://assets.local/');
  const request = new Request(url.toString(), {
    method: 'GET',
    headers: {
      'cache-control': 'no-cache'
    }
  });
  const response = await fetcher.fetch(request);
  if (!response.ok) {
    throw new Error(`Failed to read asset ${path}: ${response.status} ${response.statusText}`);
  }
  return response.text();
}

export async function loadAssetMap(bindings?: AssetBindings): Promise<AssetMap> {
  if (assetCache.value) {
    return assetCache.value;
  }

  const fetcher = ensureFetcher(bindings);
  const [scriptContent, ...styles] = await Promise.all([
    fetchAssetText(fetcher, PROD_SCRIPT),
    ...PROD_STYLES.map((path) => fetchAssetText(fetcher, path).catch(() => ''))
  ]);

  const stylesheetContents = styles.filter((content) => content.length > 0);

  assetCache.value = {
    scriptContent,
    stylesheetContents
  };

  return assetCache.value;
}
