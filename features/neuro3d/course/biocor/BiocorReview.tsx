import { isValidElement, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link, useSearchParams } from 'react-router-dom';
import today from './today.md?raw';
import morning from './morning.md?raw';
import mock from './mock.md?raw';

import { biocorPath, biocorMockPath, biocorMorningPath } from './paths';

const sessions = [
  { id: 'hoje', title: 'Revisão de hoje', path: biocorPath, content: today },
  { id: 'simulado', title: 'Simulado discursivo', path: biocorMockPath, content: mock },
  { id: 'manha', title: 'Antes das 8h', path: biocorMorningPath, content: morning },
];

export default function BiocorReview() {
  const [params] = useSearchParams();
  const current = sessions.find(({ id }) => id === params.get('sessao')) ?? sessions[0];
  const next = sessions[(sessions.indexOf(current) + 1) % sessions.length];
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, [current.id]);

  return <section className="nri-course-main" aria-label="Revisão discursiva Biocor">
    <h2 ref={heading} tabIndex={-1}>Revisão discursiva Biocor</h2>
    <nav className="nri-course-modes" aria-label="Sessões da revisão Biocor">
      {sessions.map(({ id, title, path }) =>
        <Link key={id} to={path} aria-current={id === current.id ? 'page' : undefined}>{title}</Link>
      )}
    </nav>
    <div className="nri-course-text">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        h2: ({ node: _node, ...props }) => <h3 {...props} />,
        h3: ({ node: _node, ...props }) => <h4 {...props} />,
        table: ({ node: _node, ...props }) =>
          <div className="nri-course-scroll" role="region" aria-label="Quadro de revisão" tabIndex={0}><table {...props} /></div>,
        p: ({ node: _node, children, ...props }) => {
          const [first, ...answer] = Array.isArray(children) ? children : [children];
          if (isValidElement<{ children?: unknown }>(first) && first.type === 'strong' && first.props.children === 'Espelho.') {
            return <details><summary>Conferir espelho</summary><p {...props}>{answer}</p></details>;
          }
          return <p {...props}>{children}</p>;
        },
      }}>{current.content}</ReactMarkdown>
    </div>
    <nav className="nri-course-modes" aria-label="Continuar a revisão">
      <Link to={next.path}>{next.title}</Link>
      <Link to="/tools/nri?revisoes=finais">Revisões finais do curso</Link>
    </nav>
  </section>;
}
