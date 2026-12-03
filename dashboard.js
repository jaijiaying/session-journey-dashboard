const all=payload.sessions;
const $=s=>document.querySelector(s);
const pct=(n,d)=>d?`${(100*n/d).toFixed(1)}%`:'—';
const fmt=n=>Number(n).toLocaleString('zh-CN');
let cohort=all,windowDays=Infinity;

function renderDrawerVisuals(body,rows){
  if(!rows.length)return;
  const section=document.createElement('section');section.className='drawer-visuals';
  const addTitle=(title,caption)=>{const h=document.createElement('h3');h.textContent=title;section.append(h);if(caption){const p=document.createElement('p');p.className='note';p.textContent=caption;section.append(p)}};
  const addBars=(groups,colors,denominator=rows.length)=>{
    const wrap=document.createElement('div');wrap.className='drawer-visual-bars';
    for(let i=0;i<groups.length;i++){
      const [label,subset]=groups[i];const button=document.createElement('button');button.type='button';button.className='drawer-visual-row';
      button.setAttribute('aria-label',`${label}，${fmt(subset.length)} 个会话，占本组 ${pct(subset.length,denominator)}，查看会话 ID`);
      const line=document.createElement('span');line.className='drawer-visual-label';const name=document.createElement('span');name.textContent=label;const value=document.createElement('b');value.textContent=`${fmt(subset.length)} · ${pct(subset.length,denominator)}`;line.append(name,value);
      const track=document.createElement('span');track.className='drawer-visual-track';const fill=document.createElement('i');fill.style.width=`${100*subset.length/Math.max(1,denominator)}%`;fill.style.background=colors[i%colors.length];track.append(fill);button.append(line,track);
      button.onclick=()=>drawer(label,subset,`来自上一级 ${fmt(rows.length)} 个会话`);wrap.append(button);
    }
    section.append(wrap);
  };
  addTitle('结果构成','支付标签优先，其次系统流失标记；三类互斥，未命中不等于未支付。');
  addBars([['已核实支付标签',rows.filter(r=>r.paid)],['系统流失标记',rows.filter(r=>!r.paid&&r.churn)],['结果未确认',rows.filter(r=>!r.paid&&!r.churn)]],['#158f83','#e16969','#8ba0ba']);
  addTitle('推送次数分布','课程推荐文字、雷达卡片与扫码资源推荐卡片合计；横向长度为本组会话占比。');
  const bins=[['0 次',r=>r.push===0],['1 次',r=>r.push===1],['2–4 次',r=>r.push>=2&&r.push<=4],['5–8 次',r=>r.push>=5&&r.push<=8],['9 次及以上',r=>r.push>=9]];
  addBars(bins.map(([label,test])=>[label,rows.filter(test)]),['#d89a2c','#3d79d5','#278e96','#7870b7','#b3699a','#ad5d39']);
  addTitle('推荐后交互分布','用户回复与雷达点击可以同时出现；以下四类互斥。');
  const reply=r=>r.firstReplyDay!==null,click=r=>r.radarClicks>0;
  addBars([['回复且点击',rows.filter(r=>reply(r)&&click(r))],['仅回复',rows.filter(r=>reply(r)&&!click(r))],['仅点击',rows.filter(r=>!reply(r)&&click(r))],['两者均未观察到',rows.filter(r=>!reply(r)&&!click(r))]],['#775ba7','#2e85bf','#39a488','#9aabc0']);
  body.append(section);
}
function drawer(title,rows,info,comparison,directIds=false){
  $('#drawerTitle').textContent=title;
  $('#drawerInfo').textContent=`${fmt(rows.length)} 个会话${info?' · '+info:''}`;
  const body=$('#drawerBody');body.replaceChildren();
  const total=document.createElement('p');total.className='drawer-summary';total.textContent=`占当前范围 ${pct(rows.length,cohort.length)}。点击图表分组或展开分类查看会话 ID；点击 ID 查看聊天记录。`;body.append(total);
  if(directIds){
    const heading=document.createElement('h3');heading.textContent='对应的会话 ID';body.append(heading);
    const list=document.createElement('div');list.className='drawer-list';body.append(list);
    const more=document.createElement('button');more.className='full-chat-button';let shown=0;
    const appendPage=()=>{rows.slice(shown,shown+300).forEach(row=>{const button=document.createElement('button');button.textContent=row.id;button.onclick=()=>showSession(row);list.append(button)});shown=Math.min(rows.length,shown+300);more.textContent=`继续显示会话 ID（${fmt(shown)} / ${fmt(rows.length)}）`;more.hidden=shown>=rows.length};
    appendPage();more.onclick=appendPage;body.append(more);
  }
  renderDrawerVisuals(body,rows);
  const groups=title.includes('支付')||title.includes('流失')?[
    ['已核实支付',r=>r.paid],['出现系统流失标记',r=>r.churn],['未见流失且支付未确认',r=>!r.churn&&!r.paid]
  ]:title.includes('雷达')||title.includes('链接')?[
    ['雷达卡片与普通链接都有',r=>r.radar>0&&r.ordinary>0],['仅雷达卡片',r=>r.radar>0&&r.ordinary===0],['仅普通链接',r=>r.radar===0&&r.ordinary>0],['两类卡片都没有',r=>r.radar===0&&r.ordinary===0]
  ]:title.includes('回复')||title.includes('交互')||title.includes('用户消息')?[
    ['推荐后观察到用户回复',r=>r.firstReplyDay!==null],['有用户消息但未见推荐后回复',r=>r.reply>0&&r.firstReplyDay===null],['未观察到用户消息',r=>r.reply===0]
  ]:[
    ...[...firstKinds,'未见推荐'].map(kind=>['首推 · '+kind,r=>firstForm(r)===kind])
  ];
  const addGroup=(label,subset,denominator=rows.length,paired=false)=>{
    if(!subset.length&&!paired)return;
    const section=document.createElement('details');section.className='drawer-group';
    const summary=document.createElement('summary');summary.textContent=`${label} · ${fmt(subset.length)} 个 · 占${paired?'上一级':denominator===rows.length?'本组':'本类'} ${pct(subset.length,denominator)} · 占当前范围 ${pct(subset.length,cohort.length)} · 占全部 ${all.length} 条 ${pct(subset.length,all.length)}`;section.append(summary);
    const example=subset.find(row=>payload.examples?.[row.id]?.length);
    if(example){const sample=document.createElement('div');sample.className='chat-example';const heading=document.createElement('strong');heading.textContent=`示例片段 · 会话 ${example.id}`;sample.append(heading);payload.examples[example.id].slice(0,5).forEach(message=>{const line=document.createElement('p');line.textContent=`${message.role}：${message.text}`;sample.append(line)});const full=document.createElement('button');full.className='full-chat-button';full.textContent='查看该会话全部聊天记录';full.onclick=()=>showSession(example);sample.append(full);section.append(sample)}
    const list=document.createElement('div');list.className='drawer-list';let shown=0;const pageSize=300;
    const more=document.createElement('button');more.className='full-chat-button';
    const appendPage=()=>{subset.slice(shown,shown+pageSize).forEach(row=>{const b=document.createElement('button');b.textContent=row.id;b.onclick=()=>showSession(row);list.append(b)});shown=Math.min(subset.length,shown+pageSize);more.textContent=`继续显示会话 ID（${fmt(shown)} / ${fmt(subset.length)}）`;more.hidden=shown>=subset.length};
    appendPage();section.append(list);more.onclick=appendPage;section.append(more);
    body.append(section);
  };
  if(comparison){
    const heading=document.createElement('h3');heading.textContent='指标命中与未命中';body.append(heading);
    const base=rows.length+comparison.length;
    addGroup('命中指标',rows,base,true);addGroup('未命中指标',comparison,base,true);
  }
  if(title.includes('雷达与普通链接卡片')){
    renderCardOverlap(body,rows,addGroup);
  }
  if(title.includes('流失')){
    const flagged=rows.filter(r=>r.churn),reasonGroups=[
      ['明确拒绝或负面反馈',r=>(r.actions?.U06||0)+(r.actions?.U08||0)>0],
      ['价格或课程价值异议',r=>(r.actions?.U05||0)>0],
      ['推荐后有回复或雷达点击',r=>r.push>0&&(r.firstReplyDay!==null||r.radarClicks>0)],
      ['推荐后未见回复或点击',r=>r.push>0],
      ['未见推荐推送',r=>r.push===0]
    ];
    const classified=new Set(),groups=[];
    for(const [name,test] of reasonGroups){const subset=flagged.filter(r=>!classified.has(r.id)&&test(r));subset.forEach(r=>classified.add(r.id));groups.push([name,subset])}
    const h=document.createElement('h3');h.textContent='流失线索分类';body.append(h);
    if(flagged.length&&!directIds)renderChurnCumulative(body,flagged);
    const note=document.createElement('p');note.className='note';note.textContent=`原始事件只记录“用户已流失”，没有原因字段。以下按可见聊天行为互斥归类，分母为本组 ${fmt(flagged.length)} 个有流失标记的会话；不代表已确认的流失原因。`;body.append(note);
    for(const [name,subset] of groups){const visual=document.createElement('button');visual.type='button';visual.className='drawer-visual-row';visual.innerHTML=`<span class="drawer-visual-label"><span>${name}</span><b>${fmt(subset.length)} · ${pct(subset.length,flagged.length)}</b></span><span class="drawer-visual-track"><i style="width:${100*subset.length/Math.max(1,flagged.length)}%;background:#e16969"></i></span>`;visual.onclick=()=>drawer(name,subset,`流失线索 · 占有流失标记组 ${pct(subset.length,flagged.length)}`);body.append(visual);addGroup(name,subset)}
  }
  if(!title.includes('雷达与普通链接卡片'))groups.forEach(([label,test])=>addGroup(label,rows.filter(test)));
  const categories=['英语自然拼读','英语课程','校内解题训练','数学课程','语文课程','其他／未识别'];
  if(rows.some(r=>r.course>0)){const h=document.createElement('h3');h.textContent='推荐课程品类（可重复）';body.append(h);categories.forEach(name=>addGroup(name,rows.filter(r=>r.category.includes(name))))}
  const bins=[['0 次推送',r=>r.push===0],['1 次推送',r=>r.push===1],['2–4 次推送',r=>r.push>=2&&r.push<=4],['5–8 次推送',r=>r.push>=5&&r.push<=8],['9 次及以上推送',r=>r.push>=9]];
  const h=document.createElement('h3');h.textContent='推荐推送次数';body.append(h);bins.forEach(([label,test])=>addGroup(label,rows.filter(test)));
  $('#drawerBackdrop').classList.add('open');$('#drawer').classList.add('open');
}
function renderChurnCumulative(body,rows){
  const heading=document.createElement('h3');heading.textContent='系统流失标记 · 按推荐次数累计分布';body.append(heading);
  const max=Math.max(0,...rows.map(r=>r.push)),counts=Array(max+1).fill(0);rows.forEach(r=>counts[r.push]++);
  let running=0;const points=counts.map((n,i)=>({x:i,n,cumulative:(running+=n)}));
  const wrap=document.createElement('div');wrap.className='churn-cumulative-scroll';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),width=Math.max(620,points.length*32+70),height=245;svg.setAttribute('width',width);svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',`系统流失标记 ${rows.length} 条，推荐次数 0 到 ${max} 次的累计分布`);
  const add=(tag,attrs,label)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(label!==undefined)el.textContent=label;svg.append(el);return el};
  for(let q=0;q<=4;q++){const y=200-q*42.5;add('line',{x1:40,y1:y,x2:width-20,y2:y,stroke:'#dce8f3'});add('text',{x:34,y:y+4,'text-anchor':'end',fill:'#5f7690','font-size':11},`${q*25}%`)}
  const xy=p=>`${50+p.x*32},${200-170*p.cumulative/rows.length}`;add('polyline',{points:points.map(xy).join(' '),fill:'none',stroke:'#168da7','stroke-width':3});
  points.forEach(p=>{const x=50+p.x*32,y=200-170*p.cumulative/rows.length;const exact=rows.filter(r=>r.push===p.x);const label=`${p.x} 次推荐：恰好 ${p.n} 条，累计 ${p.cumulative} 条，占流失标记组 ${pct(p.cumulative,rows.length)}；点击查看恰好 ${p.x} 次的会话 ID`;const hit=add('circle',{cx:x,cy:y,r:12,fill:'transparent',role:'button',tabindex:0,'aria-label':label});add('circle',{cx:x,cy:y,r:4,fill:'#168da7','pointer-events':'none'});hit.style.cursor='pointer';hit.onclick=()=>drawer(`系统流失标记 · 推荐恰好 ${p.x} 次`,exact,`本次数 ${fmt(p.n)} 条；截至此次数累计 ${fmt(p.cumulative)} / ${fmt(rows.length)}`,undefined,true);hit.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();hit.click()}};if(p.x<12||p.x%10===0||p.x===max)add('text',{x,y:220,'text-anchor':'middle',fill:'#5f7690','font-size':10},p.x) });wrap.append(svg);body.append(wrap);
  const note=document.createElement('p');note.className='note';note.textContent=`横轴是整段会话的课程推荐文字、雷达卡片与扫码资源推荐卡片合计次数，纵轴为“推荐次数不超过 x”的流失标记会话累计占比；共 ${fmt(rows.length)} 条。横向滚动可查看至 ${max} 次；点击圆点查看恰好该推荐次数的会话 ID，累计人数同时显示在侧边栏。推荐次数可能包含标记之后的消息。`;body.append(note);
}
function renderCardOverlap(body,rows,addGroup){
  const radar=rows.filter(r=>r.radar>0),ordinary=rows.filter(r=>r.ordinary>0),both=rows.filter(r=>r.radar>0&&r.ordinary>0);
  const h=document.createElement('h3');h.textContent='雷达卡片 × 普通链接 · 会话交集';body.append(h);
  const note=document.createElement('p');note.className='note';note.textContent='圆面积按对应会话数绘制，重叠面积按两类都发送的会话数绘制；同一会话可发送多次。';body.append(note);
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 440 230');svg.setAttribute('class','card-overlap-svg');svg.setAttribute('role','img');svg.setAttribute('aria-label',`雷达 ${radar.length}，普通链接 ${ordinary.length}，两者都有 ${both.length}`);
  const r1=Math.sqrt(radar.length/Math.PI),r2=Math.sqrt(ordinary.length/Math.PI);
  const intersect=d=>{if(d>=r1+r2)return 0;if(d<=Math.abs(r1-r2))return Math.PI*Math.min(r1,r2)**2;const a=(d*d+r1*r1-r2*r2)/(2*d),b=(d*d+r2*r2-r1*r1)/(2*d);return r1*r1*Math.acos(Math.max(-1,Math.min(1,a/r1)))+r2*r2*Math.acos(Math.max(-1,Math.min(1,b/r2)))-.5*Math.sqrt(Math.max(0,(-d+r1+r2)*(d+r1-r2)*(d-r1+r2)*(d+r1+r2)))};
  let low=Math.abs(r1-r2),high=r1+r2;for(let i=0;i<50;i++){const mid=(low+high)/2;if(intersect(mid)>both.length)low=mid;else high=mid}const d=(low+high)/2,scale=Math.min(180/(2*Math.max(r1,r2)),400/(r1+d+r2)),x1=20+r1*scale,x2=x1+d*scale,y=106;
  const circle=(x,r,color,label,subset)=>{const c=document.createElementNS(ns,'circle');for(const [k,v] of Object.entries({cx:x,cy:y,r:r*scale,fill:color,'fill-opacity':'.55',stroke:color,'stroke-width':'2',tabindex:'0',role:'button','aria-label':`${label} ${subset.length} 个会话`}))c.setAttribute(k,String(v));c.style.cursor='pointer';c.onclick=()=>drawer(label,subset);c.onkeydown=e=>{if(e.key==='Enter')c.click()};svg.append(c)};
  circle(x1,r1,'#0e9c9a','雷达卡片',radar);circle(x2,r2,'#467bd4','普通链接卡片',ordinary);
  const defs=document.createElementNS(ns,'defs'),clip=document.createElementNS(ns,'clipPath');clip.setAttribute('id','cardOverlapClip');const lensMask=document.createElementNS(ns,'circle');for(const [k,v] of Object.entries({cx:x1,cy:y,r:r1*scale}))lensMask.setAttribute(k,String(v));clip.append(lensMask);defs.append(clip);svg.append(defs);
  const lens=document.createElementNS(ns,'circle');for(const [k,v] of Object.entries({cx:x2,cy:y,r:r2*scale,fill:'#6463b4','fill-opacity':'.72','clip-path':'url(#cardOverlapClip)',role:'button',tabindex:0,'aria-label':`雷达卡片与普通链接都有 ${both.length} 个会话`}))lens.setAttribute(k,String(v));lens.style.cursor='pointer';lens.onclick=()=>drawer('雷达卡片与普通链接都有',both);lens.onkeydown=e=>{if(e.key==='Enter')lens.click()};svg.append(lens);
  const txt=(x,yy,value,size=13)=>{const t=document.createElementNS(ns,'text');t.setAttribute('x',String(x));t.setAttribute('y',String(yy));t.setAttribute('text-anchor','middle');t.setAttribute('fill','#152e4e');t.setAttribute('font-size',String(size));t.setAttribute('font-weight','700');t.textContent=value;svg.append(t);return t};
  txt(100,214,`雷达 ${fmt(radar.length)} · ${pct(radar.length,rows.length)}`);txt(345,214,`普通链接 ${fmt(ordinary.length)} · ${pct(ordinary.length,rows.length)}`);
  const overlap=txt((x1+x2)/2,108,`两者都有 ${fmt(both.length)}`,15);overlap.style.cursor='pointer';overlap.onclick=()=>drawer('雷达卡片与普通链接都有',both);
  body.append(svg);
  addGroup('雷达卡片与普通链接都有',both);addGroup('仅雷达卡片',rows.filter(r=>r.radar>0&&r.ordinary===0));addGroup('仅普通链接',rows.filter(r=>r.radar===0&&r.ordinary>0));
  for(const [kind,label] of [['radar','雷达卡片'],['ordinary','普通链接卡片']]){
    const typeRows=kind==='radar'?radar:ordinary;const heading=document.createElement('h3');heading.textContent=`${label} · 发送序次与课程场景`;body.append(heading);
    const method=document.createElement('p');method.className='note';method.textContent='“开头首次发送”指会话首条可见消息后 24 小时内、首次真实用户发言前的该类首张卡片；其余为“过程中首次发送”。第 2 次及以后按该类卡片累计次数统计，可重复；课程场景按卡片标题、描述和文字关键词识别，可重复且不代表人工核验。';body.append(method);
    for(const phase of ['开头首次发送','过程中首次发送'])addGroup(`${label} · ${phase}`,typeRows.filter(r=>r.cardFirstPhase?.[kind]===phase),typeRows.length);
    const max=Math.max(0,...typeRows.map(r=>r[kind]));for(let n=2;n<=Math.min(max,8);n++)addGroup(`${label} · 第 ${n} 次发送`,typeRows.filter(r=>r[kind]>=n),typeRows.length);
    if(max>=9)addGroup(`${label} · 第 9 次及以上发送`,typeRows.filter(r=>r[kind]>=9),typeRows.length);
    const scenes=[...new Set(typeRows.flatMap(r=>r.cardScenes?.[kind]||[]))].sort();for(const scene of scenes)addGroup(`${label} · ${scene}`,typeRows.filter(r=>(r.cardScenes?.[kind]||[]).includes(scene)),typeRows.length);
  }
}
const localChatBuckets=new Map();
function loadLocalChatBucket(bucket,id){
  if(!localChatBuckets.has(bucket)){
    localChatBuckets.set(bucket,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=`chat_buckets/${bucket}.js`;
      script.onload=()=>{const data=window.__chatBucket;delete window.__chatBucket;script.remove();data?resolve(data):reject(new Error('本地聊天分桶为空'))};
      script.onerror=()=>{script.remove();reject(new Error('本地聊天分桶文件无法读取'))};
      document.head.append(script);
    }));
  }
  return localChatBuckets.get(bucket).then(data=>data[id]||[]);
}
function showSession(row){
  $('#chatTitle').textContent=`聊天记录 · ${row.id}`;$('#chatInfo').textContent=`${row.month} · ${row.date||'日期未知'}`;
  const fields=[['推送消息',row.push],['课程推荐',row.course],['雷达卡片',row.radar],['普通链接',row.ordinary],['其中扫码资源推荐',(row.recommendationEvents||[]).filter(e=>e.kind==='扫码资源推荐').length],['用户回复消息',row.reply],['聊天消息',row.messages],['系统流失标记',row.churn?'有':'未观察到'],['支付标签',row.paid?'已核实命中':'未命中／未确认'],['推荐品类',row.category.join('、')||'未识别']];
  const body=$('#chatBody');body.replaceChildren();fields.forEach(([k,v])=>{const d=document.createElement('div');d.className='item';const a=document.createElement('strong');a.textContent=v;const b=document.createElement('span');b.textContent=k;d.append(a,b);body.append(d)});
  const controls=document.createElement('div');controls.className='chat-controls';
  const toggle=document.createElement('input');toggle.type='checkbox';toggle.id='withEventsNew';
  const label=document.createElement('label');label.htmlFor=toggle.id;label.append(toggle,' 显示系统事件及待确认记录');
  const count=document.createElement('span');controls.append(label,count);body.append(controls);
  const button=document.createElement('button');button.className='full-chat-button';button.textContent='正在读取聊天记录…';button.disabled=true;body.append(button);
  const chat=document.createElement('div');chat.className='full-chat';body.append(chat);
  const classify=message=>{
    const kind=Number(message.type),role=String(message.role);
    if([2,3,4,5,6,8,10].includes(kind))return role==='1'?'user':role==='2'?'staff':'event';
    return 'event';
  };
  const describe=message=>{
    const content=message.content;
    if(content!==null&&content!==undefined&&String(content).trim()){
      if(classify(message)==='event'){
        try{const data=JSON.parse(content);return data.sop_name||data.content||data.judgment_basis||data.type||String(content)}catch{}
      }
      return String(content);
    }
    const extra=message.extend;
    if(extra){try{const data=typeof extra==='string'?JSON.parse(extra):extra;return data.title||data.desc||data.url||'〔图片、卡片或附件〕'}catch{}}
    return '〔图片、卡片或附件〕';
  };
  const renderMessages=messages=>{
    chat.replaceChildren();const visible=toggle.checked?messages:messages.filter(m=>classify(m)!=='event');
    count.textContent=`显示 ${fmt(visible.length)} / ${fmt(messages.length)} 条记录`;
    if(!visible.length){chat.textContent=messages.length?'仅有系统事件；勾选上方选项查看。':'未找到聊天记录。';return}
    for(const message of visible){
      const type=classify(message),item=document.createElement('article');item.className=`chat-message ${type}`;
      const meta=document.createElement('small');const stamp=Number(message.time);const time=Number.isFinite(stamp)&&stamp>1e11?new Date(stamp).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):String(message.time||'时间未知');
      meta.textContent=`${type==='user'?'用户':type==='staff'?'客服（AI 代发）':'系统事件'} · ${time}`;
      const content=document.createElement('p');content.textContent=describe(message);item.append(meta,content);chat.append(item);
    }
    chat.scrollTop=0;
  };
  const load=async()=>{
    button.disabled=true;button.textContent='正在读取聊天记录…';
    try{
      const messages=demoChats[row.id].slice();
      messages.sort((a,b)=>{const ta=Number(a.time),tb=Number(b.time);return (Number.isFinite(ta)&&Number.isFinite(tb)?ta-tb:String(a.time||'').localeCompare(String(b.time||'')))||Number(a.order||0)-Number(b.order||0)});
      if(messages.length!==row.messages)throw new Error(`记录条数不一致：本地明细 ${messages.length} 条，指标 ${row.messages} 条`);
      toggle.onchange=()=>renderMessages(messages);renderMessages(messages);
      button.textContent=`已读取 ${fmt(messages.length)} 条完整记录`;
    }catch(error){chat.textContent=`无法读取完整聊天记录：${error.message}`;button.textContent='重试读取';button.disabled=false}
  };button.onclick=load;
  $('#chatOverlay').classList.add('open');
  load();
}
const closeDrawer=()=>{$('#drawer').classList.remove('open');$('#drawerBackdrop').classList.remove('open')};
const closeChat=()=>$('#chatOverlay').classList.remove('open');
$('#associationOutcome')?.addEventListener('change',renderAssociations);
$('#close').onclick=closeDrawer;$('#drawerBackdrop').onclick=closeDrawer;$('#closeChat').onclick=closeChat;
$('#chatOverlay').onclick=e=>{if(e.target===$('#chatOverlay'))closeChat()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#chatOverlay').classList.contains('open'))closeChat();else closeDrawer()}});
const within=(value)=>value!==null&&value!==undefined&&value<=windowDays;
const paidWithin=(row)=>row.paid&&(windowDays===Infinity||within(row.tagDay));
const bar=(label,n,base,rows,color='#3b78d8',suffix='')=>{
  const wrap=document.createElement('div');wrap.className='bar-row';
  const button=document.createElement('button');button.textContent=label;button.onclick=()=>drawer(label,rows,suffix);
  const track=document.createElement('div');track.className='bar-track';const fill=document.createElement('div');fill.className='bar-fill';fill.style.width=`${base?100*n/base:0}%`;fill.style.background=color;track.append(fill);
  const value=document.createElement('div');value.className='value';value.textContent=`${fmt(n)} · ${pct(n,base)}`;
  wrap.append(button,track,value);return wrap;
};
function renderKpis(){
  const values=[
    ['会话数',cohort.length,'当前月份样本'],
    ['已观察到推送',cohort.filter(r=>within(r.firstPushDay)).length,'课程推荐或雷达卡片'],
    ['推荐后用户回复',cohort.filter(r=>within(r.firstReplyDay)).length,'首条消息至首次回复'],
    ['系统流失标记',cohort.filter(r=>within(r.firstChurnDay)).length,'不等于最终流失'],
    ['已核实支付标签',cohort.filter(paidWithin).length,'标签时间在观察窗口内'],
  ];
  $('#kpis').innerHTML=values.map(([label,n,note])=>`<div class="card"><span class="label">${label}</span><strong>${fmt(n)}</strong><small>${pct(n,cohort.length)} · ${note}</small></div>`).join('');
}
function renderDayAnalysis(){
  const root=$('#dayAnalysis');root.replaceChildren();
  const selected=Number.isFinite(windowDays)?windowDays:30,tabs=document.createElement('div');tabs.className='day-grid';
  for(const day of [1,3,7,14,30]){const button=document.createElement('button');button.type='button';button.className='day-card'+(selected===day?' active':'');button.textContent=`${day} 天内`;button.onclick=()=>{$('#days').value=String(day);update()};tabs.append(button)}root.append(tabs);
  const pushed=cohort.filter(r=>r.firstPushDay!==null&&r.firstPushDay<=selected),replied=pushed.filter(r=>r.firstReplyDay!==null&&r.firstReplyDay<=selected),paidReply=replied.filter(r=>r.paid&&r.tagDay!==null&&r.tagDay<=selected);
  const pushedIds=new Set(pushed.map(r=>r.id)),repliedIds=new Set(replied.map(r=>r.id)),paidReplyIds=new Set(paidReply.map(r=>r.id));
  const stages=[['全部会话',cohort,'#345d9a'],['发生推荐推送',pushed,'#d89a31'],['推荐后用户回复',replied,'#159a90'],['回复且命中支付标签',paidReply,'#7462ad']];
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 900 370');svg.setAttribute('class','day-funnel-svg');svg.setAttribute('role','img');svg.setAttribute('aria-label',`${selected} 天内推荐转化漏斗`);
  stages.forEach(([label,rows,color],i)=>{const parent=i?stages[i-1][1].length:cohort.length,width=430*rows.length/Math.max(1,cohort.length),y=20+i*84,x=225-width/2,rect=document.createElementNS(ns,'rect');for(const [key,value] of Object.entries({x,y,width,height:58,rx:5,fill:color,role:'button',tabindex:0,'aria-label':`${label} ${rows.length} 个，占上一级 ${pct(rows.length,parent)}，占全部 15000 ${pct(rows.length,all.length)}`}))rect.setAttribute(key,String(value));rect.style.cursor='pointer';rect.onclick=()=>drawer(`${selected} 天内 · ${label}`,rows,`占上一级 ${pct(rows.length,parent)}；占全部 ${all.length} 条 ${pct(rows.length,all.length)}`);rect.onkeydown=e=>{if(e.key==='Enter')rect.click()};svg.append(rect);
    const text=document.createElementNS(ns,'text');text.setAttribute('x','470');text.setAttribute('y',String(y+23));text.setAttribute('fill','#1a3353');text.setAttribute('font-weight','700');text.setAttribute('font-size','16');text.setAttribute('role','button');text.setAttribute('tabindex','0');text.style.cursor='pointer';text.onclick=rect.onclick;text.onkeydown=e=>{if(e.key==='Enter')text.click()};text.textContent=`${label} · ${fmt(rows.length)} 个`;svg.append(text);
    const sub=document.createElementNS(ns,'text');sub.setAttribute('x','470');sub.setAttribute('y',String(y+46));sub.setAttribute('fill','#56708f');sub.setAttribute('font-size','14');sub.textContent=`占上一级 ${pct(rows.length,parent)}（占全部 ${all.length} 条 ${pct(rows.length,all.length)}）`;svg.append(sub);
  });root.append(svg);
  const losses=[['未见推荐推送',cohort.filter(r=>!pushedIds.has(r.id))],['推送后未见回复',pushed.filter(r=>!repliedIds.has(r.id))],['回复后未命中支付标签',replied.filter(r=>!paidReplyIds.has(r.id))],['流失标记（可与上列重叠）',cohort.filter(r=>r.firstChurnDay!==null&&r.firstChurnDay<=selected)],['未回复但命中支付标签',cohort.filter(r=>r.paid&&r.tagDay!==null&&r.tagDay<=selected&&!repliedIds.has(r.id))]];
  const aside=document.createElement('div');aside.className='day-funnel-aside';for(const [label,rows] of losses){const b=document.createElement('button');b.type='button';b.textContent=`${label} · ${fmt(rows.length)}（占全部 ${all.length} 条 ${pct(rows.length,all.length)}）`;b.onclick=()=>drawer(`${selected} 天内 · ${label}`,rows);aside.append(b)}root.append(aside);
}
function renderLegacyIndicators(){
  const root=$('#legacyIndicators');root.replaceChildren();
  const indicators=[
    ['出现用户消息',r=>r.reply>0,'#119c92'],
    ['系统推荐候选',r=>r.push>0,'#d89426'],
    ['推荐后用户交互',r=>within(r.firstReplyDay),'#119c92'],
    ['发送雷达与普通链接卡片',r=>r.radar>0||r.ordinary>0,'#4381d9'],
    ['匹配支付类标签',paidWithin,'#119c92'],
    ['出现系统流失标记',r=>within(r.firstChurnDay),'#e36668'],
  ];
  indicators.forEach(([label,test,color])=>{
    const rows=cohort.filter(test),button=document.createElement('button');button.type='button';button.className='indicator-card';
    button.innerHTML=`<span class="ring" style="--value:${cohort.length?100*rows.length/cohort.length:0}%;--ring:${color}"><strong>${pct(rows.length,cohort.length)}</strong></span><span class="indicator-copy"><b>${label}</b><small>${fmt(rows.length)} / ${fmt(cohort.length)} · 当前范围</small><small>点击查看会话 ID</small></span>`;
    button.onclick=()=>drawer(label,rows,undefined,cohort.filter(r=>!test(r)));root.append(button);
  });
}
function renderMonthly(){
  const root=$('#monthly');root.replaceChildren();
  for(const month of ['2026-10','2026-11']){
    const rows=cohort.filter(r=>r.month===month);
    root.append(bar(month==='未知'?'日期未知':month.slice(5)+' 月',rows.length,cohort.length,rows,'#4381d9'));
  }
  const p=document.createElement('p');p.className='note';p.textContent=`按首条聊天消息归属月份。当前筛选分母 ${fmt(cohort.length)} 条；全量为 10 月与 11 月合计 ${fmt(all.length)} 条。`;root.append(p);
}
function renderOverviewVisualPair(){
  const curve=$('#overviewFrequencyCurve'),bubble=$('#overviewBubble');if(!curve||!bubble)return;
  curve.replaceChildren();bubble.replaceChildren();
  renderBubbleMatrix(bubble);

}
function renderBubbleMatrix(root){
  const axes={course:['课程推荐次数',r=>r.course],radar:['雷达卡片次数',r=>r.radar],ordinary:['普通链接次数',r=>r.ordinary],push:['推荐推送合计',r=>r.push],reply:['用户回复消息数',r=>r.reply||0],click:['雷达点击次数',r=>r.radarClicks||0]};
  const metrics={count:['会话数',rows=>rows.length],paidCount:['支付标签会话数',rows=>rows.filter(paidWithin).length],paidRate:['支付标签命中率',rows=>rows.length?100*rows.filter(paidWithin).length/rows.length:0],churnRate:['流失标记率',rows=>rows.length?100*rows.filter(r=>within(r.firstChurnDay)).length/rows.length:0],replyRate:['推荐后回复率',rows=>rows.length?100*rows.filter(r=>within(r.firstReplyDay)).length/rows.length:0]};
  const prior=root.querySelector('.bubble-controls');const current={x:prior?.querySelector('[data-axis="x"]')?.value||'course',y:prior?.querySelector('[data-axis="y"]')?.value||'radar',size:prior?.querySelector('[data-metric="size"]')?.value||'count',color:prior?.querySelector('[data-metric="color"]')?.value||'paidRate'};
  root.replaceChildren();const controls=document.createElement('div');controls.className='bubble-controls';
  const control=(label,options,value,attribute)=>{const wrap=document.createElement('label');wrap.textContent=label;const select=document.createElement('select');select.setAttribute(attribute[0],attribute[1]);for(const [key,[name]] of Object.entries(options)){const option=document.createElement('option');option.value=key;option.textContent=name;select.append(option)}select.value=value;select.onchange=()=>renderBubbleMatrix(root);wrap.append(select);controls.append(wrap)};
  control('X 轴',axes,current.x,['data-axis','x']);control('Y 轴',axes,current.y,['data-axis','y']);control('面积',metrics,current.size,['data-metric','size']);control('颜色',metrics,current.color,['data-metric','color']);root.append(controls);
  const xKey=current.x,yKey=current.y,sizeKey=current.size,colorKey=current.color,grid=new Map();
  for(const row of cohort){const x=Math.min(10,Math.max(0,axes[xKey][1](row)||0)),y=Math.min(10,Math.max(0,axes[yKey][1](row)||0)),key=`${x},${y}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(row)}
  const dots=[...grid].map(([key,rows])=>{const [x,y]=key.split(',').map(Number);return {x,y,rows,size:metrics[sizeKey][1](rows),color:metrics[colorKey][1](rows)}});
  const maxSize=Math.max(1,...dots.map(d=>d.size)),maxColor=Math.max(0,...dots.map(d=>d.color));
  const colorAt=t=>`hsl(${220-215*t} 70% ${58-8*t}% / .78)`;
  const valueLabel=v=>colorKey.endsWith('Rate')?v.toFixed(1)+'%':fmt(v);
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 760 590');svg.setAttribute('role','img');svg.setAttribute('aria-label',`${axes[xKey][0]}与${axes[yKey][0]}气泡图；面积为${metrics[sizeKey][0]}；颜色为${metrics[colorKey][0]}`);svg.classList.add('overview-mini-svg');
  const add=(tag,attrs,value)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(value!==undefined)el.textContent=value;svg.append(el);return el};
  const xx=n=>64+n*65,yy=n=>530-n*48;
  for(let n=0;n<=10;n++){add('line',{x1:xx(n),y1:50,x2:xx(n),y2:530,stroke:'#e2eaf3','stroke-dasharray':'3 3'});add('line',{x1:64,y1:yy(n),x2:714,y2:yy(n),stroke:'#e2eaf3','stroke-dasharray':'3 3'});add('text',{x:xx(n),y:550,'text-anchor':'middle',fill:'#60758e','font-size':11},n===10?'10+':n);add('text',{x:46,y:yy(n)+4,'text-anchor':'end',fill:'#60758e','font-size':11},n===10?'10+':n)}
  add('text',{x:389,y:582,'text-anchor':'middle',fill:'#334b68','font-size':13},axes[xKey][0]);const axis=add('text',{x:13,y:290,'text-anchor':'middle',fill:'#334b68','font-size':13},axes[yKey][0]);axis.setAttribute('transform','rotate(-90 13 290)');
  dots.sort((a,b)=>b.size-a.size).forEach(d=>{const r=d.size>0?Math.sqrt(d.size/maxSize)*27:2,color=colorAt(maxColor?d.color/maxColor:0),name=`${axes[xKey][0]} ${d.x===10?'10+':d.x} · ${axes[yKey][0]} ${d.y===10?'10+':d.y}`,paid=d.rows.filter(paidWithin).length,paidRate=pct(paid,d.rows.length);const circle=add('circle',{cx:xx(d.x),cy:yy(d.y),r,fill:color,stroke:'#fff','stroke-width':1.5,role:'button',tabindex:0,'aria-label':`${name}：${d.rows.length} 个会话；支付标签命中率 ${paidRate}（${paid}/${d.rows.length}）；${metrics[sizeKey][0]} ${d.size.toFixed(1)}`});circle.style.cursor='pointer';const detail=`支付标签命中率 ${paidRate}（${paid}/${d.rows.length}）；${metrics[sizeKey][0]} ${d.size.toFixed(1)}；${metrics[colorKey][0]} ${valueLabel(d.color)}`;circle.onclick=()=>drawer(name,d.rows,detail);circle.onkeydown=e=>{if(e.key==='Enter')circle.click()};const title=document.createElementNS(ns,'title');title.textContent=`${name} · ${metrics[colorKey][0]} ${valueLabel(d.color)} · ${d.rows.length} 个会话`;circle.append(title);if(r>=15&&current.color==='paidRate'){const label=add('text',{x:xx(d.x),y:yy(d.y)+3,'text-anchor':'middle',fill:'#fff','font-size':9,'font-weight':700},paidRate);label.style.pointerEvents='none'}});
  const layout=document.createElement('div'),guide=document.createElement('aside');
  layout.className='bubble-layout';root.append(layout);layout.append(guide,svg);
  const heading=document.createElement('strong');heading.textContent=metrics[colorKey][0]+' · 颜色图例';guide.append(heading);
  const explain=text=>{const p=document.createElement('p');p.textContent=text;guide.append(p)};
  const definitions={count:'该组的全部会话数',paidCount:'该组在观察窗口内命中支付标签的会话数',paidRate:'该组在观察窗口内命中支付标签的会话数 ÷ 该组会话数',churnRate:'该组在观察窗口内出现流失标记的会话数 ÷ 该组会话数',replyRate:'该组在观察窗口内推荐后有回复的会话数 ÷ 该组会话数'};
  explain(definitions[colorKey]+'。');
  const scale=document.createElement('div');scale.className='bubble-color-scale';
  const ramp=document.createElement('i');ramp.style.background='linear-gradient(to right,'+Array.from({length:21},(_,i)=>colorAt(maxColor?i/20:0)).join(',')+')';
  scale.append(valueLabel(0),ramp,valueLabel(maxColor));guide.append(scale);
  explain(maxColor?'蓝色表示低值，经过青、绿、黄，到红色表示当前筛选中的最高值。':'当前筛选下各组指标均为零或没有会话。');
  explain(`每个圆代表横纵坐标相同的一组会话，10+ 表示 10 次及以上。圆越大，${metrics[sizeKey][0]}越高。点击圆点查看对应会话。`);

}

function renderFrequencyAnalysis(){
  const root=$('#overviewFrequencyCurve'),category=$('#frequencyCategory').value,metric=$('#frequencyMetric').value,limitValue=$('#frequencyDays').value,frequencyDays=limitValue==='all'?Infinity:Number(limitValue);
  const rows=category==='all'?cohort:cohort.filter(r=>r.category.includes(category));
  const firstPayment=metric==='paretoPaid'||metric==='paidDistribution';
  const pushCount=r=>firstPayment?r.pushBeforePaid:frequencyDays===Infinity?r.push:(r.recommendationEvents||[]).filter(e=>e.day!==null&&e.day!==undefined&&e.day<=frequencyDays).length+(r.push-(r.recommendationEvents||[]).length>0&&r.firstPushDay!==null&&r.firstPushDay<=frequencyDays?1:0);
  const pareto=metric==='paretoPaid'||metric==='paretoChurn';
  const bins=[];
  if(pareto){
  bins.push(...Array.from({length:16},(_,n)=>({label:String(n),test:r=>pushCount(r)===n})));
  bins.push({label:'16–20',test:r=>pushCount(r)>=16&&pushCount(r)<=20},{label:'21–30',test:r=>pushCount(r)>=21&&pushCount(r)<=30},{label:'31+',test:r=>pushCount(r)>=31});
  }else{
    bins.push({label:'0',test:r=>pushCount(r)===0});
    for(let low=1;low<=30;low+=5){
      const high=low+4;
      bins.push({label:`${low}–${high}`,test:r=>pushCount(r)>=low&&pushCount(r)<=high});
    }
    bins.push({label:'31+',test:r=>pushCount(r)>=31});
  }
  const paid=r=>paidWithin(r)&&(!firstPayment||(r.tagDay!==null&&r.tagDay!==undefined&&r.tagDay<=frequencyDays)),churn=r=>within(r.firstChurnDay),reply=r=>within(r.firstReplyDay),click=r=>(r.radarClicks||0)>0;
  let groups=bins.map(b=>{const subset=rows.filter(r=>(!firstPayment||paid(r)&&Number.isInteger(r.pushBeforePaid))&&b.test(r));return {...b,rows:subset,n:subset.length,paid:subset.filter(paid),churn:subset.filter(churn),reply:subset.filter(reply),click:subset.filter(click)}});
  const paidRows=rows.filter(paid),churnRows=rows.filter(churn);
  const names={paidDistribution:'已核验支付标签会话分布',paidRate:'支付标签命中率',churnRate:'系统流失标记率',churnCumulative:'流失累计分布',conversionRate:'推荐后转化率',replyRate:'用户回复交互率',radarClickRate:'雷达链接点击率',paretoPaid:'支付标签帕累托',paretoChurn:'流失标记帕累托'};
  const subsetFor=g=>metric==='paidDistribution'||metric==='paidRate'?g.paid:metric==='churnRate'||metric==='churnCumulative'?g.churn:metric==='conversionRate'?g.paid.filter(r=>r.push>0&&r.firstPushDay!==null&&(r.tagDay===null||r.firstPushDay<=r.tagDay)):metric==='replyRate'?g.reply:metric==='radarClickRate'?g.click:metric==='paretoPaid'?g.paid:g.churn;
  if(pareto)groups.sort((a,b)=>subsetFor(b).length-subsetFor(a).length||Number(a.label.split(/\D/)[0])-Number(b.label.split(/\D/)[0]));
  let cumulative=0;const totalTarget=firstPayment?groups.reduce((n,g)=>n+g.paid.length,0):churnRows.length;
  const rate=g=>{const n=subsetFor(g).length;if(metric==='paidDistribution')return totalTarget?100*n/totalTarget:0;if(metric==='churnCumulative'||pareto){cumulative+=n;return (metric==='churnCumulative'?churnRows.length:totalTarget)?100*cumulative/(metric==='churnCumulative'?churnRows.length:totalTarget):0}return g.n?100*n/g.n:0};
  const values=groups.map(rate),name=names[metric],color=metric.startsWith('churn')||metric==='paretoChurn'?'#dc6b70':'#288fb9';
  const maxRate=pareto||metric==='churnCumulative'?100:Math.max(5,Math.ceil(Math.max(...values)*1.12/5)*5);
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1120 355');svg.setAttribute('role','img');svg.setAttribute('aria-label',`按推荐推送次数显示${name}曲线`);svg.classList.add('frequency-svg');
  const add=(tag,attrs,textValue)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(textValue!==undefined)el.textContent=textValue;svg.append(el);return el};
  const x=i=>58+i*(pareto?55:990/(groups.length-1)),y=v=>286-v/maxRate*220;
  for(let i=0;i<=4;i++){const yy=286-i*55;add('line',{x1:46,y1:yy,x2:1075,y2:yy,stroke:'#e2eaf3'});add('text',{x:42,y:yy+4,'text-anchor':'end'},`${(maxRate*i/4).toFixed(0)}%`)}
  const points=groups.map((g,i)=>`${x(i)},${y(values[i])}`).join(' ');
  add('polygon',{points:`${x(0)},286 ${points} ${x(groups.length-1)},286`,fill:color,opacity:.12});
  if(pareto){const yy=y(80);add('line',{x1:46,y1:yy,x2:1075,y2:yy,stroke:'#d89a31','stroke-dasharray':'5 4','stroke-width':1.5});add('text',{x:1074,y:yy-5,'text-anchor':'end',fill:'#a66a16','font-size':11},'80% 参考线')}
  if(pareto){const maxContribution=Math.max(1,...groups.map(g=>subsetFor(g).length));groups.forEach((g,i)=>add('rect',{x:x(i)-12,y:286-150*subsetFor(g).length/maxContribution,width:24,height:150*subsetFor(g).length/maxContribution,fill:color,opacity:.35}));}
  groups.forEach((g,i)=>{
    const xx=x(i);
    add('text',{x:xx,y:313,'text-anchor':'middle','font-size':10},String(subsetFor(g).length));add('text',{x:xx,y:340,'text-anchor':'middle'},g.label);
  });
  function paymentReading(group){
    const count=group.paid.length;
    const share=totalTarget?(100*count/totalTarget).toFixed(1)+'%':'—';
    const timing=group.label==='0'?'首次打标前未观察到推荐':`首次打标前收到 ${group.label} 次推荐`;
    return `支付标签会话中，${share}（${count}/${totalTarget}）${timing}`;
  }
  groups.forEach((g,i)=>{if(i)add('line',{x1:x(i-1),y1:y(values[i-1]),x2:x(i),y2:y(values[i]),stroke:color,'stroke-width':2.5});
    const match=subsetFor(g),denominator=metric==='paidDistribution'?totalTarget:metric==='churnCumulative'?churnRows.length:pareto?totalTarget:g.n,pointLabel=firstPayment?paymentReading(g)+(metric==='paretoPaid'?`。帕累托累计 ${values[i].toFixed(1)}%`:''):`${g.label} 次推荐：${name} ${values[i].toFixed(1)}%，本档贡献 ${match.length}/${denominator}，会话 ${g.n}`;
    const dot=add('circle',{cx:x(i),cy:y(values[i]),r:8,fill:color,stroke:'#fff','stroke-width':2,class:'frequency-hit',tabindex:0,role:'button','aria-label':pointLabel});
    const open=()=>drawer(`${g.label} 次推荐推送 · ${name}`,match,firstPayment?paymentReading(g):`${name} ${values[i].toFixed(1)}%；本档贡献 ${match.length}/${denominator}；该次数全部会话 ${g.n}`,undefined,true);dot.onclick=open;dot.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
    const title=document.createElementNS(ns,'title');title.textContent=pointLabel;dot.append(title);
  });
  root.replaceChildren(svg);
  const caption=document.createElement('p');caption.className='note';const pareto80=pareto?values.findIndex(v=>v>=80)+1:0,daysLabel=frequencyDays===Infinity?'全程':`${frequencyDays} 天内`,resultDaysLabel=windowDays===Infinity?'全程':`${windowDays} 天内`;caption.textContent=(pareto?`帕累托：按各次数档的${metric==='paretoPaid'?'支付标签':'流失标记'}人数降序排列，柱高为本档人数，曲线为累计贡献占比；分母 ${fmt(totalTarget)}。前 ${pareto80} 个次数档累计覆盖至少 80%，虚线标出 80% 参考值。`:metric==='churnCumulative'?`按推荐次数升序累计流失标记会话；纵轴分母为当前品类内全部 ${fmt(churnRows.length)} 条流失标记会话，圆点展示截至该次数的累计占比。`:`纵轴为${name}；${metric==='paidDistribution'?`分母为当前品类内 ${fmt(paidRows.length)} 条已核验支付标签会话`:'每档分母为该推荐次数的全部会话'}。横轴按每 5 次一组，0 次和 31 次以上（含 31 次）单列。`)+` 横轴推荐次数仅计会话开始后 ${daysLabel} 的推送；结果按页面顶部观察窗口统计。`;if(firstPayment)caption.textContent=`读图：柱顶及横轴上排是会话数，横轴下排是首次支付标签前的累计推荐次数。仅纳入会话开始后 ${daysLabel} 首次命中支付标签的会话，共 ${totalTarget} 条；逐条统计打标前的全部推荐，同一时刻及之后不计。页面顶部观察窗口为「${resultDaysLabel}」，两项期限共同生效。标签早于可见聊天起点或推荐时间不完整的会话不纳入此图。${metric==='paretoPaid'?'各档按人数降序排列，曲线为累计占比。':'各档按推荐次数升序排列，曲线为该档占比。'}`;root.append(caption);
  const table=document.createElement('div');table.className='frequency-table';
  groups.forEach((g,i)=>{const match=subsetFor(g),button=document.createElement('button');button.type='button';button.textContent=firstPayment?paymentReading(g):`${g.label} 次 · ${fmt(match.length)} 条 · ${name} ${values[i].toFixed(1)}%`;button.onclick=()=>drawer(`${g.label} 次推荐推送 · ${name}`,match,firstPayment?paymentReading(g):`${name} ${values[i].toFixed(1)}%；该次数全部会话 ${g.n}`,undefined,true);table.append(button)});root.append(table);
  if(firstPayment){const exact=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('div');summary.textContent='查看首次支付标签前的精确推荐次数分布';list.className='frequency-table';const counts=new Map();for(const row of rows.filter(paid)){const n=pushCount(row);if(!counts.has(n))counts.set(n,[]);counts.get(n).push(row)}for(const [n,matching] of [...counts].sort((a,b)=>a[0]-b[0])){const button=document.createElement('button');button.type='button';button.textContent=`恰好 ${n} 次 · ${matching.length} 条`;button.onclick=()=>drawer(`首次支付标签前恰好 ${n} 次推荐`,matching,`${matching.length}/${totalTarget} 条已核验支付标签会话`,undefined,true);list.append(button)}exact.append(summary,list);root.append(exact)}
  const caution=document.createElement('p');caution.className='note';caution.textContent='“推荐后转化率”指本档会话中推荐后命中已核验支付标签的比例；不是实际付款率。回复交互率和雷达点击率均以本档全部会话为分母。点击率目前按全会话点击记录统计；推荐次数也可能包含结果标记之后的推送。帕累托是描述贡献集中度，不推断推荐次数造成结果。';if(!firstPayment)root.append(caution);
}
function renderStages(){
  const root=$('#stages');root.replaceChildren();
  const pushed=cohort.filter(r=>within(r.firstPushDay)),unPushed=cohort.filter(r=>!within(r.firstPushDay));
  const replied=pushed.filter(r=>within(r.firstReplyDay)),silent=pushed.filter(r=>!within(r.firstReplyDay));
  const paid=cohort.filter(paidWithin),churn=cohort.filter(r=>!paidWithin(r)&&within(r.firstChurnDay)),unknown=cohort.filter(r=>!paidWithin(r)&&!within(r.firstChurnDay));
  const layers=[
    [['全部会话',cohort,'#395f9c']],
    [['发生推荐推送',pushed,'#d89a31'],['未见推荐推送',unPushed,'#8193aa']],
    [['推荐后用户回复',replied,'#13998b'],['推荐后未回复',silent,'#5b9ca9'],['未见推荐推送',unPushed,'#8193aa']],
    [['已核实支付标签',paid,'#705fab'],['系统流失标记',churn,'#e56669'],['未见上述结果',unknown,'#9bb1c8']]
  ];
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 960 385');svg.setAttribute('role','img');svg.setAttribute('aria-label','按人数比例分割的会话转化漏斗');svg.classList.add('conversion-funnel');
  const width=880,x0=40,h=46,ys=[24,115,206,297];
  layers.forEach((layer,li)=>{
    const caption=document.createElementNS(ns,'text');caption.setAttribute('x','40');caption.setAttribute('y',String(ys[li]-7));caption.setAttribute('class','funnel-tier');caption.textContent=['起点','推荐触达','推荐后回复','当前结果（支付优先）'][li];svg.append(caption);
    let x=x0;
    layer.forEach(([label,rows,color])=>{
      const w=cohort.length?width*rows.length/cohort.length:0;if(!w)return;
      const group=document.createElementNS(ns,'g');group.setAttribute('class','funnel-segment');group.setAttribute('tabindex','0');group.setAttribute('role','button');group.setAttribute('aria-label',`${label} ${fmt(rows.length)} 个会话，占当前范围 ${pct(rows.length,cohort.length)}`);
      const rect=document.createElementNS(ns,'rect');for(const [k,v] of Object.entries({x,y:ys[li],width:w,height:h,fill:color,rx:3}))rect.setAttribute(k,String(v));group.append(rect);
      if(w>72){const count=document.createElementNS(ns,'text');count.setAttribute('x',String(x+w/2));count.setAttribute('y',String(ys[li]+29));count.setAttribute('text-anchor','middle');count.setAttribute('class','funnel-count');count.textContent=fmt(rows.length);group.append(count)}
      const title=document.createElementNS(ns,'title');title.textContent=`${label} · ${fmt(rows.length)} · ${pct(rows.length,cohort.length)}`;group.append(title);
      group.onclick=()=>drawer(label,rows,`占当前范围 ${pct(rows.length,cohort.length)}`);group.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();group.click()}};svg.append(group);x+=w;
    });
  });
  root.append(svg);
  const legend=document.createElement('div');legend.className='funnel-legend';layers.slice(1).forEach((layer,li)=>layer.forEach(([label,rows,color])=>{const button=document.createElement('button');button.type='button';button.innerHTML=`<i style="background:${color}"></i><span>${['推荐触达','推荐后回复','当前结果'][li]} · ${label}</span><b>${fmt(rows.length)} · ${pct(rows.length,cohort.length)}</b>`;button.onclick=()=>drawer(label,rows,`占当前范围 ${pct(rows.length,cohort.length)}`);legend.append(button)}));root.append(legend);
  const p=document.createElement('p');p.className='note';p.textContent='每层总宽度代表当前范围全部会话；同层色块宽度与人数成正比。末层按已核实支付标签、系统流失标记、未见上述结果依次归类，支付与流失同时出现时归入支付。不同层之间表示覆盖关系，不表示支付由推荐导致。';root.append(p);
}
function renderCumulative(){
  const root=$('#cumulative');root.replaceChildren();
  const responders=cohort.filter(r=>r.firstReplyDay!==null);
  const steps=[1,3,7,14,30];
  steps.forEach(day=>{const rows=responders.filter(r=>r.firstReplyDay<=day);root.append(bar(`${day} 天内`,rows.length,responders.length,rows,'#169e92'))});
  const p=document.createElement('p');p.className='note';p.textContent=`回复者共 ${fmt(responders.length)} 条；观察窗口会影响上方指标，但累计曲线始终展示该月份的完整回复时序。`;root.append(p);
}
function renderCategories(){
  const root=$('#categories');root.replaceChildren();
  const categories=['英语自然拼读','英语课程','校内解题训练','数学课程','语文课程','其他／未识别'];
  categories.forEach(name=>{const rows=cohort.filter(r=>r.category.includes(name));root.append(bar(name,rows.length,cohort.length,rows,'#6d7bd8'))});
}
function renderSegments(){
  const root=$('#segments');root.replaceChildren();
  const segments=[['扫码资源推荐',r=>r.recommendationEvents.some(e=>e.kind==='扫码资源推荐'),'#168778'],['课程推荐',r=>r.course>0,'#d7942b'],['雷达卡片',r=>r.radar>0,'#088e88'],['课程＋雷达',r=>r.course>0&&r.radar>0,'#6557ad'],['普通链接',r=>r.ordinary>0,'#5181c9'],['无推荐推送',r=>r.push===0,'#8193aa'],['已支付标签',paidWithin,'#47a06b']];
  segments.forEach(([name,test,color])=>{const rows=cohort.filter(test);root.append(bar(name,rows.length,cohort.length,rows,color))});
  const p=document.createElement('p');p.className='note';p.textContent='同一会话可同时出现课程、雷达和普通链接。';root.append(p);
}
function renderDetailedCategories(){
  const root=$('#detailedCategories');root.replaceChildren();
  const names=['英语自然拼读','英语课程','校内解题训练','数学课程','语文课程','其他／未识别'];
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>推荐品类（可重叠）</th><th>会话数</th><th>推荐后回复</th><th>雷达点击</th><th>流失标记</th><th>支付标签</th></tr></thead>';
  const body=document.createElement('tbody');
  for(const name of names){const rows=cohort.filter(r=>r.category.includes(name));const tr=document.createElement('tr');const label=document.createElement('td');label.textContent=name;tr.append(label);
    for(const [subset,title,base] of [[rows,'全部',cohort.length],[rows.filter(r=>within(r.firstReplyDay)),'推荐后回复',rows.length],[rows.filter(r=>r.radarClicks>0),'雷达点击',rows.length],[rows.filter(r=>within(r.firstChurnDay)),'流失标记',rows.length],[rows.filter(paidWithin),'支付标签',rows.length]]){
      const td=document.createElement('td'),button=document.createElement('button');button.className='analysis-link';button.textContent=`${fmt(subset.length)} · ${pct(subset.length,base)}`;button.onclick=()=>drawer(`${name} · ${title}`,subset);td.append(button);tr.append(td)}body.append(tr)}
  table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
}
function phi(a,b,c,d){const den=Math.sqrt((a+b)*(c+d)*(a+c)*(b+d));return den?(a*d-b*c)/den:0}
function renderAssociations(){
  const root=$('#associations');root.replaceChildren();
  const features=[['有课程推荐',r=>r.course>0],['有雷达卡片',r=>r.radar>0],['有普通链接',r=>r.ordinary>0],['推荐后用户回复',r=>within(r.firstReplyDay)],['回复后24小时内有客服非推销文字',r=>r.interactionMode==='回复后24小时内有客服非推销文字'],['有雷达点击',r=>r.radarClicks>0],['推送 4 次及以上',r=>r.push>=4]];
  const outcome=$('#associationOutcome').value;
  const hit=outcome==='paid'?paidWithin:r=>within(r.firstChurnDay);
  const data=features.map(([name,test])=>{const yes=cohort.filter(test),no=cohort.filter(r=>!test(r)),hits=yes.filter(hit),other=no.filter(hit);return {name,yes,no,hits,other,value:phi(hits.length,yes.length-hits.length,other.length,no.length-other.length)}}).sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
  const plot=document.createElement('div');plot.className='association-bars';
  for(const item of data){const row=document.createElement('button');row.className='association-bar';row.onclick=()=>drawer(`${item.name} · ${outcome==='paid'?'支付标签':'系统流失标记'}`,item.yes,`有特征 ${fmt(item.hits.length)}/${fmt(item.yes.length)}，无特征 ${fmt(item.other.length)}/${fmt(item.no.length)}`);
    const label=document.createElement('span');label.textContent=item.name;
    const axis=document.createElement('span');axis.className='association-axis';const fill=document.createElement('i');fill.className=item.value>=0?'positive':'negative';fill.style.width=`${Math.abs(item.value)*50}%`;axis.append(fill);
    const number=document.createElement('b');number.textContent=`${item.value>=0?'+':''}${item.value.toFixed(3)}`;
    row.append(label,axis,number);plot.append(row)}root.append(plot);
  const note=document.createElement('p');note.className='note';note.textContent='φ 范围 -1 至 +1；红色正相关，绿色负相关，0 附近表示线性关联弱。点击进度条查看有特征会话和会话 ID。相关不代表因果。';root.append(note);
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>会话特征</th><th>有特征</th><th>支付标签命中率</th><th>无特征支付率</th><th>支付 φ</th><th>流失标记率</th><th>无特征流失率</th><th>流失 φ</th></tr></thead>';
  const body=document.createElement('tbody');
  for(const [name,test] of features){const yes=cohort.filter(test),no=cohort.filter(r=>!test(r));const yp=yes.filter(paidWithin),np=no.filter(paidWithin),yl=yes.filter(r=>within(r.firstChurnDay)),nl=no.filter(r=>within(r.firstChurnDay));const tr=document.createElement('tr');
    const vals=[name,`${fmt(yes.length)} · ${pct(yes.length,cohort.length)}`,pct(yp.length,yes.length),pct(np.length,no.length),phi(yp.length,yes.length-yp.length,np.length,no.length-np.length).toFixed(3),pct(yl.length,yes.length),pct(nl.length,no.length),phi(yl.length,yes.length-yl.length,nl.length,no.length-nl.length).toFixed(3)];
    vals.forEach((v,i)=>{const td=document.createElement('td');if(i===1||i===2||i===5){const button=document.createElement('button');button.className='analysis-link';button.textContent=v;const subset=i===1?yes:i===2?yp:yl;button.onclick=()=>drawer(`${name} · ${['','有特征','支付标签','', '', '流失标记'][i]}`,subset);td.append(button)}else td.textContent=v;tr.append(td)});body.append(tr)}
  table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
}
function renderPromotionScenes(){
  const root=$('#promotionScenes');root.replaceChildren();
  const names=['英语自然拼读','英语课程','校内解题训练','数学课程','语文课程','其他／未识别'];
  const forms=firstKinds.map(kind=>['首推 · '+kind,r=>firstForm(r)===kind]);
  const groups=[];for(const name of names)for(const [form,test] of forms)for(const [reply,replyTest] of [['推荐后有回复',r=>r.firstReplyDay!==null],['推荐后未见回复',r=>r.firstReplyDay===null]]){const rows=cohort.filter(r=>(r.category.includes(name)||(!r.category.length&&name==='其他／未识别'))&&test(r)&&replyTest(r));if(rows.length)groups.push([`${name} · ${form} · ${reply}`,rows,cohort.length])}
  groups.sort((a,b)=>b[1].length-a[1].length);metricTable('#promotionScenes',['推荐场景','会话数（占当前范围）','支付标签命中率','系统流失标记率'],groups);
  const note=document.createElement('p');note.className='note';note.textContent='品类来自可观测推荐文案；未识别表示文案未命中具体品类，不代表真实推荐品类不存在。';root.append(note);
}
function renderActionFeatureChart(rootId,groups){
  const root=$(rootId);root.replaceChildren();const outcome=$('#actionOutcome').value,hit=outcome==='paid'?paidWithin:r=>within(r.firstChurnDay),limit=cohort.length;
  const minSample=cohort.length>=1000?30:Math.max(5,Math.ceil(cohort.length*.02));const data=[...groups].filter(([,rows])=>rows.length>=minSample).map(([name,rows])=>{const ids=new Set(rows.map(r=>r.id)),other=cohort.filter(r=>!ids.has(r.id)),hits=rows.filter(hit),otherHits=other.filter(hit);return {name,rows,hits,other,otherHits,phi:phi(hits.length,rows.length-hits.length,otherHits.length,other.length-otherHits.length)}}).sort((a,b)=>Math.abs(b.phi)-Math.abs(a.phi)).slice(0,40);
  const bars=document.createElement('div');bars.className='association-bars';for(const item of data){const button=document.createElement('button');button.className='association-bar';button.onclick=()=>drawer(item.name,item.rows,`占当前范围 ${pct(item.rows.length,limit)}；有路径组结果 ${pct(item.hits.length,item.rows.length)}；无路径组 ${pct(item.otherHits.length,item.other.length)}`);const label=document.createElement('span');label.textContent=`${item.name} · ${fmt(item.rows.length)} 个`;const axis=document.createElement('span');axis.className='association-axis';const fill=document.createElement('i');fill.className=item.phi>=0?'positive':'negative';fill.style.width=`${Math.abs(item.phi)*50}%`;axis.append(fill);const value=document.createElement('b');value.textContent=`${item.phi>=0?'+':''}${item.phi.toFixed(3)}`;button.append(label,axis,value);bars.append(button)}root.append(bars);
  const note=document.createElement('p');note.className='note';note.textContent=`显示样本量不少于 ${minSample} 的前 ${data.length} 项；φ 比较该组合／路径出现与否及${outcome==='paid'?'支付标签':'系统流失标记'}，仅为探索性关联。点击条目查看人数和会话 ID。`;root.append(note);
}
function renderActionCombinationCorrelation(){
  const groups=new Map(),size=$('#comboSize').value;for(const row of cohort){const codes=[...new Set((row.firstFourActions||[]).filter(Boolean))].sort();if(size!=='3')for(let i=0;i<codes.length;i++)for(let j=i+1;j<codes.length;j++){const key=`${codes[i]} + ${codes[j]}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}if(size!=='2')for(let i=0;i<codes.length;i++)for(let j=i+1;j<codes.length;j++)for(let k=j+1;k<codes.length;k++){const key=`${codes[i]} + ${codes[j]} + ${codes[k]}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}}renderActionFeatureChart('#combinations',[...groups]);
}
function renderActionPathCorrelation(){
  const groups=new Map(),kind=$('#pathKind').value,query=$('#pathSearch').value.trim().toLowerCase();for(const row of cohort){const seq=row.firstFourActions||[],keys=kind==='four'?[seq.length?seq.join(' → '):'未见可标注聊天动作']:[...new Set(seq.slice(1).map((code,i)=>`${seq[i]} → ${code}`))];for(const key of keys){if(!key.toLowerCase().includes(query))continue;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}}renderActionFeatureChart('#actionPaths',[...groups]);
}
function renderCombinations(){
  if(document.body.classList.contains('correlation-page'))return renderActionCombinationCorrelation();
  const root=$('#combinations');root.replaceChildren();
  const features=[['课程推荐',r=>r.course>0],['雷达卡片',r=>r.radar>0],['普通链接',r=>r.ordinary>0],['推荐后回复',r=>within(r.firstReplyDay)],['雷达点击',r=>r.radarClicks>0],['客服非推销回复',r=>r.interactionMode==='回复后24小时内有客服非推销文字']];
  const combinations=[];
  for(let i=0;i<features.length;i++)for(let j=i+1;j<features.length;j++){
    const name=`${features[i][0]}＋${features[j][0]}`,rows=cohort.filter(r=>features[i][1](r)&&features[j][1](r));
    combinations.push({name,rows,paid:rows.filter(paidWithin),churn:rows.filter(r=>within(r.firstChurnDay))});
  }
  for(let i=0;i<features.length;i++)for(let j=i+1;j<features.length;j++)for(let k=j+1;k<features.length;k++){
    const name=`${features[i][0]}＋${features[j][0]}＋${features[k][0]}`;
    const rows=cohort.filter(r=>features[i][1](r)&&features[j][1](r)&&features[k][1](r));
    combinations.push({name,rows,paid:rows.filter(paidWithin),churn:rows.filter(r=>within(r.firstChurnDay))});
  }
  combinations.sort((a,b)=>b.rows.length-a.rows.length);
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>动作组合（同会话）</th><th>会话数</th><th>支付标签</th><th>系统流失标记</th><th>支付 φ</th><th>流失 φ</th></tr></thead>';
  const body=document.createElement('tbody');
  for(const item of combinations){const tr=document.createElement('tr');const label=document.createElement('td');label.textContent=item.name;tr.append(label);
    for(const [subset,base,suffix] of [[item.rows,cohort.length,'全部'],[item.paid,item.rows.length,'支付'],[item.churn,item.rows.length,'流失']]){const td=document.createElement('td'),b=document.createElement('button');b.className='analysis-link';b.textContent=`${fmt(subset.length)} · ${pct(subset.length,base)}`;b.onclick=()=>drawer(`${item.name} · ${suffix}`,subset);td.append(b);tr.append(td)}
    const memberIds=new Set(item.rows.map(r=>r.id)),outside=cohort.filter(r=>!memberIds.has(r.id));for(const [hits,outcome] of [[item.paid,paidWithin],[item.churn,r=>within(r.firstChurnDay)]]){const td=document.createElement('td'),outsideHits=outside.filter(outcome).length;td.textContent=phi(hits.length,item.rows.length-hits.length,outsideHits,outside.length-outsideHits).toFixed(3);tr.append(td)}body.append(tr)}
  table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
  const note=document.createElement('p');note.className='note';note.textContent='组合表示同一会话中共同出现，不要求先后。高频组合可能仅反映消息总量或产品流程，不能当作转化增益。';root.append(note);
}
function renderPaths(){
  const root=$('#paths');root.replaceChildren();const groups=new Map();
  for(const row of cohort){const events=[['推荐推送',row.firstPushDay],['推荐后回复',row.firstReplyDay],['流失标记',within(row.firstChurnDay)?row.firstChurnDay:null],['支付标签',paidWithin(row)?row.tagDay:null]].filter(([,day])=>day!==null&&day!==undefined).sort((a,b)=>a[1]-b[1]);
    const key=events.length?events.map(x=>x[0]).join(' → '):paidWithin(row)?'支付标签时间早于聊天／不可比较':'窗口内未见上述事件';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}
  const paths=[...groups].sort((a,b)=>b[1].length-a[1].length);const table=document.createElement('table');table.innerHTML='<thead><tr><th>首次事件路径</th><th>会话数</th><th>支付标签</th><th>流失标记</th></tr></thead>';
  const body=document.createElement('tbody');
  for(const [name,rows] of paths.slice(0,16)){const tr=document.createElement('tr');const label=document.createElement('td');label.textContent=name;tr.append(label);
    for(const [subset,base,title] of [[rows,cohort.length,'全部'],[rows.filter(paidWithin),rows.length,'支付'],[rows.filter(r=>within(r.firstChurnDay)),rows.length,'流失']]){const td=document.createElement('td'),b=document.createElement('button');b.className='analysis-link';b.textContent=`${fmt(subset.length)} · ${pct(subset.length,base)}`;b.onclick=()=>drawer(`${name} · ${title}`,subset);td.append(b);tr.append(td)}body.append(tr)}
  table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
  const note=document.createElement('p');note.className='note';note.textContent=`显示人数最多的 16 条路径，共 ${fmt(paths.length)} 种。每种事件只取首次记录；支付标签时间不是实际付款时间，未观察到的事件不代表未发生。`;root.append(note);
}
let flowState={expanded:new Set(['root']),view:null,positions:new Map(),mode:'overview'};
const firstKinds=['扫码资源推荐','雷达卡片','课程推荐'];
function firstForm(row){
  const touch=row.firstTouch;
  return touch&&within(touch.day)?touch.kind:'未见推荐';
}
function firstResponse(row){
  const touch=row.firstTouch, loss=within(touch.loss);
  const reacted=within(touch.reaction)&&(!loss||touch.reaction<touch.loss);
  if(loss)return reacted?'交互后流失':'未交互即流失';
  return reacted?'有交互 · 未见流失':'未见交互或流失';
}
function paymentDayAfterFirst(row){
  if(!row.paid||!row.tagTime||!row.firstTouch)return Infinity;
  const time=Date.parse(row.tagTime.replace(' ','T')+'+08:00');
  return time>row.firstTouch.sent?row.firstTouch.day+(time-row.firstTouch.sent)/86400000:Infinity;
}
function firstPaid(row){
  const day=paymentDayAfterFirst(row);
  return Number.isFinite(day)&&within(day);
}
function renderStrategyFrontier(){
  const root=$('#strategyFrontier');root.replaceChildren();
  const limit=windowDays*86400000, follow=7*86400000;
  const bins=[[1,5],[6,10],[11,15],[16,20],[21,25],[26,30],[31,Infinity]];
  const groups=bins.map(([low,high])=>{
    const label=high===Infinity?'第 31 次及以上':`第 ${low}–${high} 次`;
    const members=[],paid=[],lost=[];
    for(const row of cohort){
      const e=touchEvents[row.id];if(!e)continue;
      for(let index=low-1;index<Math.min(high,e.pushes.length);index++){
        const start=e.pushes[index],next=e.pushes[index+1]??Infinity;
        if(start>limit||e.tag!==null&&e.tag<=start||e.churn!==null&&e.churn<=start)continue;
        const end=Math.min(start+follow,next,limit,e.end);
        const payment=e.tag!==null&&e.tag>start&&e.tag<=end;
        const churn=e.churn!==null&&e.churn>start&&e.churn<=end;
        if(!payment&&!churn&&end<Math.min(start+follow,next,limit))continue;
        members.push(row);if(payment)paid.push(row);if(churn)lost.push(row);
      }
    }
    return {kind:label,rows:[...new Map(members.map(r=>[r.id,r])).values()],n:members.length,pay:paid,loss:lost};
  }).filter(g=>g.n);
  if(!groups.length){root.textContent='当前范围没有可判定的推荐轮次。';return}
  for(const g of groups){
    g.x=100*g.pay.length/g.n;g.y=100*g.loss.length/g.n;
    g.front=!groups.some(h=>{
      const payment=h.pay.length*g.n-g.pay.length*h.n;
      const churn=h.loss.length*g.n-g.loss.length*h.n;
      return payment>=0&&churn<=0&&(payment>0||churn<0);
    });
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 780 315');svg.style.cssText='display:block;width:100%;max-height:420px';
  svg.setAttribute('aria-label','推荐轮次后支付率与流失率帕累托前沿');
  function add(tag,attrs,value){const el=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(value!==undefined)el.textContent=value;svg.append(el);return el}
  const xmax=Math.max(.5,Math.ceil(Math.max(...groups.map(g=>g.x))*1.1*2)/2);
  const ymax=Math.max(.5,Math.ceil(Math.max(...groups.map(g=>g.y))*1.1*2)/2);
  const x=v=>75+635*v/xmax,y=v=>252-218*v/ymax;
  for(let i=0;i<=4;i++){const a=xmax*i/4,b=ymax*i/4;add('line',{x1:75,x2:710,y1:y(b),y2:y(b),stroke:'#d9e4ef'});add('text',{x:64,y:y(b)+4,'text-anchor':'end','font-size':12},+b.toFixed(2)+'%');add('text',{x:x(a),y:274,'text-anchor':'middle','font-size':12},+a.toFixed(2)+'%')}
  add('text',{x:76,y:20},'流失率 ↑');add('text',{x:710,y:303,'text-anchor':'end'},'支付标签命中率 →');
  const front=groups.filter(g=>g.front).sort((a,b)=>a.x-b.x);
  if(front.length>1)add('polyline',{points:front.map(g=>x(g.x)+','+y(g.y)).join(' '),fill:'none',stroke:'#138576','stroke-width':2});
  const keys=document.createElement('div');keys.className='funnel-legend';
  groups.forEach((g,i)=>{
    const label=(i+1)+' · '+g.kind+' · 可判定轮次 '+fmt(g.n)+' · 支付 '+g.pay.length+'（'+g.x.toFixed(2)+'%） · 流失 '+g.loss.length+'（'+g.y.toFixed(2)+'%） · '+(g.front?'前沿':'被支配');
    const open=()=>drawer(g.kind+' · 推荐后结果',g.rows,label,undefined,true);
    const dot=add('circle',{cx:x(g.x),cy:y(g.y),r:9,fill:g.front?'#138576':'#71859b',tabindex:0,role:'button','aria-label':label});dot.onclick=open;dot.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
    add('text',{x:x(g.x),y:y(g.y)+4,'text-anchor':'middle',fill:'white','font-size':11,'pointer-events':'none'},i+1);
    const key=document.createElement('button');key.textContent=label;key.onclick=open;keys.append(key);
  });root.append(svg,keys);
}
const funnelFilters={first:'全部',days:'跟随总览',course:'全部',range:'前 5 次'};
function renderScanFunnel(){
  const root=$('#scanFunnel');root.replaceChildren();
  const controls=document.createElement('div');controls.className='bubble-controls';root.append(controls);
  const bands={'前 5 次':[1,5],'0 次':[0,0],'1–5 次':[1,5],'6–10 次':[6,10],'11–15 次':[11,15],'16–20 次':[16,20],'21–25 次':[21,25],'26–30 次':[26,30],'31+ 次':[31,Infinity],'全部轮次':[1,Infinity]};
  const courses=[...new Set(all.flatMap(r=>r.recommendationEvents.map(e=>e.scene)))].sort();
  for(const [key,label,options] of [['first','首推类型',['全部',...firstKinds,'未见推荐']],['days','观察时间',['跟随总览','1 天','3 天','7 天','15 天','30 天','全程']],['course','本轮推荐品类',['全部',...courses]],['range','推荐范围',Object.keys(bands)]]){
    const wrap=document.createElement('label'),select=document.createElement('select');wrap.append(label+' ',select);
    for(const option of options)select.add(new Option(option,option));
    select.value=funnelFilters[key];select.onchange=()=>{funnelFilters[key]=select.value;renderScanFunnel()};controls.append(wrap);
  }
  const f=funnelFilters,limit=(f.days==='跟随总览'?windowDays:f.days==='全程'?Infinity:parseInt(f.days))*86400000;
  const form=r=>{const e=touchEvents[r.id];return e&&e.pushes.length&&e.pushes[0]<=limit?e.kinds[0]:'未见推荐'};
  const base=cohort.filter(r=>f.first==='全部'||form(r)===f.first);
  const palette=['#d59830','#4284ba','#675ca8','#8795a6'],responses=['有交互未见流失','交互后流失','未交互即流失','未见交互或流失'],colors=['#198679','#aa6285','#be684f','#8a9eb5'];
  function hitButton(label,rows,parent,color){
    const button=document.createElement('button');button.type='button';const swatch=document.createElement('i');swatch.style.background=color;
    button.append(swatch,label+' · '+fmt(rows.length)+' / '+fmt(parent.length)+'（'+(parent.length?pct(rows.length,parent.length):'—')+'）');
    button.onclick=()=>{const ids=new Set(rows);drawer(label,rows,'上一级 '+fmt(parent.length)+' 个会话',parent.filter(r=>!ids.has(r)))};
    return button;
  }
  function strip(title,parent,parts,container){
    const h=document.createElement('h4');h.textContent=title;const track=document.createElement('div'),keys=document.createElement('div');
    track.className='split-strip';keys.className='funnel-legend';
    for(const [label,rows,color] of parts){
      const button=hitButton(label,rows,parent,color);keys.append(button);
      if(rows.length){const block=document.createElement('button');block.style.width=100*rows.length/parent.length+'%';block.style.background=color;block.title=button.textContent;block.setAttribute('aria-label',button.textContent);block.onclick=button.onclick;track.append(block)}
    }
    container.append(h,track,keys);
  }
  strip('首推类型 · '+fmt(base.length)+' 个会话',base,[...firstKinds,'未见推荐'].map((k,i)=>[k,base.filter(r=>form(r)===k),palette[i]]),root);
  const [low,high]=bands[f.range];
  if(!high){const rows=base.filter(r=>form(r)==='未见推荐');root.append(hitButton('窗口内 0 次推荐（无本轮品类）',rows,base,palette[3]));return}
  const max=Math.min(high,base.reduce((n,r)=>Math.max(n,touchEvents[r.id]?.pushes.length||0),0));
  let visible=0;
  for(let n=low;n<=max;n++){
    const idx=n-1,round=base.filter(r=>{const e=touchEvents[r.id];return e?.pushes[idx]<=limit&&(f.course==='全部'||r.recommendationEvents[idx]?.scene===f.course)});
    if(!round.length)continue;
    const section=document.createElement('details'),heading=document.createElement('summary');heading.textContent='第 '+n+' 次推荐 · '+fmt(round.length)+' 个会话';section.append(heading);root.append(section);
    function paint(){
      if(section.childElementCount>1)return;
      const types=firstKinds.map((k,i)=>[k,round.filter(r=>touchEvents[r.id].kinds[idx]===k),palette[i]]);
      strip('本轮推荐类型',round,types,section);
      for(const [kind,parent] of types){
        if(!parent.length)continue;
        const buckets=responses.map(()=>[]),paid=[],continued=[];
        for(const r of parent){
          const e=touchEvents[r.id],start=e.pushes[idx],next=e.pushes[idx+1]??Infinity;
          const inside=t=>t!==null&&t>start&&t<next&&t<=limit;
          const lost=inside(e.churn),react=t=>inside(t)&&(!lost||t<e.churn);
          const engaged=e.replies.some(react)||e.clicks.some(react);
          buckets[lost?(engaged?1:2):(engaged?0:3)].push(r);
          if(inside(e.tag))paid.push(r);
          if(Number.isFinite(next)&&next<=limit)continued.push(r);
        }
        strip(kind+' · 第 '+n+' 轮结果',parent,responses.map((k,i)=>[kind+' · '+k,buckets[i],colors[i]]),section);
        const extra=document.createElement('div');extra.className='funnel-legend';
        extra.append(hitButton(kind+' · 本轮首次支付打标',paid,parent,'#7661b4'),hitButton(kind+' · 进入下一轮',continued,parent,'#4278ae'));section.append(extra);
      }
    }
    section.ontoggle=()=>{if(section.open)paint()};if(++visible<=5){section.open=true;paint()}
  }
  if(!visible)root.append('当前筛选范围内没有对应轮次。');
}
function renderFlowPreview(){
  const root=$('#flowPreview');root.replaceChildren();
  const mode=$('#flowMode')?.value||'overview';if(flowState.mode!==mode){flowState={expanded:new Set(['root']),view:null,positions:new Map(),mode}}
  const ns='http://www.w3.org/2000/svg',expanded=flowState.expanded;
  const width=224,height=76,gapX=290,gapY=18;
  let view=flowState.view,dragged=false,origin=null;
  const labelFor=node=>node.phase==='root'?({overview:'全部会话',recommendation:'逐次推荐路径',category:'品类场景路径',churn:'流失标记路径',paid:'已核验支付路径'}[mode]):mode==='recommendation'?(node.phase==='action'?`第 ${node.step+1} 次推荐`:'推荐后结果'):node.phase==='firstReaction'?'首轮反应':node.phase==='form'?'首次推荐':node.phase==='frequency'?'推荐次数':node.phase==='category'?'主课程品类':node.phase==='action'?`第 ${node.step+1} 次客服动作`:node.phase==='response'?`动作 ${node.step+1} 后交互与流失`:'会话结果';
  const nextPhase=node=>mode==='recommendation'?(node.phase==='root'?'action':node.phase==='action'?(node.label==='未见推荐'||node.label==='推荐记录缺少时间'||node.label.startsWith('推荐前')||node.label.startsWith('支付标签早于')?'': 'response'):node.phase==='response'&&node.label.startsWith('未见支付标签和流失标记')?'action':null):node.phase==='root'?({overview:'form',category:'category',churn:'form',paid:'form'}[mode]):node.phase==='firstReaction'?'result':node.phase==='form'?(node.label==='未见推荐'?'result':mode==='overview'?'firstReaction':'action'):node.phase==='frequency'?'action':node.phase==='category'?'action':node.phase==='action'?(node.label==='未见后续客服动作'?'result':'response'):node.phase==='response'?(node.step>=3?'result':'action'):null;
  const groupsFor=node=>{
    const groups=new Map(),phase=nextPhase(node);
    const add=(key,row)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)};
    if(mode==='recommendation'){
      for(const row of node.rows){
        const events=(row.recommendationEvents||[]).filter(e=>within(e.day));let key;
        if(phase==='action'){const event=events[node.step+1];key=node.phase==='root'&&row.paid&&row.tagDay===null?'支付标签早于聊天（时点不可比较）':node.phase==='root'&&event&&paidWithin(row)&&row.tagDay<=event.day?'推荐前已有支付标签':node.phase==='root'&&event&&within(row.firstChurnDay)&&row.firstChurnDay<=event.day?'推荐前已有流失标记':event?`${event.kind} · ${event.scene}`:row.push>0?'推荐记录缺少时间':'未见推荐'}
        else if(phase==='response'){
          const event=events[node.step],next=events[node.step+1],end=next?.day??Infinity;
          const pay=paidWithin(row)&&row.tagDay!==null&&row.tagDay<=end;
          const churn=within(row.firstChurnDay)&&row.firstChurnDay<=end;
          key=pay&&(!churn||row.tagDay<=row.firstChurnDay)?'已核实支付标签':churn?'系统流失标记；支付未确认':next?'未见支付标签和流失标记 · 继续推荐':'未见后续推荐 · 结果未确认';
        }
        add(key,row);
      }
      return [...groups].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
    }
    for(const row of node.rows){
      let key;
      if(phase==='form')key=firstForm(row);
      else if(phase==='firstReaction')key=firstResponse(row);
      else if(node.phase==='firstReaction')key=firstPaid(row)?'首推后命中支付标签':'未见首推后支付标签';
      else if(phase==='frequency')key=`${row.push} 次推荐`;
      else if(phase==='category'){const names=['英语自然拼读','英语课程','校内解题训练','数学课程','语文课程'];key=names.find(name=>row.category.includes(name))||'其他／未识别'}
      else if(phase==='action'){const code=row.flowSteps?.[node.phase==='category'||node.phase==='form'||node.phase==='frequency'?0:node.step+1]?.action;key=code?`${code} ${payload.actionNames?.[code]||'未知动作'}`:'未见后续客服动作'}
      else if(phase==='response'){
        const step=row.flowSteps?.[node.step],interacted=step?.reaction&&step.reaction!=='未见用户交互',churn=!!step?.churn;
        key=churn?(interacted?'交互后有流失标记':'未交互后有流失标记'):step?.reaction==='用户回复'?'用户回复后未见流失':step?.reaction==='雷达点击'?'点击链接后未见流失':step?.reaction==='用户回复＋雷达点击'?'回复且点击后未见流失':'未交互且未见流失';
      }
      else key=paidWithin(row)?'已核实支付标签':within(row.firstChurnDay)?'系统流失标记；支付未确认':'结果未确认';
      add(key,row);
    }
    return [...groups].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  };
  const startRows=mode==='churn'?cohort.filter(r=>within(r.firstChurnDay)):mode==='paid'?cohort.filter(paidWithin):cohort;
  const tree={key:'root',label:labelFor({phase:'root'}),rows:startRows,level:0,phase:'root',step:-1,children:[]};
  const build=node=>{
    const phase=nextPhase(node);if(!phase||!expanded.has(node.key))return;
    node.children=groupsFor(node).map(([label,rows],i)=>({key:`${node.key}/${i}:${label}`,label,rows,level:node.level+1,phase,step:phase==='action'?(mode==='recommendation'?node.step+1:node.phase==='category'||node.phase==='form'||node.phase==='frequency'?0:node.step+1):node.step,children:[],parent:node}));
    node.children.forEach(build);
  };build(tree);
  let leaf=0,maxLevel=0;const layout=node=>{
    maxLevel=Math.max(maxLevel,node.level);node.x=24+node.level*gapX;
    if(node.children.length){node.children.forEach(layout);node.y=node.children[0].y}
    else node.y=24+leaf++*(height+gapY);
  };layout(tree);
  const svg=document.createElementNS(ns,'svg');svg.classList.add('flow-preview');svg.setAttribute('aria-label','逐层展开的会话动作路径');svg.style.height='680px';svg.style.cursor='grab';svg.style.touchAction='none';
  const whole=[0,0,(maxLevel+1)*gapX+width+40,Math.max(360,leaf*(height+gapY)+30)];
  const startView=()=>[0,0,Math.min(whole[2],1050),Math.min(whole[3],680)];
  if(!view)view=startView();
  const setView=()=>{svg.setAttribute('viewBox',view.join(' '));flowState.view=[...view]};setView();
  const defs=document.createElementNS(ns,'defs');defs.innerHTML='<marker id="flowArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill="none" stroke="#8eb8d2"/></marker>';svg.append(defs);
  const elements=[];const collect=node=>{elements.push(node);node.children.forEach(collect)};collect(tree);
  const nodeViews=new Map(),edges=[];const pos=node=>{const d=flowState.positions.get(node.key)||[0,0];return [node.x+d[0],node.y+d[1]]};
  const drawEdges=()=>{for(const {node,path} of edges){const [px,py]=pos(node.parent),[x,y]=pos(node);path.setAttribute('d',`M ${px+width} ${py+height/2} C ${px+width+34} ${py+height/2}, ${x-34} ${y+height/2}, ${x} ${y+height/2}`)}};
  for(const node of elements){if(!node.parent)continue;const path=document.createElementNS(ns,'path');path.setAttribute('fill','none');path.setAttribute('stroke','#8eb8d2');path.setAttribute('stroke-width','1.5');path.setAttribute('marker-end','url(#flowArrow)');edges.push({node,path});svg.append(path)}drawEdges();
  const colors={root:'#6c91d2',form:'#d99a33',frequency:'#e0a341',category:'#19a395',action:'#6c91d2',response:'#e36f6a',result:'#9a83c9'};
  for(const node of elements){
    const g=document.createElementNS(ns,'g');g.setAttribute('class','flow-node');g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',`${node.label} ${fmt(node.rows.length)} 个会话，${node.phase!=='result'?'点击展开或收起':'末级节点'}`);
    const responseColor=node.phase==='response'?(node.label.includes('流失标记')?'#eb8274':node.label.includes('点击')?'#51a7e7':node.label.includes('回复')?'#4ac9a8':'#8ba5bd'):colors[node.phase];
    const rect=document.createElementNS(ns,'rect');for(const [k,v] of Object.entries({x:node.x,y:node.y,width,height,rx:9,fill:'#1b304f',stroke:responseColor,'stroke-width':2}))rect.setAttribute(k,String(v));g.append(rect);
    const title=document.createElementNS(ns,'text');title.setAttribute('x',String(node.x+10));title.setAttribute('y',String(node.y+21));title.textContent=`${labelFor(node)} · ${node.label.length>19?node.label.slice(0,18)+'…':node.label}`;g.append(title);
    const count=document.createElementNS(ns,'text');count.setAttribute('x',String(node.x+10));count.setAttribute('y',String(node.y+43));count.textContent=`${fmt(node.rows.length)} 人 · 占上层 ${pct(node.rows.length,node.parent?.rows.length||cohort.length)}`;g.append(count);
    const foot=document.createElementNS(ns,'text');foot.setAttribute('x',String(node.x+10));foot.setAttribute('y',String(node.y+64));foot.setAttribute('fill','#90e3db');foot.textContent=`占全部 ${pct(node.rows.length,cohort.length)}  ·  ${node.phase==='result'?'结果':expanded.has(node.key)?'收起':'展开'}`;g.append(foot);
    const idBox=document.createElementNS(ns,'rect');idBox.setAttribute('x',String(node.x+width-70));idBox.setAttribute('y',String(node.y+49));idBox.setAttribute('width','66');idBox.setAttribute('height','23');idBox.setAttribute('rx','5');idBox.setAttribute('fill','#315476');idBox.style.cursor='pointer';idBox.onclick=e=>{e.stopPropagation();drawer(`${node.label} · ${labelFor(node)}`,node.rows,`占上级 ${pct(node.rows.length,node.parent?.rows.length||cohort.length)}`)};g.append(idBox);const id=document.createElementNS(ns,'text');id.setAttribute('x',String(node.x+width-62));id.setAttribute('y',String(node.y+64));id.setAttribute('fill','#fff');id.textContent='查看 ID';id.style.pointerEvents='none';g.append(id);
    const toggle=()=>{if(node.phase==='result')return;expanded.has(node.key)?expanded.delete(node.key):expanded.add(node.key);renderFlowPreview()};
    const applyPosition=()=>{const [dx,dy]=flowState.positions.get(node.key)||[0,0];g.setAttribute('transform',`translate(${dx} ${dy})`)};applyPosition();nodeViews.set(node.key,{g,node,applyPosition});
    g.onpointerdown=e=>{if(e.target===idBox)return;e.stopPropagation();dragged=false;origin={kind:'node',node,key:node.key,x:e.clientX,y:e.clientY,initial:[...(flowState.positions.get(node.key)||[0,0])],moved:false};g.setPointerCapture(e.pointerId)};
    g.onclick=e=>{if(e.target===idBox||dragged)return;toggle()};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}};svg.append(g);
  }
  svg.onpointerdown=e=>{if(e.target.closest('.flow-node'))return;origin={kind:'canvas',x:e.clientX,y:e.clientY,view:[...view]};svg.setPointerCapture(e.pointerId);svg.style.cursor='grabbing';dragged=false};
  svg.onpointermove=e=>{if(!origin)return;const dx=e.clientX-origin.x,dy=e.clientY-origin.y;if(Math.abs(dx)+Math.abs(dy)>5)dragged=true;const rect=svg.getBoundingClientRect();if(origin.kind==='node'){const scaleX=view[2]/rect.width,scaleY=view[3]/rect.height;flowState.positions.set(origin.key,[origin.initial[0]+dx*scaleX,origin.initial[1]+dy*scaleY]);nodeViews.get(origin.key).applyPosition();drawEdges();return}view=[origin.view[0]-dx*origin.view[2]/rect.width,origin.view[1]-dy*origin.view[3]/rect.height,origin.view[2],origin.view[3]];setView()};
  svg.onpointerup=()=>{origin=null;svg.style.cursor='grab'};svg.onpointercancel=svg.onpointerup;
  svg.onwheel=e=>{e.preventDefault();const factor=e.deltaY>0?1.15:1/1.15,w=Math.min(whole[2]*1.5,Math.max(300,view[2]*factor)),h=w*view[3]/view[2],cx=view[0]+view[2]/2,cy=view[1]+view[3]/2;view=[cx-w/2,cy-h/2,w,h];setView()};
  root.append(svg);const reset=document.createElement('button');reset.className='full-chat-button';reset.textContent='回到起点';reset.onclick=()=>{view=startView();setView()};root.append(reset);
  const note=document.createElement('p');note.className='note';note.textContent=mode==='overview'?'第一层按首次推荐消息分类。首轮从首推到下一次推荐前，受观察窗口限制。交互按真实用户回复或雷达点击计算，流失按系统标记；末层统计首推后至窗口末的首次支付标签。':mode==='recommendation'?'逐次推荐按消息时间排序；每次推荐先按推荐形式和品类分支，再按下一次推荐前首次出现的支付标签或系统流失标记分支，未见结果才进入下一次。标签时间不是实际付款时间；标记后可能仍有消息，此图在首次结果处停止。5 条支付标签早于可比较聊天的会话不按推荐后命中归类。拖动框或画布查看。':'当前视图的子节点互斥且合计父节点。每次客服动作后，按下一次动作前的可见事件区分回复、链接点击、回复且点击、未交互，并叠加系统流失标记，再进入下一次动作。流失是系统标记，不一定终止会话；动作路径最多展示前四次客服动作。框可拖动，位置在切换筛选前保留。';root.append(note);
}
function renderInteractionModes(){
  const root=$('#interactionModes');root.replaceChildren();
  const names=['回复后24小时内有客服非推销文字','回复后24小时内未见客服非推销文字','推荐后未见真实用户回复','未观察到推荐推送','支付标签早于可比较聊天'];
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>会话模式</th><th>会话数（占当前范围）</th><th>雷达点击</th><th>流失标记</th><th>支付标签命中</th></tr></thead>';
  const body=document.createElement('tbody');
  for(const name of names){
    const rows=cohort.filter(r=>r.interactionMode===name),clicks=rows.filter(r=>r.radarClicks>0),churn=rows.filter(r=>within(r.firstChurnDay)),paid=rows.filter(paidWithin);
    const tr=document.createElement('tr');
    const label=document.createElement('td');label.textContent=name;
    const count=document.createElement('td'),button=document.createElement('button');button.className='analysis-link';button.textContent=`${fmt(rows.length)} · ${pct(rows.length,cohort.length)}`;button.onclick=()=>drawer(name,rows,'互动模式按完整会话判定');count.append(button);
    const metric=(subset,title)=>{const td=document.createElement('td'),b=document.createElement('button');b.className='analysis-link';b.textContent=`${fmt(subset.length)} · ${pct(subset.length,rows.length)}`;b.onclick=()=>drawer(`${name} · ${title}`,subset,`占本组 ${pct(subset.length,rows.length)}`);td.append(b);return td};
    tr.append(label,count,metric(clicks,'雷达点击'),metric(churn,'系统流失标记'),metric(paid,'支付标签命中'));body.append(tr);
  }
  table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
  const note=document.createElement('p');note.className='note';note.textContent='支付会话只用首次支付标签时间之前的互动判定模式；未支付会话用全部可得记录。模式分组固定，流失与支付列遵循观察窗口。支付标签命中是关联结果，不代表客服回复造成支付。';root.append(note);
}
function renderAfterClick(){
  const root=$('#afterClick');root.replaceChildren();const clicked=cohort.filter(r=>r.radarClicks>0);
  const intro=document.createElement('p');intro.className='note';intro.textContent=`有雷达点击记录 ${fmt(clicked.length)} 个会话，占当前范围 ${pct(clicked.length,cohort.length)}。下表的比例以该组会话数为分母。`;root.append(intro);
  const bins=[['点击后 0 次',n=>n===0],['点击后 1 次',n=>n===1],['点击后 2–3 次',n=>n>=2&&n<=3],['点击后 4–6 次',n=>n>=4&&n<=6],['点击后 7 次及以上',n=>n>=7]];
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>后续推荐推送</th><th>会话数（占点击组）</th><th>流失标记</th><th>支付标签命中</th></tr></thead>';
  const body=document.createElement('tbody');
  for(const [name,test] of bins){const rows=clicked.filter(r=>test(r.pushAfterClick)),churn=rows.filter(r=>within(r.firstChurnDay)),paid=rows.filter(paidWithin);const tr=document.createElement('tr');
    const label=document.createElement('td');label.textContent=name;
    const cell=(subset,base,title)=>{const td=document.createElement('td'),b=document.createElement('button');b.className='analysis-link';b.textContent=`${fmt(subset.length)} · ${pct(subset.length,base)}`;b.onclick=()=>drawer(`${name} · ${title}`,subset,`占本组 ${pct(subset.length,rows.length)}`);td.append(b);return td};
    tr.append(label,cell(rows,clicked.length,'全部会话'),cell(churn,rows.length,'系统流失标记'),cell(paid,rows.length,'支付标签命中'));body.append(tr)}
  table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
  const note=document.createElement('p');note.className='note';note.textContent='只统计有日志的雷达点击；已支付会话只计支付标签之前的点击和后续推送，其他会话计完整记录。流失与支付列遵循观察窗口；两者不是互斥状态。';root.append(note);
}
function metricTable(rootId,headers,groups){
  const root=$(rootId);root.replaceChildren();const wrap=document.createElement('div');wrap.className='table-wrap';
  const table=document.createElement('table');const head=document.createElement('thead');const hrow=document.createElement('tr');headers.forEach(h=>{const th=document.createElement('th');th.textContent=h;hrow.append(th)});head.append(hrow);table.append(head);
  const body=document.createElement('tbody');for(const [label,rows,base] of groups){const tr=document.createElement('tr'),name=document.createElement('td');name.textContent=label;tr.append(name);
    const cells=[[rows,base,'会话'],[rows.filter(paidWithin),rows.length,'支付标签'],[rows.filter(r=>within(r.firstChurnDay)),rows.length,'系统流失标记']];
    for(const [subset,den,title] of cells){const td=document.createElement('td'),button=document.createElement('button');button.className='analysis-link';button.textContent=`${fmt(subset.length)} · ${pct(subset.length,den)}`;button.onclick=()=>drawer(`${label} · ${title}`,subset,`占本组 ${pct(subset.length,rows.length)}`);td.append(button);tr.append(td)}body.append(tr)}
  table.append(body);wrap.append(table);root.append(wrap);
}
function renderActionAnalysis(){
  const root=$('#actionAnalysis');root.replaceChildren();if(!payload.actionNames){root.textContent='动作标注尚未生成。';return}
  const actor=$('#actionActor').value,outcome=$('#actionOutcome').value,sort=$('#actionSort').value,query=$('#actionSearch').value.trim().toLowerCase();
  const hit=outcome==='paid'?paidWithin:r=>within(r.firstChurnDay);
  let data=Object.entries(payload.actionNames).filter(([code,name])=>(actor==='all'||code.startsWith(actor))&&(`${code} ${name}`.toLowerCase().includes(query))).map(([code,name])=>{
    const yes=cohort.filter(r=>(r.actions?.[code]||0)>0),no=cohort.filter(r=>(r.actions?.[code]||0)===0),hits=yes.filter(hit),other=no.filter(hit);
    return {code,name,yes,no,hits,other,coefficient:phi(hits.length,yes.length-hits.length,other.length,no.length-other.length)};
  });
  data.sort((a,b)=>sort==='phi'?Math.abs(b.coefficient)-Math.abs(a.coefficient):sort==='code'?a.code.localeCompare(b.code):b.yes.length-a.yes.length);
  const bars=document.createElement('div');bars.className='association-bars';
  for(const item of [...data].sort((a,b)=>Math.abs(b.coefficient)-Math.abs(a.coefficient))){
    const button=document.createElement('button');button.className='association-bar';button.onclick=()=>drawer(`${item.code} ${item.name} · 有动作`,item.yes,`结果命中 ${fmt(item.hits.length)}/${fmt(item.yes.length)}；无动作组 ${fmt(item.other.length)}/${fmt(item.no.length)}`);
    const label=document.createElement('span');label.textContent=`${item.code} ${item.name}`;
    const axis=document.createElement('span');axis.className='association-axis';const fill=document.createElement('i');fill.className=item.coefficient>=0?'positive':'negative';fill.style.width=`${Math.abs(item.coefficient)*50}%`;axis.append(fill);
    const value=document.createElement('b');value.textContent=`${item.coefficient>=0?'+':''}${item.coefficient.toFixed(3)}`;button.append(label,axis,value);bars.append(button);
  }
  root.append(bars);const hint=document.createElement('p');hint.className='note';hint.textContent='红色正相关、绿色负相关；长度对应 φ 的绝对值。点击进度条查看会话 ID。';root.append(hint);
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>代码</th><th>动作名称</th><th>覆盖会话</th><th>有动作的结果率</th><th>无动作的结果率</th><th>φ</th></tr></thead>';
  const body=document.createElement('tbody');for(const item of data){const tr=document.createElement('tr');for(const value of [item.code,item.name]){const td=document.createElement('td');td.textContent=value;tr.append(td)}
    for(const [subset,den,title] of [[item.yes,cohort.length,'有动作'],[item.hits,item.yes.length,'有动作且命中结果'],[item.other,item.no.length,'无动作且命中结果']]){const td=document.createElement('td'),button=document.createElement('button');button.className='analysis-link';button.textContent=`${fmt(subset.length)} · ${pct(subset.length,den)}`;button.onclick=()=>drawer(`${item.code} ${item.name} · ${title}`,subset,`动作组 ${fmt(item.yes.length)} 个；无动作组 ${fmt(item.no.length)} 个`);td.append(button);tr.append(td)}
    const td=document.createElement('td');td.textContent=item.coefficient.toFixed(3);tr.append(td);body.append(tr)}table.append(body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);root.append(wrap);
}
function renderActionPaths(){
  if(document.body.classList.contains('correlation-page'))return renderActionPathCorrelation();
  const root=$('#actionPaths');root.replaceChildren();const kind=$('#pathKind').value,query=$('#pathSearch').value.trim().toLowerCase(),groups=new Map();
  for(const row of cohort){const sequence=row.firstFourActions||[];const keys=kind==='four'?[sequence.length?sequence.join(' → '):'未见可标注聊天动作']:[...new Set(sequence.slice(1).map((code,i)=>`${sequence[i]} → ${code}`))];for(const key of keys){if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}}
  const entries=[...groups].filter(([key])=>key.toLowerCase().includes(query)).sort((a,b)=>b[1].length-a[1].length).slice(0,40);
  metricTable('#actionPaths',['动作路径','会话数（占当前范围）','支付标签命中率','系统流失标记率'],entries.map(([key,rows])=>[key,rows,cohort.length]));
  const note=document.createElement('p');note.className='note';note.textContent=kind==='pair'?'相邻动作对仅在前四步主动作中统计；同一会话可能出现多个动作对。':'显示人数最多的 40 条前四步路径。';root.append(note);
}
function renderActionFrequency(){
  const select=$('#frequencyCode');if(!select.options.length){for(const [code,name] of Object.entries(payload.actionNames||{})){const option=document.createElement('option');option.value=code;option.textContent=`${code} ${name}`;select.append(option)}select.value='A02'}
  const code=select.value,groups=[['0 次',r=>(r.first24Actions?.[code]||0)===0],['1 次',r=>(r.first24Actions?.[code]||0)===1],['2–3 次',r=>(r.first24Actions?.[code]||0)>=2&&(r.first24Actions?.[code]||0)<=3],['4 次及以上',r=>(r.first24Actions?.[code]||0)>=4]];
  metricTable('#actionFrequency',['首 24 小时次数','会话数（占当前范围）','支付标签命中率','系统流失标记率'],groups.map(([name,test])=>[name,cohort.filter(test),cohort.length]));
}
function renderLegacyExtras(){
  const paid=cohort.filter(paidWithin),lost=cohort.filter(r=>!paidWithin(r)&&within(r.firstChurnDay)),unknown=cohort.filter(r=>!paidWithin(r)&&!within(r.firstChurnDay));
  metricTable('#outcomeCoverage',['互斥结果','会话数（占当前范围）','已核实支付标签','系统流失标记'],[['已核实支付标签',paid,cohort.length],['出现系统流失标记且支付未确认',lost,cohort.length],['未见流失标记且支付未确认',unknown,cohort.length]]);
  const dimensions=[['推荐后有用户回复',r=>r.firstReplyDay!==null],['推荐后未见用户回复',r=>r.push>0&&r.firstReplyDay===null],['未观察到推荐',r=>r.push===0],['1 次推荐推送',r=>r.push===1],['2–3 次推荐推送',r=>r.push>=2&&r.push<=3],['4 次及以上推荐推送',r=>r.push>=4],['雷达点击',r=>r.radarClicks>0],['回复后 24 小时内有客服非推销文字',r=>r.interactionMode==='回复后24小时内有客服非推销文字']];
  metricTable('#groupCompare',['行为分组','会话数（占当前范围）','支付标签命中率','系统流失标记率'],dimensions.map(([name,test])=>[name,cohort.filter(test),cohort.length]));
  const bands=[['0 次',n=>n===0],['1 次',n=>n===1],['2–3 次',n=>n>=2&&n<=3],['4–6 次',n=>n>=4&&n<=6],['7–9 次',n=>n>=7&&n<=9],['10 次及以上',n=>n>=10]];
  metricTable('#touchFrequency',['课程推荐＋雷达卡片','会话数（占当前范围）','支付标签命中率','系统流失标记率'],bands.map(([name,test])=>[name,cohort.filter(r=>test(r.push)),cohort.length]));
  const root=$('#survivalAnalysis');root.replaceChildren();const obs=cohort.map(r=>({day:within(r.firstChurnDay)?r.firstChurnDay:r.lastObservedDay,event:within(r.firstChurnDay)})).filter(r=>r.day!==null&&r.day!==undefined&&r.day>=0).sort((a,b)=>a.day-b.day);
  if(!obs.length){root.textContent='当前范围缺少可比较的起止时间。'}else{
    let risk=obs.length,survival=1;const points=[[0,1]];for(let i=0;i<obs.length;){const day=obs[i].day;let events=0,censored=0;while(i<obs.length&&obs[i].day===day){if(obs[i].event)events++;else censored++;i++}if(events&&risk)survival*=1-events/risk;points.push([day,survival]);risk-=events+censored}
    const maxDay=Math.max(1,...points.map(p=>p[0]));const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 700 260');svg.classList.add('svg-chart');svg.setAttribute('role','img');svg.setAttribute('aria-label','未见系统流失标记概率阶梯曲线');
    const x=d=>45+610*d/maxDay,y=v=>215-175*v;let path=`M ${x(0)} ${y(1)}`;let last=1;for(const [day,value] of points.slice(1)){path+=` L ${x(day)} ${y(last)} L ${x(day)} ${y(value)}`;last=value}
    const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',path);line.setAttribute('fill','none');line.setAttribute('stroke','#12988e');line.setAttribute('stroke-width','3');svg.append(line);
    for(const day of [0,1,3,7,14,30]){if(day>maxDay)continue;const candidates=points.filter(p=>p[0]<=day);const value=candidates.length?candidates.at(-1)[1]:1;const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',String(x(day)));dot.setAttribute('cy',String(y(value)));dot.setAttribute('r','5');dot.setAttribute('fill','#12988e');dot.style.cursor='pointer';dot.onclick=()=>drawer(`${day} 天内尚未出现系统流失标记`,cohort.filter(r=>r.firstChurnDay===null||r.firstChurnDay>day));svg.append(dot);const text=document.createElementNS(svg.namespaceURI,'text');text.setAttribute('x',String(x(day)));text.setAttribute('y','240');text.setAttribute('text-anchor','middle');text.textContent=`${day}天`;svg.append(text)}root.append(svg);
    const p=document.createElement('p');p.className='note';p.textContent=`可计算 ${fmt(obs.length)} 个会话；曲线末端 ${pct(Math.round(survival*1000),1000)}。点击时间点查看截至该日未见流失标记的会话 ID。`;root.append(p)
  }
  $('#modelReadiness').textContent='当前支付数据仅有已核实的正向标签；未命中支付标签不能作为已核实的未支付样本。缺少统一观察期的负样本，因此不展示决策树或逻辑回归预测结果。';
}
function renderRows(){
  const term=$('#search').value.trim(),filter=$('#journeyFilter').value;
  const tests={all:r=>true,paid:r=>r.paid,churn:r=>r.churn,unknown:r=>!r.churn&&!r.paid,reply:r=>r.firstReplyDay!==null,noReply:r=>r.push>0&&r.firstReplyDay===null,radar:r=>r.radar>0,click:r=>r.radarClicks>0,missing:r=>r.messages===0};
  const rows=cohort.filter(r=>(!term||r.id.includes(term))&&tests[filter](r));
  $('#resultCount').textContent=`${fmt(rows.length)} 条匹配；表格显示前 300 条`;
  $('#rows').innerHTML=rows.slice(0,300).map(r=>`<tr><td><button data-id="${r.id}">${r.id}</button></td><td>${r.month}</td><td>${r.push}</td><td>${r.radar}</td><td>${r.reply}</td><td>${r.churn?'有':'未见'}</td><td>${r.paid?'已命中':'未命中／未确认'}</td></tr>`).join('');
  $('#rows').querySelectorAll('[data-id]').forEach(button=>button.onclick=()=>showSession(all.find(r=>r.id===button.dataset.id)));
}
function update(){
  const month=$('#month').value;windowDays=$('#days').value==='all'?Infinity:Number($('#days').value);
  const category=$('#correlationCategory').value;
  cohort=all.filter(r=>(month==='all'||r.month===month)&&(!document.body.classList.contains('correlation-page')||category==='all'||r.category.includes(category)));
  $('#scope').textContent=month==='all'?`10 月＋11 月总分母 ${fmt(cohort.length)} 条 · ${windowDays===Infinity?'全程':windowDays+' 天内'}`:`${month.slice(5)} 月分母 ${fmt(cohort.length)} 条（占全量 ${pct(cohort.length,all.length)}）· ${windowDays===Infinity?'全程':windowDays+' 天内'}`;
  if($('#indicatorTitle')){
    $('#indicatorTitle').textContent=`原看板核心指标 · 当前范围 ${fmt(cohort.length)} 条口径`;
    renderKpis();renderLegacyIndicators();renderDayAnalysis();renderMonthly();renderOverviewVisualPair();renderFrequencyAnalysis();renderStages();renderStrategyFrontier();renderScanFunnel();renderCumulative();renderCategories();renderSegments();
  }else if($('#categoryPanel')){
    renderDetailedCategories();renderPromotionScenes();renderFlowPreview();renderInteractionModes();renderAfterClick();renderActionFrequency();renderLegacyExtras();renderRows();
  }else{
    renderAssociations();renderCombinations();renderPaths();renderActionAnalysis();renderActionPaths();
  }
}
for(const [id,handler] of Object.entries({month:update,days:update,correlationCategory:update,flowMode:renderFlowPreview,journeyFilter:renderRows,actionActor:renderActionAnalysis,actionOutcome:renderActionAnalysis,actionSort:renderActionAnalysis,comboSize:renderCombinations,pathKind:renderActionPaths,frequencyCode:renderActionFrequency,frequencyCategory:renderFrequencyAnalysis,frequencyMetric:renderFrequencyAnalysis,frequencyDays:renderFrequencyAnalysis})){
  $('#'+id)?.addEventListener('change',handler);
}
for(const [id,handler] of Object.entries({search:renderRows,actionSearch:renderActionAnalysis,pathSearch:renderActionPaths})){
  $('#'+id)?.addEventListener('input',handler);
}
$('#actionOutcome')?.addEventListener('change',()=>{renderActionCombinationCorrelation();renderActionPathCorrelation()});
update();
