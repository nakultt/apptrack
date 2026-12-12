import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="card empty">
      <h2>Page not found</h2>
      <Link to="/" className="btn btn-primary">Go to dashboard</Link>
    </div>
  );
}
