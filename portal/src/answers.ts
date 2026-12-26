/** Line to paste in `respostas.yml`. JSON strings are valid YAML, so quotes and accents need no other care. */
export const answerLine = (question: string, answer: string, by: string, day: string) =>
  `${JSON.stringify(question)}: { answer: ${JSON.stringify(answer.trim().replace(/\s+/g, ' '))}, by: ${JSON.stringify(by.trim())}, at: ${day} }`;
