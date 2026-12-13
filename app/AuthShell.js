import Link from 'next/link';

export default function AuthShell({ children, wide = false, hideBrand = false }) {
  return (
    <>
      {!hideBrand && <div className="auth-top">
        <Link className="logo" href="/">Tren<b>!</b>uj</Link>
      </div>}
      <main className={`auth-wrap${wide ? " auth-wrap-wide" : ""}${hideBrand ? " auth-wrap-no-brand" : ""}`}>
        <div className={`auth-card${wide ? " auth-card-wide" : ""}`}>{children}</div>
      </main>
    </>
  );
}
