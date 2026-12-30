import {Room,roomCode} from './room.js'
import {Peer} from 'peerjs'

export const lan=!!document.querySelector('meta[name="rift-lan"]')
export const shareBase=()=>document.querySelector('meta[name="rift-lan"]')?.content || location.origin+location.pathname
export function connect(options,events) {
  const {kind,name,join}=options
  let done=false,online=false,send=()=>{},peer,ws,room,player,ping,watchdog,timeout
  let last=performance.now()
  const code=join||roomCode()
  function close(){
    if(done)return
    done=true
    clearTimeout(timeout)
    clearInterval(ping)
    clearInterval(watchdog)
    room?.close()
    ws?.close()
    peer?.destroy()
  }
  function fail(message) {
    if(done)return
    close()
    events.fail(message)
  }
  function receive(msg) {
    if(done||!msg)return
    last=performance.now()
    switch(msg.t) {
      case 'hello':
        online=true
        player=msg.id
        clearTimeout(timeout)
        events.hello(msg)
        if(kind!=='solo') {
          ping=setInterval(()=>send({t:'ping',at:performance.now()}),1800)
          watchdog=setInterval(()=>{
            if(!document.hidden && performance.now()-last>16000)fail('房间长时间无响应，请重新加入')
          },3000)
        }
        break
      case 'state': events.state(msg.state);break
      case 'pong':events.ping(Math.max(0,performance.now()-msg.at));break
      case 'error':online?events.notice(msg.message):fail(msg.message);break
    }
  }
  function local() {
    room=new Room(code,options)
    send=msg=>room.message(player,msg)
    player=room.join(name,msg=>receive(structuredClone(msg)))
    if(kind==='solo')send({t:'start'})
  }
  function listen(conn) {
    let id
    const timeout=setTimeout(()=>{if(!id)conn.close()},12000)
    const reply=msg=>{
      if(!conn.open || conn.dataChannel?.bufferedAmount>128000)return false
      conn.send(msg)
    }
    conn.on('open',()=>{
      clearTimeout(timeout)
      try{id=room.join(conn.metadata?.name,reply)}
      catch(e){reply({t:'error',message:e.message});setTimeout(()=>conn.close(),350)}
    })
    conn.on('data',msg=>room.message(id,msg))
    conn.on('close',()=>room.leave(id))
    conn.on('error',()=>{room.leave(id);conn.close()})
  }
  function webRTC(){
    const prefix='riftline-fps-v2-'
    peer=new Peer(join?undefined:prefix+code,{debug:0,secure:true})
    peer.on('open',()=>{
      if(online)return
      if(!join){local();return}
      const conn=peer.connect(prefix+code,{reliable:true,metadata:{name}})
      send=msg=>{if(conn.open && conn.dataChannel?.bufferedAmount<32000)conn.send(msg)}
      conn.on('data',receive)
      conn.on('close',()=>fail('房主已离开或网络中断'))
      conn.on('error',()=>fail('直连失败，请检查房间码或使用局域网版'))
    })
    peer.on('connection',conn=>{if(!join&&room)listen(conn);else conn.close()})
    peer.on('disconnected',()=>{
      if(done)return
      if(!online)return fail('信令服务连接失败，可用局域网版开房')
      if(!join && !peer.destroyed){
        events.notice('信令中断，正在恢复房间入口')
        setTimeout(()=>{if(!done && peer.disconnected)peer.reconnect()},2500)
      }
    })
    peer.on('error',e=>{
      if(online && !join && ['peer-unavailable','webrtc','network','server-error','socket-error'].includes(e.type))return
      fail(e.type==='peer-unavailable'?'房间不存在，请核对房间码':'网页直连失败，请重试或使用局域网版')
    })
  }
  function socket(){
    ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/match')
    send=msg=>{if(ws.readyState===1)ws.send(JSON.stringify(msg))}
    ws.onopen=()=>send({t:'join',...options})
    ws.onmessage=e=>receive(JSON.parse(e.data))
    ws.onerror=()=>fail('无法连接局域网主机')
    ws.onclose=()=>fail('局域网连接已中断')
  }
  timeout=setTimeout(()=>fail('连接超时，请检查网络或使用局域网版'),18000)
  queueMicrotask(()=>{
    if(done)return
    try {
      if(kind==='solo')local()
      else if(lan)socket()
      else webRTC()
    } catch { fail('连接失败，请检查浏览器的网络权限') }
  })
  return {send:msg=>send(msg),close,pause:value=>{if(kind==='solo'&&room)room.paused=value}}
}
