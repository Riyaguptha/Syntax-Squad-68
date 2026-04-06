import React, { useState } from "react";
import HackathonFrontendEnhanced from "./HackathonFrontendEnhanced.jsx";

const pageStyle = {
  minHeight: "100vh",
  background: "linear-gradient(180deg, #fffaf7 0%, #fff4ef 100%)",
  padding: 24,
  fontFamily: "Inter, Segoe UI, Arial, sans-serif",
  color: "#4b3238"
};

const shellStyle = {
  maxWidth: 960,
  margin: "0 auto",
  background: "rgba(255,255,255,0.9)",
  border: "1px solid rgba(223,173,185,0.45)",
  borderRadius: 22,
  boxShadow: "0 12px 34px rgba(151,94,108,0.14)",
  padding: 22
};

const inputStyle = {
  width: "100%",
  padding: 11,
  borderRadius: 12,
  border: "1px solid rgba(222,174,185,0.5)",
  background: "white",
  marginTop: 8,
  marginBottom: 12
};

const buttonStyle = {
  padding: "10px 14px",
  borderRadius: 12,
  border: "none",
  cursor: "pointer",
  fontWeight: 700
};

function LoginSignupStep({ onContinue }) {
  const [mode, setMode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  function handleLoginNext() {
    if (!username.trim() || !password.trim()) return;
    onContinue();
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(900px 420px at 20% 20%, rgba(35,90,255,0.35), transparent 55%), radial-gradient(900px 500px at 80% 70%, rgba(35,115,255,0.25), transparent 60%), linear-gradient(180deg, #060a14 0%, #050811 100%)",
        color: "#e5edff",
        fontFamily: "Inter, Segoe UI, Arial, sans-serif",
        padding: 24
      }}
    >
      <div
        style={{
          maxWidth: 980,
          margin: "0 auto",
          background: "linear-gradient(180deg, rgba(12,18,34,0.88), rgba(7,11,22,0.88))",
          border: "1px solid rgba(59,130,246,0.35)",
          borderRadius: 22,
          boxShadow: "0 20px 60px rgba(2,6,23,0.6)",
          padding: 28
        }}
      >
        <h1
          style={{
            marginTop: 0,
            marginBottom: 10,
            fontSize: "clamp(2rem, 5vw, 3.8rem)",
            lineHeight: 1.1,
            background: "linear-gradient(90deg, #f8fbff 0%, #dbeafe 55%, #bfdbfe 100%)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent"
          }}
        >
          SHEild AI
          <br />
          Women Legal & Safety System
        </h1>
        <p style={{ color: "#9fb0d8", marginTop: 0, maxWidth: 600 }}>
          Safer journeys with predictive risk intelligence, instant emergency action, and legal empowerment.
        </p>

        <div style={{ display: "flex", gap: 12, marginTop: 18, marginBottom: 18 }}>
          <button
            style={{
              ...buttonStyle,
              background: mode === "login" ? "#2563eb" : "rgba(30,41,59,0.9)",
              color: "white",
              border: "1px solid rgba(147,197,253,0.35)"
            }}
            onClick={() => setMode("login")}
          >
            Login
          </button>
          <button
            style={{
              ...buttonStyle,
              background: mode === "signup" ? "#2563eb" : "rgba(30,41,59,0.9)",
              color: "white",
              border: "1px solid rgba(147,197,253,0.35)"
            }}
            onClick={() => setMode("signup")}
          >
            Sign up
          </button>
        </div>

        {mode === "login" ? (
          <div style={{ maxWidth: 480 }}>
            <label>Username</label>
            <input
              style={{
                ...inputStyle,
                border: "1px solid rgba(147,197,253,0.3)",
                background: "rgba(15,23,42,0.8)",
                color: "#f8fbff"
              }}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
            />
            <label>Password</label>
            <input
              style={{
                ...inputStyle,
                border: "1px solid rgba(147,197,253,0.3)",
                background: "rgba(15,23,42,0.8)",
                color: "#f8fbff"
              }}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
            <div style={{ marginTop: 12 }}>
              <button style={{ ...buttonStyle, background: "#2563eb", color: "white" }} onClick={handleLoginNext}>
                Continue
              </button>
            </div>
          </div>
        ) : null}

        {mode === "signup" ? (
          <div style={{ maxWidth: 520, display: "grid", gap: 10 }}>
            <button style={{ ...buttonStyle, background: "#1d4ed8", color: "white" }} onClick={onContinue}>
              Continue with Google
            </button>
            <button style={{ ...buttonStyle, background: "#0f172a", color: "white", border: "1px solid rgba(147,197,253,0.35)" }} onClick={onContinue}>
              Continue with Email
            </button>
            <button style={{ ...buttonStyle, background: "#2563eb", color: "white" }} onClick={onContinue}>
              Continue with Facebook
            </button>
          </div>
        ) : null}

        <div style={{ marginTop: 18, color: "#9fb0d8" }}>
          {mode === "signup" ? "Choose one signup method to continue." : "Choose Login or Sign up to continue."}
        </div>
      </div>
    </div>
  );
}

function UserDetailsStep({ onBack, onContinue, setProfile }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    age: "",
    gender: "",
    emergencyContactType: "family",
    emergencyContactName: "",
    emergencyContactPhone: "",
    residentialAddress: ""
  });

  function update(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function next() {
    if (!form.name || !form.email || !form.age || !form.gender || !form.residentialAddress) return;
    setProfile(form);
    onContinue();
  }

  return (
    <div style={pageStyle}>
      <div style={shellStyle}>
        <h2 style={{ marginTop: 0, color: "#6f3f4b" }}>User Details</h2>

        <label>Name</label>
        <input style={inputStyle} name="name" value={form.name} onChange={update} />

        <label>Email</label>
        <input style={inputStyle} name="email" type="email" value={form.email} onChange={update} />

        <label>Age</label>
        <input style={inputStyle} name="age" type="number" min="1" value={form.age} onChange={update} />

        <label>Gender</label>
        <select style={inputStyle} name="gender" value={form.gender} onChange={update}>
          <option value="">Select gender</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
        </select>

        <label>Emergency Contact Type (friends/family)</label>
        <select style={inputStyle} name="emergencyContactType" value={form.emergencyContactType} onChange={update}>
          <option value="friends">Friends</option>
          <option value="family">Family</option>
        </select>

        <label>Emergency Contact Name</label>
        <input style={inputStyle} name="emergencyContactName" value={form.emergencyContactName} onChange={update} />

        <label>Emergency Contact Phone</label>
        <input style={inputStyle} name="emergencyContactPhone" value={form.emergencyContactPhone} onChange={update} />

        <label>Residential Address</label>
        <textarea style={{ ...inputStyle, minHeight: 90 }} name="residentialAddress" value={form.residentialAddress} onChange={update} />

        <div style={{ display: "flex", gap: 10 }}>
          <button style={{ ...buttonStyle, background: "#edd3da", color: "#6f3f4b" }} onClick={onBack}>
            Back
          </button>
          <button style={{ ...buttonStyle, background: "#8f2f48", color: "white" }} onClick={next}>
            Continue to Safety Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}

export default function UserEntryFlow() {
  const [step, setStep] = useState(1);
  const [, setProfile] = useState(null);

  if (step === 1) {
    return <LoginSignupStep onContinue={() => setStep(2)} />;
  }

  if (step === 2) {
    return <UserDetailsStep onBack={() => setStep(1)} onContinue={() => setStep(3)} setProfile={setProfile} />;
  }

  // Step 3: Existing application page.
  return <HackathonFrontendEnhanced />;
}

