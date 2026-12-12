import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  // A guest has no password, so logging out loses access to their data for good: ask first.
  const onLogout = () => {
    if (user.isGuest && !window.confirm('You are using a guest account. If you log out, your applications will be lost. Log out anyway?')) return;
    logout();
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand"><span className="brand-mark">A</span>AppTrack</span>
          <nav>
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/applications">Applications</NavLink>
          </nav>
          <div className="user">
            {user.isGuest ? <span className="guest-pill">Guest mode</span> : <span className="user-name">{user.name}</span>}
            <button className="btn btn-ghost" onClick={onLogout}>Log out</button>
          </div>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
