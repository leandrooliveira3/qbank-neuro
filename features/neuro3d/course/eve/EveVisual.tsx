import { figureSources, useLessonFigures, type InlineFigure } from '../LessonFigures';
import { diagrams, visualCases, type VisualCase } from './visualCases';

function Diagram({ item }: { item: VisualCase }) {
  const diagram = diagrams[item.diagram];
  const [x, y] = item.target;
  return <svg className="nri-eve-diagram" viewBox="0 0 310 210" role="img" aria-label={`${diagram.label}, alvo indicado pelo marcador X`}>
    <path d={diagram.outline} fill="#e8f5ee" stroke="#81a79a" strokeWidth="1.6" fillRule="evenodd" />
    <g fill="none" stroke={item.diagram === 'spinal' || item.diagram === 'carotid' ? '#aa4943' : '#2f5881'}
      strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {diagram.paths.map((path) => <path key={path} d={path} />)}
    </g>
    <g fill="#35564c" fontSize="11.5" fontWeight="600">
      {diagram.landmarks.map(([lx, ly, label]) => <text key={label} x={lx} y={ly}>{label}</text>)}
    </g>
    <path d={`M ${x} ${y} l 15 -15`} fill="none" stroke="#9a3412" strokeWidth="1.6" />
    <circle cx={x} cy={y} r="3" fill="#ea580c" stroke="#fff" />
    <text x={x + 17} y={y - 15} fill="#9a3412" fontSize="13" fontWeight="800">X</text>
  </svg>;
}

const originalDrills = [
  { figure: '1.60', cropHeight: 332,
    question: 'Identifique o número 9 e diga quais veias o conectam aos sistemas petroso e profundo.',
    answer: 'Veia mesencefálica lateral. Suas anastomoses incluem a veia petrosa (8) e a mesencefálica posterior (11).' },
  { figure: '1.54', cropHeight: 422,
    question: 'Identifique os seios indicados pelos números 2 e 3.',
    answer: '2 é o petroso superior, na borda superior do rochedo. 3 é o petroso inferior, na fissura petro-occipital.' },
  { figure: '1.58', cropHeight: 275,
    question: 'Qual é o nome da veia indicada pelo número 2 e em que seio ela desemboca?',
    answer: 'Veia de Labbé, que desemboca no seio transverso. O número 4 indica a veia de Trolard, que alcança o sagital superior.' },
  { figure: '1.59', cropHeight: 315,
    question: 'Que veias são 6, 7 e 8? Qual percorre o teto do III ventrículo?',
    answer: '6 é a veia cerebral interna, no teto do III ventrículo. 7 é a veia basal de Rosenthal. 8 é a veia de Galeno.' },
  { figure: '3.5', cropHeight: 610,
    question: 'Identifique a artéria nas setas pretas e o eixo longitudinal indicado pela seta branca.',
    answer: 'Setas pretas: artéria de Adamkiewicz. Seta branca: artéria espinal anterior, em continuidade após o grampo.' },
  { figure: '1.25', cropHeight: 313,
    question: 'Identifique o ramo na seta branca e a artéria que forma o ponto plexal na seta preta.',
    answer: 'Seta branca: artéria comunicante posterior. Seta preta: ponto plexal da coroidea anterior, na entrada do corno temporal.' },
  { figure: '16.9', cropHeight: 365,
    question: 'Que artéria corresponde à faixa cerebelar indicada e que manifestações sugerem o comprometimento pontino associado?',
    answer: 'AICA. A associação de paralisia facial periférica ipsilateral e hipoacusia favorece envolvimento do território lateral pontino inferior/AICA.' },
];

function FullFigure({ figure }: { figure: InlineFigure }) {
  return <figure className="nri-course-figure">
    <img src={figure.image} width={figure.width} height={figure.height} loading="lazy" decoding="async" alt={figure.alt} />
    <figcaption><small>Fig. {figure.id} · {figure.caption} · {figureSources[figure.source]}, p. {figure.page}</small></figcaption>
  </figure>;
}

export default function EveVisual() {
  const { figures, failed, retry } = useLessonFigures('vespera', 'VESPERA');
  const byNumber = new Map(figures.map((figure) => [figure.id, figure]));

  return <div className="nri-eve-visual">
    <p>Identifique a estrutura indicada e siga sua origem ou desembocadura antes de revelar a resposta.</p>
    {failed && <p role="alert">
      As figuras não carregaram. <button type="button" onClick={retry}>Tentar novamente</button>
    </p>}
    {!figures.length && !failed && <p role="status">Carregando figuras…</p>}
    {figures.length > 0 && <>
      <details className="nri-eve-figure-gallery">
        <summary>Consultar as oito figuras do Harrigan</summary>
        <div className="nri-eve-visual-grid">
          {figures.map((figure) => <FullFigure key={figure.id} figure={figure} />)}
        </div>
      </details>
      <section aria-label="Reconhecimento nas figuras do Harrigan">
        <h4>Reconhecimento nas figuras do Harrigan</h4>
        <div className="nri-eve-visual-grid">
          {originalDrills.map(({ question, answer, figure: number, cropHeight }) => {
            const figure = byNumber.get(number);
            return figure && <article key={number} className="nri-eve-card">
              <div className="nri-eve-crop" style={{ aspectRatio: `${figure.width} / ${cropHeight}`, maxWidth: figure.width }}>
                <img src={figure.image} alt={`Recorte da figura ${number} do Harrigan para reconhecimento`}
                  width={figure.width} height={figure.height} loading="lazy" decoding="async" />
              </div>
              <p><strong>{question}</strong></p>
              <details><summary>Revelar resposta e legenda</summary>
                <p>{answer}</p>
                <FullFigure figure={figure} />
              </details>
            </article>;
          })}
        </div>
      </section>
    </>}
    <section aria-label="Reconhecimento nos esquemas">
      <h4>Reconhecimento nos esquemas</h4>
      <ol className="nri-eve-visual-grid">
        {visualCases.map((item) => {
          const figure = byNumber.get(item.figure);
          return <li key={item.id} className="nri-eve-card">
            <Diagram item={item} />
            <p><strong>{item.prompt}</strong></p>
            <details>
              <summary>Revelar estrutura</summary>
              <p><strong>{item.answer}.</strong> {item.explanation}</p>
              {figure && <FullFigure figure={figure} />}
            </details>
          </li>;
        })}
      </ol>
    </section>
  </div>;
}
