// Display-only overrides for expressions whose linear source is ambiguous.
// Evidence: answer-key/independent calculation cross-check; original paper not available.
// These strings never alter question, answer, answerType, correctOptionIds or scoring data.
export const displayQuestionOverrides = Object.freeze({
  // 3a/3b simplifies to a/b (option C), so 3b is the intended denominator.
  Q0415: '若 b≠0，下列与 3a/(3b) 恒等的式子是（　）',
  // (a/b) ÷ (2a/3b) = 3/2 (option B), so 3b is the intended denominator.
  Q0423: '计算 (a/b) ÷ (2a/(3b))，其中 a、b 均不为 0，结果是（　）',
  // a/b × 2b/3 = 2a/3 (option A). Keep the original written form of two multiplied
  // fractions: the bare linear form renders as one stacked fraction ((a/b)×2b)/3.
  Q0422: '计算 (a/b) × (2b/3)，其中 b≠0，结果是（　）',
});
// Display-only rewrites of original-explanation bodies (same guarantees as above:
// no question, answer, answerType, correctOptionIds or scoring data is touched).
// Q0410: parenthesize each divisor fraction after ÷ so the stacked fraction groups
// the divisor alone, (a^2−2a+1)/(a+1); the bare linear form let the '/' numerator
// capture swallow the whole leading expression across the ÷ operator, rendering
// 原式 = [(1−2/(a+1)) ÷ (a^2−2a+1)] / (a+1) instead of the intended grouping.
// Text is otherwise byte-identical to the frozen bank body.
export const explanationBodyOverrides = Object.freeze({
  Q0410: '【分析】本题考查了分式的化简求值，熟练掌握分式混合运算的运算顺序和运算法则是解题关键．原式括号中两项通分并利用同分母分式的减法法则计算，同时利用除法法则变形，约分得到最简结果，把a的值代入计算即可求出值．\n【详解】解：原式=(1−(2)/(a+1))÷((a^(2)−2a+1)/(a+1)) =((a+1)/(a+1)−(2)/(a+1))÷(((a−1)^(2))/(a+1)) =(a−1)/(a+1)⋅(a+1)/((a−1)^(2))\n=(1)/(a−1)，\n当a=−(1)/(2)时，原式=(1)/(a−1)=−(2)/(3)．',
});
