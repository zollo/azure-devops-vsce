/**
 * Release highlights shown in the "What's new" view of the Get Started tab, and the rule for
 * when that tab opens on startup. No `vscode` import, so it is unit tested in plain Node.
 *
 * The version is the running extension's (package.json) and the highlights come from the
 * CHANGELOG.md that ships in the VSIX, which release-please writes on every release. Nothing
 * here needs updating by hand when releasing.
 */

export type HighlightKind = 'new' | 'improved' | 'fixed';

export interface ReleaseHighlight {
    kind: HighlightKind;
    /** A Codicon name, e.g. "rocket". */
    icon: string;
    title: string;
    text: string;
}

export interface ReleaseNotes {
    version: string;
    /** The version whose notes were last shown, when the highlights cover the releases since then. */
    since?: string;
    highlights: ReleaseHighlight[];
}

export interface ChangelogRelease {
    version: string;
    entries: { kind: HighlightKind; text: string; scope?: string }[];
}

/** The globalState key that remembers which release's notes were shown (kept from earlier versions). */
export const LAST_SHOWN_RELEASE_KEY = 'lastShownAnnouncementId';

/** At most this many highlights, so a long gap between updates doesn't make a wall of text. */
export const MAX_HIGHLIGHTS = 12;

const SECTION_KINDS: Record<string, HighlightKind | undefined> = {
    added: 'new',
    features: 'new',
    changed: 'improved',
    improved: 'improved',
    'performance improvements': 'improved',
    fixed: 'fixed',
    'bug fixes': 'fixed',
    security: 'fixed'
};

const KIND_ICONS: Record<HighlightKind, string> = {
    new: 'sparkle',
    improved: 'arrow-up',
    fixed: 'check'
};

export function releaseId(notes: ReleaseNotes): string {
    return `v${notes.version}`;
}

/** "1.2.3" -> [1, 2, 3]; anything else (including old ids like "nov-2026-v0.3.0-ado-boards") -> undefined. */
export function parseVersion(value: string | undefined): number[] | undefined {
    const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec((value ?? '').trim());
    return match ? match.slice(1, 4).map(Number) : undefined;
}

export function compareVersions(a: number[], b: number[]): number {
    for (let i = 0; i < 3; i++) {
        if (a[i] !== b[i]) {
            return a[i] - b[i];
        }
    }
    return 0;
}

/** Turns a changelog bullet into plain text: drops Markdown links to issues and commits, bold and code marks. */
function cleanEntry(raw: string): { text: string; scope?: string } {
    let text = raw.trim();
    let scope: string | undefined;
    const scoped = /^\*\*([^*]+?):\*\*\s*/.exec(text);
    if (scoped) {
        // "work-items" -> "Work items"
        const words = scoped[1].trim().replace(/[-_]+/g, ' ');
        scope = words[0].toUpperCase() + words.slice(1);
        text = text.slice(scoped[0].length);
    }
    // Trailing "([#28](url))" and "([abc1234](url))" groups that release-please adds.
    text = text.replace(/(\s*\(\[[^\]]*\]\([^)]*\)\))+\s*$/, '');
    // Remaining links keep their label.
    text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    text = text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
    if (text) {
        text = text[0].toUpperCase() + text.slice(1);
    }
    return { text, scope };
}

/**
 * Reads CHANGELOG.md: both release-please headings ("## [0.8.2](url) (2026-11-30)") and the
 * hand-written ones ("## [0.3.0] - 2026-11-13"). Sections without a matching kind (for example
 * "Technical Changes" or "Removed") are left out. Newest release first, as in the file.
 */
export function parseChangelog(markdown: string): ChangelogRelease[] {
    const releases: ChangelogRelease[] = [];
    let current: ChangelogRelease | undefined;
    let kind: HighlightKind | undefined;
    for (const line of markdown.split(/\r?\n/)) {
        const heading = /^##\s+\[?v?(\d+\.\d+\.\d+)\]?/.exec(line);
        if (heading) {
            current = { version: heading[1], entries: [] };
            releases.push(current);
            kind = undefined;
            continue;
        }
        const section = /^###\s+(.+?)\s*$/.exec(line);
        if (section) {
            kind = SECTION_KINDS[section[1].toLowerCase()];
            continue;
        }
        const bullet = /^[*-]\s+(.+)$/.exec(line);
        if (bullet && current && kind) {
            const entry = cleanEntry(bullet[1]);
            if (entry.text) {
                current.entries.push({ kind, ...entry });
            }
        }
    }
    return releases;
}

/**
 * The notes for the running version: every changelog entry after `lastShownRelease` up to and
 * including `version`, or only this version's entries when nothing was shown before (or the
 * last shown id isn't a version).
 */
export function buildReleaseNotes(version: string, changelog: string | undefined, lastShownRelease?: string): ReleaseNotes {
    const current = parseVersion(version);
    if (!current) {
        return { version, highlights: [] };
    }
    const last = parseVersion(lastShownRelease);
    const since = last && compareVersions(last, current) < 0 ? last : undefined;
    const releases = parseChangelog(changelog ?? '').filter(release => {
        const v = parseVersion(release.version);
        if (!v || compareVersions(v, current) > 0) {
            return false;
        }
        return since ? compareVersions(v, since) > 0 : compareVersions(v, current) === 0;
    });
    const several = releases.length > 1;
    const highlights: ReleaseHighlight[] = [];
    for (const release of releases) {
        for (const entry of release.entries) {
            const details = [entry.scope, several ? `Version ${release.version}` : undefined].filter(Boolean);
            highlights.push({ kind: entry.kind, icon: KIND_ICONS[entry.kind], title: entry.text, text: details.join(' · ') });
        }
    }
    return {
        version,
        since: since && releases.length ? since.join('.') : undefined,
        highlights: highlights.slice(0, MAX_HIGHLIGHTS)
    };
}

export type StartupView = 'onboarding' | 'whatsNew' | 'none';

export interface StartupContext {
    /** An organization URL is configured. */
    configured: boolean;
    /** The user chose "Skip setup" in the wizard. */
    onboardingDismissed: boolean;
    /** The release id last shown, from globalState. */
    lastShownRelease: string | undefined;
}

/**
 * New installs and empty configurations get the wizard (which includes What's new).
 * Configured users get only What's new, once per release.
 */
export function decideStartupView(ctx: StartupContext, notes: ReleaseNotes): StartupView {
    if (!ctx.configured) {
        return ctx.onboardingDismissed ? 'none' : 'onboarding';
    }
    return ctx.lastShownRelease === releaseId(notes) ? 'none' : 'whatsNew';
}
