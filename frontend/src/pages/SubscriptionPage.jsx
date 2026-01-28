import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Get started with TalentLens",
    features: [
      "50 CV uploads",
      "5 active job postings",
      "AI-powered skill matching",
      "Candidate ranking & comparison",
      "Full CV analysis"
    ],
    cta: "Current Plan",
    highlighted: true
  }
  // Pro and Enterprise plans - Coming Soon
  // {
  //   name: "Pro",
  //   price: "TBD",
  //   period: "",
  //   description: "For professional recruiters",
  //   features: [
  //     "More CV uploads",
  //     "Multiple job postings",
  //     "Priority processing",
  //     "Advanced analytics"
  //   ],
  //   cta: "Coming Soon",
  //   highlighted: true,
  //   comingSoon: true
  // },
  // {
  //   name: "Enterprise",
  //   price: "Custom",
  //   period: "",
  //   description: "For organizations",
  //   features: [
  //     "Unlimited usage",
  //     "Custom integrations",
  //     "Dedicated support",
  //     "Custom features"
  //   ],
  //   cta: "Contact Us",
  //   highlighted: false,
  //   comingSoon: true
  // }
];

const SubscriptionPage = () => {
  const { user } = useAuth();
  const [usage, setUsage] = useState({ cv_used: 0, cv_limit: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const priceId = import.meta.env.VITE_STRIPE_PRICE_ID || "";

  const fetchUsage = async () => {
    try {
      const response = await api.get("/candidates/usage/me");
      setUsage(response.data);
    } catch (err) {
      console.error("Failed to fetch usage");
    }
  };

  useEffect(() => {
    fetchUsage();
  }, []);

  const handleCheckout = async (planName) => {
    if (planName === "Free") return;
    if (planName === "Enterprise") {
      window.location.href = "mailto:sales@talentlens.ai?subject=Enterprise Plan Inquiry";
      return;
    }
    try {
      setLoading(true);
      const response = await api.post("/payment/checkout", {
        price_id: priceId,
        success_url: `${window.location.origin}/dashboard`,
        cancel_url: `${window.location.origin}/subscription`,
      });
      window.location.href = response.data.url;
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to start checkout");
    } finally {
      setLoading(false);
    }
  };

  const currentPlan = user?.plan || "free";

  return (
    <div className="subscription-page">
      <div className="subscription-header">
        <span className="section-badge">Pricing</span>
        <h1>Your Subscription</h1>
        <p>Manage your plan and track usage</p>
      </div>

      {user && (
        <div className="current-usage">
          <div className="usage-card">
            <div className="usage-info">
              <span className="usage-label">Current Plan</span>
              <span className="usage-value">{currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1)}</span>
            </div>
            <div className="usage-divider"></div>
            <div className="usage-info">
              <span className="usage-label">CVs Used This Month</span>
              <span className="usage-value">{usage.cv_used} / {usage.cv_limit}</span>
            </div>
            <div className="usage-progress">
              <div 
                className="usage-progress-bar" 
                style={{ width: `${Math.min((usage.cv_used / usage.cv_limit) * 100, 100)}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}

      <div className="pricing-grid">
        {plans.map((plan) => (
          <div 
            key={plan.name} 
            className={`pricing-card ${plan.highlighted ? 'featured' : ''} ${currentPlan.toLowerCase() === plan.name.toLowerCase() ? 'current' : ''} ${plan.comingSoon ? 'coming-soon' : ''}`}
          >
            {plan.comingSoon && <div className="coming-soon-badge">Coming Soon</div>}
            <div className="pricing-header">
              <h3>{plan.name}</h3>
              <div className="pricing-amount">
                <span className="price">{plan.price}</span>
                {plan.period && <span className="period">/{plan.period}</span>}
              </div>
              <p className="pricing-description">{plan.description}</p>
            </div>
            <ul className="pricing-features">
              {plan.features.map((feature, index) => (
                <li key={index}>
                  <svg className="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                  {feature}
                </li>
              ))}
            </ul>
            <button 
              className={`btn ${plan.highlighted && !plan.comingSoon ? 'btn-solid' : 'btn-outline'} btn-full`}
              onClick={() => !plan.comingSoon && handleCheckout(plan.name)}
              disabled={loading || plan.comingSoon || (plan.name === "Free") || (currentPlan.toLowerCase() === plan.name.toLowerCase())}
            >
              {currentPlan.toLowerCase() === plan.name.toLowerCase() 
                ? "Current Plan" 
                : plan.cta}
            </button>
          </div>
        ))}
      </div>

      {error && <div className="subscription-error">{error}</div>}

      {!priceId && (
        <p className="stripe-note">
          <em>Note: Stripe checkout is not configured yet.</em>
        </p>
      )}
    </div>
  );
};

export default SubscriptionPage;
