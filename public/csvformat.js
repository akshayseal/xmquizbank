// CSV templates, parsing and conversion for bulk upload. Pure functions (no page access) so they can be tested.
export const isUrl=u=>/^https?:\/\//i.test((u||"").trim());
export const kindOf=(u,t)=>{t=t||"";if(/^image\//.test(t)||/\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(u))return"image";if(/^audio\//.test(t)||/\.(mp3|wav|m4a|ogg)(\?|$)/i.test(u))return"audio";if(/^video\//.test(t)||/\.(mp4|mov|webm)(\?|$)/i.test(u))return"video";return"link"};
const seq=(p,n)=>Array.from({length:n},(_,i)=>p+(i+1));
const HEAD=["topic","difficulty"],TAIL=["source_link","media_links","notes"];
export const COLS={
mcq:[...HEAD,"question",...["a","b","c","d","e","f"].map(x=>"option_"+x),"correct_answer",...TAIL],
short:[...HEAD,"question","answer","also_accept",...TAIL],
pounce:[...HEAD,"question","answer","also_accept",...TAIL],
normal:[...HEAD,"question","answer","accept_prompt",...TAIL],
powered:[...HEAD,"clue_1_hardest","clue_2_medium","clue_3_easiest","answer","accept_prompt",...TAIL],
match:[...HEAD,"instruction",...seq("clue_",6),...seq("answer_",6),...seq("decoy_",5),...TAIL],
connect:[...HEAD,...seq("image_",5),"common_theme","also_accept",...TAIL],
wipeout:[...HEAD,"theme",...seq("correct_",5),...seq("incorrect_",4),...TAIL]};
const T="EXAMPLE delete this row";
export const EXAMPLE={
mcq:["Space","Easy",T+": Which planet is known as the Red Planet?","Venus","Mars","Jupiter","Saturn","","","B","https://www.nasa.gov/mars","","Correct answer can be a letter (A to F) or the exact option text"],
short:["Geography","Easy",T+": Which is the longest river in India?","Ganga","Ganges","https://en.wikipedia.org/wiki/Ganges","",""],
pounce:["History","Medium",T+": Which emperor built the Red Fort in Delhi?","Shah Jahan","","https://en.wikipedia.org/wiki/Red_Fort","",""],
normal:["Science","Hard",T+": This element has atomic number 79. For the point, name this precious metal.","Gold","accept Au","https://en.wikipedia.org/wiki/Gold","",""],
powered:["Biology","Medium",T+": Clue 1, the hardest and most obscure","Clue 2, a little easier","For 4 points, name this ... (easiest clue)","Metamorphosis","","https://en.wikipedia.org/wiki/Metamorphosis","",""],
match:["Science","Medium",T+": Match the inventor to the invention","Telephone","Light bulb","Radio","Airplane","Penicillin","Dynamite","Bell","Edison","Marconi","Wright brothers","Fleming","Nobel","Morse","Tesla","","","","https://example.com","",""],
connect:["Culture","Medium",T+": Image of the Taj Mahal","Image of the Qutub Minar","Image of Charminar","","","Indian monuments","","https://example.com","Add the actual images under media_links","Image descriptions are required; the image files go in media_links"],
wipeout:["Sports","Easy",T+": Cricket World Cup winners","India","Australia","West Indies","England","Pakistan","New Zealand","South Africa","Sri Lanka","Bangladesh","https://example.com","",""]};
const csvCell=v=>{v=String(v==null?"":v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
export const template=fmt=>"\ufeff"+[COLS[fmt],EXAMPLE[fmt]].map(r=>r.map(csvCell).join(",")).join("\r\n")+"\r\n";

export function parseCSV(t){t=String(t).replace(/^\uFEFF/,"");const first=t.split(/\r?\n/)[0]||"",d=(first.split(";").length>first.split(",").length)?";":",";
const rows=[];let r=[],c="",q=false;
for(let i=0;i<t.length;i++){const ch=t[i];
if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
else if(ch==='"')q=true;
else if(ch===d){r.push(c);c=""}
else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&t[i+1]==="\n")i++;r.push(c);rows.push(r);r=[];c=""}
else c+=ch}
if(c!==""||r.length){r.push(c);rows.push(r)}
return rows.filter(x=>x.some(v=>v.trim()!==""))}

const norm=s=>String(s||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"");
const DF={easy:"Easy",medium:"Medium",hard:"Hard"};
export function rowsToQuestions(fmt,text){
const rows=parseCSV(text),out={items:[],missing:[],skipped:0};
if(!COLS[fmt]){out.missing.push("unknown type");return out}
if(rows.length<2){out.missing.push("no data rows");return out}
const hdr=rows[0].map(norm),OPT=/^(topic|difficulty|source_link|media_links|notes|option_[ef]|decoy_\d|image_[45]|also_accept|accept_prompt|instruction)$/,need=COLS[fmt].filter(c=>!OPT.test(c));
out.missing=need.filter(c=>!hdr.includes(c));
if(out.missing.length)return out;
rows.slice(1).forEach((row,i)=>{
const g=k=>{const ix=hdr.indexOf(k);return ix<0?"":String(row[ix]||"").trim()};
const main=g("question")||g("clue_1_hardest")||g("instruction")||g("image_1")||g("theme");
if(/^example/i.test(main)){out.skipped++;return}
const lines=(keys)=>keys.map(g).filter(Boolean).join("\n");
let f;
if(fmt==="mcq"){const o=["a","b","c","d","e","f"].map(x=>g("option_"+x)).filter(Boolean);let a=g("correct_answer");if(/^[a-f]$/i.test(a)){const k="abcdef".indexOf(a.toLowerCase());a=["a","b","c","d","e","f"].map(x=>g("option_"+x))[k]||""}else{const hit=o.find(x=>x.toLowerCase()===a.toLowerCase());if(hit)a=hit}
f={q:g("question"),opts:o.join("\n"),ans:a}}
else if(fmt==="short"||fmt==="pounce")f={q:g("question"),ans:g("answer"),alt:g("also_accept")};
else if(fmt==="normal")f={q:g("question"),ans:g("answer"),alt:g("accept_prompt")};
else if(fmt==="powered")f={c1:g("clue_1_hardest"),c2:g("clue_2_medium"),c3:g("clue_3_easiest"),ans:g("answer"),alt:g("accept_prompt")};
else if(fmt==="match"){const pairs=seq("",6).map(n=>[g("clue_"+n),g("answer_"+n)]).filter(p=>p[0]||p[1]).map(p=>p[0]+" = "+p[1]).join("\n");f={q:g("instruction"),pairs,decoys:lines(seq("decoy_",5))}}
else if(fmt==="connect")f={items:lines(seq("image_",5)),ans:g("common_theme"),alt:g("also_accept")};
else f={theme:g("theme"),yes:lines(seq("correct_",5)),no:lines(seq("incorrect_",4))};
const media=g("media_links").split(/[\s|]+/).filter(isUrl).map(u=>({url:u,caption:"",kind:kindOf(u)}));
out.items.push({row:i+2,q:{fmt,f,topic:g("topic"),df:DF[g("difficulty").toLowerCase()]||"Medium",src:g("source_link"),notes:g("notes"),media}})});
return out}
