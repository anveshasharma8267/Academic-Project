# Medical Knowledge Base Sources — FemSense AI

All documents stored in `backend/knowledge_base/` were retrieved directly from publicly accessible, authoritative public-health and clinical guideline publishers on **2026-12-11** using [backend/scripts/fetch_medical_sources.py](../backend/scripts/fetch_medical_sources.py) and indexed locally into ChromaDB (`kb-2026-12-11`).

**Review Status Notice:** Every source below is an authentic public-health educational or clinical guideline document, marked `verified_public_source_unreviewed_clinically` because the prototype system and deterministic safety rules have not undergone formal independent clinician/regulatory audit.

## Verified Source Manifest

| Source ID | Title | Organization | Source URL | Pub / Updated Date | Retrieval Date | Chars |
|---|---|---|---|---|---|---|
| `who_pcos_factsheet` | Polycystic ovary syndrome — WHO Fact Sheet | World Health Organization (WHO) | https://www.who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome | Not in meta | 2026-12-11 | 7,814 |
| `who_endometriosis_factsheet` | Endometriosis — WHO Fact Sheet | World Health Organization (WHO) | https://www.who.int/news-room/fact-sheets/detail/endometriosis | Not in meta | 2026-12-11 | 8,391 |
| `nhs_pcos` | Polycystic ovary syndrome (PCOS) — NHS Condition Guide | National Health Service (NHS UK) | https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/ | Pub: 1 Jul 2026 / Mod: 5 Nov 2026 | 2026-12-11 | 5,332 |
| `nhs_endometriosis` | Endometriosis — NHS Condition Guide | National Health Service (NHS UK) | https://www.nhs.uk/conditions/endometriosis/ | Pub: 20 Oct 2017 / Mod: 29 Apr 2026 | 2026-12-11 | 5,937 |
| `nhs_fibroids` | Fibroids — NHS Condition Guide | National Health Service (NHS UK) | https://www.nhs.uk/conditions/fibroids/ | Pub: 10 Apr 2026 / Mod: 15 Apr 2026 | 2026-12-11 | 3,374 |
| `nhs_heavy_periods` | Heavy periods — NHS Condition Guide | National Health Service (NHS UK) | https://www.nhs.uk/conditions/heavy-periods/ | Pub: 23 Oct 2017 / Mod: 3 Nov 2026 | 2026-12-11 | 2,723 |
| `nichd_pcos_overview` | Polycystic Ovary Syndrome (PCOS) — NICHD Health Topic | NIH / NICHD | https://www.nichd.nih.gov/health/topics/pcos | Not in meta | 2026-12-11 | 2,923 |
| `nichd_pcos_symptoms` | What are the symptoms of PCOS? — NICHD | NIH / NICHD | https://www.nichd.nih.gov/health/topics/pcos/conditioninfo/symptoms | Not in meta | 2026-12-11 | 7,233 |
| `nichd_pcos_diagnosis` | How do health care providers diagnose PCOS? — NICHD | NIH / NICHD | https://www.nichd.nih.gov/health/topics/pcos/conditioninfo/diagnose | Not in meta | 2026-12-11 | 2,984 |
| `nichd_endometriosis_symptoms` | What are the symptoms of endometriosis? — NICHD | NIH / NICHD | https://www.nichd.nih.gov/health/topics/endometri/conditioninfo/symptoms | Not in meta | 2026-12-11 | 5,607 |
| `nichd_uterine_fibroids_symptoms` | What are the symptoms of uterine fibroids? — NICHD | NIH / NICHD | https://www.nichd.nih.gov/health/topics/uterine/conditioninfo/symptoms | Not in meta | 2026-12-11 | 1,498 |
| `nichd_menstruation_irregularities` | What are menstrual irregularities? — NICHD | NIH / NICHD | https://www.nichd.nih.gov/health/topics/menstruation/conditioninfo/irregularities | Not in meta | 2026-12-11 | 4,171 |
| `nice_ng88_hmb` | Heavy menstrual bleeding: assessment and management (NG88) | National Institute for Health and Care Excellence (NICE) | https://www.nice.org.uk/guidance/ng88/chapter/Recommendations | Not in meta | 2026-12-11 | 18,607 |

## Deterministic Safety Rule Sources
1. `RULE_PREGNANCY_PAIN_BLEEDING`: NHS / ACOG early pregnancy warning guidance (pelvic pain or vaginal bleeding with possible pregnancy warrants urgent clinical exclusion of ectopic pregnancy or pregnancy loss).
2. `RULE_HEAVY_BLEEDING_SYNCOPE`: NHS Heavy Periods & ACOG acute menstrual bleeding guidance (heavy/prolonged bleeding with dizziness or fainting suggests acute blood loss/anemia).
3. `RULE_SEVERE_ACUTE_PAIN_OR_SYNCOPE`: NHS / ACOG urgent abdominal/pelvic pain criteria.
4. `RULE_PROMPT_EVALUATION_FEATURES`: NICE NG88 Heavy Menstrual Bleeding & NHS Endometriosis/Fibroids symptom guidance.
5. `RULE_ADOLESCENT_CONSIDERATION`: NICHD PCOS Diagnosis / ACOG adolescent menstrual health guidance (physiological HPO-axis immaturity and avoiding adult diagnostic cutoffs in adolescents).
