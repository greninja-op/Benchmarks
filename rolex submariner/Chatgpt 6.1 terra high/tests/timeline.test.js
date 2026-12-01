import {test} from 'node:test';import assert from 'node:assert/strict';import {sample} from '../src/timeline.js';
test('timeline is deterministic and covers endpoints',()=>{assert.equal(sample(0).phase,'arrival');assert.equal(sample(1).phase,'finale');assert.deepEqual(sample(.46),sample(.46));});
test('watch remains sealed and dry before immersion',()=>{assert.equal(sample(.8).crown,0);assert.equal(sample(.8).submerged,0);assert.equal(sample(.59).explosion,0)});
test('date and engineering choreography',()=>{assert.equal(sample(.12).date,28);assert.equal(sample(.15).date,29);assert.equal(sample(.17).date,30);assert.ok(sample(.46).explosion>.99);assert.equal(sample(.3).setting,false)});
