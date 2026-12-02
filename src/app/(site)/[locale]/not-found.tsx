import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="section center">
      <div className="container narrow">
        <h1>404</h1>
        <p className="muted">This page does not exist. · هاي الصفحة مش موجودة.</p>
        <Link className="btn" href="/en">
          bemyn
        </Link>
      </div>
    </section>
  );
}
