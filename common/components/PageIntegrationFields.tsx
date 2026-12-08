import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import Switch from '@mui/material/Switch';
import SwitchLabelWithHoverEffect from '@project/common/components/SwitchLabelWithHoverEffect';
import SettingsTextField from '@project/common/components/SettingsTextField';
import { isValidCssSelector, isValidRegExp } from '@project/common/global-state';

export interface PageIntegrationFieldValues {
    syncAllowedAtPath: string;
    syncAllowedAtHash: string;
    preferredVideoElementSelector: string;
    ignoreVideoElementsSelector: string;
    searchShadowRootsForVideoElements: boolean;
    allowVideoElementsWithBlankSrc: boolean;
    videoSrcChangesIndicateNewVideo: boolean;
    autoSyncEnabled: boolean;
    autoSyncVideoSrc: string;
    autoSyncElementId: string;
}

export interface PageIntegrationFieldsProps {
    values: PageIntegrationFieldValues;
    showSubtitleSyncFields?: boolean;
    additionalControls?: JSX.Element;
    onChange: <K extends keyof PageIntegrationFieldValues>(key: K, value: PageIntegrationFieldValues[K]) => void;
}

interface DeferredTextFieldProps {
    label: string;
    value: string;
    validate?: (value: string) => boolean;
    onCommit: (value: string) => void;
}

const DeferredTextField = ({ label, value, validate, onCommit }: DeferredTextFieldProps) => {
    const [inputValue, setInputValue] = useState(value);
    const editingRef = useRef(false);

    useEffect(() => {
        if (!editingRef.current) setInputValue(value);
    }, [value]);

    const valid = validate ? validate(inputValue) : true;

    const commit = () => {
        editingRef.current = false;
        if (!valid) {
            setInputValue(value);
            return;
        }
        if (inputValue !== value) onCommit(inputValue);
    };

    return (
        <SettingsTextField
            label={label}
            value={inputValue}
            error={!valid}
            onChange={(e) => {
                editingRef.current = true;
                setInputValue(e.target.value);
            }}
            onBlur={commit}
            onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLElement).blur();
            }}
        />
    );
};

const PageIntegrationFields = ({
    values,
    showSubtitleSyncFields = true,
    additionalControls,
    onChange,
}: PageIntegrationFieldsProps) => {
    const { t } = useTranslation();
    const showAutoSyncFilters = values.autoSyncEnabled || Boolean(values.autoSyncVideoSrc || values.autoSyncElementId);

    return (
        <>
            {showSubtitleSyncFields && (
                <>
                    <DeferredTextField
                        label={t('extension.settings.pages.syncAllowedAtPath')}
                        value={values.syncAllowedAtPath}
                        validate={isValidRegExp}
                        onCommit={(value) => onChange('syncAllowedAtPath', value)}
                    />
                    <DeferredTextField
                        label={t('extension.settings.pages.syncAllowedAtHash')}
                        value={values.syncAllowedAtHash}
                        validate={isValidRegExp}
                        onCommit={(value) => onChange('syncAllowedAtHash', value)}
                    />
                </>
            )}
            <DeferredTextField
                label={t('extension.settings.pages.preferredVideoElementSelector')}
                value={values.preferredVideoElementSelector}
                validate={isValidCssSelector}
                onCommit={(value) => onChange('preferredVideoElementSelector', value)}
            />
            <DeferredTextField
                label={t('extension.settings.pages.ignoreVideoElementsSelector')}
                value={values.ignoreVideoElementsSelector}
                validate={isValidCssSelector}
                onCommit={(value) => onChange('ignoreVideoElementsSelector', value)}
            />
            {additionalControls}
            <SwitchLabelWithHoverEffect
                control={
                    <Switch
                        checked={values.searchShadowRootsForVideoElements}
                        onChange={(e) => onChange('searchShadowRootsForVideoElements', e.target.checked)}
                    />
                }
                label={t('extension.settings.pages.searchShadowRootsForVideoElements')}
                labelPlacement="start"
            />
            <SwitchLabelWithHoverEffect
                control={
                    <Switch
                        checked={values.allowVideoElementsWithBlankSrc}
                        onChange={(e) => onChange('allowVideoElementsWithBlankSrc', e.target.checked)}
                    />
                }
                label={t('extension.settings.pages.allowVideoElementsWithBlankSrc')}
                labelPlacement="start"
            />
            <SwitchLabelWithHoverEffect
                control={
                    <Switch
                        checked={values.videoSrcChangesIndicateNewVideo}
                        onChange={(e) => onChange('videoSrcChangesIndicateNewVideo', e.target.checked)}
                    />
                }
                label={t('extension.settings.pages.videoSrcChangesIndicateNewVideo')}
                labelPlacement="start"
            />
            {showSubtitleSyncFields && (
                <>
                    <SwitchLabelWithHoverEffect
                        control={
                            <Switch
                                checked={values.autoSyncEnabled}
                                onChange={(e) => onChange('autoSyncEnabled', e.target.checked)}
                            />
                        }
                        label={t('extension.settings.pages.autoSyncEnabled')}
                        labelPlacement="start"
                    />
                    {showAutoSyncFilters && (
                        <>
                            <DeferredTextField
                                label={t('extension.settings.pages.autoSyncVideoSrc')}
                                value={values.autoSyncVideoSrc}
                                validate={isValidRegExp}
                                onCommit={(value) => onChange('autoSyncVideoSrc', value)}
                            />
                            <DeferredTextField
                                label={t('extension.settings.pages.autoSyncElementId')}
                                value={values.autoSyncElementId}
                                onCommit={(value) => onChange('autoSyncElementId', value)}
                            />
                        </>
                    )}
                </>
            )}
        </>
    );
};

export default PageIntegrationFields;
