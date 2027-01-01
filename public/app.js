'use strict';
const URL_='https://ejmznzctwovoiopgqitd.supabase.co',KEY='sb_publishable_zOoPFq_xXpb8UcHhCQ6OwQ_ZjAgmaxR';
const db=location.protocol!=='file:'&&window.supabase?supabase.createClient(URL_,KEY,{auth:{flowType:'pkce',storageKey:'gd-discord-'+new URL(URL_).hostname}}):null;
const PACKS=[['easy','Easy Demon','#0a9dff'],['medium','Medium Demon','#c22bff'],['hard','Hard Demon','#ff2d9a'],['insane','Insane Demon','#ff6a00'],['extreme','Extreme Demon','#ff1430']];
let sel=2;
const PRICE=250,WAITS={easy:60,medium:180,hard:300,insane:480,extreme:600};
const lastKey=k=>'pack-at-'+(user||'guest')+'-'+k;
const wait=(k=PACKS[sel][0])=>{let t=0;try{t=+localStorage.getItem(lastKey(k))||0}catch{}return Math.max(0,Math.ceil((t+WAITS[k]*1000-Date.now())/1000),user?PRICE-coins():0)};
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
let RULES,CARDS,me,user=null,role=null,unread=false,chatTimer;
const $=s=>document.querySelector(s);
function h(tag,attrs,...kids){
  const [t,...cls]=tag.split('.');const e=document.createElement(t||'div');
  if(cls.length)e.className=cls.join(' ');
  for(const k in attrs||{}){const v=attrs[k];if(k.startsWith('on'))e[k]=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}
  e.append(...kids.flat(Infinity).filter(x=>x!=null&&x!==false));return e;
}
const btn=(label,fn,cls='')=>h('button'+cls,{type:'button',onclick:fn},label);
const num=n=>Math.floor(Number(n)).toLocaleString('en-US');
const sfx=n=>{new Audio('f/'+n+'.mp3').play().catch(()=>{})};
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,3500)}
const ERR={CLAN_FULL:'That clan is full.',CLAN_CLOSED:'That clan is closed.',NEED_POINTS_GRAD:'Not enough points yet.',NEED_POINTS:'You need 50 points.',BAD_NAME:'Pick a free name, 2 to 12 letters.',NO_PLAYER:'No player has that ID.',INSUFFICIENT_FUNDS:'Not enough coins yet.',UNAVAILABLE_CARD:'You no longer have that card.',UNAVAILABLE_ROOM:'That trade is gone.',EXPIRED:'That offer expired.',STALE_REVISION:'The offer changed, check it again.',ROOM_BUSY:'One of you already has an open trade.',BLOCKED:'You can\'t contact this player.',BANNED:'This account is banned.',TRADING_PAUSED:'Trading is paused.',MAINTENANCE:'Server is updating, try again soon.',PGRST202:'The server doesn\'t support this yet.'};
const fail=e=>toast(ERR[e.code==='PGRST202'?e.code:e.message]||'That didn\'t work. Try again.');
const safe=fn=>async(...a)=>{try{await fn(...a)}catch(e){fail(e)}};

async function rpc(name,args){const {data,error}=await db.rpc('gd_'+name,args);if(error)throw error;return data}
const social=(operation,player=null,body=null)=>rpc('social',{operation,player,body});
function loadCatalog(c){
  RULES={...window.CAT.rules,...c.rules};CARDS=new Map(c.cards.map(x=>[x.id,x]));
  for(const [key,label] of PACKS){
    const pool=window.DEMONS[key]||[];
    pool.forEach(([id,name,by,tier],n)=>{
      const f=n/pool.length,r=f<.003?6:f<.012?5:f<.04?4:f<.11?3:f<.25?2:f<.5?1:0;
      if(!CARDS.has(id))CARDS.set(id,{id,name,by,tier,pack:key,label,r,value:[20,60,180,600,2500,10000,50000][r]});
    });
  }
}
async function refresh(){
  const s=await rpc('state');
  if(!me)loadCatalog(window.CAT);
  me=s;
}
let busy=false;
async function act(op,payload){
  if(busy)return;busy=true;
  try{
    const args={op,payload,request_id:crypto.randomUUID()};
    let res;try{res=await rpc('action',args)}catch(e){if(e.code)throw e;res=await rpc('action',args)}
    await refresh();if(res&&res.issue)fail({message:res.issue});return res||{};
  }finally{busy=false;header()}
}

const save=()=>{try{localStorage.setItem('gacha-local',JSON.stringify(me))}catch{}};
function localState(){
  let s;try{s=JSON.parse(localStorage.getItem('gacha-local'))}catch{}
  return s||{coins:2000,incomeAt:Date.now(),inventory:[],opened:0,profile:{name:'Guest',bio:'',pins:[]},rooms:[]};
}
const coins=()=>Number(me.coins)+Math.max(0,Math.floor((Date.now()-me.incomeAt)/1000));
function spend(delta){me.coins=coins()+delta;me.incomeAt=Date.now()}
const roll=(list,total=1e4)=>{let n=Math.random()*total;return list.find(x=>(n-=x[2])<0)?.[0]||''};

function card(id,key='|'){
  const c=CARDS.get(id);if(!c)return null;
  const [m,t]=(key||'|').split('|');
  const mu=[...RULES.mutations,...(RULES.retiredMutations||[])].find(x=>x[0]===m),ed=RULES.editions.find(x=>x[0]===t);
  return {...c,key,m,t,value:Math.round(c.value/5*(mu?1+(mu[3]-1)/10:1)*(ed?1+(ed[3]-1)/10:1)),tag:[ed?.[1],mu?.[1]].filter(Boolean).join(', ')};
}
let credits={};try{credits=JSON.parse(localStorage.getItem('gd-credits'))||{}}catch{}
const who=u=>u?.global_name||u?.username||'';
const queue=[];let loading=0;
function pump(){
  while(loading<3&&queue.length){
    const [c,done]=queue.shift();
    if(credits[c.id]){done(credits[c.id]);continue}
    loading++;
    fetch('https://api.aredl.net/v2/api/'+(c.plat?'arepl':'aredl')+'/levels/'+encodeURIComponent(c.uuid||c.id),{signal:AbortSignal.timeout(6000)})
      .then(r=>r.ok?r.json():Promise.reject())
      .then(d=>{
        const v=d.verifications?.[0];
        const got=[who(d.publisher),who(v?.submitted_by)||who(v?.player)||who(d.verifier)];
        credits[c.id]=got;try{localStorage.setItem('gd-credits',JSON.stringify(credits))}catch{}
        done(got);
      }).catch(()=>{}).finally(()=>{loading--;pump()});
  }
}
const waiting=new WeakMap();
const seen=new IntersectionObserver(list=>{for(const e of list)if(e.isIntersecting){seen.unobserve(e.target);queue.push(waiting.get(e.target));pump()}});
function cardEl(c,qty,onclick){
  const src='https://levelthumbs.prevter.me/thumbnail/'+c.id;
  const art=h('img.art.full',{alt:'',loading:'lazy',draggable:'false',src});
  art.onerror=()=>{
    art.onerror=()=>art.remove();
    if(c.yt){art.classList.add('yt');art.src='https://i.ytimg.com/vi/'+c.yt+'/hqdefault.jpg'}else art.onerror();
  };
  if(c.t==='pixel')art.onload=()=>{
    const cv=h('canvas.'+art.className.trim().split(' ').join('.'),{width:64,height:Math.round(64*art.naturalHeight/art.naturalWidth)||36});
    cv.getContext('2d').drawImage(art,0,0,cv.width,cv.height);art.replaceWith(cv);
  };
  const sig=c.t==='signed'&&h('span.sig',0,c.by||c.name),made=h('b',0),checked=h('b',0),creator=h('span.by',{hidden:true},'Created by ',made),verifier=h('span.by',{hidden:true},'Verified by ',checked);
  const credit=([by,ver]=[])=>{
    const name=c.by||by;made.textContent=name||'';creator.hidden=!name;
    checked.textContent=ver||'';verifier.hidden=!ver;
    if(sig&&name)sig.textContent=name;
  };
  credit(credits[c.id]);
  const el=h(`div.card.r${c.r}${c.m?'.mut.m-'+c.m:''}${c.t?'.t-'+c.t:''}`,{onclick},
    h('.front',0,h('.pic',0,art,/pixel/i.test(c.tag)&&pixels(art),/glitch/i.test(c.tag)&&glitch(art)),h('.fx'),c.r>=3&&h('.aura'),sig,
    h('.plate',0,
      h('span.head',0,h('span.nm',0,c.name),h('img.demon',{alt:'',src:!c.pack||c.pack==='extreme'?'f/demon.png':'f/demon-'+c.pack+'.png'})),
      creator,verifier,c.tag&&h('em',0,c.tag),
      h('span.mid',0,qty>1&&h('span.qty',0,'x'+qty)),
      h('span.ft',0,h('i',0,RULES.names[c.r]),h('b',0,c.pack?c.label:'#'+c.rank+(c.plat?' plat':''))))),
    h('.sleeve'));
  if(!c.pack&&!credits[c.id]){waiting.set(el,[c,credit]);seen.observe(el)}
  el.onpointerdown=el.onpointermove=e=>{
    if(e.pointerType==='touch'&&!el.closest('.stack,dialog'))return;
    const b=el.getBoundingClientRect(),clamp=v=>Math.min(1,Math.max(0,v)),x=clamp((e.clientX-b.left)/b.width),y=clamp((e.clientY-b.top)/b.height);
    el.style.setProperty('--rx',(.5-y)*14+'deg');el.style.setProperty('--ry',(x-.5)*14+'deg');
    el.style.setProperty('--px',x*100+'%');el.style.setProperty('--py',y*100+'%');el.style.setProperty('--foil',(x*.65+y*.35)*130-15+'%');
  };
  el.onpointerleave=el.onpointercancel=()=>{el.removeAttribute('style')};
  return el;
}
const order=(a,b)=>b.r-a.r||!!a.plat-!!b.plat||(a.rank||0)-(b.rank||0)||(b.tier||0)-(a.tier||0)||a.name.localeCompare(b.name);
const owned=inv=>inv.map(i=>({...i,c:card(i.id,i.key)})).filter(i=>i.c&&i.n>0).sort((a,b)=>order(a.c,b.c));

let opening=false;
let event={mult:1,ends:0};
const boost=()=>Date.now()<event.ends?event.mult:1;
function showLuck(){
  let el=$('#luck');if(!el){el=h('div',{id:'luck'});$('#main').before(el)}
  const t=Math.ceil((event.ends-Date.now())/1000),two=n=>String(n).padStart(2,'0');
  el.hidden=!(t>0);
  if(t>0)el.textContent='Luck x'+event.mult+' for '+(t>=3600?(t/3600|0)+':'+two((t/60|0)%60):(t/60|0))+':'+two(t%60);
}
async function getLuck(){
  try{const r=await rpc('luck');event={mult:+r.mult||1,ends:Date.now()+(+r.left||0)*1000};showLuck()}catch{}
}
async function open(){
  const pk=PACKS[sel][0];
  if(opening||wait())return;opening=true;
  try{
  let items;
  if(user){const r=await act('open',{pack:pk});if(!r)return;items=r.items}
  else{
    me.opened++;items=[];
    const owns=new Set(me.inventory.map(v=>v.id)),all=[...CARDS.values()].filter(c=>(c.pack||'extreme')===pk);
    for(let i=0;i<5;i++){
      const luck=(i===4?1.2:1)*boost(),rest=RULES.odds.slice(1).reduce((t,v)=>t+v,0),up=Math.min(luck,1e4/rest),odds=RULES.odds.map((o,k)=>k?o*up:1e4-rest*up);
      let x=Math.random()*1e4,r=0;while((x-=odds[r])>=0)r++;
      const left=all.filter(c=>!items.some(v=>v.id===c.id));
      while(r>0&&!left.some(c=>c.r===r))r--;
      let pool=left.filter(c=>c.r===r);if(!pool.length)pool=left;
      const fresh=pool.filter(c=>!owns.has(c.id));if(fresh.length)pool=fresh;
      const id=pool[Math.random()*pool.length|0].id,key=roll(RULES.mutations,1e4/luck)+'|'+roll(RULES.editions,1e4/luck);
      const have=me.inventory.find(v=>v.id===id&&v.key===key);
      if(have)have.n++;else me.inventory.push({id,key,n:1});
      items.push({id,key});
    }
    save();
  }
  try{localStorage.setItem(lastKey(pk),Date.now())}catch{}
  tick();if(user)postPulls(items);reveal(items.map(i=>card(i.id,i.key)).filter(Boolean));
  }finally{opening=false}
}
function reveal(cards){
  cards.sort((a,b)=>order(b,a));
  const box=$('#reveal');let top=0;
  const close=()=>{box.hidden=true;render()};
  const summary=()=>{delete box.dataset.r;box.replaceChildren(h('.grid',0,cards.slice().sort(order).map(c=>cardEl(c,1,()=>view(c)))),btn('Done',close,'.go'))};
  const glow=()=>box.dataset.r=cards[top].r;glow();
  const count=h('.dim'),next=()=>{
    if(top>=cards.length-1)return summary();
    els[top++].classList.add('gone');glow();sfx(cards[top].r>2?'rare':'deal');count.textContent=top+1+' / '+cards.length;
  };
  const els=cards.map(c=>cardEl(c,1,next));
  count.textContent='1 / '+cards.length;
  const stack=h('.stack',0,els.slice().reverse());swipe(stack,next);
  box.replaceChildren(stack,count,btn('Skip',summary,'.sm'));
  box.hidden=false;sfx('tear');
}

function modal(...kids){
  const d=$('#dlg');clearInterval(chatTimer);
  d.replaceChildren(...kids.flat().filter(Boolean),h('.row',{style:'margin-top:14px;justify-content:flex-end'},btn('Close',()=>d.close(),'.sm')));
  if(!d.open)d.showModal();
}
function view(c){
  const have=me.inventory.find(i=>i.id===c.id&&i.key===c.key),pins=me.profile.pins||[],pinned=pins.includes(c.id);
  modal(cardEl(c,1),h('p.dim',{style:'text-align:center'},`${have?have.n:0} owned. Worth ${num(c.value)}`),
    have&&h('.row',{style:'justify-content:center;margin-top:10px'},
      btn(pinned?'Unpin':'Pin to profile',safe(async()=>{
        if(!pinned&&pins.length>=5)return toast('You can pin 5 cards.');
        const profile={...me.profile,pins:pinned?pins.filter(x=>x!==c.id):[...pins,c.id]};
        if(user){if(!await act('profile',profile))return}else{me.profile=profile;save()}
        view(c);render();
      }))),
    h('.row',{style:'justify-content:center;margin-top:8px'},wishBtn(c)));
}
function pick(title,inv,done){
  const list=h('.grid'),q=h('input',{placeholder:'Search',oninput:()=>fill()});
  const fill=()=>list.replaceChildren(...owned(inv).filter(i=>i.c.name.toLowerCase().includes(q.value.toLowerCase())).slice(0,60).map(i=>cardEl(i.c,i.n,()=>done(i))));
  fill();modal(h('h2',0,title),q,h('h3'),list);
}
async function offer(id){
  const p=await rpc('partner',{player:id}),give=[],get=[];
  const draw=()=>{
    const side=(label,list,inv)=>h('.tradeside',0,h('h3',0,label+' ('+list.length+'/3)'),h('.tradecards',0,
      list.map((x,i)=>h('.slot',0,cardEl(card(x.id,x.key),1,()=>{}),h('button.unpin',{type:'button',title:'Remove',onclick:()=>{list.splice(i,1);draw()}},'×'),worthTag(card(x.id,x.key)))),
      list.length<3&&h('button.addslot',{type:'button',onclick:()=>pick(label,inv.map(v=>({...v,n:v.n-list.filter(x=>x.id===v.id&&x.key===v.key).length})),v=>{list.push({id:v.id,key:v.key,n:1});draw()})},'+')),list.length>1&&h('div.sum',0,'Total value: '+total(list)));
    const stack=l=>Object.values(l.reduce((o,x)=>{const k=x.id+x.key;o[k]?o[k].n++:o[k]={...x};return o},{}));
    modal(h('h2',0,'Trade with '+p.profile.name),side('You give',give,me.inventory),side('You get',get,p.inventory),h('h3'),
      h('button.go',{disabled:!give.length||!get.length,onclick:safe(async()=>{
        if(await act('send',{player:p.id,give:stack(give),get:stack(get)})){$('#dlg').close();toast('Offer sent');location.hash='trades';render()}
      })},'Send offer'));
  };
  draw();
}
let openChat=null;
const chat=safe(async(id,name)=>{
  clearInterval(chatTimer);openChat=id;
  const log=h('.chat.bubbles'),input=h('input.grow',{maxlength:500,placeholder:'Write a message and press Enter'});
  let last='';
  const show=list=>{const t=JSON.stringify(list);if(t===last)return;last=t;log.replaceChildren(...list.map(m=>h('p'+(m.mine?'.mine':''),0,m.body)),!list.length?h('p.dim',0,'Say hi!'):'');log.scrollTop=log.scrollHeight};
  const send=async()=>{const t=input.value.trim();if(!t)return;input.value='';const temp=h('p.mine.sending',0,t);log.append(temp);log.scrollTop=log.scrollHeight;
    try{last='';show(await social('send',id,t))}catch(e){temp.remove();input.value=t;fail(e)}};
  input.onkeydown=e=>{if(e.key==='Enter')send()};
  modal(h('.row.chathead',0,h('h2.grow',0,name),
    btn('Profile',()=>{$('#dlg').close();location.hash='player/'+id},'.sm'),btn('Trade',safe(()=>offer(id)),'.sm')),log,h('.row',0,input,btn('Send',send,'.go')));
  input.focus();
  show(await social('thread',id));
  chatTimer=setInterval(async()=>{if(!$('#dlg').open||!log.isConnected){openChat=null;return clearInterval(chatTimer)}try{show(await social('thread',id))}catch{}},3000);
});
const seenNote=new Set();
function note(key,title,text,go){
  if(seenNote.has(key))return;seenNote.add(key);
  let box=$('#notes');if(!box){box=h('div',{id:'notes'});document.body.append(box)}
  const el=h('button.note',{type:'button',onclick:()=>{el.remove();go()}},h('b',0,title),h('span',0,text));
  box.append(el);while(box.children.length>3)box.firstChild.remove();
  setTimeout(()=>el.remove(),12000);
}
const total=l=>num(l.reduce((t,x)=>t+(card(x.id,x.key)?.value||0)*(x.n||1),0));
const worthTag=(c,n=1)=>h('div.worth',0,num(c.value*n));
const isOpen=r=>['sent','invited','negotiating','confirming'].includes(r.status)&&r.expires>Date.now();
async function notify(){
  if(!user)return;
  try{
    const l=await social('inbox');
    for(const m of l)if(m.unread&&String(m.id)!==String(openChat))note('m'+m.id+m.body,'Message from '+m.name,m.body,()=>chat(m.id,m.name));
    const u=l.some(m=>m.unread);if(u!==unread){unread=u;header()}
    await refresh();
    const waiting=me.rooms.filter(r=>isOpen(r)&&!r.sender);
    document.body.classList.toggle('newtrade',waiting.length>0);
    for(const r of waiting)note('t'+r.id+r.rev,'Trade offer from '+r.name,'Click to view it',()=>{$('#dlg').close();if(location.hash==='#trades')render();else location.hash='trades'});
  }catch{}
}
function give(p){
  const amount=h('input',{type:'number',min:1,placeholder:'Coins'}),search=h('input',{placeholder:'Level name'}),
    res=h('select'),mu=h('select'),ed=h('select');
  const opts=(s,l)=>s.append(h('option',{value:''},'Normal'),...l.map(x=>h('option',{value:x[0]},x[1])));
  opts(mu,RULES.mutations);opts(ed,RULES.editions);
  search.oninput=()=>res.replaceChildren(...[...CARDS.values()].filter(c=>c.name.toLowerCase().includes(search.value.toLowerCase())).slice(0,25).map(c=>h('option',{value:c.id},c.name)));
  search.oninput();
  modal(h('h2',0,'Give to '+p.name),
    h('.row',0,amount,btn('Give coins',safe(async()=>{if(!(+amount.value>0))return;if(await act('gift',{player:p.id,coins:String(Math.floor(+amount.value))}))toast('Sent')}),'.go')),
    h('h3',0,'Card'),h('.row',0,search,res,mu,ed,btn('Give card',safe(async()=>{if(!res.value)return;if(await act('giftcard',{player:p.id,id:res.value,key:mu.value+'|'+ed.value}))toast('Sent')}),'.go')));
}

const panel=(title,...kids)=>h('.panel',0,title&&h('h2',0,title),...kids);
const folds={};
const fold=(k,title,...kids)=>h('details.panel',{open:!!folds[k],ontoggle:e=>folds[k]=e.target.open},h('summary',0,title),...kids);
const needLogin=t=>panel(t,h('p.dim',0,'Sign in with Discord to use this.'),h('h3'),btn('Sign in',signIn,'.go'));
function signIn(){
  if(!db)return toast('Sign in works once the site is hosted.');
  try{localStorage.removeItem('gd-offline')}catch{}
  db.auth.signInWithOAuth({provider:'custom:discord',options:{scopes:'identify',redirectTo:location.origin+location.pathname}});
}
function glitch(art){
  const make=()=>document.createElement('canvas'),cv=make(),g=cv.getContext('2d'),split=make(),tint=make();
  let frames=0,missing=0;
  const rand=(a,b)=>a+Math.random()*(b-a);
  const build=()=>{
    const w=cv.width=split.width=tint.width=art.naturalWidth,ht=cv.height=split.height=tint.height=art.naturalHeight;
    const s=split.getContext('2d'),t=tint.getContext('2d'),shift=w*rand(.004,.014);
    [['#f00',-shift],['#0f0',0],['#00f',shift]].forEach(([color,dx])=>{
      t.globalCompositeOperation='source-over';t.drawImage(art,0,0);
      t.globalCompositeOperation='multiply';t.fillStyle=color;t.fillRect(0,0,w,ht);
      s.globalCompositeOperation=dx<0?'source-over':'lighter';s.drawImage(tint,dx,0);
    });
  };
  const step=()=>{
    if(!cv.isConnected){if(++missing<4)setTimeout(step,1000);return}
    missing=0;const card=cv.closest('.card');
    if(!art.naturalWidth||matchMedia('(prefers-reduced-motion:reduce)').matches)return setTimeout(step,1000);
    if(!frames){build();frames=Math.round(rand(4,8))}
    const w=cv.width,ht=cv.height;
    g.clearRect(0,0,w,ht);g.drawImage(split,0,0);
    for(let i=rand(2,6)|0;i>0;i--){
      const y=rand(0,ht*.9),sh=rand(ht*.008,ht*.11),dx=rand(-.07,.07)*w;
      g.drawImage(split,0,y,w,sh,dx,y,w,sh);
    }
    const last=!--frames;
    if(last)g.clearRect(0,0,w,ht);
    card.classList.toggle('hit',!last);
    setTimeout(step,last?rand(1800,4500):rand(45,90));
  };
  art.addEventListener('load',()=>cv.className='gl '+art.className);
  cv.className='gl '+art.className;
  setTimeout(step,rand(300,1500));
  return cv;
}
function pixels(art){
  const cv=document.createElement('canvas');cv.width=44;cv.height=25;
  const draw=()=>{
    const w=art.naturalWidth,hi=art.naturalHeight;if(!w)return;
    cv.className='px '+art.className;cv.height=Math.max(1,Math.round(44*hi/w));
    cv.getContext('2d').drawImage(art,0,0,cv.width,cv.height);
  };
  art.addEventListener('load',draw);if(art.complete)draw();
  return cv;
}
const ava=p=>/^https:\/\/cdn\.discordapp\.com\//.test(p.avatar)?h('img.ava',{src:p.avatar,alt:''}):h('.ava',{style:'background:#9d9ca5'},(p.name||'?')[0].toUpperCase());
const GRADS=Object.fromEntries('Fire:f33,fc0|Ocean:08f,6fd|Toxic:3f1,df0|Sunset:f29,f90|Galaxy:72f,0df|Gold:c91,fe9|Candy:f6c,7ef|Ice:9df,fff|Lava:c00,f70,fd0|Forest:175,8d5|Aurora:0fa,7af,c6f|Cotton Candy:fbe,bdf|Bubblegum:f5a,fac|Cherry:a02,f56|Rose:f47,fcd|Blood:600,f22|Crimson:d13,704|Ruby:f04,a0c|Peach:f96,fdb|Mango:fa0,f60|Lemon:fe0,ffa|Honey:e90,fd5|Amber:f80,fc3|Copper:a53,fa7|Bronze:853,da6|Silver:889,fff|Platinum:abc,eef|Diamond:aef,fff,cbf|Emerald:0a6,7fb|Jade:096,bfd|Mint:4ea,dfe|Lime:8f0,efa|Matrix:060,0f4|Swamp:563,ab4|Sky:4af,cef|Azure:06f,3cf|Sapphire:13a,48f|Deep Sea:036,0ac|Lagoon:0cc,7fa|Teal:077,3ee|Arctic:6cf,eff|Frost:bef,79c|Midnight:336,87d|Indigo:429,86f|Violet:81f,d8f|Lavender:a8f,ecf|Grape:609,c4f|Amethyst:95c,ebf|Magenta:f0c,f8e|Neon:0ff,f0f|Cyber:fe0,0ff,f0c|Vaporwave:f7c,7df,b9f|Synthwave:f07,70f,0cf|Retro:f55,fb4,4cb|Arcade:f36,36f|Plasma:80f,f08,f80|Nebula:52a,d4a,fa8|Cosmos:448,a5f,fff|Supernova:fff,fd3,f36|Comet:5df,fff,97f|Solar:f50,fd0,fff|Lunar:778,dde|Eclipse:636,f80|Storm:567,bcf|Thunder:54a,ff3|Smoke:555,bbb|Shadow:666,a7c|Ghost:ccd,fff,99a|Obsidian:778,324|Volcano:833,f41|Phoenix:f21,f90,fe6|Dragon:b00,fa0,070|Poison:a0f,3f6|Radioactive:af0,ff0,3a0|Unicorn:fae,aef,dfa,fea|Pastel:fbb,feb,bfc,bdf|Mermaid:3cb,a7e|Peacock:07a,0c8,75c|Watermelon:f46,7c4|Strawberry:e24,f9a|Blueberry:35d,a9f|Kiwi:6b2,cf6|Tropical:f7a,fc4,3dc|Autumn:a30,e80,db3|Spring:f9c,9e7|Summer:fd3,3cf|Winter:8bf,fff,8ee|Coffee:853,ca8|Chocolate:953,d96|Vanilla:fec,fff|Mocha:a76,edc|Christmas:e22,2b4|Halloween:f70,93d|Valentine:f26,fbd|Easter:cbf,bfe,ffb|Fire and Ice:f30,fff,0bf|Easy Demon:09f,8df|Medium Demon:c2f,e9f|Hard Demon:f29,f8c|Insane Demon:f60,fb5|Extreme Demon:f13,f77|Monochrome:fff,666|Rainbow:f33,f93,ff3,3f3,3ff,56f,f3f|Beta:0fc,08f,a5f|Developer:0f8,fff,0f8,0a5'.split('|').map(x=>{const [n,c]=x.split(':'),l=c.split(',').map(y=>'#'+y);return [n.toLowerCase(),{n,css:'linear-gradient(90deg,'+[...l,l[0]]+')'}]}));
const gname=(g,text)=>GRADS[g]?h('span.grad',{style:'background-image:'+GRADS[g].css},text):h('span',0,text);
const nameEl=p=>h('span',0,p.clan&&h('span.clan',0,'['+p.clan+'] '),gname(p.grad,p.name),p.num===1&&h('span.tag',0,'OWNER'),p.rank&&h('span.tag.'+p.rank,0,p.rank.toUpperCase()));
// each level needs 25 more XP than the one before
const level=(xp=0)=>{let n=1,need=100;while(xp>=need){xp-=need;n++;need+=25}return {n,xp,need}};
const questText=q=>q.pack?'Open '+q.goal+' '+q.pack+' demon pack'+(q.goal>1?'s':''):'Pull '+q.goal+' cards that are '+RULES.names[q.minr]+' or better';

// online status: every open game pings the server, which says how long ago each player was last seen
const ONLINE_SECONDS=90;
const ago=s=>{const [n,unit]=s<3600?[Math.floor(s/60),'minute']:s<86400?[Math.floor(s/3600),'hour']:[Math.floor(s/86400),'day'];return n+' '+unit+(n===1?'':'s')+' ago'};
// style is 'short' (leaderboard: Online/Offline) or 'long' (profile: includes how long ago)
const statusEl=(id,style)=>user&&h('span.status',{'data-seen':String(id),'data-style':style,hidden:true});
async function showPresence(){
  const els=[...document.querySelectorAll('[data-seen]')];
  if(!user||!els.length)return;
  let rows;try{rows=await rpc('presence',{player_ids:[...new Set(els.map(e=>e.dataset.seen))]})}catch{return}
  if(!Array.isArray(rows))return;
  const seen=new Map(rows.map(r=>[String(r.player_id),Number(r.seconds_ago)]));
  for(const el of els){
    const s=seen.get(el.dataset.seen),on=s<ONLINE_SECONDS;
    el.textContent=on?'Online':el.dataset.style==='long'&&s!=null?'Last offline '+ago(s):'Offline';
    if(el.dataset.style==='long'&&!on&&s!=null)el.textContent+='.';
    el.classList.toggle('online',on);el.hidden=false;
  }
}
const heartbeat=async()=>{try{await rpc('ping')}catch{}await showPresence()};

// swipe left (1) or right (-1) with a finger; the tap that ends a swipe is ignored
function swipe(el,fn){
  let x,y,swiped=false;
  el.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;swiped=false});
  el.addEventListener('pointerup',e=>{
    const dx=e.clientX-x,dy=e.clientY-y;
    if(e.pointerType!=='mouse'&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){swiped=true;fn(dx<0?1:-1)}
  });
  el.addEventListener('click',e=>{if(swiped){swiped=false;e.stopPropagation();e.preventDefault()}},true);
}

// wishlist (null until loaded, or if the server isn't set up for it)
const WISH_MAX=12;
let wishes=null;
async function loadWishes(){
  if(!user){wishes=me.wishlist||[];return}
  try{const l=await rpc('wishlist',{player:String(me.id)});wishes=Array.isArray(l)?l:null}catch{wishes=null}
}
async function setWishes(list){
  if(user)await rpc('set_wishlist',{card_ids:list});else{me.wishlist=list;save()}
  wishes=list;
}
function wishBtn(c){
  if(!wishes)return null;
  const label=()=>wishes.includes(c.id)?'Remove from wishlist':'Add to wishlist';
  const b=btn(label(),safe(async()=>{
    const on=wishes.includes(c.id);
    if(!on&&wishes.length>=WISH_MAX)return toast('Your wishlist is full ('+WISH_MAX+' cards).');
    await setWishes(on?wishes.filter(x=>x!==c.id):[...wishes,c.id]);
    b.textContent=label();
    if(route()[0]==='player')render();
  }),'.sm');
  return b;
}
const preview=c=>modal(cardEl(c,1),h('.row',{style:'justify-content:center'},wishBtn(c)));
function pickWish(){
  const grid=h('.grid'),q=h('input',{placeholder:'Search all levels',oninput:()=>fill()});
  const fill=()=>{
    const text=q.value.trim().toLowerCase();
    grid.replaceChildren(...[...CARDS.values()].filter(c=>!wishes.includes(c.id)&&c.name.toLowerCase().includes(text)).sort(order).slice(0,30)
      .map(x=>cardEl(card(x.id),1,safe(async()=>{
        if(wishes.length>=WISH_MAX)return toast('Your wishlist is full ('+WISH_MAX+' cards).');
        await setWishes([...wishes,x.id]);$('#dlg').close();render();
      }))));
  };
  fill();modal(h('h2',0,'Add to wishlist'),q,h('h3'),grid);
}
async function wishPanel(mine,playerId){
  let list;
  if(mine){await loadWishes();list=wishes}
  else try{list=await rpc('wishlist',{player:String(playerId)})}catch{}
  if(!Array.isArray(list))return null;
  const have=new Set(me.inventory.filter(i=>i.n>0).map(i=>i.id));
  const slots=list.map(id=>card(id)).filter(Boolean).map(c=>h('.slot',0,cardEl(c,1,()=>preview(c)),
    mine&&h('button.unpin',{type:'button',title:'Remove from wishlist',onclick:safe(async()=>{await setWishes(wishes.filter(x=>x!==c.id));render()})},'×'),
    !mine&&have.has(c.id)&&h('.worth.yours',0,'You have this')));
  return panel('Wishlist',h('p.dim',0,mine?'Cards you want. Other players see this on your profile.':'Cards this player is looking for.'),
    h('.grid',0,slots,mine&&list.length<WISH_MAX&&h('button.addslot',{type:'button',title:'Add a card',onclick:pickWish},'+')),
    !mine&&!slots.length&&h('p.dim',0,'Nothing on it yet.'));
}

// collection progress: different levels owned out of each pack
function progressPanel(){
  const have=new Set(me.inventory.filter(i=>i.n>0).map(i=>i.id)),sum={};
  for(const c of CARDS.values()){const s=sum[c.pack||'extreme']||(sum[c.pack||'extreme']={got:0,all:0});s.all++;if(have.has(c.id))s.got++}
  return panel('Progress',h('.progress',0,PACKS.map(([key,label,color])=>{
    const s=sum[key]||{got:0,all:0},pct=s.all?s.got/s.all*100:0;
    return h('div',0,h('.row',0,h('b.grow',0,label),h('span.dim',0,num(s.got)+' / '+num(s.all)+' ('+(pct>0&&pct<1?'<1':Math.floor(pct))+'%)')),
      h('.bar',0,h('i',{style:'width:'+(s.got?Math.max(1,pct):0)+'%;background:'+color})));
  })));
}

// daily login streak, days roll over at midnight UTC
let streak=null,streakDay='';
const today=()=>new Date().toISOString().slice(0,10);
async function checkStreak(){
  const day=today();
  if(streakDay===day)return;
  if(user){
    try{const r=await rpc('streak');if(!r||!r.streak)return;streak=r}catch{return}
  }else{
    const old=me.streak||{};
    if(old.day!==day){
      const yesterday=new Date(Date.now()-864e5).toISOString().slice(0,10),n=old.day===yesterday?old.streak+1:1,reward=100*Math.min(n,7);
      me.streak={day,streak:n,best:Math.max(n,old.best||0)};spend(reward);save();
      toast('Day '+n+' streak: +'+reward+' coins');
    }
    streak=me.streak;
  }
  streakDay=day;showStreak();
}
function showStreak(){
  const el=$('#streak');if(!el)return;
  el.hidden=!streak;if(!streak)return;
  const n=streak.streak,lit=(n-1)%7+1;
  el.replaceChildren(h('.row',0,h('b.grow',0,'Daily streak: '+n+(n===1?' day':' days')),h('span.dim',0,'Best: '+streak.best)),
    h('.days',0,[1,2,3,4,5,6,7].map(d=>h('span'+(d<=lit?'.lit':''),0,d))),
    h('p.dim',0,user?'Come back tomorrow to keep it going.':'Come back tomorrow for more coins (up to 700 a day).'));
}

// live pull feed: the best rarities players are pulling
const FEED_MIN_RARITY=4;
let feed=null;
function drawFeed(){
  const el=$('#feed');if(!el)return;
  const rows=(feed||[]).map(p=>({...p,c:card(p.card_id,p.card_key)})).filter(p=>p.c&&p.c.r>=FEED_MIN_RARITY).slice(0,8);
  el.hidden=!feed;
  el.replaceChildren(h('h2',0,'Live pulls'),h('.list',0,rows.map(p=>h('div.pull',0,
    h('.grow',0,h('a',{href:'#player/'+p.player_id},h('b',0,p.name)),' pulled a ',h('span.rare.r'+p.c.r,0,RULES.names[p.c.r]),' ',
      h('button.link',{type:'button',onclick:()=>preview(p.c)},p.c.name)),
    h('span.dim',0,p.seconds_ago<60?'just now':ago(p.seconds_ago))))),
    ...(rows.length?[]:[h('p.dim',0,'No big pulls yet. Open a pack!')]));
}
async function loadFeed(){
  if(!user||!$('#feed'))return;
  try{const l=await rpc('feed');if(!Array.isArray(l))return;feed=l}catch{return}
  drawFeed();
}
async function postPulls(items){
  for(const i of items){
    const c=card(i.id,i.key);
    if(c&&c.r>=FEED_MIN_RARITY)try{await rpc('post_pull',{card_id:String(i.id),card_key:i.key||'|'})}catch{}
  }
  loadFeed();
}

const PAGES={
  quests:async()=>{
    if(!user)return needLogin('Quests');
    await refresh();
    return h('div',0,panel('Quests',h('p.dim',0,'You have '+me.points+' points. A finished quest is replaced right away. Spend points on name gradients on your profile.'),
      h('.list',0,me.quests.map(q=>h('div',0,h('.grow',0,h('b',0,questText(q)),h('.dim',0,q.done+' / '+q.goal)),h('b',0,'+'+q.diff))))));
  },
  clans:async()=>{
    if(!user)return needLogin('Clans');
    const l=await rpc('clan',{operation:'list'});await refresh();
    const extra=await rpc('clans',{op:'list'}).catch(()=>[]),info=c=>extra.find(x=>x.id===String(c.id))||{};
    const go=(operation,value)=>safe(async()=>{await rpc('clan',{operation,value});await refresh();render()}),mine=l.some(c=>c.mine),name=h('input.grow',{maxlength:12,placeholder:'Clan name'});
    const view=c=>safe(async()=>{
      const x=info(c),id=String(c.id),members=await rpc('clans',{op:'view',clan:id});
      const desc=h('input',{maxlength:120,value:x.description||''}),max=h('input',{type:'number',min:2,max:50,value:x.max||20}),open=h('input',{type:'checkbox',checked:!!x.open});
      modal(h('h2',0,c.name),x.description&&h('p.dim',0,x.description),h('p.dim',0,members.length+' / '+(x.max||20)+' members'),
        h('.list',0,members.map(m=>h('div',0,h('a.grow',{href:'#player/'+m.id,onclick:()=>$('#dlg').close()},m.name),m.leader&&h('span.tstate',0,'Leader'),
          x.manage&&!m.leader&&btn('Kick',safe(async()=>{await rpc('clans',{op:'kick',clan:id,payload:{num:m.num}});toast('Kicked');await view(c)();render()}),'.sm')))),
        x.manage&&h('.clanset',0,h('h3',0,'Clan settings'),h('label',0,'Description',desc),h('label',0,'Member limit (2 to 50)',max),h('label.check',0,open,'Anyone can join'),
          btn('Save settings',safe(async()=>{await rpc('clans',{op:'settings',clan:id,payload:{description:desc.value,max:+max.value,open:open.checked}});$('#dlg').close();toast('Saved');render()}),'.go')));
    });
    return panel('Clans',h('p.dim',0,'Each week the top 3 clans rank up and every member gets a random Transcendent card. You have '+me.points+' points.'),
      !mine&&h('.row',0,name,btn('Create (50 points)',()=>go('create',name.value)(),'.go')),
      l.map((c,i)=>{const x=info(c),full=x.max&&c.members>=x.max;return h('.trade'+(c.mine?'.incoming':''),0,h('.row',0,h('b',0,'#'+(i+1)),
        h('.grow',0,h('b',0,c.name),h('.dim',0,'Rank '+c.rank+', '+c.members+(x.max?' / '+x.max:'')+' members, '+c.points+' pts this week'),x.description&&h('.dim',0,x.description)),
        btn(x.manage?'View and settings':'View',view(c),'.sm'),
        c.mine?btn('Leave',go('leave'),'.sm'):!mine&&(full?h('span.tstate',0,'Full'):x.open===false?h('span.tstate',0,'Closed'):btn('Join',go('join',String(c.id)),'.sm.go'))))}));
  },
  home:()=>{
    const packs=PACKS.map(([key,label,color],i)=>{
      const face=h('img.face',{alt:'',src:key==='extreme'?'f/demon.png':'f/demon-'+key+'.png'});
      return h('div.pack',{style:'--p:'+color,onclick:()=>{if(i===sel)safe(open)();else{sel=i;place()}}},
        h('div',0,h('i'),face,h('b',0,label),h('small',0,'5 CARDS'),h('u',{'data-pack':key})));
    });
    const inside=h('.grid.inside'),title=h('h2');
    function place(){
      packs.forEach((p,i)=>{const d=(i-sel+7)%5-2;p.classList.toggle('on',!d);p.style.setProperty('--i',d);p.style.setProperty('--a',Math.abs(d))});
      const [key,label]=PACKS[sel];
      const all=[...CARDS.values()].filter(c=>(c.pack||'extreme')===key);title.textContent=num(all.length)+' levels in the '+label+' pack';
      inside.replaceChildren(...all.sort(order).slice(0,8).map(c=>{const k=card(c.id);return cardEl(k,1,()=>preview(k))}));
      tick();
    }
    const move=n=>{sel=(sel+n+5)%5;sfx('click');place()};
    const deck=h('.deck',0,packs,btn('‹',()=>move(-1),'.arrow.l'),btn('›',()=>move(1),'.arrow.r'));
    swipe(deck,move);
    const el=h('div',0,
      h('.panel.home',0,deck,h('button.go',{id:'open',type:'button',onclick:safe(open)})),
      h('.panel',{id:'streak',hidden:true}),
      user&&h('.panel',{id:'feed',hidden:true}),
      h('.panel',0,title,inside));
    setTimeout(()=>{place();showStreak();drawFeed();loadFeed()});return el;
  },
  collection:()=>{
    const grid=h('.grid'),q=h('input.grow',{placeholder:'Search levels',oninput:()=>fill()}),
      rar=h('select',{onchange:()=>fill()},h('option',{value:''},'All rarities'),RULES.names.map((n,i)=>h('option',{value:i},n)));
    let max=60;const more=btn('Show more',()=>{max+=60;fill()});
    const fill=()=>{
      const l=owned(me.inventory).filter(i=>(rar.value===''||i.c.r===+rar.value)&&i.c.name.toLowerCase().includes(q.value.toLowerCase()));
      grid.replaceChildren(...l.slice(0,max).map(i=>cardEl(i.c,i.n,()=>view(i.c))));more.hidden=l.length<=max;
    };
    fill();
    return h('div',0,progressPanel(),panel('Collection',h('.row',0,q,rar),h('h3'),grid,!me.inventory.length&&h('p.dim',0,'No cards yet.'),h('h3'),more));
  },
  trades:async()=>{
    if(!user)return needLogin('Trades');
    await refresh();
    const items=(label,l)=>h('.tradeside',0,h('span.dim',0,label),h('.tradecards',0,l.map(x=>{const c=card(x.id,x.key);return c&&h('div',0,cardEl(c,x.n||1,()=>modal(cardEl(c,1))),worthTag(c,x.n||1))})),(l.length>1||(l[0]?.n||1)>1)&&h('div.sum',0,'Total value: '+total(l)));
    const act2=(op,r)=>safe(async()=>{if(await act(op,{room:r.id,rev:r.rev})){$('#dlg').close();render()}});
    const row=r=>{
      const open=isOpen(r);
      return h('.trade'+(open&&!r.sender?'.incoming':''),0,
        h('.row',0,h('b.grow',0,r.name),h('span.tstate',0,open?(r.sender?'Waiting for them':'Your turn'):r.status)),
        h('.tradegrid',0,items('You give',r.give),h('.swap',0,'⇄'),items('You get',r.get)),
        open&&h('.row',0,!r.sender&&r.status==='sent'&&btn('Accept',()=>modal(h('h2',0,'Accept trade?'),h('.row',0,btn('Accept',act2('accept',r),'.go'),btn('Back',()=>$('#dlg').close()))),'.go'),
          btn(r.sender?'Cancel offer':'Decline',act2(r.sender?'cancel':'decline',r),'.sm')));
    };
    const past=await rpc('history',{page_index:0}),live=me.rooms.filter(r=>r.status!=='completed').sort((a,b)=>(isOpen(b)&&!b.sender)-(isOpen(a)&&!a.sender));
    return h('div',0,panel('Trades',h('p.dim',0,'To start one, open a player from the leaderboard or a chat and press Trade.'),live.map(row)),
      panel('History',past.filter(r=>!isOpen(r)).map(row),!past.filter(r=>!isOpen(r)).length&&h('p.dim',0,'Nothing yet.')));
  },
  leaderboard:async()=>{
    if(!user)return needLogin('Leaderboard');
    const list=h('.list');let t;
    const load=safe(async q=>{
      const l=await rpc('people',{search_text:q,sort_key:'value',page_index:0});
      list.replaceChildren(...l.map((p,i)=>h('div.lb',{style:'cursor:pointer',onclick:()=>location.hash='player/'+p.id},
        h('b.place',0,q?'':i+1),ava(p),h('b.grow',0,nameEl(p),statusEl(p.id,'short')),h('span.dim.lvl-n',0,'Level '+level(p.xp).n),h('span.dim.worth-label',0,'Total card value'),h('b.total',0,num(p.value)))));
      showPresence();
    });
    await load('');
    return panel('Leaderboard',h('input',{placeholder:'Find a player',oninput:e=>{clearTimeout(t);t=setTimeout(load,300,e.target.value)}}),list);
  },
  player:async id=>{
    if(!user&&id)return needLogin('Profile');
    const mine=!id||id===String(me.id);
    const d=mine?{id:me.id,profile:me.profile,inventory:me.inventory,opened:me.opened}:await social('profile',id);
    const p=d.profile,inv=owned(d.inventory),pins=(p.pins||[]).map(x=>inv.find(i=>i.id===x)).filter(Boolean);
    let pid=p.num;
    if(pid==null)pid=await rpc('people',{search_text:p.name,sort_key:'value',page_index:0}).then(l=>l.find(x=>String(x.id)===String(d.id))?.num).catch(()=>null);
    const L=level(p.xp),stat=(label,v)=>h('div',0,h('b',0,v),h('span',0,label));
    const top=h('.panel.hero',{style:GRADS[p.grad]?'--banner:'+GRADS[p.grad].css:null},h('.banner'),
      h('.who',0,ava(p),h('.grow',0,h('h2',0,nameEl(p)),statusEl(d.id,'long'),
        pid!=null&&h('button.idchip',{type:'button',title:'Copy account ID',onclick:()=>navigator.clipboard.writeText(String(pid)).then(()=>toast('ID copied'))},'ID '+pid),
        p.bio&&h('p.bio',0,p.bio)),
      !mine&&h('.row.acts',0,btn('Trade',safe(()=>offer(d.id))),btn('Message',()=>chat(d.id,p.name)),
        me.owner&&btn('Give',()=>give({id:d.id,name:p.name}),'.go'),
        role&&btn('Ban',safe(async()=>{const reason=prompt('Reason for ban');if(reason!=null){await rpc('manage',{operation:'ban',player:String(d.id),reason});toast('Banned')}})),
        role&&btn('Unban',safe(async()=>{await rpc('manage',{operation:'unban',player:String(d.id),reason:''});toast('Unbanned')})))),
      h('.stats',0,stat('Level',L.n),stat('Cards',num(inv.length)),stat('Packs opened',num(d.opened||0)),stat('Card value',num(p.value||0))),
      h('.lvl',0,h('progress.xp',{value:L.xp,max:L.need}),h('span.dim',0,L.xp+' / '+L.need+' XP to level '+(L.n+1))));
    const setPins=async list=>{
      const profile={...me.profile,pins:list};
      if(user){if(!await act('profile',profile))return false}else{me.profile=profile;save()}
      render();return true;
    };
    const kept=()=>pins.map(i=>i.id);
    const pick=()=>{
      const seen=new Set(kept()),list=inv.filter(i=>!seen.has(i.id)&&seen.add(i.id));
      const grid=h('.grid'),q=h('input',{placeholder:'Search your cards',oninput:()=>fill()});
      const fill=()=>grid.replaceChildren(...list.filter(i=>i.c.name.toLowerCase().includes(q.value.trim().toLowerCase())).slice(0,60)
        .map(i=>cardEl(i.c,1,safe(async()=>{if(await setPins([...kept(),i.id]))$('#dlg').close()}))));
      fill();modal(h('h2',0,'Add to showcase'),q,h('h3'),list.length?grid:h('p.dim',0,'No more cards to add.'));
    };
    const slot=i=>h('.slot',0,cardEl(i.c,1,()=>modal(cardEl(i.c,1))),
      mine&&h('button.unpin',{type:'button',title:'Remove from showcase',onclick:safe(()=>setPins(kept().filter(x=>x!==i.id)))},'×'));
    const empty=mine?Array.from({length:Math.max(0,5-pins.length)},()=>h('button.addslot',{type:'button',title:'Add a card',onclick:pick},'+')):[];
    const show=panel('Showcase',h('.grid',0,pins.map(slot),empty),!mine&&!pins.length&&h('p.dim',0,'Nothing pinned.'));
    const wanted=await wishPanel(mine,d.id);
    if(!mine)return h('div',0,top,show,wanted);
    let admin=false;
    if(p.num===1){
      const id=h('input',{type:'number',min:1,value:1,placeholder:'Player ID'}),grad=h('select',0,Object.keys(GRADS).filter(g=>g!=='beta'&&g!=='developer').map(g=>h('option',{value:g},GRADS[g].n))),pts=h('input',{type:'number',value:10});
      const run=(cmd,value)=>rpc('admin',{cmd,target:+id.value,value});
      const rank=h('select',0,[['','No rank'],['beta','Beta'],['developer','Developer']].map(([v,n])=>h('option',{value:v},n)));
      admin=fold('admin','Admin commands',h('.row',0,'Set rank for that ID',rank,btn('Set rank',safe(async()=>{await run('rank',rank.value);toast('Rank set');await refresh();render()}),'.sm.go')),h('.row',0,'Player ID',id,btn('Give coins or card',safe(async()=>give({id:await run('find',''),name:'player '+id.value})),'.sm'),
        btn('Ban',safe(async()=>{await rpc('manage',{operation:'ban',player:await run('find',''),reason:'admin'});toast('Banned')}),'.sm'),
        btn('Unban',safe(async()=>{await rpc('manage',{operation:'unban',player:await run('find',''),reason:''});toast('Unbanned')}),'.sm')),
        h('.row',0,grad,btn('Give gradient',safe(async()=>{await run('gradient',grad.value);toast('Given')}),'.sm'),pts,btn('Give points',safe(async()=>{await run('points',pts.value);toast('Given')}),'.sm')));
    }
    if(admin){
      const mult=h('input',{type:'number',min:1.1,max:100,step:0.1,value:2}),mins=h('input',{type:'number',min:1,max:1440,value:10});
      const set=(m,n)=>safe(async()=>{await rpc('luck',{mult:m(),minutes:n()});await getLuck();toast('Luck updated')});
      admin=h('div',0,admin,fold('luck','Luck events',h('.row',0,'Luck multiplier',mult,'Minutes',mins,btn('Start event',set(()=>+mult.value,()=>+mins.value),'.sm.go'),btn('Stop event',set(()=>1,()=>0),'.sm'))));
    }
    const name=h('input',{value:p.name,maxlength:18}),bio=h('input.grow',{value:p.bio||'',maxlength:80,placeholder:'Bio'});
    const edit=panel('Edit profile',h('.form',0,h('label',0,'Name',name),h('label',0,'Bio',bio),btn('Save',safe(async()=>{
      if(name.value.trim().length<3)return toast('Name needs 3 characters.');
      const profile={...me.profile,name:name.value.trim(),bio:bio.value.trim()};
      if(user){if(!await act('profile',profile))return}else{me.profile=profile;save()}
      toast('Saved');header();render();
    }),'.go')),user?btn('Sign out',async()=>{await db.auth.signOut({scope:'local'});location.reload()},'.sm'):btn('Sign in with Discord',signIn,'.sm'));
    const equip=g=>safe(async()=>{await rpc('clan',{operation:'equip',value:g});await refresh();render()});
    const gallery=user&&fold('grads','Name gradients ('+me.grads.length+' of '+Object.keys(GRADS).length+' unlocked)',h('p.dim',0,'You have '+me.points+' points.'),p.grad&&btn('Remove gradient',equip(''),'.sm'),
      h('.gallery',0,Object.entries(GRADS).map(([g,v],i)=>{
        const have=me.grads.includes(g),special=g==='beta'||g==='developer';
        return h('div.tile',0,h('small',0,v.n),h('b',0,gname(g,p.name)),
          have?btn(p.grad===g?'Equipped':'Equip',equip(g),'.sm'+(p.grad===g?'.picked':'')):special?h('span.dim',0,v.n+' rank only'):
          btn('Unlock: '+(5+i)+' points',safe(async()=>{await rpc('grad',{name:g});await refresh();render()}),'.sm'));
      })));
    let manage=null;
    if(user&&me.owner&&pid!=null){
      const grid=h('.grid'),q=h('input',{placeholder:'Search cards',oninput:()=>fill()});
      const del=i=>()=>modal(h('h2',0,'Delete?'),h('p.dim',0,i.c.name),h('.row',0,
        btn('Delete',async()=>{
          $('#dlg').close();
          try{await rpc('cards',{target:+pid,card:String(i.id),card_key:i.key});toast('Card deleted');await refresh();render()}
          catch(e){console.error(e);toast('Delete failed: '+e.message)}
        },'.go'),
        btn('Cancel',()=>$('#dlg').close())));
      const fill=()=>grid.replaceChildren(...inv.filter(i=>i.c.name.toLowerCase().includes(q.value.trim().toLowerCase())).map(i=>
        h('.slot',0,cardEl(i.c,1,()=>modal(cardEl(i.c,1))),h('p.dim',0,'x'+i.n),h('button.unpin',{type:'button',title:'Delete one copy',onclick:del(i)},'×'))));
      fill();manage=fold('cards','Collection, owner view ('+inv.length+')',q,h('h3'),grid);
    }
    return h('div',0,top,show,wanted,edit,gallery,admin,manage);
  },
  messages:async()=>{
    if(!user)return needLogin('Messages');
    const l=await social('inbox');unread=false;header();
    return panel('Messages',l.map(m=>h('button.convo'+(m.unread?'.unread':''),{type:'button',onclick:e=>{e.currentTarget.classList.remove('unread');chat(m.id,m.name)}},ava(m),h('.grow',0,h('b',0,m.name),h('span',0,m.body)),m.unread&&h('i.dot'))),
      !l.length&&h('p.dim',0,'No messages yet. Open a player to send one.'));
  }
};
function tick(){
  for(const u of document.querySelectorAll('[data-pack]')){const k=u.dataset.pack,w=wait(k);u.textContent=w?clock(w):'Ready'}
  const b=$('#open');if(!b)return;const w=wait();
  b.disabled=!!w;b.textContent=w?'Next pack in '+clock(w):'Open free pack';
}
const route=()=>location.hash.slice(1).split('/');
function header(){
  const cur=route()[0]||'home';
  $('#nav').replaceChildren(...['home','collection','quests','clans','trades','leaderboard','messages'].map(p=>h('a'+(p===cur?'.on':''),{href:'#'+p},p[0].toUpperCase()+p.slice(1),p==='messages'&&unread&&h('i.dot'))));
  $('#me').replaceChildren(h('a.pill',{href:'#player'},ava(me.profile),nameEl(me.profile)));
}
let turn=0;
async function render(){
  const t=++turn,[p,id]=route();header();
  try{const el=await (PAGES[p]||PAGES.home)(id);if(t===turn){$('#main').replaceChildren(el);showPresence()}}
  catch(e){fail(e)}
}
async function start(){
  loadCatalog(window.CAT);
  try{
    const session=db&&(await db.auth.getSession()).data.session;
    if(session){
      await refresh();user=session.user.id;
      role=await rpc('role').catch(()=>null);
      const check=async()=>{try{const l=await social('inbox'),u=l.some(m=>m.unread);if(u!==unread){unread=u;header()}}catch{}};
      check();setInterval(check,30000);
      heartbeat();setInterval(heartbeat,30000);
      // phones pause background tabs, so check in again as soon as the player comes back
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)heartbeat()});
    }
  }catch(e){fail(e);user=null}
  const enter=()=>{
  if(!user)me=localState();
  addEventListener('hashchange',()=>{$('#dlg').close();render()});
  setInterval(tick,1000);
  notify();setInterval(notify,10000);
  setInterval(showLuck,1000);setInterval(getLuck,20000);getLuck();
  loadWishes();checkStreak();
  setInterval(()=>{if(!document.hidden){loadFeed();checkStreak()}},15000);
  render();
  };
  let offline=false;try{offline=!!localStorage.getItem('gd-offline')}catch{}
  if(user||offline)return enter();
  $('#main').replaceChildren(h('.panel.welcome',0,h('h2',0,'Welcome to GDdatabase'),h('p.dim',0,'Choose how you want to play.'),
    btn('Log in with Discord',signIn,'.go'),h('p.dim',0,'Online: trades, clans, quests, messages and the leaderboard.'),
    btn('Play offline',()=>{try{localStorage.setItem('gd-offline','1')}catch{}enter()}),h('p.dim',0,'Your cards are saved in this browser only.')));
}
start();
