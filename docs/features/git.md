# Git integration

ADO Boards works with VS Code's built-in Git extension. Turn it off with the `azureDevOps.gitIntegration` setting.

## Create a branch from a work item

Right-click a work item and choose **Create Branch from Work Item**. The branch name follows `azureDevOps.branchNameFormat`, which defaults to `feature/{id}-{title}`:

| Placeholder | Becomes |
| --- | --- |
| `{id}` | The work item ID, for example `1234` |
| `{title}` | The title in lower case, with spaces and symbols turned into dashes |

## Link commits

**Azure DevOps: Commit with Work Item Link** stages all your changes and commits them with `#<id>` in front of your message, so Azure DevOps links the commit to the work item. It takes the ID from the work item shown in the status bar or from the branch name (for example `feature/1234-fix-login`), and asks for one if it finds neither.

## Create a pull request

**Azure DevOps: Create Pull Request** pushes the current branch and opens a pull request in Azure Repos. It asks for a title (suggested from the branch name), an optional description and the target branch, then offers to open the new pull request in your browser.
