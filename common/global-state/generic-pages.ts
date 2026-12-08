import type {
    GenericPageConfig,
    GenericParseType,
    GenericSubtitleParserState,
    GlobalStateProvider,
} from '@project/common/global-state';

const validHostnameLabelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function safeRegExpTest(pattern: string, value: string): boolean {
    try {
        return new RegExp(pattern).test(value);
    } catch {
        return false;
    }
}

export function isValidRegExp(pattern: string): boolean {
    if (!pattern) return true;
    try {
        new RegExp(pattern);
        return true;
    } catch {
        return false;
    }
}

export function isValidCssSelector(selector: string): boolean {
    if (!selector || typeof document === 'undefined') return true;
    try {
        document.createElement('div').matches(selector);
        return true;
    } catch {
        return false;
    }
}

/**
 * Validates and normalizes a literal URL host (hostname + optional port, matching `location.host`).
 * Rejects schemes, paths, queries, fragments, wildcards, and regexes.
 */
export function normalizeGenericPageHost(input: string): string | undefined {
    const trimmed = input.trim();
    if (!trimmed || trimmed.includes('://') || /[\s/?#@\\]/.test(trimmed)) return;

    let parsed: URL;
    try {
        parsed = new URL(`http://${trimmed}`);
    } catch {
        return;
    }

    if (!parsed.host || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
        return;
    }

    const { hostname, port } = parsed;
    if (hostname.startsWith('[') && hostname.endsWith(']')) return parsed.host;
    if (hostname.startsWith('.') || hostname.endsWith('.') || hostname.includes('..')) return;

    const labels = hostname.split('.');
    if (!labels.every((label) => validHostnameLabelPattern.test(label))) return;
    if (labels.length === 1 && hostname !== 'localhost' && !port) return;

    return parsed.host;
}

export function normalizeGenericPageConfig(config: GenericPageConfig): GenericPageConfig {
    const normalized: GenericPageConfig = { parse: config.parse };

    if (config.syncAllowedAtPath) normalized.syncAllowedAtPath = config.syncAllowedAtPath;
    if (config.syncAllowedAtHash) normalized.syncAllowedAtHash = config.syncAllowedAtHash;
    if (config.searchShadowRootsForVideoElements !== undefined) {
        normalized.searchShadowRootsForVideoElements = config.searchShadowRootsForVideoElements;
    }
    if (config.allowVideoElementsWithBlankSrc) normalized.allowVideoElementsWithBlankSrc = true;
    if (config.videoSrcChangesIndicateNewVideo) normalized.videoSrcChangesIndicateNewVideo = true;
    if (config.preferredVideoElementSelector) {
        normalized.preferredVideoElementSelector = config.preferredVideoElementSelector;
    }

    if (config.autoSync) {
        const autoSync: NonNullable<GenericPageConfig['autoSync']> = {};
        if (config.autoSync.enabled) autoSync.enabled = true;
        if (config.autoSync.videoSrc) autoSync.videoSrc = config.autoSync.videoSrc;
        if (config.autoSync.elementId) autoSync.elementId = config.autoSync.elementId;
        if (Object.keys(autoSync).length) normalized.autoSync = autoSync;
    }

    if (config.ignoreVideoElements?.selector) {
        normalized.ignoreVideoElements = { selector: config.ignoreVideoElements.selector };
    }

    return normalized;
}

export function hasGenericPageCustomizations(config: GenericPageConfig): boolean {
    const normalized = normalizeGenericPageConfig(config);
    return (
        normalized.parse !== 'off' ||
        Boolean(normalized.syncAllowedAtPath) ||
        Boolean(normalized.syncAllowedAtHash) ||
        normalized.searchShadowRootsForVideoElements !== undefined ||
        Boolean(normalized.allowVideoElementsWithBlankSrc) ||
        Boolean(normalized.videoSrcChangesIndicateNewVideo) ||
        Boolean(normalized.preferredVideoElementSelector) ||
        Boolean(normalized.autoSync) ||
        Boolean(normalized.ignoreVideoElements)
    );
}

export function genericPageConfigForHost(state: GenericSubtitleParserState, host: string): GenericPageConfig {
    return state.pages[host] ?? { parse: 'off' };
}

export function matchingBuiltInPageKey<K extends string>(
    host: string,
    pageConfigs: Partial<Record<K, { hostRegex: string }>>,
    streamingPages?: Partial<Record<K, { additionalHosts?: string[] }>>
): K | undefined {
    for (const key of Object.keys(pageConfigs) as K[]) {
        const config = pageConfigs[key];
        if (!config) continue;
        if (safeRegExpTest(config.hostRegex, host) || streamingPages?.[key]?.additionalHosts?.includes(host)) {
            return key;
        }
    }
}

export async function genericSubtitleParserOptionsForHost(
    globalState: GlobalStateProvider,
    host: string
): Promise<GenericPageConfig> {
    const { genericSubtitleParser } = await globalState.get(['genericSubtitleParser']);
    return genericPageConfigForHost(genericSubtitleParser, host);
}

export async function setGenericSubtitleParserOptionsForHost(
    globalState: GlobalStateProvider,
    host: string,
    parse: GenericParseType
): Promise<void> {
    const { genericSubtitleParser } = await globalState.get(['genericSubtitleParser']);
    if (genericSubtitleParser.pages[host]?.parse === parse) return;
    await globalState.set({
        genericSubtitleParser: {
            ...genericSubtitleParser,
            pages: {
                ...genericSubtitleParser.pages,
                [host]: normalizeGenericPageConfig({
                    ...genericSubtitleParser.pages[host],
                    parse,
                }),
            },
        },
    });
}

export async function setGenericPageConfigForHost(
    globalState: GlobalStateProvider,
    host: string,
    config: GenericPageConfig
): Promise<void> {
    const { genericSubtitleParser } = await globalState.get(['genericSubtitleParser']);
    await globalState.set({
        genericSubtitleParser: {
            ...genericSubtitleParser,
            pages: {
                ...genericSubtitleParser.pages,
                [host]: normalizeGenericPageConfig(config),
            },
        },
    });
}

export async function removeGenericPageConfigForHost(globalState: GlobalStateProvider, host: string): Promise<void> {
    const { genericSubtitleParser } = await globalState.get(['genericSubtitleParser']);
    if (!(host in genericSubtitleParser.pages)) return;
    const pages = { ...genericSubtitleParser.pages };
    delete pages[host];
    await globalState.set({
        genericSubtitleParser: {
            ...genericSubtitleParser,
            pages,
        },
    });
}
