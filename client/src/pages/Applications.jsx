import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { deleteApplication, listApplications, updateApplication } from '../api/applications';
import { parseError } from '../api/client';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import { STATUSES, STATUS_LABELS, formatDate, isOverdue } from '../utils/format';

const PAGE_SIZE = 10;

export default function Applications() {
  // Filters live in the URL so they survive refresh and can be linked to (e.g. from the dashboard).
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;
  const search = params.get('search') || '';

  const [searchInput, setSearchInput] = useState(search);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const updateParams = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page'); // new filter → back to page 1
    setParams(next);
  };

  // Debounce the search box so we don't send a request on every keystroke.
  useEffect(() => {
    if (searchInput === search) return undefined;
    const t = setTimeout(() => updateParams({ search: searchInput.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false; // ignore responses from requests that a newer one replaced
    listApplications({ status: status || undefined, search: search || undefined, sort, page, limit: PAGE_SIZE })
      .then((data) => { if (!cancelled) { setResult(data); setError(''); } })
      .catch((err) => { if (!cancelled) setError(parseError(err).message); });
    return () => { cancelled = true; };
  }, [status, search, sort, page, reload]);

  const onStatusChange = async (app, newStatus) => {
    try {
      await updateApplication(app._id, { status: newStatus });
      setReload((n) => n + 1);
    } catch (err) {
      setError(parseError(err).message);
    }
  };

  const onDelete = async (app) => {
    if (!window.confirm(`Delete your application to ${app.company}?`)) return;
    try {
      await deleteApplication(app._id);
      // If we just removed the last item on this page, step back a page.
      if (result.data.length === 1 && page > 1) updateParams({ page: String(page - 1) });
      else setReload((n) => n + 1);
    } catch (err) {
      setError(parseError(err).message);
    }
  };

  const filtered = Boolean(status || search);

  return (
    <>
      <div className="page-head">
        <h1>Applications</h1>
        <Link to="/applications/new" className="btn btn-primary">+ Add application</Link>
      </div>

      <div className="toolbar card">
        <input
          type="search" placeholder="Search company, role or location…" aria-label="Search"
          value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
        />
        <select aria-label="Filter by status" value={status} onChange={(e) => updateParams({ status: e.target.value })}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => updateParams({ sort: e.target.value })}>
          <option value="newest">Recently updated</option>
          <option value="oldest">Least recently updated</option>
          <option value="company">Company A–Z</option>
          <option value="followUp">Follow-up date</option>
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {!result ? <Spinner /> : result.data.length === 0 ? (
        <div className="card empty">
          {filtered ? (
            <>
              <h2>No matches</h2>
              <p className="muted">Try a different search or status.</p>
              <button className="btn" onClick={() => { setSearchInput(''); setParams({}); }}>Clear filters</button>
            </>
          ) : (
            <>
              <h2>No applications yet</h2>
              <Link to="/applications/new" className="btn btn-primary">Add your first one</Link>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company / Role</th>
                  <th>Status</th>
                  <th>Applied</th>
                  <th>Follow-up</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {result.data.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <div className="cell-title">
                        {a.jobUrl ? <a href={a.jobUrl} target="_blank" rel="noreferrer">{a.company}</a> : a.company}
                      </div>
                      <div className="muted small">{a.role}{a.location ? ` · ${a.location}` : ''}</div>
                    </td>
                    <td>
                      <div className="status-cell">
                        <StatusBadge status={a.status} />
                        <select
                          className="status-select" aria-label={`Change status for ${a.company}`}
                          value={a.status} onChange={(e) => onStatusChange(a, e.target.value)}
                        >
                          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                        </select>
                      </div>
                    </td>
                    <td data-label="Applied">{formatDate(a.appliedOn)}</td>
                    <td data-label="Follow-up" className={isOverdue(a.followUpOn) && !['offer', 'rejected'].includes(a.status) ? 'overdue' : ''}>
                      {formatDate(a.followUpOn)}
                    </td>
                    <td className="actions">
                      <Link to={`/applications/${a._id}/edit`} className="btn btn-small">Edit</Link>
                      <button className="btn btn-small btn-danger" onClick={() => onDelete(a)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.pagination.pages > 1 && (
            <div className="pagination">
              <button className="btn" disabled={page <= 1} onClick={() => updateParams({ page: String(page - 1) })}>← Prev</button>
              <span>Page {page} of {result.pagination.pages} · {result.pagination.total} total</span>
              <button className="btn" disabled={page >= result.pagination.pages} onClick={() => updateParams({ page: String(page + 1) })}>Next →</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
