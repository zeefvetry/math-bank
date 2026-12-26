import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'apps/web/public');

const lightSvg = await readFile(path.join(publicDir, 'icon-light.svg'));
const darkSvg = await readFile(path.join(publicDir, 'icon-dark.svg'));

await sharp(lightSvg).resize(192, 192).png().toFile(path.join(publicDir, 'icon-192.png'));
await sharp(lightSvg).resize(512, 512).png().toFile(path.join(publicDir, 'icon-512.png'));
await sharp(lightSvg).resize(180, 180).png().toFile(path.join(publicDir, 'apple-touch-icon.png'));
await sharp(darkSvg).resize(512, 512).png().toFile(path.join(publicDir, 'icon-dark-512.png'));

// ICO 容器直接内嵌 PNG 数据（Vista+ 与主流浏览器均支持）
const sizes = [16, 32, 48];
const pngs = await Promise.all(
  sizes.map((size) => sharp(lightSvg).resize(size, size).png().toBuffer()),
);
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(pngs.length, 4);
let offset = 6 + 16 * pngs.length;
pngs.forEach((png, i) => {
  const pos = 6 + i * 16;
  header.writeUInt8(sizes[i], pos);
  header.writeUInt8(sizes[i], pos + 1);
  header.writeUInt8(0, pos + 2);
  header.writeUInt8(0, pos + 3);
  header.writeUInt16LE(1, pos + 4);
  header.writeUInt16LE(32, pos + 6);
  header.writeUInt32LE(png.length, pos + 8);
  header.writeUInt32LE(offset, pos + 12);
  offset += png.length;
});
await writeFile(path.join(publicDir, 'favicon.ico'), Buffer.concat([header, ...pngs]));

console.log('Icons generated: icon-192.png, icon-512.png, icon-dark-512.png, apple-touch-icon.png, favicon.ico');
