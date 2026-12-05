// Display-only overrides for expressions whose linear source is ambiguous.
// Evidence: answer-key/independent calculation cross-check; original paper not available.
// These strings never alter question, answer, answerType, correctOptionIds or scoring data.
export const displayQuestionOverrides = Object.freeze({
  // 3a/3b simplifies to a/b (option C), so 3b is the intended denominator.
  Q0415: '若 b≠0，下列与 3a/(3b) 恒等的式子是（　）',
  // (a/b) ÷ (2a/3b) = 3/2 (option B), so 3b is the intended denominator.
  Q0423: '计算 (a/b) ÷ (2a/(3b))，其中 a、b 均不为 0，结果是（　）',
});
