<p align="center">
  <img src="media/icon.png" alt="Boardline logo" width="112" height="112">
</p>

<h1 align="center">Boardline for VS Code</h1>

<p align="center">
  Boards, work items, sprints and backlogs from Azure DevOps, right inside Visual Studio Code.
</p>

<p align="center">
  <a href="https://github.com/zollo/azure-devops-vsce/releases"><img src="https://img.shields.io/github/v/release/zollo/azure-devops-vsce?label=Release&color=00897B" alt="Latest release"></a>
  <a href="https://github.com/zollo/azure-devops-vsce/actions/workflows/ci.yml"><img src="https://github.com/zollo/azure-devops-vsce/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-00897B" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://zollo.github.io/azure-devops-vsce/"><b>Documentation</b></a> ·
  <a href="https://zollo.github.io/azure-devops-vsce/getting-started/">Getting started</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/zollo/azure-devops-vsce/issues">Issues</a>
</p>

![A Kanban board open in VS Code, with To Do, Doing and Done columns](docs/assets/screenshots/board.png)

Plan, track and update your work without switching to the browser. Boardline puts your team's board, your work items, the current sprint and your saved queries in the VS Code sidebar, and opens full boards and work items in editor tabs.

> **Community fork.** Boardline continues [Azure DevOps Boards](https://github.com/dammyboss/azure-devops-vsce) by [Damilola Onadeinde](https://github.com/dammyboss) from upstream v0.2.8, under the same MIT license. See [Credits](#credits). It is an unofficial extension and is not affiliated with or endorsed by Microsoft.

## Features

- **Work items, your way.** Browse, filter, group and search work items in the sidebar (it starts on the items assigned to you), or open a full-width table with the columns you choose. Quick open any item with <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd>.
- **Rich work item editor.** Edit title, description, assignee, priority, effort, sprint, area and tags; change state in one click; add attachments and rich-text comments.
- **Kanban boards.** Drag cards between columns, filter by assignee, type, priority, state or area, and keep your board's card styles and tag colours from Azure DevOps.
- **Sprints, backlogs and queries.** See sprint dates, work and team capacity, walk the backlog from epics to tasks, and run *My Queries* and *Shared Queries*.
- **Bulk actions.** Select several work items to change state, assign or move them to a sprint at once.
- **Git integration.** Create a branch from a work item, commit with a work item link, and open a pull request in Azure Repos.
- **Easy, secure sign-in.** Sign in with your Microsoft account (including your organization's SSO) or a personal access token kept in VS Code's Secret Storage. The status bar tells you when the connection drops or your sign-in expires.

| Work items table | Work item editor |
| --- | --- |
| ![The Work Items table with filters](docs/assets/screenshots/work-items.png) | ![A work item open in the editor](docs/assets/screenshots/work-item.png) |

## Get started

1. Install [Boardline](https://marketplace.visualstudio.com/items?itemName=zollo.boardline) from the VS Code Marketplace, or download the `.vsix` from the [latest release](https://github.com/zollo/azure-devops-vsce/releases/latest).
2. The **Get Started** tab opens. Sign in with your **Microsoft account** or a **personal access token**.
3. Check the directory, organization, project and teams that Boardline detected from your Git remote, settings and team membership, then click **Looks good to me**.

<p align="center">
  <img src="docs/assets/screenshots/get-started-review.png" alt="Get Started: check your directory, organization, project and teams" width="640">
</p>

Run **Boardline: Get Started** at any time to change your organization, project or teams.

> **Coming from ADO Boards or the original Azure DevOps Boards extension?** Boardline copies your `azureDevOps.*` settings to the new `boardline.*` names the first time it starts, so your organization, project and teams carry over. Sign in again, then uninstall the old extension.

### Requirements

- VS Code 1.101 or later
- An Azure DevOps Services organization, and either a Microsoft (Entra ID) account or a personal access token with **Work Items (Read & write)**

## Documentation

The full guide lives at **[zollo.github.io/azure-devops-vsce](https://zollo.github.io/azure-devops-vsce/)** and is republished with every release:

- [Getting started](https://zollo.github.io/azure-devops-vsce/getting-started/)
- Features: [work items](https://zollo.github.io/azure-devops-vsce/features/work-items/), [boards](https://zollo.github.io/azure-devops-vsce/features/boards/), [sprints, backlogs and queries](https://zollo.github.io/azure-devops-vsce/features/sprints-backlogs-queries/), [Git integration](https://zollo.github.io/azure-devops-vsce/features/git/)
- Reference: [commands](https://zollo.github.io/azure-devops-vsce/reference/commands/) and [settings](https://zollo.github.io/azure-devops-vsce/reference/settings/)
- [Troubleshooting](https://zollo.github.io/azure-devops-vsce/troubleshooting/)

## Support

If a view looks wrong, set the **Azure DevOps** output channel to *Debug* (Output panel, gear icon, or **Developer: Set Log Level**) and [open an issue](https://github.com/zollo/azure-devops-vsce/issues/new/choose) with the relevant log lines. See [Troubleshooting](https://zollo.github.io/azure-devops-vsce/troubleshooting/) for common fixes.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks and commit conventions, and please open an issue first for larger changes. To report a security problem, see [SECURITY.md](SECURITY.md).

```bash
npm ci && npm run build   # then press F5 in VS Code
npm run lint && npm test
```

## Credits

Boardline was originally created by **Damilola Onadeinde** as [Azure DevOps Boards](https://github.com/dammyboss/azure-devops-vsce). The board, work item, sprint, backlog and authentication foundations, and the release history up to v0.2.8 in the [changelog](CHANGELOG.md), are their work. This fork is maintained by [Joe Zollo](https://github.com/zollo).

If you'd like to thank the original author: [GitHub](https://github.com/dammyboss) · [LinkedIn](https://linkedin.com/in/damilola-onadeinde) · [Website](https://devopswithdami.com) · [YouTube](https://youtube.com/@devopswithdami) · [Buy Me A Coffee](https://buymeacoffee.com/devopswithdami)

## License

[MIT](LICENSE). Copyright (c) 2026 Damilola Onadeinde and Copyright (c) 2026 Joe Zollo.
