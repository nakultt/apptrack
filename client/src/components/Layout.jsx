import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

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
            <span className="user-name">{user.name}</span>
            <button className="btn btn-ghost" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
