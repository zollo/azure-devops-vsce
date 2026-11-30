# Contributing to ADO Boards

Thanks for helping out. ADO Boards is a community-maintained fork of
[Azure DevOps Boards](https://github.com/dammyboss/azure-devops-vsce) by Damilola Onadeinde.

## Getting started

Requires Node.js 22 and VS Code 1.101 or later.

```bash
npm ci
npm run build      # bundle to dist/ (use `npm run watch` while developing)
```

Open the folder in VS Code and install the recommended extensions when prompted
(`.vscode/extensions.json`). Then:

- **F5** (*Run Extension*) starts the `watch` task and opens an Extension Development Host.
  *Run Extension (clean profile)* does the same with other extensions disabled.
- **Ctrl+Shift+B** starts the `watch` task on its own (esbuild bundle plus type-check).
- **Testing view**: integration tests (`src/test/integration`, run inside VS Code via
  `.vscode-test.mjs`) appear through the Extension Test Runner, and unit tests (`src/test/unit`,
  plain `node:test`) through the Node.js Test Runner. You can run or debug single tests from
  either, and the Extension Test Runner can also run with coverage.
  Run the `watch-tests` task first so `dist/` and `out/` stay current while you edit.
- **Run and Debug**: *Extension Tests* and *Unit Tests* launch the same suites under the debugger,
  so breakpoints in `src/` work.

More detail (troubleshooting, which test type to write): [developer guide](https://app.notion.com/p/4181d6dd324881bc9670d7089424fcbb).

## Before opening a pull request

```bash
npm run lint               # must report 0 errors
npm test                   # unit tests
npm run test:integration   # smoke tests inside VS Code (on Linux: xvfb-run -a npm run test:integration)
npm run test:coverage      # optional: integration tests with a coverage report in coverage/
```

CI runs the same checks on every pull request.

- Keep pull requests focused on one change.
- Webviews render data written by other people in the Azure DevOps project. Never put work item
  data into HTML without the helpers in `src/utils/webviewSecurity.ts`: `escapeHtml` for text and
  attributes, `jsArg` for values passed to inline handlers, `serializeForScript` for data in
  `<script>`, and `sanitizeRichText` for HTML fields.
- Add unit tests in `src/test/unit` for logic that doesn't need VS Code.

## Commit messages

Pull request titles and commit messages must follow
[Conventional Commits](https://www.conventionalcommits.org); CI checks both
(`commitlint.config.mjs`). They decide the next version and become the CHANGELOG, so write
the subject for users:

| Type | Example | Release |
| --- | --- | --- |
| `feat` | `feat(boards): add swimlane filter` | minor (listed under Added) |
| `fix` | `fix: keep column order after refresh` | patch (listed under Fixed) |
| `perf` | `perf: cache iteration list` | patch (listed under Changed) |
| `docs`, `refactor`, `test`, `build`, `ci`, `chore` | `ci: cache npm` | none, not listed |
| `!` after the type, or a `BREAKING CHANGE:` footer | `feat!: drop VS Code 1.101` | major (minor while 0.x) |

To check messages locally before pushing, run `npm run hooks:install` once (it points
`core.hooksPath` at `.githooks`).

## Releasing (maintainers)

Releases are automated with [release-please](https://github.com/googleapis/release-please).

1. Each push to `main` updates a release pull request titled `chore: release X.Y.Z`, which
   bumps `package.json` and adds the merged commits to `CHANGELOG.md`. Edit the CHANGELOG on
   that branch if you want to reword entries; release-please keeps your edits only until the
   next push to `main`, so make final edits just before merging.
2. Before merging it, update `RELEASE_NOTES` in `src/onboarding/releaseNotes.ts` (version and a
   few highlights) in a normal pull request if the release deserves an announcement. A new
   version shows What's New once to everyone with a configuration; new users see the highlights
   in Get Started.
3. Merge the release pull request. That tags `vX.Y.Z`, creates the GitHub Release with the
   changelog notes, and starts the Release workflow, which builds and tests the VSIX and
   attaches it. The Marketplace is skipped unless the repository variable
   `MARKETPLACE_PUBLISH` is `true`; to publish a release later, run the Release workflow from
   the Actions tab on `main` with the tag and "marketplace" ticked. The same run republishes
   the documentation site from the release tag (see [Documentation](#documentation)).

To force a specific version, add a commit with a `Release-As: X.Y.Z` footer.

Prefer **Squash and merge** for normal pull requests, so each one becomes a single CHANGELOG
entry named after its (checked) title. A merge commit repeats the PR title in its body, which
release-please reads as a second change; the Release Please workflow drops those duplicates
from the release PR's CHANGELOG and notes with `scripts/dedupe_changelog.py`, and CI fails if
`CHANGELOG.md` still has any. Merge commits also list every review-fixup commit, so squash
gives a cleaner changelog.

### Manual release (fallback)

1. Update `version` in `package.json` and `.release-please-manifest.json`, and add a CHANGELOG
   entry dated today, as `## [X.Y.Z] - YYYY-MM-DD` (the Release workflow checks for this).
2. Update `RELEASE_NOTES` in `src/onboarding/releaseNotes.ts` (What's New).
3. Merge to `main`, then push a tag `vX.Y.Z`. The Release workflow builds the VSIX, creates the
   GitHub Release and publishes to the Marketplace (see `.github/workflows/release.yml` for setup).
   If a publish step fails, re-run the workflow: it reuses the existing GitHub Release and its VSIX.
   To make a GitHub Release without publishing to the Marketplace, run the Release workflow from
   the Actions tab on `main` with the tag name and "marketplace" unticked; run it again with it
   ticked to publish that same VSIX later.
   A tag push can't deploy the docs (the `github-pages` environment only accepts `main`); run
   the Docs workflow on `main` with the tag afterwards.

## Documentation

User documentation is a [MkDocs](https://www.mkdocs.org) site with
[Material for MkDocs](https://squidfunk.github.io/mkdocs-material/), built from `docs/` and
`mkdocs.yml` and published to [GitHub Pages](https://zollo.github.io/azure-devops-vsce/) by
`.github/workflows/docs.yml` on every release. Pull requests that touch the docs get a strict
build (broken links fail it).

```bash
pip install -r docs/requirements.txt
mkdocs serve                        # preview at http://127.0.0.1:8000
python3 scripts/docs_reference.py   # regenerate the Commands and Settings pages from package.json
```

- Update the matching page in `docs/` when you change a feature, and run
  `scripts/docs_reference.py` after adding or changing commands or settings (the Docs check
  fails otherwise).
- Screenshots live in `docs/assets/screenshots/`. Use a dark theme, about 1600 px wide, with
  sample data (no real names, emails or organizations).
- The icon master is `media/logo.svg`; `media/icon.png` (Marketplace, 512 px) is rendered from
  it, and `media/icon.svg` is a simplified one-colour cut for the activity bar.

One-time setup: **Settings > Pages > Build and deployment > Source: GitHub Actions**.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
