const $ = id => document.getElementById(id);
const opts = (obj, text = v => v) => '<option value="">Select…</option>' +
  Object.entries(obj).map(([k, v]) => `<option value="${k}">${text(v)}</option>`).join("");

let current = 0, result = null, lastProblem = null;
let score = { points: 0, max: 0 };
const done = new Set(); // each case/stage is scored once per session, so retries cannot inflate it

function addScore(key, points, max) {
  if (done.has(key)) return false;
  done.add(key); score.points += points; score.max += max; showScore();
  return true;
}
function showScore() {
  const pct = score.max ? Math.round(100 * score.points / score.max) : 0;
  $("score").textContent = `Session score: ${score.points} / ${score.max} (${pct}%)`;
}
const scoreNote = (counted, p, max) => counted
  ? `<p class="note">This attempt: ${p} / ${max} points.</p>`
  : `<p class="note">Practice attempt: only the first try on each case is scored.</p>`;

// ---------- Visual panel ----------
const STEPS = ["Data", "Preprocessing", "Model", "Evaluation"];
function showPipeline(now, caption) {
  $("pipeline").innerHTML = `<div class="pipe">${STEPS.map(s => `<div class="step ${s === now ? "now" : ""}">${s}</div>`).join('<span class="arrow">→</span>')}</div>
    <p class="note">${caption}</p>`;
}

// ---------- Case picker ----------
function fillDomains() {
  const domains = [...new Set(CASES.map(c => c.domain))];
  $("domain").innerHTML = '<option value="">All domains</option>' + domains.map(d => `<option>${d}</option>`).join("");
}
const filtered = () => CASES.map((c, i) => i).filter(i => !$("domain").value || CASES[i].domain === $("domain").value);
function fillCases() {
  $("caseSel").innerHTML = filtered().map(i => `<option value="${i}">${i + 1}. ${CASES[i].title}</option>`).join("");
}

function loadCase(i) {
  current = i; result = null; lastProblem = null;
  const c = CASES[i];
  $("caseSel").value = i;
  $("caseCard").innerHTML = `<h2>Case ${i + 1} of ${CASES.length}: ${c.title}</h2><p>${c.story}</p>
    <ul class="chips">
      <li>Domain: ${c.domain}</li><li>Task: <span id="chipTask">? (you decide)</span></li><li>Records: ${c.records.toLocaleString()}</li>
      <li>Features: ${c.features} (${c.ftype})</li><li>Classes: <span id="chipBal">shown after Step 1</span></li>
      <li>Relationship: ${c.linear ? "roughly linear" : "non-linear"}</li><li>Noise: ${c.noise}</li>
      <li>Interpretability: ${c.interpret ? "required" : "not required"}</li><li>Time limit per prediction: ${c.ms} ms</li>
    </ul>`;
  renderStage1();
  showPipeline("Data", "Read the data profile of the case.");
  $("stage2").hidden = true;
}

// ---------- Stage 1 ----------
function renderStage1() {
  $("stage1").innerHTML = `<h2>Stage 1: Model selection</h2>
    <label class="q">Step 1: What is the task type?
      <select id="qTask">${opts({ classification: "Classification", regression: "Regression" })}</select></label>
    <h3>Step 2: Choose an algorithm</h3>
    <div class="algos">${Object.entries(ALGOS).map(([k, a]) => `
      <label class="algo"><span><input type="radio" name="algo" value="${k}"> <b>${a.name}</b></span>
      <ul>${a.props.map(p => `<li>${p}</li>`).join("")}</ul></label>`).join("")}</div>
    <label class="q">Why this model? (write your justification)
      <textarea id="why" rows="3" placeholder="e.g. the data is small, non-linear and the rule must be explainable"></textarea></label>
    <div class="row"><button id="check">Check my choice</button></div>
    <div id="out1"></div>`;
  $("check").onclick = checkStage1;
}

function checkStage1() {
  const sel = document.querySelector("input[name=algo]:checked");
  const why = $("why").value.trim();
  const task = $("qTask").value;
  if (!task || !sel || why.split(/\s+/).length < 5) {
    $("out1").innerHTML = `<div class="verdict no">Choose the task type and a model, and write a justification of at least 5 words.</div>`;
    return;
  }
  const c = CASES[current], a = sel.value;
  const res = checkModel(a, c), exp = expertAnswer(c);
  const passed = res.rows.filter(r => r.pass).length;
  const taskOk = task === c.task;
  $("chipTask").textContent = c.task;
  $("chipBal").textContent = c.balance;
  const points = (taskOk ? 2 : 0) + passed + (res.right ? 1 : 0); // task 2 + aspects 7 + model 1 = 10
  const counted = addScore(current + "-1", points, 10);
  const verdict = res.right
    ? `Right model: ${ALGOS[a].name} meets every requirement.`
    : `Wrong model: ${ALGOS[a].name} fails ${res.rows.length - passed} requirement(s).`;
  $("out1").innerHTML = `
    <div class="verdict ${taskOk ? "ok" : "no"}">Task type: ${taskOk ? "Right" : "Wrong"}. This is a ${c.task} case.</div>
    <div class="verdict ${res.right ? "ok" : "no"}">${verdict}</div>
    <p class="note">Your justification: “${escapeHtml(why)}”. Compare it with the table; the text itself is not auto-marked.</p>
    <div class="wrap"><table><tr><th>Aspect</th><th>Case needs</th><th>${ALGOS[a].name}</th><th>Reason</th></tr>
    ${res.rows.map(r => `<tr><td>${r.aspect}</td><td>${r.needed}</td>
      <td class="${r.pass ? "pass" : "fail"}">${r.pass ? "✔ Pass" : "✘ Fail"}</td><td>${r.reason}</td></tr>`).join("")}</table></div>
    <div class="row"><button id="showExpert">Show expert answer</button></div>
    <div id="expert" hidden><h3>Expert answer</h3>
    <p><b>${ALGOS[exp.best].name}</b>: ${expertText(c, exp.best)}</p>
    <p class="note">Other models that also pass every rule: ${exp.others.map(k => ALGOS[k].name).join(", ") || "none"}.</p></div>
    ${scoreNote(counted, points, 10)}
    <div class="row"><button id="toStage2">Continue to Stage 2</button></div>`;
  $("showExpert").onclick = () => { $("expert").hidden = false; };
  showPipeline("Model", "Model selection checked.");
  $("toStage2").onclick = () => { openStage2(); $("stage2").scrollIntoView({ behavior: "smooth" }); };
}
const escapeHtml = s => s.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

function expertText(c, a) {
  const bits = [`it suits ${c.task} on ${c.records.toLocaleString()} records with ${c.ftype} features`];
  bits.push(c.linear ? "the relationship is roughly linear" : "it can model the non-linear pattern");
  if (c.interpret) bits.push("its decisions can be explained");
  if (c.noise === "high") bits.push("averaging many trees resists the noise");
  if (a === "knn") bits.push("similar inputs give similar outputs and the data is small and clean (scale the features)");
  if (a === "svm") bits.push("it works well with margins in high or curved feature spaces (scale the features)");
  if (a === "nb") bits.push("it is very fast and works with word or category probabilities");
  return bits.join("; ") + ".";
}

// ---------- Stage 2 ----------
const TYPES = { bias: "High bias", variance: "High variance", data: "Data problem" };
const typeOf = id => id === "underfit" ? "bias" : id === "overfit" ? "variance" : "data";
const WHERE = { underfit: "Model", overfit: "Model", imbalance: "Data", unscaled: "Preprocessing", leakage: "Data" };

function openStage2() {
  $("stage2").hidden = false;
  $("stage2").innerHTML = `<h2>Stage 2: Evaluation and diagnosis</h2>
    <p>Train a model on this case. The result will contain a hidden problem.</p>
    <button id="inject">Inject training result</button>`;
  $("inject").onclick = renderStage2;
}

function renderStage2() {
  const c = CASES[current];
  const list = problemsFor(c).filter(p => p !== lastProblem);
  lastProblem = list[Math.floor(Math.random() * list.length)];
  result = makeResult(c, lastProblem);
  const cls = c.task === "classification";

  $("stage2").hidden = false;
  $("stage2").innerHTML = `<h2>Stage 2: Evaluation and diagnosis</h2>
    <p>Model trained: <b>${ALGOS[result.model].name}</b> (80% train, 20% test, random split).</p>
    <h3>Feature report</h3>
    <div class="wrap"><table><tr><th>Feature</th><th>Raw range</th><th>Preprocessing</th><th>Available at prediction time?</th></tr>
      ${[c.fa, c.fb].map(f => `<tr><td>${f[0]}</td><td>${f[1]}</td><td>${result.scaled ? (["knn", "svm"].includes(result.model) ? "Scaled (fit on train)" : "Used as appropriate") : "None (raw values)"}</td><td>Yes</td></tr>`).join("")}
      ${result.leakShown ? `<tr><td>${c.leak}</td><td>recorded value</td><td>Used as input</td><td>No, recorded after the outcome</td></tr>` : ""}
    </table></div>
    ${cls ? classView(c, result) : regView(result)}
    <h3>Your diagnosis</h3>
    <label class="q">Step 1: Classify the problem
      <select id="qType">${opts(TYPES)}</select></label>
    <label class="q">Which exact problem is it?
      <select id="qProblem">${opts(PROBLEMS, p => p.name)}</select></label>
    <label class="q">Which metric matters most for this case?
      <select id="qMetric">${opts(METRICS[c.task])}</select></label>
    <label class="q">How would you fix it?
      <select id="qFix">${opts(shuffle(FIXES))}</select></label>
    <div class="row"><button id="submit2">Submit diagnosis</button>
      <button id="again">Inject another result</button><button id="next">Next case</button></div>
    <div id="out2"></div>`;
  showPipeline("Evaluation", "Study the results and diagnose the problem.");
  $("submit2").onclick = checkStage2;
  $("again").onclick = renderStage2;
  $("next").onclick = () => { step(1); scrollTo(0, 0); };
}
function shuffle(obj) {
  return Object.fromEntries(Object.entries(obj).sort(() => Math.random() - 0.5));
}

function classView(c, r) {
  const imb = c.balance === "imbalanced";
  const table = (title, m) => `<div><h3>${title}</h3><table class="cm">
    <tr><th></th><th>Predicted positive</th><th>Predicted negative</th></tr>
    <tr><th>Actual positive</th><td class="hit">TP = ${m.tp}</td><td class="miss">FN = ${m.fn}</td></tr>
    <tr><th>Actual negative</th><td class="miss">FP = ${m.fp}</td><td class="hit">TN = ${m.tn}</td></tr></table></div>`;
  return `<div class="cols">${table("Training confusion matrix", r.train)}${table("Testing confusion matrix", r.test)}</div>
    <p class="note">${imb ? "Positive class is the rare one (10% of records)." : "Classes are split 50 / 50."} A 1,000-record sample is shown.</p>`;
}

function regView(r) {
  const all = [...r.train, ...r.test].flat();
  const lo = Math.min(...all) - 5, hi = Math.max(...all) + 5;
  const pos = v => 35 + 250 * (v - lo) / (hi - lo);
  const plot = (title, rows) => `<div><h3>${title}: actual vs predicted</h3>
    <svg viewBox="0 0 300 300" role="img" aria-label="${title} scatter plot">
      <rect x="35" y="15" width="250" height="250" fill="#f7f9fc" stroke="#d9dfe8"/>
      <line x1="35" y1="265" x2="285" y2="15" stroke="#999" stroke-dasharray="5 4"/>
      ${rows.map(([y, p]) => `<circle cx="${pos(y)}" cy="${280 - pos(p)}" r="5" fill="#1f5fbf"/>`).join("")}
      <text x="160" y="290" text-anchor="middle" font-size="12">Actual</text>
      <text x="16" y="140" text-anchor="middle" font-size="12" transform="rotate(-90 16 140)">Predicted</text>
    </svg>
    <div class="wrap"><table><tr><th>Actual</th>${rows.map(x => `<td>${x[0]}</td>`).join("")}</tr>
      <tr><th>Predicted</th>${rows.map(x => `<td>${x[1]}</td>`).join("")}</tr></table></div></div>`;
  return `<div class="cols">${plot("Training sample", r.train)}${plot("Testing sample", r.test)}</div>`;
}

function metricView(c, r) {
  const cls = c.task === "classification";
  const f = cls ? classMetrics : regMetrics;
  const tr = f(r.train), te = f(r.test);
  const names = METRICS[c.task];
  const maxErr = Math.max(tr.rmse || 0, te.rmse || 0) || 1;
  const gapKey = cls ? "f1" : "r2";
  const gap = `<p><b>Train − test gap (${names[gapKey]}):</b> ${tr[gapKey].toFixed(3)} − ${te[gapKey].toFixed(3)} = ${(tr[gapKey] - te[gapKey]).toFixed(3)}</p>`;
  const bar = (label, v, k, extra) => {
    const width = 100 * Math.max(0, Math.min(1, cls || k === "r2" ? v : v / maxErr));
    return `<div class="bar"><span>${label}</span><div class="track"><div class="fill ${extra}" style="width:${width}%"></div></div><span>${v.toFixed(3)}</span></div>`;
  };
  return `<h3>Computed metrics (compare with your hand calculation)</h3>${gap}<div class="cols">
    ${Object.keys(names).map(k => `<div><b>${names[k]}</b>${bar("Training", tr[k], k, "")}${bar("Testing", te[k], k, "test")}</div>`).join("")}</div>
    <p class="note">${cls ? "Accuracy = (TP+TN)/all, Precision = TP/(TP+FP), Recall = TP/(TP+FN), F1 = 2PR/(P+R)."
      : "MAE = Σ|y−ŷ|/n, RMSE = √(Σ(y−ŷ)²/n), R² = 1 − Σ(y−ŷ)²/Σ(y−ȳ)²."}</p>`;
}

function checkStage2() {
  const c = CASES[current];
  const m = $("qMetric").value, p = $("qProblem").value, x = $("qFix").value, t = $("qType").value;
  if (!t || !m || !p || !x) { $("out2").innerHTML = `<div class="verdict no">Answer all four questions first.</div>`; return; }
  const found = detect(c, result);
  const fix = PROBLEMS[found.id].fix;
  const checks = [
    ["Problem type", TYPES[t], TYPES[typeOf(found.id)], t === typeOf(found.id), 2],
    ["Exact problem", PROBLEMS[p].name, PROBLEMS[found.id].name, p === found.id, 3],
    ["Key metric", METRICS[c.task][m], METRICS[c.task][c.metric], m === c.metric, 2],
    ["Fix", FIXES[x], FIXES[fix], x === fix, 3]
  ];
  const points = checks.reduce((s, k) => s + (k[3] ? k[4] : 0), 0);
  const counted = addScore(current + "-2", points, 10);
  $("submit2").disabled = true;
  showPipeline(WHERE[found.id], `The problem comes from the ${WHERE[found.id].toLowerCase()} stage.`);
  $("out2").innerHTML = `
    <div class="verdict ${points === 10 ? "ok" : "no"}">${points === 10 ? "Right: full diagnosis." : "Not fully right. See the comparison below."}</div>
    <div class="wrap"><table><tr><th>Question</th><th>Your answer</th><th>Model answer</th><th>Result</th></tr>
    ${checks.map(k => `<tr><td>${k[0]}</td><td>${k[1]}</td><td>${k[2]}</td><td class="${k[3] ? "pass" : "fail"}">${k[3] ? "✔ Right" : "✘ Wrong"}</td></tr>`).join("")}</table></div>
    <h3>What the simulator detected</h3>
    <p><b>${METRICS[c.task][c.metric]}</b> matters most because ${METRIC_REASON[c.metric]}</p>
    <p><b>${PROBLEMS[found.id].name}:</b> ${found.why}</p>
    <p><b>Fix:</b> ${FIXES[fix]}.</p>
    ${metricView(c, result)}
    ${scoreNote(counted, points, 10)}`;
}

// ---------- Reference ----------
function renderReference() {
  const t = (head, rows) => `<div class="wrap"><table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</table></div>`;
  $("ref").innerHTML = `
  <div class="card"><h2>The six algorithms</h2>${t(["Algorithm", "Idea", "Use when", "Avoid when"], [
    ["Linear Regression", "Fits a weighted sum of inputs by least squares", "Numeric target, linear trend", "Class labels or strong curves"],
    ["Naive Bayes", "Bayes' rule assuming independent features", "Text, categories, speed needed", "Strong feature interaction, regression"],
    ["Decision Tree", "Splits data with if-then questions", "Rules must be explained", "Noisy or very small data"],
    ["Random Forest", "Many trees on random samples, then vote or average", "Noisy, non-linear, mixed data", "Explanation or tiny latency needed"],
    ["KNN", "Uses the k most similar records", "Small, clean, few numeric features", "Big data, many features, imbalance"],
    ["SVM", "Finds the widest margin; kernels bend it", "Medium data, many features, curved boundary", "Very large data, explanation needed"]])}</div>
  <div class="card"><h2>Metrics</h2>${t(["Metric", "Formula", "Use when"], [
    ["Accuracy", "(TP+TN)/(TP+TN+FP+FN)", "Balanced classes"], ["Precision", "TP/(TP+FP)", "False alarms are costly"],
    ["Recall", "TP/(TP+FN)", "Misses are costly"], ["F1-score", "2PR/(P+R)", "Both errors matter, imbalance"],
    ["MAE", "Σ|y−ŷ|/n", "Typical error in real units"], ["RMSE", "√(Σ(y−ŷ)²/n)", "Large errors are costly"],
    ["R²", "1 − Σ(y−ŷ)²/Σ(y−ȳ)²", "Share of variation explained"]])}</div>
  <div class="card"><h2>Diagnosing a result</h2>${t(["Evidence", "Diagnosis"], [
    ["Train and test both near perfect, plus a feature recorded after the outcome", "Data leakage"],
    ["Distance-based model with raw features of very different ranges", "Unscaled features"],
    ["Training much better than testing (gap above 0.15 in F1 or R²)", "Overfitting"],
    ["High accuracy but very low recall, rare positive class", "Class imbalance"],
    ["Training and testing both low, small gap", "Underfitting"]])}
    <p class="note">These thresholds are teaching rules of thumb, not universal laws.</p></div>`;
}

// ---------- Wiring ----------
// Previous / Next move inside the selected domain and wrap around
function step(d) {
  const f = filtered();
  loadCase(f[(f.indexOf(current) + d + f.length) % f.length]);
}
$("prev").onclick = () => step(-1);
$("nextCase").onclick = () => step(1);
function showTab(ref) {
  $("ref").hidden = !ref; $("play").hidden = ref;
  $("tabRef").classList.toggle("on", ref); $("tabPlay").classList.toggle("on", !ref);
}
$("tabPlay").onclick = () => showTab(false);
$("tabRef").onclick = () => showTab(true);
$("reset").onclick = () => { score = { points: 0, max: 0 }; done.clear(); showScore(); loadCase(current); };
$("domain").onchange = () => { fillCases(); loadCase(filtered()[0]); };
$("caseSel").onchange = e => loadCase(+e.target.value);
$("random").onclick = () => { const f = filtered(); loadCase(f[Math.floor(Math.random() * f.length)]); };

fillDomains(); fillCases(); renderReference(); showScore(); loadCase(0);
