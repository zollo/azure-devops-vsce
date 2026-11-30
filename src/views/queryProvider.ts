import * as vscode from 'vscode';
import { log } from '../utils/logger';
import { AuthenticationManager } from '../authentication/authenticationManager';
import { LIST_FIELDS, MAX_IDS_PER_REQUEST } from '../utils/workItemBatches';
import { applyLoadError, describeKeptLoadError, LoadErrorInfo } from './loadErrors';
import { WorkItem } from '../models/workItem';
import { decorateWorkItemRow } from './workItemTreeItems';
import { azureDevOps } from '../services/azureDevOpsService';
import { resultKey, sharedLastGoodResults } from '../utils/lastGoodResults';

export interface Query {
    id: string;
    name: string;
    path: string;
    isFolder: boolean;
    hasChildren: boolean;
    children?: Query[];
    queryType?: string;
    wiql?: string;
}

/** Tells the person a query couldn't run, offering Sign In Again when that is the fix. */
function showQueryProblem(info: LoadErrorInfo, severity: 'warning' | 'error'): void {
    const actions = info.signInAgain ? ['Sign In Again'] : [];
    const shown = severity === 'warning'
        ? vscode.window.showWarningMessage(info.label, ...actions)
        : vscode.window.showErrorMessage(info.label, ...actions);
    void Promise.resolve(shown).then(choice => {
        if (choice === 'Sign In Again') {
            void vscode.commands.executeCommand('azureDevOps.reauthenticate');
        }
    });
}

export class QueryProvider implements vscode.TreeDataProvider<QueryTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<QueryTreeItem | undefined | void> = new vscode.EventEmitter<QueryTreeItem | undefined | void>();
    readonly onDidChangeTreeData: vscode.Event<QueryTreeItem | undefined | void> = this._onDidChangeTreeData.event;

    private context: vscode.ExtensionContext;
    private authenticationManager: AuthenticationManager;
    private queries: Query[] = [];
    private queryResults: Map<string, WorkItem[]> = new Map();

    constructor(context: vscode.ExtensionContext, authenticationManager: AuthenticationManager) {
        this.context = context;
        this.authenticationManager = authenticationManager;
    }

    private queriesError: unknown;
    /** When the queries still shown were loaded, if they are kept after a failed load. */
    private queriesKeptSince: number | undefined;

    refresh(): void {
        // getChildren reloads the queries; loading here as well made every refresh fetch them twice
        this._onDidChangeTreeData.fire();
    }

    private async loadQueries(): Promise<void> {
        this.queriesError = undefined;
        this.queriesKeptSince = undefined;
        if (!this.authenticationManager.isConnected()) {
            this.queries = [];
            return;
        }

        try {
            const axiosInstance = this.authenticationManager.getAxiosInstance();
            const config = this.authenticationManager.getConfig();

            if (!axiosInstance || !config?.defaultProject) {
                this.queries = [];
                return;
            }

            // Get query folders and queries. An empty answer right after a full one is retried,
            // then the last list is kept; so is the last list when the load fails.
            const guardKey = resultKey('queries', config.organizationUrl, config.defaultProject);
            const { items, error, savedAt } = await sharedLastGoodResults.loadKeepingLastOnError<any>(guardKey, 'Queries', async () => {
                const response = await axiosInstance.get(
                    `/${encodeURIComponent(config.defaultProject!)}/_apis/wit/queries`,
                    {
                        params: {
                            '$depth': 2,
                            '$expand': 'all'
                        }
                    }
                );
                return response.data?.value || [];
            });

            this.queries = this.parseQueryHierarchy(items);
            if (error) {
                this.queriesError = error;
                this.queriesKeptSince = savedAt;
            }
        } catch (error: any) {
            log.error('Failed to load queries:', error?.message || error);
            this.queries = [];
            this.queriesError = error;
        }
    }

    private parseQueryHierarchy(items: any[]): Query[] {
        return items.map(item => ({
            id: item.id,
            name: item.name,
            path: item.path,
            isFolder: item.isFolder || false,
            hasChildren: item.hasChildren || false,
            children: item.children ? this.parseQueryHierarchy(item.children) : undefined,
            queryType: item.queryType,
            wiql: item.wiql
        }));
    }

    getTreeItem(element: QueryTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: QueryTreeItem): Promise<QueryTreeItem[]> {
        if (!this.authenticationManager.isConnected()) {
            return [];
        }

        if (!element) {
            // Root level - show query folders
            await this.loadQueries();

            if (this.queriesError) {
                const errorRow = applyLoadError(
                    new QueryTreeItem('', vscode.TreeItemCollapsibleState.None),
                    describeKeptLoadError(this.queriesError, 'queries', this.queriesKeptSince),
                    'azureDevOps.refreshQueries'
                );
                if (this.queriesKeptSince === undefined || this.queries.length === 0) {
                    return [errorRow];
                }
                return [errorRow, ...this.queries.map(query => this.createQueryTreeItem(query))];
            }

            if (this.queries.length === 0) {
                return [new QueryTreeItem('No queries found', vscode.TreeItemCollapsibleState.None)];
            }

            return this.queries.map(query => this.createQueryTreeItem(query));
        } else if (element.contextValue === 'queryFolder' && element.query?.children) {
            // Show child queries
            return element.query.children.map(query => this.createQueryTreeItem(query));
        } else if (element.contextValue === 'queryResults') {
            // Show query results
            const results = this.queryResults.get(element.queryId || '');
            if (!results || results.length === 0) {
                return [new QueryTreeItem('No results', vscode.TreeItemCollapsibleState.None)];
            }

            return results.map(item => {
                const treeItem = decorateWorkItemRow(new QueryTreeItem('', vscode.TreeItemCollapsibleState.None), item);
                treeItem.workItemId = item.id;
                return treeItem;
            });
        }

        return [];
    }

    private createQueryTreeItem(query: Query): QueryTreeItem {
        const isFolder = query.isFolder || query.hasChildren;
        const collapsibleState = isFolder
            ? vscode.TreeItemCollapsibleState.Collapsed
            : vscode.TreeItemCollapsibleState.None;

        const command = isFolder ? undefined : {
            command: 'azureDevOps.runQuery',
            title: 'Run Query',
            arguments: [query]
        };

        const treeItem = new QueryTreeItem(query.name, collapsibleState, command);

        if (isFolder) {
            treeItem.contextValue = 'queryFolder';
            treeItem.iconPath = new vscode.ThemeIcon('folder');
        } else {
            treeItem.contextValue = 'query';
            treeItem.iconPath = new vscode.ThemeIcon('search');
        }

        treeItem.query = query;
        treeItem.tooltip = query.path;

        return treeItem;
    }

    async runQuery(query: Query): Promise<WorkItem[]> {
        if (!this.authenticationManager.isConnected()) {
            return [];
        }

        try {
            const axiosInstance = this.authenticationManager.getAxiosInstance();
            const config = this.authenticationManager.getConfig();

            if (!axiosInstance || !config?.defaultProject) {
                return [];
            }

            // Run the query. An empty answer right after a full one is retried, then the last list is kept.
            const guardKey = resultKey('query-results', config.organizationUrl, config.defaultProject, query.id);
            const { items: results, error, savedAt } = await sharedLastGoodResults.loadKeepingLastOnError<WorkItem>(guardKey, `Query "${query.name}"`, async () => {
                const response = await axiosInstance.get(
                    `/${encodeURIComponent(config.defaultProject!)}/_apis/wit/wiql/${query.id}`,
                    { params: { '$top': MAX_IDS_PER_REQUEST } }
                );
                return this.loadQueryWorkItems(response.data?.workItems);
            });
            this.queryResults.set(query.id, results);
            if (error) {
                // Show the last results, and say why they may be out of date
                showQueryProblem(describeKeptLoadError(error, `query "${query.name}"`, savedAt), 'warning');
            }

            return results;
        } catch (error) {
            log.error('Failed to run query:', error);
            showQueryProblem(describeKeptLoadError(error, `query "${query.name}"`), 'error');
            return [];
        }
    }

    /** Loads the first 200 work items a WIQL answer refers to, in its order. */
    private loadQueryWorkItems(workItemRefs: Array<{ id?: unknown }> | undefined): Promise<WorkItem[]> {
        const ids = (workItemRefs || [])
            .map(ref => ref?.id)
            .filter((id): id is number => typeof id === 'number')
            .slice(0, MAX_IDS_PER_REQUEST);
        return azureDevOps().getWorkItems<WorkItem>(ids, { fields: LIST_FIELDS });
    }

    async runCustomQuery(wiql: string): Promise<WorkItem[]> {
        if (!this.authenticationManager.isConnected()) {
            return [];
        }

        try {
            const axiosInstance = this.authenticationManager.getAxiosInstance();
            const config = this.authenticationManager.getConfig();

            if (!axiosInstance || !config?.defaultProject) {
                return [];
            }

            const guardKey = resultKey('custom-query', config.organizationUrl, config.defaultProject, wiql);
            const { items } = await sharedLastGoodResults.loadKeepingLastOnError<WorkItem>(guardKey, 'Custom query', async () => {
                const response = await axiosInstance.post(
                    `/${encodeURIComponent(config.defaultProject!)}/_apis/wit/wiql`,
                    { query: wiql },
                    { params: { '$top': MAX_IDS_PER_REQUEST } }
                );
                return this.loadQueryWorkItems(response.data?.workItems);
            });
            return items;
        } catch (error) {
            log.error('Failed to run custom query:', error);
            return [];
        }
    }
}

export class QueryTreeItem extends vscode.TreeItem {
    public query?: Query;
    public queryId?: string;
    public workItemId?: number;

    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly command?: vscode.Command
    ) {
        super(label, collapsibleState);
    }
}
