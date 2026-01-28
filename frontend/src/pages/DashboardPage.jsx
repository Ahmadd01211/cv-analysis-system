import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [jobForm, setJobForm] = useState({ title: "", description: "", skills: "" });
  const [usage, setUsage] = useState({ cv_used: 0, cv_limit: 0, plan: "free" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  const fetchJobs = async () => {
    const response = await api.get("/jobs");
    setJobs(response.data);
  };

  const fetchTemplates = async () => {
    try {
      const response = await api.get("/templates");
      setTemplates(response.data);
    } catch (err) {
      console.error("Failed to fetch templates");
    }
  };

  const fetchUsage = async () => {
    try {
      const response = await api.get("/candidates/usage/me");
      setUsage(response.data);
    } catch (err) {
      console.error("Failed to fetch usage");
    }
  };

  useEffect(() => {
    fetchJobs();
    fetchTemplates();
    fetchUsage();
  }, []);

  const handleJobSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await api.post("/jobs", {
        title: jobForm.title,
        description: jobForm.description,
        skills_required: jobForm.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
      });
      setJobForm({ title: "", description: "", skills: "" });
      setShowCreateForm(false);
      await fetchJobs();
      navigate(`/job/${response.data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create job");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateFromTemplate = async (templateId) => {
    setLoading(true);
    try {
      const response = await api.post(`/templates/${templateId}/create-job`);
      await fetchJobs();
      navigate(`/job/${response.data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create job from template");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTemplate = async (templateId) => {
    if (!window.confirm("Delete this template?")) return;
    try {
      await api.delete(`/templates/${templateId}`);
      await fetchTemplates();
    } catch (err) {
      console.error("Failed to delete template");
    }
  };

  const loadTemplateToForm = (template) => {
    setJobForm({
      title: template.title,
      description: template.description,
      skills: template.skills_required.join(", ")
    });
    setShowTemplates(false);
    setShowCreateForm(true);
  };

  return (
    <div className="dashboard-page">
      {/* Header Section */}
      <div className="dashboard-header">
        <div className="dashboard-welcome">
          <h1>Welcome back{user?.email ? `, ${user.email.split('@')[0]}` : ''}!</h1>
          <p>Manage your job postings and analyze candidate CVs</p>
        </div>
        <button 
          className="btn btn-solid create-job-btn"
          onClick={() => setShowCreateForm(!showCreateForm)}
        >
          {showCreateForm ? "Cancel" : "+ Create New Job"}
        </button>
        {templates.length > 0 && (
          <button 
            className="btn btn-outline templates-btn"
            onClick={() => setShowTemplates(!showTemplates)}
          >
            📋 Templates ({templates.length})
          </button>
        )}
      </div>

      {/* Templates Panel */}
      {showTemplates && templates.length > 0 && (
        <div className="templates-panel">
          <h2>Job Templates</h2>
          <p className="templates-description">Quickly create jobs from saved templates</p>
          <div className="templates-grid">
            {templates.map((template) => (
              <div key={template.id} className="template-card">
                <div className="template-card-header">
                  <h3>{template.name}</h3>
                  <button 
                    className="template-delete-btn"
                    onClick={() => handleDeleteTemplate(template.id)}
                    title="Delete template"
                  >
                    ×
                  </button>
                </div>
                <p className="template-title">{template.title}</p>
                <div className="template-skills">
                  {template.skills_required.slice(0, 3).map((skill) => (
                    <span key={skill} className="skill-chip small">{skill}</span>
                  ))}
                  {template.skills_required.length > 3 && (
                    <span className="skill-chip small more">+{template.skills_required.length - 3}</span>
                  )}
                </div>
                <div className="template-actions">
                  <button 
                    className="btn btn-small btn-outline"
                    onClick={() => loadTemplateToForm(template)}
                  >
                    Edit & Create
                  </button>
                  <button 
                    className="btn btn-small btn-solid"
                    onClick={() => handleCreateFromTemplate(template.id)}
                    disabled={loading}
                  >
                    Create Job
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-icon jobs">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{jobs.length}</span>
            <span className="stat-label">Active Jobs</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon cvs">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{usage.cv_used} / {usage.cv_limit}</span>
            <span className="stat-label">CVs Analyzed</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon plan">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{usage.plan?.toUpperCase()}</span>
            <span className="stat-label">Current Plan</span>
          </div>
        </div>
      </div>

      {/* Create Job Form */}
      {showCreateForm && (
        <div className="create-job-panel">
          <h2>Create a New Job</h2>
          <form className="create-job-form" onSubmit={handleJobSubmit}>
            <div className="form-group">
              <label htmlFor="title">Job Title</label>
              <input
                id="title"
                value={jobForm.title}
                onChange={(event) => setJobForm({ ...jobForm, title: event.target.value })}
                placeholder="e.g., Senior Full Stack Developer"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="description">Job Description</label>
              <textarea
                id="description"
                value={jobForm.description}
                onChange={(event) => setJobForm({ ...jobForm, description: event.target.value })}
                placeholder="Describe the role, responsibilities, and requirements..."
                rows={4}
              />
            </div>
            <div className="form-group">
              <label htmlFor="skills">Required Skills (comma separated)</label>
              <input
                id="skills"
                value={jobForm.skills}
                onChange={(event) => setJobForm({ ...jobForm, skills: event.target.value })}
                placeholder="e.g., React, Node.js, Python, PostgreSQL"
                required
              />
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="form-actions">
              <button 
                type="button" 
                className="btn btn-outline"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </button>
              <button className="btn btn-solid" type="submit" disabled={loading}>
                {loading ? "Creating..." : "Create Job"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Jobs Grid */}
      <div className="jobs-section">
        <h2>Your Jobs</h2>
        {jobs.length === 0 ? (
          <div className="no-jobs">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
            <h3>No jobs yet</h3>
            <p>Create your first job posting to start analyzing candidates</p>
            <button 
              className="btn btn-solid"
              onClick={() => setShowCreateForm(true)}
            >
              Create Your First Job
            </button>
          </div>
        ) : (
          <div className="jobs-grid">
            {jobs.map((job) => (
              <Link key={job.id} to={`/job/${job.id}`} className="job-card-link">
                <div className="job-card">
                  <div className="job-card-header">
                    <h3>{job.title}</h3>
                    <span className="job-card-arrow">→</span>
                  </div>
                  <p className="job-card-description">
                    {job.description || "No description"}
                  </p>
                  <div className="job-card-skills">
                    {job.skills_required.slice(0, 4).map((skill) => (
                      <span key={skill} className="skill-chip">{skill}</span>
                    ))}
                    {job.skills_required.length > 4 && (
                      <span className="skill-chip more">+{job.skills_required.length - 4}</span>
                    )}
                  </div>
                  <div className="job-card-footer">
                    <span className="view-details">View Details & Candidates</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
