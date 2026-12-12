/** Prompts the person copies into an AI assistant to turn notes into importable JSON. */
export const IDENTIFICATION_PROMPT = `You are converting study notes into JSON for a flashcard and quiz app. Convert the notes at the bottom into ONE valid JSON object and output ONLY that JSON. No code fences and no explanations.

FORMAT (identification cards, where the student types the answer):
{"cards":[{"question":"clue or definition shown to the student","answer":"the term to identify","alt":["other accepted answers"]}]}
For enumeration cards, use an answer array: {"question":"List the three phases","answer":["Plan","Do","Review"]}. Students may answer in any order.

RULES:
1. Make one card per term or concept. For lines like "Term - definition", the definition becomes the question and the term becomes the answer.
2. Keep the wording of the notes. Do not add facts that are not in the notes.
3. The question must NOT contain the answer or an obvious part of it. Rewrite the clue if needed so it still makes sense on its own (for example start with "This is..." or "What is...").
4. The answer must be short (1 to 5 words) and plain text. Remove markdown symbols such as ** and *.
5. Put abbreviations, full names and common alternate spellings in "alt" (for example answer "Flight Information Display System" with alt ["FIDS"]). Use [] if there are none.
6. Every card must have the keys question, answer and alt.
7. The output must be valid JSON: double quotes only, no trailing commas, and escape any quotes inside text.
8. Cover EVERY term in the notes. Do not stop early and do not summarize.

NOTES:
(paste your markdown notes here)`;

export const MULTIPLE_CHOICE_PROMPT = `You are converting study notes into JSON for a flashcard and quiz app. Convert the notes at the bottom into ONE valid JSON object and output ONLY that JSON. No code fences and no explanations.

FORMAT (multiple choice cards):
{"cards":[{"question":"the question","choices":["choice 1","choice 2","choice 3","choice 4"],"answer":"exact text of the correct choice"}]}

RULES:
1. Make one question per term or concept in the notes. Questions can be definition based ("Which system displays flight status to passengers?") or term based ("What does AODB stand for?").
2. Use exactly 4 choices. Choices are plain text only, with no letter prefixes such as "A." or "1)".
3. "answer" must be copied EXACTLY, character for character, from one of the choices.
4. Wrong choices must be plausible. Prefer other terms or definitions from the same notes. Never use a choice that could also be correct. Do not use "all of the above" or "none of the above".
5. Vary the position of the correct choice. Do not always put it first or last.
6. Keep the wording of the notes. Do not add facts that are not in the notes.
7. Remove markdown symbols such as ** and *.
8. The output must be valid JSON: double quotes only, no trailing commas, and escape any quotes inside text.
9. Cover EVERY term in the notes. Do not stop early and do not summarize.

NOTES:
(paste your markdown notes here)`;

export const BREAK_ACTIVITIES = [
  'Review the module again for 5 minutes', 'Do 5 push ups', 'Drink a glass of water',
  'Take a 5 minute break away from your screen', 'Do 10 jumping jacks', 'Stretch your neck and shoulders for 1 minute',
  'Stand up and walk around the room once', 'Do 10 squats', 'Explain one concept out loud as if teaching a friend',
  'Write the 3 hardest terms on paper from memory', 'Take 5 slow deep breaths',
];
