import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link, useSearchParams } from 'react-router-dom';
import { topics } from './index';
import { evePath } from '../EvePath';
import EveVisual from './EveVisual';
import './eve.css';

const views = [
  { id: 'roteiro', short: 'Roteiro', title: 'O que revisar primeiro' },
  { id: 'imagens', short: 'Reconhecimento visual', title: 'Reconhecimento visual' },
  ...topics,
];

const linkTo = (id: string) => id === 'roteiro' ? evePath : `${evePath}&tema=${id}`;
const quickPlan = [
  { id: 'escalas', title: 'Escalas que trocam de desfecho',
    cue: 'ABCD₂ estratifica risco precoce após AIT. CHA₂DS₂-VASc estima risco tromboembólico na FA. PHASES estima ruptura e ELAPSS estima crescimento.' },
  { id: 'imagens', title: 'Reconhecimento venoso',
    cue: 'Fig. 1.60: mesencefálica lateral (9). Fig. 1.54: petroso superior (2) e inferior (3). Fig. 1.57: sistema condilar.' },
  { id: 'arterias', title: 'Embriologia e anastomoses',
    cue: 'Localize o canal ou forame e siga o destino do vaso. Compare as vias orbitárias, petrocavernosas e vertebrais.' },
  { id: 'arteriopatias', title: 'Wingspan e CREST-2',
    cue: 'Wingspan: diferencie seleção WEAVE de evidência de eficácia. CREST-2: cada procedimento teve seu próprio grupo clínico.' },
  { id: 'avc', title: 'Trombectomia e trombólise',
    cue: 'Separe DAWN e DEFUSE 3. Na diretriz de 2026, cruze oclusão, tempo, ASPECTS, NIHSS e mRS prévio.' },
  { id: 'lesoes', title: 'Fístulas, MAV e HSA',
    cue: 'Em FAV dural, siga a drenagem cortical. Na HSA, separe espessura da HSA e sangue intraventricular antes de pontuar Fisher.' },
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
      <p>Consulta rápida de escalas, estudos e figuras para provas de fellowship.</p>
    </header>
    <nav className="nri-course-modes nri-eve-nav" aria-label="Seções da revisão de véspera">
      {views.map(({ id, short }) => <Link key={id} to={linkTo(id)}
        aria-current={view.id === id ? 'page' : undefined}>{short}</Link>)}
    </nav>
    <section className="nri-eve-content" aria-label={view.title}>
      <h3 ref={heading} tabIndex={-1}>{view.title}</h3>
      {view.id === 'roteiro' && <>
        <p>Em 20 minutos, percorra os pontos abaixo e abra os quadros ou as figuras que precisar rever.</p>
        <ul className="nri-eve-quick">
          {quickPlan.map(({ id, title, cue }) => <li key={id}>
            <Link to={linkTo(id)}><strong>{title}</strong><span>{cue}</span></Link>
          </li>)}
        </ul>
        <p>Os relatos do Felício Rocho ajudam a priorizar o estudo. Para aprofundar, consulte as <Link to="/tools/nri?revisoes=finais">13 revisões finais do curso</Link>.</p>
      </>}
      {view.id === 'imagens' && <EveVisual />}
      {topic && <div className="nri-course-text">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
          h2: ({ node: _node, ...props }) => <h4 {...props} />,
          table: ({ node: _node, ...props }) => <div role="region" aria-label="Tabela de revisão" tabIndex={0} className="nri-course-scroll"><table {...props} /></div>,
        }}>{topic.text}</ReactMarkdown>
        <nav className="nri-course-modes" aria-label="Revisões relacionadas">
          {topic.blocks.map((block) => <Link key={block} to={`/tools/nri?revisoes=${block}`}>Revisão do bloco {block}</Link>)}
        </nav>
      </div>}
    </section>
  </section>;
}
