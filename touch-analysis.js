// Supplemental overview panels. Source timestamps are milliseconds relative to the first message.
if (!document.body.classList.contains('correlation-page')) {
  const day=86400000, colors=['#237ba2','#158477','#8b66aa','#c7d2df'];
  const host=document.querySelector('#touchAnalysis');
  const elem=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el};
  const append=(root,tag,text)=>root.appendChild(elem(tag,text));
  const percent=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
  function button(parent,label,action){const b=append(parent,'button',label);b.type='button';b.onclick=action;return b}
  function selector(parent,label,values,value,change){
    const l=append(parent,'label',label+' '),s=append(l,'select');
    values.forEach(v=>s.add(new Option(String(v),String(v))));s.value=String(value);s.onchange=()=>change(Number(s.value));return s;
  }
  const firstAfter=(times,t,end)=>times.some(v=>v>t&&v<end);
  const opted=[15,30];let focusN=12,focusRound=1,chosen='demo-1';
  const xml=(svg,tag,attrs,txt)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt!==undefined)e.textContent=txt;svg.append(e);return e};
  function svgIn(panel,label){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 740 205');svg.setAttribute('aria-label',label);svg.setAttribute('role','img');panel.append(svg);return svg;
  }
  function selectID(ids,title,panel){
    if(!ids.length)return;
    panel.querySelector('.touch-pick')?.remove();
    const box=append(panel,'div');box.className='touch-pick';append(box,'b',title+' · '+ids.length+' 个会话 ');
    let shown=0;const list=append(box,'div');const more=button(box,'更多 ID',()=>fill());
    function fill(){for(const r of ids.slice(shown,shown+80))button(list,r.id,()=>{chosen=r.id;timeline();showSession(r)});shown+=80;more.hidden=shown>=ids.length}fill();
  }
  const titles=['首次支付前至少推荐 N 次的会话占比','逐轮支付标签命中率','逐轮用户反应','推荐次数与实际触达天数','会话事件时间轴'];
  const panels=titles.map(()=>append(host,'article'));
  function panel(i,hint){const p=panels[i];p.replaceChildren();append(p,'h2',titles[i]);append(p,'p',hint);return p}
  let base=[],limit=Infinity;
  function cumulative(){
    const p=panel(0,'分母是各窗口内首次命中支付标签且能核定推荐次数的会话。两条线共享同一批会话起点，较长窗口包含较短窗口。');
    const controls=append(p,'div');opted.forEach((v,i)=>selector(controls,i?'对比窗口（天）':'窗口（天）',[1,3,7,15,30],v,n=>{opted[i]=n;cumulative()}));
    const groups=opted.map(d=>base.filter(r=>{const e=touchEvents[r.id];return e.tag!==null&&e.tag>=0&&e.tag<=Math.min(limit,d*day)&&Number.isInteger(r.pushBeforePaid)}));
    const max=Math.max(12,...groups.flat().map(r=>r.pushBeforePaid));focusN=Math.min(focusN,max);
    selector(controls,'推荐次数 N',Array.from({length:max+1},(_,i)=>i),focusN,n=>{focusN=n;cumulative()});
    const svg=svgIn(p,titles[0]),x=n=>48+650*Math.log1p(n)/Math.log1p(max),y=v=>174-145*v;
    for(const v of [0,.5,1]){xml(svg,'line',{x1:48,x2:700,y1:y(v),y2:y(v),stroke:'#dae3ea'});xml(svg,'text',{x:3,y:y(v)+4},v*100+'%')}
    for(const n of [...new Set([0,1,3,6,12,30,100,max])].sort((a,b)=>a-b).filter(n=>n<=max))xml(svg,'text',{x:x(n),y:197,'text-anchor':'middle'},n);
    groups.forEach((group,i)=>{
      if(!group.length){append(p,'p',opted[i]+' 天内无可比较会话');return}
      const ge=n=>group.filter(r=>r.pushBeforePaid>=n);
      const points=Array.from({length:max+1},(_,n)=>x(n)+','+y(ge(n).length/group.length)).join(' ');
      xml(svg,'polyline',{points,fill:'none',stroke:colors[i],'stroke-width':3});
      const selected=ge(focusN);xml(svg,'circle',{cx:x(focusN),cy:y(selected.length/group.length),r:5,fill:colors[i]});
      const b=button(p,opted[i]+' 天 · 至少 '+focusN+' 次：'+selected.length+'/'+group.length+'（'+percent(selected.length,group.length)+'）',()=>selectID(selected,'至少 '+focusN+' 次',p));b.style.borderColor=colors[i];
    });
    append(p,'small','横轴采用对数间距以保留长尾，数字为实际推荐次数。');
  }
  function rounds(){
    const p=panel(1,'每轮从推荐发出开始，观察至下一次推荐或 7 天，以先到者为准。进入分母的会话在本轮开始时尚未打标。单列随访不足，柱高为已判定会话的标签命中比例。');
    const react=panel(2,'按相同轮次观察用户回复（含图片）及雷达点击。灰色表示可见区间内未观察到这两类事件，普通链接点击未知。');
    const max=Math.max(1,...base.map(r=>touchEvents[r.id].pushes.length));focusRound=Math.min(focusRound,max);
    selector(p,'查看轮次',Array.from({length:max},(_,i)=>i+1),focusRound,n=>{focusRound=n;rounds()});
    const rounds=[...new Set([1,2,3,4,5,6,8,10,12,16,20,30,focusRound])].sort((a,b)=>a-b).filter(n=>n<=max);
    for(const n of rounds){
      const paid=[],seen=[],short=[],responses=[[],[],[],[]];
      for(const r of base){
        const e=touchEvents[r.id],start=e.pushes[n-1];if(start===undefined||start>limit)continue;
        const next=e.pushes[n]??Infinity,end=Math.min(next,start+7*day);
        const stop=Math.min(end,limit+1);
        const reply=firstAfter(e.replies,start,stop),click=firstAfter(e.clicks,start,stop);
        responses[reply?(click?2:0):(click?1:3)].push(r);
        if(e.tag!==null&&e.tag<=start)continue;
        const hit=e.tag!==null&&e.tag<=Math.min(end,limit)&&e.tag>start;
        if(hit)paid.push(r);
        if(hit||(end<=limit&&e.end>=end))seen.push(r);else short.push(r);
      }
      const row=append(p,'div');row.className='touch-row';append(row,'b','第 '+n+' 次');
      const track=append(row,'span');track.className='touch-track';const bar=append(track,'i');bar.style.width=(seen.length?100*paid.length/seen.length:0)+'%';
      button(row,percent(paid.length,seen.length)+' · '+paid.length+'/'+seen.length,()=>selectID(paid,'命中',p));
      button(row,'已判定 '+seen.length,()=>selectID(seen,'已判定',p));button(row,'随访不足 '+short.length,()=>selectID(short,'随访不足',p));
      const rr=append(react,'div');rr.className='touch-row';append(rr,'b','第 '+n+' 次');const stack=append(rr,'div');stack.className='touch-stack';
      const total=responses.reduce((s,g)=>s+g.length,0);
      responses.forEach((g,i)=>{if(!g.length)return;const name=['仅回复','仅雷达点击','两者都有','未观察到'][i];const b=button(stack,'',()=>selectID(g,name,react));b.style.width=100*g.length/total+'%';b.style.background=colors[i];b.title=b.ariaLabel=name+' '+g.length+'/'+total+'（'+percent(g.length,total)+'）'});append(rr,'span',total+' 个');
    }
    ['仅回复','仅雷达点击','两者都有','未观察到'].forEach((s,i)=>{const l=append(react,'small','● '+s+'　');l.style.color=i===3?'#667684':colors[i]});
  }
  function heat(){
    const p=panel(3,'前 7 天按推荐总次数和发生推荐的北京时间自然日数分组。分母取第 7 天前未打标且有至少 14 天可见记录的会话；颜色为第 7 至 14 天首次命中标签的比例。少于 20 个样本显示灰色。');
    if(limit<14*day){append(p,'p','当前观察窗口不足 14 天。');return}
    const groups=Array.from({length:8},()=>Array.from({length:6},()=>[]));
    for(const r of base){const e=touchEvents[r.id];if(e.end<14*day||(e.tag!==null&&e.tag<7*day))continue;
      const early=e.pushes.filter(t=>t<7*day),days=new Set(early.map(t=>Math.floor((e.start+t+8*3600000)/day))).size;
      const n=early.length;groups[Math.min(days,7)][n===0?0:n===1?1:n<=3?2:n<=6?3:n<=12?4:5].push(r)}
    const table=append(p,'table'),head=append(table,'tr');['触达天数 / 次数','0','1','2–3','4–6','7–12','13+'].forEach(s=>append(head,'th',s));
    groups.forEach((bins,i)=>{const tr=append(table,'tr');append(tr,'th',i===7?'7+ 天':i+' 天');bins.forEach(g=>{const td=append(tr,'td');if(!g.length){td.textContent='—';return}const hits=g.filter(r=>{const t=touchEvents[r.id].tag;return t!==null&&t<14*day});const rate=hits.length/g.length;td.style.background=g.length<20?'#edf0f3':`hsl(173 48% ${95-50*Math.min(rate/.1,1)}%)`;button(td,hits.length+'/'+g.length+' · '+percent(hits.length,g.length),()=>selectID(g,'格内全部会话',p))})});
  }
  function timeline(){
    const p=panel(4,'按北京时间展示推荐、回复、雷达点击、首次流失标记与首次支付打标，可按日展开并查看原始聊天。');
    if(!base.length){append(p,'p','当前范围无会话');return}
    let r=base.find(r=>r.id===chosen)||base.find(r=>r.paid)||base[0];chosen=r.id;
    const input=append(p,'input');input.value=chosen;input.setAttribute('aria-label','会话 ID');
    function locate(){if(!base.some(r=>r.id===input.value.trim())){msg.textContent='当前月份内未找到此会话';return}chosen=input.value.trim();timeline()}
    button(p,'查看会话',locate);input.onkeydown=e=>{if(e.key==='Enter')locate()};button(p,'打开完整聊天',()=>showSession(r));const msg=append(p,'span');
    const e=touchEvents[r.id],events=[];function add(t,name){if(t!==null&&t<=limit)events.push([t,name])}
    e.pushes.forEach((t,i)=>add(t,'第 '+(i+1)+' 次推荐 · '+e.kinds[i]));e.replies.forEach(t=>add(t,'用户回复'));e.clicks.forEach(t=>add(t,'雷达点击'));add(e.churn,'首次流失标记');add(e.tag,'首次支付打标');
    if(e.tag!==null&&e.tag<=limit)append(p,'p','首次支付打标前 '+e.pushes.filter(t=>t<e.tag).length+' 次推荐，打标同时及之后（当前窗口） '+e.pushes.filter(t=>t>=e.tag&&t<=limit).length+' 次。');
    const days=new Map();for(const [t,name] of events.sort((a,b)=>a[0]-b[0])){const time=new Date(e.start+t+8*3600000).toISOString(),d=time.slice(0,10);if(!days.has(d))days.set(d,[]);days.get(d).push([time.slice(11,19),name])}
    if(!days.size)append(p,'p','当前窗口未观察到上述事件。');
    for(const [d,items] of days){const det=append(p,'details');det.open=days.size===1||items.some(i=>i[1]==='首次支付打标');append(det,'summary',d+' · '+items.length+' 个事件');for(const [clock,name] of items){const l=append(det,'div',clock+'　'+name);l.className='touch-event';if(name==='首次支付打标')l.classList.add('touch-pay')}}
  }
  function refresh(){base=cohort.filter(r=>touchEvents[r.id]);limit=windowDays*day;cumulative();rounds();heat();timeline()}
  $('#month').addEventListener('change',refresh);$('#days').addEventListener('change',refresh);refresh();
}
