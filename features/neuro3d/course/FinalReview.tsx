import { Fragment, useMemo, useState, type MouseEventHandler } from 'react';
import { Link } from 'react-router-dom';
import { reviewPriorities } from './ReviewTable';
import { groupReviewQuestions } from './reviewCoverage';
import type { Block, BlockContent } from './model';

export default function FinalReview({ block, data, failed, lessonLink, quizLink, onFollow }: {
  block: Block;
  data?: BlockContent;
  failed?: boolean;
  lessonLink: (id: string) => string;
  quizLink: string;
  onFollow: MouseEventHandler<HTMLAnchorElement>;
}) {
  const [expanded, setExpanded] = useState<string>();
  const questionsByLesson = useMemo(() => groupReviewQuestions(data?.questions ?? []), [data]);
  const lessons = useMemo(() => new Map(data?.lessons.map(lesson => [lesson.id, lesson])), [data]);

  return <>
    <div className="nri-course-section-title">
      <p>{data ? `${data.questions.length} questões do bloco mapeadas por aula` :
        failed ? 'Os pontos e as questões do bloco não carregaram. Recarregue a página para tentar novamente.' : 'Carregando pontos das aulas e questões…'}</p>
      <Link to={quizLink} onClick={onFollow}>Praticar as questões do bloco</Link>
    </div>
    <div className="nri-course-scroll nri-final-review" tabIndex={0} role="region"
      aria-label={`Revisão final do bloco ${block.id}`}>
      <table>
        <thead><tr><th scope="col">Aula e tema</th><th scope="col">Pontos centrais e decorebas</th><th scope="col">Pegadinha</th></tr></thead>
        <tbody>{block.lessons.map((lesson) => {
          const priority = reviewPriorities[lesson.id];
          const concepts = questionsByLesson.get(lesson.id) ?? [];
          const points = lessons.get(lesson.id)?.points ?? [];
          const count = concepts.length;
          const isOpen = expanded === lesson.id;
          const detailId = `nri-final-concepts-${lesson.id}`;
          return <Fragment key={lesson.id}>
            <tr>
              <th scope="row"><Link to={lessonLink(lesson.id)} onClick={onFollow}>
                {lesson.id} · {lesson.title}
              </Link>
                {count > 0 && <button type="button" className="nri-final-bank-toggle"
                  aria-expanded={isOpen} aria-controls={isOpen ? detailId : undefined}
                  onClick={() => setExpanded(isOpen ? undefined : lesson.id)}>
                  {isOpen ? 'Recolher' : 'Ver'} conceitos da aula e de {count} {count === 1 ? 'questão' : 'questões'}
                </button>}
              </th>
              <td>{priority?.recall}</td><td>{priority?.trap}</td>
            </tr>
            {isOpen && <tr><td colSpan={3} id={detailId}>
              <div className="nri-final-detail">
                <details>
                  <summary>Pontos da aula ({points.length})</summary>
                  <dl className="nri-final-points">
                    {points.map(({ concept, takeaway }) => <div key={concept}>
                      <dt>{concept}</dt><dd>{takeaway}</dd>
                    </div>)}
                  </dl>
                </details>
                <ul className="nri-final-bank-notes">
                  {concepts.map(({ question, number, rationale, alternatives }) => <li key={question.id}>
                    <small>Questão {number} do bloco · {question.origin === 'histórico' ? 'Banco histórico' : 'Questão de revisão'}</small>
                    <p className="nri-final-question">{question.prompt}</p>
                    <p><strong>Gabarito {String.fromCharCode(65 + question.answer)}</strong> · {question.options[question.answer]}</p>
                    {rationale && <p>{rationale}</p>}
                    {alternatives && <details>
                      <summary>Comentários das alternativas</summary>
                      <ol type="A">{alternatives.map((comment, index) => <li key={index}>
                        <strong>{question.options[index]}</strong><p>{comment}</p>
                      </li>)}</ol>
                    </details>}
                    {question.reference && <small>{question.reference.url
                      ? <a href={question.reference.url} target="_blank" rel="noreferrer">{question.reference.label}</a>
                      : question.reference.label}</small>}
                  </li>)}
                </ul>
              </div>
            </td></tr>}
          </Fragment>;
        })}</tbody>
      </table>
    </div>
  </>;
}
