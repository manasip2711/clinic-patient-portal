import { Link, NavLink, Outlet } from 'react-router-dom';
import { CalendarDays, LogOut, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Add new admin pages here and in App.jsx
const NAV = [
  { to: '/admin/appointments', label: 'Appointments', icon: CalendarDays },
];

const AdminLayout = () => {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-surface md:flex-row">
      <aside className="flex shrink-0 flex-col gap-6 bg-navy-800 p-5 text-white md:w-64">
        <Link to="/admin" className="flex items-center gap-3">
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-full bg-white object-cover" />
          <span className="flex flex-col leading-tight">
            <span className="font-bold">Demo Chiropractic</span>
            <span className="text-xs uppercase tracking-[1.5px] text-[#C3CEDF]">Staff portal</span>
          </span>
        </Link>

        <nav aria-label="Admin" className="flex flex-row gap-1 md:flex-col">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3.5 py-3 text-[15px] ${isActive ? 'bg-navy-700 font-semibold' : 'text-[#C3CEDF] hover:bg-navy-700'}`}>
              <Icon size={18} aria-hidden />{item.label}
            </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2 border-t border-[#2A4570] pt-4 text-sm">
          <span className="text-[#C3CEDF]">{user?.firstName} {user?.lastName} · {user?.role}</span>
          <Link to="/" className="flex items-center gap-2 py-1.5 hover:underline"><ExternalLink size={16} aria-hidden />View website</Link>
          <button type="button" onClick={logout} className="flex items-center gap-2 py-1.5 text-left hover:underline">
            <LogOut size={16} aria-hidden />Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 md:p-10">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
