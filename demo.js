// Deterministic fictional sessions. No customer exports or API calls.
const payload={sessions:[],examples:{},actionNames:{A02:'课程推荐候选',U02:'用户回复'}};
const touchEvents={},demoChats={};
for(let i=1;i<=72;i++){
  const id='demo-'+i, month=i%2?'2026-10':'2026-11', date=month+'-01';
  const start=Date.parse(date+'T09:00:00+08:00'),day=86400000;
  const kinds=['扫码资源推荐','课程推荐','雷达卡片'],category=['数学课程','语文课程','英语课程'][i%3];
  const pushes=Array.from({length:i%19},(_,n)=>n*day/2);
  const types=pushes.map((_,n)=>kinds[(i+n)%3]),replies=pushes.filter((_,n)=>(n+i)%4===0).map(t=>t+60000);
  const clicks=pushes.filter((_,n)=>types[n]==='雷达卡片'&&(n+i)%2===0).map(t=>t+120000);
  const last=pushes.at(-1)??0,tag=pushes.length&&i%7===0?last+300000:null,churn=pushes.length&&i%5===0?last+360000:null;
  const events=pushes.map((t,n)=>({day:t/day,kind:types[n],scene:category}));
  const chat=pushes.map((t,n)=>({time:start+t,type:2,role:'2',content:'模拟消息：'+types[n]+'（'+category+'）'}));
  replies.forEach(t=>chat.push({time:start+t,type:2,role:'1',content:'模拟回复：想了解课程内容。'}));
  demoChats[id]=chat;
  touchEvents[id]={start,end:Math.max(last+day,15*day),pushes,kinds:types,replies,clicks,tag,churn};
  const firstReaction=Math.min(...replies,...clicks);
  const next=pushes[1]??Infinity;
  const counts=k=>types.filter(v=>v===k).length;
  payload.sessions.push({id,month,date,push:pushes.length,course:counts('课程推荐'),ordinary:counts('扫码资源推荐'),radar:counts('雷达卡片'),category:[category],messages:chat.length,reply:replies.length,radarClicks:clicks.length,paid:tag!==null,churn:churn!==null,tagDay:tag===null?null:tag/day,tagTime:tag===null?'':new Date(start+tag+8*3600000).toISOString().slice(0,19),pushBeforePaid:tag===null?null:pushes.length,firstPushDay:pushes.length?0:null,firstReplyDay:replies.length?replies[0]/day:null,firstChurnDay:churn===null?null:churn/day,lastObservedDay:touchEvents[id].end/day,firstTouch:pushes.length?{kind:types[0],sent:start,day:0,reaction:firstReaction<next?firstReaction/day:null,loss:churn!==null&&churn<next?churn/day:null}:null,recommendationEvents:events,actions:{A02:counts('课程推荐'),U02:replies.length},first24Actions:{},firstFourActions:[],flowSteps:[],interactionMode:pushes.length?'推荐后未见真实用户回复':'未观察到推荐推送',pushAfterClick:0,cardFirstPhase:{},cardScenes:{radar:[],ordinary:[]}});
}
