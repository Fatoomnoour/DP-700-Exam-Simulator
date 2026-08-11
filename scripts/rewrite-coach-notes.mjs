import fs from "node:fs";

const path = new URL("../app/questions.json", import.meta.url);
const questions = JSON.parse(fs.readFileSync(path, "utf8"));

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const quote = (value) => `«${clean(value).replace(/[«»]/g, "") }»`;

function technicalReason(q) {
  const blocks = String(q.explanation_ar || "").split(/\n\s*\n/).map(clean);
  const ar = blocks.find((b) => b.startsWith("التحقق الفني:"))?.replace("التحقق الفني:", "").trim();
  const regenerated = blocks[0]?.match(/القاعدة الفنية المناسبة:\s*(.*?)\s*دلوقتي أجرّب الاختيارات ضد القيد:/)?.[1];
  return ar || regenerated || clean(q.explanation_en) || `المفهوم المختبَر هنا هو ${q.subtopic}.`;
}

function signals(q) {
  const text = clean(q.question_text);
  const patterns = [
    /principle of least privilege/ig, /minimi[sz]e [^.,;?]+/ig, /without [^.,;?]+/ig,
    /must not [^.,;?]+/ig, /only [^.,;?]+/ig, /real[ -]?time/ig, /near real[ -]?time/ig,
    /public internet access (?:is )?disabled/ig, /read[- ]only/ig, /read access/ig,
    /prevent [^.,;?]+/ig, /ascending order/ig, /descending order/ig, /by default/ig,
    /at least \d+[^.,;?]*/ig, /no more than \d+[^.,;?]*/ig, /maximum [^.,;?]+/ig,
    /minimum [^.,;?]+/ig, /every (?:day|hour|week|month|weekday)[^.,;?]*/ig,
    /when [^.,;?]+/ig, /on failure/ig, /successfully/ig, /dynamically/ig,
    /programmatically/ig, /all (?:the )?[^.,;?]+/ig, /Direct Lake/ig,
    /Apache Spark/ig, /Spark job definition/ig, /notebook/ig, /warehouse/ig,
    /T-SQL/ig, /SQL endpoint/ig, /KQL/ig, /eventstream/ig, /deployment pipeline/ig,
    /high concurrency/ig, /row-level security/ig, /shortcut/ig, /data pipeline/ig
  ];
  const found = [];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const value = clean(match[0]);
      if (value && !found.some((x) => x.toLowerCase() === value.toLowerCase())) found.push(value);
      if (found.length === 3) return found;
    }
  }
  const meaningful = text.split(/(?<=[.!?])\s+/)
    .map((s) => clean(s.replace(/^(DRAG DROP|HOTSPOT|Select and Place):?\s*/i, "")))
    .filter((s) => s.length >= 18 && !/(not supported|each correct selection|drag the split bar|scroll to view|select the appropriate answer|move the appropriate)/i.test(s));
  const priority = meaningful.filter((s) => /need to|ensure|must|required|how should|what should|which|goal/i.test(s));
  for (const sentence of [...priority, ...meaningful]) {
    if (!found.includes(sentence)) found.push(sentence);
    if (found.length === 3) break;
  }
  return found.length ? found : [text.slice(0, 150)];
}

function correctTokens(q) {
  const answer = q.correct_answer;
  if (Array.isArray(answer)) return answer.flatMap((x) => typeof x === "object" ? Object.values(x) : [x]).map(clean);
  if (answer && typeof answer === "object") return Object.values(answer).map(clean);
  return [clean(answer)];
}

function answerLabel(q) {
  if (clean(q.correct_answer_text)) return clean(q.correct_answer_text);
  const answer = q.correct_answer;
  if (Array.isArray(answer)) {
    return answer.map((item) => {
      if (item && typeof item === "object") return `${clean(item.statement)}: ${clean(item.answer)}`;
      const key = clean(item);
      return q.options?.[key] ? `${key}. ${clean(q.options[key])}` : key;
    }).join("; ");
  }
  if (answer && typeof answer === "object") return Object.entries(answer).map(([key, value]) => `${key}: ${clean(value)}`).join("; ");
  return clean(answer);
}

function optionEntries(q) {
  const out = [];
  for (const [key, value] of Object.entries(q.options || {})) {
    if (typeof value === "string") out.push([key, clean(value)]);
    else if (Array.isArray(value)) value.forEach((item, i) => out.push([`${key} ${i + 1}`, clean(item)]));
  }
  return out;
}

function trapType(label) {
  const s = label.toLowerCase();
  if (/pool|executor|capacity|node|compute/.test(s)) return "فخ موارد: بيغيّر حجم أو شكل الـcompute، مش السلوك الوظيفي المطلوب";
  if (/workspace.*role|admin|member|contributor|viewer/.test(s)) return "فخ نطاق صلاحية: بيوسّع أو يضيّق صلاحيات الـWorkspace بدل صلاحية العنصر المطلوبة";
  if (/spark|notebook|lakehouse/.test(s)) return "فخ محرك تنفيذ: بيودّيني لمسار Spark/Data Engineering حتى لو السيناريو محتاج مسارًا مختلفًا";
  if (/eventstream|stream|kql|eventhouse/.test(s)) return "فخ Streaming: مناسب للأحداث اللحظية، لكنه لا يحل سيناريو Batch أو الإدارة المذكور هنا";
  if (/pipeline|copy activity|dataflow/.test(s)) return "فخ Orchestration: ينقل أو ينسّق البيانات، لكنه ليس بالضرورة الميزة التي تحقق الشرط الدقيق";
  if (/semantic model|report|build/.test(s)) return "فخ طبقة التقارير: يمنح قدرات BI ولا يعالج الوصول أو التخزين المطلوب في السؤال";
  if (/delete|vacuum|optimize|retention/.test(s)) return "فخ صيانة: يخلط بين تحسين الملفات، حذفها، وسياسة الاحتفاظ";
  if (/trigger|schedule|event/.test(s)) return "فخ توقيت: نوع التشغيل لا يطابق لحظة البدء المحددة في السيناريو";
  if (/git|deploy|azure devops|database project/.test(s)) return "فخ دورة حياة: يخلط بين حفظ المصدر، فحص المخطط، ونشر عناصر Fabric";
  if (/sql|warehouse|function|procedure|view|table/.test(s)) return "فخ SQL: يبدو قريبًا لغويًا، لكن نوع الكائن أو الأمر لا ينفّذ الوظيفة المطلوبة";
  if (/enable|disable|default|setting|configuration/.test(s)) return "فخ إعداد: يغيّر إعدادًا قريبًا من الموضوع، لا الشرط نفسه";
  return "فخ تشابه: الاختيار مرتبط بالمجال، لكنه لا يحقق كل قيود السيناريو كما كُتبت";
}

function evaluateOptions(q) {
  const entries = optionEntries(q);
  const correct = new Set(correctTokens(q).map((x) => x.toLowerCase()));
  const correctText = clean(q.correct_answer_text).toLowerCase();
  const wrong = entries.filter(([key, label]) => !correct.has(key.toLowerCase()) && !correct.has(label.toLowerCase()) && !correctText.includes(`${key.toLowerCase()}. ${label.toLowerCase()}`));
  if (!wrong.length) {
    return `هراجع كل خانة لوحدها؛ أي قيمة لا تبني التسلسل ${quote(q.correct_answer_text)} بتخلّي الحل ناقص، حتى لو كانت قيمة صحيحة في سياق آخر.`;
  }
  const selected = wrong.length <= 4 ? wrong : wrong.slice(0, 4);
  const lines = selected.map(([key, label]) => `${key}: ${quote(label)} أستبعده؛ ${trapType(label)}.`);
  if (wrong.length > selected.length) lines.push(`وباقي القيم المساعدة أختبرها بنفس المعيار: هل تخدم الخانة المطلوبة فعلًا، ولا مجرد كلمة من نفس المجال؟`);
  return lines.join(" ");
}

function statusThought(q) {
  if (["Wrong", "Outdated"].includes(q.status)) return "مش هتبع إجابة الدامب القديمة؛ المرجع عندي هو الإجابة المصححة الحالية في البيانات.";
  if (["Ambiguous", "Partially Correct", "Needs Manual Review"].includes(q.status)) return "الصياغة فيها مساحة للَّبس، فهثبت الافتراض الذي يوافق الإجابة المصححة بدل ما أحفظ اختيارًا بلا شرط.";
  return "الإجابة المعتمدة متسقة مع المفهوم الحالي، لكن المهم أوصل لها من القيود مش من شكل الحرف.";
}

const openings = ["أول ما أقرأ السيناريو", "هبدأ من آخر سطر في السؤال", "أنا هنا مش بدوّر على كلمة مألوفة", "قبل ما أبص للاختيارات", "هحوّل السيناريو لقرار هندسي صغير", "خلّيني أفصل الهدف عن التفاصيل"];
const landings = ["إذًا اختياري النهائي", "وبكده أوصل بثقة إلى", "فالاختيار الذي ينجح في الاختبار كله هو", "إذن القرار الفني الصحيح", "وعليه تكون الإجابة", "فأنا أستقر على"];
const ruleStarts = ["لو السؤال جمع", "عندما يظهر", "في أسئلة", "ثبّتيها كده", "علامة الحل هنا", "المفتاح الامتحاني", "اختصري الفكرة", "قبل اختيار أي إجابة في"];

const usedRules = new Set();
function makeRule(q, sig, index) {
  const answer = answerLabel(q).replace(/^[A-Z]\.\s*/, "").replace(/[.;،]+$/, "");
  const core = answer.length > 115 ? answer.slice(0, 112).replace(/\s+\S*$/, "") + "…" : answer;
  const signal = sig[0];
  let rule = `${ruleStarts[index % ruleStarts.length]} ${quote(signal)} مع مفهوم ${q.subtopic}، اربطيها بـ${quote(core)}؛ ده الاختيار اللي يحقق القيد نفسه.`;
  if (usedRules.has(rule)) rule = `${rule.slice(0, -1)} في سياق ${q.dump_name.replace(".pdf", "")} سؤال ${q.question_number}.`;
  usedRules.add(rule);
  return rule;
}

function rewrite(q, index) {
  const sig = signals(q);
  const clues = sig.map((s) => quote(s)).join(" + ");
  const reason = technicalReason(q);
  const options = evaluateOptions(q);
  const rule = makeRule(q, sig, index);
  return [
    `شخص بيفكر بصوت عالٍ: ${openings[index % openings.length]}، هعلّم على ${clues}؛ دي مش زينة في النص، دي القيود اللي هتحكم قراري. السيناريو بيختبر ${q.subtopic}، فهستدعي القاعدة الفنية المناسبة: ${reason} دلوقتي أجرّب الاختيارات ضد القيد: ${options} ${statusThought(q)} ${landings[index % landings.length]} ${quote(answerLabel(q))}.`,
    `خريطة الاستنتاج: ${quote(sig[0])} → ${q.subtopic} → الاختيارات الأخرى تفشل في القيد أو نطاق التنفيذ → ${answerLabel(q)}`,
    `قاعدة السؤال: ${quote(rule)}`,
    `الإجابة المصححة: ${answerLabel(q)}`
  ].join("\n\n");
}

const protectedSnapshots = questions.map(({ explanation_ar, ...rest }) => JSON.stringify(rest));
questions.forEach((q, i) => { q.explanation_ar = rewrite(q, i); });

for (const [i, q] of questions.entries()) {
  const { explanation_ar, ...rest } = q;
  if (JSON.stringify(rest) !== protectedSnapshots[i]) throw new Error(`Protected field changed at ${q.question_id}`);
  const blocks = explanation_ar.split(/\n\s*\n/);
  if (blocks.length !== 4) throw new Error(`Expected four blocks at ${q.question_id}`);
  for (const signal of signals(q)) if (!clean(q.question_text).includes(signal)) throw new Error(`Invented signal at ${q.question_id}: ${signal}`);
}
if (usedRules.size !== questions.length) throw new Error(`Rules are not unique: ${usedRules.size}/${questions.length}`);

fs.writeFileSync(path, `${JSON.stringify(questions, null, 2)}\n`);
console.log(JSON.stringify({ questions: questions.length, uniqueRules: usedRules.size, protectedFields: "unchanged" }));
