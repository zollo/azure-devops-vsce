# Getting started

## Requirements

- Visual Studio Code 1.101 or later
- An Azure DevOps Services organization (`dev.azure.com`) where you can read work items
- A Microsoft (Entra ID) account, or a [personal access token](https://learn.microsoft.com/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate) with the **Work Items (Read & write)** scope

## Install

Install **ADO Boards** from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=zollo.azure-devops-boards), or from the command line:

```bash
code --install-extension zollo.azure-devops-boards
```

You can also download the `.vsix` attached to each [GitHub Release](https://github.com/zollo/azure-devops-vsce/releases) and install it with **Extensions: Install from VSIX…**.

!!! warning "Switching from the original extension?"
    Uninstall or disable `Damilola.azure-devops-boards` first. Both extensions use the same commands and settings, so they can't run at the same time. Your existing settings carry over.

## Sign in with Get Started

The **Get Started** tab opens after you install. You can open it again at any time with **Azure DevOps: Get Started** from the Command Palette, or from the Connection view.

### 1. Choose how to sign in

![Welcome to ADO Boards: choose Microsoft account or personal access token](assets/screenshots/get-started-welcome.png){ .shot }

- **Microsoft account** (recommended) signs in through your browser. It works with work and school accounts, including your organization's single sign-on.
- **Personal access token** suits Azure DevOps Server, or organizations that block sign-in from VS Code. The token is stored in VS Code's secure Secret Storage, never in your settings.

### 2. Check your settings

ADO Boards fills in your directory (tenant), organization, project and teams. It uses the Git remote of the open workspace, your existing settings and your team memberships. Change anything that isn't right.

![Check your settings: directory, organization, project and teams](assets/screenshots/get-started-review.png){ .shot }

Pick every team you work in. The **primary** team (star) drives boards, backlogs and sprints. Click **Looks good to me** to finish.

### 3. You're all set

![You're all set: open the board, open work items or show the sidebar](assets/screenshots/get-started-done.png){ .shot }

Your views in the **Azure DevOps** sidebar load right away. Open the board or the Work Items table from here, or later from the sidebar.

## What's new after an update

When a new version has notable changes, a **What's new** tab opens once. You can open it again with **Azure DevOps: Show What's New**.

![What's new in ADO Boards](assets/screenshots/whats-new.png){ .shot }

## Change organization, project or team

- Click the connection item in the status bar, or run **Azure DevOps: Get Started**.
- **Azure DevOps: Select Project** and **Azure DevOps: Select Team** change one thing at a time.
- **Azure DevOps: Disconnect** signs you out.
