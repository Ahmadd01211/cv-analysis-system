import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="feature-icon">
        <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="currentColor" strokeWidth="2"/>
      </svg>
    ),
    title: "AI-Powered Matching",
    description: "Hybrid keyword + semantic intelligence ranks candidates based on true skill relevance, not just keyword matches."
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="feature-icon">
        <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    title: "Bulk Processing",
    description: "Upload individual CVs or entire ZIP archives. Process hundreds of candidates in seconds with our scalable infrastructure."
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="feature-icon">
        <path d="M16 4H18C19.1046 4 20 4.89543 20 6V20C20 21.1046 19.1046 22 18 22H6C4.89543 22 4 21.1046 4 20V6C4 4.89543 4.89543 4 6 4H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M15 2H9C8.44772 2 8 2.44772 8 3V5C8 5.55228 8.44772 6 9 6H15C15.5523 6 16 5.55228 16 5V3C16 2.44772 15.5523 2 15 2Z" stroke="currentColor" strokeWidth="2"/>
        <path d="M9 12H15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M9 16H12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
    title: "Smart Reports",
    description: "Export detailed analytics to CSV. Get insights on skill gaps, candidate rankings, and hiring recommendations."
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="feature-icon">
        <path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M9 11C11.2091 11 13 9.20914 13 7C13 4.79086 11.2091 3 9 3C6.79086 3 5 4.79086 5 7C5 9.20914 6.79086 11 9 11Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M16 3.13C16.8604 3.35031 17.623 3.85071 18.1676 4.55232C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89318 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    title: "Team Collaboration",
    description: "Invite team members, share job postings, and collaborate on candidate evaluations with role-based access controls."
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="feature-icon">
        <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" strokeWidth="2"/>
        <path d="M12 6V12L16 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
    title: "Real-time Analysis",
    description: "Get instant results as CVs are uploaded. Our ML models process documents in real-time for immediate insights."
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="feature-icon">
        <path d="M12 22S20 18 20 12V5L12 2L4 5V12C4 18 12 22 12 22Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    title: "Enterprise Security",
    description: "SOC 2 compliant infrastructure with end-to-end encryption. Your candidate data is always protected."
  }
];

const stats = [
  { value: "500+", label: "Companies" },
  { value: "1M+", label: "CVs Analyzed" },
  { value: "85%", label: "Time Saved" },
  { value: "99.9%", label: "Uptime" }
];

const testimonials = [
  {
    quote: "TalentLens reduced our screening time by 80%. We now focus on interviewing, not filtering.",
    author: "Sarah Chen",
    role: "Head of Talent, TechCorp",
    avatar: "SC"
  },
  {
    quote: "The semantic matching is incredible. It finds candidates we would have missed with keyword search.",
    author: "Michael Roberts",
    role: "HR Director, StartupXYZ",
    avatar: "MR"
  },
  {
    quote: "Finally, a recruitment tool that understands context. Game changer for technical hiring.",
    author: "Emily Johnson",
    role: "CTO, InnovateCo",
    avatar: "EJ"
  }
];

const LandingPage = () => {
  const { loggedIn } = useAuth();

  return (
    <main className="landing-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-badge">
            <span className="badge-dot"></span>
            Trusted by 500+ recruiting teams
          </div>
          <h1 className="hero-title">
            Hire the right talent with
            <span className="gradient-text"> AI-powered CV analysis</span>
          </h1>
          <p className="hero-subtitle">
            TalentLens uses advanced semantic matching to analyze CVs, identify skill gaps, 
            and rank candidates based on true job fit. Stop screening manually — start hiring smarter.
          </p>
          <div className="hero-cta">
            {loggedIn ? (
              <Link to="/dashboard" className="btn btn-solid btn-lg">
                Go to Dashboard
                <svg viewBox="0 0 24 24" fill="none" className="btn-icon">
                  <path d="M5 12H19M19 12L12 5M19 12L12 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-solid btn-lg">
                  Start free trial
                  <svg viewBox="0 0 24 24" fill="none" className="btn-icon">
                    <path d="M5 12H19M19 12L12 5M19 12L12 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </Link>
                <Link to="/login" className="btn btn-outline btn-lg">
                  Sign in
                </Link>
              </>
            )}
          </div>
          <p className="hero-note">Free 14-day trial • No credit card required • Cancel anytime</p>
        </div>
        <div className="hero-visual">
          <div className="dashboard-preview">
            <div className="preview-header">
              <div className="preview-dots">
                <span></span><span></span><span></span>
              </div>
              <span className="preview-title">TalentLens Dashboard</span>
            </div>
            <div className="preview-content">
              <div className="preview-sidebar">
                <div className="preview-menu-item active"></div>
                <div className="preview-menu-item"></div>
                <div className="preview-menu-item"></div>
              </div>
              <div className="preview-main">
                <div className="preview-card"></div>
                <div className="preview-card"></div>
                <div className="preview-table">
                  <div className="preview-row"></div>
                  <div className="preview-row"></div>
                  <div className="preview-row"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="stats-section">
        <div className="stats-grid">
          {stats.map((stat) => (
            <div className="stat-item" key={stat.label}>
              <span className="stat-value">{stat.value}</span>
              <span className="stat-label">{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="section-header">
          <span className="section-badge">Features</span>
          <h2 className="section-title">Everything you need to hire better</h2>
          <p className="section-subtitle">
            Powerful tools designed for modern recruiting teams. From AI analysis to team collaboration.
          </p>
        </div>
        <div className="features-grid">
          {features.map((feature) => (
            <div className="feature-card-new" key={feature.title}>
              <div className="feature-icon-wrapper">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it Works Section */}
      <section className="how-it-works-section">
        <div className="section-header">
          <span className="section-badge">How it works</span>
          <h2 className="section-title">Get started in 3 simple steps</h2>
        </div>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-number">1</div>
            <h3>Create a job posting</h3>
            <p>Define the role, required skills, and experience level. Our AI understands context, not just keywords.</p>
          </div>
          <div className="step-connector"></div>
          <div className="step-card">
            <div className="step-number">2</div>
            <h3>Upload CVs</h3>
            <p>Drag and drop individual files or upload ZIP archives. We support PDF, DOCX, and more.</p>
          </div>
          <div className="step-connector"></div>
          <div className="step-card">
            <div className="step-number">3</div>
            <h3>Review ranked candidates</h3>
            <p>Get instant rankings with skill match scores, gap analysis, and actionable recommendations.</p>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="testimonials-section">
        <div className="section-header">
          <span className="section-badge">Testimonials</span>
          <h2 className="section-title">Loved by recruiting teams</h2>
        </div>
        <div className="testimonials-grid">
          {testimonials.map((testimonial) => (
            <div className="testimonial-card" key={testimonial.author}>
              <p className="testimonial-quote">"{testimonial.quote}"</p>
              <div className="testimonial-author">
                <div className="author-avatar">{testimonial.avatar}</div>
                <div className="author-info">
                  <span className="author-name">{testimonial.author}</span>
                  <span className="author-role">{testimonial.role}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="cta-content">
          <h2>Ready to transform your hiring?</h2>
          <p>Join 500+ companies using TalentLens to find the perfect candidates faster.</p>
          <div className="cta-buttons">
            {loggedIn ? (
              <Link to="/dashboard" className="btn btn-solid btn-lg">Go to Dashboard</Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-solid btn-lg">Start free trial</Link>
                <Link to="/subscription" className="btn btn-outline btn-lg">View pricing</Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="footer-logo">
              <svg viewBox="0 0 24 24" fill="none" className="footer-logo-icon">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span>TalentLens</span>
            </div>
            <p>AI-powered recruitment platform for modern teams.</p>
          </div>
          <div className="footer-links">
            <div className="footer-column">
              <h4>Product</h4>
              <a href="#">Features</a>
              <a href="#">Pricing</a>
              <a href="#">Integrations</a>
            </div>
            <div className="footer-column">
              <h4>Company</h4>
              <a href="#">About</a>
              <a href="#">Blog</a>
              <a href="#">Careers</a>
            </div>
            <div className="footer-column">
              <h4>Support</h4>
              <a href="#">Help Center</a>
              <a href="#">Contact</a>
              <a href="#">Status</a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2026 TalentLens. All rights reserved.</p>
          <div className="footer-legal">
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
          </div>
        </div>
      </footer>
    </main>
  );
};

export default LandingPage;
