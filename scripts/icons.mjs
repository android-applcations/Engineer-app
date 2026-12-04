import sharp from 'sharp';
import fs from 'fs';
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b8cff"/><stop offset="1" stop-color="#2a45c9"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g transform="translate(256 256) scale(${pad}) translate(-256 -256)">
<rect x="96" y="70" width="320" height="372" rx="44" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".5" stroke-width="6"/>
<rect x="128" y="102" width="256" height="96" rx="20" fill="#fff"/>
<text x="352" y="170" font-family="serif" font-size="64" font-style="italic" text-anchor="end" fill="#2a45c9">∫ f(x)</text>
${[0,1,2].map(r=>[0,1,2].map(c=>`<rect x="${128+c*88}" y="${226+r*72}" width="80" height="60" rx="14" fill="#fff" fill-opacity="${c==2?1:.85}"/>`).join('')).join('')}
<text x="168" y="268" font-family="serif" font-size="40" fill="#2a45c9" text-anchor="middle">π</text>
<text x="256" y="268" font-family="serif" font-size="40" fill="#2a45c9" text-anchor="middle">√</text>
<text x="344" y="268" font-family="serif" font-size="40" fill="#2a45c9" text-anchor="middle">Σ</text>
<text x="168" y="340" font-family="serif" font-size="40" fill="#2a45c9" text-anchor="middle">x²</text>
<text x="256" y="340" font-family="serif" font-size="40" fill="#2a45c9" text-anchor="middle">∂</text>
<text x="344" y="340" font-family="serif" font-size="40" fill="#2a45c9" text-anchor="middle">=</text>
</g></svg>`;
fs.mkdirSync('public/icons', { recursive: true });
const make = async (name, size, pad) => sharp(Buffer.from(svg(pad))).resize(size, size).png().toFile('public/icons/' + name);
await make('icon-512.png', 512, 1); await make('icon-192.png', 192, 1); await make('icon-maskable-512.png', 512, 0.78); await make('apple-touch-icon.png', 180, 1);
console.log('ok');
