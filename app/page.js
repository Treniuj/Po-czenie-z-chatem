import fs from 'node:fs';
import path from 'node:path';

// Strona sprzedażowa: treść z własnego pliku (zaufana, nie pochodzi od użytkowników).
export default function Home() {
  const html = fs.readFileSync(path.join(process.cwd(), 'content', 'landing.html'), 'utf8');
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
