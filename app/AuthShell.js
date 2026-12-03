import Link from 'next/link';

export default function AuthShell({ children }) {
  return (
    <>
      <div className="auth-top">
        <Link className="logo" href="/">Tren<b>!</b>uj</Link>
      </div>
      <main className="auth-wrap">
        <div className="auth-card">{children}</div>
      </main>
    </>
  );
}
