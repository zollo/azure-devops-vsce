# Contributing

Contributions are welcome. The full guide is [CONTRIBUTING.md](https://github.com/zollo/azure-devops-vsce/blob/main/CONTRIBUTING.md) in the repository; here is the short version.

## Build and test

Requires Node.js 22 and VS Code 1.101 or later.

```bash
npm ci
npm run build              # bundle to dist/ (npm run watch rebuilds on change)
npm run lint               # ESLint, must report 0 errors
npm test                   # unit tests (node:test), no VS Code needed
npm run test:integration   # smoke tests inside VS Code (xvfb-run -a on Linux)
```

Press ++f5++ in VS Code to start an Extension Development Host.

## Commits and releases

Pull request titles and commits follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, …). They set the next version and become the changelog. Merging the release pull request that release-please keeps open tags the version, builds the VSIX, attaches it to a GitHub Release and republishes this site.

## Docs

This site is built with [MkDocs](https://www.mkdocs.org) and [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/) from the `docs/` folder.

```bash
pip install -r docs/requirements.txt
mkdocs serve        # preview at http://127.0.0.1:8000
```

The [Commands](reference/commands.md) and [Settings](reference/settings.md) pages are generated from `package.json`; run `python3 scripts/docs_reference.py` after changing commands or settings (CI checks this).

## Security

To report a security problem, see [SECURITY.md](https://github.com/zollo/azure-devops-vsce/blob/main/SECURITY.md).
