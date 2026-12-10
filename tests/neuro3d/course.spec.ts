import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Block } from '../../features/neuro3d/course/model';

const manifest: Block[] = JSON.parse(readFileSync(
  new URL('../../features/neuro3d/course/content/index.json', import.meta.url), 'utf8',
));

test('navega entre teoria, revisão e questões de todos os módulos e registra a resposta', async ({ page }) => {
  await page.goto('/#/tools/nri');
  const course = page.getByRole('region', { name: 'Curso NRI 2027' });
  await expect(course.getByRole('heading', { name: 'Blocos do curso' })).toBeVisible();
  await expect(course.locator('.nri-course-catalog a')).toHaveCount(manifest.length + 2);
  await course.getByRole('link', { name: 'Começar pela aula 1A' }).click();
  await expect(course.getByRole('heading', { name: /1A · Carótida externa/ })).toBeVisible();
  await expect(course.locator('article')).toBeVisible();
  expect(await course.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(
    await course.evaluate((node) => node.clientWidth + 1),
  );
  await course.getByRole('searchbox', { name: 'Buscar aulas' }).fill('markowski');
  await course.getByRole('link', { name: /2K.*Vascularização medular/ }).click();
  await expect(course.getByRole('heading', { name: /2K · Vascularização medular/ })).toBeVisible();
  await course.getByRole('link', { name: 'Revisão de prova' }).click();
  await expect(course.locator('article')).toHaveCount(0);
  await expect(course.getByRole('table')).toContainText('Markowski');
  await course.getByRole('link', { name: 'Questões', exact: true }).click();
  await course.getByRole('button', { name: 'Praticar o bloco inteiro' }).click();
  await expect(course.getByRole('combobox', { name: 'Selecionar questão' }).locator('option')).toHaveCount(100);
  await expect(course.getByText(/Gabarito [A-E]/)).toHaveCount(0);
  await course.getByRole('radio').nth(2).check();
  await course.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(course.getByText(/Gabarito [A-E]/)).toBeVisible();
  await page.reload();
  await expect(course.getByText(/1\/100 respondidas/)).toBeVisible();
  await expect(course.getByText(/Gabarito [A-E]/)).toBeVisible();
  expect(await course.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(
    await course.evaluate((node) => node.clientWidth + 1),
  );
});

test('importa JSON válido e rejeita arquivos conflitantes sem remover questões salvas', async ({ page }) => {
  await page.goto('/#/tools/nri?bloco=8&modulo=8A&estudo=questoes');
  const course = page.getByRole('region', { name: 'Curso NRI 2027' });
  await course.getByText('Importar questões JSON').click();
  const entry = {
    id: 'test-clinico', lesson: '8A', prompt: 'Qual escala mede déficit neurológico agudo?',
    options: ['mRS', 'NIHSS', 'ELAPSS', 'UIATS', 'PHASES'], answer: 1,
    explanation: 'A NIHSS mede o déficit neurológico.',
  };
  async function upload(item: unknown) {
    await course.locator('input[type=file]').setInputFiles({
      name: 'questoes.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ questions: [item] })),
    });
  }
  await upload(entry);
  await expect(course.getByText('1 questão incorporada neste navegador.')).toBeVisible();
  const questionSelect = course.getByRole('combobox', { name: 'Selecionar questão' });
  await questionSelect.selectOption(await questionSelect.locator('option').last().getAttribute('value') ?? '0');
  await expect(course.getByText(entry.prompt)).toBeVisible();
  await upload({ ...entry, answer: 3 });
  await expect(course.getByText(/Importação interrompida/)).toBeVisible();
  await page.reload();
  await questionSelect.selectOption(await questionSelect.locator('option').last().getAttribute('value') ?? '0');
  await expect(course.getByText(entry.prompt)).toBeVisible();
});

test('aplica a paleta do QBank, restaura a tabela e exibe o esquema da aula 13.7', async ({ page }) => {
  await page.goto('/#/tools/nri?bloco=13&modulo=13.7');
  const course = page.getByRole('region', { name: 'Curso NRI 2027' });
  await expect(page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: /QBank-Neuro/ })).toHaveAttribute('href', '#/');
  await expect(course.locator('.nri-course-main')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const illustration = course.getByRole('img', { name: /PHASES estima ruptura/ });
  await illustration.scrollIntoViewIfNeeded();
  await expect(illustration).toBeVisible();
  await expect.poll(() => illustration.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(500);
  const comparison = course.locator('table').filter({ has: page.getByRole('columnheader', { name: 'UIATS', exact: true }) }).first();
  await expect(comparison.getByRole('row').filter({ hasText: 'Desfecho' })).toContainText('Recomendação de manejo');
  await course.getByText('Sumário da aula', { exact: true }).click();
  await course.getByRole('button', { name: /Três modelos, três perguntas diferentes/ }).click();
  await expect(course.getByRole('heading', { name: /Três modelos, três perguntas diferentes/ })).toBeFocused();
});

test('abre a aula pela URL antiga e segue entre blocos sem escolher arquivos', async ({ page }) => {
  await page.goto('/#/tools/neuro3d?tab=curso&bloco=1&modulo=1F&leitura=original');
  const course = page.getByRole('region', { name: 'Curso NRI 2027' });
  await expect(course.getByRole('article', { name: 'Conteúdo da aula' })).toBeVisible();
  await expect(page).toHaveURL(/#\/tools\/nri\?bloco=1&modulo=1F$/);
  await expect(course.locator('input[accept*="pdf"]')).toHaveCount(0);
  await course.getByRole('link', { name: 'Próxima aula · 2A' }).click();
  await expect(course.getByRole('heading', { name: /^2A ·/ })).toBeVisible();
  await expect(course.getByRole('article', { name: 'Conteúdo da aula' })).toBeVisible();
});

test('navega pelas 13 revisões finais e encontra a mesma pegadinha na aula', async ({ page }) => {
  await page.goto('/#/tools/nri');
  const course = page.getByRole('region', { name: 'Curso NRI 2027' });
  await course.getByRole('link', { name: /Revisões finais/ }).click();
  await expect(course.getByRole('heading', { name: 'Revisões finais' })).toBeFocused();
  const index = course.getByRole('region', { name: 'Revisões finais', exact: true });
  await expect(index.getByRole('listitem')).toHaveCount(13);
  for (const block of manifest) {
    await index.getByRole('link', { name: `Bloco ${block.id} ${block.title}` }).click();
    const table = index.getByRole('table');
    await expect(table.getByRole('row')).toHaveCount(block.lessons.length + 1);
    await expect(index.getByText('100 questões do bloco mapeadas por aula')).toBeVisible();
    const buttons = table.getByRole('button', { name: /Ver conceitos da aula e de/ });
    await expect(buttons).toHaveCount(block.lessons.length);
    const counts = await buttons.allTextContents();
    expect(counts.reduce((total, label) => total + Number(label.match(/\d+/)?.[0]), 0)).toBe(100);
    const first = buttons.first();
    await first.click();
    const expanded = table.getByRole('button', { name: /Recolher conceitos/ });
    await expect(expanded).toHaveAttribute('aria-expanded', 'true');
    const question = table.locator('.nri-final-bank-notes > li').first();
    await expect(question).toContainText(/Questão .* do bloco/);
    await expect(question).toContainText(/Gabarito [A-E]/);
    await expect(question.locator('.nri-final-question')).not.toBeEmpty();
    const points = table.getByText(/^Pontos da aula \(\d+\)$/);
    await points.click();
    await expect(table.locator('.nri-final-points dd').first()).toBeVisible();
    await expanded.click();
    await expect(table.locator('.nri-final-bank-notes')).toHaveCount(0);
    for (const lesson of block.lessons) {
      const link = page.getByRole('link', { name: `${lesson.id} · ${lesson.title}` });
      const row = table.getByRole('row').filter({ has: link });
      await expect(row.getByRole('cell')).toHaveCount(2);
      await expect(row.getByRole('cell').nth(0)).not.toBeEmpty();
      await expect(row.getByRole('cell').nth(1)).not.toBeEmpty();
    }
    expect(await course.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(
      await course.evaluate(node => node.clientWidth + 1),
    );
    await index.getByRole('link', { name: 'Revisões finais', exact: true }).click();
  }
  await index.getByRole('link', { name: /^Bloco 2 / }).click();
  const link = index.getByRole('link', { name: /^2E ·/ });
  await index.getByRole('row').filter({ has: page.getByRole('link', { name: /^2A ·/ }) })
    .getByRole('button', { name: /Ver conceitos/ }).click();
  const historical = index.locator('.nri-final-bank-notes > li')
    .filter({ hasText: 'Qual arco aórtico embrionário contribui principalmente' });
  await expect(historical).toContainText('Gabarito C · Terceiro');
  await historical.getByText('Comentários das alternativas').click();
  await expect(historical.getByText(/contribui para o arco aórtico esquerdo/i)).toBeVisible();
  const trap = await index.getByRole('row').filter({ has: page.getByRole('link', { name: /^2E ·/ }) }).getByRole('cell').nth(1).innerText();
  await link.click();
  await expect(course.getByRole('row').filter({ hasText: 'Pegadinha de prova' })).toContainText(trap);
  await course.getByRole('link', { name: 'Aula', exact: true }).click();
  await expect(course.getByRole('region', { name: 'Revisão ao final da aula' })).toContainText(trap);
});

test('mantém palavras inteiras e limita a rolagem horizontal às tabelas do curso', async ({ page }) => {
  const routes = [
    { path: 'bloco=13&modulo=13.7', table: 'Tabela da aula' },
    { path: 'bloco=13&modulo=13.7', table: 'Conceitos, decorebas e pegadinhas' },
    { path: 'bloco=13&modulo=13.7&estudo=revisao', table: 'Conceitos, decorebas e pegadinhas' },
    { path: 'revisoes=13', table: 'Revisão final do bloco 13' },
    { path: 'material=cp1', table: 'Tabela da aula' },
  ];
  for (const { path, table } of routes) {
    await page.goto(`/#/tools/nri?${path}`);
    const region = page.getByRole('region', { name: table, exact: true }).first();
    const cell = region.locator('thead th').first();
    await expect(cell).toBeVisible();
    await expect(cell).toHaveCSS('overflow-wrap', 'normal');
    await expect(cell).toHaveCSS('word-break', 'normal');
    await expect(cell).toHaveCSS('hyphens', 'none');
    await cell.evaluate(element => {
      const word = document.createElement('strong');
      word.dataset.testWord = '';
      word.textContent = 'neurorradiologiaintervencionista'.repeat(3);
      element.replaceChildren(word);
    });
    for (const width of [320, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const dimensions = await region.evaluate(element => {
        const word = element.querySelector('[data-test-word]')!;
        const range = document.createRange();
        range.selectNodeContents(word);
        return {
          lines: range.getClientRects().length,
          tableWidth: element.scrollWidth,
          regionWidth: element.clientWidth,
          pageWidth: document.documentElement.scrollWidth,
          viewportWidth: document.documentElement.clientWidth,
        };
      });
      expect(dimensions.lines).toBe(1);
      expect(dimensions.pageWidth).toBeLessThanOrEqual(dimensions.viewportWidth + 1);
      if (width === 320) expect(dimensions.tableWidth).toBeGreaterThan(dimensions.regionWidth);
    }
  }
});

for (const block of manifest) {
  test(`bloco ${block.id}: cada aula tem leitura nativa e o bloco oferece 100 questões`, async ({ page }) => {
    const route = `/#/tools/nri?bloco=${block.id}`;
    await page.goto(route);
    const course = page.getByRole('region', { name: 'Curso NRI 2027' });
    await expect(course.locator('.nri-block-index .nri-lesson-list a')).toHaveCount(block.lessons.length);
    const text = course.getByRole('article', { name: 'Conteúdo da aula' });
    for (const lesson of block.lessons) {
      await page.goto(`${route}&modulo=${lesson.id}`);
      await expect(course.getByRole('heading', { name: `${lesson.id} · ${lesson.title}`, exact: true })).toBeVisible();
      await expect(text).toBeVisible();
      expect((await text.innerText()).length).toBeGreaterThan(1_000);
    }
    for (const lesson of block.lessons) {
      await page.goto(`${route}&modulo=${lesson.id}&estudo=revisao`);
      await expect.poll(() => course.getByRole('table').getByRole('row').count()).toBeGreaterThanOrEqual(8);
    }
    await course.getByText('Plano de revisão do bloco', { exact: true }).click();
    await expect(course.locator('.nri-block-revision dt')).toHaveText(['D0', 'D+1', 'D+3', 'D+7', 'D+14', 'D+30']);
    await page.goto(`${route}&modulo=todos&estudo=questoes`);
    await expect(course.getByRole('combobox', { name: 'Selecionar questão' }).locator('option')).toHaveCount(100);
  });
}

test('o Atlas mantém a preparação e o Curso NRI tem acesso independente', async ({ page }) => {
  await page.goto('/#/tools/neuro3d');
  const nav = page.getByRole('navigation', { name: 'Seções do atlas' });
  await expect(nav.getByRole('button', { name: 'Preparação NRI 2027' })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Curso NRI 2027' })).toHaveCount(0);
});

test('recompõe as tabelas de STEM e MEMBRANE na aula 12.11', async ({ page }) => {
  await page.goto('/#/tools/nri?bloco=12&modulo=12.11');
  const article = page.getByRole('article', { name: 'Conteúdo da aula' });
  await expect(article.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'STEM', exact: true }) }))
    .toContainText('Espessura');
  await expect(article.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'MEMBRANE', exact: true }) }))
    .toContainText('≤3');
  await expect(article.getByRole('columnheader', { name: 'Perfil de seleção' })).toBeVisible();
  await expect(article.getByRole('heading', { name: /^7\. EMBOLISE-2/ })).toBeVisible();
});

test('exibe as figuras entre parágrafos e mantém os comentários práticos na aula', async ({ page }) => {
  await page.goto('/#/tools/nri?bloco=1&modulo=1A');
  const article = page.getByRole('article', { name: 'Conteúdo da aula' });
  const figure = article.getByRole('figure').first();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toBeVisible();
  expect(await figure.evaluate(el => {
    const paragraph = el.closest('p');
    return !!paragraph?.previousElementSibling && !!paragraph?.nextElementSibling;
  })).toBe(true);
  expect(await figure.locator('img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return img.naturalWidth;
  })).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: 'Material integral', exact: true })).toHaveCount(0);
  await expect(article.getByRole('heading', { name: 'Aplicações comentadas', exact: true })).toBeVisible();
  await expect(article).toContainText('identificação de um ramo meníngeo');
});

test('abre o CP1 como texto e redireciona o acesso antigo à aula completa', async ({ page }) => {
  await page.goto('/#/tools/nri');
  await page.getByText('Checkpoints e material complementar', { exact: true }).click();
  await page.getByRole('link', { name: 'Checkpoint CP1', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Checkpoint CP1', exact: true })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Conteúdo da aula' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.goto('/#/tools/nri?bloco=13&modulo=13.10&estudo=material');
  await expect(page).not.toHaveURL(/estudo=material/);
  const article = page.getByRole('article', { name: 'Conteúdo da aula' });
  await expect(article).toContainText('ESO');
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('abre a revisão de véspera e revela respostas sem misturá-las ao banco curricular', async ({ page }) => {
  await page.goto('/#/tools/nri');
  await page.getByRole('link', { name: /Revisão de véspera/ }).click();
  const eve = page.getByRole('region', { name: 'Bloco de revisão de véspera' });
  await expect(eve.getByRole('heading', { name: 'O que revisar primeiro' })).toBeVisible();
  const navigation = eve.getByRole('navigation');
  await navigation.getByRole('link', { name: 'Escalas', exact: true }).click();
  await expect(eve.getByRole('table').first()).toContainText('CHA₂DS₂-VASc');
  await expect(page).toHaveURL(/tema=escalas/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await navigation.getByRole('link', { name: 'Reconhecimento visual' }).click();
  const firstCase = eve.getByRole('region', { name: 'Reconhecimento nos esquemas' }).getByRole('listitem').first();
  await expect(firstCase.getByRole('img')).toBeVisible();
  const answer = firstCase.getByText('Veia mesencefálica lateral.', { exact: true });
  await expect(answer).toBeHidden();
  await firstCase.getByText('Revelar estrutura', { exact: true }).click();
  await expect(answer).toBeVisible();
  await navigation.getByRole('link', { name: 'Retestes rápidos' }).click();
  await expect(eve.getByText('Revelar resposta', { exact: true })).toHaveCount(15);
  await page.getByRole('link', { name: 'Todos os blocos' }).click();
  await expect(page.getByText('13 blocos · 120 aulas · 1.300 questões')).toBeVisible();
});

test('oferece diretamente as figuras do Harrigan e oculta as legendas no início dos exercícios', async ({ page }) => {
  await page.goto('/#/tools/nri?bloco=vespera&tema=imagens');
  const visual = page.getByRole('region', { name: 'Reconhecimento nas figuras do Harrigan' });
  await expect(visual.getByRole('article')).toHaveCount(7);
  const exercise = visual.getByRole('article').first();
  const crop = exercise.getByRole('img', { name: 'Recorte da figura 1.60 do Harrigan para reconhecimento' });
  await expect(crop).toBeVisible();
  const viewHeight = await crop.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return [image.clientHeight, image.parentElement!.clientHeight];
  });
  expect(viewHeight[1]).toBeLessThan(viewHeight[0]);
  await expect(exercise.getByText('Veia mesencefálica lateral.', { exact: false })).toBeHidden();
  await exercise.getByText('Revelar resposta e legenda', { exact: true }).click();
  await expect(exercise.getByText('Veia mesencefálica lateral.', { exact: false })).toBeVisible();
  await expect(exercise.getByText(/Fig\. 1\.60.*p\. 87/)).toBeVisible();
  await page.getByText('Consultar as oito figuras do Harrigan', { exact: true }).click();
  const gallery = page.locator('.nri-eve-figure-gallery');
  await expect(gallery.getByRole('figure')).toHaveCount(8);
  await expect(gallery.getByRole('img', { name: /Confluência condilar anterior/i })).toBeVisible();
});
