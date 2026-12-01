import './vscodeMock';
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { contributedSettingKeys, valuesToCopy } from '../../utils/settingsMigration';

const GLOBAL = 1;
const WORKSPACE = 2;

test('copies user and workspace values that are only set under the old name', () => {
    const copies = valuesToCopy(
        { globalValue: 'https://dev.azure.com/contoso', workspaceValue: 'Fabrikam' },
        { globalValue: undefined, workspaceValue: undefined }
    );
    assert.deepEqual(copies, [
        { target: GLOBAL, value: 'https://dev.azure.com/contoso' },
        { target: WORKSPACE, value: 'Fabrikam' }
    ]);
});

test('never overwrites a value already set under the new name', () => {
    assert.deepEqual(valuesToCopy({ globalValue: 60 }, { globalValue: 300 }), []);
});

test('copies false and empty values, which are real choices', () => {
    assert.deepEqual(valuesToCopy({ globalValue: false }, undefined), [{ target: GLOBAL, value: false }]);
    assert.deepEqual(valuesToCopy({ workspaceValue: [] }, {}), [{ target: WORKSPACE, value: [] }]);
});

test('nothing to copy when the old setting was never set', () => {
    assert.deepEqual(valuesToCopy(undefined, undefined), []);
    assert.deepEqual(valuesToCopy({}, {}), []);
});

test('reads the contributed setting names from package.json', () => {
    const keys = contributedSettingKeys({
        contributes: { configuration: { properties: {
            'boardline.organizationUrl': {},
            'boardline.workItemsView.columns': {},
            'other.setting': {}
        } } }
    });
    assert.deepEqual(keys, ['organizationUrl', 'workItemsView.columns']);
    assert.deepEqual(contributedSettingKeys({}), []);
});
