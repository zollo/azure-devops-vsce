# Troubleshooting

## Turn on debug logging

Set the **Azure DevOps** output channel to *Debug*: open the Output panel, choose **Azure DevOps**, then use the gear icon, or run **Developer: Set Log Level**. Every Azure DevOps response is then logged with its status, item count and payload (cut to 2000 characters).

## A view is empty or out of date

- Click **Refresh** in the view's toolbar, or run **Azure DevOps: Refresh**. A manual refresh skips the cache and re-reads iterations, areas, members and states.
- If Azure DevOps answers with an empty list right after returning items, ADO Boards asks again and keeps showing the last items it loaded. The debug log says when that happens.
- The Work Items view starts on items assigned to you. Clear the filter to see everything.

## Signed out or can't reach Azure DevOps

The status bar shows when Azure DevOps can't be reached or your sign-in has expired, and views reload when the connection is back. Run **Azure DevOps: Check Connection** to test it now, or **Azure DevOps: Sign In Again** to renew your sign-in. Background checks follow `azureDevOps.connectionCheckInterval`.

## "Both extensions are enabled"

ADO Boards and the original `Damilola.azure-devops-boards` use the same commands and settings. Disable or uninstall the original extension, then reload the window.

## Still stuck?

[Open an issue](https://github.com/zollo/azure-devops-vsce/issues/new/choose) with your VS Code version, ADO Boards version and the relevant lines of the debug log (remove anything private first).
