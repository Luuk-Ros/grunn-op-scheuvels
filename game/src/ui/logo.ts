// The name as one line in the ice: the letters are the deep cut, two thin tracks skate on out of the last n.
const letters = [
  'M158 66 C146 38 120 24 92 26 C50 29 22 64 22 104 C22 146 52 174 92 174 C128 174 156 150 158 112 L108 112',
  'M204 92 L204 172 L204 138 C204 110 220 94 246 94',
  'M272 94 L272 136 C272 160 286 174 308 174 C330 174 344 160 344 136 L344 94 L344 172',
  'M388 172 L388 94 L388 130 C388 108 402 94 424 94 C446 94 460 108 460 130 L460 172',
  'M504 172 L504 94 L504 130 C504 108 518 94 540 94 C562 94 576 108 576 130 L576 142 C576 162 586 173 604 173',
];
const tracks = ['M604 169 C646 169 652 122 690 122 C726 122 730 158 764 158 C786 158 794 146 812 140', 'M604 177 C654 177 660 131 690 131 C720 131 726 167 764 167 C790 167 800 152 822 138'];

/** `op scheuvels` is text in the page font. */
export const logo = (className = '') => `<svg class="logo ${className}" viewBox="8 12 816 244" role="img" aria-label="Grunn op scheuvels" fill="none" stroke-linecap="round" stroke-linejoin="round">
<g class="sporen">${tracks.map((d) => `<path pathLength="1" d="${d}"/>`).join('')}</g>
<g class="snee">${letters.map((d) => `<path pathLength="1" d="${d}"/>`).join('')}</g><g class="groef">${letters.map((d) => `<path pathLength="1" d="${d}"/>`).join('')}</g>
<text x="195" y="243" class="scheuvels">op scheuvels</text></svg>`;
