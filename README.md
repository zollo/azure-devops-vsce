# ADO Boards for VS Code

[![VS Code Extension](https://img.shields.io/badge/VS%20Code-Extension-007ACC?style=flat&logo=visual-studio-code)](https://marketplace.visualstudio.com/items?itemName=zollo.azure-devops-boards)
[![TypeScript](https://img.shields.io/badge/Built%20with-TypeScript-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)
[![CI](https://github.com/zollo/azure-devops-vsce/actions/workflows/ci.yml/badge.svg)](https://github.com/zollo/azure-devops-vsce/actions/workflows/ci.yml)

Manage your Azure DevOps Boards, work items, sprints, and backlogs directly from Visual Studio Code. Plan, track, and collaborate on your projects without leaving your editor.

> **Community fork.** ADO Boards is a community-maintained continuation of [Azure DevOps Boards](https://github.com/dammyboss/azure-devops-vsce) by [Damilola Onadeinde](https://github.com/dammyboss), originally published as `Damilola.azure-devops-boards`. It is based on upstream v0.2.8 and is distributed under the same MIT license. See [Credits](#credits).
>
> This is an unofficial extension and is not affiliated with or endorsed by Microsoft.

> **Switching from the original extension?** Uninstall or disable `Damilola.azure-devops-boards` first. Both extensions use the same commands and settings, so they cannot run at the same time, but your existing settings carry over.

## Demo

![ADO Boards demo](media/demo.gif)

## Features

### Secure Authentication
- OAuth 2.0 authentication using Microsoft accounts
- Personal Access Token (PAT) authentication support
- User-selectable authentication method (OAuth or PAT)
- Secure token storage using VS Code's SecretStorage API
- Support for multiple organizations and projects
- Auto-connect on startup
- Multi-tenant support

### Work Item Management
- View work items by type (User Stories, Tasks, Bugs, Epics)
- Create new work items from within VS Code
- Edit work item details inline
- Filter work items by state, assigned to, and type (the Work Items view starts on items assigned to you)
- Quick search and navigation
- Rich work item details with tooltips

### Boards & Sprints
- Interactive Kanban-style board views
- View team boards and columns
- Sprint planning interface
- Drag-and-drop work items between columns
- Real-time board updates
- Card styling rules support (colors based on field criteria)
- Automatic contrast text colors for optimal readability

### Backlogs
- View and manage product backlogs
- Hierarchical backlog views (Epics → Features → Stories)
- Reorder backlog items
- Quick access to work item details

### Git Integration
- Create branches from work items
- Auto-link commits to work items
- Branch naming suggestions
- Pull request creation linked to work items

### Developer Experience
- Intuitive tree view interface
- Status bar integration showing connection status
- Quick access to all work item operations
- Detailed work item panels
- Keyboard shortcuts for common actions

## Getting Started

### Installation

1. Install [ADO Boards](https://marketplace.visualstudio.com/items?itemName=zollo.azure-devops-boards) from the VS Code Marketplace
2. The **Get Started** tab opens. Choose how you sign in: Microsoft account (Entra ID, including your organization's SSO) or a personal access token
3. Check the directory, organization, project and teams it detected (from your Git remote, existing settings and team membership) and click **Looks good to me**
4. Start managing your work items!

You can skip setup and come back any time with **Azure DevOps: Get Started**.

## Usage

### Authentication

1. Open the Azure DevOps view from the Activity Bar and click **Get Started**
2. Pick **Microsoft account** (signs in through the browser) or **Personal access token**
3. Review the detected directory (tenant), organization, project and teams; change anything that's wrong
4. Click **Looks good to me**: you're connected

### Managing Work Items

**View Work Items:**
- Browse all work items in the Work Items view
- Filter by type, state, or assignee
- Click on a work item to view details

**Create a Work Item:**
- Right-click in the Work Items view
- Select "Create Work Item"
- Choose the type and enter details
- The work item is created immediately

**Edit Work Items:**
- Click on a work item to open the details panel
- Edit fields inline
- Changes are saved automatically

### Using Boards

**View Boards:**
- Navigate to the Boards view
- Select a board to open the interactive Kanban view
- See all columns and work items

**Move Work Items:**
- Drag and drop cards between columns
- Work item state updates automatically
- Visual feedback during drag operations

**Card Styling:**
- Cards automatically apply colors based on board styling rules
- Tag colors from Azure DevOps are preserved
- Text colors adjust automatically for readability

**Filter Boards:**
- Use the filter bar to narrow down work items
- Filter by assignee, type, priority, state, or area
- Search by ID or title
- Toggle "Hide Done" or "My Items" for quick views

### Managing Sprints

**View Sprints:**
- Browse all sprints in the Sprints view
- See sprint capacity and progress
- View sprint backlog and taskboard

**Sprint Planning:**
- Assign work items to sprints
- Track sprint capacity
- Monitor burndown

### Changing Organization/Project

- Click the status bar item (bottom left) showing your connection
- Or use Command Palette: "Azure DevOps: Get Started"
- Choose a different directory, organization, project, or teams

## Commands

Access these commands from the Command Palette (`Cmd+Shift+P` or `Ctrl+Shift+P`):

- `Azure DevOps: Get Started` - Sign in and choose your organization, project and teams
- `Azure DevOps: Connect to Organization` / `Azure DevOps: Setup Connection Wizard` - Open Get Started
- `Azure DevOps: Disconnect` - Sign out from Azure DevOps
- `Azure DevOps: Create Work Item` - Create a new work item
- `Azure DevOps: Search Work Items` - Search for work items
- `Azure DevOps: Open Board` - Open team board
- `Azure DevOps: Open Sprint` - Open sprint details
- `Azure DevOps: Refresh` - Refresh all data

## Requirements

- Visual Studio Code 1.101.0 or higher
- Azure DevOps account with appropriate permissions
- Microsoft account for authentication

## Features in Detail

### Board View
- **Interactive Kanban Board**: Drag-and-drop work items between columns
- **Card Styling Rules**: Automatic color coding based on Azure DevOps styling rules
- **Smart Text Colors**: Automatic contrast adjustment for tag text (black on light backgrounds, white on dark)
- **Filtering**: Advanced filtering by assignee, type, priority, state, area, and keywords
- **Column Management**: Collapse/expand columns, view WIP limits
- **Quick Actions**: Assign to me, change state, add comments, create branches

### Work Item Details
- **Inline Editing**: Edit title, description, and fields without opening browser
- **Rich Information**: View all fields, tags, comments, and attachments
- **Relationship Tracking**: See parent/child relationships and links
- **History**: View work item history and changes
- **Quick Actions**: Create branches, link pull requests, add tasks

### Sprint Management
- **Sprint Backlog**: View and manage sprint work items
- **Taskboard**: Interactive taskboard for daily standups
- **Capacity Planning**: Track team capacity and allocation
- **Burndown**: Monitor sprint progress (planned)

## Development

Requires Node.js 22.

```bash
npm ci
npm run build              # bundle to dist/ (esbuild); `npm run watch` to rebuild on change
npm run lint               # ESLint 9 + typescript-eslint
npm test                   # unit tests (node:test), no VS Code needed
npm run test:integration   # smoke tests inside VS Code 1.101 (downloads VS Code; needs a display or xvfb on Linux)
npx @vscode/vsce package   # build a .vsix
```

Press F5 in VS Code to launch an Extension Development Host after `npm run build`.

## Support

If a view looks wrong, set the **Azure DevOps** output channel to *Debug* (Output panel > gear icon, or **Developer: Set Log Level**). Every Azure DevOps response is then logged with its status, item count and payload (cut to 2000 characters). When Azure DevOps answers with an empty list right after returning items, the extension asks again and keeps showing the last items it loaded; the log says when that happens.

For issues, feature requests, or contributions, please visit the [GitHub repository](https://github.com/zollo/azure-devops-vsce) or [open an issue](https://github.com/zollo/azure-devops-vsce/issues).

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks and conventions; for larger changes, please open an issue first. To report a security problem, see [SECURITY.md](SECURITY.md).

## Credits

ADO Boards was originally created by **Damilola Onadeinde** as [Azure DevOps Boards](https://github.com/dammyboss/azure-devops-vsce). The board, work item, sprint, backlog and authentication foundations, and the release history up to v0.2.8 in the [changelog](CHANGELOG.md), are their work. This fork is maintained by [Joe Zollo](https://github.com/zollo).

If you'd like to thank the original author:

<a href="https://github.com/dammyboss"><img src="https://img.icons8.com/fluent/48/000000/github.png" alt="GitHub" width="40"/></a>
<a href="https://linkedin.com/in/damilola-onadeinde"><img src="https://img.icons8.com/fluent/48/000000/linkedin.png" alt="LinkedIn" width="40"/></a>
<a href="https://devopswithdami.com"><img src="https://img.icons8.com/fluent/48/000000/domain.png" alt="Portfolio" width="40"/></a>
<a href="https://youtube.com/@devopswithdami"><img src="https://img.icons8.com/fluent/48/000000/youtube-play.png" alt="YouTube" width="40"/></a>

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Support%20Damilola-orange?style=for-the-badge&logo=buymeacoffee)](https://buymeacoffee.com/devopswithdami)

## License

[MIT](LICENSE). Copyright (c) 2026 Damilola Onadeinde and Copyright (c) 2026 Joe Zollo.

---

**Enjoy managing your Azure DevOps Boards from VS Code!**
