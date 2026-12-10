import { useState } from 'react';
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

const groups = [
  { label: 'Veias e seios', ids: ['1.60', '1.54', '1.57', '1.56', '1.58', '1.59', '15.1'] },
  { label: 'Artérias e colaterais', ids: ['1.19', '1.23', '1.18', '1.25', '1.31', '1.38', '16.9'] },
  { label: 'Medula', ids: ['1.64', '3.2', '3.5', '20.4'] },
  { label: 'Padrões clínicos', ids: ['12.10', '14.3', '18.8', '18.10', '19.4'] },
];

const notes: Record<string, string> = {
  '1.18': 'As setas marcam ramos da meníngea média que se originam da ACI petrosa. A ausência do forame espinhoso pode acompanhar essa variante.',
  '1.19': '1–3 são ramos do tronco meningohipofisário (tentorial, hipofisária inferior e meníngea dorsal). 4–6 são os ramos anteromedial, anterolateral e posterior do tronco inferolateral.',
  '1.23': 'Na angiografia, a seta marca a mudança de direção da oftálmica e as cabeças de seta marcam o blush coroideano. No esquema, 4 é a central da retina e 6 é a lacrimal.',
  '1.31': 'A seta marca a recorrente de Heubner. Procure o ramo que retorna da região A1–A2 em direção à substância perfurada anterior.',
  '1.38': 'Na injeção vertebral, siga as conexões piais que saem do território da ACP (primeiro painel) e reconstituem ramos da ACM (segundo painel).',
  '1.56': 'Na venografia lateral, siga a IPOV em paralelo ao seio petroso inferior (IPS). Identifique as duas setas antes de nomear a via.',
  '1.57': 'ACC é a confluência condilar anterior. ACV é a veia condilar anterior, junto ao canal do hipoglosso. PCV é a veia condilar posterior e LCV, a lateral.',
  '1.64': 'Radicular (1) termina na raiz. Radiculomedular (2) alcança o eixo espinal anterior (4). Radiculopial (5) alcança os eixos posterolaterais (6).',
  '3.2': 'Na injeção vertebral lateral, siga as setas ao longo do eixo longitudinal da artéria espinal anterior.',
  '12.10': 'Na TC, o sangue se concentra à frente do mesencéfalo e pode alcançar as cisternas ambientes. Use a distribuição para reconhecer o padrão.',
  '14.3': 'Edema talâmico bilateral no FLAIR e enchimento arterializado da veia de Galeno na angiografia apontam para congestão venosa associada à fístula.',
  '15.1': 'Na reconstrução sagital, as veias medulares convergem em um coletor único, formando o caput medusae.',
  '18.8': 'Na carótida interna cervical, procure a alternância de estenoses e dilatações que dá o aspecto em contas de rosário.',
  '18.10': 'Procure a prateleira na parede posterior do bulbo da ACI. Compare o defeito focal com o padrão multifocal da displasia fibromuscular.',
  '19.4': 'Da esquerda para a direita, reconheça a rede lenticuloestriada basal, o afilamento da carótida e o sinal da hera no FLAIR.',
  '20.4': 'Em ambos os painéis, a seta preta indica o shunt perimedular ventral. À direita, a seta branca indica a única veia de drenagem.',
};

function FigureCredit({ figure }: { figure: InlineFigure }) {
  return <small>Fig. {figure.id} · {figure.caption} · {figureSources[figure.source]}
    {figure.page && `, p. ${figure.page}`}
    {figure.archiveRef && ` · ${figure.archiveRef}`}
  </small>;
}

export default function EveVisual() {
  const { figures, failed, retry } = useLessonFigures('vespera', 'VESPERA');
  const byNumber = new Map(figures.map((figure) => [figure.id, figure]));

  const [activeGroup, setActiveGroup] = useState('Todas');

  return <div className="nri-eve-visual">
    {failed && <p role="alert">
      As figuras não carregaram. <button type="button" onClick={retry}>Tentar novamente</button>
    </p>}
    {!figures.length && !failed && <p role="status">Carregando figuras…</p>}
    {figures.length > 0 && <>
      <section className="nri-eve-figure-gallery" aria-label="Figuras do Harrigan">
        <p>Use a pista em português para localizar a estrutura na figura e confira a legenda original.</p>
        <div className="nri-eve-filters" role="group" aria-label="Filtrar figuras por tema">
          {['Todas', ...groups.map(({ label }) => label)].map((label) =>
            <button key={label} type="button" aria-pressed={label === activeGroup}
              onClick={() => setActiveGroup(label)}>{label}</button>)}
        </div>
        {groups.filter(({ label }) => activeGroup === 'Todas' || activeGroup === label).map(({ label, ids }) =>
          <section key={label} aria-label={label}>
            <h4>{label}</h4>
            <div className="nri-eve-visual-grid">
              {ids.map((id) => {
                const figure = byNumber.get(id);
                if (!figure) return null;
                return <figure key={id} className="nri-course-figure">
                  <img src={figure.image} width={figure.width} height={figure.height}
                    loading="lazy" decoding="async" alt={figure.alt} />
                  <figcaption>
                    <FigureCredit figure={figure} />
                    <small>{notes[id] ?? figureCrops.find(({ figure: number }) => number === id)?.landmarks}</small>
                  </figcaption>
                </figure>;
              })}
            </div>
          </section>)}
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
