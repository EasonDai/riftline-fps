import {Match,STEP} from './match.js'
export function roomCode() {
  const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>alphabet[v%alphabet.length]).join('')
}

export class Room {
  constructor(code,config) {
    this.code=code
    this.game=new Match(config)
    this.clients=new Map()
    this.clock=performance.now()
    this.buffer=0
    this.timer=setInterval(()=>this.advance(),1000/60)
    this.paused=false
  }
  join(name,send) {
    const id=this.game.add(name)
    this.clients.set(id,{send,after:this.game.serial})
    send({t:'hello',id,code:this.code})
    this.broadcast()
    return id
  }
  leave(id) {
    if(!this.clients.delete(id))return
    this.game.remove(id)
    this.broadcast()
    if(!this.clients.size)this.close()
  }
  message(id,msg) {
    const client=this.clients.get(id)
    if(!client || !msg || typeof msg!=='object')return
    if(msg.t==='ping'){
      client.send({t:'pong',at:Number(msg.at)})
      return
    }
    const error=this.game.command(id,msg)
    if(error)client.send({t:'error',message:error})
    else if(msg.t!=='input')this.broadcast()
  }
  advance() {
    const now=performance.now()
    this.buffer+=Math.min(250,now-this.clock)/1000
    this.clock=now
    if(this.paused){this.buffer=0;return}
    let send=false
    while(this.buffer>=STEP) {
      this.game.tick()
      this.buffer-=STEP
      const idle=this.game.phase==='lobby'||this.game.phase==='result'
      if(this.game.tickId%(idle?30:2)===0)send=true
    }
    if(send)this.broadcast()
  }
  broadcast(){
    for(const [id,c] of this.clients) {
      const state=this.game.snapshot(id,c.after)
      if(c.send({t:'state',state})!==false)c.after=this.game.serial
    }
  }
  close(){clearInterval(this.timer);this.clients.clear()}
}
