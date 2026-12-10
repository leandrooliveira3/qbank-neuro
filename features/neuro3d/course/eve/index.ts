import scales from './scales.md?raw';
import trials from './trials.md?raw';
import stroke from './stroke.md?raw';
import veins from './veins.md?raw';
import arteries from './arteries.md?raw';
import lesions from './lesions.md?raw';
import spine from './spine.md?raw';
import disease from './disease.md?raw';
import special from './special.md?raw';
import technique from './technique.md?raw';

export const topics = [
  { id: 'escalas', title: 'Escalas e pontos de corte', short: 'Escalas', text: scales, blocks: [8, 13] },
  { id: 'estudos', title: 'Aneurismas e MAVs nos estudos clássicos', short: 'Estudos clássicos', text: trials, blocks: [7, 12, 13] },
  { id: 'avc', title: 'AVC isquêmico e AHA/ASA 2026', short: 'AVC 2026', text: stroke, blocks: [8, 12, 13] },
  { id: 'veias', title: 'Anatomia venosa e vias de drenagem', short: 'Veias e seios', text: veins, blocks: [4, 6] },
  { id: 'arterias', title: 'Anatomia arterial, embriologia e anastomoses', short: 'Artérias e embriologia', text: arteries, blocks: [1, 2, 3] },
  { id: 'lesoes', title: 'Fístulas, MAVs, Galeno e hemorragia', short: 'Malformações e HSA', text: lesions, blocks: [6, 7, 13] },
  { id: 'medula', title: 'Medula e angiografia espinal', short: 'Medula', text: spine, blocks: [5] },
  { id: 'arteriopatias', title: 'Estenoses, arteriopatias e síndromes', short: 'Arteriopatias', text: disease, blocks: [8, 11, 12] },
  { id: 'tecnica', title: 'Angiografia, materiais, contraste e radiação', short: 'Técnica e segurança', text: technique, blocks: [9] },
  { id: 'especiais', title: 'Procedimentos especiais e ensaios venosos', short: 'Casos especiais', text: special, blocks: [10, 12, 13] },
];
