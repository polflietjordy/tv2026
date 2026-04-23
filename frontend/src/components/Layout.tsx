import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";

export default function Layout() {
  const { logout } = useAuth();
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-dot" />
          <span>Mijn TV</span>
        </div>
        <nav className="tabs">
          <NavLink to="/live" className={({ isActive }) => (isActive ? "tab active" : "tab")}>
            Live TV
          </NavLink>
          <NavLink to="/movies" className={({ isActive }) => (isActive ? "tab active" : "tab")}>
            Films
          </NavLink>
          <NavLink to="/series" className={({ isActive }) => (isActive ? "tab active" : "tab")}>
            Series
          </NavLink>
        </nav>
        <button className="logout" onClick={logout}>
          Uitloggen
        </button>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
