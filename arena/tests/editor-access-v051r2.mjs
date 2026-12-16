import assert from 'node:assert/strict';
import {editorAccess,readAdminFlag,ADMIN_PATH} from '../editor-access-policy.mjs';
for(const local of [false,true])for(const host of [false,true])for(const admin of [false,true])for(const online of [false,true]){const r=editorAccess({local,host,admin,online});assert.equal(r.cloudAdmin,!local&&admin&&online);assert.equal(r.editable,local||host||(!local&&admin&&online));assert.equal(r.githubAuthoring,r.editable)}
for(const v of [true,false,'true',1,null,undefined,{}])assert.equal(readAdminFlag({val:()=>v}),v===true);
assert.equal(ADMIN_PATH,'roundbox/experimental/v1/admins');console.log('Editor access matrix passed');
