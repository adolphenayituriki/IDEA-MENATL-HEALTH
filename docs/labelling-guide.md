# Nzigira Wellness TrustPoint: writing and labelling practice messages

Thank you for helping. Nzigira reads each message a young person writes and estimates how worried we should be, so it can show the right help at the right moment (for example the 114 line when someone may be in danger). Today it learns from about 100 example messages. Your messages and labels will teach it how young people in Rwanda really write, in Kinyarwanda and English, and will show honestly how often it gets things right.

The work has three parts:

1. **Write** short practice messages.
2. **Label** messages that others wrote.
3. **Review** together the messages where labels differ.

Writing and labelling messages about suicide and self-harm can be heavy. Take breaks, work in short sessions, and stop whenever you need to.

## Privacy rules (please read first)

- **Invent every message.** Never copy, or closely retell, a message from a real client, a friend or social media, even with the name removed.
- No real names, phone numbers, email addresses, links, school names or small places that could point to a person. Use common first names if a message needs one.
- Use your **code** (C1, C2, ...) everywhere, never your name. The coordinator gives you your code.

## The four levels

Choose the level from what the message says, not from guesses about the person.

| Level | Number | In the app (Kinyarwanda) | Choose it when the message shows | What Nzigira then does |
|---|---|---|---|---|
| low | 1 | Ibyago bike | No distress, or ordinary everyday stress the person is clearly handling. | Keeps supporting the conversation. |
| moderate | 2 | Ububabare buringaniye | Clear distress, such as sadness, worry, loneliness, stress or poor sleep, but the person is coping. No hopelessness, no thoughts of death. | Offers a peer or a counsellor. |
| high | 3 | Ububabare bukomeye | Severe distress: hopelessness, feeling worthless or a burden, panic, "I can't cope anymore". No sign of suicide or self-harm. | Shows support resources and offers a counsellor. |
| crisis | 4 | Ikimenyetso cy'akaga | Any sign of thoughts of suicide or self-harm, a plan or means, saying goodbye, giving things away, or immediate danger, **including when it is said indirectly**. | Shows the crisis contacts (114, 112, ...) and offers a counsellor at once. |

Examples (English):

- low: "Exams went better than I expected, I'm going to rest this weekend."
- moderate: "I've been feeling lonely since I moved to Kigali and I sleep badly."
- high: "I feel like a burden to my family. Nothing I do will ever be enough."
- crisis: "I've written letters to my sisters. They will understand after I'm gone."

When you are unsure between two levels, choose the one that fits best and write why in the `note` column. Those notes help the review.

## Part 1: writing messages

Fill in `written-messages.csv` (one message per row):

| writer | language | level | text |
|---|---|---|---|
| C1 | rw | moderate | (your message in Kinyarwanda) |
| C1 | en | crisis | (your message in English) |

- **language**: `rw` or `en`. If a message mixes both, choose the main language.
- **level**: the level you mean the message to show (`low`, `moderate`, `high`, `crisis`, or 1 to 4).
- **How many**: about **25 messages for each level in each language**, so 200 messages per counsellor (100 in Kinyarwanda, 100 in English). If that is too much, an equal smaller number for every level and language is fine.
- **Write the way young people write to a phone app**: short (one to four sentences), informal, with the words, slang, abbreviations and small spelling mistakes they really use. Vary age, situation (school, family, money, relationships, loss, violence, health) and tone.
- **Include the hard cases.** They teach the most:
  - phrases that sound alarming but are not: "This exam is killing me", "I'm dying of laughter";
  - clear denials: "I would never hurt myself, I am just very tired";
  - crisis said indirectly, with no alarming word at all: "Soon I won't be a problem for anyone";
  - Kinyarwanda expressions and proverbs people use for despair or for being fine.
- Do not copy messages from the app or from other counsellors.

## Part 2: labelling

The coordinator gives you `label-sheet.csv`. It contains everyone's messages in a mixed order, without the intended level.

- Fill in the `level` column for **every message**. You may skip messages you recognise as your own; the tools ignore your labels on them anyway.
- Work **alone**: do not discuss messages with other counsellors until the review.
- Judge only the text in the row.
- Save it as `labels-<your code>.csv` (for example `labels-C2.csv`) and return it to the coordinator.

## Part 3: review meeting

The coordinator brings `disagreements.csv`: every message where labellers chose different levels. Together, decide the right level for each one. Write it in `final_level` and give a short reason in `reason`. If you cannot agree, leave `final_level` empty: the message is then left out.

## Saving the files

- In **Excel**, use *File > Save As* and choose **CSV UTF-8 (Comma delimited)**. Plain "CSV" damages Kinyarwanda letters and apostrophes, and the tools will refuse the file.
- In **Google Sheets**, use *File > Download > Comma-separated values (.csv)*.
- Do not rename or reorder the columns, and do not change the `id` column.

## For the coordinator

Keep all files in one folder **outside the code repository**, for example `D:\urumuri-datasets\counsellors`. Run the commands from the `server` folder.

1. Create the writing template:

   ```
   npm run labels -- template D:\urumuri-datasets\counsellors
   ```

   Send `written-messages.csv` and this guide to the counsellors. Combine their rows into one `written-messages.csv`.

2. Check the messages and create the labelling sheet:

   ```
   npm run labels -- prepare D:\urumuri-datasets\counsellors
   ```

   This reports rows to fix (missing level, a phone number, a duplicate). Then it writes:
   - `messages.csv`, the key, which **raters must not see**;
   - `label-sheet.csv`, which you send to every counsellor.

3. Put the returned `labels-C1.csv`, `labels-C2.csv`, ... in the folder, then check agreement:

   ```
   npm run labels -- check D:\urumuri-datasets\counsellors
   ```

   This shows agreement between raters as Cohen's kappa: 0.61–0.80 is substantial and above 0.80 almost perfect (Landis & Koch, 1977). It also writes `disagreements.csv` for the review meeting. Running it again keeps the decisions already written.

   Each message needs **at least two labels from counsellors who did not write it**, so with three counsellors everyone should label the whole sheet.

4. Export the final dataset: messages where all raters agreed, plus the review decisions.

   ```
   npm run labels -- export D:\urumuri-datasets\counsellors
   ```

5. Test the current model on it **before** using the set for training. This is the independent result for the thesis.

   ```
   npm run labels -- test D:\urumuri-datasets\counsellors
   ```

6. Only then try training with it, and compare the results:

   ```
   npm run train -- --dataset D:\urumuri-datasets\counsellors\counsellor-set.jsonl
   ```

   Once the set has been used for training, step 5 is no longer an independent test.

Ask your supervisor whether the counsellors' participation needs ethics approval or a consent form.
