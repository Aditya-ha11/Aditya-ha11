import fs from 'node:fs/promises';
import path from 'node:path';

const CARDS_DIR = path.resolve('profile/cards');

async function main() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (files.length === 0) {
    console.error('No SVG files found in profile/cards/. Run `npm run render` first.');
    process.exit(1);
  }

  let failed = 0;
  for (const file of files) {
    const content = await fs.readFile(path.join(CARDS_DIR, file), 'utf8');
    const errors = [];
    if (!content.includes('<svg') || !content.includes('</svg>')) errors.push('Missing <svg> root');
    if (!content.includes('viewBox="')) errors.push('Missing viewBox');
    if (/<script[\s>]/i.test(content)) errors.push('Contains forbidden <script> tag');
    if (/url\(['"]?https?:\/\//i.test(content)) errors.push('Contains external URL in CSS');
    if (!content.includes('data:font/woff2;base64,')) errors.push('Missing embedded base64 JetBrains Mono font');
    if (!content.includes('prefers-reduced-motion')) errors.push('Missing prefers-reduced-motion rule');

    if (errors.length > 0) {
      failed++;
      console.error(`FAIL ${file}: ${errors.join('; ')}`);
    } else {
      console.log(`OK   ${file} (${(Buffer.byteLength(content) / 1024).toFixed(1)} KB)`);
    }
  }

  if (failed > 0) {
    process.exit(1);
  }
  console.log(`\nValidated ${files.length} SVG cards with 0 errors.`);
}

main();
