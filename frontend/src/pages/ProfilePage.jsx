import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const ProfilePage = () => {
  const { user, updateProfile, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [profileForm, setProfileForm] = useState({ email: "" });
  const [passwordForm, setPasswordForm] = useState({ 
    currentPassword: "", 
    newPassword: "", 
    confirmPassword: "" 
  });
  const [status, setStatus] = useState({ type: "", message: "" });
  const [loading, setLoading] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [stats, setStats] = useState({ jobs: 0, candidates: 0, cvUsed: 0, cvAllowance: 50 });
  const [statsLoading, setStatsLoading] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState("");
  const [forgotPasswordSent, setForgotPasswordSent] = useState(false);
  const [forgotPasswordLoading, setForgotPasswordLoading] = useState(false);

  const fetchStats = useCallback(async (showLoading = false) => {
    if (showLoading) setStatsLoading(true);
    try {
      // Add timestamp to bust cache
      const timestamp = Date.now();
      const [jobsRes, profileRes, usageRes] = await Promise.all([
        api.get(`/jobs?_t=${timestamp}`),
        api.get(`/auth/me?_t=${timestamp}`),
        api.get(`/candidates/usage/me?_t=${timestamp}`)
      ]);
      const jobs = jobsRes.data || [];
      const totalCandidates = jobs.reduce((acc, job) => acc + (job.candidate_count || 0), 0);
      setStats({
        jobs: jobs.length,
        candidates: totalCandidates,
        cvUsed: usageRes.data.cv_used || 0,
        cvAllowance: usageRes.data.cv_limit || profileRes.data.cv_allowance || 50
      });
    } catch (err) {
      console.error("Failed to fetch stats", err);
    } finally {
      if (showLoading) setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.email) {
      setProfileForm({ email: user.email });
      setEmailVerified(user.email_verified || false);
    }
    fetchStats();
  }, [user, fetchStats]);

  // Refetch stats when switching to Usage tab
  useEffect(() => {
    if (activeTab === "usage") {
      fetchStats(true);
    }
  }, [activeTab, fetchStats]);

  // Auto-refresh stats every 30 seconds when on usage tab
  useEffect(() => {
    if (activeTab !== "usage") return;
    
    const interval = setInterval(() => {
      fetchStats(false);
    }, 30000);

    return () => clearInterval(interval);
  }, [activeTab, fetchStats]);

  const showStatus = (type, message) => {
    setStatus({ type, message });
    setTimeout(() => setStatus({ type: "", message: "" }), 4000);
  };

  const handleResendVerification = async () => {
    setResendingEmail(true);
    try {
      await api.post("/auth/resend-verification");
      showStatus("success", "Verification email sent! Check your inbox.");
    } catch (err) {
      showStatus("error", err.response?.data?.detail || "Failed to send verification email");
    } finally {
      setResendingEmail(false);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfile({ email: profileForm.email });
      showStatus("success", "Profile updated successfully");
    } catch (err) {
      showStatus("error", err.response?.data?.detail || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showStatus("error", "New passwords do not match");
      return;
    }
    
    if (passwordForm.newPassword.length < 8) {
      showStatus("error", "Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    try {
      await updateProfile({ password: passwordForm.newPassword });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      showStatus("success", "Password changed successfully");
    } catch (err) {
      showStatus("error", err.response?.data?.detail || "Failed to change password");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotPasswordEmail) {
      showStatus("error", "Please enter your email address");
      return;
    }
    setForgotPasswordLoading(true);
    try {
      const formData = new FormData();
      formData.append("email", forgotPasswordEmail);
      await api.post("/auth/forgot-password", formData);
      setForgotPasswordSent(true);
      showStatus("success", "Password reset link sent to your email");
    } catch (err) {
      showStatus("error", err.response?.data?.detail || "Failed to send reset email");
    } finally {
      setForgotPasswordLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      return;
    }
    if (!window.confirm("All your jobs, candidates, and data will be permanently deleted. Continue?")) {
      return;
    }
    
    try {
      await api.delete("/auth/me");
      logout();
    } catch (err) {
      showStatus("error", "Failed to delete account");
    }
  };

  const getInitials = (email) => {
    return email ? email.substring(0, 2).toUpperCase() : "U";
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  };

  return (
    <div className="profile-page">
      <div className="profile-container">
        {/* Sidebar */}
        <aside className="profile-sidebar">
          <div className="profile-avatar-section">
            <div className="profile-avatar">
              {getInitials(user?.email)}
            </div>
            <h2 className="profile-name">{user?.email?.split("@")[0] || "User"}</h2>
            <p className="profile-email">{user?.email}</p>
            <span className={`profile-badge ${user?.plan || "free"}`}>
              {user?.plan?.charAt(0).toUpperCase() + user?.plan?.slice(1) || "Free"} Plan
            </span>
          </div>

          <nav className="profile-nav">
            <button 
              className={`profile-nav-item ${activeTab === "profile" ? "active" : ""}`}
              onClick={() => setActiveTab("profile")}
            >
              <svg viewBox="0 0 24 24" fill="none" className="nav-icon">
                <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
              </svg>
              Profile Information
            </button>
            <button 
              className={`profile-nav-item ${activeTab === "security" ? "active" : ""}`}
              onClick={() => setActiveTab("security")}
            >
              <svg viewBox="0 0 24 24" fill="none" className="nav-icon">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" stroke="currentColor" strokeWidth="2"/>
                <path d="M7 11V7C7 5.67392 7.52678 4.40215 8.46447 3.46447C9.40215 2.52678 10.6739 2 12 2C13.3261 2 14.5979 2.52678 15.5355 3.46447C16.4732 4.40215 17 5.67392 17 7V11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Security
            </button>
            <button 
              className={`profile-nav-item ${activeTab === "usage" ? "active" : ""}`}
              onClick={() => setActiveTab("usage")}
            >
              <svg viewBox="0 0 24 24" fill="none" className="nav-icon">
                <path d="M18 20V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 20V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M6 20V14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Usage & Stats
            </button>
            <button 
              className={`profile-nav-item ${activeTab === "danger" ? "active" : ""}`}
              onClick={() => setActiveTab("danger")}
            >
              <svg viewBox="0 0 24 24" fill="none" className="nav-icon">
                <path d="M12 9V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="17" r="1" fill="currentColor"/>
                <path d="M10.29 3.86L1.82 18C1.64 18.3 1.55 18.64 1.55 19C1.55 19.36 1.64 19.7 1.82 20C2 20.3 2.26 20.56 2.56 20.74C2.86 20.92 3.21 21.01 3.56 21.01H20.44C20.79 21.01 21.14 20.92 21.44 20.74C21.74 20.56 22 20.3 22.18 20C22.36 19.7 22.45 19.36 22.45 19C22.45 18.64 22.36 18.3 22.18 18L13.71 3.86C13.53 3.56 13.27 3.32 12.97 3.15C12.67 2.98 12.34 2.89 12 2.89C11.66 2.89 11.33 2.98 11.03 3.15C10.73 3.32 10.47 3.56 10.29 3.86Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Danger Zone
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="profile-main">
          {status.message && (
            <div className={`profile-alert ${status.type}`}>
              {status.type === "success" ? (
                <svg viewBox="0 0 24 24" fill="none" className="alert-icon">
                  <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" className="alert-icon">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                  <path d="M15 9L9 15M9 9L15 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              )}
              {status.message}
            </div>
          )}

          {/* Profile Tab */}
          {activeTab === "profile" && (
            <div className="profile-section">
              <div className="section-header">
                <h2>Profile Information</h2>
                <p>Update your account details and email address</p>
              </div>

              {/* Email Verification Status */}
              <div className={`email-verification-banner ${emailVerified ? "verified" : "unverified"}`}>
                <div className="verification-content">
                  <div className="verification-icon">
                    {emailVerified ? (
                      <svg viewBox="0 0 24 24" fill="none">
                        <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                        <path d="M12 8V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                        <circle cx="12" cy="16" r="1" fill="currentColor"/>
                      </svg>
                    )}
                  </div>
                  <div className="verification-text">
                    <h4>{emailVerified ? "Email Verified" : "Email Not Verified"}</h4>
                    <p>
                      {emailVerified 
                        ? "Your email address has been verified." 
                        : "Please verify your email address to access all features."}
                    </p>
                  </div>
                </div>
                {!emailVerified && (
                  <button 
                    type="button" 
                    className="btn btn-verify" 
                    onClick={handleResendVerification}
                    disabled={resendingEmail}
                  >
                    {resendingEmail ? "Sending..." : "Resend Verification Email"}
                  </button>
                )}
              </div>
              
              <form onSubmit={handleProfileUpdate} className="profile-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Email Address</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      required
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>Account Type</label>
                    <input
                      type="text"
                      value={user?.role === "admin" ? "Administrator" : "Standard User"}
                      disabled
                      className="input-disabled"
                    />
                  </div>
                  <div className="form-group">
                    <label>Member Since</label>
                    <input
                      type="text"
                      value={formatDate(user?.created_at)}
                      disabled
                      className="input-disabled"
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn-solid" disabled={loading}>
                    {loading ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Security Tab */}
          {activeTab === "security" && (
            <div className="profile-section">
              <div className="section-header">
                <h2>Security Settings</h2>
                <p>Manage your password and security preferences</p>
              </div>

              {/* Change Password Section */}
              <div className="security-card">
                <div className="security-card-header">
                  <div className="security-card-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                  </div>
                  <div>
                    <h3>Change Password</h3>
                    <p>Update your password to keep your account secure</p>
                  </div>
                </div>

                <form onSubmit={handlePasswordChange} className="profile-form">
                  <div className="form-group">
                    <label>Current Password</label>
                    <input
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                      placeholder="Enter current password"
                    />
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>New Password</label>
                      <input
                        type="password"
                        value={passwordForm.newPassword}
                        onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                        placeholder="Enter new password"
                        required
                      />
                      <span className="form-hint">Minimum 8 characters</span>
                    </div>
                    <div className="form-group">
                      <label>Confirm New Password</label>
                      <input
                        type="password"
                        value={passwordForm.confirmPassword}
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                        placeholder="Confirm new password"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="btn btn-solid" disabled={loading}>
                      {loading ? "Updating..." : "Change Password"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Forgot Password Section */}
              <div className="security-card">
                <div className="security-card-header">
                  <div className="security-card-icon warning">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"/>
                      <path d="M12 16v-4"/>
                      <path d="M12 8h.01"/>
                    </svg>
                  </div>
                  <div>
                    <h3>Forgot Your Password?</h3>
                    <p>Reset your password via email if you've forgotten it</p>
                  </div>
                </div>

                {!showForgotPassword ? (
                  <button 
                    className="btn btn-outline"
                    onClick={() => {
                      setShowForgotPassword(true);
                      setForgotPasswordEmail(user?.email || "");
                      setForgotPasswordSent(false);
                    }}
                  >
                    Send Reset Link
                  </button>
                ) : forgotPasswordSent ? (
                  <div className="forgot-password-success">
                    <div className="success-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                        <polyline points="22 4 12 14.01 9 11.01"/>
                      </svg>
                    </div>
                    <h4>Check Your Email</h4>
                    <p>We've sent a password reset link to <strong>{forgotPasswordEmail}</strong></p>
                    <p className="hint">Didn't receive it? Check your spam folder or try again.</p>
                    <button 
                      className="btn btn-outline"
                      onClick={() => {
                        setForgotPasswordSent(false);
                      }}
                    >
                      Send Again
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleForgotPassword} className="forgot-password-form">
                    <div className="form-group">
                      <label>Email Address</label>
                      <input
                        type="email"
                        value={forgotPasswordEmail}
                        onChange={(e) => setForgotPasswordEmail(e.target.value)}
                        placeholder="Enter your email"
                        required
                      />
                    </div>
                    <div className="form-actions-inline">
                      <button type="submit" className="btn btn-solid" disabled={forgotPasswordLoading}>
                        {forgotPasswordLoading ? "Sending..." : "Send Reset Link"}
                      </button>
                      <button 
                        type="button" 
                        className="btn btn-outline"
                        onClick={() => setShowForgotPassword(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Security Tips */}
              <div className="security-card tips">
                <div className="security-card-header">
                  <div className="security-card-icon success">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    </svg>
                  </div>
                  <div>
                    <h3>Security Tips</h3>
                    <p>Keep your account safe with these best practices</p>
                  </div>
                </div>
                <ul className="security-tips-list">
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Use a strong, unique password with letters, numbers, and symbols
                  </li>
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Never share your password with anyone
                  </li>
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Log out when using shared or public devices
                  </li>
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Regularly check your account activity for suspicious access
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Usage Tab */}
          {activeTab === "usage" && (
            <div className="profile-section">
              <div className="section-header">
                <div className="section-header-row">
                  <div>
                    <h2>Usage & Statistics</h2>
                    <p>Track your account usage and limits</p>
                  </div>
                  <button 
                    className={`btn btn-outline btn-sm refresh-btn ${statsLoading ? 'loading' : ''}`}
                    onClick={() => fetchStats(true)}
                    disabled={statsLoading}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={statsLoading ? 'spin' : ''}>
                      <path d="M23 4v6h-6"/>
                      <path d="M1 20v-6h6"/>
                      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
                    </svg>
                    {statsLoading ? 'Refreshing...' : 'Refresh'}
                  </button>
                </div>
              </div>

              <div className={`stats-cards ${statsLoading ? 'loading' : ''}`}>
                <div className="stat-card">
                  <div className="stat-card-icon jobs">
                    <svg viewBox="0 0 24 24" fill="none">
                      <rect x="2" y="7" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="2"/>
                      <path d="M16 7V5C16 3.89543 15.1046 3 14 3H10C8.89543 3 8 3.89543 8 5V7" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                  <div className="stat-card-content">
                    <span className="stat-card-value">{stats.jobs}</span>
                    <span className="stat-card-label">Active Jobs</span>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-card-icon candidates">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                      <path d="M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M16 3.13C16.8604 3.35031 17.623 3.85071 18.1676 4.55232C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89318 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <div className="stat-card-content">
                    <span className="stat-card-value">{stats.candidates}</span>
                    <span className="stat-card-label">Total Candidates</span>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-card-icon usage">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M14 2V8H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <div className="stat-card-content">
                    <span className="stat-card-value">{stats.cvUsed} / {stats.cvAllowance}</span>
                    <span className="stat-card-label">CVs Used</span>
                  </div>
                </div>
              </div>

              <div className="usage-progress-section">
                <h3>CV Upload Allowance</h3>
                <div className="usage-progress">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill"
                      style={{ width: `${Math.min((stats.cvUsed / stats.cvAllowance) * 100, 100)}%` }}
                    ></div>
                  </div>
                  <div className="progress-labels">
                    <span>{stats.cvUsed} used</span>
                    <span>{stats.cvAllowance - stats.cvUsed} remaining</span>
                  </div>
                </div>
                {stats.cvUsed >= stats.cvAllowance && (
                  <p className="usage-warning">
                    You've reached your CV upload limit. 
                    <a href="/subscription"> Upgrade your plan</a> for more uploads.
                  </p>
                )}
              </div>

              <div className="plan-info">
                <div className="plan-info-header">
                  <h3>Current Plan: {user?.plan?.charAt(0).toUpperCase() + user?.plan?.slice(1) || "Free"}</h3>
                  <a href="/subscription" className="btn btn-outline btn-sm">Upgrade Plan</a>
                </div>
                <ul className="plan-features">
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" className="check-icon">
                      <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    {stats.cvAllowance} CV uploads per month
                  </li>
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" className="check-icon">
                      <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    AI-powered skill matching
                  </li>
                  <li>
                    <svg viewBox="0 0 24 24" fill="none" className="check-icon">
                      <path d="M20 6L9 17L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    CSV export capabilities
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Danger Zone Tab */}
          {activeTab === "danger" && (
            <div className="profile-section">
              <div className="section-header danger">
                <h2>Danger Zone</h2>
                <p>Irreversible and destructive actions</p>
              </div>

              <div className="danger-card">
                <div className="danger-card-content">
                  <h3>Delete Account</h3>
                  <p>
                    Once you delete your account, there is no going back. All your jobs, 
                    candidates, and data will be permanently removed. Please be certain.
                  </p>
                </div>
                <button className="btn btn-danger" onClick={handleDeleteAccount}>
                  Delete Account
                </button>
              </div>

            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ProfilePage;
