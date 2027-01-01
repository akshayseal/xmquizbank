import {createClient} from "https://esm.sh/@supabase/supabase-js@2.45.4";
import {SUPABASE_URL,SUPABASE_ANON_KEY} from "./config.js";
import {COLS,template,rowsToQuestions,isUrl,kindOf} from "./csvformat.js";
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const E=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const L=s=>(s||"").split("\n").map(x=>x.trim()).filter(Boolean);
const cls=s=>String(s).replace(" ","");
const todayS=()=>new Date().toLocaleDateString("en-CA");
const fmtD=d=>d?new Date(d.length>10?d:d+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"}):"No deadline";
const pl=(n,w)=>n+" "+w+(n===1?"":"s");
function due(d){if(!d)return"";const n=Math.round((new Date(d+"T00:00:00")-new Date(todayS()+"T00:00:00"))/864e5);
return n<0?`<span class="chip late">Overdue by ${pl(-n,"day")}</span>`:n===0?`<span class="chip soon">Due today</span>`:`<span class="chip ${n<=2?"soon":""}">Due ${fmtD(d)} · ${pl(n,"day")} left</span>`}

/* ---------- theme (light, dark or follow the device) ---------- */
const THEMES=["system","light","dark"],TL={system:"Auto",light:"Light",dark:"Dark"};
const getTheme=()=>{try{return localStorage.getItem("xm-theme")||"system"}catch(e){return"system"}};
function applyTheme(){const t=getTheme(),r=document.documentElement;if(t==="system")r.removeAttribute("data-theme");else r.setAttribute("data-theme",t);$$('[data-a="theme"]').forEach(b=>b.textContent="◐ Theme: "+TL[t])}
function cycleTheme(){try{localStorage.setItem("xm-theme",THEMES[(THEMES.indexOf(getTheme())+1)%3])}catch(e){}applyTheme()}

/* ---------- question formats ---------- */
// field: [key,label,type,optional,count,max]   types: text, area, list, pairs, mcq
const F={
mcq:{n:"MCQ",f:[["q","Question","area"],["opts","Options","mcq"]]},
short:{n:"One or two words",f:[["q","Question","area"],["ans","Answer","text"],["alt","Also accept","text",1]]},
match:{n:"Match the column",f:[["q","Instruction","text",1],["pairs","Clues and their answers","pairs",0,6],["decoys","Extra options (decoys)","list",1,3,8]]},
pounce:{n:"Pounce",f:[["q","Question","area"],["ans","Answer","text"],["alt","Also accept","text",1]]},
powered:{n:"Powered buzzer",f:[["c1","Clue 1 (+8 / −4)","area"],["c2","Clue 2 (+6 / −3)","area"],["c3","Clue 3 (+4 / −2)","area"],["ans","Answer","text"],["alt","Accept / prompt","text",1]]},
normal:{n:"Normal buzzer",f:[["q","Question","area"],["ans","Answer","text"],["alt","Accept / prompt","text",1]]},
connect:{n:"Connect (images)",f:[["items","What each image shows","list",0,3,5],["ans","Common theme","text"],["alt","Also accept","text",1]]},
wipeout:{n:"Wipeout",f:[["theme","Team theme","text"],["yes","Correct options (5)","list",0,5,5],["no","Incorrect options (4)","list",0,4,4]]}
};
const fmtName=k=>F[k]?F[k].n:"Any type";
const ST=["Draft","Submitted","Verified","Approved","Sent back"];
function check(q){const f=q.f||{},p=[];
for(const [k,l,t,o] of F[q.fmt].f){if(o)continue;if(t==="mcq"){if(!L(f.opts).length)p.push("Options are empty")}else if(!String(f[k]||"").trim())p.push(l+" is empty")}
if(p.length)return p;
if(q.fmt==="mcq"){const o=L(f.opts);if(o.length<4)p.push("Needs at least 4 options");if(new Set(o).size!==o.length)p.push("Two options are identical");if(!o.includes((f.ans||"").trim()))p.push("Choose the correct option")}
if(q.fmt==="wipeout"){if(L(f.yes).length!==5)p.push("Needs 5 correct options");if(L(f.no).length!==4)p.push("Needs 4 incorrect options")}
if(q.fmt==="match"){const a=L(f.pairs);if(a.length!==6||a.some(x=>{const i=x.indexOf("=");return i<1||!x.slice(i+1).trim()}))p.push("Needs 6 complete clue and answer pairs")}
if(q.fmt==="connect"){const n=L(f.items).length;if(n<3||n>5)p.push("Needs 3 to 5 images")}
if(q.st!=="Approved"&&!isUrl(q.src))p.push("No source link");
return p}
const al=f=>f.alt?` <span>(${E(f.alt)})</span>`:"";
function body(q){const f=q.f||{};
if(q.fmt==="mcq")return `<p class="q">${E(f.q)}</p><ol class="opts" type="A">${L(f.opts).map(o=>`<li class="${o===f.ans?"ok":""}">${E(o)}${o===f.ans?" ✓":""}</li>`).join("")}</ol>`;
if(q.fmt==="powered")return [f.c1,f.c2,f.c3].map((c,i)=>`<p class="q"><span class="chip">${["+8/−4","+6/−3","+4/−2"][i]}</span> ${E(c)}</p>`).join("")+`<p class="ans">${E(f.ans)}${al(f)}</p>`;
if(q.fmt==="wipeout")return `<p class="q">${E(f.theme)}</p><p class="ans"><span>Correct:</span> ${L(f.yes).map(E).join(", ")}<br><span>Incorrect:</span> ${L(f.no).map(E).join(", ")}</p>`;
if(q.fmt==="match")return `<p class="q">${E(f.q||"Match the following")}</p><ol class="opts">${L(f.pairs).map(x=>`<li>${E(x)}</li>`).join("")}</ol>${f.decoys?`<p class="ans"><span>Decoys:</span> ${L(f.decoys).map(E).join(", ")}</p>`:""}`;
if(q.fmt==="connect")return `<ol class="opts">${L(f.items).map(x=>`<li>${E(x)}</li>`).join("")}</ol><p class="ans">${E(f.ans)}${al(f)}</p>`;
return `<p class="q">${E(f.q)}</p><p class="ans">${E(f.ans)}${al(f)}</p>`}
const snippet=q=>{const f=q.f||{},t=f.q||f.c1||f.theme||L(f.items)[0]||"Question";return t.length>90?t.slice(0,90)+"…":t};
const mediaHTML=m=>(m||[]).filter(x=>isUrl(x.url)).map(x=>x.kind==="image"?`<a class="thumb" href="${E(x.url)}" target="_blank" rel="noopener noreferrer"><img src="${E(x.url)}" alt="${E(x.caption||"media")}" loading="lazy"></a>`:`<a class="mlink" href="${E(x.url)}" target="_blank" rel="noopener noreferrer">${{audio:"♪",video:"▶",link:"↗"}[x.kind]||"↗"} ${E(x.caption||String(x.url).slice(0,40))}</a>`).join("");

/* ---------- state and data ---------- */
const S={user:null,me:null,role:"",profiles:[],projects:[],asg:[],qs:[],act:[],feedback:[],invites:[],view:"dash",sel:null,
edit:null,io:null,bulk:null,aedit:null,pedit:null,pw:false,viewq:null,fbBox:null,delId:null,recovery:false,
qf:{text:"",project:"",fmt:"",topic:"",df:"",st:"",by:"",from:"",to:""},qscope:"mine",af:{days:14,project:"",user:""},ctab:"all",mtab:"queue",tt:null};
function toast(m,bad){const t=$("#toast");t.textContent=m;t.className="toast show"+(bad?" bad":"");clearTimeout(S.tt);S.tt=setTimeout(()=>t.className="toast",6000)}
const friendly=e=>e&&e.code==="PGRST116"?"You don’t have permission to do that.":(e&&e.message)||String(e);
async function run(fn){try{await fn()}catch(e){console.error(e);toast(friendly(e),1)}}
const admin=()=>S.role==="admin",me=()=>S.user.id;
const pById=id=>S.profiles.find(p=>p.id===id);
const who=id=>{const p=pById(id);return p?(p.name||p.email):id===me()?(S.me.name||S.user.email):"A team member"};
const projOf=a=>S.projects.find(p=>p.id===a.project_id)||{name:"Unknown project",status:""};
const myAsg=()=>S.asg.filter(a=>a.assignee===me()&&projOf(a).status==="Active");
const isReviewer=()=>S.asg.some(a=>a.assignee===me()&&a.kind==="review");
const canRev=q=>admin()||S.asg.some(a=>a.assignee===me()&&a.kind==="review"&&a.project_id===q.project_id&&(!a.fmt||a.fmt===q.fmt));
const unread=()=>S.feedback.filter(f=>f.to_user===me()&&!f.ack_at);
async function pages(mk){let all=[],from=0;for(;;){const {data,error}=await mk().range(from,from+999);if(error)throw error;all=all.concat(data);if(data.length<1000)break;from+=1000}return all}
const fetchAct=()=>pages(()=>sb.from("activity").select("*").gte("day",new Date(Date.now()-90*864e5).toLocaleDateString("en-CA")).order("at",{ascending:false}).order("id"));
const fetchQs=()=>pages(()=>sb.from("questions").select("*").order("created_at",{ascending:false}).order("id"));
const fetchFb=()=>pages(()=>sb.from("feedback").select("*").order("created_at",{ascending:false}).order("id"));
async function loadAll(){
const [pf,pr,as,qs,ac,fb]=await Promise.all([pages(()=>sb.from("profiles").select("*").order("email")),pages(()=>sb.from("projects").select("*").order("created_at",{ascending:false})),pages(()=>sb.from("assignments").select("*").order("created_at",{ascending:false})),fetchQs(),fetchAct(),fetchFb()]);
S.profiles=pf;S.projects=pr;S.asg=as;S.qs=qs;S.act=ac;S.feedback=fb;
if(admin()){const {data}=await sb.from("invites").select("*").order("invited_at",{ascending:false});S.invites=data||[]}}
async function reloadQs(){[S.qs,S.act,S.feedback]=await Promise.all([fetchQs(),fetchAct(),fetchFb()])}
async function upd(id,patch){const {data,error}=await sb.from("questions").update(patch).eq("id",id).select().single();if(error)throw error;S.qs[S.qs.findIndex(x=>x.id===id)]=data;S.act=await fetchAct();return data}
async function ack(ids){if(!ids.length)return;const {error}=await sb.rpc("ack_feedback",{p_ids:ids});if(error)throw error;const n=new Date().toISOString();S.feedback.forEach(f=>{if(ids.includes(f.id))f.ack_at=n})}

/* ---------- question cards, feedback ---------- */
function edited(q){if(!q.submitted_f||JSON.stringify(q.submitted_f)===JSON.stringify(q.f))return"";
return `<details><summary>Edited after it was submitted. See what changed</summary><div class="cmp"><div><h5>As first submitted</h5>${body({...q,f:q.submitted_f})}</div><div><h5>Edited version</h5>${body(q)}</div></div></details>`}
function fbList(q){const rows=S.feedback.filter(f=>f.question_id===q.id).sort((a,b)=>a.created_at<b.created_at?1:-1);if(!rows.length)return"";
return `<div class="fblist">${rows.map(f=>{const mine=f.to_user===me(),nw=mine&&!f.ack_at;return `<div class="fbrow ${nw?"new":""}"><b>${E(who(f.author))}</b>${admin()||f.author===me()?` → ${E(who(f.to_user))}`:""} · ${fmtD(f.created_at)} ${f.kind==="sent_back"?`<span class="chip late">Sent back</span>`:""}${nw?` <span class="chip soon">New</span>`:""}<p>${E(f.message)}</p></div>`}).join("")}</div>`}
function actions(q){const own=q.created_by===me(),rev=!own&&canRev(q),ad=admin(),b=(a,t,c="")=>`<button class="btn sm ${c}" data-a="${a}" data-id="${q.id}">${t}</button>`,o=[];
const ownOpen=own&&(q.st==="Draft"||q.st==="Sent back");
if(ownOpen)o.push(b("submit",q.st==="Sent back"?"Resubmit":"Submit for review","pri"));
if((ad||rev)&&q.st==="Submitted")o.push(b("verify","Verify","pri"));
if(ad&&q.st==="Verified")o.push(b("approve","Approve","pri"));
if((ad&&["Submitted","Verified","Approved"].includes(q.st))||(rev&&["Submitted","Verified"].includes(q.st)))o.push(b("sbstart","Send back"));
if(ad||rev)o.push(b("cmstart","Give feedback"));
if(ad||(rev&&q.st!=="Approved")||ownOpen)o.push(b("edit","Edit"));
if(ad||(own&&q.st==="Draft"))o.push(b("del",S.delId===q.id?"Sure? Delete":"Delete","bad"));
return o.join("")}
function fbBox(q){if(!S.fbBox||S.fbBox.id!==q.id)return"";const sbk=S.fbBox.mode==="sendback",vp=S.profiles.find(p=>(p.email||"").toLowerCase()===(q.verified_by||"").toLowerCase()),
rec=admin()?`<div class="row"><span class="lbl">Send to</span><label class="chk"><input type="checkbox" id="fb_w" checked> Writer (${E(who(q.created_by))})</label>${vp&&vp.id!==q.created_by?`<label class="chk"><input type="checkbox" id="fb_v" ${["Verified","Approved"].includes(q.st)?"checked":""}> Editor who verified (${E(vp.name||vp.email)})</label>`:""}</div>`:`<p class="note">The writer (${E(who(q.created_by))}) will see this on their dashboard.</p>`;
return `<div class="sbbox"><label class="lbl" for="fbtext">${sbk?"What needs fixing?":"Your feedback"}</label><textarea id="fbtext" rows="3"></textarea>${rec}<div class="act"><button class="btn ${sbk?"bad":"pri"} sm" data-a="dofb" data-id="${q.id}">${sbk?"Send back with feedback":"Send feedback"}</button><button class="btn sm" data-a="cancelfb">Cancel</button></div></div>`}
function qcard(q,flat){const p=S.projects.find(x=>x.id===q.project_id),c=check(q),link=isUrl(q.src),staff=admin()||q.created_by!==me(),fl=fbList(q);
return `<article class="card"><div class="meta"><span class="chip fmt">${E(fmtName(q.fmt))}</span><span class="chip st-${cls(q.st)}">${q.st}</span>${p?`<span class="chip">${E(p.name)}</span>`:""}<span>${E(q.topic||"No topic")} · ${E(q.df)}${staff?" · by "+E(who(q.created_by)):""}</span>${c.length&&q.st!=="Approved"?`<span class="chip warn">${E(c[0])}</span>`:""}</div>`
+(q.st==="Sent back"&&q.review_note&&!fl?`<p class="note back"><b>Sent back:</b> ${E(q.review_note)}</p>`:"")+body(q)+mediaHTML(q.media)
+(link?`<p class="note"><a href="${E(q.src.trim())}" target="_blank" rel="noopener noreferrer">Open source link ↗</a></p>`:"")
+(q.notes?`<p class="note">Notes: ${E(q.notes)}</p>`:"")+edited(q)+fl
+(q.verified_by&&["Verified","Approved"].includes(q.st)?`<p class="note">Verified by ${E(q.verified_by)}${q.st==="Approved"&&q.approved_by?` · Approved by ${E(q.approved_by)}`:""}</p>`:"")
+(fbBox(q)||(flat?"":`<div class="act">${actions(q)}</div>`))+`</article>`}
const qlist=(a,n=100)=>a.length?a.slice(0,n).map(q=>qcard(q)).join("")+(a.length>n?`<p class="empty">Showing ${n} of ${a.length}. Narrow the filters to see the rest.</p>`:""):`<p class="empty">Nothing here yet.</p>`;
const stat=(n,l,hot)=>`<div class="stat ${hot&&n?"hot":""}"><b>${n}</b><span>${l}</span></div>`;
const tabs=(cur,items,a)=>`<div class="tabs">${items.map(([k,l,n])=>`<button class="btn sm ${cur===k?"on":""}" data-a="${a}" data-id="${k}">${l}${n==null?"":" ("+n+")"}</button>`).join("")}</div>`;
function fbPanel(){const u=unread();if(!u.length)return"";
return `<section class="fbpanel"><h2>${pl(u.length,"new feedback note")} for you</h2>${u.map(f=>{const q=S.qs.find(x=>x.id===f.question_id);return `<div class="fbitem"><div class="meta"><span class="chip ${f.kind==="sent_back"?"late":"soon"}">${f.kind==="sent_back"?"Sent back":"Feedback"}</span><span>${E(who(f.author))} · ${fmtD(f.created_at)}</span></div><p>${E(f.message)}</p>${q?`<p class="note">On: ${E(snippet(q))}</p>`:""}<div class="act">${q?`<button class="btn sm pri" data-a="viewq" data-id="${q.id}">Open question</button>`:""}<button class="btn sm" data-a="ackfb" data-id="${f.id}">Mark as read</button></div></div>`}).join("")}${u.length>1?`<button class="btn sm" data-a="ackall">Mark all as read</button>`:""}</section>`}

/* ---------- assignments ---------- */
function asgStats(a){
if(a.kind==="review"){const done=S.act.filter(x=>x.user_id===a.assignee&&x.project_id===a.project_id&&["verified","sent_back"].includes(x.action)&&(!a.fmt||x.fmt===a.fmt)&&x.at>=a.created_at).length;
const wait=S.qs.filter(q=>q.project_id===a.project_id&&q.st==="Submitted"&&q.created_by!==a.assignee&&(!a.fmt||q.fmt===a.fmt)).length;
return {done,line:`${a.qty?`${done} of ${a.qty} reviewed`:`${done} reviewed so far`} · ${wait} waiting in the queue`}}
const qs=S.qs.filter(q=>q.assignment_id===a.id),n=s=>qs.filter(q=>s.includes(q.st)).length,done=n(["Submitted","Verified","Approved"]);
return {done,line:`${done} of ${a.qty} submitted · ${n(["Approved"])} approved · ${n(["Submitted","Verified"])} in review · ${n(["Sent back"])} sent back · ${n(["Draft"])} drafts`}}
function asgCard(a,ad){const p=projOf(a),s=asgStats(a),pct=a.qty?Math.min(100,Math.round(100*s.done/a.qty)):0;
const t=a.kind==="review"?`Edit: ${a.fmt?E(fmtName(a.fmt)):"all question types"}${a.qty?` (target ${a.qty})`:""}`:`Write ${a.qty} × ${E(fmtName(a.fmt))}`;
return `<article class="card asg ${a.kind}"><div class="meta"><span class="chip">${E(p.name)}</span><span class="chip ${a.kind==="review"?"fmt":""}">${a.kind==="review"?"Editor":"Writer"}</span>${due(a.deadline)}${ad?`<span class="chip">${E(who(a.assignee))}</span>`:""}</div><h3>${t}${a.topic?` on <em>${E(a.topic)}</em>`:""} <small>${a.kind==="write"?E(a.df):""}</small></h3>${a.notes?`<p class="note">${E(a.notes)}</p>`:""}${a.qty?`<div class="prog"><i style="width:${pct}%"></i></div>`:""}<p class="note">${s.line}</p><div class="act">${!ad&&a.kind==="write"?`<button class="btn pri sm" data-a="newq" data-id="${a.id}">Add a question</button><button class="btn sm" data-a="bulk" data-id="${a.id}">Bulk upload (CSV)</button>`:""}${ad?`<button class="btn sm" data-a="asgedit" data-id="${a.id}">Edit</button><button class="btn bad sm" data-a="delasg" data-id="${a.id}">${S.delId===a.id?"Sure? Remove":"Remove"}</button>`:""}</div></article>`}

/* ---------- activity tables (admin) ---------- */
function actRows(){const since=new Date(Date.now()-S.af.days*864e5).toLocaleDateString("en-CA");return S.act.filter(x=>x.day>=since&&(!S.af.project||x.project_id===S.af.project)&&(!S.af.user||x.user_id===S.af.user))}
const ACT=["created","edited","submitted","verified","sent_back","approved"];
function aggBy(rows,kf){const m=new Map();for(const r of rows){if(!ACT.includes(r.action))continue;const k=kf(r);let o=m.get(k.id);if(!o){o={...k,created:0,edited:0,submitted:0,verified:0,sent_back:0,approved:0};m.set(k.id,o)}o[r.action]++}return [...m.values()]}
const cells=o=>ACT.map(k=>`<td class="n">${o[k]||"·"}</td>`).join("");
const head=first=>`<tr>${first}<th class="n">Created</th><th class="n">Edited</th><th class="n">Submitted</th><th class="n">Verified</th><th class="n">Sent back</th><th class="n">Approved</th></tr>`;
function miniChart(rows,n){const days=[];for(let i=n-1;i>=0;i--)days.push(new Date(Date.now()-i*864e5).toLocaleDateString("en-CA"));
const tot=days.map(d=>rows.filter(r=>r.day===d&&ACT.includes(r.action)).length),mx=Math.max(1,...tot);
return `<div class="chart" aria-label="Actions per day">${tot.map((k,i)=>`<div style="height:${Math.round(100*k/mx)}%" title="${days[i]}: ${k}">${days.length<=14?`<span>${days[i].slice(8)}</span>`:""}</div>`).join("")}</div>`}
function actPanel(){const rows=actRows(),team=S.profiles.filter(p=>p.role!=="none"),nm=o=>E(pById(o.uid)?who(o.uid):o.email);
const daily=aggBy(rows,r=>({id:r.day+r.user_id,day:r.day,uid:r.user_id,email:r.user_email})).sort((a,b)=>b.day.localeCompare(a.day)||a.email.localeCompare(b.email));
const ppl=aggBy(rows,r=>({id:r.user_id,uid:r.user_id,email:r.user_email})).sort((a,b)=>a.email.localeCompare(b.email));
return `<div class="grid"><div><label class="lbl">Period</label><select data-af="days">${[7,14,30,90].map(d=>`<option value="${d}" ${S.af.days===d?"selected":""}>Last ${d} days</option>`).join("")}</select></div><div><label class="lbl">Project</label><select data-af="project"><option value="">All projects</option>${S.projects.map(p=>`<option value="${p.id}" ${S.af.project===p.id?"selected":""}>${E(p.name)}</option>`).join("")}</select></div><div><label class="lbl">Person</label><select data-af="user"><option value="">Everyone</option>${team.map(p=>`<option value="${p.id}" ${S.af.user===p.id?"selected":""}>${E(p.name||p.email)}</option>`).join("")}</select></div></div>`
+miniChart(rows,Math.min(S.af.days,30))
+`<h3>By person</h3><div class="scroll"><table>${head("<th>Person</th>")}${ppl.map(o=>`<tr><td>${nm(o)}</td>${cells(o)}</tr>`).join("")||`<tr><td colspan="7" class="empty">No activity in this period.</td></tr>`}</table></div>`
+`<h3 style="margin-top:16px">Day by day</h3><div class="scroll"><table>${head("<th>Day</th><th>Person</th>")}${daily.map(o=>`<tr><td>${fmtD(o.day)}</td><td>${nm(o)}</td>${cells(o)}</tr>`).join("")||`<tr><td colspan="8" class="empty">No activity in this period.</td></tr>`}</table></div>`}

/* ---------- dashboards ---------- */
function dashAdmin(){const c=s=>S.qs.filter(q=>q.st===s).length;
const proj=S.projects.map(p=>{const w=S.asg.filter(a=>a.project_id===p.id&&a.kind==="write"),qs=S.qs.filter(q=>q.project_id===p.id),n=s=>qs.filter(q=>s.includes(q.st)).length;
return `<tr><td><a href="#" data-a="openproj" data-id="${p.id}">${E(p.name)}</a></td><td><span class="chip">${p.status}</span></td><td>${fmtD(p.deadline)}</td><td class="n">${w.reduce((s,a)=>s+(a.qty||0),0)}</td><td class="n">${n(["Submitted","Verified","Approved"])}</td><td class="n">${n(["Verified","Approved"])}</td><td class="n">${n(["Approved"])}</td><td class="n">${n(["Sent back"])}</td></tr>`}).join("");
return `<h2>Overview</h2><div class="stats">${stat(S.projects.filter(p=>p.status==="Active").length,"Active projects")}${stat(c("Submitted"),"Waiting for an editor",1)}${stat(c("Verified"),"Waiting for your approval",1)}${stat(c("Approved"),"Approved in total")}${stat(c("Sent back"),"Sent back")}</div>`
+fbPanel()+`<h2>Needs your approval</h2>`+qlist(S.qs.filter(q=>q.st==="Verified"),30)
+`<h2>Projects at a glance</h2><div class="scroll"><table><tr><th>Project</th><th>Status</th><th>Deadline</th><th class="n">Required</th><th class="n">Submitted</th><th class="n">Verified</th><th class="n">Approved</th><th class="n">Sent back</th></tr>${proj||`<tr><td colspan="8" class="empty">No projects yet. Create one under Projects.</td></tr>`}</table></div>`
+`<h2>Team activity</h2>`+actPanel()}
function progressPanel(){const mine=S.qs.filter(q=>q.created_by===me()),c=s=>mine.filter(q=>s.includes(q.st)).length,sub=c(["Submitted","Verified","Approved","Sent back"]),myv=S.qs.filter(q=>q.verified_by===S.user.email),vc=s=>myv.filter(q=>q.st===s).length,rows=S.act.filter(x=>x.user_id===me());
const rate=sub?Math.round(100*c(["Approved"])/sub):0;
return `<h2>My progress</h2><div class="stats">${stat(mine.length,"Questions written")}${stat(c(["Approved"]),"Approved")}${stat(c(["Submitted","Verified"]),"In review")}${stat(c(["Sent back"]),"Sent back to fix",1)}${stat(c(["Draft"]),"Drafts")}${stat(rate+"%","Approval rate")}</div>`
+(isReviewer()?`<div class="stats">${stat(myv.length,"Verified by me")}${stat(vc("Approved"),"Of those approved")}${stat(vc("Sent back"),"Returned by admin")}${stat(S.act.filter(x=>x.user_id===me()&&x.action==="sent_back").length,"Sent back by me (90 days)")}</div>`:"")
+`<p class="note" style="margin-top:12px">Your activity, last 14 days</p>`+miniChart(rows,14)}
function dashMember(){const wa=myAsg().filter(a=>a.kind==="write"),ra=myAsg().filter(a=>a.kind==="review"),mine=S.qs.filter(q=>q.created_by===me()),fix=mine.filter(q=>q.st==="Sent back");
const queue=S.qs.filter(q=>q.st==="Submitted"&&q.created_by!==me()&&canRev(q)),mineV=S.qs.filter(q=>q.verified_by===S.user.email&&q.created_by!==me());
let h=fbPanel();
h+=`<h2>Writing</h2>`+(wa.length?wa.map(a=>asgCard(a)).join(""):`<p class="empty">No writing assignments right now. Work assigned to you will appear here.</p>`);
if(fix.length)h+=`<h2>Needs your attention</h2>`+qlist(fix,20);
if(ra.length||isReviewer()){const f=S.mtab==="queue"?queue:mineV;
h+=`<h2>Editing</h2>`+(ra.length?ra.map(a=>asgCard(a)).join(""):`<p class="empty">No active editing assignments.</p>`)+`<div class="stats">${stat(queue.length,"Waiting for me",1)}${stat(mineV.length,"Verified by me")}</div>`+tabs(S.mtab,[["queue","Review queue",queue.length],["mine","Verified by me",mineV.length]],"mtab")+qlist(f,30)}
return h}

/* ---------- projects ---------- */
function vProjects(){const cards=S.projects.map(p=>{const w=S.asg.filter(a=>a.project_id===p.id&&a.kind==="write"),req=w.reduce((s,a)=>s+(a.qty||0),0),qs=S.qs.filter(q=>q.project_id===p.id),del=qs.filter(q=>["Submitted","Verified","Approved"].includes(q.st)).length,ap=qs.filter(q=>q.st==="Approved").length,pct=req?Math.min(100,Math.round(100*del/req)):0;
return `<article class="card asg"><div class="meta"><span class="chip">${p.status}</span>${due(p.deadline)}${p.client?`<span>${E(p.client)}</span>`:""}</div><h3>${E(p.name)}</h3>${p.description?`<p class="note">${E(p.description)}</p>`:""}<div class="prog"><i style="width:${pct}%"></i></div><p class="note">${del} of ${req} required questions submitted · ${ap} approved · ${pl(S.asg.filter(a=>a.project_id===p.id).length,"assignment")}</p><div class="act"><button class="btn pri sm" data-a="openproj" data-id="${p.id}">Open</button></div></article>`}).join("");
return `<h2>Projects</h2><details class="card" ${S.projects.length?"":"open"}><summary><b>+ New project</b></summary><div class="grid two" style="margin-top:10px"><div class="row"><label for="p_name">Project name</label><input id="p_name"></div><div class="row"><label for="p_client">Client <small>(optional)</small></label><input id="p_client"></div><div class="row"><label for="p_dl">Deadline</label><input id="p_dl" type="date"></div><div class="row"><label for="p_desc">Description <small>(optional)</small></label><input id="p_desc"></div></div><button class="btn pri" data-a="mkproj">Create project</button><p class="note" style="margin-top:8px">New projects start in Planning, hidden from the team. Open the project to add writers and editors, then approve it to make it live.</p></details>`+(cards||`<p class="empty">No projects yet.</p>`)}
function vProject(){const p=S.projects.find(x=>x.id===S.sel);if(!p)return`<p class="empty">Project not found.</p>`;
const as=S.asg.filter(a=>a.project_id===p.id),eds=as.filter(a=>a.kind==="review"),wr=as.filter(a=>a.kind==="write"),qs=S.qs.filter(q=>q.project_id===p.id),n=s=>qs.filter(q=>s.includes(q.st)).length;
return `<p><a href="#" data-a="go" data-id="projects">← All projects</a></p><div class="meta"><span class="chip">${p.status}</span>${due(p.deadline)}${p.client?`<span>${E(p.client)}</span>`:""}</div><h2 style="margin-top:4px">${E(p.name)}</h2>${p.description?`<p class="note">${E(p.description)}</p>`:""}
<div class="act" style="margin-bottom:12px">${p.status==="Planning"?`<button class="btn pri" data-a="pst" data-id="Active">Approve and activate</button>`:p.status==="Active"?`<button class="btn" data-a="pst" data-id="Completed">Mark completed</button>`:`<button class="btn" data-a="pst" data-id="Active">Reopen</button>`}<button class="btn" data-a="projedit">Edit project</button><button class="btn bad" data-a="delproj">${S.delId===p.id?"Sure? Delete project":"Delete project"}</button></div>
<div class="stats">${stat(n(["Draft"]),"Drafts")}${stat(n(["Submitted"]),"Waiting for an editor")}${stat(n(["Verified"]),"Waiting for approval",1)}${stat(n(["Approved"]),"Approved")}${stat(n(["Sent back"]),"Sent back")}</div>
<h2>Editors on this project</h2><p class="note">An editor sees and reviews the questions of the types you give them. Leave the type as “all” for the whole project. The same person can write on other parts of the project.</p>${eds.map(a=>asgCard(a,1)).join("")||`<p class="empty">No editors yet.</p>`}<button class="btn pri sm" data-a="asgnew" data-id="review">+ Add an editor</button>
<h2>Writers on this project</h2>${wr.map(a=>asgCard(a,1)).join("")||`<p class="empty">No writers yet.</p>`}<button class="btn pri sm" data-a="asgnew" data-id="write">+ Add a writer</button>
<h2>Questions in this project</h2>${qlist(qs,60)}`}
function asgModal(){const a=S.aedit,team=S.profiles.filter(x=>x.role!=="none"),isNew=!a.id;
return `<div class="panel"><h2>${isNew?"Add":"Edit"} ${a.kind==="review"?"an editor":"a writer"}</h2><div class="grid"><div class="row"><label for="a_user">Person</label><select id="a_user">${team.map(x=>`<option value="${x.id}" ${x.id===a.assignee?"selected":""}>${E(x.name||x.email)}</option>`).join("")}</select></div>
<div class="row"><label for="a_kind">Role on this project</label><select id="a_kind"><option value="write" ${a.kind==="write"?"selected":""}>Writer (writes questions)</option><option value="review" ${a.kind==="review"?"selected":""}>Editor (verifies and edits)</option></select></div>
<div class="row"><label for="a_fmt">Question type</label><select id="a_fmt"><option value="">All types</option>${Object.keys(F).map(k=>`<option value="${k}" ${a.fmt===k?"selected":""}>${F[k].n}</option>`).join("")}</select></div>
<div class="row"><label for="a_topic">Topic <small>(writers)</small></label><input id="a_topic" value="${E(a.topic)}" placeholder="e.g. Indian cinema"></div>
<div class="row"><label for="a_df">Difficulty <small>(writers)</small></label><select id="a_df">${["Easy","Medium","Hard"].map(d=>`<option ${a.df===d?"selected":""}>${d}</option>`).join("")}</select></div>
<div class="row"><label for="a_qty">How many <small>(editors: optional target)</small></label><input id="a_qty" type="number" min="1" value="${a.qty||""}"></div>
<div class="row"><label for="a_dl">Deadline</label><input id="a_dl" type="date" value="${E(a.deadline||"")}"></div></div>
<div class="row"><label for="a_notes">Instructions <small>(optional)</small></label><input id="a_notes" value="${E(a.notes)}"></div>
<div class="act"><button class="btn pri" data-a="asgsave">${isNew?"Add":"Save changes"}</button><button class="btn" data-a="close">Cancel</button></div></div>`}
function projModal(){const p=S.pedit;return `<div class="panel"><h2>Edit project</h2><div class="grid two"><div class="row"><label for="e_name">Name</label><input id="e_name" value="${E(p.name)}"></div><div class="row"><label for="e_client">Client</label><input id="e_client" value="${E(p.client)}"></div><div class="row"><label for="e_dl">Deadline</label><input id="e_dl" type="date" value="${E(p.deadline||"")}"></div><div class="row"><label for="e_st">Status</label><select id="e_st">${["Planning","Active","Completed"].map(s=>`<option ${p.status===s?"selected":""}>${s}</option>`).join("")}</select></div></div><div class="row"><label for="e_desc">Description</label><textarea id="e_desc" rows="2">${E(p.description)}</textarea></div><div class="act"><button class="btn pri" data-a="projsave">Save</button><button class="btn" data-a="close">Cancel</button></div></div>`}

/* ---------- question search ---------- */
function qbase(){if(admin())return S.qs;return S.qscope==="review"?S.qs.filter(q=>q.created_by!==me()&&canRev(q)):S.qs.filter(q=>q.created_by===me())}
function qfilter(){const f=S.qf,t=f.text.toLowerCase();return qbase().filter(q=>(!f.project||q.project_id===f.project||(f.project==="none"&&!q.project_id))&&(!f.fmt||q.fmt===f.fmt)&&(!f.topic||(q.topic||"").toLowerCase().includes(f.topic.toLowerCase()))&&(!f.df||q.df===f.df)&&(!f.st||q.st===f.st)&&(!f.by||q.created_by===f.by)&&(!f.from||q.created_at.slice(0,10)>=f.from)&&(!f.to||q.created_at.slice(0,10)<=f.to)&&(!t||JSON.stringify([q.f,q.topic,q.src,q.notes]).toLowerCase().includes(t)))}
const sel=(k,label,opts)=>`<div><label class="lbl">${label}</label><select data-qf="${k}">${opts.map(([v,l])=>`<option value="${E(v)}" ${S.qf[k]===v?"selected":""}>${E(l)}</option>`).join("")}</select></div>`;
function vQuestions(){const base=qbase(),topics=[...new Set(base.map(q=>q.topic).filter(Boolean))].sort(),writers=[...new Set(base.map(q=>q.created_by))];
const scope=!admin()&&isReviewer()?tabs(S.qscope,[["mine","Written by me",S.qs.filter(q=>q.created_by===me()).length],["review","Questions I edit",S.qs.filter(q=>q.created_by!==me()&&canRev(q)).length]],"qscope"):"";
return (admin()?`<h2>Questions</h2>`:progressPanel()+`<h2>Search my questions</h2>`)+scope
+`<div class="act" style="margin:-4px 0 12px">${admin()?`<button class="btn pri" data-a="newq">New question</button><button class="btn" data-a="bulk">Bulk upload (CSV)</button><button class="btn" data-a="import">Import JSON</button>`:""}</div>`
+(admin()?`<details class="card"><summary><b>CSV templates to share with writers</b></summary><p class="note" style="margin-top:8px">One template per question type. Writers fill in the rows and upload them with “Bulk upload”.</p><div class="act">${Object.keys(F).map(k=>`<button class="btn sm" data-a="tpl" data-id="${k}">${F[k].n}</button>`).join("")}</div></details>`:"")
+`<div class="grid"><div><label class="lbl" for="qtext">Search</label><input id="qtext" data-qf="text" value="${E(S.qf.text)}" placeholder="Words in the question or answer"></div>
${sel("project","Project",[["","All projects"],["none","No project"],...S.projects.map(p=>[p.id,p.name])])}${sel("fmt","Type",[["","All types"],...Object.keys(F).map(k=>[k,F[k].n])])}
<div><label class="lbl" for="qtopic">Topic</label><input id="qtopic" data-qf="topic" list="topics" value="${E(S.qf.topic)}"><datalist id="topics">${topics.map(t=>`<option value="${E(t)}">`).join("")}</datalist></div>
${sel("df","Difficulty",[["","Any"],["Easy","Easy"],["Medium","Medium"],["Hard","Hard"]])}${sel("st","Status",[["","Any status"],...ST.map(s=>[s,s])])}
${admin()||S.qscope==="review"?sel("by","Written by",[["","Anyone"],...writers.map(id=>[id,who(id)])]):""}
<div><label class="lbl" for="qfrom">Created from</label><input id="qfrom" type="date" data-qf="from" value="${E(S.qf.from)}"></div><div><label class="lbl" for="qto">Created to</label><input id="qto" type="date" data-qf="to" value="${E(S.qf.to)}"></div></div><div id="qres"></div>`}
function qres(){const a=qfilter(),el=$("#qres");if(!el)return;
el.innerHTML=`<div class="act" style="align-items:center;margin:0 0 10px"><b>${pl(a.length,"question")}</b>${admin()?`<button class="btn sm" data-a="csv" ${a.length?"":"disabled"}>Download CSV (Excel)</button><button class="btn sm" data-a="json" ${a.length?"":"disabled"}>Download JSON</button>`:""}</div>`+qlist(a,100)}
const flat=q=>{const f=q.f||{},o=(s)=>L(s).join(" | ");
switch(q.fmt){case"mcq":return[f.q,L(f.opts).map((x,i)=>String.fromCharCode(65+i)+". "+x).join(" | "),f.ans,""];
case"powered":return[[f.c1,f.c2,f.c3].join("\n"),"",f.ans,f.alt];case"wipeout":return[f.theme,"Correct: "+o(f.yes)+" || Incorrect: "+o(f.no),o(f.yes),""];
case"match":return[f.q||"Match the following",o(f.pairs)+(f.decoys?" || Decoys: "+o(f.decoys):""),o(f.pairs),""];case"connect":return["Connect: "+o(f.items),"",f.ans,f.alt];
default:return[f.q,"",f.ans,f.alt]}};
const cell=v=>{v=String(v==null?"":v);if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
function toCSV(list){const h=["ID","Project","Type","Topic","Difficulty","Status","Question or clues","Options","Answer","Also accept","Source link","Media links","Written by","Created","Verified by","Approved by"];
return [h.map(cell).join(",")].concat(list.map(q=>{const [qq,op,an,alt]=flat(q),p=S.projects.find(x=>x.id===q.project_id);return [q.id,p?p.name:"",fmtName(q.fmt),q.topic,q.df,q.st,qq,op,an,alt,q.src,(q.media||[]).map(m=>m.url).join(" "),who(q.created_by),(q.created_at||"").slice(0,10),q.verified_by,q.approved_by].map(cell).join(",")})).join("\r\n")}
function dl(name,text,type){const b=new Blob([text.startsWith("\ufeff")?text:"\ufeff"+text],{type}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}

/* ---------- team ---------- */
function vTeam(){const ppl=S.profiles,pend=S.invites.filter(i=>!ppl.some(p=>(p.email||"").toLowerCase()===i.email));
const roles=id=>{const as=S.asg.filter(a=>a.assignee===id);return as.length?as.map(a=>`${a.kind==="review"?"Editor":"Writer"}: ${E(projOf(a).name)}${a.fmt?" ("+E(fmtName(a.fmt))+")":""}`).join("<br>"):`<span class="note">No assignments</span>`};
return `<h2>Invite someone</h2><div class="card"><div class="grid"><div class="row"><label for="i_email">Email</label><input id="i_email" type="email"></div><div class="row"><label for="i_name">Name <small>(optional)</small></label><input id="i_name"></div><div class="row"><label for="i_role">Account type</label><select id="i_role"><option value="member">Team member (writer or editor per project)</option><option value="admin">Admin (everything)</option></select></div></div><button class="btn pri" data-a="invite">Invite</button><p class="note" style="margin-top:8px">Whether someone writes or edits is set per project, under Projects. The same person can write on one project and edit on another. After inviting, ask them to open this site, use “Email me an activation link”, and create their password.</p></div>
<h2>Team</h2><div class="scroll"><table><tr><th>Name</th><th>Email</th><th>Account</th><th>Project roles</th></tr>${ppl.map(p=>`<tr><td>${E(p.name||"")}</td><td>${E(p.email)}</td><td>${p.id===me()?`<b>${p.role}</b> (you)`:`<select data-setrole="${p.id}" aria-label="Account type for ${E(p.email)}">${[["admin","Admin"],["member","Team member"],["none","No access"]].map(([r,l])=>`<option value="${r}" ${p.role===r?"selected":""}>${l}</option>`).join("")}</select>`}</td><td>${roles(p.id)}</td></tr>`).join("")}</table></div>
${pend.length?`<h2>Invited, not signed in yet</h2><div class="scroll"><table><tr><th>Email</th><th>Account</th><th></th></tr>${pend.map(i=>`<tr><td>${E(i.email)}</td><td>${i.role==="admin"?"Admin":"Team member"}</td><td><button class="btn sm bad" data-a="rminvite" data-id="${E(i.email)}">Cancel invite</button></td></tr>`).join("")}</table></div>`:""}`}

/* ---------- dialogs ---------- */
const li=(k,v,i)=>`<div class="li"><span class="ltr">${k==="opts"?String.fromCharCode(65+i):i+1}</span><input data-li="${k}" value="${E(v)}" aria-label="${k==="opts"?"Option "+String.fromCharCode(65+i):"Item "+(i+1)}"></div>`;
function field([k,l,t,o,n,mx],f){const lab=`<label${t==="text"||t==="area"?` for="f_${k}"`:` class="lbl"`}>${l}${o?" <small>(optional)</small>":""}</label>`,v=f[k]||"";
if(t==="text")return `<div class="row">${lab}<input id="f_${k}" value="${E(v)}"></div>`;
if(t==="area")return `<div class="row">${lab}<textarea id="f_${k}" rows="3">${E(v)}</textarea></div>`;
if(t==="list"){const vs=L(v),c=Math.max(n||3,vs.length),m=Math.max(mx||c,c);return `<div class="row">${lab}<div data-list="${k}" data-max="${m}">${Array.from({length:c},(_,i)=>li(k,vs[i]||"",i)).join("")}</div>${m>c?`<button type="button" class="btn sm" data-a="addli" data-id="${k}">+ Add another</button>`:""}</div>`}
if(t==="pairs"){const vs=L(v).map(x=>{const i=x.indexOf("=");return i<0?[x,""]:[x.slice(0,i).trim(),x.slice(i+1).trim()]});return `<div class="row">${lab}${Array.from({length:Math.max(n||6,vs.length)},(_,i)=>`<div class="pr" data-pr="${k}"><input placeholder="Clue ${i+1}" value="${E((vs[i]||[])[0]||"")}" aria-label="Clue ${i+1}"><input placeholder="Answer in Column B" value="${E((vs[i]||[])[1]||"")}" aria-label="Answer ${i+1}"></div>`).join("")}</div>`}
const vs=L(f.opts),c=Math.max(4,vs.length),ix=Math.max(0,vs.indexOf(f.ans));
return `<div class="row"><label class="lbl">Options <small>4 to start. Add more if needed.</small></label><div data-list="opts" data-max="8">${Array.from({length:c},(_,i)=>li("opts",vs[i]||"",i)).join("")}</div>${c<8?`<button type="button" class="btn sm" data-a="addli" data-id="opts">+ Add another option</button>`:""}</div><div class="row"><label for="correct">Correct option</label><select id="correct">${Array.from({length:c},(_,i)=>`<option value="${i}" ${i===ix?"selected":""}>${String.fromCharCode(65+i)}. ${E(vs[i]||"")}</option>`).join("")}</select></div>`}
const mediaEdit=m=>(m||[]).map((x,i)=>`<div class="li"><span class="ltr">${{image:"▣",audio:"♪",video:"▶",link:"↗"}[x.kind]||"↗"}</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(x.caption||x.url)}</span><button type="button" class="btn sm bad" data-a="rmmedia" data-id="${i}">Remove</button></div>`).join("")
+`<div class="grid two" style="margin-top:6px"><div><input id="murl" placeholder="Paste a link (Drive, YouTube, image URL)" aria-label="Media link"></div><div><input id="mcap" placeholder="Short label (optional)" aria-label="Media label"></div></div><div class="act"><button type="button" class="btn sm" data-a="addmedia">Add link</button><label class="btn sm" style="margin:0">Upload a file<input id="mfile" type="file" hidden accept="image/*,audio/*,video/*,application/pdf"></label></div>`;
function editorHTML(){const e=S.edit,A=e.assignment_id&&S.asg.find(a=>a.id===e.assignment_id),lock=!!(A&&A.fmt)||!e.isNew,canSubmit=e.isNew||(e.created_by===me()&&["Draft","Sent back"].includes(e.st));
const proj=A?`<p class="note">For <b>${E(projOf(A).name)}</b>: write ${A.qty} × ${E(fmtName(A.fmt))}${A.topic?" on "+E(A.topic):""}${A.deadline?", due "+fmtD(A.deadline):""}.</p>`:(e.isNew&&admin()?`<div class="row"><label for="projSel">Project</label><select id="projSel"><option value="">No project</option>${S.projects.map(p=>`<option value="${p.id}" ${e.project_id===p.id?"selected":""}>${E(p.name)}</option>`).join("")}</select></div>`:"");
return `<div class="panel"><h2>${e.isNew?"New":"Edit"} question</h2>${proj}<div class="row"><label for="fmtSel">Question type</label><select id="fmtSel" ${lock?"disabled":""}>${Object.keys(F).map(k=>`<option value="${k}" ${k===e.fmt?"selected":""}>${F[k].n}</option>`).join("")}</select></div>${F[e.fmt].f.map(x=>field(x,e.f||{})).join("")}
<div class="grid two"><div class="row"><label for="topic">Topic</label><input id="topic" value="${E(e.topic)}"></div><div class="row"><label for="df2">Difficulty</label><select id="df2">${["Easy","Medium","Hard"].map(d=>`<option ${d===e.df?"selected":""}>${d}</option>`).join("")}</select></div></div>
<div class="row"><label for="src">Source link <small>the page that proves the answer. Required to submit.</small></label><input id="src" type="url" placeholder="https://" value="${E(e.src)}"></div>
<div class="row"><label for="notes">Notes for the reviewer <small>(optional)</small></label><input id="notes" value="${E(e.notes)}"></div>
<div class="row"><label class="lbl">Media <small>images, audio, video or links the admin can use in slides</small></label><div id="mbox">${mediaEdit(e.media)}</div></div>
<div class="act"><button class="btn" data-a="save">${canSubmit?"Save draft":"Save changes"}</button>${canSubmit?`<button class="btn pri" data-a="savesub">${e.st==="Sent back"?"Save and resubmit":"Save and submit for review"}</button>`:""}<button class="btn" data-a="close">Cancel</button></div></div>`}
function evalBulk(){const b=S.bulk;if(!b.text)return null;const r=rowsToQuestions(b.fmt,b.text);if(r.missing.length)return {missing:r.missing,ok:[],bad:[],skipped:0};
const ok=[],bad=[];for(const it of r.items){const all=check({...it.q,st:"Draft"}),errs=all.filter(x=>x!=="No source link");(errs.length?bad:ok).push({...it,errs,subErr:all.includes("No source link")})}
return {ok,bad,skipped:r.skipped,missing:[]}}
function bulkHTML(){const b=S.bulk,A=b.assignment_id&&S.asg.find(a=>a.id===b.assignment_id),lock=!!(A&&A.fmt),r=b.res,n=r?r.ok.length:0;
const res=!r?`<p class="note">Choose a file and it will be checked before anything is saved.</p>`:r.missing.length?`<p class="note back">This file is missing columns: <b>${r.missing.map(E).join(", ")}</b>. Download the template for this type and copy your rows into it.</p>`
:`<p><b>${n}</b> ready to upload · <b>${r.bad.length}</b> need fixing${r.skipped?` · ${r.skipped} example row skipped`:""}</p>${r.bad.length?`<div class="note back">${r.bad.slice(0,12).map(x=>`Row ${x.row}: ${E(x.errs[0])}`).join("<br>")}${r.bad.length>12?`<br>…and ${r.bad.length-12} more`:""}<br>Fix these rows in your file and upload again, or upload the ready rows now and add the rest later.</div>`:""}${n&&r.ok.some(x=>x.subErr)?`<p class="note">${r.ok.filter(x=>x.subErr).length} ready rows have no source link. They can be uploaded as drafts but not submitted.</p>`:""}`;
return `<div class="panel"><h2>Bulk upload from CSV</h2>${A?`<p class="note">For <b>${E(projOf(A).name)}</b>: write ${A.qty} × ${E(fmtName(A.fmt))}${A.topic?" on "+E(A.topic):""}.</p>`:(admin()?`<div class="row"><label for="bproj">Project</label><select id="bproj"><option value="">No project</option>${S.projects.map(p=>`<option value="${p.id}" ${b.project_id===p.id?"selected":""}>${E(p.name)}</option>`).join("")}</select></div>`:"")}
<div class="row"><label for="bfmt">Question type in this file</label><select id="bfmt" ${lock?"disabled":""}>${Object.keys(F).map(k=>`<option value="${k}" ${k===b.fmt?"selected":""}>${F[k].n}</option>`).join("")}</select></div>
<div class="act" style="margin-bottom:10px"><button class="btn sm" data-a="tpl" data-id="${b.fmt}">Download the ${E(fmtName(b.fmt))} template</button></div>
<div class="row"><label for="bfile">CSV file ${b.file?`<small>(${E(b.file)})</small>`:""}</label><input type="file" id="bfile" accept=".csv,text/csv"></div>${res}
<div class="act"><button class="btn" data-a="bulkgo" data-id="draft" ${n?"":"disabled"}>Upload ${n} as drafts</button><button class="btn pri" data-a="bulkgo" data-id="submit" ${n?"":"disabled"}>Upload and submit for review</button><button class="btn" data-a="close">Cancel</button></div></div>`}
const ioHTML=()=>`<div class="panel"><h2>Import questions (JSON)</h2><p class="note">Choose a JSON file exported from this app, or the starter file (xm_question_import.json).</p><input type="file" id="fl" accept=".json,application/json" style="margin-bottom:8px"><textarea id="io" rows="6" aria-label="Import data"></textarea><div class="act"><button class="btn pri" data-a="doimport">Add to the question bank</button><button class="btn" data-a="close">Close</button></div></div>`;
const pwHTML=()=>`<div class="panel"><h2>Change password</h2><form id="pwForm"><div class="row"><label for="pw1">New password <small>(at least 8 characters)</small></label><input id="pw1" type="password" autocomplete="new-password" required minlength="8"></div><div class="row"><label for="pw2">Repeat it</label><input id="pw2" type="password" autocomplete="new-password" required minlength="8"></div><div class="act"><button class="btn pri" type="submit">Save password</button><button type="button" class="btn" data-a="close">Cancel</button></div></form></div>`;
function renderModal(){const m=$("#modal");let h="";
if(S.edit)h=editorHTML();else if(S.bulk)h=bulkHTML();else if(S.aedit)h=asgModal();else if(S.pedit)h=projModal();else if(S.pw)h=pwHTML();else if(S.io)h=ioHTML();
else if(S.viewq){const q=S.qs.find(x=>x.id===S.viewq);h=q?`<div class="panel">${qcard(q)}<div class="act" style="margin-top:10px"><button class="btn" data-a="close">Close</button></div></div>`:""}
m.innerHTML=h;m.hidden=!h}
function collect(){const e=S.edit;if(!e)return;const f={};
for(const [k,l,t] of F[e.fmt].f){
if(t==="text"||t==="area"){const x=$("#f_"+k);if(x)f[k]=x.value.trim()}
else if(t==="list")f[k]=$$(`[data-li="${k}"]`).map(i=>i.value.trim()).filter(Boolean).join("\n");
else if(t==="pairs")f[k]=$$(`[data-pr="${k}"]`).map(r=>{const [a,b]=[...r.querySelectorAll("input")].map(i=>i.value.trim());return a||b?`${a} = ${b}`:""}).filter(Boolean).join("\n");
else if(t==="mcq"){const xs=$$('[data-li="opts"]').map(i=>i.value.trim()),ix=+($("#correct")||{value:0}).value;f.opts=xs.filter(Boolean).join("\n");f.ans=xs[ix]||""}}
e.f=f;e.topic=$("#topic").value.trim();e.df=$("#df2").value;e.src=$("#src").value.trim();e.notes=$("#notes").value.trim();const p=$("#projSel");if(p)e.project_id=p.value||null}
function syncCorrect(){const s=$("#correct");if(!s)return;const cur=+s.value||0;s.innerHTML=$$('[data-li="opts"]').map((i,n)=>`<option value="${n}">${String.fromCharCode(65+n)}. ${E(i.value.trim())}</option>`).join("");s.value=String(cur)}
async function saveEdit(submit){collect();const e=S.edit;
if(submit){const p=check({...e});if(p.length)throw new Error("Before submitting: "+p[0]+".")}
const content={fmt:e.fmt,f:e.f,topic:e.topic,df:e.df,src:e.src,notes:e.notes,media:e.media||[]};
if(e.isNew){const row={...content,project_id:e.project_id||null,assignment_id:e.assignment_id||null,st:submit?"Submitted":"Draft"};const {data,error}=await sb.from("questions").insert(row).select().single();if(error)throw error;S.qs.unshift(data)}
else{const old=S.qs.find(x=>x.id===e.id),row={...content},changed=JSON.stringify([old.f,old.src,old.media])!==JSON.stringify([e.f,e.src,e.media]);
if(submit)row.st="Submitted";else if(old.st==="Verified"&&changed)row.st="Submitted";
const {data,error}=await sb.from("questions").update(row).eq("id",e.id).select().single();if(error)throw error;S.qs[S.qs.findIndex(x=>x.id===e.id)]=data;
if(submit)await ack(S.feedback.filter(f=>f.question_id===e.id&&f.to_user===me()&&!f.ack_at).map(f=>f.id))}
S.act=await fetchAct();S.edit=null;toast(submit?"Submitted for review.":"Saved.");render()}
async function upload(file){if(!file)return;if(file.size>20*1048576)throw new Error("That file is over 20 MB. Upload it to Drive and paste the link instead.");
const path=`${S.user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g,"_")}`,{error}=await sb.storage.from("media").upload(path,file,{contentType:file.type||undefined});if(error)throw error;
const url=sb.storage.from("media").getPublicUrl(path).data.publicUrl;S.edit.media=(S.edit.media||[]).concat({url,caption:file.name,kind:kindOf(url,file.type)});$("#mbox").innerHTML=mediaEdit(S.edit.media)}
const blankAsg=(kind,pid)=>({project_id:pid,assignee:"",kind,fmt:"",topic:"",df:"Medium",qty:"",deadline:"",notes:""});

/* ---------- actions ---------- */
async function act(a,id,el){const q=S.qs.find(x=>x.id===id),now=new Date().toISOString(),keepDel=["del","delasg","delproj"];
switch(a){
case"theme":cycleTheme();return;
case"go":S.view=id;S.sel=null;S.delId=null;S.fbBox=null;window.scrollTo(0,0);break;
case"openproj":S.sel=id;S.view="project";S.delId=null;window.scrollTo(0,0);break;
case"ctab":S.ctab=id;break;case"mtab":S.mtab=id;break;
case"qscope":S.qscope=id;S.qf.by="";break;
case"out":await sb.auth.signOut();return;
case"pwmodal":S.pw=true;break;
case"newq":{const A=S.asg.find(x=>x.id===id);S.edit=A?{isNew:1,fmt:A.fmt||"mcq",f:{},topic:A.topic||"",df:A.df||"Medium",src:"",notes:"",media:[],project_id:A.project_id,assignment_id:A.id}:{isNew:1,fmt:"mcq",f:{},topic:"",df:"Medium",src:"",notes:"",media:[],project_id:null,assignment_id:null};break}
case"edit":S.viewq=null;S.edit=JSON.parse(JSON.stringify(q));S.edit.media=S.edit.media||[];break;
case"viewq":S.viewq=id;break;
case"close":S.edit=S.io=S.bulk=S.aedit=S.pedit=S.viewq=null;S.pw=false;break;
case"save":await saveEdit(false);return;
case"savesub":await saveEdit(true);return;
case"addli":{const c=$(`[data-list="${id}"]`),n=c.children.length;if(n<+c.dataset.max){c.insertAdjacentHTML("beforeend",li(id,"",n));if(id==="opts")syncCorrect();if(n+1>=+c.dataset.max)el.remove()}return}
case"addmedia":{const u=$("#murl").value.trim();if(!isUrl(u))throw new Error("Paste a full link starting with https://");S.edit.media=(S.edit.media||[]).concat({url:u,caption:$("#mcap").value.trim(),kind:kindOf(u)});$("#mbox").innerHTML=mediaEdit(S.edit.media);return}
case"rmmedia":S.edit.media.splice(+id,1);$("#mbox").innerHTML=mediaEdit(S.edit.media);return;
case"submit":{const p=check(q);if(p.length)throw new Error("Before submitting: "+p[0]+". Open Edit to fix it.");await upd(id,{st:"Submitted"});await ack(S.feedback.filter(f=>f.question_id===id&&f.to_user===me()&&!f.ack_at).map(f=>f.id));toast("Submitted for review.");break}
case"verify":await upd(id,{st:"Verified",verified_by:S.user.email,verified_at:now,review_note:""});toast("Marked as verified.");break;
case"approve":await upd(id,{st:"Approved",approved_by:S.user.email,approved_at:now});toast("Approved.");break;
case"sbstart":S.fbBox={id,mode:"sendback"};break;case"cmstart":S.fbBox={id,mode:"comment"};break;case"cancelfb":S.fbBox=null;break;
case"dofb":{const box=S.fbBox,txt=($("#fbtext")||{value:""}).value.trim();if(!txt)throw new Error("Write the feedback first.");let to=[q.created_by];
if(admin()){to=[];if($("#fb_w")&&$("#fb_w").checked)to.push(q.created_by);const v=$("#fb_v");if(v&&v.checked){const vp=S.profiles.find(p=>(p.email||"").toLowerCase()===(q.verified_by||"").toLowerCase());if(vp)to.push(vp.id)}if(!to.length)throw new Error("Choose who should receive it.")}
const {error}=await sb.rpc("give_feedback",{p_question:id,p_note:txt,p_to:to,p_send_back:box.mode==="sendback"});if(error)throw error;S.fbBox=null;await reloadQs();toast(box.mode==="sendback"?"Sent back with your feedback.":"Feedback sent.");break}
case"ackfb":await ack([id]);break;
case"ackall":await ack(unread().map(f=>f.id));break;
case"del":if(S.delId===id){const {error}=await sb.from("questions").delete().eq("id",id);if(error)throw error;S.qs=S.qs.filter(x=>x.id!==id);S.delId=null}else S.delId=id;break;
case"mkproj":{const name=$("#p_name").value.trim();if(!name)throw new Error("Give the project a name.");const {data,error}=await sb.from("projects").insert({name,client:$("#p_client").value.trim(),description:$("#p_desc").value.trim(),deadline:$("#p_dl").value||null}).select().single();if(error)throw error;S.projects.unshift(data);S.sel=data.id;S.view="project";break}
case"pst":{const {data,error}=await sb.from("projects").update({status:id}).eq("id",S.sel).select().single();if(error)throw error;S.projects[S.projects.findIndex(x=>x.id===S.sel)]=data;toast(id==="Active"?"Project is live. The team can see their work now.":"Project updated.");break}
case"projedit":S.pedit={...S.projects.find(x=>x.id===S.sel)};break;
case"projsave":{const name=$("#e_name").value.trim();if(!name)throw new Error("Give the project a name.");const {data,error}=await sb.from("projects").update({name,client:$("#e_client").value.trim(),description:$("#e_desc").value.trim(),deadline:$("#e_dl").value||null,status:$("#e_st").value}).eq("id",S.pedit.id).select().single();if(error)throw error;S.projects[S.projects.findIndex(x=>x.id===S.pedit.id)]=data;S.pedit=null;toast("Project saved.");break}
case"delproj":if(S.delId===S.sel){const {error}=await sb.from("projects").delete().eq("id",S.sel);if(error)throw error;S.projects=S.projects.filter(x=>x.id!==S.sel);S.asg=S.asg.filter(x=>x.project_id!==S.sel);S.view="projects";S.sel=null;S.delId=null}else S.delId=S.sel;break;
case"asgnew":S.aedit=blankAsg(id,S.sel);break;
case"asgedit":S.aedit={...S.asg.find(x=>x.id===id)};break;
case"asgsave":{const u=$("#a_user").value,kind=$("#a_kind").value,qty=+$("#a_qty").value||null;if(!u)throw new Error("Choose a person.");if(kind==="write"&&!qty)throw new Error("Enter how many questions this writer should produce.");
const row={assignee:u,kind,fmt:$("#a_fmt").value||null,topic:$("#a_topic").value.trim(),df:$("#a_df").value,qty,deadline:$("#a_dl").value||null,notes:$("#a_notes").value.trim()},A=S.aedit;
if(A.id){const {data,error}=await sb.from("assignments").update(row).eq("id",A.id).select().single();if(error)throw error;S.asg[S.asg.findIndex(x=>x.id===A.id)]=data}
else{const {data,error}=await sb.from("assignments").insert({...row,project_id:A.project_id}).select().single();if(error)throw error;S.asg.unshift(data)}
S.aedit=null;toast("Saved.");break}
case"delasg":if(S.delId===id){const {error}=await sb.from("assignments").delete().eq("id",id);if(error)throw error;S.asg=S.asg.filter(x=>x.id!==id);S.delId=null}else S.delId=id;break;
case"invite":{const email=$("#i_email").value.trim();if(!/^\S+@\S+\.\S+$/.test(email))throw new Error("Enter a valid email.");const {error}=await sb.rpc("invite_user",{p_email:email,p_role:$("#i_role").value,p_name:$("#i_name").value.trim()||null});if(error)throw error;await loadAll();toast("Invited. Ask them to open this site and choose “Email me an activation link” with "+email+".");break}
case"rminvite":{const {error}=await sb.from("invites").delete().eq("email",id);if(error)throw error;S.invites=S.invites.filter(x=>x.email!==id);break}
case"import":S.io=1;break;
case"doimport":{let r;try{r=JSON.parse($("#io").value);if(!Array.isArray(r)||r.some(x=>!F[x.fmt]||!x.f))throw 0}catch(_){throw new Error("That isn’t a valid list of questions. Choose the full JSON file.")}
for(let i=0;i<r.length;i+=100){const {error}=await sb.from("questions").insert(r.slice(i,i+100).map(x=>({fmt:x.fmt,f:x.f,topic:x.topic||"",df:x.df||"Medium",st:ST.includes(x.st)?x.st:"Draft",src:x.src||"",notes:x.notes||"",media:x.media||[]})));if(error)throw error}
await reloadQs();S.io=null;toast("Imported "+r.length+" questions.");break}
case"csv":dl(`xm-questions-${todayS()}.csv`,toCSV(qfilter()),"text/csv;charset=utf-8");return;
case"json":dl(`xm-questions-${todayS()}.json`,JSON.stringify(qfilter().map(({id,fmt,f,topic,df,st,src,notes,media})=>({id,fmt,f,topic,df,st,src,notes,media})),null,1),"application/json");return;
case"tpl":dl(`xm-template-${id}.csv`,template(id),"text/csv;charset=utf-8");return;
case"bulk":{const A=S.asg.find(x=>x.id===id);S.bulk={assignment_id:A?A.id:"",project_id:A?A.project_id:"",fmt:(A&&A.fmt)||"mcq",file:"",text:"",res:null};break}
case"bulkgo":{const b=S.bulk,r=b.res,A=b.assignment_id&&S.asg.find(x=>x.id===b.assignment_id),submit=id==="submit";if(!r||!r.ok.length)throw new Error("Choose a file with at least one valid row first.");
if(!admin()&&!b.assignment_id)throw new Error("Open Bulk upload from one of your writing assignments.");
const rows=r.ok,draftOnly=submit?rows.filter(x=>x.subErr).length:0;
if(rows.length>300)throw new Error("Please upload at most 300 questions at a time.");
const payload=rows.map(x=>({fmt:x.q.fmt,f:x.q.f,topic:x.q.topic||(A?A.topic:"")||"",df:x.q.df,src:x.q.src,notes:x.q.notes,media:x.q.media,assignment_id:b.assignment_id||null,project_id:b.assignment_id?null:(b.project_id||null),st:submit&&!x.subErr?"Submitted":"Draft"}));
for(let i=0;i<payload.length;i+=100){const {error}=await sb.from("questions").insert(payload.slice(i,i+100));if(error)throw error}
await reloadQs();S.bulk=null;toast(submit?`${rows.length-draftOnly} submitted for review${draftOnly?`, ${draftOnly} saved as drafts because they have no source link`:""}.`:`${rows.length} saved as drafts.`);break}
case"sendlink":{const em=$("#em").value.trim();if(!em)throw new Error("Enter your email first.");$("#amsg").textContent="Checking…";
const {data:ok,error:e1}=await sb.rpc("is_invited",{p_email:em});if(e1)throw e1;if(!ok){$("#amsg").textContent="This email has not been invited. Ask an admin to invite you.";return}
const {error}=await sb.auth.signInWithOtp({email:em,options:{shouldCreateUser:true,emailRedirectTo:location.origin}});$("#amsg").textContent=error?"Could not send the link: "+error.message:"Check your inbox. Open the link, then choose your password.";return}
case"forgot":{const em=$("#em").value.trim();if(!em)throw new Error("Enter your email first.");const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin});$("#amsg").textContent=error?"Could not send the email: "+error.message:"If that email has an account, a reset link is on its way.";return}
}
if(!keepDel.includes(a))S.delId=null;
render()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;if(b.tagName==="A")e.preventDefault();run(()=>act(b.dataset.a,b.dataset.id,b))});
document.addEventListener("input",e=>{const t=e.target;if(t.dataset.qf){S.qf[t.dataset.qf]=t.value;qres()}else if(t.dataset.li==="opts")syncCorrect()});
document.addEventListener("change",e=>{const t=e.target;
if(t.dataset.qf){S.qf[t.dataset.qf]=t.value;qres()}
else if(t.dataset.af){S.af[t.dataset.af]=t.dataset.af==="days"?+t.value:t.value;render()}
else if(t.dataset.setrole)run(async()=>{const {error}=await sb.from("profiles").update({role:t.value}).eq("id",t.dataset.setrole);if(error)throw error;const p=pById(t.dataset.setrole);p.role=t.value;if(t.value==="none"&&p.email)await sb.from("invites").delete().eq("email",p.email.toLowerCase());toast("Account updated.");render()});
else if(t.id==="fmtSel"){collect();S.edit.fmt=t.value;S.edit.f={};renderModal()}
else if(t.id==="mfile")run(()=>upload(t.files[0]));
else if(t.id==="bfmt"){S.bulk.fmt=t.value;S.bulk.res=evalBulk();renderModal()}
else if(t.id==="bproj")S.bulk.project_id=t.value;
else if(t.id==="bfile"){const f=t.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{S.bulk.text=String(r.result);S.bulk.file=f.name;S.bulk.res=evalBulk();renderModal()};r.readAsText(f)}
else if(t.id==="fl"){const r=new FileReader();r.onload=()=>{$("#io").value=r.result};r.readAsText(t.files[0])}});
const pwRules=(a,b)=>{if(a.length<8)throw new Error("Use at least 8 characters.");if(a!==b)throw new Error("The two passwords do not match.")};
document.addEventListener("submit",e=>{e.preventDefault();const id=e.target.id;run(async()=>{
if(id==="loginForm"){const em=$("#em").value.trim(),pw=$("#pw").value;if(!em||!pw)throw new Error("Enter your email and password.");$("#amsg").textContent="Signing in…";
const {error}=await sb.auth.signInWithPassword({email:em,password:pw});if(error){$("#amsg").textContent=/invalid login/i.test(error.message)?"Wrong email or password. If this is your first time, choose “Email me an activation link”.":error.message}}
else if(id==="setpwForm"){const a=$("#sp1").value,b=$("#sp2").value;pwRules(a,b);const {error}=await sb.auth.updateUser({password:a,data:{pw_set:true}});if(error)throw error;S.recovery=false;$("#sp1").value=$("#sp2").value="";const {data:{session}}=await sb.auth.getSession();await boot(session)}
else if(id==="pwForm"){const a=$("#pw1").value,b=$("#pw2").value;pwRules(a,b);const {error}=await sb.auth.updateUser({password:a,data:{pw_set:true}});if(error)throw error;S.pw=false;toast("Password changed.");render()}})});

/* ---------- render and boot ---------- */
function render(){
const nav=admin()?[["dash","Dashboard"],["projects","Projects"],["questions","Questions"],["team","Team"]]:[["dash","My work"],["questions","My questions"]],u=unread().length;
$("#nav").innerHTML=nav.map(([k,l])=>`<button class="${S.view===k||(k==="projects"&&S.view==="project")?"on":""}" data-a="go" data-id="${k}">${l}${k==="dash"&&u?` <b class="badge">${u}</b>`:""}</button>`).join("");
$("#who").textContent=(S.me.name||S.user.email)+" · "+(admin()?"admin":"team member");
const v=S.view;$("#main").innerHTML=v==="dash"?(admin()?dashAdmin():dashMember()):v==="projects"?vProjects():v==="project"?vProject():v==="questions"?vQuestions():v==="team"?vTeam():"";
if(v==="questions")qres();renderModal();applyTheme()}
const show=k=>{["auth","setpw","noaccess","app"].forEach(x=>$("#"+x).hidden=x!==k)};
async function boot(s,recovery){
if(!s){S.user=null;S.recovery=false;show("auth");return}
S.user=s.user;
const {data:me0,error}=await sb.from("profiles").select("*").eq("id",s.user.id).maybeSingle();
if(error||!me0){show("auth");$("#amsg").textContent="Could not load your profile. "+(error?error.message:"Ask an admin to check your invite.");return}
S.me=me0;S.role=me0.role;
if(S.role==="none"){show("noaccess");return}
if(recovery||S.recovery||!(s.user.user_metadata&&s.user.user_metadata.pw_set)){S.recovery=true;show("setpw");return}
try{await loadAll()}catch(e){console.error(e);show("app");$("#main").innerHTML=`<p class="empty">Could not load data: ${E(e.message)}.<br>If you have just upgraded, make sure the latest schema.sql was run in Supabase.</p>`;return}
S.view="dash";S.edit=S.io=S.bulk=S.aedit=S.pedit=S.viewq=null;S.pw=false;show("app");render()}
sb.auth.onAuthStateChange((ev,s)=>{
if(ev==="TOKEN_REFRESHED"||ev==="USER_UPDATED")return;
if(ev==="PASSWORD_RECOVERY"){S.recovery=true;setTimeout(()=>boot(s,true),0);return}
if(ev==="SIGNED_IN"&&S.user&&s&&S.user.id===s.user.id&&!S.recovery)return;
setTimeout(()=>boot(s),0)});
applyTheme();
