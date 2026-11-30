# Work items

## In the sidebar

The **Work Items** view in the Azure DevOps sidebar starts on the items assigned to you. Use its toolbar to:

- **Filter** by state, type or assignee (**Azure DevOps: Filter Work Items**)
- **Group** items by state, type or assignee (**Azure DevOps: Group Work Items**)
- **Search** by ID or text (**Azure DevOps: Search Work Items**)
- **Create** a work item (**Azure DevOps: Create Work Item**). The default type comes from the `azureDevOps.defaultWorkItemType` setting.

Right-click an item to open it, change its state, assign it (or **Assign to Me**), add a comment, copy its ID or URL, create a branch, or start working on it. Select several items to change state, assign or move them to a sprint in one go.

## Full-width table

**Azure DevOps: Open Work Items in Editor** opens every work item in a sortable table, with filters for type, state, assignee, area and tags.

![The Work Items table with filters and a New Work Item button](../assets/screenshots/work-items.png){ .shot }

Choose the columns you want with **Columns**. Title is always shown; your choice is saved in the `azureDevOps.workItemsView.columns` setting.

![The column picker in the Work Items table](../assets/screenshots/work-items-columns.png){ .shot }

## Detail panel

Click a work item to open it in an editor tab. Edit the title, description, assignee, priority, effort, sprint, area and tags; change state with one click; upload attachments; and read or add comments with rich text.

![A work item open in the detail panel](../assets/screenshots/work-item.png){ .shot }

## Quick open

Press ++ctrl+alt+shift+o++ (++cmd+alt+shift+o++ on macOS), or run **Azure DevOps: Quick Open Work Item**, to jump to any work item by ID or title.

## Start working on an item

**Start Working On…** makes a work item your active item and shows it in the status bar. Click it there, or run **Show Active Work Item Actions**, for quick actions on that item. **Stop Working** clears it and tells you how long you spent on it.
