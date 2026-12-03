import Link from 'next/link';

export default function AuthShell({ children, wide = false }) {
  return (
    <>
      <div className="auth-top">
        <Link className="logo" href="/">Tren<b>!</b>uj</Link>
      </div>
      <main className={wide ? "auth-wrap auth-wrap-wide" : "auth-wrap"}>
        <div className="auth-card">{children}</div>
      </main>
    </>
  );
}
