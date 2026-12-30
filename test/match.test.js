import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP,ranking,pairs,neutral} from '../src/match.js'
import {zones,spawns,supplies,blocked} from '../src/map.js'
import {route} from '../src/bots.js'
import {visible,move} from '../src/physics.js'

function start(mode='team',count=2) {
  const game=new Match({mode,fill:false})
  for(let i=0;i<count;i++)game.add('Player'+i)
  assert.equal(game.start(),undefined)
  for(let i=0;i<90;i++)game.tick()
  assert.equal(game.phase,'live')
  return game
}
function lineUp(game) {
  for (const [i,p] of game.players.entries())Object.assign(p,{x:0,z:i===0?6:0,y:0,yaw:0,pitch:0,shield:0})
}
test('all spawn and objective markers are reachable',()=>{
  for (const [x,z] of [...spawns.flat(),...supplies,...zones]){
    assert.equal(blocked(x,z,.4),false,'blocked at '+[x,z])
    assert.ok(route({x:1,z:27},{x,z}).length)
  }
})
test('aim, head damage, score, respawn and spawn protection',()=>{
  const game=start()
  lineUp(game)
  const [a,b]=game.players
  game.command(a.id,{t:'input',fire:true,ads:true,yaw:0,pitch:0})
  for(let i=0;i<10;i++)game.tick()
  assert.equal(b.hp,0)
  assert.equal(a.kills,1)
  assert.equal(b.deaths,1)
  assert.equal(game.scores[0],1)
  assert.equal(game.events.filter(e=>e.kill&&e.head).length,1)
  for(let i=0;i<92;i++)game.tick()
  assert.equal(b.hp,100)
  assert.ok(b.shield>0)
  assert.equal(b.life,2)
})
test('walls block view, bullets and movement',()=>{
  const game=start()
  const [a,b]=game.players
  Object.assign(a,{x:9,z:25,yaw:0})
  Object.assign(b,{x:9,z:17,shield:0})
  assert.equal(visible(a,b),false)
  game.shoot(a)
  assert.equal(b.hp,100)
  for(let i=0;i<150;i++)move(a,{...neutral(),dz:1},STEP)
  assert.ok(a.z>22.5)
})
test('selected squad, fill policy and full rooms',()=>{
  const game=new Match({mode:'cup',fill:false})
  const id=game.add('A')
  assert.match(game.start(),/四队/)
  game.command(id,{t:'setup',mode:'cup',fill:true})
  game.start()
  assert.equal(game.players.length,8)
  const last=game.add('B')
  assert.equal(game.players.length,8)
  game.remove(id)
  assert.equal(game.owner,last)
  assert.equal(game.players.length,8)
  const lobby=new Match()
  for(let i=0;i<12;i++)lobby.add('P')
  assert.throws(()=>lobby.add('13'),/房间已满/)
})
test('simultaneous cup games cannot see, damage or receive events from the other match',()=>{
  const game=start('cup',4)
  lineUp(game)
  const [a,b,c,d]=game.players
  b.x=2
  d.x=2
  game.shoot(a)
  assert.equal(c.hp,100)
  assert.equal(game.snapshot(c.id).events.length,0)
  assert.equal(game.snapshot(c.id).players.find(p=>p.id===a.id).x,undefined)
  b.x=0
  game.shoot(a)
  assert.ok(b.hp<100)
  assert.equal(game.snapshot(b.id).events.length,2)
})
test('cup gives all six pairings, points, correct finals and seeded tie',()=>{
  const g=start('cup',4)
  assert.equal(new Set(pairs.flat().map(pair=>pair.slice().sort().join())).size,6)
  for (const scores of [[6,1,2,2],[3,5,1,4],[2,4,3,1]]) {
    g.scores=scores
    g.time=.01
    g.tick()
    assert.equal(g.phase,'break')
    for(let i=0;i<360;i++)g.tick()
    assert.equal(g.phase,'live')
  }
  const order=ranking(g.table).map(r=>r.team)
  assert.deepEqual(order,[0,1,3,2])
  assert.deepEqual(g.table.map(r=>r.points),[9,6,1,1])
  assert.deepEqual(g.duels,[[0,1],[3,2]])
  g.scores=[3,3,1,2];g.time=.01;g.tick()
  assert.deepEqual(g.results,[0,1,3,2])
  assert.equal(g.phase,'result')
})
test('contested point pauses and rotates after 35 seconds',()=>{
  const g=start('zone')
  for(const p of g.players)Object.assign(p,{x:0,z:0})
  for(let i=0;i<32;i++)g.tick()
  assert.equal(g.zoneOwner,-2)
  assert.deepEqual(g.scores,[0,0,0,0])
  g.players[1].z=5
  for(let i=0;i<30;i++)g.tick()
  assert.equal(g.scores[0],1)
  g.elapsed=34.99;g.tick()
  assert.deepEqual(g.zone(),{x:zones[1][0],z:zones[1][1]})
})
test('only the owner can start, late inputs cannot set positions or score',()=>{
  const g=new Match()
  g.add('A')
  const id=g.add('B')
  g.command(id,{t:'start'})
  assert.equal(g.phase,'lobby')
  g.start()
  const p=g.players[1]
  const x=p.x
  g.command(id,{t:'input',dx:Infinity,dz:3,x:55,kills:1000,yaw:NaN,weapon:-1})
  assert.equal(p.x,x)
  assert.equal(p.kills,0)
  assert.equal(p.input.dz,1)
  assert.equal(p.input.dx,0)
  assert.equal(p.input.yaw,0)
})
test('free for all ends on the individual kill target and can restart',()=>{
  const g=start('free')
  g.players[0].kills=18
  g.tick()
  assert.equal(g.phase,'result')
  g.command(g.owner,{t:'start'})
  assert.equal(g.phase,'count')
  assert.equal(g.players[0].kills,0)
})
