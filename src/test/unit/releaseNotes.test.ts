import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import { buildReleaseNotes, decideStartupView, MAX_HIGHLIGHTS, parseChangelog, releaseId } from '../../onboarding/releaseNotes';

const notes = { version: '0.8.2', highlights: [] };
const current = releaseId(notes);

const CHANGELOG = [
    '# Changelog',
    '',
    '## [0.8.2](https://github.com/o/r/compare/v0.8.1...v0.8.2) (2026-11-30)',
    '',
    '',
    '### Fixed',
    '',
    '* keep Sprint results on screen when a refresh fails ([#36](https://github.com/o/r/issues/36)) ([83cfd54](https://github.com/o/r/commit/83cfd54))',
    '',
    '## [0.8.0](https://github.com/o/r/compare/v0.7.1...v0.8.0) (2026-11-30)',
    '',
    '### Added',
    '',
    '* **work-items:** show items assigned to me by default ([#28](https://github.com/o/r/issues/28)) ([ea23e57](https://github.com/o/r/commit/ea23e57))',
    '',
    '### Fixed',
    '',
    '* keep showing results when Azure DevOps returns an empty list ([#29](https://github.com/o/r/issues/29)) ([fdbf93a](https://github.com/o/r/commit/fdbf93a))',
    '',
    '## [0.3.0] - 2026-11-13',
    '',
    '### Changed',
    '- Renamed to **ADO Boards** and moved to the [zollo/azure-devops-vsce](https://github.com/zollo/azure-devops-vsce) repository',
    '',
    '### Technical Changes',
    '- Bundled with esbuild',
    ''
].join('\r\n');

test('new installs and empty configurations get the wizard', () => {
    assert.equal(decideStartupView({ configured: false, onboardingDismissed: false, lastShownRelease: undefined }, notes), 'onboarding');
    // Even when this release's notes were already shown.
    assert.equal(decideStartupView({ configured: false, onboardingDismissed: false, lastShownRelease: current }, notes), 'onboarding');
});

test('a skipped wizard stays skipped', () => {
    assert.equal(decideStartupView({ configured: false, onboardingDismissed: true, lastShownRelease: 'v0.0.1' }, notes), 'none');
});

test('configured users get What\'s new once per release', () => {
    assert.equal(decideStartupView({ configured: true, onboardingDismissed: false, lastShownRelease: 'nov-2026-v0.3.0-ado-boards' }, notes), 'whatsNew');
    assert.equal(decideStartupView({ configured: true, onboardingDismissed: true, lastShownRelease: undefined }, notes), 'whatsNew');
    assert.equal(decideStartupView({ configured: true, onboardingDismissed: false, lastShownRelease: 'v0.4.0' }, notes), 'whatsNew');
    assert.equal(decideStartupView({ configured: true, onboardingDismissed: false, lastShownRelease: current }, notes), 'none');
});

test('the changelog is read for both heading styles and known sections only', () => {
    const releases = parseChangelog(CHANGELOG);
    assert.deepEqual(releases.map(r => r.version), ['0.8.2', '0.8.0', '0.3.0']);
    assert.deepEqual(releases[1].entries, [
        { kind: 'new', text: 'Show items assigned to me by default', scope: 'Work items' },
        { kind: 'fixed', text: 'Keep showing results when Azure DevOps returns an empty list', scope: undefined }
    ]);
    assert.deepEqual(releases[2].entries, [
        { kind: 'improved', text: 'Renamed to ADO Boards and moved to the zollo/azure-devops-vsce repository', scope: undefined }
    ]);
});

test('the version shown is the running version, not a hand-kept one', () => {
    const result = buildReleaseNotes('0.8.2', CHANGELOG, undefined);
    assert.equal(result.version, '0.8.2');
    assert.equal(result.since, undefined);
    assert.deepEqual(result.highlights.map(h => h.title), ['Keep Sprint results on screen when a refresh fails']);
    assert.equal(result.highlights[0].text, '');
});

test('notes cover every release since the one last shown', () => {
    const result = buildReleaseNotes('0.8.2', CHANGELOG, 'v0.4.0');
    assert.equal(result.since, '0.4.0');
    assert.deepEqual(result.highlights.map(h => [h.kind, h.text]), [
        ['fixed', 'Version 0.8.2'],
        ['new', 'Work items · Version 0.8.0'],
        ['fixed', 'Version 0.8.0']
    ]);
    // Already shown, or an old non-version id: just this release.
    assert.equal(buildReleaseNotes('0.8.2', CHANGELOG, 'v0.8.2').highlights.length, 1);
    assert.equal(buildReleaseNotes('0.8.2', CHANGELOG, 'nov-2026-v0.3.0-ado-boards').highlights.length, 1);
});

test('missing or unusable input gives the version with no highlights', () => {
    assert.deepEqual(buildReleaseNotes('0.9.0', CHANGELOG, undefined), { version: '0.9.0', since: undefined, highlights: [] });
    assert.deepEqual(buildReleaseNotes('0.8.2', undefined, undefined), { version: '0.8.2', since: undefined, highlights: [] });
    assert.deepEqual(buildReleaseNotes('', CHANGELOG, undefined), { version: '', highlights: [] });
});

test('the shipped CHANGELOG has notes for the package version', () => {
    const root = path.join(__dirname, '..', '..', '..');
    const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
    const result = buildReleaseNotes(version, fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), 'v0.0.1');
    assert.equal(result.version, version);
    assert.ok(result.highlights.length > 0 && result.highlights.length <= MAX_HIGHLIGHTS);
    for (const item of result.highlights) {
        assert.ok(['new', 'improved', 'fixed'].includes(item.kind), item.title);
        assert.match(item.icon, /^[a-z0-9-]+$/, item.title);
        assert.doesNotMatch(item.title, /\]\(|\*\*/, item.title);
    }
});
