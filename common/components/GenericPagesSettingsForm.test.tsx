import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StreamingVideoSettingsTab from '@project/common/components/StreamingVideoSettingsTab';
import type { PageConfigMap } from '@project/common/components/SettingsForm';
import type { GlobalState, GlobalStateProvider } from '@project/common/global-state';
import { initialGlobalState } from '@project/common/global-state';
import { defaultSettings } from '@project/common/settings';
import type { AsbplayerSettings, PageSettings } from '@project/common/settings';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (locKey: string, params?: Record<string, string>) =>
            params ? `${locKey}:${JSON.stringify(params)}` : locKey,
    }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const theme = createTheme();

class InMemoryGlobalStateProvider implements GlobalStateProvider {
    state: GlobalState;
    private readonly listeners = new Set<(state: Partial<GlobalState>) => void>();
    private deferredGet?: Promise<void>;

    constructor(initial?: Partial<GlobalState>) {
        this.state = {
            ...initialGlobalState,
            ...initial,
        };
    }

    delayGetsUntil(promise: Promise<void>) {
        this.deferredGet = promise;
    }

    async getAll() {
        await this.deferredGet;
        return this.state;
    }

    async get<K extends keyof GlobalState>(keys: K[]) {
        await this.deferredGet;
        const result = {} as Pick<GlobalState, K>;
        for (const key of keys) {
            result[key] = this.state[key];
        }
        return result;
    }

    async set(partial: Partial<GlobalState>) {
        this.state = { ...this.state, ...partial };
        for (const listener of this.listeners) {
            listener(partial);
        }
    }

    onUpdated(callback: (state: Partial<GlobalState>) => void) {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    async updateWithLocking<K extends keyof GlobalState>(key: K, mutate: (state: GlobalState[K]) => boolean) {
        const copy = JSON.parse(JSON.stringify(this.state[key])) as GlobalState[K];
        if (mutate(copy)) {
            await this.set({ [key]: copy });
        }
    }
}

const makePageConfigs = (): PageConfigMap => {
    const entries = (Object.keys(defaultSettings.streamingPages) as (keyof PageSettings)[]).map((key) => [
        key,
        {
            hostRegex:
                key === 'netflix'
                    ? 'www\\.netflix\\.com'
                    : key === 'twitch'
                      ? 'www\\.twitch\\.tv'
                      : key === 'archive'
                        ? 'archive\\.org'
                        : `${key}\\.example`,
            faviconUrl: `/page-favicons/${key}.ico`,
        },
    ]);
    return Object.fromEntries(entries) as PageConfigMap;
};

describe('StreamingVideoSettingsTab All Other Sites', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    const flush = async () => {
        await act(async () => {
            await Promise.resolve();
        });
    };

    const setInputValue = (input: HTMLInputElement, value: string) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter?.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    const blurInput = (input: HTMLInputElement) => {
        act(() => {
            input.focus();
            input.blur();
        });
    };

    const renderTab = async (globalStateProvider: GlobalStateProvider, settings: Partial<AsbplayerSettings> = {}) => {
        act(() => {
            root.render(
                <ThemeProvider theme={theme}>
                    <StreamingVideoSettingsTab
                        settings={{ ...defaultSettings, ...settings }}
                        onSettingChanged={async () => {}}
                        onSettingsChanged={() => {}}
                        extensionSupportsPageSettings
                        extensionSupportsGenericPageSettings
                        pageConfigs={makePageConfigs()}
                        globalStateProvider={globalStateProvider}
                    />
                </ThemeProvider>
            );
        });
        await flush();
    };

    const openAllOtherSitesDialog = async () => {
        const rows = Array.from(container.querySelectorAll('tbody tr'));
        const lastRow = rows[rows.length - 1] as HTMLElement;
        expect(lastRow.textContent).toContain('extension.settings.pages.allOtherSites');
        act(() => lastRow.click());
        await flush();
    };

    const hostInput = () => document.querySelector<HTMLInputElement>('input[placeholder="example.com"]')!;

    const addButton = () => document.querySelector('[data-testid="AddIcon"]')!.closest('button')!;

    const switchByLabel = (labelText: string) => {
        const label = Array.from(document.querySelectorAll<HTMLLabelElement>('label')).find((l) =>
            l.textContent?.includes(labelText)
        );
        return label?.querySelector<HTMLInputElement>('input[type="checkbox"]');
    };

    const textInputByLabel = (labelText: string) => {
        const control = Array.from(document.querySelectorAll('.MuiFormControl-root')).find((el) =>
            Array.from(el.querySelectorAll('label')).some((l) => l.textContent === labelText)
        );
        return control?.querySelector<HTMLInputElement>('input');
    };

    it('defaults new sites to base, commits text fields on blur, hides sync fields when off, and shows refresh alert', async () => {
        const provider = new InMemoryGlobalStateProvider();
        await renderTab(provider);
        await openAllOtherSitesDialog();

        act(() => setInputValue(hostInput(), 'Example.TV:8080'));
        act(() => addButton().click());
        await flush();

        expect(provider.state.genericSubtitleParser.pages['example.tv:8080']).toEqual({ parse: 'base' });
        expect(document.body.textContent).toContain('info.refreshForChangesToTakeEffect');

        // Text field edits should not persist until blur, and invalid values revert on blur.
        const pathInput = textInputByLabel('extension.settings.pages.syncAllowedAtPath')!;
        act(() => setInputValue(pathInput, '[unclosed'));
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].syncAllowedAtPath).toBeUndefined();
        blurInput(pathInput);
        await flush();
        expect(pathInput.value).toBe('');
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].syncAllowedAtPath).toBeUndefined();

        act(() => setInputValue(pathInput, '^/watch/'));
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].syncAllowedAtPath).toBeUndefined();
        blurInput(pathInput);
        await flush();
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].syncAllowedAtPath).toBe('^/watch/');

        const ignoreSelectorInput = textInputByLabel('extension.settings.pages.ignoreVideoElementsSelector')!;
        act(() => setInputValue(ignoreSelectorInput, 'video[=invalid]'));
        blurInput(ignoreSelectorInput);
        await flush();
        expect(ignoreSelectorInput.value).toBe('');
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].ignoreVideoElements).toBeUndefined();

        act(() => setInputValue(ignoreSelectorInput, 'video.preview'));
        blurInput(ignoreSelectorInput);
        await flush();
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].ignoreVideoElements).toEqual({
            selector: 'video.preview',
        });

        // Turning generic subtitle detection off hides subtitle-sync fields while keeping video-detection fields.
        act(() => switchByLabel('extension.videoDataSync.genericPage')!.click());
        await flush();
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080'].parse).toBe('off');
        expect(textInputByLabel('extension.settings.pages.syncAllowedAtPath')).toBeUndefined();
        expect(switchByLabel('extension.settings.pages.autoSyncEnabled')).toBeUndefined();
        expect(switchByLabel('extension.videoDataSync.aggressiveGenericPage')).toBeUndefined();
        expect(switchByLabel('extension.settings.pages.searchShadowRootsForVideoElements')).toBeDefined();

        // Delete requires confirmation (two clicks via useConfirmation).
        const deleteButton = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
            (btn) => btn.textContent === 'action.delete'
        )!;
        act(() => deleteButton.click());
        await flush();
        expect(provider.state.genericSubtitleParser.pages['example.tv:8080']).toBeDefined();

        const confirmButton = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
            (btn) => btn.textContent === 'action.confirm'
        )!;
        act(() => confirmButton.click());
        await flush();

        expect(provider.state.genericSubtitleParser.pages).toEqual({});
    });

    it('rejects invalid hosts and all built-in integrations including twitch and archive', async () => {
        const provider = new InMemoryGlobalStateProvider();
        await renderTab(provider);
        await openAllOtherSitesDialog();

        act(() => setInputValue(hostInput(), 'https://example.com/watch'));
        act(() => addButton().click());
        await flush();
        expect(document.body.textContent).toContain('extension.settings.pages.invalidHost');

        for (const host of ['www.netflix.com', 'www.twitch.tv', 'archive.org']) {
            act(() => setInputValue(hostInput(), host));
            act(() => addButton().click());
            await flush();
            expect(document.body.textContent).toContain('extension.settings.pages.handledByBuiltInIntegration');
        }

        expect(provider.state.genericSubtitleParser.pages).toEqual({});
    });

    it('greys out existing built-in entries, omits summary rows, and allows deleting obsolete entries', async () => {
        const provider = new InMemoryGlobalStateProvider({
            genericSubtitleParser: {
                pages: {
                    'www.netflix.com': { parse: 'base' },
                    'custom.example': { parse: 'aggressive', searchShadowRootsForVideoElements: true },
                },
            },
        });
        await renderTab(provider);
        await openAllOtherSitesDialog();

        expect(document.querySelector('[data-testid="DeleteIcon"]')).toBeNull();

        const dialogRows = Array.from(document.querySelectorAll('[role="dialog"] tbody tr'));
        const customRow = dialogRows.find((r) => r.textContent?.includes('custom.example'))!;
        expect(customRow.textContent).toBe('custom.example');

        const netflixRow = dialogRows.find((r) => r.textContent?.includes('www.netflix.com')) as HTMLElement;
        expect(netflixRow.textContent).toContain('extension.settings.pages.handledByBuiltInIntegration');
        act(() => netflixRow.click());
        await flush();

        const deleteBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
            (btn) => btn.textContent === 'action.delete'
        )!;
        act(() => deleteBtn.click());
        await flush();
        const confirmBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
            (btn) => btn.textContent === 'action.confirm'
        )!;
        act(() => confirmBtn.click());
        await flush();

        expect(provider.state.genericSubtitleParser.pages).toEqual({
            'custom.example': { parse: 'aggressive', searchShadowRootsForVideoElements: true },
        });
    });

    it('disables adding hosts until initial global state has loaded', async () => {
        let resolveLoad!: () => void;
        const loadGate = new Promise<void>((resolve) => {
            resolveLoad = resolve;
        });
        const provider = new InMemoryGlobalStateProvider({
            genericSubtitleParser: { pages: { 'existing.example': { parse: 'base' } } },
        });
        provider.delayGetsUntil(loadGate);

        await renderTab(provider);
        await openAllOtherSitesDialog();

        expect(hostInput().disabled).toBe(true);
        expect(addButton().disabled).toBe(true);

        resolveLoad();
        await flush();
        await flush();

        expect(hostInput().disabled).toBe(false);
        expect(document.body.textContent).toContain('existing.example');
    });
});
