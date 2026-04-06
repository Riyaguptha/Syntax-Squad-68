import React, { useEffect, useMemo, useRef, useState } from "react";

const API = "http://localhost:5000";

const pageShellStyle = {
  minHeight: "100vh",
  background:
    "radial-gradient(1200px 700px at 10% 0%, rgba(244,172,183,0.22), transparent 60%), radial-gradient(900px 500px at 90% 20%, rgba(236,201,206,0.2), transparent 60%), linear-gradient(180deg, #fffaf7 0%, #fff7f2 35%, #fff3ef 70%, #fff8f4 100%)",
  color: "#3f2e32",
  fontFamily: "Inter, Segoe UI, Arial, sans-serif",
  padding: 20
};

const headingGlowStyle = {
  background: "linear-gradient(90deg, #53333b 0%, #8b4d5b 40%, #a35f72 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  marginBottom: 6,
  letterSpacing: "0.3px"
};

const heroSubTextStyle = {
  color: "#7c5a62",
  marginTop: 0,
  fontSize: "0.98rem"
};

const cardStyle = {
  background: "linear-gradient(180deg, rgba(255,250,247,0.96), rgba(255,245,239,0.98))",
  border: "1px solid rgba(223,173,185,0.4)",
  borderRadius: 24,
  padding: 18,
  marginBottom: 14,
  boxShadow: "0 12px 35px rgba(151,94,108,0.14), inset 0 1px 0 rgba(255,255,255,0.7)",
  backdropFilter: "blur(4px)"
};

const inputStyle = {
  width: "100%",
  marginTop: 6,
  marginBottom: 10,
  padding: 10,
  borderRadius: 12,
  border: "1px solid rgba(222,174,185,0.45)",
  background: "rgba(255,255,255,0.85)",
  color: "#4b3238",
  outline: "none"
};

const buttonStyle = {
  padding: "10px 15px",
  borderRadius: 12,
  border: "none",
  fontWeight: 700,
  cursor: "pointer",
  letterSpacing: "0.2px",
  boxShadow: "0 8px 18px rgba(168,101,120,0.25)"
};

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function riskColor(level) {
  if (level === "HIGH RISK") return "#ef4444";
  if (level === "MODERATE RISK") return "#f59e0b";
  return "#22c55e";
}

function computeConfidence(riskData) {
  // Friendly confidence heuristic based on how “informative” the explainability is.
  // (Backend doesn’t return confidence; we derive it from explainability fields.)
  if (!riskData?.explainability) return { percent: 52, label: "Medium" };
  const { distressHits, unusualRoute, adaptiveBoost, profileChecks } = riskData.explainability;
  const checks = Number(profileChecks || 0);
  const distress = Number(distressHits || 0);
  const boost = Number(adaptiveBoost || 0);
  const unusual = unusualRoute ? 1 : 0;

  const base = 45;
  const checkBoost = clamp(checks * 2.5, 0, 20);
  const distressBoost = clamp(distress * 7, 0, 25);
  const unusualBoost = unusual ? 6 : 0;
  const boostPenalty = clamp(boost * 0.7, 0, 10); // big boost can mean less stable estimate

  const percent = clamp(Math.round(base + checkBoost + distressBoost + unusualBoost - boostPenalty), 10, 95);
  const label = percent >= 75 ? "High" : percent >= 45 ? "Medium" : "Low";
  return { percent, label };
}

function buildLocationString(coords) {
  if (!coords) return "Simulated Location: Tech Park Main Gate";
  const lat = coords.latitude.toFixed(5);
  const lng = coords.longitude.toFixed(5);
  return `Device Location (simulated map): ${lat}, ${lng}`;
}

function makeRandomScenario(userId, hour) {
  const areaTypes = ["public", "semi-public", "isolated"];
  const distressTemplates = [
    "",
    "I feel danger",
    "someone is following me",
    "help help",
    "save me, stop now",
    "stop the attack"
  ];

  const areaType = areaTypes[Math.floor(Math.random() * areaTypes.length)];
  const crowdedness = clamp(Math.random(), 0.05, 0.98);
  const priorIncidents = Math.floor(Math.random() * 4); // 0..3
  const unusualRoute = Math.random() < 0.25;
  const hasTrustedContactNearby = Math.random() < 0.45;

  // Bias distress text to appear more often in isolated/unusual situations.
  const distressChance = areaType === "isolated" || unusualRoute ? 0.65 : 0.25;
  const distressText = Math.random() < distressChance ? distressTemplates[Math.floor(Math.random() * distressTemplates.length)] : "";

  return {
    userId,
    hour,
    areaType,
    crowdedness,
    priorIncidents,
    unusualRoute,
    distressText,
    hasTrustedContactNearby
  };
}

export default function HackathonFrontendEnhanced() {
  const [form, setForm] = useState({
    userId: "demo-user",
    second: new Date().getSeconds(),
    areaType: "public",
    crowdedness: 0.6,
    priorIncidents: 0,
    unusualRoute: false,
    distressText: "",
    hasTrustedContactNearby: false
  });

  const [riskData, setRiskData] = useState(null);
  const [riskHistory, setRiskHistory] = useState([]);

  const [voiceText, setVoiceText] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("Idle");
  const [voiceTranscriptLog, setVoiceTranscriptLog] = useState([]);

  const [hotwordRunning, setHotwordRunning] = useState(false);
  const recognitionRef = useRef(null);
  const voiceActionCooldownRef = useRef(0);

  const [legalIssue, setLegalIssue] = useState("harassment");
  const [legalData, setLegalData] = useState(null);

  const [sosData, setSosData] = useState(null);
  const [error, setError] = useState("");
  const [locationText, setLocationText] = useState("Simulated Location: Tech Park Main Gate");
  const [locationCoords, setLocationCoords] = useState(null);
  const [useGeo, setUseGeo] = useState(false);

  const [alertProgress, setAlertProgress] = useState({
    stage: "Not started",
    percent: 0,
    steps: [
      { name: "In-app alert", status: "Pending" },
      { name: "Guardian message", status: "Pending" },
      { name: "Authority queue (simulated)", status: "Pending" }
    ]
  });

  const [simRunning, setSimRunning] = useState(false);
  const [simSpeed] = useState(2500); // ms per “hour tick”
  const simTimerRef = useRef(null);
  const [simHour, setSimHour] = useState(new Date().getHours());

  const [autoSignals, setAutoSignals] = useState({
    screamDetected: false,
    suddenAccel: false,
    phoneShake: false,
    geoFenceViolation: false,
    silentMode: false
  });
  const [autoTriggerResult, setAutoTriggerResult] = useState(null);

  const [liveStream, setLiveStream] = useState({
    isLive: false,
    streamId: "",
    frameCount: 0,
    status: "Not Started"
  });
  const [streamNote, setStreamNote] = useState("Possible stalking in public route.");
  const [evidenceData, setEvidenceData] = useState([]);
  const [evidenceRefreshing, setEvidenceRefreshing] = useState(false);
  const [evidenceLastUpdated, setEvidenceLastUpdated] = useState("");

  const [crowdInput, setCrowdInput] = useState({
    zone: "City Center",
    radiusMeters: 500,
    message: "Please stay in groups and avoid isolated lanes."
  });
  const [crowdAlerts, setCrowdAlerts] = useState([]);
  const [crowdRefreshing, setCrowdRefreshing] = useState(false);
  const [crowdLastUpdated, setCrowdLastUpdated] = useState("");
  const [refreshMessage, setRefreshMessage] = useState("");

  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    {
      id: "welcome",
      role: "bot",
      text: "Legal Assistant ready. Ask me about FIR, IPC sections, stalking, harassment, or emergency steps."
    }
  ]);

  const statusColorValue = useMemo(() => riskColor(riskData?.riskLevel), [riskData]);
  const confidence = useMemo(() => computeConfidence(riskData), [riskData]);

  function updateField(event) {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  }

  async function fetchRisk(payload) {
    const res = await fetch(`${API}/risk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Risk API failed.");
    return res.json();
  }

  async function checkRisk() {
    setError("");
    try {
      const payload = {
        ...form,
        hour: Math.floor((Number(form.second) / 60) * 24),
        crowdedness: Number(form.crowdedness),
        priorIncidents: Number(form.priorIncidents)
      };
      const data = await fetchRisk(payload);
      setRiskData(data);
      setRiskHistory((prev) => {
        const entry = {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          timestamp: new Date().toISOString(),
          payload,
          risk: {
            riskLevel: data.riskLevel,
            riskScore: data.dangerScore
          },
          explainability: data.explainability
        };
        const next = [entry, ...prev];
        return next.slice(0, 14);
      });
    } catch (_e) {
      setError("Backend not reachable. Start backend first.");
    }
  }

  function setProgressTo(stageIndex) {
    setAlertProgress((prev) => {
      const steps = prev.steps.map((s, idx) => {
        if (idx < stageIndex) return { ...s, status: "Done" };
        if (idx === stageIndex) return { ...s, status: "In Progress" };
        return { ...s, status: "Pending" };
      });
      const percent = Math.round(((stageIndex + 1) / prev.steps.length) * 100);
      return { ...prev, stage: prev.steps[stageIndex]?.name || "Done", percent, steps };
    });
  }

  async function refreshLocationIfAllowed() {
    if (!useGeo) {
      setLocationText("Simulated Location: Tech Park Main Gate");
      setLocationCoords(null);
      return;
    }

    try {
      const coords = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error("No geolocation"));
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 4000 });
      });
      setLocationText(buildLocationString(coords.coords));
      setLocationCoords({
        lat: Number(coords.coords.latitude),
        lng: Number(coords.coords.longitude)
      });
    } catch (_e) {
      setLocationText("Simulated Location (geo unavailable): Tech Park Main Gate");
      setLocationCoords(null);
    }
  }

  async function triggerSOS() {
    setError("");
    setSosData(null);
    setAlertProgress({
      stage: "Not started",
      percent: 0,
      steps: [
        { name: "In-app alert", status: "Pending" },
        { name: "Guardian message", status: "Pending" },
        { name: "Authority queue (simulated)", status: "Pending" }
      ]
    });

    // Update location first (if geolocation enabled).
    await refreshLocationIfAllowed();

    try {
      setProgressTo(0);
      const res = await fetch(`${API}/sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: form.userId,
          currentLocation: locationText
        })
      });
      const data = await res.json();
      setSosData(data);

      // Simulate escalation steps.
      setTimeout(() => setProgressTo(1), 900);
      setTimeout(() => setProgressTo(2), 1900);
    } catch (_e) {
      setError("Unable to trigger SOS.");
    }
  }

  async function fetchLegalHelp() {
    setError("");
    try {
      const res = await fetch(`${API}/legal?issue=${legalIssue}`);
      if (!res.ok) throw new Error("Legal API failed.");
      setLegalData(await res.json());
    } catch (_e) {
      setError("Unable to fetch legal guidance.");
    }
  }

  async function analyzeVoiceTranscript(transcript) {
    const res = await fetch(`${API}/voice-analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript })
    });
    if (!res.ok) throw new Error("Voice analyze failed.");
    return res.json();
  }

  async function runSmartAutoTrigger(source = "manual") {
    setError("");
    try {
      const riskScore = riskData?.dangerScore || 0;
      const res = await fetch(`${API}/auto-trigger`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          riskScore,
          ...autoSignals
        })
      });
      if (!res.ok) throw new Error("Auto-trigger failed.");
      const data = await res.json();
      setAutoTriggerResult({ ...data, source });

      if (data.autoTrigger) {
        await triggerSOS();
      }
    } catch (_e) {
      setError("Smart auto-trigger check failed.");
    }
  }

  async function startHotwordSOS() {
    setError("");
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech Recognition not supported. Use Chrome.");
      return;
    }

    if (hotwordRunning) return;

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;

    setVoiceStatus("Hotword mode: Listening...");
    setHotwordRunning(true);

    recognition.onresult = async (event) => {
      const result = event.results?.[event.results.length - 1];
      const transcript = result?.[0]?.transcript || "";
      if (!transcript.trim()) return;

      setVoiceText(transcript);
      setVoiceTranscriptLog((prev) => [{ id: `${Date.now()}-${Math.random()}`, transcript }, ...prev].slice(0, 6));

      setVoiceStatus("Hotword mode: Analyzing...");
      try {
        const now = Date.now();
        const throttleOk = now - voiceActionCooldownRef.current > 8000;

        const data = await analyzeVoiceTranscript(transcript);
        if (data.emergencyDetected) {
          setVoiceStatus(`Emergency keyword: ${data.matchedKeywords.join(", ")}`);
          if (throttleOk) {
            voiceActionCooldownRef.current = now;
            setAutoSignals((prev) => ({ ...prev, screamDetected: true }));
            await runSmartAutoTrigger("voice");
          }
        } else {
          setVoiceStatus("No emergency keyword detected.");
        }
      } catch (_e) {
        setVoiceStatus("Voice analysis failed.");
      }
    };

    recognition.onerror = () => {
      setVoiceStatus("Voice detection error.");
      setHotwordRunning(false);
    };

    recognition.onend = () => {
      setHotwordRunning(false);
      setVoiceStatus("Hotword mode stopped.");
    };

    recognition.start();
  }

  function stopHotwordSOS() {
    try {
      recognitionRef.current?.stop?.();
    } catch (_e) {
      // ignore
    }
    setHotwordRunning(false);
    setVoiceStatus("Hotword mode stopped.");
  }

  function startSimulation() {
    if (simRunning) return;
    setSimRunning(true);

    // reset sim hour to 0..23 for a “24-hour loop” demo.
    setSimHour((prev) => (Number.isFinite(prev) ? prev : new Date().getHours()));

    simTimerRef.current = setInterval(async () => {
      setSimHour((prev) => {
        const nextHour = (Number(prev) + 1) % 24;
        return nextHour;
      });
    }, simSpeed);
  }

  useEffect(() => {
    // When simRunning is true, run risk checks every tick based on simHour.
    if (!simRunning) return;

    // For hackathon smoothness: run one check whenever simHour changes.
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    (async () => {
      const scenarioHour = simHour;
      const payload = makeRandomScenario(form.userId, scenarioHour);
      try {
        const data = await fetchRisk(payload);
        setRiskData(data);
        setRiskHistory((prev) => {
          const entry = {
            id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
            timestamp: new Date().toISOString(),
            payload,
            risk: {
              riskLevel: data.riskLevel,
              riskScore: data.dangerScore
            },
            explainability: data.explainability
          };
          return [entry, ...prev].slice(0, 14);
        });
      } catch (_e) {
        // ignore during simulation
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simHour, simRunning]);

  function stopSimulation() {
    setSimRunning(false);
    if (simTimerRef.current) clearInterval(simTimerRef.current);
    simTimerRef.current = null;
  }

  function clearHistory() {
    setRiskHistory([]);
  }

  async function startLiveStream() {
    setError("");
    try {
      const res = await fetch(`${API}/stream/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: form.userId,
          location: locationText
        })
      });
      if (!res.ok) throw new Error("Unable to start stream.");
      const data = await res.json();
      setLiveStream({
        isLive: true,
        streamId: data.streamId,
        frameCount: 0,
        status: data.status
      });
    } catch (_e) {
      setError("Unable to start live stream.");
    }
  }

  async function captureEvidenceFrame() {
    if (!liveStream.streamId) {
      setError("Start live stream first.");
      return;
    }
    setError("");
    try {
      const res = await fetch(`${API}/stream/frame`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          streamId: liveStream.streamId,
          riskLevel: riskData?.riskLevel || "SAFE",
          note: streamNote,
          geo: locationText
        })
      });
      if (!res.ok) throw new Error("Failed to capture frame.");
      const data = await res.json();
      setLiveStream((prev) => ({ ...prev, frameCount: data.frameCount }));
      await fetchEvidenceLocker();
    } catch (_e) {
      setError("Unable to capture evidence frame.");
    }
  }

  async function stopLiveStream() {
    if (!liveStream.streamId) return;
    setError("");
    try {
      const res = await fetch(`${API}/stream/stop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamId: liveStream.streamId })
      });
      if (!res.ok) throw new Error("Unable to stop stream.");
      const data = await res.json();
      setLiveStream((prev) => ({
        ...prev,
        isLive: false,
        status: data.status
      }));
    } catch (_e) {
      setError("Unable to stop live stream.");
    }
  }

  async function fetchEvidenceLocker() {
    setError("");
    setEvidenceRefreshing(true);
    try {
      const res = await fetch(`${API}/evidence?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Evidence fetch failed.");
      const data = await res.json();
      setEvidenceData(data.records || []);
      setEvidenceLastUpdated(new Date().toLocaleTimeString());
      setRefreshMessage("Evidence locker refreshed.");
    } catch (_e) {
      setError("Unable to fetch evidence locker.");
    } finally {
      setEvidenceRefreshing(false);
    }
  }

  async function sendCrowdAlert() {
    setError("");
    try {
      const res = await fetch(`${API}/crowd-alert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: form.userId,
          zone: crowdInput.zone,
          radiusMeters: Number(crowdInput.radiusMeters),
          riskLevel: riskData?.riskLevel || "MODERATE RISK",
          message: crowdInput.message
        })
      });
      if (!res.ok) throw new Error("Crowd alert failed.");
      await fetchCrowdAlerts();
    } catch (_e) {
      setError("Unable to send crowd alert.");
    }
  }

  async function fetchCrowdAlerts() {
    setError("");
    setCrowdRefreshing(true);
    try {
      const res = await fetch(`${API}/crowd-alerts?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Crowd alerts fetch failed.");
      const data = await res.json();
      setCrowdAlerts(data.alerts || []);
      setCrowdLastUpdated(new Date().toLocaleTimeString());
      setRefreshMessage("Crowd feed refreshed.");
    } catch (_e) {
      setError("Unable to fetch crowd alerts.");
    } finally {
      setCrowdRefreshing(false);
    }
  }

  async function sendLegalChat() {
    if (!chatInput.trim()) return;
    setError("");
    const userText = chatInput.trim();
    setChatInput("");
    setChatMessages((prev) => [...prev, { id: `${Date.now()}-u`, role: "user", text: userText }]);
    setChatLoading(true);

    try {
      const res = await fetch(`${API}/legal-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText })
      });
      if (!res.ok) throw new Error("Legal chatbot failed.");
      const data = await res.json();
      const botText = `${data.reply}${data.quickActions?.length ? `\nQuick actions: ${data.quickActions.join(" | ")}` : ""}`;
      setChatMessages((prev) => [...prev, { id: `${Date.now()}-b`, role: "bot", text: botText }]);
    } catch (_e) {
      setError("Unable to reach legal chatbot.");
    } finally {
      setChatLoading(false);
    }
  }

  useEffect(() => {
    // Preload refresh sections so user sees data immediately.
    void fetchEvidenceLocker();
    void fetchCrowdAlerts();
  }, []);

  // Keep seconds input aligned with sim hour if user wants to watch.
  useEffect(() => {
    if (simRunning) {
      setForm((prev) => ({ ...prev, second: Math.floor((simHour / 24) * 60) }));
    }
  }, [simHour, simRunning]);

  return (
    <div style={pageShellStyle}>
      <div
        style={{
          pointerEvents: "none",
          position: "fixed",
          inset: 0,
          backgroundImage:
            "radial-gradient(8px 8px at 20% 30%, rgba(242,186,196,0.32), transparent), radial-gradient(10px 10px at 70% 40%, rgba(247,220,225,0.35), transparent), radial-gradient(9px 9px at 35% 70%, rgba(235,188,197,0.28), transparent), radial-gradient(11px 11px at 80% 75%, rgba(244,204,213,0.3), transparent)",
          opacity: 0.7
        }}
      />
      <div style={{ maxWidth: 1050, margin: "0 auto" }}>
        <h1 style={headingGlowStyle}>SHEild AI - Women Legal & Safety System</h1>
        <p style={heroSubTextStyle}>
          Predictive danger scoring + SOS escalation + voice hotword protection + legal guidance
        </p>

        <div style={{ ...cardStyle, borderColor: statusColorValue }}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Real-Time Risk Dashboard</h3>

          <label>User ID</label>
          <input style={inputStyle} name="userId" value={form.userId} onChange={updateField} />

          <label>Seconds (0-60)</label>
          <input
            style={inputStyle}
            type="number"
            min="0"
            max="60"
            name="second"
            value={form.second}
            onChange={updateField}
          />

          <label>Area Type</label>
          <select style={inputStyle} name="areaType" value={form.areaType} onChange={updateField}>
            <option value="public">Public</option>
            <option value="semi-public">Semi Public</option>
            <option value="isolated">Isolated</option>
          </select>

          <label>Crowdedness (0 to 1)</label>
          <input
            style={inputStyle}
            type="number"
            min="0"
            max="1"
            step="0.1"
            name="crowdedness"
            value={form.crowdedness}
            onChange={updateField}
          />

          <label>Prior Incidents</label>
          <input style={inputStyle} type="number" min="0" name="priorIncidents" value={form.priorIncidents} onChange={updateField} />

          <label>Distress Text (optional)</label>
          <input
            style={inputStyle}
            name="distressText"
            value={form.distressText}
            onChange={updateField}
            placeholder="e.g. someone is following me"
          />

          <label style={{ display: "block", marginBottom: 8 }}>
            <input type="checkbox" name="unusualRoute" checked={form.unusualRoute} onChange={updateField} />{" "}
            Unusual Route Detected
          </label>

          <label style={{ display: "block", marginBottom: 12 }}>
            <input
              type="checkbox"
              name="hasTrustedContactNearby"
              checked={form.hasTrustedContactNearby}
              onChange={updateField}
            />{" "}
            Trusted Contact Nearby
          </label>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button style={{ ...buttonStyle, background: "#2563eb", color: "white" }} onClick={checkRisk}>
              Check Risk
            </button>
            <button
              style={{ ...buttonStyle, background: simRunning ? "#334155" : "#0ea5e9", color: "white" }}
              onClick={simRunning ? stopSimulation : startSimulation}
              title="Demo risk over a 24-hour loop"
            >
              {simRunning ? "Stop 24-Hour Simulation" : "Start 24-Hour Simulation"}
            </button>
          </div>

          <div style={{ marginTop: 12, color: "#6f4c55" }}>
            <strong>Model confidence:</strong> {confidence.label} ({confidence.percent}%)
          </div>

          {riskData && (
            <div style={{ marginTop: 14 }}>
              <h2 style={{ color: statusColorValue, marginBottom: 6 }}>
                {riskData.riskLevel} ({riskData.dangerScore}/100)
              </h2>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <span
                  style={{
                    border: "1px solid rgba(147,197,253,0.32)",
                    padding: "6px 10px",
                    borderRadius: 999,
                    background: "rgba(241,203,211,0.6)"
                  }}
                >
                  Time bucket: {riskData.explainability.timeBucket}
                </span>
                <span
                  style={{
                    border: "1px solid rgba(147,197,253,0.32)",
                    padding: "6px 10px",
                    borderRadius: 999,
                    background: "rgba(241,203,211,0.6)"
                  }}
                >
                  Distress hits: {riskData.explainability.distressHits}
                </span>
                <span
                  style={{
                    border: "1px solid rgba(147,197,253,0.32)",
                    padding: "6px 10px",
                    borderRadius: 999,
                    background: "rgba(241,203,211,0.6)"
                  }}
                >
                  Unusual route: {riskData.explainability.unusualRoute ? "Yes" : "No"}
                </span>
                <span
                  style={{
                    border: "1px solid rgba(147,197,253,0.32)",
                    padding: "6px 10px",
                    borderRadius: 999,
                    background: "rgba(241,203,211,0.6)"
                  }}
                >
                  Adaptive boost: {riskData.explainability.adaptiveBoost}
                </span>
                <span
                  style={{
                    border: "1px solid rgba(147,197,253,0.32)",
                    padding: "6px 10px",
                    borderRadius: 999,
                    background: "rgba(241,203,211,0.6)"
                  }}
                >
                  Profile checks: {riskData.explainability.profileChecks}
                </span>
              </div>
            </div>
          )}
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Emergency Response</h3>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button style={{ ...buttonStyle, background: "#dc2626", color: "white" }} onClick={triggerSOS}>
              SOS (One-Tap)
            </button>
            <a
              href="tel:112"
              style={{ ...buttonStyle, background: "#a73a54", color: "white", textDecoration: "none", display: "inline-flex", alignItems: "center" }}
            >
              Call 112 Now
            </a>
            <button
              style={{ ...buttonStyle, background: hotwordRunning ? "#334155" : "#7c3aed", color: "white" }}
              onClick={hotwordRunning ? stopHotwordSOS : startHotwordSOS}
              title="Continuous voice monitoring with emergency keyword detection"
            >
              {hotwordRunning ? "Stop Voice Hotword" : "Start Voice Hotword"}
            </button>
          </div>

          <div style={{ marginTop: 10, color: "#6f4c55" }}>
            <strong>Voice status:</strong> {voiceStatus}
          </div>

          <div style={{ marginTop: 10 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <input type="checkbox" checked={useGeo} onChange={(e) => setUseGeo(e.target.checked)} /> Use device geolocation
            </label>
            <button
              style={{ ...buttonStyle, marginTop: 8, background: "#df8599", color: "white" }}
              onClick={refreshLocationIfAllowed}
            >
              Update Location
            </button>
            <div style={{ marginTop: 6, color: "#6f4c55" }}>
              <strong>Location for alerts:</strong> {locationText}
            </div>
            {locationCoords ? (
              <div style={{ marginTop: 8 }}>
                <a
                  href={`https://www.google.com/maps?q=${locationCoords.lat},${locationCoords.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "#9d5d6f" }}
                >
                  Open in Google Maps
                </a>
                <div style={{ marginTop: 8, borderRadius: 10, overflow: "hidden", border: "1px solid #334155" }}>
                  <iframe
                    title="current-location-map"
                    width="100%"
                    height="220"
                    style={{ border: 0 }}
                    loading="lazy"
                    src={`https://www.google.com/maps?q=${locationCoords.lat},${locationCoords.lng}&z=15&output=embed`}
                  />
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 8, color: "#9b7a82" }}>Enable geolocation and click "Update Location" to view map.</div>
            )}
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={{ color: "#6f4c55", marginBottom: 6 }}>
              <strong>Alert escalation:</strong> {alertProgress.stage} ({alertProgress.percent}%)
            </div>
            <div
              style={{
                height: 10,
                borderRadius: 999,
                background: "rgba(244,224,228,0.55)",
                border: "1px solid rgba(223,173,185,0.4)",
                overflow: "hidden"
              }}
            >
              <div style={{ height: "100%", width: `${alertProgress.percent}%`, background: statusColorValue }} />
            </div>
            <div style={{ marginTop: 10 }}>
              {alertProgress.steps.map((s) => (
                <div key={s.name} style={{ color: "#6f4c55", display: "flex", justifyContent: "space-between" }}>
                  <span>{s.name}</span>
                  <span>{s.status}</span>
                </div>
              ))}
            </div>
          </div>

          {sosData && (
            <div style={{ marginTop: 12, color: "#8d3348" }}>
              <strong>{sosData.message}</strong>
            </div>
          )}

          {voiceText && (
            <div style={{ marginTop: 12, color: "#855662" }}>
              <strong>Latest transcript:</strong> "{voiceText}"
            </div>
          )}

          {voiceTranscriptLog.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <strong style={{ color: "#6f4c55" }}>Recent voice snippets</strong>
              <div style={{ marginTop: 8 }}>
                {voiceTranscriptLog.map((t) => (
                  <div key={t.id} style={{ color: "#6f4c55", marginBottom: 6 }}>
                    - {t.transcript}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Smart Auto-Trigger Detection</h3>
          <p style={{ color: "#6f4c55" }}>
            Combines risk score + sensor-like signals to auto-trigger SOS when danger confidence is high.
          </p>
          <div style={{ display: "grid", gap: 8, color: "#6f4c55", marginBottom: 12 }}>
            {Object.keys(autoSignals).map((key) => (
              <label key={key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={Boolean(autoSignals[key])}
                  onChange={(e) => setAutoSignals((prev) => ({ ...prev, [key]: e.target.checked }))}
                />
                {key}
              </label>
            ))}
          </div>
          <button style={{ ...buttonStyle, background: "#f59e0b", color: "#111827" }} onClick={() => runSmartAutoTrigger("manual")}>
            Run Smart Auto-Trigger
          </button>
          {autoTriggerResult && (
            <div style={{ marginTop: 12, color: "#6f4c55" }}>
              <div>
                <strong>Trigger Score:</strong> {autoTriggerResult.triggerScore}/100
              </div>
              <div>
                <strong>Decision:</strong> {autoTriggerResult.action}
              </div>
              <div>
                <strong>Reasons:</strong> {autoTriggerResult.reasons.length > 0 ? autoTriggerResult.reasons.join(", ") : "No strong triggers"}
              </div>
            </div>
          )}
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Live Streaming + Evidence Locker</h3>
          <div style={{ color: "#6f4c55", marginBottom: 10 }}>
            Stream status: <strong>{liveStream.status}</strong> | Stream ID: <strong>{liveStream.streamId || "N/A"}</strong> | Frames:
            {" "}
            <strong>{liveStream.frameCount}</strong>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <button style={{ ...buttonStyle, background: "#22c55e", color: "#111827" }} onClick={startLiveStream}>
              Start Live Stream
            </button>
            <button style={{ ...buttonStyle, background: "#38bdf8", color: "#111827" }} onClick={captureEvidenceFrame}>
              Capture Evidence Frame
            </button>
            <button style={{ ...buttonStyle, background: "#ef4444", color: "white" }} onClick={stopLiveStream}>
              Stop Stream
            </button>
            <button
              style={{ ...buttonStyle, background: "#334155", color: "white", opacity: evidenceRefreshing ? 0.8 : 1 }}
              onClick={fetchEvidenceLocker}
              disabled={evidenceRefreshing}
            >
              {evidenceRefreshing ? "Refreshing..." : "Refresh Locker"}
            </button>
          </div>
          <div style={{ color: "#9b7a82", marginBottom: 8 }}>
            Last updated: {evidenceLastUpdated || "Not yet"}
          </div>
          <label>Evidence Note</label>
          <input style={inputStyle} value={streamNote} onChange={(e) => setStreamNote(e.target.value)} />

          <div style={{ marginTop: 12 }}>
            {evidenceData.length === 0 ? (
              <div style={{ color: "#6f4c55" }}>No evidence records yet.</div>
            ) : (
              evidenceData.slice(0, 6).map((ev) => (
                <div
                  key={ev.evidenceId}
                  style={{
                    border: "1px solid rgba(147,197,253,0.24)",
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 8,
                    color: "#6f4c55",
                    background: "rgba(255,255,255,0.82)"
                  }}
                >
                  <strong>{ev.evidenceId}</strong> | Risk: {ev.riskLevel} | Hash: {ev.hash}
                  <div>{ev.note}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Crowd Alert System</h3>
          <label>Zone</label>
          <input
            style={inputStyle}
            value={crowdInput.zone}
            onChange={(e) => setCrowdInput((prev) => ({ ...prev, zone: e.target.value }))}
          />
          <label>Radius (meters)</label>
          <input
            style={inputStyle}
            type="number"
            min="100"
            value={crowdInput.radiusMeters}
            onChange={(e) => setCrowdInput((prev) => ({ ...prev, radiusMeters: e.target.value }))}
          />
          <label>Alert Message</label>
          <input
            style={inputStyle}
            value={crowdInput.message}
            onChange={(e) => setCrowdInput((prev) => ({ ...prev, message: e.target.value }))}
          />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button style={{ ...buttonStyle, background: "#fb7185", color: "#111827" }} onClick={sendCrowdAlert}>
              Broadcast Crowd Alert
            </button>
            <button
              style={{ ...buttonStyle, background: "#334155", color: "white", opacity: crowdRefreshing ? 0.8 : 1 }}
              onClick={fetchCrowdAlerts}
              disabled={crowdRefreshing}
            >
              {crowdRefreshing ? "Refreshing..." : "Refresh Crowd Feed"}
            </button>
          </div>
          <div style={{ color: "#9b7a82", marginTop: 8 }}>
            Last updated: {crowdLastUpdated || "Not yet"}
          </div>
          <div style={{ marginTop: 12 }}>
            {crowdAlerts.length === 0 ? (
              <div style={{ color: "#6f4c55" }}>No crowd alerts yet.</div>
            ) : (
              crowdAlerts.slice(0, 6).map((a) => (
                <div
                  key={a.alertId}
                  style={{
                    border: "1px solid rgba(147,197,253,0.24)",
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 8,
                    color: "#6f4c55",
                    background: "rgba(255,255,255,0.82)"
                  }}
                >
                  <strong>{a.severity}</strong> - {a.zone} ({a.radiusMeters}m)
                  <div>{a.message}</div>
                  <div>Estimated responders: {a.estimatedResponders}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Instant Legal Guidance</h3>
          <select style={inputStyle} value={legalIssue} onChange={(e) => setLegalIssue(e.target.value)}>
            <option value="harassment">Harassment</option>
            <option value="stalking">Stalking</option>
            <option value="assault">Assault</option>
          </select>
          <button style={{ ...buttonStyle, background: "#059669", color: "white" }} onClick={fetchLegalHelp}>
            Get Legal Help
          </button>

          {legalData && (
            <div style={{ marginTop: 12 }}>
              <p>
                <strong>Applicable sections:</strong> {legalData.sections.join(", ")}
              </p>
              <p>
                <strong>Emergency:</strong> {legalData.emergency} | <strong>Women Helpline:</strong> {legalData.womenHelpline}
              </p>
              <ul>
                {legalData.actions.map((a) => (
                  <li key={a} style={{ color: "#6f4c55", marginBottom: 8 }}>
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Legal Chatbot</h3>
          <div
            style={{
              border: "1px solid rgba(223,173,185,0.42)",
              borderRadius: 10,
              padding: 10,
              minHeight: 140,
              maxHeight: 220,
              overflowY: "auto",
              marginBottom: 10
            }}
          >
            {chatMessages.map((m) => (
              <div
                key={m.id}
                style={{
                  marginBottom: 8,
                  color: m.role === "bot" ? "#8b4f5e" : "#7a4d1f",
                  whiteSpace: "pre-wrap"
                }}
              >
                <strong>{m.role === "bot" ? "LegalBot" : "You"}:</strong> {m.text}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              style={{ ...inputStyle, margin: 0 }}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask: How to file FIR for stalking?"
              onKeyDown={(e) => {
                if (e.key === "Enter") void sendLegalChat();
              }}
            />
            <button style={{ ...buttonStyle, background: "#2563eb", color: "white" }} onClick={sendLegalChat} disabled={chatLoading}>
              {chatLoading ? "Sending..." : "Send"}
            </button>
          </div>
        </div>

        <div style={cardStyle}>
          <h3 style={{ marginTop: 0, color: "#6f3f4b" }}>Risk History (Judge-Friendly)</h3>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button style={{ ...buttonStyle, background: "#334155", color: "white" }} onClick={clearHistory}>
              Clear
            </button>
            <div style={{ color: "#6f4c55" }}>
              Stored records: <strong>{riskHistory.length}</strong>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            {riskHistory.length === 0 ? (
              <div style={{ color: "#6f4c55" }}>Run “Check Risk” or start the 24-hour simulation to fill history.</div>
            ) : (
              riskHistory.map((h) => (
                <div
                  key={h.id}
                  style={{
                    border: "1px solid rgba(147,197,253,0.24)",
                    borderRadius: 12,
                    padding: 12,
                    marginBottom: 10,
                    background: "rgba(255,255,255,0.82)"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <div>
                      <strong style={{ color: riskColor(h.risk.riskLevel) }}>{h.risk.riskLevel}</strong>
                      <div style={{ color: "#6f4c55", marginTop: 4 }}>
                        Score: {h.risk.riskScore}/100 | Hour: {h.payload.hour} | Area: {h.payload.areaType}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ color: "#6f4c55" }}>{new Date(h.timestamp).toLocaleTimeString()}</div>
                      <div style={{ color: "#6f4c55", marginTop: 4 }}>Distress hits: {h.explainability.distressHits}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {error && (
          <div style={{ ...cardStyle, borderColor: "#ef4444", color: "#fca5a5" }}>
            <strong>{error}</strong>
          </div>
        )}
        {refreshMessage && !error && (
          <div style={{ ...cardStyle, borderColor: "#0ea5e9", color: "#bfdbfe" }}>
            <strong>{refreshMessage}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

