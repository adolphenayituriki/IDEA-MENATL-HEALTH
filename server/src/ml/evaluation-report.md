# Distress-indicator model evaluation

Generated: 2026-12-15T10:08:36.770Z  
Method: Stratified 5-fold cross-validation (stratified by label and language, seed 42)  
Dataset: n=108 (en: 57, rw: 51); sources: built-in seed set (108)

## Deployed pipeline (lexicon + ML model)

| Scope | Task | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|---|
| All | 4-level (macro) | 69.4% | 73.5% | 69.5% | 68.9% |
| All | Distress indicator | 85.2% | 84.4% | 98.8% | 91.0% |
| All | Crisis indicator | 90.7% | 76.7% | 88.5% | 82.1% |
| English | 4-level (macro) | 68.4% | 71.4% | 68.8% | 66.5% |
| English | Distress indicator | 80.7% | 80.8% | 97.7% | 88.4% |
| English | Crisis indicator | 89.5% | 70.6% | 92.3% | 80.0% |
| Kinyarwanda | 4-level (macro) | 70.6% | 75.2% | 70.6% | 71.2% |
| Kinyarwanda | Distress indicator | 90.2% | 88.6% | 100.0% | 94.0% |
| Kinyarwanda | Crisis indicator | 92.2% | 84.6% | 84.6% | 84.6% |

**Per level (all languages)**

| Level | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| low | 91.7% | 42.3% | 57.9% | 26 |
| moderate | 55.6% | 66.7% | 60.6% | 30 |
| high | 70.0% | 80.8% | 75.0% | 26 |
| crisis | 76.7% | 88.5% | 82.1% | 26 |

**Confusion matrix (rows = actual, columns = predicted)**

| | low | moderate | high | crisis |
|---|---|---|---|---|
| low | 11 | 11 | 1 | 3 |
| moderate | 1 | 20 | 7 | 2 |
| high | 0 | 3 | 21 | 2 |
| crisis | 0 | 2 | 1 | 23 |

## ML model only

| Scope | Task | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|---|
| All | 4-level (macro) | 66.7% | 68.0% | 66.9% | 67.1% |
| All | Distress indicator | 87.0% | 88.6% | 95.1% | 91.8% |
| All | Crisis indicator | 88.9% | 75.0% | 80.8% | 77.8% |
| English | 4-level (macro) | 64.9% | 66.5% | 65.5% | 64.9% |
| English | Distress indicator | 82.5% | 85.1% | 93.0% | 88.9% |
| English | Crisis indicator | 89.5% | 70.6% | 92.3% | 80.0% |
| Kinyarwanda | 4-level (macro) | 68.6% | 71.6% | 69.1% | 69.5% |
| Kinyarwanda | Distress indicator | 92.2% | 92.7% | 97.4% | 95.0% |
| Kinyarwanda | Crisis indicator | 88.2% | 81.8% | 69.2% | 75.0% |

**Per level (all languages)**

| Level | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| low | 80.0% | 61.5% | 69.6% | 26 |
| moderate | 56.3% | 60.0% | 58.1% | 30 |
| high | 60.7% | 65.4% | 63.0% | 26 |
| crisis | 75.0% | 80.8% | 77.8% | 26 |

**Confusion matrix (rows = actual, columns = predicted)**

| | low | moderate | high | crisis |
|---|---|---|---|---|
| low | 16 | 6 | 1 | 3 |
| moderate | 3 | 18 | 7 | 2 |
| high | 1 | 6 | 17 | 2 |
| crisis | 0 | 2 | 3 | 21 |

## Notes

- Outputs are potential indicators for human review, not clinical diagnoses.
- The safety lexicon was written by hand and may share phrases with the seed examples, so pipeline scores on the built-in seed set are likely optimistic. Report results on an independent, ethically approved dataset for the final evaluation.
- For the crisis-indicator task, recall (missed crises) matters more than precision (false alarms), because a false alarm only shows support contacts.
- The dataset is small (n=108); metrics have wide uncertainty and should be read as indicative only.
