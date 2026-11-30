import * as vscode from 'vscode';
import { log } from '../utils/logger';
import { AuthenticationManager } from '../authentication/authenticationManager';
import { WorkItemTypeEnum } from '../models/workItem';
import { applyLoadError, describeLoadError, staleLabel } from './loadErrors';
import { azureDevOps } from '../services/azureDevOpsService';
import { KeptResult, resultKey, sharedLastGoodResults } from '../utils/lastGoodResults';
import { LIST_FIELDS } from '../utils/workItemBatches';
import { decorateWorkItemRow } from './workItemTreeItems';

export class BacklogProvider implements vscode.TreeDataProvider<BacklogTreeItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<BacklogTreeItem | undefined | void>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    constructor(
        private context: vscode.ExtensionContext,
        private authenticationManager: AuthenticationManager
    ) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: BacklogTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: BacklogTreeItem): Promise<BacklogTreeItem[]> {
        if (!this.authenticationManager.isConnected()) {
            return [];
        }

        const config = this.authenticationManager.getConfig();
        if (!config?.defaultProject || !config?.defaultTeam) {
            return [];
        }

        const axiosInstance = this.authenticationManager.getAxiosInstance();
        if (!axiosInstance) return [];

        try {
            if (!element) {
                // Get backlog levels. An empty answer right after a full one is retried, then the last list is kept.
                const levelsKey = resultKey('backlog-levels', config.organizationUrl, config.defaultProject, config.defaultTeam);
                const levels = await sharedLastGoodResults.loadKeepingLastOnError<any>(levelsKey, 'Backlog levels', async () => {
                    const response = await axiosInstance.get(
                        `/${encodeURIComponent(config.defaultProject!)}/${encodeURIComponent(config.defaultTeam!)}/_apis/work/backlogs`,
                        { params: { 'api-version': '7.0' } }
                    );
                    return response.data?.value || [];
                });
                const rows = levels.items.map((backlog: any) => {
                    const item = new BacklogTreeItem(
                        backlog.name,
                        vscode.TreeItemCollapsibleState.Collapsed
                    );
                    item.backlogId = backlog.id;
                    item.contextValue = 'backlog';
                    item.iconPath = new vscode.ThemeIcon('list-tree');
                    return item;
                });
                return this.withKeptNotice(rows, levels, 'backlogs');
            } else if (element.contextValue === 'backlog') {
                // Get work items for this backlog
                const itemsKey = resultKey('backlog-items', config.organizationUrl, config.defaultProject, config.defaultTeam, element.backlogId);
                const loaded = await sharedLastGoodResults.loadKeepingLastOnError<any>(itemsKey, 'Backlog work items', async () => {
                    const response = await axiosInstance.get(
                        `/${encodeURIComponent(config.defaultProject!)}/${encodeURIComponent(config.defaultTeam!)}/_apis/work/backlogs/${element.backlogId}/workItems`,
                        { params: { 'api-version': '7.0' } }
                    );
                    const workItemIds: number[] = (response.data?.workItems || []).slice(0, 100).map((wi: any) => wi.target?.id).filter((id: unknown) => typeof id === 'number');
                    return azureDevOps().getWorkItems(workItemIds, { fields: LIST_FIELDS });
                });
                const workItems = loaded.items;
                if (workItems.length === 0) {
                    return [new BacklogTreeItem('No work items', vscode.TreeItemCollapsibleState.None)];
                }
                const rows = workItems.map((item: any) => {
                    const treeItem = decorateWorkItemRow(new BacklogTreeItem('', vscode.TreeItemCollapsibleState.None), item, {
                        iconPath: this.getIconForWorkItemType(item.fields['System.WorkItemType'])
                    });
                    treeItem.workItemId = item.id;
                    return treeItem;
                });
                return this.withKeptNotice(rows, loaded, 'backlog items');
            }
        } catch (error) {
            log.error('Failed to load backlogs:', error);
            return [applyLoadError(
                new BacklogTreeItem('', vscode.TreeItemCollapsibleState.None),
                describeLoadError(error, element ? 'backlog items' : 'backlogs'),
                'azureDevOps.refreshBacklogs'
            )];
        }

        return [];
    }

    /**
     * When a load failed but earlier rows are kept, puts an error row above them that says how
     * old they are and offers a retry or Sign In Again.
     */
    private withKeptNotice(rows: BacklogTreeItem[], result: KeptResult<unknown>, what: string): BacklogTreeItem[] {
        if (!result.error) {
            return rows;
        }
        const info = describeLoadError(result.error, what);
        const label = result.savedAt !== undefined ? staleLabel(info, result.savedAt) : info.label;
        const notice = applyLoadError(new BacklogTreeItem('', vscode.TreeItemCollapsibleState.None), { ...info, label }, 'azureDevOps.refreshBacklogs');
        return [notice, ...rows];
    }

    private getIconForWorkItemType(type: string): vscode.ThemeIcon | { light: vscode.Uri; dark: vscode.Uri } {
        switch (type) {
            case WorkItemTypeEnum.UserStory: {
                const userStoryIconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'icon_user_story.svg');
                return { light: userStoryIconPath, dark: userStoryIconPath };
            }
            case WorkItemTypeEnum.Task: {
                const taskIconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'task-clipboard-yellow.svg');
                return { light: taskIconPath, dark: taskIconPath };
            }
            case WorkItemTypeEnum.Bug: {
                const bugIconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'icon_bug.svg');
                return { light: bugIconPath, dark: bugIconPath };
            }
            case WorkItemTypeEnum.Epic: {
                const epicIconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'epic-crown-orange.svg');
                return { light: epicIconPath, dark: epicIconPath };
            }
            case WorkItemTypeEnum.Feature: {
                const featureIconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'icon_feature.svg');
                return { light: featureIconPath, dark: featureIconPath };
            }
            case WorkItemTypeEnum.Issue: {
                const issueIconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'issue-clipboard-green.svg');
                return { light: issueIconPath, dark: issueIconPath };
            }
            default:
                return new vscode.ThemeIcon('circle');
        }
    }
}

export class BacklogTreeItem extends vscode.TreeItem {
    public backlogId?: string;
    public workItemId?: number;

    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly command?: vscode.Command
    ) {
        super(label, collapsibleState);
    }
}
