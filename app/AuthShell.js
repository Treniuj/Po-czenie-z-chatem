import Link from 'next/link';

export default function AuthShell({ children, wide = false }) {
  return (
    <>
      <div className="auth-top">
        <Link className="logo" href="/">Tren<b>!</b>uj</Link>
      </div>
      <main className={`auth-wrap${wide ? " auth-wrap-wide" : ""}`}>
        <div className={`auth-card${wide ? " auth-card-wide" : ""}`}>{children}</div>
      </main>
    </>
  );
}
