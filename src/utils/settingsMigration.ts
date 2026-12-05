import * as vscode from 'vscode';
import { log } from './logger';

/** Prefix of the settings this extension used before it was renamed to Boardline. */
export const LEGACY_SECTION = 'azureDevOps';
export const SECTION = 'boardline';

type Scope = { target: vscode.ConfigurationTarget; value: unknown };

/**
 * Picks the values to copy for one setting: each scope (user, workspace, folder) where the
 * old setting has a value and the new one doesn't. Never overwrites a value already set.
 */
export function valuesToCopy(
    legacy: { globalValue?: unknown; workspaceValue?: unknown } | undefined,
    current: { globalValue?: unknown; workspaceValue?: unknown } | undefined,
): Scope[] {
    const copies: Scope[] = [];
    if (legacy?.globalValue !== undefined && current?.globalValue === undefined) {
        copies.push({ target: vscode.ConfigurationTarget.Global, value: legacy.globalValue });
    }
    if (legacy?.workspaceValue !== undefined && current?.workspaceValue === undefined) {
        copies.push({ target: vscode.ConfigurationTarget.Workspace, value: legacy.workspaceValue });
    }
    return copies;
}

/**
 * Copies settings saved under the old `azureDevOps.*` names (from Boardline or the original
 * Azure DevOps Boards extension) to the matching `boardline.*` names, so people keep their
 * organization, project, teams and view choices after switching. The old values are left as
 * they are, so the original extension keeps working if it is still installed.
 */
export async function migrateLegacySettings(settingKeys: string[]): Promise<void> {
    const legacy = vscode.workspace.getConfiguration(LEGACY_SECTION);
    const current = vscode.workspace.getConfiguration(SECTION);
    let copied = 0;
    for (const key of settingKeys) {
        for (const { target, value } of valuesToCopy(legacy.inspect(key), current.inspect(key))) {
            if (target === vscode.ConfigurationTarget.Workspace && !vscode.workspace.workspaceFolders?.length) {
                continue;
            }
            try {
                await current.update(key, value, target);
                copied++;
            } catch (error) {
                log.warn(`Could not copy setting ${LEGACY_SECTION}.${key} to ${SECTION}.${key}: ${String(error)}`);
            }
        }
    }
    if (copied > 0) {
        log.info(`Copied ${copied} setting value(s) from ${LEGACY_SECTION}.* to ${SECTION}.*`);
    }
}

/** The setting names (without the section prefix) this extension contributes. */
export function contributedSettingKeys(packageJSON: { contributes?: { configuration?: { properties?: Record<string, unknown> } } }): string[] {
    const properties = packageJSON.contributes?.configuration?.properties ?? {};
    return Object.keys(properties)
        .filter(name => name.startsWith(`${SECTION}.`))
        .map(name => name.slice(SECTION.length + 1));
}
