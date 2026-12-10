import { figureSources, useLessonFigures, type InlineFigure } from '../LessonFigures';

const figureCrops = [
  { figure: '1.60', cropHeight: 332,
    landmarks: '9 é a veia mesencefálica lateral. Identifique separadamente a veia petrosa (8), tributária do seio petroso superior, e a mesencefálica posterior (11).' },
  { figure: '1.54', cropHeight: 422,
    landmarks: '2 é o petroso superior, na borda superior do rochedo. 3 é o petroso inferior, na fissura petro-occipital.' },
  { figure: '1.58', cropHeight: 275,
    landmarks: '2 é a veia de Labbé, que desemboca no seio transverso. O número 4 indica a veia de Trolard, que alcança o sagital superior.' },
  { figure: '1.59', cropHeight: 315,
    landmarks: '6 é a veia cerebral interna, no teto do III ventrículo. 7 é a veia basal de Rosenthal. 8 é a veia de Galeno.' },
  { figure: '3.5', cropHeight: 610,
    landmarks: 'Setas pretas: artéria de Adamkiewicz. Seta branca: artéria espinal anterior, em continuidade após o grampo.' },
  { figure: '1.25', cropHeight: 313,
    landmarks: 'Seta branca: artéria comunicante posterior. Seta preta: ponto plexal da coroidea anterior, na entrada do corno temporal.' },
  { figure: '16.9', cropHeight: 365,
    landmarks: 'AICA. A associação de paralisia facial periférica ipsilateral e hipoacusia favorece envolvimento do território lateral pontino inferior/AICA.' },
];

const figureOrder = ['1.60', '1.54', '1.57', '1.58', '1.59', '1.25', '16.9', '3.5'];

function FigureCredit({ figure }: { figure: InlineFigure }) {
  return <small>Fig. {figure.id} · {figure.caption} · {figureSources[figure.source]}, p. {figure.page}</small>;
}

export default function EveVisual() {
  const { figures, failed, retry } = useLessonFigures('vespera', 'VESPERA');
  const byNumber = new Map(figures.map((figure) => [figure.id, figure]));

  const orderedFigures = figureOrder.flatMap((id) => {
    const figure = byNumber.get(id);
    return figure ? [figure] : [];
  });

  return <div className="nri-eve-visual">
    {failed && <p role="alert">
      As figuras não carregaram. <button type="button" onClick={retry}>Tentar novamente</button>
    </p>}
    {!figures.length && !failed && <p role="status">Carregando figuras…</p>}
    {figures.length > 0 && <>
      <section className="nri-eve-figure-gallery" aria-label="Figuras do Harrigan">
        <p>Figuras de Harrigan e Alexander com as legendas originais.</p>
        <div className="nri-eve-visual-grid">
          {orderedFigures.map((figure) => <figure key={figure.id} className="nri-course-figure">
            <img src={figure.image} width={figure.width} height={figure.height}
              loading="lazy" decoding="async" alt={figure.alt} />
            <figcaption>
              <FigureCredit figure={figure} />
              <small>{figure.id === '1.57'
                ? 'ACC: confluência condilar anterior. ACV: veia condilar anterior, junto ao canal do hipoglosso. PCV: veia condilar posterior. LCV: veia condilar lateral.'
                : figureCrops.find(({ figure: number }) => number === figure.id)?.landmarks}</small>
            </figcaption>
          </figure>)}
        </div>
      </section>
      <details className="nri-eve-figure-gallery">
        <summary>Consultar os sete recortes comentados</summary>
        <div className="nri-eve-visual-grid">
          {figureCrops.map(({ landmarks, figure: number, cropHeight }) => {
            const figure = byNumber.get(number);
            if (!figure) return null;
            return <figure key={number} className="nri-course-figure">
              <div className="nri-eve-crop" style={{ aspectRatio: `${figure.width} / ${cropHeight}`, maxWidth: figure.width }}>
                <img src={figure.image} alt={`Recorte: ${figure.alt}`}
                  width={figure.width} height={figure.height} loading="lazy" decoding="async" />
              </div>
              <figcaption>
                <small>{landmarks}</small>
                <FigureCredit figure={figure} />
              </figcaption>
            </figure>;
          })}
        </div>
      </details>
    </>}
  </div>;
}
