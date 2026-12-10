import scales from './scales.md?raw';
import trials from './trials.md?raw';
import stroke from './stroke.md?raw';
import veins from './veins.md?raw';
import arteries from './arteries.md?raw';
import lesions from './lesions.md?raw';
import spine from './spine.md?raw';
import disease from './disease.md?raw';
import technique from './technique.md?raw';

export const topics = [
  { id: 'escalas', title: 'Escalas e pontos de corte', short: 'Escalas', text: scales },
  { id: 'estudos', title: 'Aneurismas e MAVs nos estudos clássicos', short: 'Estudos clássicos', text: trials },
  { id: 'avc', title: 'AVC isquêmico e AHA/ASA 2026', short: 'AVC 2026', text: stroke },
  { id: 'veias', title: 'Anatomia venosa e vias de drenagem', short: 'Veias e seios', text: veins },
  { id: 'arterias', title: 'Anatomia arterial, embriologia e anastomoses', short: 'Artérias e embriologia', text: arteries },
  { id: 'lesoes', title: 'Fístulas, MAVs, Galeno e hemorragia', short: 'Malformações e HSA', text: lesions },
  { id: 'medula', title: 'Medula e angiografia espinal', short: 'Medula', text: spine },
  { id: 'arteriopatias', title: 'Estenoses, arteriopatias e síndromes', short: 'Arteriopatias', text: disease },
  { id: 'tecnica', title: 'Angiografia, materiais, contraste e radiação', short: 'Técnica e segurança', text: technique },
];
