import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { affectsConnectionSettings } from '../../utils/configChanges';

const keys = ['boardline.organizationUrl', 'boardline.defaultProject', 'boardline.workItemsView.columns'];

/** A change event for the given setting keys, matching VS Code's prefix semantics. */
function changeOf(...changed: string[]) {
    return {
        affectsConfiguration: (section: string) =>
            changed.some(key => key === section || key.startsWith(section + '.'))
    };
}

test('a work items column change does not count as a connection change', () => {
    assert.equal(affectsConnectionSettings(changeOf('boardline.workItemsView.columns'), keys), false);
});

test('connection settings still count, alone or alongside a view setting', () => {
    assert.equal(affectsConnectionSettings(changeOf('boardline.defaultProject'), keys), true);
    assert.equal(affectsConnectionSettings(changeOf('boardline.workItemsView.columns', 'boardline.organizationUrl'), keys), true);
});

test('unrelated settings do not count', () => {
    assert.equal(affectsConnectionSettings(changeOf('editor.fontSize'), keys), false);
});

test('refresh interval and notification settings do not count as connection changes', () => {
    const all = [...keys, 'boardline.autoRefreshInterval', 'boardline.showNotifications'];
    assert.equal(affectsConnectionSettings(changeOf('boardline.autoRefreshInterval'), all), false);
    assert.equal(affectsConnectionSettings(changeOf('boardline.showNotifications'), all), false);
    assert.equal(affectsConnectionSettings(changeOf('boardline.autoRefreshInterval', 'boardline.defaultProject'), all), true);
});
