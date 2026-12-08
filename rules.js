// CHECKING RULES. Change a number in LIMITS to change a rule live in the viva.
const LIMITS = {
  svmMaxRecords: 20000,   // kernel SVM training grows about with records^2 to records^3
  knnMaxRecords: 50000,   // KNN keeps and searches every record
  forestMinRecords: 150,  // too few records to build many different trees
  treeMinRecords: 200,    // a single tree is unstable on very small data
  knnMaxFeatures: 30,     // curse of dimensionality: distances become similar
  knnFastMs: 50, knnFastRecords: 10000,
  svmFastMs: 10, svmFastRecords: 5000,
  forestMinMs: 5          // hundreds of trees must all vote
};

const ALGOS = {
  lin: { name: "Linear Regression", props: ["Regression only", "Assumes a straight-line relationship", "Very fast", "Coefficients explain it"] },
  nb:  { name: "Naive Bayes", props: ["Classification only", "Good for text and categories", "Very fast", "Assumes independent features"] },
  dt:  { name: "Decision Tree", props: ["Both tasks", "Handles non-linear data", "Readable if-then rules", "Overfits noisy data"] },
  rf:  { name: "Random Forest", props: ["Both tasks", "Robust to noise", "Hard to explain", "Slower than one tree"] },
  knn: { name: "KNN", props: ["Both tasks", "Needs scaled numeric features", "Slow prediction on big data", "Weak with noise or imbalance"] },
  svm: { name: "SVM", props: ["Both tasks (SVC / SVR)", "Kernels handle curves", "Good with many features", "Slow training on big data"] }
};

// Each check returns [needed, passed, reason]
const ASPECTS = {
  "Task type": (a, c) => {
    const ok = !(a === "lin" && c.task !== "regression") && !(a === "nb" && c.task !== "classification");
    return [c.task, ok, ok ? "Supports this task." : (a === "lin" ? "Linear Regression predicts numbers, not classes." : "Naive Bayes predicts classes, not numbers.")];
  },
  "Data size": (a, c) => {
    let why = "";
    if (a === "svm" && c.records > LIMITS.svmMaxRecords) why = "SVM training is too slow at this size.";
    if (a === "knn" && c.records > LIMITS.knnMaxRecords) why = "KNN must store and search too many records.";
    if (a === "rf" && c.records < LIMITS.forestMinRecords) why = "Too few records for a forest.";
    if (a === "dt" && c.records < LIMITS.treeMinRecords) why = "A single tree is unstable on so few records.";
    return [c.records + " records", !why, why || "Size is suitable."];
  },
  "Feature type": (a, c) => {
    let why = "";
    if (c.ftype === "text" && !["nb", "svm"].includes(a)) why = "Sparse high-dimensional text suits Naive Bayes or SVM.";
    else if (c.ftype === "categorical" && a === "knn") why = "Distance between categories has little meaning.";
    else if (c.ftype === "mixed" && (a === "knn" || a === "nb")) why = "Mixed types break one distance measure or one probability model.";
    else if (a === "knn" && c.features > LIMITS.knnMaxFeatures) why = "Too many features for distance-based learning.";
    return [c.ftype + ", " + c.features + " features", !why, why || "Handles these features."];
  },
  "Linearity": (a, c) => {
    let why = "";
    if (!c.linear && a === "lin") why = "A straight line cannot fit a strongly non-linear relationship.";
    if (!c.linear && a === "nb") why = "The independence assumption misses feature interactions.";
    if (c.linear && c.task === "regression" && a === "dt") why = "A tree makes steps and fits a smooth linear trend poorly.";
    return [c.linear ? "linear" : "non-linear", !why, why || "Can model this shape."];
  },
  "Interpretability": (a, c) => {
    const ok = !c.interpret || ["lin", "nb", "dt"].includes(a);
    return [c.interpret ? "must explain" : "not required", ok, ok ? "Requirement met." : "Each decision cannot be explained simply."];
  },
  "Prediction speed": (a, c) => {
    let why = "";
    if (a === "knn" && c.ms <= LIMITS.knnFastMs && c.records > LIMITS.knnFastRecords) why = "KNN compares with every record at prediction time.";
    if (a === "svm" && !c.linear && c.ms <= LIMITS.svmFastMs && c.records > LIMITS.svmFastRecords) why = "Kernel SVM must evaluate many support vectors.";
    if (a === "rf" && c.ms < LIMITS.forestMinMs) why = "Running many trees misses the time limit.";
    return ["within " + c.ms + " ms", !why, why || "Fast enough."];
  },
  "Noise / imbalance": (a, c) => {
    let why = "";
    if (c.noise === "high" && (a === "dt" || a === "knn")) why = "It follows noisy points too closely.";
    else if (c.balance === "imbalanced" && a === "knn") why = "Majority-class neighbours outvote the rare class.";
    return [c.noise + " noise, " + c.balance, !why, why || "Acceptably robust (use class weights if imbalanced)."];
  }
};

function checkModel(algo, c) {
  const rows = Object.entries(ASPECTS).map(([aspect, fn]) => {
    const [needed, pass, reason] = fn(algo, c);
    return { aspect, needed, pass, reason };
  });
  return { rows, right: rows.every(r => r.pass) };
}

function expertAnswer(c) {
  const passing = Object.keys(ALGOS).filter(a => checkModel(a, c).right);
  const best = passing.includes(c.best) ? c.best : passing[0]; // fallback if a rule was changed
  return { best, others: passing.filter(a => a !== best) };
}

// ---------- Stage 2 ----------
const PROBLEMS = {
  underfit:  { name: "Underfitting (high bias)", fix: "complex" },
  overfit:   { name: "Overfitting (high variance)", fix: "regular" },
  imbalance: { name: "Data problem: class imbalance", fix: "weights" },
  unscaled:  { name: "Data problem: unscaled features", fix: "scale" },
  leakage:   { name: "Data problem: data leakage", fix: "leak" }
};
const FIXES = {
  complex: "Use a more flexible model or add useful features",
  regular: "Simplify or regularise the model (prune, larger k, smaller C) or add data",
  weights: "Use class weights or resample the training data only",
  scale:   "Standardise features, fitting the scaler on training data only",
  leak:    "Remove the leaking feature, split again and retrain",
  threshold_up: "Raise the decision threshold or tolerance to hide errors",
  testtrain: "Add the test data to the training data"
};
const METRICS = {
  classification: { accuracy: "Accuracy", precision: "Precision", recall: "Recall", f1: "F1-score" },
  regression: { mae: "MAE", rmse: "RMSE", r2: "R²" }
};
const METRIC_REASON = {
  accuracy: "classes are balanced and both kinds of error cost about the same.",
  precision: "a false alarm is the costly mistake.",
  recall: "missing a true positive is the costly mistake.",
  f1: "both false alarms and misses matter for the positive class.",
  mae: "the typical error in real units matters and single outliers should not dominate.",
  rmse: "large errors are especially costly and must be penalised more.",
  r2: "the aim is to show how much of the variation the inputs explain."
};

function classMetrics(m) {
  const { tp, fp, fn, tn } = m;
  const accuracy = (tp + tn) / (tp + fp + fn + tn);
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0;
  return { accuracy, precision, recall, f1 };
}
function regMetrics(rows) {
  const n = rows.length, mean = rows.reduce((s, r) => s + r[0], 0) / n;
  let abs = 0, sq = 0, tot = 0;
  for (const [y, p] of rows) { abs += Math.abs(y - p); sq += (y - p) ** 2; tot += (y - mean) ** 2; }
  return { mae: abs / n, rmse: Math.sqrt(sq / n), r2: 1 - sq / tot };
}

// Which problems can be shown for a case
function problemsFor(c) {
  const list = ["underfit", "overfit", "leakage"];
  if (c.balance === "imbalanced") list.push("imbalance");
  if (c.ftype === "numeric") list.push("unscaled");
  return list;
}

// Build the numbers of a training result (fixed values, so hand checks are repeatable)
function makeResult(c, problem) {
  const model = problem === "unscaled" ? (c.records <= LIMITS.svmMaxRecords ? "svm" : "knn") : expertAnswer(c).best;
  const r = { model, scaled: problem !== "unscaled", leakShown: problem === "leakage" };
  if (c.task === "classification") {
    // [recall, false-positive rate] for training and testing
    const imb = c.balance === "imbalanced";
    const P = {
      underfit:  [[0.62, 0.36], [0.60, 0.38]],
      overfit:   imb ? [[0.99, 0.005], [0.45, 0.06]] : [[0.99, 0.01], [0.70, 0.28]],
      imbalance: [[0.20, 0.005], [0.15, 0.006]],
      unscaled:  [[0.70, 0.28], [0.66, 0.32]],
      leakage:   [[1.00, 0.001], [1.00, 0.006]]
    }[problem];
    const matrix = ([rec, fpr], n) => {
      const pos = imb ? n * 0.1 : n * 0.5, neg = n - pos;
      const tp = Math.round(rec * pos), fp = Math.round(fpr * neg);
      return { tp, fn: pos - tp, fp, tn: neg - fp };
    };
    r.train = matrix(P[0], 800); r.test = matrix(P[1], 200);
  } else {
    // error size as a fraction of the spread of the actual values
    const [kTrain, kTest] = { underfit: [0.70, 0.72], overfit: [0.04, 0.68], unscaled: [0.55, 0.60], leakage: [0.015, 0.02] }[problem];
    const actual = [20, 35, 42, 50, 58, 63, 71, 80, 88, 95];
    const pattern = [1.2, -0.8, 0.5, -1.4, 0.9, -0.6, 1.1, -1.0, 0.7, -1.1];
    const spread = 23;
    const build = (k, shift) => actual.map((y, i) => [y + shift, +(y + shift + k * spread * pattern[(i + shift) % 10]).toFixed(1)]);
    r.train = build(kTrain, 0); r.test = build(kTest, 3);
  }
  return r;
}

// Diagnose from the shown evidence only (the injected label is never read here)
function detect(c, r) {
  const cls = c.task === "classification";
  const m = cls ? classMetrics : regMetrics;
  const tr = m(r.train), te = m(r.test);
  const key = cls ? "f1" : "r2", label = cls ? "F1" : "R²";
  const gap = tr[key] - te[key];
  const f = x => x.toFixed(3);
  if (tr[key] >= 0.95 && te[key] >= 0.95)
    return { id: "leakage", why: `Training ${label} ${f(tr[key])} and testing ${label} ${f(te[key])} are too good to be true, and the feature "${c.leak}" is only known after the outcome.` };
  if (!r.scaled && ["knn", "svm"].includes(r.model))
    return { id: "unscaled", why: `${ALGOS[r.model].name} depends on distances, but no scaling was applied. The feature with the larger numbers dominates.` };
  if (gap > 0.15)
    return { id: "overfit", why: `Training ${label} is ${f(tr[key])} but testing ${label} is ${f(te[key])} (gap ${f(gap)} > 0.15). The model memorised the training data.` };
  if (cls && c.balance === "imbalanced" && te.accuracy >= 0.85 && te.recall < 0.5)
    return { id: "imbalance", why: `Accuracy is ${f(te.accuracy)} but recall is only ${f(te.recall)}. The model mostly predicts the majority class.` };
  return { id: "underfit", why: `Both training ${label} (${f(tr[key])}) and testing ${label} (${f(te[key])}) are low with a small gap. The model is too simple.` };
}
