# ML Model Selection and Evaluation Simulator

AI Assignment-2 (CLO-2), Department of Electrical Engineering, The Superior University Lahore, Fall 2026

- **Student name:** ______________
- **Student ID:** ______________
- **Live link:** ______________

## Run it
It is plain HTML, CSS and JavaScript. No installation or build. Open `index.html`, or host it:

1. Create a new **public** repository on GitHub.
2. Choose **Add file → Upload files**, drag in all the files from this folder (not the zip itself) and commit.
3. Go to **Settings → Pages**. Source: **Deploy from a branch**. Branch: **main**, folder: **/(root)**. Save.
4. Wait a few minutes. The link appears on the same page: `https://USERNAME.github.io/REPOSITORY/`

## Files
| File | Content |
|---|---|
| `index.html` | Page layout |
| `style.css` | Appearance |
| `cases.js` | 34 case studies (14 Electrical / Power) |
| `rules.js` | Checking rules, metric formulas, diagnosis rules |
| `app.js` | Screens, navigation, scoring, reference page |

## Case bank
34 cases, both classification and regression. Times each algorithm is the best answer:
Linear Regression 5, Naive Bayes 5, Decision Tree 5, Random Forest 8, KNN 5, SVM 6.

## Stage 1 rules
A model is **Right** only if it passes all seven aspects. The thresholds are rules of thumb chosen for this simulator and are stored in `LIMITS`.

| Aspect | Fails when | Reason |
|---|---|---|
| Task type | Linear Regression on classification; Naive Bayes on regression | Wrong kind of output |
| Data size | SVM > 20,000; KNN > 50,000; Random Forest < 150; Decision Tree < 200 records | Training cost, memory, instability |
| Feature type | Text with anything except Naive Bayes or SVM; KNN on categorical; KNN or Naive Bayes on mixed; KNN above 30 features | Sparse data, meaningless distance, curse of dimensionality |
| Linearity | Linear Regression or Naive Bayes on non-linear; Decision Tree on linear regression | Model shape does not match |
| Interpretability | Random Forest, KNN or SVM when decisions must be explained | No simple reason per decision |
| Prediction speed | KNN (≤ 50 ms, > 10,000 records); kernel SVM (≤ 10 ms, > 5,000); Random Forest (< 5 ms) | Work needed at prediction time |
| Noise / imbalance | Decision Tree or KNN on high noise; KNN on imbalance | Follows noise; majority outvotes |

## Stage 2 rules (checked in this order)
| Evidence | Diagnosis | Fix |
|---|---|---|
| Train and test F1 or R² both ≥ 0.95, with a feature recorded after the outcome | Data leakage | Remove the feature, split again, retrain |
| KNN or SVM with no scaling | Unscaled features | Standardise, fit on training data only |
| Train − test gap > 0.15 | Overfitting | Simplify, regularise or add data |
| Imbalanced, accuracy ≥ 0.85, recall < 0.5 | Class imbalance | Class weights or resample training data |
| Otherwise | Underfitting | More flexible model or better features |

The training results are **constructed example numbers**, not output from models trained on real data. The metrics are calculated live from the numbers shown. The 0.95 leakage rule is a teaching shortcut: a very high score is a warning to check the features, not proof by itself.

## Scoring
Each stage is worth 10 points per case. Only the first attempt on each case and stage counts. The written justification is required but not auto-marked.

## Hand calculation 1: classification
Case 20 (Card fraud detection), class imbalance result, test data: TP = 3, FN = 17, FP = 1, TN = 179.

| Metric | Working | Value |
|---|---|---|
| Accuracy | (3 + 179) / 200 | 0.910 |
| Precision | 3 / (3 + 1) | 0.750 |
| Recall | 3 / (3 + 17) | 0.150 |
| F1 | 2 × 0.75 × 0.15 / (0.75 + 0.15) | 0.250 |

Training F1 is 0.320, so the train − test gap is 0.070.

## Hand calculation 2: regression
Case 1 (Feeder load), overfitting result, test data.

| Actual | 23 | 38 | 45 | 53 | 61 | 66 | 74 | 83 | 91 | 98 |
|---|---|---|---|---|---|---|---|---|---|---|
| Predicted | 1.1 | 52.1 | 35.6 | 70.2 | 45.4 | 76.9 | 56.8 | 101.8 | 78.5 | 105.8 |
| Absolute error | 21.9 | 14.1 | 9.4 | 17.2 | 15.6 | 10.9 | 17.2 | 18.8 | 12.5 | 7.8 |

- MAE = 145.4 / 10 = **14.540**
- RMSE = √(2291.16 / 10) = **15.137**
- Mean actual = 63.2, total sum of squares = 5191.6
- R² = 1 − 2291.16 / 5191.6 = **0.559**
- Training R² is 0.998, so the gap is 0.440.

## Three-case analysis
**Case 7, protection relay trip (Decision Tree).** Each trip must be explained and returned within 2 ms. Random Forest fails on both. SVM and KNN cannot explain a decision, Naive Bayes misses feature interaction and Linear Regression does not classify. Recall matters because a missed fault can damage equipment, although false trips also need watching.

**Case 20, card fraud (Random Forest).** 200,000 noisy, imbalanced records. KNN fails on size, speed and imbalance, SVM on training size, and a single tree on noise. A model can show 91% accuracy while catching only 15% of fraud (calculation 1), so accuracy is misleading and recall is the key metric.

**Case 1, feeder load (Linear Regression).** The relationship is roughly linear and engineers need an explanation, so the coefficients are useful. A tree predicts in steps, and Random Forest, KNN and SVM are harder to explain. RMSE is used because large forecast errors are the costly ones.

## Changing a rule
Edit `LIMITS` at the top of `rules.js` and reload. Example: set `knnMaxFeatures` from 30 to 5. In case 32 (Movie genre taste, 10 features), KNN then fails the Feature type aspect.

## Use of AI assistance
An AI assistant (Claude) was used to write the code, the case studies, the checking rules and the draft of this README, including the hand calculations and three-case analysis.

Changes I made myself: ______________
