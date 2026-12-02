import type { CourseQuestion } from './model';

type ReviewQuestion = {
  question: CourseQuestion;
  number: number;
  rationale: string;
  alternatives?: string[];
};

export function groupReviewQuestions(questions: CourseQuestion[]): Map<string, ReviewQuestion[]> {
  const lessons = new Map<string, ReviewQuestion[]>();
  questions.forEach((question, index) => {
    const [intro, ...parts] = question.explanation.split(/^\s*([A-E])[.)]\s+/gm);
    // Use the keyed explanations only for a complete list in the same order as the options.
    const letters = parts.filter((_, position) => position % 2 === 0).join('');
    const comments = parts.filter((_, position) => position % 2 === 1).map(comment => comment.trim());
    const alternatives = !intro.trim() && letters === 'ABCDE'.slice(0, question.options.length) &&
      comments.every(Boolean) ? comments : undefined;
    const rationale = alternatives
      ? alternatives[question.answer].replace(/^corret[ao][.!:]\s*/i, '')
      : question.explanation.trim();
    const entry = { question, number: index + 1, rationale, alternatives };
    const entries = lessons.get(question.lesson);
    if (entries) entries.push(entry);
    else lessons.set(question.lesson, [entry]);
  });
  return lessons;
}
