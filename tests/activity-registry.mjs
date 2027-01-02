import assert from 'node:assert/strict';
import {ActivityRegistry} from '#madison/gameplay/activities/activity-registry.js';

let attempts=0,opens=0,closes=0;
class Session{
  open(){opens++}
  close(resume){assert.equal(resume,false);closes++}
}
const pending=Promise.withResolvers();
const registry=new ActivityRegistry({
  pool:{load:async()=>{if(!attempts++)throw Error('offline');return Session}},
  slow:{load:()=>pending.promise},
  broken:{load:async()=>class extends Session{open(){throw Error('GPU')}}}
});
await assert.rejects(registry.open('pool'),/offline/);
registry.preload('pool');
const first=await registry.open('pool');
assert.equal(first,await registry.open('pool'));
assert.equal(attempts,2);
assert.equal(opens,2);
await assert.rejects(registry.open('broken'),/GPU/);
assert(!registry.sessions.has('broken'));
const launch=registry.open('slow');
registry.clear();
pending.resolve(Session);
assert.equal(await launch,undefined);
assert.equal(opens,2);
assert.equal(closes,2);
assert.equal(registry.sessions.size,0);
assert.notEqual(await registry.open('pool'),first);
