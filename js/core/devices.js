// @ts-check
/* Inline vector artwork. Everything shares the same light source and projection. */
(function (N) {
  const gradient = (id, colors, dir = 'x2="0.26" y2="1"') =>
    '<linearGradient id="' +
    id +
    '" ' +
    dir +
    '>' +
    colors
      .split(' ')
      .map((c, i, a) => '<stop offset="' + i / (a.length - 1) + '" stop-color="#' + c + '"/>')
      .join('') +
    '</linearGradient>';
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const pc = (name, accent, colors) => `
   ${gradient('display' + name, colors, 'x1=".87" y1="1" x2="0" y2=".1"')}
   <symbol id="device-${name}" viewBox="0 0 280 240">
    <g stroke-linejoin="round">
     <path d="M65 180 128 154 177 169 177 177 111 204 65 189Z" fill="#132039" stroke="#607699" stroke-width="2"/>
     <path d="M65 180 130 154 177 169 111 196Z" fill="url(#silver)"/>
     <path d="M95 124 144 111 148 170 105 186 95 181Z" fill="url(#metal)"/>
     <path d="M105 137 145 122 148 170 105 186Z" fill="url(#foot)"/>
     <path d="M22 63 Q21 54 29 51L176 3Q181 1 186 3L199 10 198 132 43 184 27 177Q23 175 23 168Z" fill="url(#shell)" stroke="#8195af" stroke-width="1.5"/>
     <path d="M23 56 37 62 37 181 26 176Q23 174 23 168Z" fill="#2a3a52"/>
     <g transform="matrix(1 -.33 0 1 36 63)">
      <rect width="167" height="125" y="-2" rx="8" stroke="#91abc6" stroke-width="2.6" fill="url(#frame)"/>
      <rect x="7" y="6" width="153" height="102" rx="3" fill="url(#display${name})" stroke="${accent}" stroke-width="1.6"/>
      <path fill="#fff" opacity=".05" d="M8 7h122L54 107H8Z"/>
      <path fill="${accent}" opacity=".25" d="M8 93Q45 85 77 59T159 35V107H8Z"/>
      <path fill="#000c39" opacity=".38" d="M8 97C60 109 125 28 159 62V107H8Z"/>
      ${repeat(10, (i) => `<path d="M8 ${68 + i * 2} Q55 ${30 + i * 7} 86 ${66 + i * 2}T159 ${32 + i * 4}" fill="none" stroke="${accent}" stroke-width="1.25" opacity="${0.72 - i * 0.052}"/>`)}
      <path d="M24 26l10 8-10 8m16 0h14" stroke="#ddfffe" fill="none" stroke-width="4"/>
      <circle cx="150" cy="115" r="2.6" fill="${accent}"/>
      <path d="M71 115h22" stroke="#8091a9" stroke-width="2"/>
     </g>
     <path d="M118 209 210 172 252 186 252 192 159 232 118 216Z" fill="#1a2b43" stroke="#537196" stroke-width="1.5"/>
     <g transform="matrix(1 -.41 1.35 .50 118 209)">
      <rect width="93" height="30" fill="url(#silver)" rx="3"/>
      ${repeat(4, (j) => repeat(11, (i) => `<rect x="${4 + i * 7.85}" y="${2 + j * 7}" width="6.2" height="5.2" rx="1" fill="#283955"/>`))}
      <rect x="26" y="23" width="42" height="5.2" fill="#354d69"/>
     </g>
     <path d="M218 163q-3-5 6-9l7-2q6-1 13 3l9 6q5 7-8 12-7 3-15-2Z" fill="url(#silver)" stroke="#566785" stroke-width="2"/>
    </g>
   </symbol>`;
  const ports = repeat(
    8,
    (i) => `<g transform="translate(${i * 17},0)">
    <rect width="14" height="13" rx="1.5" fill="#081528" stroke="#7494b7"/>
    <path d="M3 2v3m3-3v3m3-3v3" stroke="#cfa66b"/>
    <path d="M3 17h5" stroke="${i % 3 ? '#3affce' : '#ffb747'}" stroke-width="2.3"/>
   </g>`
  );
  const sw = `<symbol id="device-switch" viewBox="0 0 280 240">
   <g stroke-linejoin="round">
    <path d="M10 102 108 50 270 86 270 142 174 198 10 155Z" fill="url(#metal)" stroke="#7f9cbf" stroke-width="2"/>
    <path d="M174 144 270 90V142L174 198Z" fill="#152542"/>
    <path d="M11 106 174 148V197L11 155Z" fill="url(#front)"/>
    <path d="M10 102 106 47 270 86 174 144Z" fill="url(#lid)" stroke="#a4bdda" stroke-width="2.3"/>
    <path d="M10 107 174 150 270 92" fill="none" stroke="#73bce5" stroke-width="1.8"/>
    <g transform="matrix(1 .26 0 1 20 119)">${ports}
     <rect x="140" width="8" height="12" rx="1" fill="#102137" stroke="#6480a9"/>
     <circle cx="144" cy="21" r="3" fill="#4bffcc"/></g>
    <g transform="matrix(1 -.56 0 1 190 150)">${repeat(13, (i) => `<path d="M${i * 5} 0v19" stroke="#435577" stroke-width="2.7"/>`)}</g>
    <path d="m80 91 72 18-9 6 37 1-17-17-6 5-69-18zm120 6-73-18 9-5-37-2 17 18 6-6 70 18z" fill="#d5eaff"/>
    <path d="M13 150 171 191" stroke="#101d33" stroke-width="4"/>
   </g></symbol>`;
  const router = `<symbol id="device-router" viewBox="0 0 280 240">
    <path d="M22 98v48a118 57 0 0 0 236 0V98Z" stroke="#647fa6" stroke-width="3" fill="url(#metal)"/>
    <ellipse cx="140" cy="98" rx="118" ry="57" fill="url(#lid)" stroke="#b0d3fb" stroke-width="3"/>
    ${[0, 90, 180, 270].map((a) => `<path transform="translate(140 98) scale(1 .48) rotate(${a})" d="M-9-20h18v-40h22L0-96-31-60h22Z" fill="#c2f7ff"/>`).join('')}
    ${repeat(6, (i) => `<circle cx="${92 + i * 18}" cy="${173 - Math.pow(i - 2.5, 2)}" r="4" fill="#45eed3"/>`)}
    </symbol>`;
  const server = `<symbol id="device-server" viewBox="0 0 280 240">
   <path d="M53 38 127 9 229 33V193L153 228 53 201Z" stroke="#7f9cbf" stroke-width="3" fill="url(#metal)"/>
   <path d="M53 38 127 9 229 33 152 65Z" fill="url(#lid)" stroke="#9cbbe3" stroke-width="2"/>
   <path d="M152 65 229 33V193L153 228Z" fill="url(#frame)"/>
   ${repeat(
     4,
     (i) => `<g transform="matrix(1 .27 0 1 62 ${54 + i * 37})">
    <rect width="81" height="28" rx="4" fill="#101f37" stroke="#7589ad" stroke-width="2"/>
    <path d="M10 11h34m-34 6h34" stroke="#506685" stroke-width="3"/>
    <circle cx="67" cy="14" r="4" fill="#4aebbb"/></g>`
   )}
  </symbol>`;
  const artwork =
    gradient('silver', 'dce9fe 8195b5 627b98') +
    gradient('shell', 'cddffc 6985a6 293952') +
    gradient('frame', '263859 142036 0e1c32') +
    gradient('foot', '0a1728 819ab8') +
    gradient('front', '6a83a3 243b5d') +
    gradient('metal', '384968 738aa7 1c3152 384d6d', 'x2="1" y2="0"') +
    gradient('lid', '9bb1cd 526f9a 2a4876') +
    pc('pc', '#57ffe0', '006777 01b3ac 00576c 042745') +
    pc('second', '#74c8ff', '2433a2 2574dd 143f98 111b52') +
    sw +
    router +
    server;
  N.device = (id, size, flip) =>
    `<use href="#device-${id}" x="${-size / 2}" y="${(-size * 3) / 7}" width="${size}" height="${(size * 6) / 7}" transform="scale(${flip ? -1 : 1} 1)"/>`;
  document.body.insertAdjacentHTML(
    'afterbegin',
    '<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs>' + artwork + '</defs></svg>'
  );
})(NetViz);
