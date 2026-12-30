import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,STEP,neutral} from '../src/match.js'
import {maps} from '../src/levels.js'
import {move,dist,wallDistance,visible,clearance} from '../src/physics.js'
import {weapons} from '../src/arsenal.js'
import {route,think} from '../src/bots.js'
import {supplyPoints,advanceDevices,throwDevice,advanceIntel,pickup,extraction} from '../src/equipment.js'

function match(map='yard',mode='team'){
  const game=new Match({map,mode,fill:false})
  game.add('Test A');game.add('Test B')
  game.start()
  game.phase='live';game.time=160
  for(const p of game.players)p.shield=0
  return game
}
test('all four maps have reachable supplies, spawns and elevated targets',()=>{
  for(const level of maps) {
    const start={x:1,y:0,z:27}
    const points=[...level.zones,...level.spawns.flat()].map(([x,z,y=0])=>({x,y,z}))
    for(const goal of [...points,...supplyPoints(level)]){
      const path=route(start,goal,level)
      const info=level.id+' '+JSON.stringify(goal)
      assert.ok(clearance(level.solids,goal.x,goal.z,goal.y,1.81),info)
      assert.ok(path.length>0,info)
      assert.ok(dist(path[0],goal)<.9 && Math.abs(path[0].y-goal.y)<.05,info)
    }
  }
})
test('actual bot controls ascend the stairs to every elevated point',()=>{
  for(const level of maps)for(const [x,z,y] of level.zones){
    if(!y)continue
    const game=match(level.id)
    const p=game.players[0],goal={x,y,z}
    Object.assign(p,{x:1,z:27,input:neutral()})
    for(let i=0;i<36/STEP;i++){
      think(p,[{...goal,hp:100,shield:1}],goal,STEP,level)
      move(p,p.input,STEP,level)
      if(Math.abs(p.y-y)<.2&&dist(p,goal)<1.32)break
    }
    assert.ok(Math.abs(p.y-y)<.2&&dist(p,goal)<1.32,level.id+' '+JSON.stringify(goal))
  }
})
test('floors block sight, blast and bullets. A player can walk under the bridge',()=>{
  const game=match('sky')
  const [a,b]=game.players
  Object.assign(a,{x:0,z:0,y:0});Object.assign(b,{x:0,z:0,y:3.2})
  assert.equal(visible(a,b,game.level),false)
  assert.ok(wallDistance({x:0,y:1,z:0},{x:0,y:1,z:0},100,0,game.level)<2)
  game.devices.push({x:0,z:0,y:1,vx:0,vy:0,vz:0,owner:a.id,kind:'frag',ttl:0})
  advanceDevices(game,STEP)
  assert.equal(b.hp,100)
  move(a,{...neutral(),dz:1},STEP,game.level)
  assert.ok(a.z<0)
})
test('manual reload conserves rounds, cancels cleanly on switch and consumes only missing ammo',()=>{
  const game=match()
  const a=game.players[0]
  a.mags[0]=18
  const reserve=a.reserve[0]
  game.command(a.id,{t:'input',reload:true})
  game.tick()
  assert.ok(a.reload>0)
  game.command(a.id,{t:'input',weapon:5})
  game.tick()
  assert.equal(a.mags[0],18)
  assert.equal(a.reserve[0],reserve)
  game.command(a.id,{t:'input',weapon:0,reload:true})
  for(let i=0;i<70;i++)game.tick()
  assert.equal(a.mags[0],30)
  assert.equal(a.reserve[0],reserve-12)
})
test('all seven weapons handle full, low reserve, empty and automatic reloads',()=>{
  for(const [index,w] of weapons.entries()){
    const game=match()
    const p=game.players[0]
    p.weapon=index
    const reload=()=>{game.command(p.id,{t:'input',reload:true});game.tick()}
    reload()
    assert.equal(p.reload,0,w.name+' full magazine')
    p.mags[index]=0
    p.reserve[index]=2
    game.tick()
    assert.equal(p.reload,w.reload,w.name+' automatically reloads')
    for(let i=0;i<Math.ceil(w.reload/STEP)+1;i++)reload()
    assert.equal(p.reload,0)
    assert.equal(p.mags[index],2)
    assert.equal(p.reserve[index],0)
    assert.equal(game.events.filter(e=>e.type==='reload').length,1,w.name+' deduplicates reload input')
    p.mags[index]=0
    reload()
    assert.equal(p.reload,0,w.name+' cannot reload without reserve ammo')
  }
})
test('seven weapons, shotgun pellet trace, pistol trigger and armour',()=>{
  const game=match()
  const [a,b]=game.players
  Object.assign(a,{x:0,z:1,yaw:0,pitch:0,weapon:3})
  Object.assign(b,{x:0,z:0,armor:50})
  game.shoot(a)
  assert.equal(weapons.length,7)
  assert.equal(game.events[0].pellets.length,8)
  assert.equal(b.armor,0)
  assert.equal(b.hp,0)
  assert.equal(b.dead,3)
  assert.equal(game.snapshot(a.id).players[1].fallYaw,0)
  a.cool=0;a.weapon=4
  game.command(a.id,{t:'input',fire:true,tap:true})
  for(let i=0;i<14;i++)game.tick()
  assert.equal(a.mags[4],14)
})
test('a thrown smoke grenade deploys, blocks sight, expires and can be resupplied',()=>{
  const game=match()
  const [a,b]=game.players
  Object.assign(a,{x:0,z:10,yaw:0,pitch:-1.25})
  throwDevice(game,a,'smoke')
  assert.equal(a.smoke,0)
  for(let i=0;i<87;i++)advanceDevices(game,STEP)
  assert.equal(game.clouds.length,1)
  Object.assign(b,{x:0,z:3})
  assert.equal(visible(a,b,game.level,game.clouds),false)
  for(let i=0;i<320;i++)advanceDevices(game,STEP)
  assert.equal(game.clouds.length,0)
  Object.assign(a,supplyPoints(game.level).find(s=>s.kind==='ammo'))
  pickup(game,a)
  assert.equal(a.smoke,1)
})
test('intel follows a carrier, drops when downed and scores at extraction',()=>{
  const game=match('sky','intel')
  const [a,b]=game.players
  Object.assign(a,{x:0,y:3.2,z:0})
  advanceIntel(game)
  assert.equal(game.intel.carrier,a.id)
  game.hurt(b,a,150,0,{})
  assert.equal(game.intel.carrier,0)
  assert.ok(Math.abs(game.intel.y-3.2)<.00001)
  Object.assign(b,{x:0,y:3.2,z:0})
  advanceIntel(game)
  Object.assign(b,extraction(1))
  advanceIntel(game)
  assert.equal(game.scores[1],1)
  assert.equal(b.deliveries,1)
  assert.equal(game.intel.carrier,0)
})
test('rooms use their own level, even when active concurrently',()=>{
  const a=match('yard'), b=match('sky')
  assert.equal(a.snapshot(a.owner).map,'yard')
  assert.equal(b.snapshot(b.owner).map,'sky')
  const p={x:0,y:0,z:0},q={...p,y:3.2}
  assert.equal(visible(p,q,a.level),true)
  assert.equal(visible(p,q,b.level),false)
})
