import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link, useSearchParams } from 'react-router-dom';
import { topics } from './index';
import { evePath } from '../EvePath';
import { recall } from './recall';
import EveVisual from './EveVisual';
import './eve.css';

const views = [
  { id: 'roteiro', short: 'Roteiro', title: 'O que revisar primeiro' },
  { id: 'imagens', short: 'Reconhecimento visual', title: 'Reconhecimento visual' },
  { id: 'retestes', short: 'Retestes rápidos', title: 'Retestes rápidos' },
  ...topics,
];

const linkTo = (id: string) => id === 'roteiro' ? evePath : `${evePath}&tema=${id}`;
const quickPlan = [
  ['escalas', '5 min', 'Refaça ABCD₂, CHA₂DS₂-VASc, PHASES/ELAPSS e ICH Score.'],
  ['imagens', '5 min', 'Identifique a mesencefálica lateral, os seios petrosos e as vias condilares.'],
  ['estudos', '5 min', 'Compare ISAT, BRAT, ISUIA, UCAS Japan e ARUBA.'],
  ['avc', '5 min', 'Reconstrua DAWN × DEFUSE 3, os cortes de large core e os critérios para basilar.'],
] as const;

export default function EveReview() {
  const [params] = useSearchParams();
  const view = views.find(({ id }) => id === params.get('tema')) ?? views[0]!;
  const topic = topics.find(({ id }) => id === view.id);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [view.id]);

  return <section className="nri-course-main nri-eve" aria-label="Bloco de revisão de véspera">
    <header>
      <p className="nri-course-kicker">Bloco extra do Curso NRI 2027</p>
      <h2>Revisão de véspera</h2>
      <p>Decorebas, pegadinhas e reconhecimento de estruturas para provas de fellowship.</p>
    </header>
    <nav className="nri-course-modes nri-eve-nav" aria-label="Seções da revisão de véspera">
      {views.map(({ id, short }) => <Link key={id} to={linkTo(id)}
        aria-current={view.id === id ? 'page' : undefined}>{short}</Link>)}
    </nav>
    <section className="nri-eve-content" aria-label={view.title}>
      <h3 ref={heading} tabIndex={-1}>{view.title}</h3>
      {view.id === 'roteiro' && <>
        <p>Com <strong>20 minutos</strong>, siga o roteiro abaixo. Com <strong>45–60 minutos</strong>, acrescente os demais tópicos e termine pelos retestes.</p>
        <ol className="nri-lesson-list nri-eve-plan">
          {quickPlan.map(([id, time, item]) => <li key={id}><Link to={linkTo(id)}><b>{time}</b><span>{item}</span></Link></li>)}
        </ol>
        <p>As prioridades partem de relatos de candidatos do Felício Rocho e do índice histórico de provas USP/CBR. Os relatos orientam a ordem de revisão e não estimam a frequência de cobrança.</p>
        <Link className="nri-course-primary" to={linkTo('retestes')}>Começar pelos retestes</Link>
      </>}
      <div hidden={view.id !== 'imagens'}>
        <EveVisual />
      </div>
      {view.id === 'retestes' && <ol className="nri-eve-recall">
        {recall.map(([title, prompt, answer]) => <li key={prompt} className="nri-eve-card">
          <p className="nri-course-kicker">{title}</p>
          <p><strong>{prompt}</strong></p>
          <details><summary>Revelar resposta</summary><p>{answer}</p></details>
        </li>)}
      </ol>}
      {topic && <div className="nri-course-text">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
          h2: ({ node: _node, ...props }) => <h4 {...props} />,
          table: ({ node: _node, ...props }) => <div role="region" aria-label="Tabela de revisão" tabIndex={0} className="nri-course-scroll"><table {...props} /></div>,
        }}>{topic.text}</ReactMarkdown>
        <Link to={linkTo('retestes')}>Ir para os retestes</Link>
      </div>}
    </section>
  </section>;
}
