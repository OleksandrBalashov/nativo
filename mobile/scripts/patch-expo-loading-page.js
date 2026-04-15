const fs = require('fs');
const path = require('path');

const loadingPagePath = path.join(
  __dirname,
  '..',
  'node_modules',
  '@expo',
  'cli',
  'static',
  'loading-page',
  'index.html'
);

const marker = '/* nativo-force-expo-go */';

if (!fs.existsSync(loadingPagePath)) {
  console.log('[patch-expo-loading-page] skipped: file not found');
  process.exit(0);
}

const source = fs.readFileSync(loadingPagePath, 'utf8');

if (source.includes(marker)) {
  console.log('[patch-expo-loading-page] already patched');
  process.exit(0);
}

const anchor = '  </script>';
const snippet = [
  `  ${marker}`,
  '  const forceExpoGo = findGetParameter("forceExpoGo");',
  '  if (forceExpoGo !== "0") {',
  '    setTimeout(() => {',
  '      tryToDetectDeepLinkFailure(true);',
  '      window.location.assign(goLink.href);',
  '    }, 60);',
  '  }',
  ''
].join('\n');

if (!source.includes(anchor)) {
  console.log('[patch-expo-loading-page] skipped: anchor not found');
  process.exit(0);
}

const patched = source.replace(anchor, `${snippet}\n${anchor}`);
fs.writeFileSync(loadingPagePath, patched, 'utf8');
console.log('[patch-expo-loading-page] patched successfully');
