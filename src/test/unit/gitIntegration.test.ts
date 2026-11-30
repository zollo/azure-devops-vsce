import { mock, resetMock } from './vscodeMock';
import { test, beforeEach, after } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { GitIntegration, runGit } from '../../gitIntegration/gitIntegration';

const roots: string[] = [];

async function tempRepo(): Promise<string> {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ado-git-'));
    roots.push(root);
    await runGit(['init', '-q', '-b', 'main'], root);
    await runGit(['config', 'user.name', 'Test'], root);
    await runGit(['config', 'user.email', 'test@example.com'], root);
    await runGit(['config', 'commit.gpgsign', 'false'], root);
    return root;
}

async function lastMessage(root: string): Promise<string> {
    return (await runGit(['log', '-1', '--pretty=%B'], root)).stdout.trim();
}

beforeEach(() => {
    resetMock();
    // notifySuccess uses the status bar, which the mock doesn't have.
    mock.settings['azureDevOps.showNotifications'] = false;
});

after(() => {
    for (const root of roots) {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('commits a message with quotes and shell characters exactly as typed', async () => {
    const root = await tempRepo();
    fs.writeFileSync(path.join(root, 'a.txt'), 'a');
    const git = new GitIntegration(root);
    assert.equal(await git.stageFiles([]), true);

    const message = 'Fix "login" button; don\'t $(touch pwned) `id` & echo hi';
    assert.equal(await git.commitWithWorkItemLink(42, message), true);

    assert.equal(await lastMessage(root), `#42 ${message}`);
    assert.equal(fs.existsSync(path.join(root, 'pwned')), false);
    assert.deepEqual(mock.errorMessages, []);
});

test('stages named files, including ones with spaces', async () => {
    const root = await tempRepo();
    fs.writeFileSync(path.join(root, 'my notes.txt'), 'x');
    fs.writeFileSync(path.join(root, 'other.txt'), 'y');
    const git = new GitIntegration(root);

    assert.equal(await git.stageFiles(['my notes.txt']), true);
    const staged = (await runGit(['diff', '--cached', '--name-only'], root)).stdout.trim();
    assert.equal(staged, 'my notes.txt');
});

test('creates a branch and reads work item IDs from its name', async () => {
    const root = await tempRepo();
    fs.writeFileSync(path.join(root, 'a.txt'), 'a');
    const git = new GitIntegration(root);
    await git.stageFiles([]);
    await git.commitWithWorkItemLink(1, 'initial');

    assert.equal(await git.createBranch('feature/1234-fix-login', 'main'), true);
    assert.equal(await git.getCurrentBranch(), 'feature/1234-fix-login');
    assert.deepEqual(await git.getWorkItemIdsFromBranch(), [1234]);
    assert.equal(await git.isGitRepository(), true);
});

test('reports recent commits with hash, subject and date', async () => {
    const root = await tempRepo();
    fs.writeFileSync(path.join(root, 'a.txt'), 'a');
    const git = new GitIntegration(root);
    await git.stageFiles([]);
    await git.commitWithWorkItemLink(7, 'first | with a pipe');

    const commits = await git.getRecentCommits(5);
    assert.equal(commits.length, 1);
    assert.equal(commits[0].message, '#7 first | with a pipe');
    assert.match(commits[0].hash, /^[0-9a-f]{40}$/);
    assert.match(commits[0].date, /^\d{4}-\d{2}-\d{2}$/);
});

test('refuses branch names that git would read as options', async () => {
    const root = await tempRepo();
    fs.writeFileSync(path.join(root, 'a.txt'), 'a');
    const git = new GitIntegration(root);
    await git.stageFiles([]);
    await git.commitWithWorkItemLink(1, 'initial');

    assert.equal(await git.createBranch('--orphan', 'main'), false);
    assert.equal(await git.createBranch('feature/x', '-q'), false);
    assert.equal(await git.pushToRemote('--force'), false);
    assert.equal(await git.getCurrentBranch(), 'main');
    assert.equal(mock.errorMessages.length, 3);
});
