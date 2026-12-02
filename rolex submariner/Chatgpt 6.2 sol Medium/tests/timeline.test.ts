import test from 'node:test';
import assert from 'node:assert/strict';
import {state,chapters,viewSegment} from '../src/timeline.ts';

test('the demonstrations are deterministic and independent of seek order',()=>{
  const sequence=[.76,.265,.46,.52,.05,.84,1,.23,.18,.58];
  const baseline=sequence.map(p=>state(p,9));
  sequence.reverse().forEach((p,i)=>assert.deepEqual(state(p,9),baseline.at(-i-1)));
  assert.equal(chapters.length,11);
  assert.equal(viewSegment(1).b[0],1);
});
test('the crown reseals before immersion and keeps the correct hand relationship',()=>{
  assert.equal(state(.18,0).crownOut,0);
  assert.ok(state(.24,0).crownOut>.4);
  assert.equal(state(.25,9).secondsRotation,state(.25,20).secondsRotation);
  const a=state(.23,9),b=state(.26,9);
  assert.ok(Math.abs((b.minuteRotation-a.minuteRotation)/(b.hourRotation-a.hourRotation)-12)<1e-8);
  assert.ok(Math.abs(state(.8,9).crownOut)<1e-10);
});
test('date indexes, bezel ratchets, and reassembly closes every layer',()=>{
  assert.equal(state(.12,9).dateStep,0);
  assert.equal(state(.145,9).dateStep,1);
  assert.equal(state(.165,9).dateStep,2);
  assert.equal(state(.9,9).dateStep,2);
  const increments=Array.from({length:16},(_,i)=>state(.30+i*.003,0).bezelSteps);
  assert.ok(increments.every((v,i)=>i===0||v>=increments[i-1]));
  assert.equal(state(.46,9).front,1);
  assert.ok(state(.52,9).rear>.98);
  assert.equal(state(.59,9).front+state(.59,9).rear,0);
});
test('lume and water are phase-controlled',()=>{
  assert.equal(state(.69,9).dark,1);
  assert.equal(state(.71,9).wet,0);
  assert.equal(state(.8,9).impact,0);
  assert.ok(state(.797,9).rootY-3.3>state(.797,9).waterLevel);
  assert.ok(state(.875,9).rootY+3.3<state(.875,9).waterLevel);
  assert.notEqual(state(1,9).secondsRotation,state(1,10).secondsRotation);
});
