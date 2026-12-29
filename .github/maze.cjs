'use strict';
// Regenerate with `node .github/maze.cjs`, optionally supplying a saved calendar.
// Only publicly accessible calendar data is used. No token or dependencies.
const fs=require('node:fs'),paths=require('node:path'),assert=require('node:assert/strict');
const assets=paths.resolve(__dirname,'..','assets');
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const attr=(s,k)=>s.match(new RegExp(`\\b${k}="([^"]+)"`))?.[1];
function calendar(html){
  const counts=new Map();
  for(const m of html.matchAll(/<tool-tip\b([^>]+)>([\s\S]*?)<\/tool-tip>/gi)){
    const v=m[2].trim().match(/^(No|[\d,]+)\s+contributions?\b/i);
    if(v)counts.set(attr(m[1],'for'),v[1]==='No'?0:Number(v[1].replaceAll(',','')));
  }
  const days=[];
  for(const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)){
    const day=attr(cell,'data-date'),level=Number(attr(cell,'data-level')),count=counts.get(attr(cell,'id'));
    assert(/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isInteger(level)&&level>=0&&level<=4);
    assert(Number.isSafeInteger(count)&&count>=0&&(level>0)===(count>0),'Incomplete data, keeping previous images');
    days.push({day,level,count,date:new Date(`${day}T00:00:00Z`)});
  }
  days.sort((a,b)=>a.day.localeCompare(b.day));
  assert(days.length>=360&&days.length<=373,'Expected a full year of calendar data');
  for(let i=1;i<days.length;i++)assert.equal(days[i].date-days[i-1].date,86400000);
  const total=days.reduce((s,d)=>s+d.count,0);
  const shown=html.match(/([\d,]+)\s+contributions?\s+in the last year/i);
  if(shown)assert.equal(total,Number(shown[1].replaceAll(',','')),'Unexpected public total');
  return {days,total};
}
function draw({days,total},motion){
  const dates=days.map(d=>d.date),start=dates[0].getUTCDay(),cols=Math.ceil((days.length+start)/7);
  assert(cols>=52&&cols<=54);
  const step=22,width=cols*step,W=width+48,x0=24,y0=92,bottom=y0+7*step,H=bottom+56;
  const fmt=(d,year)=>d.toLocaleString('en-US',{timeZone:'UTC',month:'short',...(year?{year:'numeric'}:{})});
  const color=['#192430','#0a543e','#128657','#2cbf73','#7af99b'];
  const active=days.filter(d=>d.count>0).length,range=fmt(dates[0],true)+' – '+fmt(dates.at(-1),true);
  const title=`${total} contributions on ${active} active days · ${range}`;
  const cx=x=>x0+x*step+11,cy=y=>y0+y*step+11;
  const repeat='repeatCount="indefinite"';
  const anim=(a,v,t,o='')=>motion?`<animate attributeName="${a}" values="${v}" dur="${t}s" ${repeat} ${o}/>`:'';
  let cells='',labels='',last=-4;
  for(let i=0;i<cols*7;i++){
    const x=Math.floor(i/7),y=i%7,d=days[i-start],lv=d?.level||0;
    if(d&&d.date.getUTCDate()===1&&x-last>=3&&x<=cols-3){
      labels+=`<text x="${x0+x*step+1}" y="79">${fmt(d.date)}</text>`;last=x;
    }
    cells+=`<rect x="${cx(x)-9.7}" y="${cy(y)-9.7}" width="19.4" height="19.4" rx="4" fill="${d?color[lv]:'#101823'}"${lv?' stroke="#67eaa4" stroke-width=".85"':''}/>`;
    if(lv)cells+=`<rect x="${cx(x)-9.6}" y="${cy(y)-9.6}" width="19.2" height="19.2" rx="4" fill="#80ffba" opacity=".14">${anim('opacity','0;.27;0',3+x%4)}</rect>`;
  }
  // Walk integer grid centers. Do not draw any wall on an edge used by the route.
  const path=[[1,3],[1,1],[6,1],[6,4],[9,4],[9,1],[16,1],[16,3],[19,3],[19,1],[23,1],[23,5],[28,5],[28,2],[32,2],[32,0],[36,0],[36,3],[41,3],[41,1],[46,1],[46,4],[49,4],[49,2],[cols-1,2],[cols-1,5],[47,5],[47,6],[42,6],[42,5],[38,5],[38,6],[33,6],[33,4],[30,4],[30,6],[22,6],[22,5],[17,5],[17,6],[12,6],[12,3],[11,3],[11,5],[4,5],[4,6],[1,6]];
  const blocked=new Set(),run=[];
  for(let i=0;i<path.length;i++){
    let [x,y]=path[i], [tx,ty]=path[(i+1)%path.length];
    const dx=Math.sign(tx-x),dy=Math.sign(ty-y);
    assert.equal(Math.abs(dx)+Math.abs(dy),1);
    while(x!==tx||y!==ty){
      assert(x>=0&&x<cols&&y>=0&&y<7);
      run.push({x,y,dir:dx===1?0:dx===-1?180:dy===1?90:270});
      blocked.add(dx?`v${Math.max(x,x+dx)},${y}`:`h${x},${Math.max(y,y+dy)}`);
      x+=dx;y+=dy;
    }
  }
  const n=run.length,dur=+(n*.175).toFixed(3);
  assert.equal(new Set(run.map(p=>p.x+','+p.y)).size,n);
  const offset=by=>run.map((_,i)=>run[(i+by+n)%n]);
  let walls='';
  const bars=[
    [[1,5],[7,11],[13,19],[21,24],[26,31],[37,42],[44,48],[50,52]],
    [[2,6],[10,13],[15,16],[20,23],[24,27],[29,33],[34,36],[38,41],[42,46],[47,50]],
    [[0,2],[3,5],[7,9],[11,15],[17,19],[21,22],[25,28],[30,32],[33,35],[37,40],[43,45],[47,49],[50,52]],
    [[2,5],[7,9],[12,16],[17,21],[24,27],[29,31],[32,36],[38,42],[43,46],[48,49],[50,52]],
    [[0,3],[5,11],[13,15],[16,20],[22,23],[25,28],[30,33],[35,37],[39,41],[42,46],[47,51]],
    [[2,4],[5,8],[10,13],[15,17],[18,21],[23,26],[28,30],[34,38],[40,41],[43,47],[49,52]]];
  const posts=[[2,2,5],[3,0,1],[5,2,4],[6,2,4],[7,1,4],[9,2,4],[10,2,5],[13,3,6],[15,2,3],[16,2,3],[17,1,3],[19,1,3],[21,3,5],[23,2,5],[24,1,4],[26,0,1],[28,2,5],[29,3,5],[31,0,2],[33,1,4],[35,2,4],[36,1,3],[37,0,3],[39,4,5],[41,1,3],[42,2,4],[44,2,3],[46,2,4],[47,1,4],[49,2,4],[50,3,5],[52,0,1]];
  bars.forEach((row,i)=>{for(const [x,end] of row)for(let j=x;j<Math.min(cols,end);j++)if(!blocked.has(`h${j},${i+1}`))walls+=`M${x0+step*j} ${y0+step*(i+1)}h${step}`});
  for(const [x,y,end] of posts)if(x<cols)for(let j=y;j<end;j++)if(!blocked.has(`v${x},${j}`))walls+=`M${x0+step*x} ${y0+step*j}v${step}`;

const phase=i=>`begin="-${(dur*(1-i/n)).toFixed(4)}s"`;
  const powers=[Math.round(n*.15),Math.round(n*.4),Math.round(n*.65),Math.round(n*.9)];
  const dots=run.map(({x,y},i)=>{
    const big=powers.includes(i),radius=big?5.4:2.25;
    const burst=big&&motion?`<circle r="1" stroke="#fff8b8" stroke-width="2.2" fill="none" opacity="0">${anim('r','2;30;30',dur,`keyTimes="0;.025;1" ${phase(i)}`)}${anim('opacity','1;0;0',dur,`keyTimes="0;.025;1" ${phase(i)}`)}</circle>`:'';
    const fade=anim('opacity','0;0;1;1',dur,`keyTimes="0;.24;.26;1" ${phase(i)}`);
    return `<g transform="translate(${cx(x)} ${cy(y)})">${burst}<g>${fade}${big?'<circle r="15" fill="url(#glow)"/>':''}<circle r="${radius}" fill="${big?'#fff88e':'#ffdaa8'}">${big?anim('r','4;6;4',1.2):''}</circle></g></g>`;
  }).join('');
  function sprite(track,inside){
    const walk=track.concat(track[0]).map(({x,y})=>`${cx(x)} ${cy(y)}`).join(';');
    const move=motion?`<animateTransform attributeName="transform" type="translate" values="${walk}" dur="${dur}s" ${repeat}/>`:'';
    return `<g transform="translate(${cx(track[0].x)} ${cy(track[0].y)})">${move}${inside}</g>`;
  }
  function changes(track,value){
    const vals=[],ts=[];
    track.forEach((v,k)=>{
      const f=value(v);
      if(vals.at(-1)!==f){vals.push(f);ts.push((k/n).toFixed(6))}
    });
    return [vals.join(';'),ts.join(';')];
  }
  // Chomping runner and four bobbing chasers, drawn from the supplied reference.
  const [angles,turns]=changes(run,t=>t.dir);
  const face=motion?`<animateTransform attributeName="transform" type="rotate" values="${angles}" keyTimes="${turns}" calcMode="discrete" dur="${dur}s" ${repeat}/>`:'';
  const bite='M0 0L8.5-6A10.4 10.4 0 1 0 8.5 6Z',shut='M0 0L10.4-.35A10.4 10.4 0 1 0 10.4 .35Z';
  const hero=sprite(run,`<circle r="22" fill="url(#glow)"/><g transform="rotate(${run[0].dir})">${face}
    <path d="M-8-4L-14-5L-24-2L-16-1L-20 3L-8 2Z" fill="#ff3921">${anim('d','M-8-4L-14-5L-24-2L-16-1L-20 3L-8 2Z;M-8-4L-15-1L-22-4L-17 0L-21 6L-8 2Z;M-8-4L-14-5L-24-2L-16-1L-20 3L-8 2Z',.34)}</path>
    <path d="${bite}" fill="#ffdf36" stroke="#32170b" stroke-width=".9">${anim('d',`${bite};${shut};${bite}`,.30)}</path><circle cx=".6" cy="-6.1" r="1.28" fill="#15111b"/></g>`);
  function ghost(shift,color,speed){
    const track=offset(shift);
    const [look,ts]=changes(track,t=>({0:'1.5 0',90:'0 1.5',180:'-1.5 0',270:'0 -1.5'})[t.dir]);
    const eyes=motion?`<animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${look}" keyTimes="${ts}" dur="${dur}s" ${repeat}/>`:'';
    const base='M-10 10V-1A10 10 0 0 1 10-1V10L5 6L0 10L-5 6Z',next='M-10 6V-1A10 10 0 0 1 10-1V6L5 10L0 6L-5 10Z';
    const phases=[0],shades=[color];
    for(const p of powers){
      phases.push(p/n,p/n+.012,p/n+.062,p/n+.079);
      shades.push(color,'#5869ff','#5869ff',color);
    }
    phases.push(1);shades.push(color);
    return sprite(track,`<g>${motion?`<animateTransform attributeName="transform" type="translate" values="0 -.7;0 .75;0 -.7" dur="${speed}s" ${repeat}/>`:''}
      <path d="${base}" fill="${color}" stroke="#100d17" stroke-width=".9">${anim('d',`${base};${next};${base}`,.41)}${anim('fill',shades.join(';'),dur,`keyTimes="${phases.join(';')}"`)}</path>
      <g fill="#fff"><ellipse cx="-4.2" cy="-1.4" rx="3.8" ry="5"/><ellipse cx="4.2" cy="-1.4" rx="3.8" ry="5"/></g>
      <g fill="#111936">${eyes}<circle cx="-4.2" cy="-1.4" r="2.2"/><circle cx="4.2" cy="-1.4" r="2.2"/></g></g>`);
  }
  const cast=ghost(-8,'#ff3b45',.64)+ghost(27,'#f49ad7',.75)+ghost(53,'#2ce4ed',.69)+ghost(-46,'#ff922f',.8)+hero;
  const score=times(4,j=>{
    const place=10**(3-j),numbers=Array.from({length:n},(_,i)=>Math.floor(i*10/place)%10);
    const [vals,t]=changes(numbers,d=>d);
    const move=motion&&vals.includes(';')?`<animateTransform attributeName="transform" type="translate" values="${vals.split(';').map(x=>'0 '+(-x*40)).join(';')}" keyTimes="${t}" calcMode="discrete" dur="${dur}s" ${repeat}/>`:'';
    return `<g transform="translate(${W-96+17*j},38)"><g clip-path="url(#reel)"><g>${move}${times(10,i=>`<text y="${40*i}">${i}</text>`)}</g></g></g>`;
  });
  const heart='<path fill="#ff4436" d="M0 3H3V0H9V3H12V0H18V3H21V12H18V15H15V18H12V21H9V18H6V15H3V12H0Z"/><path d="M3 3H8V6H3Z" fill="#ffd5b5"/>';
  const hud=motion?`<g font-size="23" font-weight="bold" fill="#ffe8be"><text x="${W-180}" y="38" fill="#e59b7b" font-size="19">SCORE</text>${score}</g>`:`<text x="${W-26}" y="38" text-anchor="end" fill="#cfdee6" font-size="19">CALENDAR</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
<title>${title}</title><desc>Activity shown on ryxem’s public GitHub calendar. Each green square is a day with contributions. The arcade score counts pellets.</desc>
<defs><radialGradient id="glow"><stop stop-color="#ffb531" stop-opacity=".86"/><stop offset="1" stop-color="#ff7200" stop-opacity="0"/></radialGradient><clipPath id="reel"><rect x="-1" y="-22" width="17" height="28"/></clipPath></defs>
<style>text{font-family:Consolas,'Liberation Mono',monospace}</style>
<rect x="1" y="1" width="${W-2}" height="${H-2}" rx="15" fill="#090f19" stroke="#353441" stroke-width="2"/>
<g fill="#ffe7ca" font-size="23" font-weight="bold"><text x="24" y="39">${total} contribution${total===1?'':'s'}</text><text x="${W/2}" y="37" font-size="18" text-anchor="middle" fill="#b5c5d5">${range}</text></g>
${times(3,i=>`<g transform="translate(${W-281+29*i} 19)">${heart}${anim('opacity','.76;1;.76',2.6,`begin="-${i*.28}s"`)}</g>`)}${hud}
<path d="M24 54H${W-24}" stroke="#2f3341"/><g fill="#cccfdb" font-size="16">${labels}</g>
${cells}
<path d="${walls}" fill="none" stroke="#4b7388" opacity=".36" stroke-linecap="round" stroke-width="4.5"/>
<path d="${walls}" fill="none" stroke="#dbe7ee" stroke-linecap="round" stroke-width="1.65"/>
${motion?dots+cast:''}
<g font-size="18" fill="#d2d9e1"><text x="24" y="${H-20}">${active} active ${active===1?'day':'days'}</text>
${motion?`<circle cx="226" cy="${H-26}" r="4" fill="#ffdaa8"/><text x="242" y="${H-20}" fill="#e2c9a6">10 points</text>`:''}
<text x="${W-235}" y="${H-20}">Less</text>${times(5,i=>`<rect x="${W-179+i*21}" y="${H-35}" width="17" height="17" rx="3" fill="${color[i]}"/>`)}<text x="${W-66}" y="${H-20}">More</text></g></svg>\n`;
}

async function loadPage(){
 if(process.argv[2])return fs.readFileSync(process.argv[2],'utf8');
 const response=await fetch('https://github.com/users/ryxem/contributions',{
   headers:{'Accept':'text/html','Accept-Language':'en-US','User-Agent':'ryxem-profile-calendar'},
   signal:AbortSignal.timeout(25000)
 });
 if(!response.ok)throw new Error(`Calendar HTTP ${response.status}`);
 return response.text();
}
async function main(){
 const data=calendar(await loadPage());
 const frames=[draw(data,true),draw(data,false)];
 for(const svg of frames)assert(!/NaN|undefined|<script|<foreignObject/.test(svg));
 fs.writeFileSync(paths.join(assets,'maze.svg'),frames[0]);
 fs.writeFileSync(paths.join(assets,'still','maze.svg'),frames[1]);
 console.log(`Calendar through ${data.days.at(-1).day}, ${data.total} contributions.`);
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={draw,calendar};
