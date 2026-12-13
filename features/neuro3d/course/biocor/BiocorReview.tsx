import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ClipboardList, Sunrise } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link, useSearchParams } from 'react-router-dom';
import guided from './guided.md?raw';
import detail from './today.md?raw';
import morning from './morning.md?raw';
import mock from './mock.md?raw';
import { biocorPath, biocorMockPath, biocorMorningPath } from './paths';
import './biocor.css';

function splitTopics(content: string, level: '##' | '###') {
  const headings = [...content.matchAll(new RegExp(`^${level} (.+)$`, 'gm'))];
  return [
    { id: 'inicio', title: 'Visão geral', body: content.slice(0, headings[0]?.index ?? content.length) },
    ...headings.map((heading, index) => ({
      id: String(index + 1),
      title: heading[1],
      body: content.slice((heading.index ?? 0) + heading[0].length, headings[index + 1]?.index).trim(),
    })),
  ];
}

const studyTopics = splitTopics(guided, '##').slice(1);
const studyDetails = splitTopics(detail, '##').slice(2);
const mockTopics = splitTopics(mock.replace(/^## .+\n+/, ''), '###');
const sessions = [
  { id: 'hoje', title: 'Revisão dirigida', duration: '4h30', path: biocorPath, icon: BookOpen, topics: studyTopics },
  { id: 'simulado', title: 'Simulado discursivo', duration: '90 min', path: biocorMockPath, icon: ClipboardList, topics: mockTopics },
  { id: 'manha', title: 'Antes das 8h', duration: '10 min', path: biocorMorningPath, icon: Sunrise,
    topics: [{ id: 'inicio', title: 'Antes das 8h · 10 minutos', body: morning.replace(/^## .+\n+/, '') }] },
];

const components: Components = {
  h2: ({ node: _node, ...props }) => <h3 {...props} />,
  h3: ({ node: _node, ...props }) => <h4 {...props} />,
  table: ({ node: _node, ...props }) =>
    <div className="nri-course-scroll biocor-table" role="region" aria-label="Quadro de revisão" tabIndex={0}><table {...props} /></div>,
  blockquote: ({ node: _node, ...props }) => <blockquote className="biocor-recall" {...props} />,
};

const answers = /(^\*\*(?:Espelho|Resposta-modelo)\.\*\*[^\n]*(?:\n\n(?:[1-5]\. [^\n]+\n?)+)?(?:\n+\*\*(?:Erro que muda a conduta|Critério de correção)\.\*\*[^\n]+)?)/gm;

function ReviewMarkdown({ content }: { content: string }) {
  return content.split(answers).map((chunk, index) => {
    const answer = chunk.match(/^\*\*(Espelho|Resposta-modelo)\.\*\*/);
    if (answer) {
      return <details className="biocor-answer" key={index}>
        <summary>{answer[1] === 'Espelho' ? 'Conferir espelho' : 'Abrir resposta-modelo'}</summary>
        <div><ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {chunk.slice(answer[0].length).trim()}
        </ReactMarkdown></div>
      </details>;
    }
    return chunk.trim() ? <ReactMarkdown key={index} remarkPlugins={[remarkGfm]} components={components}>{chunk}</ReactMarkdown> : null;
  });
}

export default function BiocorReview() {
  const [params] = useSearchParams();
  const session = sessions.find(({ id }) => id === params.get('sessao')) ?? sessions[0];
  const topic = session.topics.find(({ id }) => id === params.get('topico')) ?? session.topics[0];
  const position = session.topics.indexOf(topic);
  const previous = session.topics[position - 1];
  const next = session.topics[position + 1];
  const heading = useRef<HTMLHeadingElement>(null);
  const hasIndex = session.topics.length > 1;
  const studyDetail = session.id === 'hoje' && position > 0 ? studyDetails[position - 1] : undefined;
  const references = session.id === 'hoje' && position === 0 ? studyDetails.at(-1) : undefined;
  const topicPath = (id: string) => id === session.topics[0].id ? session.path : `${session.path}&topico=${id}`;

  useEffect(() => {
    heading.current?.focus();
  }, [session.id, topic.id]);

  return <section className="nri-course-main biocor" aria-label="Revisão discursiva Biocor">
    <header className="biocor-header">
      <h2>Revisão discursiva Biocor</h2>
      <p>Leia o caso, acompanhe a decisão e escreva a sua resposta.</p>
    </header>
    <nav className="biocor-sessions" aria-label="Sessões da revisão Biocor">
      {sessions.map(({ id, title, duration, path, icon: Icon }) =>
        <Link key={id} to={path} aria-current={id === session.id ? 'page' : undefined}>
          <Icon size={19} aria-hidden="true" />
          <span>{title}<small>{duration}</small></span>
        </Link>
      )}
    </nav>
    <div className={hasIndex ? 'biocor-layout' : undefined}>
      {hasIndex && <nav className="biocor-index" aria-label={session.id === 'hoje' ? 'Temas da revisão dirigida' : 'Questões do simulado'}>
        {session.topics.map(item => <Link key={item.id} to={topicPath(item.id)}
          aria-current={item.id === topic.id ? 'page' : undefined}>{item.title}</Link>)}
      </nav>}
      <article className="nri-course-text biocor-content" aria-labelledby="biocor-topic">
        <h3 id="biocor-topic" ref={heading} tabIndex={-1}>{session.id === 'simulado' && topic.id === 'inicio' ? 'Simulado discursivo · 90 minutos' : topic.title}</h3>
        <div key={`${session.id}:${topic.id}`}>
          <ReviewMarkdown content={topic.body} />
          {(studyDetail || references) && <details className="biocor-answer biocor-reference">
            <summary>{studyDetail ? 'Consultar quadros e critérios deste tema' : 'Consultar cobertura e fontes'}</summary>
            <div><ReviewMarkdown content={(studyDetail ?? references)!.body} /></div>
          </details>}
        </div>
        {hasIndex && <nav className="biocor-next" aria-label="Navegação entre temas">
          {previous && <Link to={topicPath(previous.id)}><ArrowLeft size={16} aria-hidden="true" /> Anterior</Link>}
          {next && <Link to={topicPath(next.id)}>Próximo <ArrowRight size={16} aria-hidden="true" /></Link>}
        </nav>}
      </article>
    </div>
  </section>;
}
