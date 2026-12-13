import { lazy, Suspense, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { BookOpen, ClipboardList, FileUp, Search, Table2, Timer } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import manifest from './content/index.json';
import {
  Block, BlockContent, CourseQuestion, CourseState, downloadCourseImportTemplate,
  loadCourse, maxImportBytes, mergeCourseImport, parseCourseImport, saveCourse, searchable, courseAttemptKey,
} from './model';
import './course.css';
import LessonArticle from './LessonArticle';
import ReviewTable from './ReviewTable';
import FinalReview from './FinalReview';
import { biocorPath } from './biocor/paths';

const SupplementalLesson = lazy(() => import('./SupplementalLesson'));
const BiocorReview = lazy(() => import('./biocor/BiocorReview'));
const originalSections = [
  ['cp1', 'Checkpoint CP1'], ['cp2', 'Checkpoint CP2'], ['revisoes', 'Revisões cumulativas'],
  ['provas', 'Provas e auditoria documental'], ['programa', 'Planejamento curricular'], ['complementar', 'Tópicos complementares'],
] as const;

const blocks: Block[] = manifest;
const loaders = import.meta.glob<{ default: BlockContent }>('./content/block-*.json');
const initialQuestionCount = blocks.length * 100;
const curriculum = blocks.flatMap((block) => block.lessons.map((lesson) => ({ block, lesson })));
const lessonIds = new Set(curriculum.map(({ lesson }) => lesson.id));
const modes = [
  { id: 'teoria', label: 'Aula', icon: BookOpen },
  { id: 'revisao', label: 'Revisão de prova', icon: Table2 },
  { id: 'questoes', label: 'Questões', icon: ClipboardList },
] as const;
type Mode = typeof modes[number]['id'];

function courseLink(block?: number, lesson?: string, mode?: Mode) {
  const params = new URLSearchParams();
  if (block !== undefined) params.set('bloco', String(block));
  if (lesson) params.set('modulo', lesson);
  if (mode && mode !== 'teoria') params.set('estudo', mode);
  const query = params.toString();
  return query ? `/tools/nri?${query}` : '/tools/nri';
}

function finalReviewLink(block?: number) {
  return `/tools/nri?revisoes=${block ?? 'finais'}`;
}

export default function Course() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const selectedExtraBlock = params.get('bloco');
  const showingBiocor = selectedExtraBlock === 'biocor' || selectedExtraBlock === 'vespera';
  const finalReview = showingBiocor ? null : params.get('revisoes');
  const finalBlock = blocks.find(({ id }) => String(id) === finalReview);
  const showingFinalReviews = finalReview === 'finais' || !!finalBlock;
  const supplemental = showingBiocor ? undefined : originalSections.find(([id]) => params.get('material') === id);
  const selected = params.get('modulo')?.toUpperCase();
  const entry = showingBiocor ? undefined : curriculum.find(({ lesson }) => lesson.id === selected);
  const mode = modes.find(({ id }) => id === params.get('estudo'))?.id ?? 'teoria';
  const block = showingFinalReviews ? undefined : entry?.block ?? blocks.find(({ id }) => String(id) === params.get('bloco'));
  const blockWide = selected === 'TODOS' && mode === 'questoes' && !!block;
  const activeBlockId = finalBlock?.id ?? (blockWide || entry ? block?.id : undefined);
  const [filter, setFilter] = useState('');
  const [course, setCourse] = useState(() => loadCourse(lessonIds));
  const courseRef = useRef(course);
  const [loaded, setLoaded] = useState<{ id: number; data?: BlockContent; error?: boolean }>();
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [focusTarget, setFocusTarget] = useState<string>();

  useEffect(() => {
    if (!params.has('leitura') && params.get('estudo') !== 'material') return;
    const next = new URLSearchParams(params);
    next.delete('leitura');
    if (next.get('estudo') === 'material') next.delete('estudo');
    next.delete('figuras');
    setParams(next, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    if (!activeBlockId) return;
    let active = true;
    const load = loaders[`./content/block-${activeBlockId}.json`];
    load().then(
      ({ default: data }) => { if (active) setLoaded({ id: activeBlockId, data }); },
      () => { if (active) setLoaded({ id: activeBlockId, error: true }); },
    );
    return () => { active = false; };
  }, [activeBlockId]);

  const ready = activeBlockId && loaded?.id === activeBlockId ? loaded : undefined;
  const data = ready?.data;
  const lesson = data?.lessons.find(({ id }) => id === entry?.lesson.id);
  const questions = useMemo(() => data ? [...data.questions, ...course.imported].filter((item) =>
    blockWide ? block?.lessons.some(({ id }) => id === item.lesson) : item.lesson === lesson?.id,
  ) : [], [data, course.imported, block, blockWide, lesson?.id]);
  const needle = searchable(filter);
  const matches = needle ? curriculum.filter(({ block, lesson }) =>
    searchable(`${lesson.id} ${lesson.title} ${block.title} ${lesson.topics.join(' ')}`).includes(needle),
  ) : [];
  const position = entry ? curriculum.indexOf(entry) : -1;
  const prev = position > 0 ? curriculum[position - 1] : undefined;
  const next = position >= 0 ? curriculum[position + 1] : undefined;

  useEffect(() => {
    if (focusTarget === `${location.pathname}${location.search}` && heading.current && (showingFinalReviews || !activeBlockId || ready)) {
      heading.current.focus();
      setFocusTarget(undefined);
    }
  }, [focusTarget, location.pathname, location.search, activeBlockId, ready, showingFinalReviews]);

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const url = new URL(event.currentTarget.href);
    setFilter('');
    setFocusTarget(url.hash.slice(1) || `${url.pathname}${url.search}`);
  }

  function persist(nextCourse: CourseState) {
    saveCourse(nextCourse);
    courseRef.current = nextCourse;
    setCourse(nextCourse);
  }

  async function importFile(file: File) {
    setImporting(true);
    setNotice('');
    try {
      if (file.size > maxImportBytes) throw new Error('O arquivo excede 4 MB.');
      const added = parseCourseImport(JSON.parse(await file.text()), lessonIds);
      const { default: builtInPrompts } = await import('./content/prompts.json');
      const current = courseRef.current;
      const imported = mergeCourseImport(current.imported, added, new Set(builtInPrompts));
      persist({ ...current, imported });
      const count = imported.length - current.imported.length;
      setNotice(count === 0 ? 'As questões desse arquivo já estão no banco.'
        : `${count} ${count === 1 ? 'questão incorporada' : 'questões incorporadas'} neste navegador.`);
    } catch (error) {
      setNotice(`Importação interrompida. ${(error as Error).message}`);
    } finally {
      setImporting(false);
    }
  }

  function grade(question: CourseQuestion, choice: number) {
    const current = courseRef.current;
    const nextCourse = {
      ...current,
      attempts: { ...current.attempts, [courseAttemptKey(question)]: { choice, correct: choice === question.answer } },
    };
    try {
      persist(nextCourse);
    } catch {
      courseRef.current = nextCourse;
      setCourse(nextCourse);
      setNotice('O navegador não conseguiu guardar a resposta para a próxima sessão.');
    }
  }

  return <section className="nri-course" aria-label="Curso NRI 2027">
    <header className="nri-course-intro">
      <div>
        <h1><Link className="nri-course-home" to={courseLink()} onClick={follow}>Curso NRI 2027</Link></h1>
        <p>{blocks.length} blocos · {lessonIds.size} aulas · {(initialQuestionCount + course.imported.length).toLocaleString('pt-BR')} questões</p>
      </div>
      <div className="nri-course-search">
        <label htmlFor="nri-course-search"><Search size={17} aria-hidden="true" /> Buscar aulas</label>
        <input id="nri-course-search" type="search" value={filter}
          onChange={(event) => setFilter(event.target.value)} placeholder="Galeno, ASPECTS, 6C…" />
      </div>
    </header>

    {needle && <nav className="nri-course-search-results" aria-label="Resultados da busca">
      <h2>{matches.length ? `Resultados (${matches.length})` : 'Nenhuma aula encontrada'}</h2>
      <ul className="nri-lesson-list">
        {matches.map(({ block: foundBlock, lesson: found }) => <li key={found.id}>
          <Link to={courseLink(foundBlock.id, found.id)} onClick={follow}><b>{found.id}</b><span>{found.title}</span></Link>
        </li>)}
      </ul>
    </nav>}

    {showingBiocor && <>
      <nav className="nri-course-path" aria-label="Navegação do curso">
        <Link to={courseLink()} onClick={follow}>Todos os blocos</Link>
      </nav>
      <Suspense fallback={<p role="status">Abrindo revisão Biocor…</p>}>
        <BiocorReview />
      </Suspense>
    </>}

    {!block && !supplemental && !showingFinalReviews && !showingBiocor && <>
      <div className="nri-course-section-title">
        <h2 tabIndex={-1} ref={heading}>Blocos do curso</h2>
        <Link to={courseLink(blocks[0].id, blocks[0].lessons[0].id)} className="nri-course-primary" onClick={follow}>Começar pela aula 1A</Link>
      </div>
      <div className="nri-course-catalog">
        <Link to={biocorPath} onClick={follow}>
          <span><Timer size={17} aria-hidden="true" /> Bloco extra</span>
          <strong>Revisão discursiva Biocor</strong>
          <small>6 h hoje · 10 min antes da prova</small>
        </Link>
        {blocks.map((item) => <Link key={item.id} to={courseLink(item.id)} onClick={follow}>
          <span>Bloco {item.id}</span>
          <strong>{item.title}</strong>
          <small>{item.lessons.length} aulas · 100 questões</small>
        </Link>)}
        <Link to={finalReviewLink()} onClick={follow}>
          <span><Table2 size={17} aria-hidden="true" /></span>
          <strong>Revisões finais</strong>
          <small>{blocks.length} tabelas de revisão</small>
        </Link>
      </div>
    </>}

    {showingFinalReviews && <section className="nri-course-main" aria-label="Revisões finais">
      <nav className="nri-course-path" aria-label="Navegação das revisões finais">
        <Link to={courseLink()} onClick={follow}>Todos os blocos</Link>
        {finalBlock && <Link to={finalReviewLink()} onClick={follow}>Revisões finais</Link>}
        {!finalBlock && <Link to={biocorPath} onClick={follow}>Revisão discursiva Biocor</Link>}
      </nav>
      <h2 tabIndex={-1} ref={heading}>{finalBlock ? `Bloco ${finalBlock.id} · ${finalBlock.title}` : 'Revisões finais'}</h2>
      {finalBlock ? <FinalReview key={finalBlock.id} block={finalBlock} data={data}
        failed={ready?.error} lessonLink={(id) => courseLink(finalBlock.id, id, 'revisao')}
        quizLink={courseLink(finalBlock.id, 'todos', 'questoes')} onFollow={follow} /> : <ol className="nri-lesson-list">
        {blocks.map((item) => <li key={item.id}>
          <Link to={finalReviewLink(item.id)} onClick={follow}><b>Bloco {item.id}</b><span>{item.title}</span></Link>
        </li>)}
      </ol>}
    </section>}

    {supplemental && !showingFinalReviews && <section className="nri-course-main nri-course-supplement">
      <Link to={courseLink()} onClick={follow}>Todos os blocos</Link>
      <h2>{supplemental[1]}</h2>
      <Suspense fallback={<p role="status">Abrindo material…</p>}>
        <SupplementalLesson key={supplemental[0]} id={supplemental[0]} />
      </Suspense>
    </section>}
    {block && <nav className="nri-course-path" aria-label="Navegação do curso">
      <Link to={courseLink()} onClick={follow}>Todos os blocos</Link>
    </nav>}

    {block && !activeBlockId && <section className="nri-course-main nri-block-index" aria-label={`Bloco ${block.id}`}>
      <p className="nri-course-kicker">Bloco {block.id} · {block.lessons.length} aulas</p>
      <h2 tabIndex={-1} ref={heading}>{block.title}</h2>
      <ol className="nri-lesson-list">
        {block.lessons.map((item) => <li key={item.id}>
          <Link to={courseLink(block.id, item.id)} onClick={follow}><b>{item.id}</b><span>{item.title}</span></Link>
        </li>)}
      </ol>
      <Link to={courseLink(block.id, 'todos', 'questoes')} className="nri-course-primary" onClick={follow}>Questões do bloco</Link>
      <Link to={finalReviewLink(block.id)} onClick={follow}>Revisão final do bloco {block.id}</Link>
    </section>}

    {activeBlockId && block && <div className="nri-course-layout">
      <details className="nri-course-nav" key={block.id}>
        <summary>Aulas do bloco {block.id}</summary>
        <ol className="nri-lesson-list">
          {block.lessons.map((item) => <li key={item.id}>
            <Link to={courseLink(block.id, item.id)} onClick={follow} aria-current={entry?.lesson.id === item.id ? 'page' : undefined}>
              <b>{item.id}</b><span>{item.title}</span>
            </Link>
          </li>)}
        </ol>
        <Link to={courseLink(block.id, 'todos', 'questoes')} onClick={follow}>Questões do bloco</Link>
      </details>
      <div className="nri-course-main">
        <p className="nri-course-kicker">Bloco {block.id} · {block.title}</p>
        <h2 className="nri-lesson-title" ref={heading} tabIndex={-1}>{entry ? `${entry.lesson.id} · ${entry.lesson.title}` : 'Questões do bloco'}</h2>
        {entry && <nav aria-label="Modo de estudo" className="nri-course-modes">
          {modes.map(({ id, label, icon: Icon }) => <Link key={id} to={courseLink(block.id, entry.lesson.id, id)}
            aria-current={mode === id ? 'page' : undefined} onClick={follow}>
            <Icon size={17} aria-hidden="true" />{label}
          </Link>)}
        </nav>}
        {notice && <p role="status" className="nri-course-status">{notice}</p>}
        {!ready && <p role="status">Carregando aula e questões…</p>}
        {ready?.error && <div role="alert">
          <p>O bloco não carregou nesta sessão.</p>
          <button type="button" onClick={() => window.location.reload()}>Recarregar curso</button>
        </div>}
        {data && mode === 'questoes' && <Quiz key={`${block.id}:${selected}`} questions={questions} blockId={block.id} attempts={course.attempts}
          onGrade={grade} blockWide={blockWide} onBlock={() => setParams(new URLSearchParams({ bloco: String(block.id), modulo: 'todos', estudo: 'questoes' }))} />}
        {lesson && mode === 'teoria' && <LessonArticle key={lesson.id} lesson={lesson} block={block.id} />}
        {lesson && mode === 'revisao' && <section className="nri-course-review" aria-label="Revisão da aula">
          <h3>Conceitos-chave para a prova</h3>
          <ReviewTable lesson={lesson} />
          <Link to={finalReviewLink(block.id)} onClick={follow}>Revisão final do bloco {block.id}</Link>
          {lesson.revisionPlan?.length && <section className="nri-lesson-revision" aria-label="Plano de revisão da aula">
            <h3>Plano de revisão da aula</h3>
            <dl>{lesson.revisionPlan.map(({ day, task }) => <div key={day}><dt>{day}</dt><dd>{task}</dd></div>)}</dl>
          </section>}
          {data?.revisionPlan && <details className="nri-course-outline nri-block-revision">
            <summary>Plano de revisão do bloco</summary>
            <p>Conte a partir do dia da correção. Reagende para o dia seguinte os erros e os acertos por eliminação.</p>
            <dl>{data.revisionPlan.map(({ day, task }) => <div key={day}>
              <dt>{day}</dt><dd>{task}</dd>
            </div>)}</dl>
          </details>}
        </section>}
        {lesson && data && mode !== 'questoes' && <details className="nri-course-references">
          <summary>Referências da aula</summary>
          <ul>{Array.from(new Map([...data.references, ...(lesson.references ?? [])].map((ref) => [ref.url ?? ref.label, ref])).values())
            .map(({ label, url }) => <li key={url ?? label}>{url ? <a href={url} target="_blank" rel="noreferrer">{label}</a> : label}</li>)}</ul>
        </details>}
        {entry && <nav className="nri-course-pagination" aria-label="Percorrer aulas">
          {prev && <Link to={courseLink(prev.block.id, prev.lesson.id, mode)} onClick={follow}>Aula anterior · {prev.lesson.id}</Link>}
          {next && <Link className="nri-course-primary" to={courseLink(next.block.id, next.lesson.id, mode)} onClick={follow}>Próxima aula · {next.lesson.id}</Link>}
        </nav>}
      </div>
    </div>}

    <footer className="nri-course-tools">
      <Link to="/tools/neuro3d?tab=nri">Histórico da preparação</Link>
      {!block && <details className="nri-course-references nri-course-extra">
        <summary>Checkpoints e material complementar</summary>
        <ul>{originalSections.map(([id, title]) => <li key={id}>
          <Link to={`/tools/nri?material=${id}`} aria-current={supplemental?.[0] === id ? 'page' : undefined}>{title}</Link>
        </li>)}
          <li><a href={`${import.meta.env.BASE_URL}nri-material/flashcards-blocos-1-a-8.json`} download>Baixar 160 flashcards dos blocos 1–8</a></li>
        </ul>
      </details>}
      <details className="nri-course-import">
        <summary><FileUp size={16} aria-hidden="true" /> Importar questões JSON</summary>
        <p>As questões importadas ficam no navegador.</p>
        <button type="button" onClick={downloadCourseImportTemplate}>Baixar modelo JSON</button>{' '}
        <input ref={importInput} type="file" accept=".json,application/json" hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void importFile(file);
          }} />
        <button type="button" disabled={importing} onClick={() => importInput.current?.click()}>
          {importing ? 'Importando…' : 'Selecionar arquivo'}
        </button>
        {!activeBlockId && notice && <p role="status">{notice}</p>}
      </details>
    </footer>
  </section>;
}

function Quiz({ questions, blockId, attempts, onGrade, blockWide, onBlock }: {
  questions: CourseQuestion[];
  blockId: number;
  attempts: CourseState['attempts'];
  onGrade: (question: CourseQuestion, choice: number) => void;
  blockWide: boolean;
  onBlock: () => void;
}) {
  const [position, setPosition] = useState(0);
  const [choice, setChoice] = useState<number>();
  const [retryId, setRetryId] = useState<string>();
  const index = Math.min(position, questions.length - 1);
  const question = questions[index];
  const answer = question && retryId !== question.id ? attempts[courseAttemptKey(question)] : undefined;
  const completed = questions.flatMap((item) => attempts[courseAttemptKey(item)] ?? []);
  const correct = completed.filter((attempt) => attempt.correct).length;
  if (!question) return <p>Nenhuma questão neste recorte.</p>;
  const letter = (number: number) => 'ABCDE'[number];
  function move(next: number) {
    setPosition(next);
    setChoice(undefined);
    setRetryId(undefined);
  }
  return <div className="nri-course-quiz">
    <div className="nri-course-quizbar">
      <label>Questão <select aria-label="Selecionar questão" value={index} onChange={(event) => move(Number(event.target.value))}>
        {questions.map((item, idx) => <option key={item.id} value={idx}>{idx + 1} / {questions.length} · {item.lesson}{attempts[courseAttemptKey(item)] ? ' ✓' : ''}</option>)}
      </select></label>
      <span>{completed.length}/{questions.length} respondidas · {correct} acertos</span>
      {!blockWide && <button type="button" onClick={onBlock}>Praticar o bloco inteiro</button>}
    </div>
    <fieldset>
      <legend>{question.prompt}</legend>
      {question.revision && !answer && attempts[question.id] && <p className="nri-course-status">
        Questão revisada. Sua resposta à versão anterior está salva.
      </p>}
      {question.options.map((option, idx) => <label key={option} className={
        answer && idx === question.answer ? 'is-correct' : answer && idx === answer.choice ? 'is-incorrect' : ''
      }>
        <input type="radio" name="nri-course-answer" checked={(answer?.choice ?? choice) === idx}
          disabled={Boolean(answer)} onChange={() => setChoice(idx)} />
        <strong>{letter(idx)}.</strong> <span>{option}</span>
      </label>)}
    </fieldset>
    {answer && <section className="nri-course-feedback" aria-live="polite">
      <strong>{answer.correct ? 'Resposta correta.' : 'Resposta incorreta.'} Gabarito {letter(question.answer)}.</strong>
      <p>{question.explanation}</p>
      {question.reference && <p>{question.reference.url
        ? <a href={question.reference.url} target="_blank" rel="noreferrer">{question.reference.label}</a>
        : question.reference.label}</p>}
      {!question.reference?.url && question.origin !== 'importada' && <p>
        <Link to={courseLink(blockId, question.lesson, 'revisao')}>Consultar a revisão e as referências da aula {question.lesson}</Link>
      </p>}
      <small>{question.origin === 'histórico' ? 'Questão autoral recuperada do curso' : question.origin === 'revisão' ? 'Questão autoral de revisão' : 'Questão importada'}</small>
    </section>}
    <div className="nri-course-quizbar">
      <button type="button" onClick={() => move(index - 1)} disabled={index === 0}>Anterior</button>
      {answer ? <button type="button" onClick={() => { setRetryId(question.id); setChoice(undefined); }}>Refazer</button>
        : <button className="nri-course-primary" type="button" disabled={choice === undefined}
          onClick={() => { if (choice !== undefined) { onGrade(question, choice); setRetryId(undefined); } }}>Conferir resposta</button>}
      <button type="button" onClick={() => move(index + 1)} disabled={index === questions.length - 1}>Próxima</button>
    </div>
  </div>;
}
