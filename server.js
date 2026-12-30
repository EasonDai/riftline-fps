import http from 'node:http'
import {readFileSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {WebSocketServer,WebSocket} from 'ws'
import {Room,roomCode} from './src/room.js'

const port=Number(process.env.PORT || 8787)
const bind=process.env.HOST || '0.0.0.0'
const local=Object.values(networkInterfaces()).flat().filter(item=>item.family==='IPv4'&&!item.internal)
const address=bind==='0.0.0.0'?(local.find(a=>/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))?.address??'127.0.0.1'):bind
const base='http://'+address+':'+port+'/'
const rooms=new Map()
const server=http.createServer((req,res)=>{
  const path=req.url.split('?')[0]
  if(req.method!=='GET' || !['/','/index.html'].includes(path)){
    res.writeHead(404).end()
    return
  }
  const host=req.headers.host?.split(':')[0]
  const share=local.some(a=>a.address===host)?'http://'+host+':'+port+'/':base
  const html=readFileSync('index.html','utf8').replace('<head>','<head><meta name="rift-lan" content="'+share+'">')
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'})
  res.end(html)
})
const sockets=new WebSocketServer({server,path:'/match',maxPayload:2048,
  verifyClient:({origin,req})=>origin==='http://'+req.headers.host})
sockets.on('connection',socket=>{
  let room,id
  const timer=setTimeout(()=>{if(!id)socket.close()},12000)
  const send=msg=>{
    if(socket.readyState!==WebSocket.OPEN||socket.bufferedAmount>128000)return false
    socket.send(JSON.stringify(msg))
  }
  socket.alive=true
  socket.on('pong',()=>socket.alive=true)
  socket.on('error',()=>socket.terminate())
  socket.on('close',()=>{
    clearTimeout(timer)
    if(!room)return
    room.leave(id)
    if(!room.clients.size)rooms.delete(room.code)
  })
  socket.on('message',bytes=>{
    let msg
    try{msg=JSON.parse(bytes.toString())}catch{return}
    if(!msg||typeof msg!=='object')return
    if(id)return room.message(id,msg)
    if(msg.t!=='join')return
    if(msg.join)room=rooms.get(msg.join)
    else {
      if(rooms.size>=64)return send({t:'error',message:'主机房间数已满'})
      let code=roomCode()
      while(rooms.has(code))code=roomCode()
      room=new Room(code,msg)
      rooms.set(code,room)
    }
    if(!room)return send({t:'error',message:'未找到房间，请确认连接的是同一台主机'})
    try {id=room.join(msg.name,send)}
    catch(err){send({t:'error',message:err.message})}
  })
})
setInterval(()=>{
  for(const ws of sockets.clients){
    if(!ws.alive){ws.terminate();continue}
    ws.alive=false;ws.ping()
  }
},10000).unref()
server.listen(port,bind,()=>{
  console.log('裂谷行动  /  RIFTLINE  ·  局域网服务器')
  console.log('本机打开 http://127.0.0.1:'+port+'/')
  console.log('同一网络的朋友打开 '+base+' 并输入房间码')
  console.log('游戏期间请保留此窗口。按 Ctrl+C 关闭服务器。')
})
