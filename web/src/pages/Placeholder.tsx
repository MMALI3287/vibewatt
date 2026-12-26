import { Link, useLocation } from "react-router";

export function Placeholder({ title }: { title: string }) {
  const location = useLocation();
  return (
    <section className="state">
      <h1>{title}</h1>
      <p>There is no page at {location.pathname}. Check the address, or go back to a page you know.</p>
      {/* Same-origin only: the current search is kept, and nothing redirects to a URL from the path. */}
      <p><Link to={{ pathname: "/", search: location.search }}>Go to Overview</Link> (your filters are kept).</p>
    </section>
  );
}
