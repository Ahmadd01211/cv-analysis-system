import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api, { API_URL } from "../services/api";

const JobPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [job, setJob] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [filteredCandidates, setFilteredCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Upload state
  const [files, setFiles] = useState([]);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  // Delete state
  const [deleteLoading, setDeleteLoading] = useState(false);

  // CV Modal state
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  // Filter & Search state
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [scoreRange, setScoreRange] = useState({ min: 0, max: 100 });

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  // Compare state
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareData, setCompareData] = useState([]);

  // Notes state
  const [editingNotes, setEditingNotes] = useState(null);
  const [notesText, setNotesText] = useState("");

  const fetchJob = async () => {
    try {
      const response = await api.get("/jobs");
      const foundJob = response.data.find((j) => j.id === id);
      if (foundJob) {
        setJob(foundJob);
      } else {
        setError("Job not found");
      }
    } catch (err) {
      setError("Failed to load job");
    }
  };

  const fetchCandidates = async () => {
    try {
      const response = await api.get(`/candidates/${id}`);
      setCandidates(response.data);
      setFilteredCandidates(response.data);
    } catch (err) {
      console.error("Failed to load candidates");
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await fetchJob();
      await fetchCandidates();
      setLoading(false);
    };
    if (id) {
      loadData();
    }
  }, [id]);

  // Filter candidates when filters change
  useEffect(() => {
    let filtered = [...candidates];
    
    if (searchTerm) {
      filtered = filtered.filter(c => 
        c.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    if (statusFilter !== "all") {
      filtered = filtered.filter(c => c.status === statusFilter);
    }
    
    filtered = filtered.filter(c => {
      const score = c.ats_score * 100;
      return score >= scoreRange.min && score <= scoreRange.max;
    });
    
    setFilteredCandidates(filtered);
  }, [candidates, searchTerm, statusFilter, scoreRange]);

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!job) return;
    if (files.length === 0) {
      setUploadError("Please select at least one file");
      return;
    }

    setUploadError("");
    setUploadSuccess("");
    setUploadLoading(true);

    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append("files", file);
      }
      const response = await api.post(`/candidates/upload/${job.id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setUploadSuccess(response.data.detail || "Files uploaded successfully! Processing...");
      event.target.reset();
      setFiles([]);
      
      // Poll for candidates every 2 seconds for up to 30 seconds
      let attempts = 0;
      const pollInterval = setInterval(async () => {
        attempts++;
        await fetchCandidates();
        if (attempts >= 15) {
          clearInterval(pollInterval);
        }
      }, 2000);
    } catch (err) {
      setUploadError(err.response?.data?.detail || "Failed to upload files");
    } finally {
      setUploadLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this job and all its candidates?")) {
      return;
    }
    setDeleteLoading(true);
    try {
      await api.delete(`/jobs/${job.id}`);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to delete job");
    } finally {
      setDeleteLoading(false);
    }
  };

  const downloadCsv = () => {
    if (!job) return;
    window.open(`${API_URL}/candidates/${job.id}/export`, "_blank");
  };

  // Bulk actions
  const handleSelectAll = () => {
    if (selectedIds.length === filteredCandidates.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCandidates.map(c => c.id));
    }
  };

  const handleSelectCandidate = (candidateId) => {
    if (selectedIds.includes(candidateId)) {
      setSelectedIds(selectedIds.filter(id => id !== candidateId));
    } else {
      setSelectedIds([...selectedIds, candidateId]);
    }
  };

  const handleBulkAction = async (status) => {
    if (selectedIds.length === 0) return;
    setBulkActionLoading(true);
    try {
      await api.post(`/candidates/${id}/bulk-status`, {
        candidate_ids: selectedIds,
        status
      });
      await fetchCandidates();
      setSelectedIds([]);
    } catch (err) {
      setError(err.response?.data?.detail || "Bulk action failed");
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Update candidate status
  const handleStatusChange = async (candidateId, newStatus) => {
    try {
      await api.put(`/candidates/${id}/candidate/${candidateId}`, { status: newStatus });
      await fetchCandidates();
    } catch (err) {
      console.error("Failed to update status");
    }
  };

  // Notes
  const handleSaveNotes = async (candidateId) => {
    try {
      await api.put(`/candidates/${id}/candidate/${candidateId}`, { notes: notesText });
      await fetchCandidates();
      setEditingNotes(null);
      setNotesText("");
    } catch (err) {
      console.error("Failed to save notes");
    }
  };

  // Compare
  const handleToggleCompare = (candidateId) => {
    if (compareIds.includes(candidateId)) {
      setCompareIds(compareIds.filter(id => id !== candidateId));
    } else if (compareIds.length < 5) {
      setCompareIds([...compareIds, candidateId]);
    }
  };

  const handleCompare = async () => {
    if (compareIds.length < 2) return;
    try {
      const response = await api.get(`/candidates/${id}/compare?ids=${compareIds.join(",")}`);
      setCompareData(response.data);
      setShowCompareModal(true);
      // Scroll to compare section after a brief delay for render
      setTimeout(() => {
        document.getElementById('compare-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to compare candidates");
    }
  };

  // Save as template
  const handleSaveAsTemplate = async () => {
    const templateName = window.prompt("Enter template name:");
    if (!templateName) return;
    try {
      await api.post(`/templates/save-from-job/${id}?template_name=${encodeURIComponent(templateName)}`);
      alert("Job saved as template!");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to save template");
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "shortlisted": return "#10b981";
      case "rejected": return "#ef4444";
      case "interviewed": return "#6366f1";
      default: return "#64748b";
    }
  };

  if (loading) {
    return (
      <div className="job-page">
        <div className="job-page-loading">
          <div className="spinner"></div>
          <p>Loading job details...</p>
        </div>
      </div>
    );
  }

  if (error && !job) {
    return (
      <div className="job-page">
        <div className="job-page-error">
          <h2>Error</h2>
          <p>{error}</p>
          <Link to="/dashboard" className="btn btn-solid">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="job-page">
      {/* Header */}
      <div className="job-page-header">
        <div className="job-page-breadcrumb">
          <Link to="/dashboard">← Dashboard</Link>
          <span>/</span>
          <span>{job?.title}</span>
        </div>
        <div className="job-page-actions">
          <button className="btn btn-outline" onClick={handleSaveAsTemplate}>
            Save as Template
          </button>
          <button className="btn btn-danger" onClick={handleDelete} disabled={deleteLoading}>
            {deleteLoading ? "Deleting..." : "Delete Job"}
          </button>
        </div>
      </div>

      {/* Job Details Card */}
      <div className="job-detail-card">
        <div className="job-detail-header">
          <h1>{job?.title}</h1>
          <span className="job-status">Active</span>
        </div>
        
        <div className="job-detail-section">
          <h3>Description</h3>
          <p>{job?.description || "No description provided"}</p>
        </div>

        <div className="job-detail-section">
          <h3>Required Skills</h3>
          <div className="skills-list">
            {job?.skills_required?.map((skill) => (
              <span key={skill} className="skill-tag">{skill}</span>
            ))}
          </div>
        </div>

        <div className="job-detail-stats">
          <div className="stat-item">
            <span className="stat-value">{candidates.length}</span>
            <span className="stat-label">Candidates</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">
              {candidates.length > 0 
                ? Math.round(candidates.reduce((sum, c) => sum + c.ats_score, 0) / candidates.length * 100) 
                : 0}%
            </span>
            <span className="stat-label">Avg Match</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">
              {candidates.length > 0 
                ? Math.round(Math.max(...candidates.map(c => c.ats_score)) * 100) 
                : 0}%
            </span>
            <span className="stat-label">Best Match</span>
          </div>
        </div>
      </div>

      {/* Upload Section */}
      <div className="upload-section">
        <h2>Upload CVs</h2>
        <p className="upload-description">
          Upload candidate CVs to analyze and rank them against this job's requirements.
          Supported formats: PDF, DOC, DOCX, TXT, ZIP
        </p>
        <form onSubmit={handleUpload} className="upload-form">
          <div className="file-input-wrapper">
            <input
              type="file"
              id="cv-upload"
              multiple
              accept=".pdf,.doc,.docx,.txt,.zip"
              onChange={(event) => {
                setFiles(Array.from(event.target.files || []));
                setUploadError("");
                setUploadSuccess("");
              }}
            />
            <label htmlFor="cv-upload" className="file-input-label">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17,8 12,3 7,8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>Choose files or drag and drop</span>
            </label>
          </div>
          
          {files.length > 0 && (
            <div className="selected-files">
              <p><strong>{files.length}</strong> file(s) selected:</p>
              <ul>
                {files.map((f, i) => (
                  <li key={i}>{f.name}</li>
                ))}
              </ul>
            </div>
          )}
          
          {uploadError && <div className="upload-message error">{uploadError}</div>}
          {uploadSuccess && <div className="upload-message success">{uploadSuccess}</div>}
          
          <button 
            className="btn btn-solid upload-btn" 
            type="submit" 
            disabled={uploadLoading || files.length === 0}
          >
            {uploadLoading ? "Uploading..." : "Upload & Analyze"}
          </button>
        </form>
      </div>

      {/* Candidates Section */}
      <div className="candidates-section">
        <div className="candidates-header">
          <h2>Candidate Rankings</h2>
          <span className="candidate-count">{filteredCandidates.length} of {candidates.length} candidates</span>
        </div>

        {/* Filters & Actions Bar */}
        {candidates.length > 0 && (
          <div className="candidates-toolbar">
            <div className="filter-row">
              <input
                type="text"
                placeholder="Search by name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
              <select 
                value={statusFilter} 
                onChange={(e) => setStatusFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="rejected">Rejected</option>
                <option value="interviewed">Interviewed</option>
              </select>
              <div className="score-filter">
                <span>Score: {scoreRange.min}% - {scoreRange.max}%</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={scoreRange.min}
                  onChange={(e) => setScoreRange({...scoreRange, min: parseInt(e.target.value)})}
                />
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={scoreRange.max}
                  onChange={(e) => setScoreRange({...scoreRange, max: parseInt(e.target.value)})}
                />
              </div>
            </div>
            
            <div className="action-row">
              <button 
                className={`btn btn-sm ${compareMode ? "btn-solid" : "btn-outline"}`}
                onClick={() => {
                  setCompareMode(!compareMode);
                  setCompareIds([]);
                }}
              >
                {compareMode ? "Exit Compare" : "Compare Mode"}
              </button>
              
              {compareMode && (
                <span className="compare-mode-hint">
                  {compareIds.length === 0 
                    ? "Click on candidates to select them for comparison" 
                    : compareIds.length === 1 
                      ? "Select at least 1 more candidate" 
                      : `${compareIds.length} candidates selected`}
                </span>
              )}
              
              {compareMode && compareIds.length >= 2 && (
                <button className="btn btn-sm btn-solid" onClick={handleCompare}>
                  Compare ({compareIds.length})
                </button>
              )}
              
              {!compareMode && (
                <>
                  <button className="btn btn-sm btn-outline" onClick={handleSelectAll}>
                    {selectedIds.length === filteredCandidates.length ? "Deselect All" : "Select All"}
                  </button>
                  
                  {selectedIds.length > 0 && (
                    <>
                      <button 
                        className="btn btn-sm" 
                        style={{background: "#10b981", color: "white"}}
                        onClick={() => handleBulkAction("shortlisted")}
                        disabled={bulkActionLoading}
                      >
                        Shortlist ({selectedIds.length})
                      </button>
                      <button 
                        className="btn btn-sm" 
                        style={{background: "#ef4444", color: "white"}}
                        onClick={() => handleBulkAction("rejected")}
                        disabled={bulkActionLoading}
                      >
                        Reject ({selectedIds.length})
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {filteredCandidates.length === 0 ? (
          <div className="no-candidates">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <h3>{candidates.length === 0 ? "No candidates yet" : "No matching candidates"}</h3>
            <p>{candidates.length === 0 
              ? "Upload CVs above to start analyzing candidates for this position."
              : "Try adjusting your filters."
            }</p>
          </div>
        ) : (
          <div className="candidates-grid">
            {filteredCandidates
              .sort((a, b) => b.ats_score - a.ats_score)
              .map((candidate, index) => (
                <div 
                  key={candidate.id} 
                  className={`candidate-card ${compareMode ? "compare-mode" : "clickable"} ${compareIds.includes(candidate.id) ? "selected-compare" : ""} ${selectedIds.includes(candidate.id) ? "selected" : ""}`}
                  onClick={() => {
                    if (compareMode) {
                      handleToggleCompare(candidate.id);
                    } else {
                      setSelectedCandidate(candidate);
                    }
                  }}
                >
                  {compareMode && (
                    <div className="compare-checkbox-indicator">
                      {compareIds.includes(candidate.id) ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="3" width="18" height="18" rx="3" fill="#10b981"/>
                          <path d="M9 12l2 2 4-4" stroke="white" strokeWidth="2"/>
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="3" width="18" height="18" rx="3"/>
                        </svg>
                      )}
                    </div>
                  )}
                  {!compareMode && (
                    <input
                      type="checkbox"
                      className="candidate-checkbox"
                      checked={selectedIds.includes(candidate.id)}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleSelectCandidate(candidate.id);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                  )}
                  <div className="candidate-rank">#{index + 1}</div>
                  <div className="candidate-info">
                    <h3>{candidate.name}</h3>
                    <span className="candidate-file">{candidate.cv_filename}</span>
                    <span 
                      className="candidate-status-badge"
                      style={{background: getStatusColor(candidate.status || "pending")}}
                    >
                      {candidate.status || "pending"}
                    </span>
                  </div>
                  <div className="candidate-score">
                    <div 
                      className={`score-circle ${
                        candidate.ats_score >= 0.7 ? 'high' : 
                        candidate.ats_score >= 0.4 ? 'medium' : 'low'
                      }`}
                    >
                      {Math.round(candidate.ats_score * 100)}%
                    </div>
                    <span className="score-label">Match</span>
                  </div>
                  <div className="candidate-skills">
                    <div className="skills-group">
                      <span className="skills-label present">✓ Has:</span>
                      <div className="skills-tags">
                        {candidate.skills_present.length > 0 ? (
                          candidate.skills_present.map((skill) => (
                            <span key={skill} className="skill-tag present">{skill}</span>
                          ))
                        ) : (
                          <span className="no-skills">None detected</span>
                        )}
                      </div>
                    </div>
                    <div className="skills-group">
                      <span className="skills-label missing">✗ Missing:</span>
                      <div className="skills-tags">
                        {candidate.skills_missing.length > 0 ? (
                          candidate.skills_missing.map((skill) => (
                            <span key={skill} className="skill-tag missing">{skill}</span>
                          ))
                        ) : (
                          <span className="no-skills">None - great match!</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="candidate-view-cv">
                    <span>Click to view full CV</span>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* CV Modal */}
      {selectedCandidate && (
        <div className="cv-modal-overlay" onClick={() => setSelectedCandidate(null)}>
          <div className="cv-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cv-modal-header">
              <div className="cv-modal-title">
                <h2>{selectedCandidate.name}</h2>
                <span className="cv-modal-filename">{selectedCandidate.cv_filename}</span>
              </div>
              <div className="cv-modal-score">
                <div 
                  className={`score-circle large ${
                    selectedCandidate.ats_score >= 0.7 ? 'high' : 
                    selectedCandidate.ats_score >= 0.4 ? 'medium' : 'low'
                  }`}
                >
                  {Math.round(selectedCandidate.ats_score * 100)}%
                </div>
                <span>Match Score</span>
              </div>
              <button className="cv-modal-close" onClick={() => setSelectedCandidate(null)}>
                ✕
              </button>
            </div>
            
            <div className="cv-modal-body">
              {/* Status & Notes Section */}
              <div className="cv-modal-actions">
                <div className="status-selector">
                  <label>Status:</label>
                  <select 
                    value={selectedCandidate.status || "pending"}
                    onChange={(e) => {
                      handleStatusChange(selectedCandidate.id, e.target.value);
                      setSelectedCandidate({...selectedCandidate, status: e.target.value});
                    }}
                    style={{borderColor: getStatusColor(selectedCandidate.status || "pending")}}
                  >
                    <option value="pending">Pending</option>
                    <option value="shortlisted">Shortlisted</option>
                    <option value="rejected">Rejected</option>
                    <option value="interviewed">Interviewed</option>
                  </select>
                </div>
              </div>

              {/* Notes */}
              <div className="cv-modal-notes">
                <h4>Notes</h4>
                {editingNotes === selectedCandidate.id ? (
                  <div className="notes-editor">
                    <textarea
                      value={notesText}
                      onChange={(e) => setNotesText(e.target.value)}
                      placeholder="Add your notes about this candidate..."
                      rows={4}
                    />
                    <div className="notes-actions">
                      <button 
                        className="btn btn-sm btn-solid"
                        onClick={() => handleSaveNotes(selectedCandidate.id)}
                      >
                        Save
                      </button>
                      <button 
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          setEditingNotes(null);
                          setNotesText("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div 
                    className="notes-display"
                    onClick={() => {
                      setEditingNotes(selectedCandidate.id);
                      setNotesText(selectedCandidate.notes || "");
                    }}
                  >
                    {selectedCandidate.notes || "Click to add notes..."}
                  </div>
                )}
              </div>

              <div className="cv-modal-skills">
                <div className="skills-section">
                  <h4>✓ Skills Present</h4>
                  <div className="skills-tags">
                    {selectedCandidate.skills_present.length > 0 ? (
                      selectedCandidate.skills_present.map((skill) => (
                        <span key={skill} className="skill-tag present">{skill}</span>
                      ))
                    ) : (
                      <span className="no-skills">None detected</span>
                    )}
                  </div>
                </div>
                <div className="skills-section">
                  <h4>✗ Skills Missing</h4>
                  <div className="skills-tags">
                    {selectedCandidate.skills_missing.length > 0 ? (
                      selectedCandidate.skills_missing.map((skill) => (
                        <span key={skill} className="skill-tag missing">{skill}</span>
                      ))
                    ) : (
                      <span className="no-skills">None - perfect match!</span>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="cv-modal-content">
                <h4>Full CV Content</h4>
                <div className="cv-text-container">
                  <pre>{selectedCandidate.cv_text || "CV content not available"}</pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {showCompareModal && (
        <div className="cv-modal-overlay" onClick={() => setShowCompareModal(false)} id="compare-section">
          <div className="compare-modal" onClick={(e) => e.stopPropagation()}>
            <div className="compare-header">
              <h2>Compare Candidates</h2>
              <button className="cv-modal-close" onClick={() => setShowCompareModal(false)}>
                ✕
              </button>
            </div>
            <div className="compare-grid">
              {compareData.map((candidate) => (
                <div key={candidate.id} className="compare-column">
                  <div className="compare-name">{candidate.name}</div>
                  <div 
                    className={`compare-score ${
                      candidate.ats_score >= 0.7 ? 'high' : 
                      candidate.ats_score >= 0.4 ? 'medium' : 'low'
                    }`}
                  >
                    {Math.round(candidate.ats_score * 100)}%
                  </div>
                  <div className="compare-status" style={{color: getStatusColor(candidate.status)}}>
                    {candidate.status || "pending"}
                  </div>
                  <div className="compare-section">
                    <h5>Skills ✓</h5>
                    <div className="compare-skills">
                      {candidate.skills_present?.map(s => (
                        <span key={s} className="skill-tag present small">{s}</span>
                      ))}
                    </div>
                  </div>
                  <div className="compare-section">
                    <h5>Missing ✗</h5>
                    <div className="compare-skills">
                      {candidate.skills_missing?.map(s => (
                        <span key={s} className="skill-tag missing small">{s}</span>
                      ))}
                    </div>
                  </div>
                  <div className="compare-section">
                    <h5>Education</h5>
                    <ul>{candidate.education?.map((e, i) => <li key={i}>{e}</li>)}</ul>
                  </div>
                  <div className="compare-section">
                    <h5>Experience</h5>
                    <ul>{candidate.experience?.slice(0, 3).map((e, i) => <li key={i}>{e}</li>)}</ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobPage;
