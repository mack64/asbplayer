import { describe, expect, it } from 'vitest';
import {
    hasGenericPageCustomizations,
    isValidCssSelector,
    isValidRegExp,
    matchingBuiltInPageKey,
    normalizeGenericPageConfig,
    normalizeGenericPageHost,
} from '@project/common/global-state';

describe('normalizeGenericPageHost', () => {
    it.each([
        ['example.com', 'example.com'],
        ['  Example.COM  ', 'example.com'],
        ['sub.domain.co.jp:8443', 'sub.domain.co.jp:8443'],
        ['localhost', 'localhost'],
        ['localhost:8080', 'localhost:8080'],
        ['127.0.0.1:8096', '127.0.0.1:8096'],
        ['[::1]:8080', '[::1]:8080'],
        ['[::1]', '[::1]'],
        ['mediaserver:8096', 'mediaserver:8096'],
    ])('normalizes valid host %s to %s', (input, expected) => {
        expect(normalizeGenericPageHost(input)).toBe(expected);
    });

    it.each([
        '',
        '   ',
        'https://example.com',
        'http://example.com/watch',
        'example.com/watch',
        'example.com?v=1',
        'example.com#hash',
        'user@example.com',
        'example .com',
        'example.com:99999',
        'example.com:abc',
        '.example.com',
        'example.com.',
        'example..com',
        'justaword',
        '*.example.com',
        '(www\\.)?example\\.com',
    ])('rejects invalid host %j', (input) => {
        expect(normalizeGenericPageHost(input)).toBeUndefined();
    });
});

describe('normalizeGenericPageConfig', () => {
    it('strips empty strings, false defaults, and empty nested objects', () => {
        expect(
            normalizeGenericPageConfig({
                parse: 'off',
                syncAllowedAtPath: '',
                syncAllowedAtHash: '',
                allowVideoElementsWithBlankSrc: false,
                videoSrcChangesIndicateNewVideo: false,
                preferredVideoElementSelector: '',
                autoSync: { enabled: false, videoSrc: '', elementId: '' },
                ignoreVideoElements: { selector: '' },
            })
        ).toEqual({ parse: 'off' });
    });

    it('preserves explicit shadow-root false and populated nested objects', () => {
        expect(
            normalizeGenericPageConfig({
                parse: 'aggressive',
                searchShadowRootsForVideoElements: false,
                allowVideoElementsWithBlankSrc: true,
                autoSync: { enabled: true, videoSrc: '^blob:', elementId: 'player' },
                ignoreVideoElements: { selector: 'video.preview-player' },
            })
        ).toEqual({
            parse: 'aggressive',
            searchShadowRootsForVideoElements: false,
            allowVideoElementsWithBlankSrc: true,
            autoSync: { enabled: true, videoSrc: '^blob:', elementId: 'player' },
            ignoreVideoElements: { selector: 'video.preview-player' },
        });
    });
});

describe('hasGenericPageCustomizations', () => {
    it('returns false for a bare off entry and true when any option is set', () => {
        expect(hasGenericPageCustomizations({ parse: 'off' })).toBe(false);
        expect(hasGenericPageCustomizations({ parse: 'base' })).toBe(true);
        expect(hasGenericPageCustomizations({ parse: 'off', searchShadowRootsForVideoElements: true })).toBe(true);
        expect(hasGenericPageCustomizations({ parse: 'off', ignoreVideoElements: { selector: 'video.ad' } })).toBe(
            true
        );
    });
});

describe('matchingBuiltInPageKey', () => {
    const pageConfigs = {
        netflix: { hostRegex: 'www\\.netflix\\.com' },
        plex: { hostRegex: '(plex.*)|(:32400$)' },
        twitch: { hostRegex: 'www\\.twitch\\.tv' },
        archive: { hostRegex: 'archive\\.org' },
    };

    it('matches all built-in integrations including twitch, archive, and additionalHosts', () => {
        expect(matchingBuiltInPageKey('www.netflix.com', pageConfigs)).toBe('netflix');
        expect(matchingBuiltInPageKey('www.twitch.tv', pageConfigs)).toBe('twitch');
        expect(matchingBuiltInPageKey('archive.org', pageConfigs)).toBe('archive');
        expect(
            matchingBuiltInPageKey('media.home.arpa', pageConfigs, {
                plex: { additionalHosts: ['media.home.arpa'] },
            })
        ).toBe('plex');
        expect(matchingBuiltInPageKey('unsupported.example', pageConfigs)).toBeUndefined();
    });
});

describe('validation helpers', () => {
    it('validates regexes and CSS selectors', () => {
        expect(isValidRegExp('')).toBe(true);
        expect(isValidRegExp('^/watch/\\d+$')).toBe(true);
        expect(isValidRegExp('[unclosed')).toBe(false);

        expect(isValidCssSelector('')).toBe(true);
        expect(isValidCssSelector('#player video.main')).toBe(true);
        expect(isValidCssSelector('video[=invalid]')).toBe(false);
        expect(isValidCssSelector('div..foo')).toBe(false);
    });
});
