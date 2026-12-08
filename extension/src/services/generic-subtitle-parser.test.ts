import { expect, it } from 'vitest';
import { ExtensionGlobalStateProvider } from '@project/extension/src/services/extension-global-state-provider';
import { MockStorageArea } from '@project/extension/src/services/mock-storage-area';
import {
    genericSubtitleParserOptionsForHost,
    removeGenericPageConfigForHost,
    setGenericPageConfigForHost,
    setGenericSubtitleParserOptionsForHost,
} from '@project/extension/src/services/generic-subtitle-parser';

it('returns off for an absent host', async () => {
    const globalState = new ExtensionGlobalStateProvider(new MockStorageArea());

    expect(await genericSubtitleParserOptionsForHost(globalState, 'example.com')).toEqual({
        parse: 'off',
    });
});

it('stores the parse type for each host', async () => {
    const globalState = new ExtensionGlobalStateProvider(new MockStorageArea());
    await globalState.set({
        genericSubtitleParser: {
            pages: { 'second.example': { parse: 'base' } },
        },
    });

    await setGenericSubtitleParserOptionsForHost(globalState, 'first.example', 'aggressive');
    await setGenericSubtitleParserOptionsForHost(globalState, 'first.example', 'aggressive');

    expect(await genericSubtitleParserOptionsForHost(globalState, 'first.example')).toEqual({
        parse: 'aggressive',
    });
    expect((await globalState.get(['genericSubtitleParser'])).genericSubtitleParser).toEqual({
        pages: {
            'first.example': { parse: 'aggressive' },
            'second.example': { parse: 'base' },
        },
    });
});

it('replaces the previous parse type while preserving other page config fields', async () => {
    const globalState = new ExtensionGlobalStateProvider(new MockStorageArea());

    await setGenericPageConfigForHost(globalState, 'example.com', {
        parse: 'aggressive',
        searchShadowRootsForVideoElements: true,
        autoSync: { enabled: true, elementId: 'player' },
        ignoreVideoElements: { selector: '.preview' },
    });
    await setGenericSubtitleParserOptionsForHost(globalState, 'example.com', 'off');

    expect(await genericSubtitleParserOptionsForHost(globalState, 'example.com')).toEqual({
        parse: 'off',
        searchShadowRootsForVideoElements: true,
        autoSync: { enabled: true, elementId: 'player' },
        ignoreVideoElements: { selector: '.preview' },
    });
});

it('removes a configured host', async () => {
    const globalState = new ExtensionGlobalStateProvider(new MockStorageArea());

    await setGenericPageConfigForHost(globalState, 'example.com', {
        parse: 'base',
        allowVideoElementsWithBlankSrc: true,
    });
    await removeGenericPageConfigForHost(globalState, 'example.com');

    expect((await globalState.get(['genericSubtitleParser'])).genericSubtitleParser.pages).toEqual({});
});
