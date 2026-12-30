export const weapons = [
  {name:'AR–36', type:'突击步枪', sound:'rifle', capacity:30, cooldown:.101, damage:26, head:1.82, reload:1.87, range:38, spread:.008, recoil:.013, zoom:1.43},
  {name:'K9', type:'冲锋枪', sound:'smg', capacity:36, cooldown:.073, damage:20, head:1.65, reload:1.53, range:21, spread:.014, recoil:.009, zoom:1.25},
  {name:'M82–R', type:'狙击步枪', sound:'sniper', capacity:6, cooldown:1.08, damage:81, head:2, reload:2.32, range:110, spread:.044, recoil:.068, zoom:3.9},
  {name:'S12',type:'泵动霰弹枪',sound:'shotgun',capacity:7,cooldown:.86,damage:16,head:1.28,reload:2.55,range:7,spread:.074,recoil:.074,zoom:1.19,pellets:9},
  {name:'P9',type:'半自动手枪',sound:'pistol',capacity:15,cooldown:.17,damage:31,head:1.9,reload:1.31,range:19,spread:.012,recoil:.026,zoom:1.24,semi:true},
  {name:'SR–14',type:'精确射手步枪',sound:'dmr',capacity:14,cooldown:.285,damage:49,head:2.15,reload:2.06,range:58,spread:.019,recoil:.041,zoom:2.42,semi:true},
  {name:'LM–76',type:'轻机枪',sound:'rifle',capacity:75,cooldown:.086,damage:24,head:1.67,reload:3.72,range:34,spread:.019,recoil:.018,zoom:1.33}
]
export const teamNames = ['苍鹰','赤狐','金狼','紫电']
export const teamColors = ['#54d9ff','#ff6952','#f5c246','#bf9bff']
export const modes = [
  {id:'team',label:'团队死斗',duration:240,goal:30,info:'两队交锋，先获 30 次击杀或 4 分钟内得分更高的一队获胜。'},
  {id:'zone',label:'移动据点',duration:240,goal:100,info:'每 35 秒转移据点。独占时每秒得 1 分，双方同时在场时暂停计分。先得 100 分获胜。'},
  {id:'intel',label:'情报争夺',duration:300,goal:3,info:'夺取金色情报箱并带回己方交付点。携带者阵亡时掉落，15 秒无人拾取则归位。先送达 3 次获胜。'},
  {id:'cup',label:'小组循环赛',duration:90,goal:0,info:'四队同时打三轮循环赛，每轮 90 秒。胜 3 分、平 1 分。前两名争冠，另两队争季军。'},
  {id:'free',label:'自由混战',duration:240,goal:18,info:'各自为战，先获 18 次击杀或限时内击杀最多的玩家获胜。'}
]
export const getMode=id=>modes.find(m=>m.id===id)??modes[0]
