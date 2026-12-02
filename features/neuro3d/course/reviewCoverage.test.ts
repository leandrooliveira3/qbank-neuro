import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from './content/index.json';
import priorities from './content/review-priorities.json';
import { groupReviewQuestions } from './reviewCoverage';
import type { BlockContent } from './model';

describe('correspondência entre banco e revisão final', () => {
  it.each(manifest)('mapeia as 100 questões do bloco $id uma única vez', (block) => {
    const { lessons, questions }: BlockContent = JSON.parse(readFileSync(
      new URL(`./content/block-${block.id}.json`, import.meta.url), 'utf8',
    ));
    const review = groupReviewQuestions(questions);
    expect(new Set(review.keys())).toEqual(new Set(block.lessons.map(({ id }) => id)));
    expect(lessons.map(({ id }) => id)).toEqual(block.lessons.map(({ id }) => id));
    for (const lesson of lessons) {
      expect(priorities[lesson.id as keyof typeof priorities].recall.trim()).not.toBe('');
      expect(priorities[lesson.id as keyof typeof priorities].trap.trim()).not.toBe('');
      expect(lesson.points.length).toBeGreaterThan(0);
      for (const { concept, takeaway } of lesson.points) {
        expect(concept.trim()).not.toBe('');
        expect(takeaway.trim()).not.toBe('');
      }
    }
    const mappedNumbers = [...review.values()].flat().map((row) => {
      const question = questions[row.number - 1];
      expect(row.question).toBe(question);
      expect(question.prompt.trim()).not.toBe('');
      expect(question.options[question.answer].trim()).not.toBe('');
      expect(review.get(question.lesson)).toContain(row);
      expect(row.rationale.trim()).not.toBe('');
      return row.number;
    }).sort((a, b) => a - b);
    expect(mappedNumbers).toEqual(Array.from({ length: 100 }, (_, index) => index + 1));
  });

  it('mantém os enunciados separados e extrai comentários completos por alternativa', () => {
    const question = {
      id: '1', lesson: '1A', prompt: 'Qual critério?', origin: 'histórico' as const,
      options: ['Primeiro critério', 'Segundo critério', 'Terceiro critério'],
      answer: 1, explanation: 'A. Primeiro comentário.\nB. Correta. Justificativa completa.\nC. Terceiro comentário.',
    };
    const related = { ...question, id: '2', prompt: 'Em qual caso se aplica?', explanation: 'B. Correta. Comentário único.' };
    expect(groupReviewQuestions([question, related]).get('1A')).toEqual([
      { question, number: 1, rationale: 'Justificativa completa.',
        alternatives: ['Primeiro comentário.', 'Correta. Justificativa completa.', 'Terceiro comentário.'] },
      { question: related, number: 2, rationale: related.explanation, alternatives: undefined },
    ]);
  });
});
