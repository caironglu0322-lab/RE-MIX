// Work icons: each drawn as one "yarn" line (key visual: yellow yarn on a violet-blue field).
// Paths live in a 120×120 box; drawn with a round-capped stroke and a twisted highlight.
window.RemixIcons = {
  // 1-1 奇幻劇場之旅: stage curtain over an open picture book
  '1-1': 'M14 20H106M18 20V84M18 20C30 32 38 46 40 60C34 66 26 74 18 84M102 20V84M102 20C90 32 82 46 80 60C86 66 94 74 102 84M24 100Q42 90 60 100Q78 90 96 100M24 100V84Q42 74 60 84Q78 74 96 84V100M60 84V100M60 36l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  // 1-2 你聽，那是海的哭聲: diver above a wave, a tear falling into the sea
  '1-2': 'M70 30A6 6 0 1 1 69.9 30M64 32L34 38M48 35V29H60M34 38L20 32M34 38L20 44M80 22A2 2 0 1 1 79.9 22M86 14A3 3 0 1 1 85.9 14M18 76C30 64 44 64 56 76S82 88 102 74M18 96C30 86 44 86 56 96S82 106 102 94M88 46C91 52 94 56 94 60A6 6 0 0 1 82 60C82 56 85 52 88 46Z',
  // 1-3 QuakeScope: globe with a seismic trace across it
  '1-3': 'M60 20A40 40 0 1 1 59.9 20M26 40H94M20 60H34M86 60H100M26 80H94M34 60L40 46 48 76 56 34 64 86 70 50 76 66 80 60H86',
  // 2-1 人臉辨識的性別偏差與修正: face inside scanning brackets, split down the middle
  '2-1': 'M16 34V18H32M88 18H104V34M104 86V102H88M32 102H16V86M60 28C44 28 36 40 36 56C36 76 46 90 60 90C74 90 84 76 84 56C84 40 76 28 60 28ZM60 28V90M48 52h4M68 52h4M52 72Q60 78 68 72M10 60H24M96 60H110',
  // 2-2 風雨中的任性: sprout under a rain cloud, with rising bars
  '2-2': 'M30 40A12 12 0 0 1 46 26A16 16 0 0 1 76 28A11 11 0 0 1 90 44H30ZM38 52l-4 8M54 52l-4 8M70 52l-4 8M86 52l-4 8M60 104V78M60 84C48 84 42 76 42 68C54 68 60 74 60 84ZM60 80C70 80 78 72 78 62C66 62 60 70 60 80ZM16 104H104M20 104V92M28 104V86M92 104V88M100 104V80',
  // 2-3 本地 AI 知識庫系統: chat bubble answering from a stack of knowledge
  '2-3': 'M18 26H70Q78 26 78 34V54Q78 62 70 62H40L28 74V62H18Q10 62 10 54V34Q10 26 18 26ZM24 40H64M24 50H52M86 58C86 52 110 52 110 58V96C110 102 86 102 86 96ZM86 58C86 64 110 64 110 58M86 72C86 78 110 78 110 72M86 86C86 92 110 92 110 86',
  // 3-1 用 AI 對抗 AI: a shield blocking a watching eye
  '3-1': 'M60 14L98 28V58C98 82 82 98 60 106C38 98 22 82 22 58V28ZM38 60Q60 40 82 60Q60 80 38 60ZM60 52A8 8 0 1 1 59.9 52M36 84L84 36',
  // 3-2 EmoGuard: smartwatch with a heartbeat line and a small heart
  '3-2': 'M46 12H74L78 30M42 30L46 12M42 90L46 108H74L78 90M60 30A30 30 0 1 1 59.9 30M36 62H46L51 48 59 78 66 54 71 62H84',
  // 3-3 TITAN 智慧路燈: street lamp with light rays and a signal
  '3-3': 'M40 108H64M52 108V30Q52 18 64 18H86M80 18V26H94V18M76 26H98L92 34H82ZM87 42V50M76 40L70 48M98 40L104 48M20 34A6 6 0 0 1 26 40M20 24A16 16 0 0 1 36 40M20 14A26 26 0 0 1 46 40'
};
// SVG markup for a work's icon: a round, twisted, slightly fuzzy strand of yarn with a loose tail
window.RemixIcons.svg = (code, color) => {
  const d = window.RemixIcons[code];
  const m = d.match(/^M\s*(-?[\d.]+)[ ,]*(-?[\d.]+)/), x = +m[1], y = +m[2];
  const tail = `M${x} ${y}c-3 1 -7 0 -8 4s2 6 -1 9`; // a loose end where the line starts
  const id = 'y' + code.replace('-', '');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="wicon" width="132" height="132" viewBox="-6 -6 132 132" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
<defs>
<filter id="${id}f" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${code.charCodeAt(2)}"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter>
<filter id="${id}h" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
<filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
</defs>
<g stroke="rgba(25,18,45,.22)" stroke-width="6" transform="translate(1.8 3)" filter="url(#${id}s)"><path d="${d}"/><path d="${tail}"/></g>
<g filter="url(#${id}h)" stroke="#FFF6DA" stroke-width="7.6" opacity=".22"><path d="${d}"/><path d="${tail}"/></g>
<g filter="url(#${id}f)" opacity=".78">
<g stroke="#D2B271" stroke-width="6.4"><path d="${d}"/><path d="${tail}"/></g>
<g stroke="#F4E2AE" stroke-width="5.2"><path d="${d}"/><path d="${tail}"/></g>
<g stroke="#C6A462" stroke-width="5.2" stroke-linecap="butt" stroke-dasharray="1.1 2.6" opacity=".55"><path d="${d}"/><path d="${tail}"/></g>
<g stroke="#FFFBEC" stroke-width="1.5" stroke-dasharray="1.6 2.1" opacity=".85" transform="translate(-.7 -.8)"><path d="${d}"/><path d="${tail}"/></g>
</g>
</svg>`;
};

// the same icon as a picture: the browser draws its filters once and keeps the bitmap,
// so scrolling and the open/close animations never have to re-run the yarn filters
window.RemixIcons.img = (code, color) =>
  `<img class="wicon" alt="" decoding="async" src="data:image/svg+xml,${encodeURIComponent(window.RemixIcons.svg(code, color))}">`;
