import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { loggedIn, user, logout } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  
  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  
  // Hide navbar on auth pages
  const hideNavbar = ["/login", "/register"].includes(location.pathname);
  
  if (hideNavbar) return null;

  return (
    <header className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <Link to="/" className="logo-link">
        <div className="logo">
          <svg viewBox="0 0 24 24" fill="none" className="logo-icon">
            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>TalentLens</span>
        </div>
      </Link>
      <nav className="nav-links">
        {loggedIn && (
          <>
            <Link className={`nav-link ${location.pathname === "/dashboard" ? "active" : ""}`} to="/dashboard">
              Dashboard
            </Link>
            <Link className={`nav-link ${location.pathname === "/subscription" ? "active" : ""}`} to="/subscription">
              Plans
            </Link>
            <Link className={`nav-link ${location.pathname === "/profile" ? "active" : ""}`} to="/profile">
              Profile
            </Link>
            {user?.role === "admin" && (
              <Link className={`nav-link ${location.pathname === "/admin" ? "active" : ""}`} to="/admin">
                Admin
              </Link>
            )}
            <button className="btn btn-outline btn-sm" onClick={logout}>
              Logout
            </button>
          </>
        )}
        {!loggedIn && (
          <>
            <Link className="nav-link" to="/subscription">
              Pricing
            </Link>
            <Link className="btn btn-outline btn-sm" to="/login">
              Sign in
            </Link>
            <Link className="btn btn-solid btn-sm" to="/register">
              Get started
            </Link>
          </>
        )}
      </nav>
    </header>
  );
};

export default Navbar;
