import fs from 'node:fs';
import path from 'node:path';
import HomeSessionNav from './HomeSessionNav';
import LaunchCountdown from './LaunchCountdown';
import IntroVideo from './IntroVideo';

// Strona sprzedażowa: treść z własnego pliku (zaufana, nie pochodzi od użytkowników).
export default function Home() {
  const html = fs.readFileSync(path.join(process.cwd(), 'content', 'landing.html'), 'utf8');
  return <><div dangerouslySetInnerHTML={{ __html: html }} /><HomeSessionNav /><LaunchCountdown /><IntroVideo /></>;
}
