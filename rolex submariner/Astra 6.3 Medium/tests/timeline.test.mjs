import test from 'node:test'
import assert from 'node:assert/strict'
import { boundaries, mechanism, phases, smooth, stops } from '../src/timeline.ts'

const pose = p => mechanism(p, 12)
const near = (value, expected) => assert.ok(Math.abs(value-expected)<1e-8, value+' ≠ '+expected)

test('chapter positions cover the eleven sections in order', () => {
  assert.deepEqual(boundaries, [0,10,18,30,36,49,59,72,80,87,95])
  assert.equal(stops.length, phases.length)
  assert.equal(phases.length, 11)
  stops.forEach((p,i) => assert.ok(p>=boundaries[i] && p<=(boundaries[i+1]??100)))
  assert.equal(smooth(0,6,-1),0)
  assert.equal(smooth(0,6,3),.5)
  assert.equal(smooth(0,6,7),1)
})

test('clock renders eight equal beats and advances minute wheel', () => {
  const times = Array.from({length:16},(_,i)=>mechanism(6,i/16).seconds)
  assert.equal(new Set(times).size,8)
  for (let i=1;i<times.length;i++) near(times[i]-times[i-1],i%2?0:.125)
  near(mechanism(6,60).minutes-mechanism(6,0).minutes,1)
})

test('date plate indexes twice and stays there independently of ambient clock', () => {
  for (const [p,expected] of [[0,0],[13,0],[15,1],[17,2],[100,2]]){
    near(pose(p).date,expected)
    near(mechanism(p,3600).date,expected)
  }
})

test('crown pulls along local axis, drives minute advance and reseals before inspection', () => {
  assert.ok(pose(18).crownX<pose(21).crownX && pose(21).crownX<pose(23).crownX)
  assert.equal(pose(26).state,'TIME_SETTING')
  near(pose(26).seconds,pose(23).seconds)
  assert.ok(pose(26).minutes>pose(23).minutes)
  assert.notEqual(pose(26).crownAngle,pose(23).crownAngle)
  for (const p of [30,46,52,58,70,80,84,100]) near(pose(p).crownX,pose(18).crownX)
})

test('bezel turns in forward detents through a whole revolution', () => {
  let previous = 0
  for (let sample=300;sample<=360;sample++){
    const {bezel,minutes} = pose(sample/10)
    assert.ok(bezel>=previous)
    near(bezel*60/Math.PI,Math.round(bezel*60/Math.PI))
    near(minutes,pose(30).minutes)
    previous=bezel
  }
  near(previous,Math.PI*2)
})

test('lume fades before first contact and the drop crosses the surface once', () => {
  near(pose(58).lume,0)
  near(pose(70).lume,1)
  near(pose(80).lume,0)
  assert.ok(pose(80).drop>pose(82).drop)
  assert.ok(pose(82).drop>0)
  near(pose(84).drop,0)
  assert.ok(pose(87).drop<0)
  for(let i=801;i<=950;i++) assert.ok(pose(i/10).drop<=pose((i-1)/10).drop)
})

test('reverse and arbitrary seeks reconstruct mechanical and lighting state', () => {
  const samples = Array.from({length:1001},(_,i)=>pose(i/10))
  assert.equal(new Set(samples.map(s=>s.state)).size,13)
  for(let i=1000;i>=0;i--) assert.deepEqual(pose(i/10),samples[i])
  for(const i of [103,460,721,986,234,420,930,298,8]) assert.deepEqual(pose(i/10),samples[i])
})
