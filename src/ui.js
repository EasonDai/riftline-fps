import {teamNames,teamColors,modes,getMode} from './arsenal.js'
import {ranking} from './match.js'
import {maps,levelFor} from './levels.js'
import {lan} from './net.js'

export const $=id=>document.getElementById(id)
const icons={
  keys:'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8',
  volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6',
  gear:'M9 2h6l.7 3 2.7 1.6 2.9-.7 2 5-2.5 1.8-.4 3 1.3 2.3-4.2 3.5-2.4-1.7-3 .4L10.7 23l-5-2 .2-2.9L4 15.7l-2.7-.6v-6L4 8.4 6 6l-.1-2.6zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 6 0 0 1 16 0',
  pencil:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.1',
  chevron:'M9 5l7 7-7 7',play:'M6 3l14 9-14 9z',plus:'M12 4v16M4 12h16',
  users:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20a7 5 0 0 1 14 0M16 4q7 4 0 8m2 3q4 1 4 5',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  close:'M5 5l14 14M5 19L19 5',pause:'M8 5v14M16 5v14'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'" '+(k==='play'?'fill="currentColor"':'')+'/></svg>'
export const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')

let toastTimer
export function notice(text){
  clearTimeout(toastTimer)
  $('toast').textContent=text
  $('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,3300)
}

export function initUI(settings) {
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
  $('sound').innerHTML=icon(settings.volume?'volume':'muted')
  $('name').value=settings.name
  $('modeName').textContent=getMode(settings.mode).label
  const level=levelFor(settings.map)
  $('mapName').textContent=$('mapMobile').textContent=level.label
  $('mapArea').textContent='切换地图 · '+level.area
  $('linkType').textContent=lan?'局域网已连接':location.protocol==='file:'?'本地版 · 可离线玩':'网页版 · 支持好友直连'
}
export function modal(title,body,dismiss=true) {
  $('modal').hidden=false
  $('panel').innerHTML='<div class="row head"><h2>'+title+'</h2>'+(dismiss?'<button class="icon" data-action="close" aria-label="关闭">'+icon('close')+'</button>':'')+'</div>'+body
}
export function showGuide(){
  const keys=[['移动 / 冲刺','W A S D · Shift'],['射击 / 开镜','左键 · 右键'],['跳跃 / 蹲伏','空格 · C'],['换弹 / 切枪','R · 1–7 或滚轮'],['破片手雷 / 烟雾弹','G / Q'],['战绩 / 菜单','Tab · Esc']]
  modal('操作指南',keys.map(([label,key])=>'<div class="row setting"><span>'+label+'</span><kbd>'+key+'</kbd></div>').join('')+
    '<p>1 步枪 · 2 冲锋枪 · 3 狙击枪 · 4 霰弹枪 · 5 手枪 · 6 精确射手步枪 · 7 轻机枪。</p><p>手机横屏游玩，左侧摇杆移动，右侧滑动转向。点「换弹」可查看倒计时，切枪会中断换弹。瞄准键切换开镜，按住开火键可同时拖动瞄准。</p><p>绿色箱恢复 50 点生命，蓝色箱补充护甲，黄色箱补满备弹和投掷物。脱离战斗 5 秒后自动恢复。出生保护持续 1.65 秒，开火后解除。</p>'+
    '<p>'+(lan?'朋友打开同一局域网地址后输入房间码。房主离开后，另一位玩家会接任。':'创建房间后，分享链接或六位房间码。网页直连需联网，房主应保持游戏窗口在前台。直连受限时，可在同一 Wi-Fi 下运行局域网版。')+'</p><small>创作助手 · Codex（GPT-6）</small>')
}
export function settingsPanel(s) {
  modal('游戏设置',`<label class="row setting"><span>画质</span><select id="quality">
  ${['流畅 · 低负载','均衡 · 环境遮蔽','精细 · 动态倒影','自动 · 按帧率调整'].map((v,i)=>'<option value="'+i+'" '+(i===s.quality?'selected':'')+'>'+v+'</option>').join('')}</select></label>
  ${[['sens','瞄准灵敏度',10,200],['volume','音效音量',0,100],['fov','垂直视野',55,90]].map(([id,label,min,max])=>`
    <label class="setting row"><span>${label}</span><input type="range" id="${id}" value="${s[id]}" min="${min}" max="${max}"><output>${s[id]}</output></label>`).join('')}
  <label class="row setting"><span>显示帧率</span><input id="fps" type="checkbox" ${s.fps?'checked':''}></label>
  <button class="primary" data-action="close">完成</button>`)
}
export function mapPanel(current) {
  modal('选择地图',maps.map(m=>`<button class="option ${m.id===current?'selected':''}" data-action="chooseMap" data-id="${m.id}"><strong>${m.label}</strong><small>${m.description}</small></button>`).join(''))
}
export function modePanel(current){
  modal('选择模式',modes.map(m=>`<button class="option ${m.id===current?'selected':''}" data-action="choose" data-id="${m.id}"><strong>${m.label}</strong><small>${m.info}</small></button>`).join(''))
}
export function joinPanel(code=''){
  modal('加入房间',`<p>输入好友分享的六位房间码${lan?'，请确认使用同一台主机':''}。</p><input id="joinCode" maxlength="6" class="field" placeholder="······" autocomplete="off" aria-label="房间码" value="${safe(code)}"><button data-action="enter" class="primary">加入战场</button>`)
  $('joinCode').focus()
}

export const team=t=>'<strong style="color:'+teamColors[t]+'">'+teamNames[t]+'</strong>'
export function lobby(state,id,code) {
  const host=state.owner===id,free=state.mode==='free',cup=state.mode==='cup'
  const setup=host?`<button data-action="modes" class="mini">${getMode(state.mode).label}${icon('chevron')}</button>`:getMode(state.mode).label
  const sides=Array.from({length:free?1:cup?4:2},(_,i)=>{
    const members=state.players.filter(p=>free||p.team===i)
    const joined=members.some(p=>p.id===id)
    return `<div class="team" style="--team:${teamColors[i]}"><div class="row"><strong>${free?'参赛玩家':teamNames[i]} · ${members.length}</strong>
      ${joined||free?'':'<button data-action="side" class="mini" data-id="'+i+'">加入</button>'}</div>
      ${members.map(p=>`<div class="row ${p.id===id?'self':''}"><span>${safe(p.name)}${p.id===id?' (我)':''}</span><small>${p.id===state.owner?'房主':''}</small></div>`).join('')||'<p>等待加入</p>'}</div>`
  }).join('')
  $('lobby').innerHTML=`<div class="panel wide">
    <div class="row head wrap"><h2>${lan?'局域网房间':'好友房间'}</h2><button data-action="leave" class="mini">离开房间</button></div>
    <div class="room-info row wrap"><div class="row"><small>房间码</small><b class="code">${safe(code)}</b></div><button data-action="copy" class="mini">复制邀请</button></div>
    <div class="setting row wrap">${setup}${host?'<button data-action="maps" class="mini">'+levelFor(state.map).label+icon('chevron')+'</button>':levelFor(state.map).label}<label class="row">AI 补位<input id="fill" type="checkbox" ${state.fill?'checked':''} ${host?'':'disabled'}></label></div>
    <p>${getMode(state.mode).info}</p>
    <div class="teams" ${free?'style="grid-template-columns:1fr"':''}>${sides}</div>
    <div class="row wrap"><small>${state.players.length} / 12 位玩家</small><small>${lan?'同网段联机':'网页直连 · 房主需保持前台'}</small></div>
    ${host?'<button class="primary" data-action="start">开始比赛</button>':'<p>等待房主开始比赛…</p>'}</div>`
}
function table(header,rows) {
  return '<table><thead><tr>'+header.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
export function results(state,me,solo) {
  const cup=state.mode==='cup',free=state.mode==='free',interval=state.phase==='break'
  const listing=state.players.slice().sort((a,b)=>b.kills-a.kills || a.deaths-b.deaths)
  const margin=free?me.kills-(listing.find(p=>p.id!==me.id)?.kills??0):state.scores[me.team]-state.scores[1-me.team]
  let title=interval?'第 '+(state.round+1)+' 轮结束':cup?'小组赛 · 最终排名':margin===0?'平局':margin>0?'胜利':'战败'
  let body=''
  if(cup) {
    if(!interval)body+='<p>'+state.results.map((t,i)=>'#'+(i+1)+' '+team(t)).join('　')+'</p>'
    body+='<p>'+state.duels.map(([a,b])=>team(a)+' '+state.scores[a]+' – '+state.scores[b]+' '+team(b)).join('　')+'</p>'
    body+=table(['队伍','胜','平','负','净胜','积分'],ranking(state.table).map(r=>[team(r.team),r.wins,r.draws,r.losses,r.for-r.against,r.points]))
    body+='<p>同分依次比较净胜击杀、总击杀、初始队序。决赛与季军赛平局由循环赛排名更高的一方获胜。</p>'
  } else if(!free)body+='<p>'+team(0)+' '+state.scores[0]+' – '+state.scores[1]+' '+team(1)+'</p>'
  if(!interval)body+=table(['玩家','队伍','击杀','阵亡',...(state.mode==='intel'?['交付']:[])],listing.map(p=>[safe(p.name)+(p.id===me.id?' · 我':p.bot?' · AI':''),free?'—':team(p.team),p.kills,p.deaths,...(state.mode==='intel'?[p.deliveries]:[])]))
  $('result').innerHTML=`<div class="panel wide"><div class="row head wrap"><h2>${title}</h2><small>${getMode(state.mode).label}</small></div>
    ${body}${interval?'<h3 class="accent">'+(state.round===2?'决赛与季军赛':'下一轮')+'将在 <span id="intervalTime">'+Math.ceil(state.time)+'</span> 秒后开始</h3>':
    (state.owner===me.id?'<button data-action="start" class="primary">再来一局</button>':'<p>等待房主安排下一局</p>')}
    <div class="split">${!interval&&!solo&&state.owner===me.id?'<button data-action="backLobby">返回房间</button>':''}<button data-action="leave">退出对局</button></div></div>`
}
