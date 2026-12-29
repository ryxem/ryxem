'use strict';
// Render public statistics only. To run locally, authenticate gh and run
// node .github/stats.cjs from the profile checkout. No external packages.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {calendar,draw,loadPage}=require('./maze.cjs');
const query="query ($login:String!,$after:String,$author:ID!) {\n user(login:$login) {\n   login followers {totalCount}\n   repositories(first:50,after:$after,privacy:PUBLIC,ownerAffiliations:OWNER,isFork:false,orderBy:{field:NAME,direction:ASC}) {\n     totalCount pageInfo{hasNextPage endCursor}\n     nodes { defaultBranchRef {target { ... on Commit {history(author:{id:$author}){ totalCount }}}} name stargazerCount forkCount languages(first:100,orderBy:{field:SIZE,direction:DESC}) {totalSize edges {size node{name}}} }\n   }\n }\n}";
const login='ryxem', author='U_kgDOChIz-A';
function projects(){
  let after=null,followers,count;
  const repos=[];
  do{
    const res=JSON.parse(execFileSync('gh',['api','graphql','--input','-'],{
      input:JSON.stringify({query,variables:{login,author,after}}),encoding:'utf8',
      windowsHide:true,timeout:45000,maxBuffer:8000000
    }));
    assert(!res.errors && res.data?.user?.login===login);
    const {repositories:page,followers:f}=res.data.user;
    followers=f.totalCount; count=page.totalCount;
    repos.push(...page.nodes);
    after=page.pageInfo.hasNextPage?page.pageInfo.endCursor:null;
  }while(after);
  assert.equal(repos.length,count);
  return {repos,followers};
}
function summary(data,activity){
  const ranks=new Map(),repos=data.repos;
  let commits=0,stars=0,bytes=0;
  for(const repo of repos){
    const head=repo.defaultBranchRef;
    if(head){
      assert(Number.isInteger(head.target.history.totalCount));
      commits+=head.target.history.totalCount;
    }
    stars+=repo.stargazerCount;
    if(repo.name.toLowerCase()===login)continue;
    let seen=0;
    for(const {size,node} of repo.languages.edges){
      seen+=size;
      ranks.set(node.name,(ranks.get(node.name)||0)+size);
    }
    assert.equal(seen,repo.languages.totalSize,'Incomplete language data');
    bytes+=seen;
  }
  assert(bytes>0&&Number.isInteger(data.followers));
  const {days,total}=activity, month=days.at(-1).date;
  const months=Array.from({length:12},(_,i)=>{
    const date=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()-11+i,1));
    return {key:date.toISOString().slice(0,7),label:date.toLocaleString('en-US',{month:'short',timeZone:'UTC'}),count:0};
  });
  let active=0,longest=0,streak=0,best=days[0];
  for(const d of days){
    const col=months.find(m=>m.key===d.day.slice(0,7));
    if(col)col.count+=d.count;
    if(d.count>best.count)best=d;
    if(d.count){active++;streak++;longest=Math.max(longest,streak)}else streak=0;
  }
  const languages=[...ranks.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  return {total,active,streak,longest,best,months,languages,bytes,commits,stars,repos:repos.length,followers:data.followers,asOf:days.at(-1).day};
}
const jpeg=name=>`data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname,name+'.jpg')).toString('base64')}`;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const ivory='#ffe6c6',red='#ff3f2e',blush='#edc9b3',shade='#080b10';
const font=`font-family="Georgia,'Times New Roman',serif"`;
const ui=`font-family="'Segoe UI',Arial,sans-serif"`;
const mono=`font-family="Consolas,'Liberation Mono',monospace"`;
const txt=(x,y,s,size=22,fill=ivory,anchor='start',face=ui,weight=400,attrs='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ${face} font-weight="${weight}" ${attrs}>${esc(s)}</text>`;
const heading=(x,y,a,b,size,anchor='start')=>`<text x="${x}" y="${y}" ${font} font-size="${size}" text-anchor="${anchor}" fill="${ivory}">${a}<tspan font-style="italic">${b}</tspan><tspan fill="${red}">.</tspan></text>`;
const image=(src,x,y,w,h,attrs='')=>`<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" xlink:href="${src}" ${attrs}/>`;
const defs=`<linearGradient id="blaze"><stop stop-color="#a6121a"/><stop offset=".65" stop-color="#ff321f"/><stop offset="1" stop-color="#ffce8d"/></linearGradient>
<linearGradient id="shade" x2="0" y2="1"><stop stop-color="#070a0e"/><stop offset=".3" stop-color="#0b0c12" stop-opacity=".9"/><stop offset=".86" stop-color="#0b090d" stop-opacity=".47"/><stop offset="1" stop-color="#08080f"/></linearGradient>
<radialGradient id="dust"><stop stop-color="#fff3c3"/><stop offset=".32" stop-color="#ff4c18" stop-opacity=".9"/><stop offset="1" stop-color="#ff140c" stop-opacity="0"/></radialGradient>
<linearGradient id="edge" x2="0" y2="1"><stop stop-color="black"/><stop offset=".10" stop-color="white"/><stop offset=".78" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
<mask id="melt" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#edge)"/></mask>`;
const motionCSS=`@keyframes ignite{0%,100%{opacity:.16}45%{opacity:.95}67%{opacity:.55}}
@keyframes orbit{to{transform:rotate(360deg)}}@keyframes rise{0%{transform:translate(0,0);opacity:0}30%{opacity:.92}67%{opacity:.5}100%{transform:translate(-32px,-85px);opacity:0}}
@keyframes twinkle{0%,75%,100%{opacity:0}85%{opacity:1}}
@keyframes tracer{0%{stroke-dashoffset:0}to{stroke-dashoffset:-1000}}
@keyframes reveal{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes lift{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
// Each slice samples the same page coordinates so the wallpaper continues through links.
function page(title,w,h,top,height,content,motion,extra='',x=0,span=1000){
  const wallH=4670;
  const wallpaper=image(jpeg('wall'),-x*w/span,-top*h/height,1000*w/span,wallH*h/height);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${esc(title)}</title><defs>${defs}${extra}</defs>${motion?'<style>'+motionCSS+'</style>':''}<path fill="#070a0e" d="M0 0H${w}V${h}H0Z"/>${wallpaper}${content}</svg>\n`;
}
function spark(x,y,n,motion){
 if(!motion)return '';
 return times(n,i=>`<g transform="translate(${x+(53*i)%256} ${y+(71*i)%131})"><circle r="${i%4+2}" fill="url(#dust)" style="animation:rise ${3+i%6}s linear -${i*.79}s infinite"/></g>`);
}
function count(v,x,y,size,id,motion,fill=ivory){
  const f=String(v);
  const style=`${font} font-size="${size}" fill="${fill}" font-weight="bold"`;
  if(!motion||v===0||typeof v!=='number'||!Number.isInteger(v))return txt(x,y,f,size,fill,'middle',font,700);
  const step=size*1.32,clock=0.8+id*.08;
  return `<g transform="translate(${x} ${y})"><clipPath id="digit${id}"><rect x="-124" y="${-.92*size}" width="248" height="${size*1.12}"/></clipPath><g clip-path="url(#digit${id})">`+
   [...f].map((d,k)=>{
     const digit=Number(d),n=digit||10;
     return `<g transform="translate(${(k-(f.length-1)/2)*size*.52} 0)"><g><animateTransform attributeName="transform" type="translate" from="0 ${n*step}" to="0 0" dur="${clock+k*.1}s" calcMode="spline" keySplines=".15 .72 .22 1" keyTimes="0;1" fill="freeze"/>${times(n+1,j=>`<text ${style} text-anchor="middle" y="${(j-n)*step}">${j%10}</text>`)}</g></g>`;
   }).join('')+'</g></g>';
}
const glyphs=[
 'M5 3h15v18H5a2 2 0 0 1 0-4h15M3 19V5a2 2 0 0 1 2-2m3 0v9l3-2 3 2V3',
 'M2 12h5m10 0h5m-5 0a5 5 0 1 0-10 0 5 5 0 1 0 10 0Z',
 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2m-1-17q6 4 0 8m1 2q4 1 4 6',
 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 2v6m10-6v6M3 10h18m-13 5 3 3 5-5'
];
function stats(d,mobile,motion){
  const w=mobile?600:1000,h=mobile?518:426;
  const labels=['Public repos','My commits','Stars earned','Followers','Languages','Active days'];
  const metrics=[d.repos,d.commits,d.stars,d.followers,d.languages.length,d.active];
  const plate=image(jpeg('rooftop'),0,0,w,w*801/1962,'mask="url(#melt)"');
  const main=mobile?txt(30,110,'GitHub',59,ivory,'start',font)+heading(29,173,'','stats',71):heading(45,89,'GitHub ','stats',61);
  const data=metrics.map((v,i)=>{
    const xx=(mobile?113:119)+(i%3)*(mobile?186:168), yy=(mobile?308:191)+Math.floor(i/3)*(mobile?132:129);
    const s=(v>9999?32:v>999?41:54);
    const pict=`<g transform="translate(${xx-13-(String(v).length*s*.26)-27} ${yy-29}) scale(1.12)" stroke="${red}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" fill="none"><path d="${glyphs[i]}"/>${motion?`<path d="${glyphs[i]}" stroke="#ffe2b4" stroke-dasharray="8 180" style="animation:tracer 33s linear -${i*1.15}s infinite"/>`:''}</g>`;
    return pict+count(v,xx+6,yy,s,i,motion)+txt(xx-9,yy+33,labels[i],mobile?23:21,blush,'middle',ui,500);
  }).join('');
  const lines=[mobile?241:118,mobile?373:251].map(y=>`<path d="M35 ${y}H${mobile?565:529}" stroke="#63312b"/>`).join('');
  const extra=motion?spark(mobile?338:665,mobile?87:194,14,motion)+`<ellipse cx="${w*.655}" cy="${w*.231}" rx="${w*.033}" ry="8" fill="url(#dust)" style="animation:ignite 4s infinite"/>`:'';
  return page('GitHub stats · '+metrics.map((v,i)=>`${labels[i]} ${v}`).join(', '),w,h,878,426,plate+lines+main+data+extra,motion);
}


const colors=['#ff2c1f','#ff794b','#ffc576','#ffe9d0','#ff8590','#c66059','#d6b3a8'];
function languages(d,mobile,motion){
  const w=mobile?600:1000,h=mobile?827:490;
  const pairs=d.languages.slice(0,6);
  if(d.languages.length>6)pairs.push(['Other',d.languages.slice(6).reduce((s,[,b])=>s+b,0)]);
  const percent=b=>b/d.bytes*100;
  const fmt=v=>v<.1&&v>0?'<0.1%':v.toFixed(1)+'%';
  const names=pairs.map(([s,b])=>s+' '+fmt(percent(b))).join(' · ');
  const x=mobile?300:235,y=mobile?275:248,R=161,C=2*Math.PI*R;
  let off=0;
  const arcs=pairs.map(([name,b],i)=>{
    const len=C*b/d.bytes,cut=Math.min(3,len*.1),rot=-90+360*off/C;
    off+=len;
    return `<g transform="rotate(${rot})"><circle r="${R}" fill="none" stroke="${colors[i]}" stroke-width="18" stroke-dasharray="${len-cut} ${C}">${motion?`<animate attributeName="stroke-dasharray" values="0 ${C};${len-cut} ${C}" begin="0s" dur="${1.1+i*.14}s" fill="freeze"/>`:''}</circle></g>`;
  }).join('');
  const ticks=times(96,i=>`<path transform="rotate(${i*3.75})" d="M0-179v-${i%8===0?11:4}" stroke="${i%8===0?'#fc6943':'#78483b'}" stroke-width="1.6"/>`);
  const light=motion?`<g style="animation:orbit 18s linear infinite"><path d="M-31-174Q-15 -177 0-177" fill="none" stroke="#fd5538" stroke-width="2"/><circle cy="-177" r="11" fill="url(#dust)"/><circle cy="-177" r="3" fill="#ffe3ba"/></g>`:'';
  const ring=`<g transform="translate(${x} ${y})"><circle r="170" fill="#100e10"/>${ticks}${arcs}
   <g clip-path="url(#lens)">${image(jpeg('moon'),-145,-145,290,290)}<rect y="0" x="-145" width="290" height="145" fill="url(#nightfall)"/></g>
   ${txt(0,62,fmt(percent(pairs[0][1])),53,ivory,'middle',font,700)}
   ${txt(0,96,pairs[0][0],23,ivory,'middle',ui,600)}${light}</g>`;
  const row=pairs.map(([name,b],i)=>{
    const x=mobile?50:465,y=(mobile?505:138)+i*(mobile?44:45);
    const p=percent(b);
    const xx=mobile?551:939;
    const left=x+224, track=xx-left-108;
    const bar=Math.max(.9,p/100*track);
    const rowText=name==='Visual Basic .NET'?'VB.NET':name;
    return `<g transform="translate(0 ${y})"><circle cx="${x+5}" cy="-7" r="6.5" fill="${colors[i]}"/>${txt(x+26,0,rowText,24,ivory,'start',ui,500)}
    <g transform="translate(${left} -11)"><rect width="${track}" height="7" rx="3" fill="#3e2324"/><rect width="${bar}" height="7" rx="2" fill="${colors[i]}" ${motion?`style="animation:reveal 1.25s ${.1*i}s ease-out backwards"`:''}/>${motion?`<circle cx="${bar}" cy="3" r="5.5" fill="url(#dust)" style="animation:ignite 3.6s -${i*.44}s infinite"/>`:''}</g>
    ${txt(xx,0,fmt(p),24,ivory,'end',mono,600)}</g>`;
  }).join('');
  const head=heading(mobile?300:460,mobile?58:75,'Most used ','languages',mobile?46:45,mobile?'middle':'start');
  return page('Most used languages by code bytes · '+names,w,h,1304,490,`<rect width="100%" height="100%" fill="#06090c" opacity=".25"/>`+head+ring+row,motion,
    '<clipPath id="lens"><circle r="145"/></clipPath><linearGradient id="nightfall" x2="0" y2="1"><stop stop-color="#000" stop-opacity=".12"/><stop offset=".49" stop-color="#06080b" stop-opacity=".84"/><stop offset="1" stop-color="#06080b"/></linearGradient>');
}
function history(d,mobile,motion){
 const w=mobile?600:1000,h=mobile?508:460;
 const plate=image(jpeg('valley'),0,0,w,w*770/2041,'mask="url(#melt)"');
 const headingText=heading(mobile?28:45,mobile?63:69,'Contribution ','streaks',mobile?38:50);
 const num=[d.streak,d.longest,d.best.count],units=['Current streak','Longest streak','Best day'];
 const counters=units.map((l,i)=>{
   const x=(mobile?108:123)+i*(mobile?187:201),y=mobile?206:146;
   const sub=i===2?d.best.date.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):(num[i]===1?'day':'days');
   const words=txt(x,y+33,l,mobile?22:20,ivory,'middle',ui,600);
   return `<g stroke="#090a0e" stroke-width="5" paint-order="stroke">${count(num[i],x,y,48,i,motion)}${words}${txt(x,y+59,sub,18,blush,'middle')}</g>`;
 }).join('');
 const peak=Math.max(1,...d.months.map(m=>m.count)),pad=mobile?21:45,dx=(w-2*pad)/12,baseline=h-47;
 const bars=d.months.map(({label,count},i)=>{
   const x=pad+dx*(i+.5),height=count/peak*(mobile?96:89),bw=dx*.48;
   const paint=motion?`style="animation:lift 1s ${i*.07}s cubic-bezier(.22,.72,.33,1) backwards"`:'';
   const bar=count?`<g ${paint}><rect x="${-bw/2}" y="${-height}" rx="3" width="${bw}" height="${height}" fill="url(#bar)"/><path d="M${-bw/2} ${-height}h${bw}" stroke="#ffc387" stroke-width="3"/>${txt(0,-height-11,count,19,ivory,'middle',mono,700)}</g>`:`<circle cy="-3" r="2.8" fill="#90564c"/>`;
   return `<g transform="translate(${x} ${baseline})">${bar}${txt(0,26,label,18,blush,'middle',ui,500)}</g>`;
 }).join('');
 const label=txt(pad,baseline-(mobile?142:139),'Monthly contributions',mobile?25:26,ivory,'start',font,600);
 const range=txt(w-pad,baseline-(mobile?142:139),d.months[0].key.slice(0,4)===d.months.at(-1).key.slice(0,4)?d.asOf.slice(0,4):[d.months[0].key.slice(0,4),d.asOf.slice(0,4)].join(' – '),19,blush,'end',mono);
 const summary=`Current streak ${num[0]} days, longest streak ${num[1]} days over the past year. Peak ${num[2]} contributions on ${d.best.day}. `+d.months.map(m=>m.label+' '+m.count).join(', ');
 const line=`<path d="M${pad} ${baseline}H${w-pad}" stroke="#884038" stroke-width="1.2"/>`;
 const sweep=motion?`<path d="M${pad} ${baseline}H${w-pad}" stroke="#ff5c37" stroke-width="2.8" stroke-dasharray="70 930" style="animation:tracer 8s linear infinite"/>`:'';
 return page(summary,w,h,1794,460,plate+`<rect width="${w}" height="${h}" fill="url(#graph)"/>`+headingText+spark(w-270,79,10,motion)+counters+label+range+line+bars+sweep,motion,
 `<linearGradient id="bar" x2="0" y2="1"><stop stop-color="#ff5631"/><stop offset="1" stop-color="#a51118"/></linearGradient><linearGradient id="graph" x2="0" y2="1"><stop stop-color="#08090b" stop-opacity="0"/><stop offset=".38" stop-color="#08090b" stop-opacity=".13"/><stop offset=".57" stop-color="#07090c" stop-opacity=".87"/><stop offset=".82" stop-color="#06080c" stop-opacity=".69"/><stop offset="1" stop-color="#06080a" stop-opacity="0"/></linearGradient>`);
}
function generate(data,activity){
 const d=summary(data,activity);
 const files={};
 for(const motion of [true,false]){
   const folder=motion?'':'still/';
   for(const compact of [false,true]){
     for(const [name,fn] of Object.entries({stats,languages,history})){
       files[folder+name+(compact?'-mobile':'')+'.svg']=fn(d,compact,motion);
     }
   }
   const graphic=draw(activity,motion).replace(/^<svg /,'<svg x="25" y="14" preserveAspectRatio="xMidYMid meet" ').replace(/width="\d+" height="\d+" role="img"/,'width="950" height="255" role="img"');
   files[folder+'maze.svg']=page('Contribution maze · '+d.total+' contributions',1000,286,2254,286,graphic,motion);
 }
 for(const [name,svg] of Object.entries(files)){
   const xml=svg.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g,'image');
   assert(!/NaN|undefined|<script|<foreignObject|onload=|href="https?:/i.test(xml),name);
   assert(Buffer.byteLength(svg)<1000000,name);
 }
 for(const [name,svg] of Object.entries(files))fs.writeFileSync(path.join(__dirname,'..','assets',name),svg);
 return d;
}
async function main(){
 const data=projects();
 const activity=calendar(await loadPage());
 const d=generate(data,activity);
 console.log('Updated public statistics through',d.asOf,d.repos,'repositories,',d.languages.length,'languages,',d.total,'contributions.');
}
if(require.main===module)main().catch(err=>{console.error(err.message);process.exitCode=1});
module.exports={page,txt,heading,image,generate,summary,projects,spark,ivory,blush,red,ui,mono,font,esc};
