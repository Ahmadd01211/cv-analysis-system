import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../services/api";

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => localStorage.getItem("rva_token"));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  const refreshProfile = async () => {
    if (!token) {
      setUser(null);
      return;
    }
    try {
      setLoading(true);
      const response = await api.get("/auth/me");
      setUser(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, [token]);

  const saveToken = (accessToken) => {
    localStorage.setItem("rva_token", accessToken);
    setToken(accessToken);
  };

  const logout = () => {
    localStorage.removeItem("rva_token");
    setToken(null);
    setUser(null);
    navigate("/");
  };

  const login = async (payload) => {
    const form = new URLSearchParams();
    form.set("username", payload.email);
    form.set("password", payload.password);
    const response = await api.post("/auth/login", form, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    saveToken(response.data.access_token);
    await refreshProfile();
    navigate("/dashboard");
  };

  const register = async (payload) => {
    const form = new URLSearchParams();
    form.set("email", payload.email);
    form.set("password", payload.password);
    const response = await api.post("/auth/register", form, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    saveToken(response.data.access_token);
    await refreshProfile();
    navigate("/dashboard");
  };

  const googleLogin = async (tokenResponse) => {
    const response = await api.post("/auth/google", { token: tokenResponse });
    saveToken(response.data.access_token);
    await refreshProfile();
    navigate("/dashboard");
  };

  const updateProfile = async (payload) => {
    await api.put("/auth/me", payload);
    await refreshProfile();
  };

  const isReady = useMemo(() => ({ loggedIn: Boolean(token), loading }), [token, loading]);

  return (
    <AuthContext.Provider
      value={{ user, login, register, logout, googleLogin, updateProfile, ...isReady }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
