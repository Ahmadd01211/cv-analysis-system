import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const plans = [
  { name: "free", allowance: 3 },
  { name: "pro", allowance: 1000 },
  { name: "enterprise", allowance: 10000 },
];

const AdminPage = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [usage, setUsage] = useState([]);
  const fetchUsers = async () => {
    const response = await api.get("/admin/users");
    setUsers(response.data);
  };
  const fetchPayments = async () => {
    const response = await api.get("/admin/payments");
    setPayments(response.data);
  };
  const fetchUsage = async () => {
    const response = await api.get("/admin/usage");
    setUsage(response.data);
  };

  useEffect(() => {
    if (user?.role === "admin") {
      fetchUsers();
      fetchPayments();
      fetchUsage();
    }
  }, [user]);

  if (user?.role !== "admin") {
    return (
      <div className="page-grid">
        <section className="panel">
          <p>You need admin access to view this page.</p>
        </section>
      </div>
    );
  }

  const handlePlanUpdate = async (userId, planName, allowance) => {
    await api.post(`/admin/users/${userId}/plan`, {
      plan_name: planName,
      cv_allowance: allowance,
      subscription_active: planName !== "free",
    });
    fetchUsers();
  };

  const toggleStatus = async (userId, isActive) => {
    await api.post(`/admin/users/${userId}/status`, { active: isActive });
    fetchUsers();
  };

  const promoteUser = async (userId) => {
    try {
      await api.post(`/admin/users/${userId}/promote`);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to promote user");
    }
  };

  const demoteUser = async (userId) => {
    if (!window.confirm("Are you sure you want to remove admin privileges from this user?")) return;
    try {
      await api.post(`/admin/users/${userId}/demote`);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to demote user");
    }
  };

  return (
    <div className="page-grid">
      <section className="panel">
        <h2>Users</h2>
        <div className="job-list">
          {users.map((u) => (
            <div key={u.id} className="job-card">
              <div>
                <strong>{u.email}</strong>
                {u.is_admin && <span className="admin-badge">ADMIN</span>}
                <p>{u.role} • {u.plan}</p>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                <select
                  value={u.plan}
                  onChange={(event) =>
                    handlePlanUpdate(u.id, event.target.value, plans.find((p) => p.name === event.target.value)?.allowance || 3)
                  }
                >
                  {plans.map((plan) => (
                    <option key={plan.name} value={plan.name}>
                      {plan.name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-outline"
                  onClick={() => toggleStatus(u.id, !u.subscription_active)}
                >
                  {u.subscription_active ? "Deactivate" : "Activate"}
                </button>
                {u.is_admin ? (
                  <button
                    className="btn btn-outline btn-danger"
                    onClick={() => demoteUser(u.id)}
                    title="Remove admin privileges"
                  >
                    Demote
                  </button>
                ) : (
                  <button
                    className="btn btn-outline"
                    onClick={() => promoteUser(u.id)}
                    title="Make admin"
                  >
                    Make Admin
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Usage</h2>
        <div>
          {usage.map((entry) => (
            <p key={`${entry.user_id}-${entry.month}-${entry.year}`}>
              {entry.user_id}: {entry.cv_used} CVs • {entry.month}/{entry.year}
            </p>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Payments</h2>
        <ul>
          {payments.map((payment) => (
            <li key={payment.id}>
              {payment.user_id} • {payment.status} • {new Date(payment.created_at).toLocaleDateString()}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export default AdminPage;
