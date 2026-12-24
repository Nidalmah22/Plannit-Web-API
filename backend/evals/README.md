# Measuring the chat, before and after

1. Put about 100 real sentences in `evals/sentences.txt`, one per line (format: `sentences.example.txt`).
   For a change or a cancellation, give what was already known in `had`, and in `expect` what should remain.
   Keep 30 of them in a second file and do not look at them while improving the chat.
2. `node evals/run.js evals/sentences.txt`
3. Give `eval-results/sheet.csv` to three people. They score answers A and B without knowing
   which is old and which is new. `eval-results/key.json` says which was which.

The free plans allow about 100 requests a day for each model, and every sentence uses two.
"Before" is the first system prompt on the same models, so only our work differs.
