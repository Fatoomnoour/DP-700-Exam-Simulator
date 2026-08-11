"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import questionsData from "./questions.json";

type Question = {
  question_id: string; question_number: number; question_type: string; question_text: string;
  options: Record<string, unknown>; correct_answer: unknown; correct_answer_text?: string;
  explanation_ar?: string; explanation_en?: string; concept_area: string; subtopic: string;
  difficulty: string; official_source_links?: {title:string;url:string}[]; confidence_score?: number;
  dump_id: string; dump_name: string;
};
type Answer = Record<string,string>;
type Attempt = {score:number; total:number; mode:string; date:string; dump?:string; areas:Record<string,{correct:number;total:number}>};
type SavedState = {screen:"home"|"practice"|"exam"|"results";answers:Record<string,Answer>;flags:string[];index:number;reveal:boolean;seconds:number;poolIds:string[];dumpId:string;weakIds:string[];updatedAt:string};
<<<<<<< HEAD
const publicBasePath=process.env.NEXT_PUBLIC_BASE_PATH||"";
=======
>>>>>>> bd7a5ccd488456aae821a0dbac2669ee66cc0e2f
const questions = questionsData as Question[];
const dumps = Array.from(new Map(questions.map(q=>[q.dump_id,{id:q.dump_id,name:q.dump_name,count:questions.filter(x=>x.dump_id===q.dump_id).length}])).values());
const normalizeQuestion=(s:string)=>s.toLowerCase().replace(/\s+/g," ").replace(/[^a-z0-9 ]/g,"").trim();
const repetitionMap=questions.reduce<Record<string,number>>((m,q)=>{const k=normalizeQuestion(q.question_text);m[k]=(m[k]||0)+1;return m},{});
const repeatedTotal=questions.filter(q=>repetitionMap[normalizeQuestion(q.question_text)]>1).length;

function flattenOptions(options: Record<string, unknown>): {key:string;label:string;group?:string}[] {
  const out:{key:string;label:string;group?:string}[]=[];
  Object.entries(options || {}).forEach(([k,v])=>{
    if(typeof v === "string") out.push({key:k,label:v});
    else if(Array.isArray(v)) v.forEach((x,i)=>out.push({key:`${k}::${i}`,label:String(x),group:k}));
  });
  return out;
}
function expectedMap(q:Question):Answer {
  const a=q.correct_answer;
  if(Array.isArray(a)) {
    if(a.length && typeof a[0] === "object") return Object.fromEntries((a as {statement:string;answer:string}[]).map(x=>[x.statement,x.answer]));
    return Object.fromEntries((a as string[]).map((x,i)=>[String(i),x]));
  }
  if(a && typeof a === "object") return Object.fromEntries(Object.entries(a as Record<string,unknown>).map(([k,v])=>[k,String(v)]));
  return {"0":String(a ?? "")};
}
function isCorrect(q:Question, ans:Answer){
  const expected=expectedMap(q); const vals=Object.values(ans).map(x=>x.trim()).filter(Boolean);
  const exp=Object.values(expected).map(x=>x.trim()).filter(Boolean);
  return exp.length>0 && exp.every(x=>vals.includes(x)) && vals.every(x=>exp.includes(x));
}

function uniqueCandidates(q:Question){
  const values:string[]=[];
  Object.values(q.options||{}).forEach(v=>{
    if(typeof v==="string") values.push(v);
    if(Array.isArray(v)) v.forEach(x=>values.push(String(x)));
  });
  return Array.from(new Set(values));
}

function explanationParts(q:Question){
  const blocks=(q.explanation_ar||"").split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const value=(prefix:string)=>blocks.find(x=>x.startsWith(prefix))?.replace(prefix,"").trim()||"";
  return {
    thinking:value("شخص بيفكر بصوت عالٍ:")||blocks[0]||questionDemand(q),
    map:value("خريطة الاستنتاج:")||blocks[1]||"الكلمة الدالة → المفهوم → الاستبعاد → الإجابة",
    rule:value("قاعدة السؤال:")||blocks[2]||"اربطي كل قيد بالمفهوم الفني الذي ينفذه مباشرةً.",
    corrected:value("الإجابة المصححة:")||blocks[3]||q.correct_answer_text||Object.values(expectedMap(q)).join(" — ")
  };
}

function questionDemand(q:Question){
  const text=q.question_text.replace(/\s+/g," ").trim();
  const requirement=text.match(/You need to ([\s\S]*?)(?=(?:Which|What|How should|Does this|For each|To answer)[\s:])/i)?.[1]?.trim();
  const finalAsk=text.match(/((?:Which|What|How should|Does this|For each)[^?]*\?)/g)?.at(-1)?.trim();
  const goal=text.match(/The solution must ([^.]+\.)/i)?.[0]?.trim();
  if(requirement && finalAsk) return `المطلوب تنفيذ: «${requirement}». ثم تحديد الإجابة عن: «${finalAsk}»${goal?`، مع الالتزام بالقيد: «${goal}»`:""}`;
  if(finalAsk) return `حددي القرار الصحيح لهذا السيناريو تحديدًا: «${finalAsk}»`;
  const tail=text.split(/(?<=[.!?])\s+/).slice(-2).join(" ");
  return `حلّي المطلوب الظاهر في نهاية السؤال: «${tail}»`;
}

type Clue={quote:string;meaning:string};
function clueWords(q:Question):Clue[]{
  const text=q.question_text.replace(/\s+/g," ");
  const rules:{r:RegExp;meaning:string}[]=[
    {r:/principle of least privilege/i,meaning:"اختاري أقل Role أو Permission يحقق المطلوب فقط."},
    {r:/minimi[sz]e (?:administrative )?(?:effort|latency|cost|data movement|development)/i,meaning:"قارني الحلول على العامل المطلوب تقليله، وليس على الإمكانات فقط."},
    {r:/without (?:granting|providing|using|moving|copying|affecting)[^.\n]*/i,meaning:"هذا قيد استبعاد؛ أي اختيار يخالفه مرفوض حتى لو حقق الهدف الأساسي."},
    {r:/must not [^.\n]*/i,meaning:"شرط منع صريح؛ اختبري كل اختيار أمامه."},
    {r:/only [^.\n,;]*/i,meaning:"كلمة only تضيق نطاق الحل وتمنع الصلاحيات أو العمليات الزائدة."},
    {r:/real[ -]?time|near real[ -]?time/i,meaning:"ابحثي عن مسار Streaming/Event، وليس معالجة Batch دورية."},
    {r:/every weekday at 8:00 AM|every (?:day|hour|week|month)|daily|hourly|scheduled?/i,meaning:"الوقت الدوري يدل على Schedule trigger."},
    {r:/when (?:a file|an event|data)[^.\n]*/i,meaning:"التشغيل مرتبط بحدث؛ فكري في Event trigger."},
    {r:/public internet access disabled/i,meaning:"المصدر خاص؛ يلزم مسار اتصال خاص مناسب لـFabric."},
    {r:/read access|read-only/i,meaning:"المطلوب قراءة فقط؛ استبعدي الأدوار التي تسمح بالتعديل."},
    {r:/prevent [^.\n]*/i,meaning:"شرط أمني يجب أن يظل ممنوعًا بعد تطبيق الحل."},
    {r:/ascending order|descending order/i,meaning:"راجعي اتجاه الفرز صراحةً وافتراضيته في اللغة المستخدمة."},
    {r:/at least \d+|no more than \d+|maximum|minim(?:um|al)/i,meaning:"حد عددي/أدنى أو أقصى يجب أن يتحقق حرفيًا."},
    {r:/successfully|on failure|fails?/i,meaning:"ركزي على شرط نجاح/فشل النشاط وعلاقة الاعتماد بين الخطوات."},
    {r:/dynamically|programmatically|API call/i,meaning:"المطلوب تشغيل برمجي؛ استبعدي الإجراء اليدوي من الواجهة."},
    {r:/all (?:the )?(?:items|shortcuts|workspaces|tables|files)/i,meaning:"النطاق شامل؛ الحل الجزئي لا يحقق السؤال."},
    {r:/by default/i,meaning:"المطلوب إعداد موروث أو افتراضي، لا تعديل كل عنصر يدويًا."},
    {r:/cache for shortcuts enabled/i,meaning:"طبقي شروط دعم Cache حسب نوع المصدر وحجم/صيغة الملف."},
    {r:/Direct Lake/i,meaning:"ميّزي سلوك Direct Lake عن Import وDirectQuery."},
    {r:/Apache Spark|Spark job definition|notebook/i,meaning:"هذا يوجّهك إلى قدرات Spark/Data Engineering وحدود اتصالها."},
    {r:/warehouse|T-SQL|SQL endpoint/i,meaning:"راجعي قدرات SQL وقيود الـWarehouse تحديدًا."},
    {r:/KQL|eventstream|KQL database/i,meaning:"طبقي صياغة KQL وسلوك Real-Time Intelligence."}
  ];
  const found:Clue[]=[];
  for(const {r,meaning} of rules){const m=text.match(r);if(m&&!found.some(x=>x.quote.toLowerCase()===m[0].toLowerCase()))found.push({quote:m[0],meaning});}
  if(found.length<2){
    const requirements=[...text.matchAll(/(?:must|need to|ensure that|required? to) ([^.]+)[.]/gi)]
      .map(m=>m[0].trim())
      .filter(x=>!/(drag the split bar|scroll to view|select the appropriate|move the appropriate)/i.test(x));
    requirements.forEach(quote=>{if(found.length<4&&!found.some(x=>x.quote===quote))found.push({quote,meaning:"متطلب مباشر؛ لا تعتمدي أي اختيار إلا إذا حققه كاملًا."})});
  }
  if(!found.length) found.push({quote:q.subtopic,meaning:"هذا هو المفهوم الفني الذي يختبره السؤال؛ قارني الاختيارات بقواعده."});
  return found.slice(0,4);
}

function TrainerHand({q,reveal}:{q:Question;reveal:boolean}){
  const p=explanationParts(q);
  return <details className="trainer-hand" open>
    <summary><span className="hand-icon">☝</span><span><b>هاند المدرب: إزاي تفهمي السؤال؟</b><small>طريقة الحل قبل حفظ الإجابة</small></span><i>⌄</i></summary>
    <div className="hand-body">
      <section><span className="step">A</span><div><h4>شخص بيفكر بصوت عالٍ</h4><p>{p.thinking}</p></div></section>
      <section><span className="step">B</span><div><h4>خريطة الاستنتاج</h4><p className="deduction-map" dir="auto">{p.map}</p></div></section>
      <section><span className="step">C</span><div><h4>قاعدة السؤال</h4><p className="rule">{p.rule}</p></div></section>
      <section className={reveal?"answer-revealed":"answer-locked"}><span className="step">D</span><div><h4>الإجابة المصححة</h4>{reveal?<p><b>{p.corrected}</b></p>:<p>اختاري إجابتك أولًا، ثم اضغطي «تحقق من الإجابة» لإظهار الحل المعتمد.</p>}</div></section>
    </div>
  </details>
}

function QuestionCard({q,answer,setAnswer,reveal,flagged,onFlag}:{q:Question;answer:Answer;setAnswer:(a:Answer)=>void;reveal:boolean;flagged:boolean;onFlag:()=>void}){
  const [zoom,setZoom]=useState(false);
  const opts=flattenOptions(q.options); const expected=expectedMap(q);
  const type=q.question_type.toLowerCase();
  const multi=type.includes("multiple");
  const simple=(type.includes("single choice")||type.includes("meet the goal"))&&!multi;
  const statements=Array.isArray(q.options?.Statements) ? q.options.Statements as string[] : [];
  const choices=Array.isArray(q.options?.Choices) ? q.options.Choices as string[] : [];
  const answerTargets=Object.keys(expected);
  const candidates=uniqueCandidates(q);
  const select=(key:string,val:string)=>setAnswer({...answer,[key]:val});
  const toggle=(val:string)=>{const vals=Object.values(answer); const next=vals.includes(val)?vals.filter(x=>x!==val):[...vals,val];setAnswer(Object.fromEntries(next.map((x,i)=>[String(i),x])))};
<<<<<<< HEAD
  const questionImage=`${publicBasePath}/questions/${q.dump_id}/q${q.question_number}.jpg`;
=======
  const questionImage=`/questions/${q.dump_id}/q${q.question_number}.jpg`;
>>>>>>> bd7a5ccd488456aae821a0dbac2669ee66cc0e2f
  return <article className="question-card">
    <div className="q-head"><div><span className="eyebrow">السؤال {q.question_number}</span><span className="pill">{q.question_type}</span><span className={`pill difficulty ${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>{repetitionMap[normalizeQuestion(q.question_text)]>1&&<span className="pill repeated">متكرر ×{repetitionMap[normalizeQuestion(q.question_text)]}</span>}</div><button className={`flag ${flagged?"active":""}`} onClick={onFlag} aria-label="تمييز السؤال">⚑ {flagged?"معلّم":"للمراجعة"}</button></div>
    <div className="q-meta"><span>{q.concept_area}</span><span>•</span><span>{q.subtopic}</span></div>
    <figure className="source-question" dir="ltr"><button className="image-zoom" onClick={()=>setZoom(true)} aria-label="تكبير صورة السؤال"><img src={questionImage} alt={`السؤال ${q.question_number} كاملًا كما ورد في ${q.dump_name}`} loading="eager"/><span aria-hidden="true">⛶</span></button><figcaption>صورة السؤال كاملة من الملف الأصلي — اختاري الإجابة من الجزء التفاعلي بالأسفل.</figcaption></figure>
    {zoom&&<div className="zoom-modal" role="dialog" aria-modal="true" aria-label="صورة السؤال مكبرة" onClick={()=>setZoom(false)}><button className="zoom-close" onClick={()=>setZoom(false)}>إغلاق ×</button><div className="zoom-scroll"><img src={questionImage} alt={`السؤال ${q.question_number} مكبرًا`}/></div></div>}
    <TrainerHand q={q} reveal={reveal}/>
    <div className="answer-panel"><div className="answer-panel-title"><span>إجابتك</span><small>التصحيح معتمد من ملف JSON</small></div>
    {(simple||multi) && <div className="options">{opts.map(o=><button key={o.key} className={`option ${Object.values(answer).includes(o.key)||Object.values(answer).includes(o.label)?"selected":""}`} onClick={()=>multi?toggle(o.key):select("0",o.key)}><b>{o.key}</b><span>{o.label}</span></button>)}</div>}
    {statements.length>0 && <div className="matrix">{statements.map(s=><div className="statement" key={s}><p>{s}</p><div>{choices.map(c=><button className={answer[s]===c?"selected":""} onClick={()=>select(s,c)} key={c}>{c}</button>)}</div></div>)}</div>}
    {!simple&&!multi&&statements.length===0 && <div className={`fields ${type.includes("ordered")?"ordered-fields":""}`}>{answerTargets.map((target,position)=><label key={target}><span>{type.includes("ordered")?`الترتيب ${position+1}`:target}</span><select value={answer[target]||""} onChange={e=>select(target,e.target.value)}><option value="">اختر الإجابة</option>{candidates.map(x=><option key={x} value={x}>{x}</option>)}</select></label>)}</div>}
    </div>
    {reveal && <div className={`feedback ${isCorrect(q,answer)?"correct":"wrong"}`}><h3>{isCorrect(q,answer)?"إجابة صحيحة ✓":"راجع إجابتك"}</h3><p><b>الإجابة المعتمدة:</b> {q.correct_answer_text || Object.values(expected).join(" — ")}</p><p className="explanation">{q.explanation_ar}</p>{q.official_source_links?.length?<a href={q.official_source_links[0].url} target="_blank" rel="noreferrer">المصدر الرسمي من Microsoft ↗</a>:null}</div>}
  </article>
}

export default function Home(){
  const [screen,setScreen]=useState<"home"|"practice"|"exam"|"results">("home");
  const [answers,setAnswers]=useState<Record<string,Answer>>({}); const [flags,setFlags]=useState<string[]>([]);
  const [index,setIndex]=useState(0); const [reveal,setReveal]=useState(false); const [seconds,setSeconds]=useState(100*60);
  const [pool,setPool]=useState<Question[]>(questions.slice(0,50)); const [attempts,setAttempts]=useState<Attempt[]>([]);
  const [area,setArea]=useState("الكل"); const [difficulty,setDifficulty]=useState("الكل");
  const [focus,setFocus]=useState<"all"|"repeated"|"weak">("all"); const [weakIds,setWeakIds]=useState<string[]>([]);
  const [dumpId,setDumpId]=useState(dumps[0]?.id||"");
  const [hydrated,setHydrated]=useState(false); const [savedAt,setSavedAt]=useState<string|null>(null);
  const [deviceId,setDeviceId]=useState("");
  const lastRemoteSave=useRef(0);
  const dumpQuestions=useMemo(()=>questions.filter(q=>q.dump_id===dumpId),[dumpId]);
  const areas=["الكل",...Array.from(new Set(dumpQuestions.map(q=>q.concept_area)))];
  // Restore the complete learner session once after the browser storage becomes available.
  // eslint-disable-next-line react-hooks/set-state-in-effect
<<<<<<< HEAD
  useEffect(()=>{let id=localStorage.getItem("dp700-device-id");if(!id){id=globalThis.crypto?.randomUUID?.()||`device-${Date.now()}-${Math.random().toString(36).slice(2)}`;localStorage.setItem("dp700-device-id",id)}setDeviceId(id);let local:SavedState|null=null;try{local=JSON.parse(localStorage.getItem("dp700-learner-state")||"null");setAttempts(JSON.parse(localStorage.getItem("dp700-attempts")||"[]"))}catch{}const apply=(s:SavedState)=>{setScreen(s.screen);setAnswers(s.answers||{});setFlags(s.flags||[]);setIndex(s.index||0);setReveal(!!s.reveal);setSeconds(s.seconds??100*60);setDumpId(s.dumpId||dumps[0]?.id||"");setWeakIds(s.weakIds||[]);const restored=questions.filter(q=>(s.poolIds||[]).includes(q.question_id)).sort((a,b)=>s.poolIds.indexOf(a.question_id)-s.poolIds.indexOf(b.question_id));if(restored.length)setPool(restored);setSavedAt(s.updatedAt||null)};if(local)apply(local);fetch(`${publicBasePath}/api/progress`,{headers:{"x-dp700-device-id":id}}).then(r=>r.ok?r.json():null).then(d=>{if(d?.attempts){setAttempts(d.attempts);localStorage.setItem("dp700-attempts",JSON.stringify(d.attempts))}if(d?.state&&(!local||new Date(d.updatedAt||0)>new Date(local.updatedAt||0)))apply({...d.state,updatedAt:d.updatedAt});setHydrated(true)}).catch(()=>setHydrated(true));},[]);
=======
  useEffect(()=>{let id=localStorage.getItem("dp700-device-id");if(!id){id=globalThis.crypto?.randomUUID?.()||`device-${Date.now()}-${Math.random().toString(36).slice(2)}`;localStorage.setItem("dp700-device-id",id)}setDeviceId(id);let local:SavedState|null=null;try{local=JSON.parse(localStorage.getItem("dp700-learner-state")||"null")}catch{}const apply=(s:SavedState)=>{setScreen(s.screen);setAnswers(s.answers||{});setFlags(s.flags||[]);setIndex(s.index||0);setReveal(!!s.reveal);setSeconds(s.seconds??100*60);setDumpId(s.dumpId||dumps[0]?.id||"");setWeakIds(s.weakIds||[]);const restored=questions.filter(q=>(s.poolIds||[]).includes(q.question_id)).sort((a,b)=>s.poolIds.indexOf(a.question_id)-s.poolIds.indexOf(b.question_id));if(restored.length)setPool(restored);setSavedAt(s.updatedAt||null)};if(local)apply(local);fetch("/api/progress",{headers:{"x-dp700-device-id":id}}).then(r=>r.ok?r.json():null).then(d=>{if(d?.attempts)setAttempts(d.attempts);if(d?.state&&(!local||new Date(d.updatedAt||0)>new Date(local.updatedAt||0)))apply({...d.state,updatedAt:d.updatedAt});setHydrated(true)}).catch(()=>setHydrated(true));},[]);
>>>>>>> bd7a5ccd488456aae821a0dbac2669ee66cc0e2f
  // Persist every local change immediately and mirror it remotely at a throttled cadence.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{if(!hydrated||!deviceId)return;const updatedAt=new Date().toISOString();const state:SavedState={screen,answers,flags,index,reveal,seconds,poolIds:pool.map(q=>q.question_id),dumpId,weakIds,updatedAt};localStorage.setItem("dp700-learner-state",JSON.stringify(state));localStorage.setItem("dp700-weak-ids",JSON.stringify(weakIds));setSavedAt(updatedAt);const elapsed=Date.now()-lastRemoteSave.current;const t=setTimeout(()=>{lastRemoteSave.current=Date.now();fetch("/api/progress",{method:"POST",headers:{"content-type":"application/json","x-dp700-device-id":deviceId},body:JSON.stringify({kind:"state",state})}).catch(()=>{})},Math.max(300,10000-elapsed));return()=>clearTimeout(t)},[hydrated,deviceId,screen,answers,flags,index,reveal,seconds,pool,dumpId,weakIds]);
  // The timer intentionally restarts only when the exam screen is entered.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(()=>{if(screen!=="exam")return; const t=setInterval(()=>setSeconds(s=>{if(s<=1){clearInterval(t);finish("محاكاة امتحان");return 0}return s-1}),1000);return()=>clearInterval(t)},[screen]);
  const filtered=useMemo(()=>dumpQuestions.filter(q=>(area==="الكل"||q.concept_area===area)&&(difficulty==="الكل"||q.difficulty===difficulty)&&(focus==="all"||(focus==="repeated"&&repetitionMap[normalizeQuestion(q.question_text)]>1)||(focus==="weak"&&weakIds.includes(q.question_id)))),[dumpQuestions,area,difficulty,focus,weakIds]);
  const current=pool[index]; const answeredCount=pool.filter(q=>Object.keys(answers[q.question_id]||{}).length).length;
  function chooseDump(id:string){setDumpId(id);setArea("الكل");setFocus("all")}
  function start(mode:"practice"|"exam") {const src=filtered.length?filtered:dumpQuestions; const ordered=[...src].sort((a,b)=>a.question_number-b.question_number);setPool(mode==="exam"?ordered.slice(0,Math.min(50,ordered.length)):ordered);setIndex(0);setReveal(false);setSeconds(100*60);setScreen(mode)}
<<<<<<< HEAD
  function finish(mode:string){const score=pool.filter(q=>isCorrect(q,answers[q.question_id]||{})).length;const areasData:Attempt["areas"]={};pool.forEach(q=>{areasData[q.concept_area]??={correct:0,total:0};areasData[q.concept_area].total++;if(isCorrect(q,answers[q.question_id]||{}))areasData[q.concept_area].correct++});const wrong=pool.filter(q=>!isCorrect(q,answers[q.question_id]||{})).map(q=>q.question_id);const mastered=pool.filter(q=>isCorrect(q,answers[q.question_id]||{})).map(q=>q.question_id);const nextWeak=Array.from(new Set([...weakIds.filter(id=>!mastered.includes(id)),...wrong]));setWeakIds(nextWeak);const attempt={score,total:pool.length,mode,date:new Date().toISOString(),dump:pool[0]?.dump_name,areas:areasData};setAttempts(a=>{const next=[attempt,...a];localStorage.setItem("dp700-attempts",JSON.stringify(next));return next});fetch(`${publicBasePath}/api/progress`,{method:"POST",headers:{"content-type":"application/json","x-dp700-device-id":deviceId},body:JSON.stringify(attempt)}).catch(()=>{});setScreen("results")}
  async function resetProgress(){if(!confirm("هل تريدين حذف كل الإجابات والمحاولات وعلامات المراجعة والبدء من جديد؟ لا يمكن التراجع عن ذلك."))return;localStorage.removeItem("dp700-learner-state");localStorage.removeItem("dp700-weak-ids");localStorage.removeItem("dp700-attempts");setAnswers({});setFlags([]);setWeakIds([]);setAttempts([]);setIndex(0);setReveal(false);setSeconds(100*60);setPool(questions.slice(0,50));setDumpId(dumps[0]?.id||"");setScreen("home");setSavedAt(null);await fetch(`${publicBasePath}/api/progress`,{method:"DELETE",headers:{"x-dp700-device-id":deviceId}}).catch(()=>{})}
=======
  function finish(mode:string){const score=pool.filter(q=>isCorrect(q,answers[q.question_id]||{})).length;const areasData:Attempt["areas"]={};pool.forEach(q=>{areasData[q.concept_area]??={correct:0,total:0};areasData[q.concept_area].total++;if(isCorrect(q,answers[q.question_id]||{}))areasData[q.concept_area].correct++});const wrong=pool.filter(q=>!isCorrect(q,answers[q.question_id]||{})).map(q=>q.question_id);const mastered=pool.filter(q=>isCorrect(q,answers[q.question_id]||{})).map(q=>q.question_id);const nextWeak=Array.from(new Set([...weakIds.filter(id=>!mastered.includes(id)),...wrong]));setWeakIds(nextWeak);const attempt={score,total:pool.length,mode,date:new Date().toISOString(),dump:pool[0]?.dump_name,areas:areasData};setAttempts(a=>[attempt,...a]);fetch("/api/progress",{method:"POST",headers:{"content-type":"application/json","x-dp700-device-id":deviceId},body:JSON.stringify(attempt)}).catch(()=>{});setScreen("results")}
  async function resetProgress(){if(!confirm("هل تريدين حذف كل الإجابات والمحاولات وعلامات المراجعة والبدء من جديد؟ لا يمكن التراجع عن ذلك."))return;localStorage.removeItem("dp700-learner-state");localStorage.removeItem("dp700-weak-ids");setAnswers({});setFlags([]);setWeakIds([]);setAttempts([]);setIndex(0);setReveal(false);setSeconds(100*60);setPool(questions.slice(0,50));setDumpId(dumps[0]?.id||"");setScreen("home");setSavedAt(null);await fetch("/api/progress",{method:"DELETE",headers:{"x-dp700-device-id":deviceId}}).catch(()=>{})}
>>>>>>> bd7a5ccd488456aae821a0dbac2669ee66cc0e2f
  const last=attempts[0];
  return <main dir="rtl">
    <header><a className="brand" onClick={()=>setScreen("home")}><span className="logo">F</span><span><b>Fabric Ready</b><small>DP-700 Exam Lab</small></span></a><nav><button onClick={()=>setScreen("home")}>الرئيسية</button><button onClick={()=>start("practice")}>التدريب</button><button className="reset-progress" onClick={resetProgress}>إعادة ضبط التقدم</button>{attempts.length>0&&<span className="streak">{attempts.length} محاولات</span>}</nav></header>
    {screen==="home"&&<div className="shell home"><section className="hero"><div><span className="badge">محاكاة امتحان Microsoft Fabric DP-700</span><h1>تدرّبي بذكاء.<br/><em>ادخلي الامتحان بثقة.</em></h1><p>بنك أسئلة مُراجع مع تصحيح موثّق، شرح عربي، محاكاة مؤقتة، وتحليل دقيق لنقاط القوة والضعف.</p><div className="hero-actions"><button className="primary" onClick={()=>start("exam")}>ابدئي محاكاة كاملة <span>←</span></button><button className="secondary" onClick={()=>start("practice")}>تدريب فوري</button></div><div className="trust"><span>✓ {questions.length} سؤالًا مُراجعًا</span><span>✓ مصادر Microsoft</span><span>✓ حفظ تلقائي للإجابات والمراجعة</span></div>{savedAt&&<div className="save-status">✓ محفوظ تلقائيًا — إجاباتك وعلامات المراجعة لن تضيع</div>}</div><div className="score-ring"><span>جاهزية الامتحان</span><strong>{last?Math.round(last.score/last.total*100):0}%</strong><small>{last?"آخر نتيجة":"ابدئي أول محاولة"}</small></div></section>
      <section className="dump-section"><div className="section-title"><div><span>اختاري ملف الأسئلة</span><h2>كل Dump مستقل وبترتيب ملفه الأصلي</h2></div><strong className="total-bank">{questions.length} سؤالًا إجمالًا</strong></div><div className="dump-grid">{dumps.map(d=><button key={d.id} className={`dump-card ${dumpId===d.id?"active":""}`} onClick={()=>chooseDump(d.id)}><span>{d.name}</span><strong>{d.count}</strong><small>سؤالًا بالترتيب من 1 إلى {d.count}</small><i>{dumpId===d.id?"تم الاختيار ✓":"اختيار هذا الـDump"}</i></button>)}</div></section>
      <section className="smart-focus"><div><span>تركيز ذكي</span><h2>ذاكري الأعلى قيمة أولًا</h2><p>اكتشفنا {repeatedTotal} ظهورًا لأسئلة متكررة بين الـDumps. اختاري خطة التدريب المناسبة.</p></div><div className="focus-tabs"><button className={focus==="all"?"active":""} onClick={()=>setFocus("all")}>كل أسئلة الـDump</button><button className={focus==="repeated"?"active":""} onClick={()=>setFocus("repeated")}>🔥 الأكثر تكرارًا</button><button className={focus==="weak"?"active":""} onClick={()=>setFocus("weak")}>🎯 نقاط ضعفي ({weakIds.filter(id=>dumpQuestions.some(q=>q.question_id===id)).length})</button></div></section>
      <section className="controls"><div><label>المجال داخل الـDump</label><select value={area} onChange={e=>setArea(e.target.value)}>{areas.map(x=><option key={x}>{x}</option>)}</select></div><div><label>الصعوبة</label><select value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option>الكل</option><option>Easy</option><option>Medium</option><option>Hard</option></select></div><div className="available"><strong>{filtered.length}</strong><span>من {dumpQuestions.length} سؤالًا</span></div></section>
      <section className="feature-grid"><article><i>◎</i><h3>حل الـDump كاملًا</h3><p>ابدئي من السؤال 1 وواصلي بنفس ترتيب ملف PDF مع تصحيح فوري من JSON.</p><button onClick={()=>start("practice")}>ابدئي بالترتيب ←</button></article><article className="featured"><span className="mini">الأقرب للامتحان</span><i>◷</i><h3>محاكاة كاملة</h3><p>أول 50 سؤالًا بالترتيب في 100 دقيقة، مع شاشة تنقل ومراجعة قبل التسليم.</p><button onClick={()=>start("exam")}>ابدئي المحاكاة ←</button></article><article><i>↗</i><h3>تحليل الأداء</h3><p>تتبعي نتائجك حسب مجال المهارات واكتشفي الموضوعات التي تحتاج مراجعة.</p><button onClick={()=>setScreen("results")}>شاهدي التحليل ←</button></article></section>
      {attempts.length>0&&<section className="history"><div className="section-title"><div><span>أداؤك الأخير</span><h2>تقدّمك بالأرقام</h2></div></div><div className="stats"><div><strong>{Math.round(last.score/last.total*100)}%</strong><span>آخر نتيجة</span></div><div><strong>{Math.max(...attempts.map(a=>Math.round(a.score/a.total*100)))}%</strong><span>أفضل نتيجة</span></div><div><strong>{attempts.length}</strong><span>إجمالي المحاولات</span></div></div></section>}
    </div>}
    {(screen==="practice"||screen==="exam")&&current&&<div className="exam-layout"><aside><div className="progress-copy"><b>{screen==="exam"?"محاكاة الامتحان":"وضع التدريب"}</b><span>{answeredCount} من {pool.length} تمت الإجابة</span></div><div className="bar"><i style={{width:`${answeredCount/pool.length*100}%`}}/></div><div className="q-grid">{pool.map((q,i)=><button key={q.question_id} onClick={()=>{setIndex(i);setReveal(false)}} className={`${i===index?"current":""} ${answers[q.question_id]?"answered":""} ${flags.includes(q.question_id)?"flagged":""}`}>{i+1}</button>)}</div><div className="legend"><span><i className="dot answered"/>تمت الإجابة</span><span><i className="dot current"/>الحالي</span><span><i className="dot flagged"/>للمراجعة</span></div></aside><section className="exam-main"><div className="exam-top"><div><span>السؤال {index+1} من {pool.length}</span></div>{screen==="exam"&&<div className={`timer ${seconds<600?"danger":""}`}>◷ {String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</div>}</div><QuestionCard q={current} answer={answers[current.question_id]||{}} setAnswer={a=>setAnswers({...answers,[current.question_id]:a})} reveal={reveal} flagged={flags.includes(current.question_id)} onFlag={()=>setFlags(f=>f.includes(current.question_id)?f.filter(x=>x!==current.question_id):[...f,current.question_id])}/><div className="exam-actions"><button className="secondary" disabled={index===0} onClick={()=>{setIndex(index-1);setReveal(false)}}>السابق</button>{screen==="practice"&&!reveal&&<button className="check" onClick={()=>setReveal(true)}>تحقق من الإجابة</button>}{index<pool.length-1?<button className="primary" onClick={()=>{setIndex(index+1);setReveal(false)}}>التالي ←</button>:<button className="primary" onClick={()=>finish(screen==="exam"?"محاكاة امتحان":"تدريب")}>إنهاء وعرض النتيجة</button>}</div></section></div>}
    {screen==="results"&&<div className="shell results"><div className="result-hero"><span className="badge">تقرير الأداء</span><h1>{last?`${Math.round(last.score/last.total*100)}%`:"لا توجد محاولات بعد"}</h1><p>{last?`أجبتِ عن ${last.score} إجابة صحيحة من ${last.total}`:"ابدئي تدريبًا أو محاكاة ليظهر تحليل أدائك هنا."}</p><button className="primary" onClick={()=>start("exam")}>محاكاة جديدة</button></div>{last&&<section className="area-results"><h2>الأداء حسب مجال المهارات</h2>{Object.entries(last.areas).map(([name,v])=>{const p=Math.round(v.correct/v.total*100);return <div className="area-row" key={name}><div><b>{name}</b><span>{v.correct}/{v.total}</span></div><div className="bar"><i style={{width:`${p}%`}}/></div><strong>{p}%</strong></div>})}</section>}</div>}
  </main>
}
