import { useEffect, useRef, useState } from 'react';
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
  { figure: '1.60', file: 'P1_064_Fig_1.60.png', width: 362, height: 332,
    question: 'Identifique o número 9 e diga quais veias o conectam aos sistemas petroso e profundo.',
    answer: 'Veia mesencefálica lateral. Suas anastomoses incluem a veia petrosa (8) e a mesencefálica posterior (11).' },
  { figure: '1.54', file: 'P1_058_Fig_1.54.png', width: 366, height: 422,
    question: 'Identifique os seios indicados pelos números 2 e 3.',
    answer: '2 é o petroso superior, na borda superior do rochedo. 3 é o petroso inferior, na fissura petro-occipital.' },
  { figure: '1.58', file: 'P1_062_Fig_1.58.png', width: 355, height: 275,
    question: 'Qual é o nome da veia indicada pelo número 2 e em que seio ela desemboca?',
    answer: 'Veia de Labbé, que desemboca no seio transverso. O número 4 indica a veia de Trolard, que alcança o sagital superior.' },
  { figure: '1.59', file: 'P1_063_Fig_1.59.png', width: 367, height: 315,
    question: 'Que veias são 6, 7 e 8? Qual percorre o teto do III ventrículo?',
    answer: '6 é a veia cerebral interna, no teto do III ventrículo. 7 é a veia basal de Rosenthal. 8 é a veia de Galeno.' },
  { figure: '3.5', file: 'P1_080_Fig_3.5.png', width: 335, height: 610,
    question: 'Identifique a artéria nas setas pretas e o eixo longitudinal indicado pela seta branca.',
    answer: 'Setas pretas: artéria de Adamkiewicz. Seta branca: artéria espinal anterior, em continuidade após o grampo.' },
  { figure: '1.25', file: 'P1_029_Fig_1.25.png', width: 333, height: 313,
    question: 'Identifique o ramo na seta branca e a artéria que forma o ponto plexal na seta preta.',
    answer: 'Seta branca: artéria comunicante posterior. Seta preta: ponto plexal da coroidea anterior, na entrada do corno temporal.' },
  { figure: '16.9', file: 'P3_028_Fig_16.9.png', width: 307, height: 365,
    question: 'Que artéria corresponde à faixa cerebelar indicada e que manifestações sugerem o comprometimento pontino associado?',
    answer: 'AICA. A associação de paralisia facial periférica ipsilateral e hipoacusia favorece envolvimento do território lateral pontino inferior/AICA.' },
];

const legacyFileNames: Record<string, string> = { 'P1_080_Fig_3.5.png': 'Fig_3.5.png' };
const referenceFiles = new Set([...visualCases, ...originalDrills].map(({ file }) => file));

export default function EveVisual() {
  const [figures, setFigures] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [reading, setReading] = useState(false);
  const urls = useRef(new Map<string, string>());
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);

  async function openArchive(file: File) {
    setReading(true);
    setNotice('Abrindo o acervo neste navegador…');
    try {
      if (file.size > 65 * 1024 * 1024) throw new Error('Use um ZIP de até 65 MB.');
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = new Map(Object.values(zip.files)
        .filter((item) => !item.dir)
        .map((item) => [item.name.split('/').at(-1), item]));
      const images = await Promise.all(Array.from(referenceFiles).map(async (name) => {
        const entry = entries.get(name) ?? entries.get(legacyFileNames[name]);
        if (!entry || urls.current.has(name)) return;
        const bytes = await entry.async('uint8array');
        const pngHeader = [137, 80, 78, 71, 13, 10, 26, 10];
        if (bytes.byteLength > 5 * 1024 * 1024 || !pngHeader.every((byte, index) => bytes[index] === byte)) {
          throw new Error('O ZIP contém uma figura inválida ou maior que 5 MB.');
        }
        return [name, new Blob([Uint8Array.from(bytes)], { type: 'image/png' })] as const;
      }));
      if (!active.current) return;
      const found = images.flatMap((image) => {
        if (!image) return [];
        const [name, blob] = image;
        const url = URL.createObjectURL(blob);
        urls.current.set(name, url);
        return [[name, url] as const];
      });
      setFigures((previous) => ({ ...previous, ...Object.fromEntries(found) }));
      const alreadyOpen = Array.from(referenceFiles).some((name) =>
        (entries.has(name) || entries.has(legacyFileNames[name])) && urls.current.has(name));
      const emptyMessage = alreadyOpen ? 'As figuras reconhecidas nesse ZIP já estão abertas.'
        : 'Nenhuma figura desta revisão foi localizada nesse ZIP. Selecione o Acervo Visual v7, H05, H06 ou o Backup Migração v10.1.';
      setNotice(found.length ? `${found.length} ${found.length === 1 ? 'figura carregada' : 'figuras carregadas'} deste ZIP.` : emptyMessage);
    } catch (error) {
      if (active.current) setNotice(error instanceof Error && error.message.startsWith('Use um ZIP')
        ? error.message : 'O ZIP não pôde ser lido. Tente novamente com um dos arquivos do acervo Harrigan.');
    } finally {
      if (active.current) setReading(false);
    }
  }

  return <>
    <p>Nomeie o alvo marcado com <strong>X</strong> e siga seu trajeto antes de abrir a resposta.</p>
    <div className="nri-eve-local">
      <label htmlFor="nri-eve-zip"><strong>Carregar figuras originais do Harrigan</strong></label>
      <p>Selecione o Acervo Visual v7, o Backup Migração v10.1 ou as galerias H05/H06. Você pode abrir mais de um ZIP, um por vez. Os arquivos são lidos neste navegador.</p>
      <input id="nri-eve-zip" type="file" accept=".zip,application/zip" disabled={reading} onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void openArchive(file);
      }} />
      <p role="status">{notice}</p>
    </div>
    {originalDrills.some(({ file }) => figures[file]) && <section>
      <h3>Reconhecimento nas figuras do Harrigan</h3>
      <div className="nri-eve-visual-grid">
        {originalDrills.map(({ file, question, answer, figure: number, height, width }) => {
          const figure = figures[file];
          return figure && <article key={number} className="nri-eve-card">
            <div className="nri-eve-crop" style={{ aspectRatio: `${width} / ${height}`, maxWidth: width }}>
              <img src={figure} alt={`Recorte da figura ${number} do Harrigan para reconhecimento`} loading="lazy" />
            </div>
            <p><strong>{question}</strong></p>
            <details><summary>Revelar resposta e legenda</summary>
              <p>{answer}</p>
              <img src={figure} loading="lazy" alt={`Figura ${number} do Harrigan com legenda original`} />
            </details>
          </article>;
        })}
      </div>
    </section>}
    <h3>Reconhecimento nos esquemas</h3>
    <ol className="nri-eve-visual-grid">
      {visualCases.map((item) => <li key={item.id} className="nri-eve-card">
        <Diagram item={item} />
        <p><strong>{item.prompt}</strong></p>
        <details>
          <summary>Revelar estrutura</summary>
          <p><strong>{item.answer}.</strong> {item.explanation}</p>
          {figures[item.file] && <img src={figures[item.file]} loading="lazy" alt={`Figura ${item.figure} do Harrigan com legenda original`} />}
          <small>Harrigan e Alexander, 4ª ed., fig. {item.figure}.</small>
        </details>
      </li>)}
    </ol>
  </>;
}
