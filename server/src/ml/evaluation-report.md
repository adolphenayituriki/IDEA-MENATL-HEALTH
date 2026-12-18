# Distress-indicator model evaluation

Generated: 2026-12-18T07:25:49.304Z  
Method: Stratified 5-fold cross-validation (stratified by label and language, seed 42)  
Dataset: n=108 (en: 57, rw: 51); sources: built-in seed set (108)

## Deployed pipeline (lexicon + ML model)

| Scope | Task | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|---|
| All | 4-level (macro) | 69.4% | 70.1% | 70.2% | 69.5% |
| All | Distress indicator | 88.0% | 89.7% | 95.1% | 92.3% |
| All | Crisis indicator | 89.8% | 75.9% | 84.6% | 80.0% |
| English | 4-level (macro) | 64.9% | 64.9% | 66.0% | 64.7% |
| English | Distress indicator | 82.5% | 86.7% | 90.7% | 88.6% |
| English | Crisis indicator | 89.5% | 73.3% | 84.6% | 78.6% |
| Kinyarwanda | 4-level (macro) | 74.5% | 76.7% | 75.0% | 75.1% |
| Kinyarwanda | Distress indicator | 94.1% | 92.9% | 100.0% | 96.3% |
| Kinyarwanda | Crisis indicator | 90.2% | 78.6% | 84.6% | 81.5% |

**Per level (all languages)**

| Level | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| low | 81.0% | 65.4% | 72.3% | 26 |
| moderate | 60.0% | 50.0% | 54.5% | 30 |
| high | 63.6% | 80.8% | 71.2% | 26 |
| crisis | 75.9% | 84.6% | 80.0% | 26 |

**Confusion matrix (rows = actual, columns = predicted)**

| | low | moderate | high | crisis |
|---|---|---|---|---|
| low | 17 | 7 | 1 | 1 |
| moderate | 3 | 15 | 9 | 3 |
| high | 0 | 2 | 21 | 3 |
| crisis | 1 | 1 | 2 | 22 |

## ML model only

| Scope | Task | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|---|
| All | 4-level (macro) | 64.8% | 65.8% | 65.5% | 65.1% |
| All | Distress indicator | 88.0% | 91.6% | 92.7% | 92.1% |
| All | Crisis indicator | 86.1% | 72.0% | 69.2% | 70.6% |
| English | 4-level (macro) | 61.4% | 61.8% | 62.3% | 61.6% |
| English | Distress indicator | 82.5% | 88.4% | 88.4% | 88.4% |
| English | Crisis indicator | 87.7% | 71.4% | 76.9% | 74.1% |
| Kinyarwanda | 4-level (macro) | 68.6% | 70.7% | 69.5% | 69.1% |
| Kinyarwanda | Distress indicator | 94.1% | 95.0% | 97.4% | 96.2% |
| Kinyarwanda | Crisis indicator | 84.3% | 72.7% | 61.5% | 66.7% |

**Per level (all languages)**

| Level | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| low | 76.0% | 73.1% | 74.5% | 26 |
| moderate | 60.9% | 46.7% | 52.8% | 30 |
| high | 54.3% | 73.1% | 62.3% | 26 |
| crisis | 72.0% | 69.2% | 70.6% | 26 |

**Confusion matrix (rows = actual, columns = predicted)**

| | low | moderate | high | crisis |
|---|---|---|---|---|
| low | 19 | 5 | 1 | 1 |
| moderate | 3 | 14 | 10 | 3 |
| high | 1 | 3 | 19 | 3 |
| crisis | 2 | 1 | 5 | 18 |

## Notes

- Outputs are potential indicators for human review, not clinical diagnoses.
- The safety lexicon was written by hand and may share phrases with the seed examples, so pipeline scores on the built-in seed set are likely optimistic. Report results on an independent, ethically approved dataset for the final evaluation.
- For the crisis-indicator task, recall (missed crises) matters more than precision (false alarms), because a false alarm only shows support contacts.
- Common words such as "want", "to", "please" and "help" are left out of the model features (src/ml/features.ts). They were removed after ordinary requests ("Please help me choose a university course") were rated as crises because they share these words with crisis examples. The list was chosen while looking at these results, so it is not an independent test.
- The dataset is small (n=108); metrics have wide uncertainty and should be read as indicative only.
