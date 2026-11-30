import * as vscode from 'vscode';
import { log } from '../utils/logger';
import { notifySuccess } from '../utils/notify';
import * as child_process from 'child_process';
import { promisify } from 'util';

const execFile = promisify(child_process.execFile);

/**
 * Runs git with an argument list, without a shell, so commit messages, branch names and paths
 * are passed through as-is: quotes, `$`, backticks and spaces can't break or change the command.
 */
export function runGit(args: string[], cwd: string): Promise<{ stdout: string; stderr: string }> {
    return execFile('git', args, { cwd, maxBuffer: 10 * 1024 * 1024 });
}

/** Separates fields in `git log` output; it can't appear in a commit subject. */
const FIELD_SEP = '\x1f';

/**
 * Throws if a branch name would be read by git as an option (for example "--orphan"). Names come
 * from users and work item titles, and git has no `--` for branch arguments of checkout or push.
 */
function assertBranchName(name: string): void {
    if (!name || name.startsWith('-')) {
        throw new Error(`Invalid branch name: "${name}"`);
    }
}

export class GitIntegration {
    private workspaceRoot: string;

    constructor(workspaceRoot?: string) {
        this.workspaceRoot = workspaceRoot ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    }

    private git(...args: string[]): Promise<{ stdout: string; stderr: string }> {
        return runGit(args, this.workspaceRoot);
    }

    async getCurrentBranch(): Promise<string | null> {
        try {
            const { stdout } = await this.git('branch', '--show-current');
            return stdout.trim();
        } catch (error) {
            log.error('Failed to get current branch:', error);
            return null;
        }
    }

    async createBranch(branchName: string, fromBranch: string = 'main'): Promise<boolean> {
        try {
            assertBranchName(branchName);
            assertBranchName(fromBranch);
            await this.git('checkout', '-b', branchName, fromBranch);
            notifySuccess(`Created and switched to branch: ${branchName}`);
            return true;
        } catch (error) {
            log.error('Failed to create branch:', error);
            vscode.window.showErrorMessage(`Failed to create branch: ${error}`);
            return false;
        }
    }

    async commitWithWorkItemLink(workItemId: number, message: string): Promise<boolean> {
        try {
            const commitMessage = `#${workItemId} ${message}`;
            await this.git('commit', '-m', commitMessage);
            notifySuccess(`Committed with work item link: #${workItemId}`);
            return true;
        } catch (error) {
            log.error('Failed to commit:', error);
            vscode.window.showErrorMessage(`Failed to commit: ${error}`);
            return false;
        }
    }

    async getUncommittedChanges(): Promise<string[]> {
        try {
            const { stdout } = await this.git('status', '--porcelain');
            return stdout.split('\n').filter(line => line.trim());
        } catch (error) {
            log.error('Failed to get uncommitted changes:', error);
            return [];
        }
    }

    async stageFiles(files: string[]): Promise<boolean> {
        try {
            if (files.length === 0) {
                await this.git('add', '.');
            } else {
                await this.git('add', '--', ...files);
            }
            return true;
        } catch (error) {
            log.error('Failed to stage files:', error);
            return false;
        }
    }

    async getWorkItemIdsFromBranch(): Promise<number[]> {
        const branchName = await this.getCurrentBranch();
        if (!branchName) {
            return [];
        }

        // Extract work item IDs from branch name (e.g., feature/123-some-feature)
        const matches = branchName.match(/(\d+)/g);
        if (!matches) {
            return [];
        }

        return matches.map(match => parseInt(match, 10)).filter(id => !isNaN(id));
    }

    async getRecentCommits(limit: number = 10): Promise<Array<{ hash: string; message: string; date: string }>> {
        try {
            const { stdout } = await this.git(
                'log', '--pretty=format:%H%x1f%s%x1f%ad', '--date=short', '-n', String(limit)
            );

            return stdout.split('\n')
                .filter(line => line.trim())
                .map(line => {
                    const [hash, message, date] = line.split(FIELD_SEP);
                    return { hash, message, date };
                });
        } catch (error) {
            log.error('Failed to get recent commits:', error);
            return [];
        }
    }

    async isGitRepository(): Promise<boolean> {
        try {
            await this.git('rev-parse', '--git-dir');
            return true;
        } catch (error) {
            return false;
        }
    }

    async getRepositoryUrl(): Promise<string | null> {
        try {
            const { stdout } = await this.git('config', '--get', 'remote.origin.url');
            return stdout.trim();
        } catch (error) {
            log.error('Failed to get repository URL:', error);
            return null;
        }
    }

    async pushToRemote(branchName?: string): Promise<boolean> {
        try {
            const branch = branchName || await this.getCurrentBranch();
            if (!branch) {
                vscode.window.showErrorMessage('No branch to push');
                return false;
            }

            assertBranchName(branch);
            await this.git('push', 'origin', branch);
            notifySuccess(`Pushed ${branch} to remote`);
            return true;
        } catch (error) {
            log.error('Failed to push:', error);
            vscode.window.showErrorMessage(`Failed to push: ${error}`);
            return false;
        }
    }

    async createPullRequest(title: string, description: string, targetBranch: string = 'main'): Promise<boolean> {
        try {
            const currentBranch = await this.getCurrentBranch();
            if (!currentBranch) {
                vscode.window.showErrorMessage('Not on a git branch');
                return false;
            }

            // First push the branch
            await this.pushToRemote(currentBranch);

            // Note: Creating a PR via CLI depends on the git hosting service
            // For Azure DevOps, we would need to use the REST API
            vscode.window.showInformationMessage(
                `Ready to create PR: ${title}\n` +
                `From: ${currentBranch}\n` +
                `To: ${targetBranch}\n\n` +
                `Please create the PR in Azure DevOps web interface.`
            );

            return true;
        } catch (error) {
            log.error('Failed to create pull request:', error);
            vscode.window.showErrorMessage(`Failed to create pull request: ${error}`);
            return false;
        }
    }

    dispose(): void {
        // Clean up any resources
    }
}