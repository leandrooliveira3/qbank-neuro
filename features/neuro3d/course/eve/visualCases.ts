type Point = readonly [number, number];

type Diagram = {
  label: string;
  outline: string;
  landmarks: ReadonlyArray<readonly [number, number, string]>;
  paths: string[];
};

export const diagrams = {
  petrosal: {
    label: 'Fossa posterior em vista oblíqua',
    outline: 'M130 44 Q176 20 206 45 L210 84 Q227 104 218 134 Q236 178 192 197 L160 194 Q123 181 132 136 Q113 115 130 88 Z',
    landmarks: [[139, 115, 'Ponte'], [140, 70, 'Mesencéfalo'], [12, 39, 'Clivo'], [213, 69, 'Borda petrosa'], [246, 106, 'Sigmoide']],
    paths: ['M74 54 Q151 87 244 93', 'M244 93 Q283 99 267 178', 'M74 54 Q67 105 122 158 Q175 193 265 174', 'M206 88 Q199 61 184 58 Q164 48 164 38', 'M201 64 Q229 77 215 92', 'M164 38 Q168 30 198 26 L238 27', 'M163 164 Q146 146 165 124 L167 93'],
  },
  condylar: {
    label: 'Base do crânio em vista inferior',
    outline: 'M83 45 Q150 3 218 45 L240 161 Q151 206 58 162 Z M115 107 a35 42 0 1 0 70 0 a35 42 0 1 0 -70 0 M78 93 Q101 84 113 116 L108 156 Q82 161 75 139 Z',
    landmarks: [[124, 109, 'Forame'], [125, 128, 'magno'], [225, 64, 'Bulbo'], [64, 187, 'Plexo vertebral'], [37, 136, 'Côndilo']],
    paths: ['M245 76 Q220 94 240 147', 'M238 87 Q207 85 193 101', 'M193 101 L174 98 Q167 90 159 84', 'M228 82 Q210 128 183 148 Q159 157 139 163', 'M193 101 Q209 125 208 144 Q202 169 168 173', 'M140 163 Q109 173 105 165'],
  },
  hemisphere: {
    label: 'Hemisfério em vista lateral, anterior à esquerda',
    outline: 'M36 114 Q26 59 116 39 Q209 17 259 66 Q283 90 270 141 Q255 186 176 178 L121 173 Q61 176 36 114 Z',
    landmarks: [[43, 87, 'Frontal'], [194, 144, 'Temporal'], [224, 47, 'Posterior']],
    paths: ['M81 102 Q112 123 137 109 Q173 102 190 89', 'M137 109 Q155 91 149 63 L152 30', 'M155 108 Q176 127 177 150 Q181 167 211 176', 'M102 43 Q185 16 237 41', 'M196 176 Q231 183 270 158'],
  },
  spinal: {
    label: 'Eixo espinal e suprimento segmentar em vista frontal',
    outline: 'M104 17 Q92 100 106 194 L205 194 Q221 98 205 17 Z',
    landmarks: [[36, 121, 'Segmentar'], [222, 112, 'Medula']],
    paths: ['M157 17 L157 194', 'M42 142 Q91 150 119 118 Q144 95 153 113 Q158 121 157 137', 'M166 62 Q183 44 207 47 L254 54', 'M126 30 Q113 78 127 119 L122 192', 'M190 24 Q193 66 185 99 Q181 139 191 188'],
  },
  carotid: {
    label: 'ACI intradural em vista lateral simplificada',
    outline: 'M151 48 Q174 67 176 101 Q206 73 259 72 L272 117 Q217 112 207 161 L168 159 Z',
    landmarks: [[53, 163, 'ACI'], [218, 91, 'Corno temporal'], [198, 189, 'ACP']],
    paths: ['M95 189 Q57 152 83 116 Q101 98 115 111 Q133 106 124 76 L122 54 Q117 39 144 33', 'M114 112 Q138 139 160 146 Q189 147 218 166', 'M128 84 Q170 106 192 130 Q203 113 229 107', 'M112 108 Q88 90 65 94', 'M182 177 Q227 154 268 174', 'M121 59 Q108 43 92 30'],
  },
} satisfies Record<string, Diagram>;

export type VisualCase = {
  id: string;
  diagram: keyof typeof diagrams;
  target: Point;
  prompt: string;
  answer: string;
  explanation: string;
  figure: string;
  file: string;
};

export const visualCases: VisualCase[] = [
  { id: 'vml', diagram: 'petrosal', target: [201, 73], prompt: 'Qual veia passa no sulco lateral do mesencéfalo e comunica o grupo posterior com o sistema petroso?', answer: 'Veia mesencefálica lateral', explanation: 'Siga o trajeto entre a mesencefálica posterior e a veia petrosa. Na figura original, procure o número 9. A veia petrosa é o número 8.', figure: '1.60', file: 'P1_064_Fig_1.60.png' },
  { id: 'sps', diagram: 'petrosal', target: [180, 85], prompt: 'Que seio atravessa a borda petrosa superior entre a região cavernosa e a junção transverso-sigmoide?', answer: 'Seio petroso superior', explanation: 'Use a borda do rochedo e a chegada da veia petrosa. O petroso inferior segue a fissura petro-occipital até a região jugular.', figure: '1.54', file: 'P1_058_Fig_1.54.png' },
  { id: 'dandy', diagram: 'petrosal', target: [209, 91], prompt: 'Qual veia da fossa posterior chega à via petrosa superior junto ao trajeto do trigêmeo?', answer: 'Veia petrosa (de Dandy)', explanation: 'A proximidade ao V par e a desembocadura no SPS distinguem a tributária. Na figura original, é o número 8.', figure: '1.60', file: 'P1_064_Fig_1.60.png' },
  { id: 'ips', diagram: 'petrosal', target: [103, 143], prompt: 'Qual é o seio da via inferior que vai do cavernoso à região jugular pela fissura petro-occipital?', answer: 'Seio petroso inferior', explanation: 'Siga a rota inferior em direção ao bulbo jugular, comparando-a com o reparo superior do rochedo.', figure: '1.54', file: 'P1_058_Fig_1.54.png' },
  { id: 'acv', diagram: 'condylar', target: [177, 98], prompt: 'Qual via venosa atravessa o canal do hipoglosso?', answer: 'Veia condilar anterior', explanation: 'O canal do XII é a referência. A confluência condilar anterior situa-se junto à abertura extracraniana do canal.', figure: '1.57', file: 'P1_061_Fig_1.57.png' },
  { id: 'pcv', diagram: 'condylar', target: [189, 144], prompt: 'Qual via parte da região do sigmoide/bulbo e cruza o canal condilar posterior?', answer: 'Veia condilar posterior', explanation: 'Ela percorre um canal separado e alcança o plexo venoso vertebral profundo.', figure: '1.57', file: 'P1_061_Fig_1.57.png' },
  { id: 'labbe', diagram: 'hemisphere', target: [178, 152], prompt: 'Nomeie a veia que conecta a drenagem silviana ao seio transverso.', answer: 'Veia de Labbé', explanation: 'Anastomótica inferior. Identifique pelo destino no seio transverso. Na figura original, corresponde ao número 2.', figure: '1.58', file: 'P1_062_Fig_1.58.png' },
  { id: 'trolard', diagram: 'hemisphere', target: [149, 67], prompt: 'Nomeie a anastomótica que sobe para o seio sagital superior.', answer: 'Veia de Trolard', explanation: 'Anastomótica superior. A desembocadura sagital distingue a via. Na figura original, corresponde ao número 4.', figure: '1.58', file: 'P1_062_Fig_1.58.png' },
  { id: 'adamkiewicz', diagram: 'spinal', target: [145, 109], prompt: 'Qual artéria alimentadora descreve um grampo antes de continuar na artéria espinal anterior?', answer: 'Radiculomedular anterior dominante (Adamkiewicz)', explanation: 'Confirme a continuidade com a ASA e a fase arterial. O grampo pode ser imitado por uma veia na fase tardia.', figure: '3.5', file: 'P1_080_Fig_3.5.png' },
  { id: 'ach', diagram: 'carotid', target: [177, 112], prompt: 'Qual ramo da ACI segue para o plexo coroide do corno temporal?', answer: 'Artéria coroidea anterior', explanation: 'Procure o trajeto cisternal e a entrada no corno temporal. A comunicante posterior costuma nascer proximalmente e segue para a ACP.', figure: '1.25', file: 'P1_029_Fig_1.25.png' },
];
