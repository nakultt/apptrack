import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStats } from '../api/applications';
import { parseError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import { STATUSES, STATUS_LABELS, formatDate, isOverdue } from '../utils/format';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getStats().then(setStats).catch((err) => setError(parseError(err).message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!stats) return <Spinner />;

  const max = Math.max(1, ...Object.values(stats.byStatus));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hi, {user.isGuest ? 'there' : user.name.split(' ')[0]}</h1>
          <p className="muted">Here’s where your job search stands.</p>
        </div>
        <Link to="/applications/new" className="btn btn-primary">+ Add application</Link>
      </div>

      {stats.total === 0 ? (
        <div className="card empty">
          <h2>No applications yet</h2>
          <p className="muted">Add the first role you’re interested in to start tracking.</p>
          <Link to="/applications/new" className="btn btn-primary">Add application</Link>
        </div>
      ) : (
        <>
          <section className="stat-grid">
            <div className="card stat"><span className="stat-label">Total</span><span className="stat-value">{stats.total}</span></div>
            <div className="card stat"><span className="stat-label">Interviews</span><span className="stat-value">{stats.byStatus.interview}</span></div>
            <div className="card stat stat-accent"><span className="stat-label">Offers</span><span className="stat-value">{stats.byStatus.offer}</span></div>
            <div className="card stat">
              <span className="stat-label">Response rate</span>
              <span className="stat-value">{stats.responseRate}%</span>
              <span className="stat-hint">of submitted applications got a reply</span>
            </div>
          </section>

          <section className="dash-grid">
            <div className="card">
              <h2>Pipeline</h2>
              <ul className="pipeline">
                {STATUSES.map((s) => (
                  <li key={s}>
                    <Link to={`/applications?status=${s}`} className="pipeline-label">{STATUS_LABELS[s]}</Link>
                    <div className="bar"><div className={`bar-fill fill-${s}`} style={{ width: `${(stats.byStatus[s] / max) * 100}%` }} /></div>
                    <span className="pipeline-count">{stats.byStatus[s]}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h2>Follow-ups due this week</h2>
              {stats.upcomingFollowUps.length === 0 ? (
                <p className="muted">Nothing due. Set a follow-up date on an application to see it here.</p>
              ) : (
                <ul className="followups">
                  {stats.upcomingFollowUps.map((a) => (
                    <li key={a._id}>
                      <Link to={`/applications/${a._id}/edit`}>
                        <strong>{a.company}</strong> <span className="muted">· {a.role}</span>
                      </Link>
                      <span className={isOverdue(a.followUpOn) ? 'overdue' : 'muted'}>
                        {isOverdue(a.followUpOn) ? 'Overdue · ' : ''}{formatDate(a.followUpOn)}
                      </span>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
