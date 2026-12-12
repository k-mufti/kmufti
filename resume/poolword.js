// Pool lettering: a word whose letters are windows onto the Duotone pool (the hero's caustic
// water, same inks and speed), with the second ink printed off-register underneath, like the
// title on the hero. poolWord(el) turns el's text into that; the text stays in the page (clear)
// for layout, selection and screen readers.
import { addCaustic } from './caustics.js';

export function poolWord(el) {
  const text = el.textContent;
  el.textContent = '';
  el.classList.add('pw');
  const plate = Object.assign(document.createElement('span'), { className: 'pw-plate', textContent: text });
  plate.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  canvas.className = 'caustic pw-pool';
  canvas.dataset.duo = '1';
  canvas.setAttribute('aria-hidden', 'true');
  const word = Object.assign(document.createElement('span'), { className: 'pw-text', textContent: text });
  el.append(plate, canvas, word);
  addCaustic(canvas);

  // the mask: the same text drawn white on clear, where the DOM puts it
  const draw = () => {
    const box = canvas.getBoundingClientRect(), r = word.getBoundingClientRect();
    if (!box.width || !r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const m = document.createElement('canvas');
    m.width = Math.ceil(box.width * dpr); m.height = Math.ceil(box.height * dpr);
    const g = m.getContext('2d');
    const cs = getComputedStyle(word);
    g.scale(dpr, dpr);
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing;
    g.textBaseline = 'alphabetic';
    const shown = cs.textTransform === 'uppercase' ? text.toUpperCase() : cs.textTransform === 'lowercase' ? text.toLowerCase() : text;
    const met = g.measureText(shown);
    g.fillStyle = '#fff';
    g.fillText(shown, r.left - box.left, r.top - box.top + met.fontBoundingBoxAscent);
    const url = `url(${m.toDataURL()})`;
    canvas.style.webkitMaskImage = canvas.style.maskImage = url;
    canvas.style.webkitMaskSize = canvas.style.maskSize = '100% 100%';
  };
  new ResizeObserver(draw).observe(el);
  document.fonts.ready.then(draw);
  draw();
  return el;
}
