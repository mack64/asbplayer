import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseIcon from '@mui/icons-material/Close';
import TuneIcon from '@mui/icons-material/Tune';
import type { GenericPageConfig, GenericParseType } from '@project/common/global-state';
import {
    matchingBuiltInPageKey,
    normalizeGenericPageConfig,
    normalizeGenericPageHost,
} from '@project/common/global-state';
import type { PageSettings } from '@project/common/settings';
import type { PageConfigMap } from '@project/common/components/SettingsForm';
import { pageMetadata } from '@project/common/pages';
import useConfirmation from '@project/common/hooks/use-confirmation';
import SwitchLabelWithHoverEffect from '@project/common/components/SwitchLabelWithHoverEffect';
import PageIntegrationFields from '@project/common/components/PageIntegrationFields';
import type { PageIntegrationFieldValues } from '@project/common/components/PageIntegrationFields';
import SettingsTextField from '@project/common/components/SettingsTextField';
import TableRowWithHoverEffect from '@project/common/components/TableRowWithHoverEffect';

export interface GenericPagesSettingsFormProps {
    open: boolean;
    loaded: boolean;
    pages: Record<string, GenericPageConfig>;
    pageConfigs: PageConfigMap;
    streamingPages: PageSettings;
    onClose: () => void;
    onPageChanged: (host: string, config: GenericPageConfig) => void;
    onPageRemoved: (host: string) => void;
}

const GenericPagesSettingsForm = ({
    open,
    loaded,
    pages,
    pageConfigs,
    streamingPages,
    onClose,
    onPageChanged,
    onPageRemoved,
}: GenericPagesSettingsFormProps) => {
    const { t } = useTranslation();
    const [editingHost, setEditingHost] = useState<string>();
    const [hasChanges, setHasChanges] = useState(false);
    const [newHostInput, setNewHostInput] = useState('');
    const [newHostError, setNewHostError] = useState<string>();

    const sortedHosts = useMemo(() => Object.keys(pages).sort((a, b) => a.localeCompare(b)), [pages]);
    const editingConfig = editingHost ? pages[editingHost] : undefined;
    const editingBuiltInKey = editingHost
        ? matchingBuiltInPageKey(editingHost, pageConfigs, streamingPages)
        : undefined;

    const {
        confirming: confirmingDelete,
        confirm: confirmDelete,
        reset: resetDeleteConfirmation,
    } = useConfirmation(() => {
        if (!editingHost) return;
        const hostToDelete = editingHost;
        setEditingHost(undefined);
        setHasChanges(false);
        onPageRemoved(hostToDelete);
    });

    useEffect(() => {
        if (!open) {
            setEditingHost(undefined);
            setHasChanges(false);
            setNewHostInput('');
            setNewHostError(undefined);
            resetDeleteConfirmation();
        }
    }, [open, resetDeleteConfirmation]);

    const openEditor = (host: string, changed: boolean) => {
        resetDeleteConfirmation();
        setEditingHost(host);
        setHasChanges(changed);
    };

    const closeEditor = () => {
        resetDeleteConfirmation();
        setEditingHost(undefined);
        setHasChanges(false);
    };

    const validateNewHost = (rawInput: string) => {
        const normalizedHost = normalizeGenericPageHost(rawInput);
        if (!normalizedHost) return { error: t('extension.settings.pages.invalidHost') };

        const builtInKey = matchingBuiltInPageKey(normalizedHost, pageConfigs, streamingPages);
        if (builtInKey) {
            return {
                error: t('extension.settings.pages.handledByBuiltInIntegration', {
                    site: pageMetadata[builtInKey].title,
                }),
            };
        }

        if (normalizedHost in pages) return { error: t('extension.settings.pages.hostAlreadyConfigured') };

        return { host: normalizedHost };
    };

    const handleAddHost = () => {
        if (!loaded) return;
        const result = validateNewHost(newHostInput);
        if (result.error || !result.host) {
            setNewHostError(result.error);
            return;
        }

        onPageChanged(result.host, { parse: 'base' });
        setNewHostInput('');
        setNewHostError(undefined);
        openEditor(result.host, true);
    };

    const updateEditingConfig = (nextConfig: GenericPageConfig) => {
        if (!editingHost) return;
        setHasChanges(true);
        onPageChanged(editingHost, normalizeGenericPageConfig(nextConfig));
    };

    const handleParseChange = (parse: GenericParseType) => {
        if (!editingConfig) return;
        updateEditingConfig({ ...editingConfig, parse });
    };

    const handleFieldChange = <K extends keyof PageIntegrationFieldValues>(
        key: K,
        value: PageIntegrationFieldValues[K]
    ) => {
        if (!editingConfig) return;
        const nextConfig: GenericPageConfig = { ...editingConfig };

        switch (key) {
            case 'syncAllowedAtPath':
                nextConfig.syncAllowedAtPath = value as string;
                break;
            case 'syncAllowedAtHash':
                nextConfig.syncAllowedAtHash = value as string;
                break;
            case 'preferredVideoElementSelector':
                nextConfig.preferredVideoElementSelector = value as string;
                break;
            case 'ignoreVideoElementsSelector':
                nextConfig.ignoreVideoElements = value ? { selector: value as string } : undefined;
                break;
            case 'searchShadowRootsForVideoElements': {
                const checked = value as boolean;
                const defaultShadowRoots = editingConfig.parse === 'aggressive';
                nextConfig.searchShadowRootsForVideoElements = checked === defaultShadowRoots ? undefined : checked;
                break;
            }
            case 'allowVideoElementsWithBlankSrc':
                nextConfig.allowVideoElementsWithBlankSrc = (value as boolean) ? true : undefined;
                break;
            case 'videoSrcChangesIndicateNewVideo':
                nextConfig.videoSrcChangesIndicateNewVideo = (value as boolean) ? true : undefined;
                break;
            case 'autoSyncEnabled':
                nextConfig.autoSync = {
                    ...editingConfig.autoSync,
                    enabled: (value as boolean) ? true : undefined,
                };
                break;
            case 'autoSyncVideoSrc':
                nextConfig.autoSync = {
                    ...editingConfig.autoSync,
                    videoSrc: value as string,
                };
                break;
            case 'autoSyncElementId':
                nextConfig.autoSync = {
                    ...editingConfig.autoSync,
                    elementId: value as string,
                };
                break;
        }

        updateEditingConfig(nextConfig);
    };

    if (editingHost && editingConfig) {
        const genericEnabled = editingConfig.parse !== 'off';
        const fieldValues: PageIntegrationFieldValues = {
            syncAllowedAtPath: editingConfig.syncAllowedAtPath ?? '',
            syncAllowedAtHash: editingConfig.syncAllowedAtHash ?? '',
            preferredVideoElementSelector: editingConfig.preferredVideoElementSelector ?? '',
            ignoreVideoElementsSelector: editingConfig.ignoreVideoElements?.selector ?? '',
            searchShadowRootsForVideoElements:
                editingConfig.searchShadowRootsForVideoElements ?? editingConfig.parse === 'aggressive',
            allowVideoElementsWithBlankSrc: editingConfig.allowVideoElementsWithBlankSrc ?? false,
            videoSrcChangesIndicateNewVideo: editingConfig.videoSrcChangesIndicateNewVideo ?? false,
            autoSyncEnabled: editingConfig.autoSync?.enabled ?? false,
            autoSyncVideoSrc: editingConfig.autoSync?.videoSrc ?? '',
            autoSyncElementId: editingConfig.autoSync?.elementId ?? '',
        };

        return (
            <Dialog fullWidth open={open} onClose={onClose}>
                <Toolbar>
                    <IconButton edge="start" onClick={closeEditor} sx={{ mr: 1 }}>
                        <ArrowBackIcon />
                    </IconButton>
                    <Typography variant="h6" sx={{ flexGrow: 1 }} noWrap>
                        {editingHost}
                    </Typography>
                    <IconButton edge="end" onClick={onClose}>
                        <CloseIcon />
                    </IconButton>
                </Toolbar>
                <DialogContent>
                    <Stack spacing={1}>
                        {editingBuiltInKey ? (
                            <Alert severity="warning">
                                {t('extension.settings.pages.handledByBuiltInIntegration', {
                                    site: pageMetadata[editingBuiltInKey].title,
                                })}
                            </Alert>
                        ) : (
                            <>
                                {hasChanges && <Alert severity="info">{t('info.refreshForChangesToTakeEffect')}</Alert>}
                                <SwitchLabelWithHoverEffect
                                    control={
                                        <Switch
                                            checked={genericEnabled}
                                            disabled={editingConfig.parse === 'aggressive'}
                                            onChange={(e) => handleParseChange(e.target.checked ? 'base' : 'off')}
                                        />
                                    }
                                    label={t('extension.videoDataSync.genericPage')}
                                    labelPlacement="start"
                                />
                                {genericEnabled && (
                                    <SwitchLabelWithHoverEffect
                                        control={
                                            <Switch
                                                checked={editingConfig.parse === 'aggressive'}
                                                onChange={(e) =>
                                                    handleParseChange(e.target.checked ? 'aggressive' : 'base')
                                                }
                                            />
                                        }
                                        label={t('extension.videoDataSync.aggressiveGenericPage')}
                                        labelPlacement="start"
                                    />
                                )}
                                <PageIntegrationFields
                                    key={editingHost}
                                    values={fieldValues}
                                    showSubtitleSyncFields={genericEnabled}
                                    onChange={handleFieldChange}
                                />
                            </>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button color="error" onClick={confirmDelete}>
                        {t(confirmingDelete ? 'action.confirm' : 'action.delete')}
                    </Button>
                    <Box sx={{ flexGrow: 1 }} />
                    <Button onClick={closeEditor}>{t('action.ok')}</Button>
                </DialogActions>
            </Dialog>
        );
    }

    return (
        <Dialog fullWidth open={open} onClose={onClose}>
            <Toolbar>
                <Typography variant="h6" sx={{ flexGrow: 1 }}>
                    {t('extension.settings.pages.allOtherSites')}
                </Typography>
                <IconButton edge="end" onClick={onClose}>
                    <CloseIcon />
                </IconButton>
            </Toolbar>
            <DialogContent>
                <Stack spacing={2}>
                    <SettingsTextField
                        label={t('extension.settings.pages.siteHost')}
                        placeholder="example.com"
                        disabled={!loaded}
                        value={newHostInput}
                        error={Boolean(newHostError)}
                        helperText={newHostError}
                        slotProps={{
                            input: {
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton disabled={!loaded || !newHostInput.trim()} onClick={handleAddHost}>
                                            <AddIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            },
                        }}
                        onChange={(e) => {
                            setNewHostInput(e.target.value);
                            if (newHostError) setNewHostError(undefined);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddHost();
                            }
                        }}
                    />
                    {sortedHosts.length > 0 && (
                        <TableContainer variant="outlined" component={Paper} style={{ height: 'auto' }}>
                            <Table size="small">
                                <TableBody>
                                    {sortedHosts.map((host) => {
                                        const builtInKey = matchingBuiltInPageKey(host, pageConfigs, streamingPages);

                                        return (
                                            <TableRowWithHoverEffect
                                                key={host}
                                                sx={builtInKey ? { opacity: 0.6 } : undefined}
                                                onClick={() => openEditor(host, false)}
                                            >
                                                <TableCell align="left">
                                                    <Typography variant="body2">{host}</Typography>
                                                    {builtInKey && (
                                                        <Typography variant="caption" color="text.secondary">
                                                            {t('extension.settings.pages.handledByBuiltInIntegration', {
                                                                site: pageMetadata[builtInKey].title,
                                                            })}
                                                        </Typography>
                                                    )}
                                                </TableCell>
                                                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                                                    <IconButton
                                                        aria-label={host}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            openEditor(host, false);
                                                        }}
                                                    >
                                                        <TuneIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRowWithHoverEffect>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t('action.ok')}</Button>
            </DialogActions>
        </Dialog>
    );
};

export default GenericPagesSettingsForm;
