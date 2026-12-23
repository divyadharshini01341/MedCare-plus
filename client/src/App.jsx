import { useEffect, useRef, useState } from "react";
import "./App.css";

const API = "http://localhost:5000/api";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const defaultSettings = {
  voice: true,
  voiceRecognition: true,
  medicineReminders: true,
  waterReminders: true,
  waterReminderAmount: 250,
  easyMode: false
};

function App() {
  const [isLogin, setIsLogin] = useState(true);
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("medcareUser")) || null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(
    localStorage.getItem("medcareToken") || ""
  );

  const [page, setPage] = useState("home");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [currentTime, setCurrentTime] = useState(new Date());

  const [medicines, setMedicines] = useState([]);
  const [medicineName, setMedicineName] = useState("");
  const [dosage, setDosage] = useState("");
  const [medicineDate, setMedicineDate] = useState(today());
  const [medicineTime, setMedicineTime] = useState("09:00");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [medicineMessage, setMedicineMessage] = useState("");

  const [wellness, setWellness] = useState({
    date: today(),
    waterGoal: 2000,
    waterIntake: 0,
    mood: "Okay",
    moodNote: ""
  });

  const [wellnessMessage, setWellnessMessage] = useState("");

  const [settings, setSettings] = useState(() => {
    try {
      return {
        ...defaultSettings,
        ...JSON.parse(localStorage.getItem("medcareSettings") || "{}")
      };
    } catch {
      return defaultSettings;
    }
  });

  const [voiceText, setVoiceText] = useState("");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [notificationPermission, setNotificationPermission] = useState(
    "Notification" in window ? Notification.permission : "unsupported"
  );

  const recognitionRef = useRef(null);
  const lastWaterReminderRef = useRef(Date.now());
  const notifiedMedicinesRef = useRef(new Set());

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  };

  // Safely read server responses.
  const readResponse = async (response) => {
    const text = await response.text();

    try {
      return text ? JSON.parse(text) : {};
    } catch {
      if (text.trim().startsWith("<")) {
        throw new Error(
          "The server returned an HTML page instead of JSON. Check the backend and API route."
        );
      }

      throw new Error("The server returned an invalid response.");
    }
  };

  // Live date and clock.
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Spoken response.
  const speak = (text) => {
    if (!settings.voice || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";

    window.speechSynthesis.speak(utterance);
  };

  // Load medicines.
  const loadMedicines = async () => {
    if (!token) return;

    try {
      const response = await fetch(`${API}/medicines`, { headers });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Could not load medicines");
      }

      setMedicines(Array.isArray(data) ? data : []);
    } catch (error) {
      setMedicineMessage(error.message);
    }
  };

  // Load daily wellness information.
  const loadWellness = async () => {
    if (!token) return;

    try {
      const response = await fetch(
        `${API}/wellness?date=${today()}`,
        { headers }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Could not load wellness data");
      }

      setWellness({
        date: today(),
        waterGoal: data.waterGoal ?? 2000,
        waterIntake: data.waterIntake ?? 0,
        mood: data.mood ?? "Okay",
        moodNote: data.moodNote ?? ""
      });
    } catch (error) {
      setWellnessMessage(error.message);
    }
  };

  useEffect(() => {
    if (token) {
      loadMedicines();
      loadWellness();
    }
  }, [token]);

  // Save settings.
  useEffect(() => {
    localStorage.setItem("medcareSettings", JSON.stringify(settings));
  }, [settings]);

  // Save water and mood information.
  const saveWellness = async (updated) => {
    const next = {
      ...wellness,
      ...updated,
      date: today()
    };

    setWellness(next);
    setWellnessMessage("");

    try {
      const response = await fetch(`${API}/wellness`, {
        method: "PUT",
        headers,
        body: JSON.stringify(next)
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Could not save wellness data");
      }

      setWellness({
        date: today(),
        waterGoal: data.waterGoal ?? next.waterGoal,
        waterIntake: data.waterIntake ?? next.waterIntake,
        mood: data.mood ?? next.mood,
        moodNote: data.moodNote ?? next.moodNote
      });

      setWellnessMessage("Saved successfully!");
    } catch (error) {
      setWellnessMessage(error.message);
    }
  };

  // Login and registration.
  const handleAuth = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const endpoint = isLogin ? "login" : "register";

      const body = isLogin
        ? { email, password }
        : { name, email, password };

      const response = await fetch(`${API}/users/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed");
      }

      if (!data.token) {
        throw new Error("Account created. Please log in.");
      }

      localStorage.setItem("medcareToken", data.token);
      localStorage.setItem(
        "medcareUser",
        JSON.stringify(data.user || { name })
      );

      setToken(data.token);
      setUser(data.user || { name });
      setMessage("");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Logout.
  const logout = () => {
    localStorage.removeItem("medcareToken");
    localStorage.removeItem("medcareUser");

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    setToken("");
    setUser(null);
    setPage("home");
    setMedicines([]);
  };

  // Reset medicine form.
  const resetMedicineForm = () => {
    setMedicineName("");
    setDosage("");
    setMedicineDate(today());
    setMedicineTime("09:00");
    setNotes("");
    setEditingId(null);
  };

  // Add or update medicine.
  const saveMedicine = async (event) => {
    event.preventDefault();
    setMedicineMessage("");

    const medicine = {
      medicineName,
      dosage,
      date: medicineDate,
      time: medicineTime,
      notes
    };

    try {
      const response = await fetch(
        editingId
          ? `${API}/medicines/${editingId}`
          : `${API}/medicines`,
        {
          method: editingId ? "PUT" : "POST",
          headers,
          body: JSON.stringify(medicine)
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Could not save medicine");
      }

      setMedicineMessage(
        editingId ? "Medicine updated!" : "Medicine added!"
      );

      resetMedicineForm();
      await loadMedicines();
    } catch (error) {
      setMedicineMessage(error.message);
    }
  };

  // Edit medicine.
  const editMedicine = (medicine) => {
    setEditingId(medicine._id);
    setMedicineName(medicine.medicineName);
    setDosage(medicine.dosage || "");

    const d = new Date(medicine.date);

    setMedicineDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    );

    setMedicineTime(medicine.time || "09:00");
    setNotes(medicine.notes || "");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Update Taken / Undo status.
  const updateMedicineStatus = async (medicine, status) => {
    try {
      const response = await fetch(
        `${API}/medicines/${medicine._id}`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({ status })
        }
      );

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Could not update medicine");
      }

      await loadMedicines();
    } catch (error) {
      setMedicineMessage(error.message);
    }
  };

  // Delete medicine.
  const deleteMedicine = async (id) => {
    if (!window.confirm("Delete this medicine reminder?")) return;

    try {
      const response = await fetch(`${API}/medicines/${id}`, {
        method: "DELETE",
        headers
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.message || "Could not delete medicine");
      }

      await loadMedicines();
    } catch (error) {
      setMedicineMessage(error.message);
    }
  };

  // Voice recognition.
  const startVoice = () => {
    if (!settings.voiceRecognition) {
      setVoiceMessage(
        "Voice recognition is turned off. Enable it in Settings."
      );
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceMessage(
        "Voice recognition is not supported in this browser. Try Google Chrome."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setVoiceMessage("Listening... speak now.");
    };

    recognition.onerror = () => {
      setVoiceMessage("Microphone error. Please try again.");
    };

    recognition.onresult = (event) => {
      const command =
        event.results[0][0].transcript.toLowerCase();

      setVoiceText(command);
      handleVoiceCommand(command);
    };

    recognition.onend = () => {
      setVoiceMessage((current) =>
        current === "Listening... speak now."
          ? "Listening stopped."
          : current
      );
    };

    recognition.start();
  };

  // Understand voice commands.
  const handleVoiceCommand = (command) => {
    let reply = "Sorry, I did not understand that command.";

    if (command.includes("medicine")) {
      setPage("medicines");
      reply = "Opening your medicine reminders.";
    } else if (
      command.includes("water") &&
      (command.includes("add") || command.includes("drink"))
    ) {
      saveWellness({
        waterIntake: wellness.waterIntake + 250
      });

      reply = "I added 250 millilitres to your water tracker.";
    } else if (command.includes("water")) {
      setPage("water");
      reply = `You have recorded ${wellness.waterIntake} millilitres of water today.`;
    } else if (command.includes("mood")) {
      setPage("mood");
      reply = "Opening your daily mood tracker.";
    } else if (command.includes("setting")) {
      setPage("settings");
      reply = "Opening settings.";
    } else if (
      command.includes("health") ||
      command.includes("progress")
    ) {
      setPage("health");
      reply = "Opening your daily wellness summary.";
    } else if (
      command.includes("home") ||
      command.includes("dashboard")
    ) {
      setPage("home");
      reply = "Opening your dashboard.";
    }

    setVoiceMessage(reply);
    speak(reply);
  };

  // Medicine status calculation.
  const dueStatus = (medicine) => {
    if (medicine.status === "Taken") return "Taken";

    const medicineDate = new Date(medicine.date);

    const medicineDay = [
      medicineDate.getFullYear(),
      String(medicineDate.getMonth() + 1).padStart(2, "0"),
      String(medicineDate.getDate()).padStart(2, "0")
    ].join("-");

    if (medicineDay < today()) return "Missed";
    if (medicineDay > today()) return "Upcoming";

    const now = new Date();

    const scheduled = new Date(
      `${today()}T${medicine.time || "00:00"}`
    );

    if (scheduled < now) return "Due Now";

    return "Upcoming";
  };

  // Water progress.
  const waterPercent = Math.min(
    100,
    Math.round(
      (wellness.waterIntake / Math.max(1, wellness.waterGoal)) * 100
    )
  );

  // Today's medicines only.
  const todayMedicines = medicines.filter((medicine) => {
    const d = new Date(medicine.date);

    const date = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");

    return date === today();
  });

  const takenCount = todayMedicines.filter(
    (medicine) => medicine.status === "Taken"
  ).length;

  const progress = todayMedicines.length
    ? Math.round((takenCount / todayMedicines.length) * 100)
    : 0;

  const overallProgress = todayMedicines.length
    ? Math.round((progress + waterPercent) / 2)
    : waterPercent;

  // Browser notifications.
  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");
      setReminderMessage(
        "Notifications are not supported in this browser."
      );
      return;
    }

    const permission = await Notification.requestPermission();

    setNotificationPermission(permission);

    if (permission === "granted") {
      setReminderMessage("Notifications enabled successfully!");
    } else {
      setReminderMessage(
        "Please allow notifications in your browser settings."
      );
    }
  };

  const sendNotification = (title, body) => {
    setReminderMessage(body);

    if (
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification(title, { body });
    }

    speak(body);
  };

  // Hourly water and medicine reminders.
  useEffect(() => {
    if (!token) return;

    const checkReminders = () => {
      const now = new Date();

      if (settings.waterReminders) {
        const oneHour = 60 * 60 * 1000;

        if (
          Date.now() - lastWaterReminderRef.current >= oneHour
        ) {
          const amount = settings.waterReminderAmount || 250;

          sendNotification(
            "💧 MedCare+ Water Reminder",
            `It's time to drink water. Please drink ${amount} ml of water.`
          );

          lastWaterReminderRef.current = Date.now();
        }
      }

      if (settings.medicineReminders) {
        medicines.forEach((medicine) => {
          if (medicine.status === "Taken") return;

          const d = new Date(medicine.date);

          const medicineDay = [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, "0"),
            String(d.getDate()).padStart(2, "0")
          ].join("-");

          const medicineTime = medicine.time || "00:00";

          const currentMinute =
            `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

          const reminderKey =
            `${medicine._id}-${medicineDay}-${medicineTime}`;

          if (
            medicineDay === today() &&
            medicineTime === currentMinute &&
            !notifiedMedicinesRef.current.has(reminderKey)
          ) {
            notifiedMedicinesRef.current.add(reminderKey);

            sendNotification(
              "💊 MedCare+ Medicine Reminder",
              `It's time to take ${medicine.medicineName}, ${medicine.dosage}.`
            );
          }
        });
      }
    };

    const timer = setInterval(checkReminders, 30000);

    return () => clearInterval(timer);
  }, [token, settings, medicines]);

  const navItems = [
    ["home", "🏠", "Dashboard"],
    ["medicines", "💊", "Medicines"],
    ["water", "💧", "Water Tracker"],
    ["voice", "🎙️", "Voice Assistant"],
    ["health", "❤️", "Health Progress"],
    ["mood", "😊", "Daily Mood"],
    ["settings", "⚙️", "Settings"]
  ];

  // LOGIN / REGISTER PAGE.
  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-logo">💙</div>

          <h1>MedCare+</h1>

          <p className="auth-subtitle">
            Your Personal Health Companion
          </p>

          <div className="auth-tabs">
            <button
              className={isLogin ? "active" : ""}
              onClick={() => {
                setIsLogin(true);
                setMessage("");
              }}
            >
              Login
            </button>

            <button
              className={!isLogin ? "active" : ""}
              onClick={() => {
                setIsLogin(false);
                setMessage("");
              }}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth}>
            {!isLogin && (
              <label className="field">
                Full name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </label>
            )}

            <label className="field">
              Email address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </label>

            <label className="field">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </label>

            {message && (
              <p className="notice error">{message}</p>
            )}

            <button
              className="primary-btn full-btn"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : isLogin
                  ? "Login to MedCare+"
                  : "Create Account"}
            </button>
          </form>

          <p className="auth-foot">
            Care for yourself, every day. 💙
          </p>
        </div>
      </div>
    );
  }

  // MAIN APPLICATION.
  return (
    <div
      className={
        settings.easyMode
          ? "app-shell easy-mode"
          : "app-shell"
      }
    >
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span>💙</span>

          <div>
            <strong>MedCare+</strong>
            <small>Health companion</small>
          </div>
        </div>

        <nav className="side-nav">
          {navItems.map(([id, icon, label]) => (
            <button
              key={id}
              className={
                page === id
                  ? "nav-item selected"
                  : "nav-item"
              }
              onClick={() => setPage(id)}
            >
              <span>{icon}</span>
              {label}
            </button>
          ))}
        </nav>

        <button className="logout-btn" onClick={logout}>
          ↪ Logout
        </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-small">
              YOUR PERSONAL HEALTH COMPANION
            </span>
            <h2>MedCare+ 💙</h2>
            <p>
              {currentTime.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
              {" · "}
              {currentTime.toLocaleTimeString("en-IN")}
            </p>
          </div>

          <div className="profile-chip">
            👋 <strong>{user?.name || "Welcome"}</strong>
          </div>
        </header>

        {page === "home" && (
          <section>
            <div className="welcome-banner">
              <div>
                <p>Welcome back!</p>
                <h1>{user?.name || "Take care of yourself"} 💙</h1>
                <span>Your daily wellness journey starts here.</span>
              </div>
              <div className="welcome-art">🌷</div>
            </div>

            <h2 className="section-heading">Your Health Dashboard</h2>

            <div className="dashboard-grid">
              {[
                ["medicines", "💊", "Medicine Reminder", `${todayMedicines.length} medicines today`],
                ["water", "💧", "Water Tracker", `${waterPercent}% completed`],
                ["voice", "🎙️", "Voice Assistant", "Speak to your assistant"],
                ["health", "❤️", "Health Progress", `${overallProgress}% overall progress`],
                ["mood", "😊", "Daily Mood", wellness.mood],
                ["settings", "⚙️", "Settings", "Manage your reminders"]
              ].map(([id, icon, title, description]) => (
                <button
                  className={`feature-card ${id}-card`}
                  key={id}
                  onClick={() => setPage(id)}
                >
                  <span className="feature-icon">{icon}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <strong>Open →</strong>
                </button>
              ))}
            </div>
          </section>
        )}

        {page === "medicines" && (
          <section className="content-section">
            <div className="page-heading">
              <h1>💊 Medicine Reminder</h1>
              <p>Manage your medicine schedule.</p>
            </div>

            <div className="content-card">
              <h2>{editingId ? "Edit Medicine" : "Add New Medicine"}</h2>

              <form className="medicine-form" onSubmit={saveMedicine}>
                <label className="field">
                  Medicine name
                  <input value={medicineName} onChange={e => setMedicineName(e.target.value)} required />
                </label>

                <label className="field">
                  Dosage
                  <input value={dosage} onChange={e => setDosage(e.target.value)} placeholder="1 tablet" required />
                </label>

                <label className="field">
                  Date
                  <input type="date" value={medicineDate} onChange={e => setMedicineDate(e.target.value)} required />
                </label>

                <label className="field">
                  Time
                  <input type="time" value={medicineTime} onChange={e => setMedicineTime(e.target.value)} required />
                </label>

                <label className="field full-field">
                  Notes
                  <input value={notes} onChange={e => setNotes(e.target.value)} />
                </label>

                <div className="form-actions full-field">
                  <button className="primary-btn" type="submit">
                    {editingId ? "Update Medicine" : "+ Add Medicine"}
                  </button>
                  {editingId && (
                    <button className="secondary-btn" type="button" onClick={resetMedicineForm}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              {medicineMessage && <p className="notice">{medicineMessage}</p>}
            </div>

            <div className="content-card">
              <h2>Today's and Upcoming Medicines</h2>

              {medicines.length === 0 ? (
                <p className="empty-state">No medicine reminders added yet.</p>
              ) : (
                <div className="medicine-list">
                  {medicines.map(medicine => {
                    const status = dueStatus(medicine);
                    return (
                      <div className="medicine-item" key={medicine._id}>
                        <div className="medicine-symbol">💊</div>

                        <div className="medicine-info">
                          <h3>{medicine.medicineName}</h3>
                          <p>
                            {medicine.dosage} · {new Date(medicine.date).toLocaleDateString("en-IN")} · {medicine.time}
                          </p>
                          {medicine.notes && <small>{medicine.notes}</small>}
                          <span className={`status-pill ${status.toLowerCase().replace(" ", "-")}`}>
                            {status}
                          </span>
                        </div>

                        <div className="medicine-actions">
                          {medicine.status === "Taken" ? (
                            <button
                              className="small-action"
                              onClick={() => updateMedicineStatus(medicine, "Upcoming")}
                            >
                              ↶ Undo Taken
                            </button>
                          ) : (
                            <button
                              className="small-action take-action"
                              onClick={() => updateMedicineStatus(medicine, "Taken")}
                            >
                              ✓ Mark Taken
                            </button>
                          )}

                          <button className="small-action" onClick={() => editMedicine(medicine)}>
                            Edit
                          </button>

                          <button className="small-action delete-action" onClick={() => deleteMedicine(medicine._id)}>
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {page === "water" && (
          <section className="content-section">
            <div className="page-heading">
              <h1>💧 Water Tracker</h1>
              <p>Track your daily water intake.</p>
            </div>

            <div className="content-card water-panel">
              <div className="water-circle" style={{ "--water-progress": `${waterPercent}%` }}>
                <div>
                  <strong>{waterPercent}%</strong>
                  <span>Completed</span>
                </div>
              </div>

              <h2>{wellness.waterIntake} ml <span>of {wellness.waterGoal} ml</span></h2>
              <p>Today's water intake</p>

              <div className="progress-track">
                <div style={{ width: `${waterPercent}%` }} />
              </div>

              <div className="water-buttons">
                <button className="primary-btn" onClick={() => saveWellness({ waterIntake: wellness.waterIntake + 250 })}>+ 250 ml</button>
                <button className="secondary-btn" onClick={() => saveWellness({ waterIntake: wellness.waterIntake + 500 })}>+ 500 ml</button>
                <button className="secondary-btn" onClick={() => saveWellness({ waterIntake: 0 })}>Reset today</button>
              </div>

              <label className="field goal-field">
                Daily water goal (ml)
                <input
                  type="number"
                  min="250"
                  value={wellness.waterGoal}
                  onChange={e => setWellness({ ...wellness, waterGoal: Number(e.target.value) })}
                  onBlur={() => saveWellness({ waterGoal: wellness.waterGoal })}
                />
              </label>

              {wellnessMessage && <p className="notice">{wellnessMessage}</p>}
            </div>
          </section>
        )}

        {page === "voice" && (
          <section className="content-section">
            <div className="page-heading">
              <h1>🎙️ Voice Assistant</h1>
              <p>Talk to your MedCare+ assistant.</p>
            </div>

            <div className="content-card voice-panel">
              <div className="voice-orb">🎤</div>
              <h2>How can I help you?</h2>
              <p>Tap the microphone and speak a command.</p>

              <button className="primary-btn mic-btn" onClick={startVoice}>
                🎙️ Start Listening
              </button>

              {voiceText && <p>You said: “{voiceText}”</p>}
              {voiceMessage && <p className="notice">{voiceMessage}</p>}

              <div className="command-list">
                <strong>Try saying:</strong>
                <span>Open medicine</span>
                <span>Open water tracker</span>
                <span>Add water</span>
                <span>Open my mood</span>
                <span>Show health progress</span>
                <span>Open settings</span>
              </div>
            </div>
          </section>
        )}

        {page === "health" && (
          <section className="content-section">
            <div className="page-heading">
              <h1>❤️ Health Progress</h1>
              <p>Your daily wellness summary.</p>
            </div>

            <div className="dashboard-grid">
              <div className="stat-card">
                <span>💊</span>
                <h3>Medicines Taken</h3>
                <strong>{takenCount} / {todayMedicines.length}</strong>
              </div>

              <div className="stat-card">
                <span>💧</span>
                <h3>Water Intake</h3>
                <strong>{waterPercent}%</strong>
                <p>{wellness.waterIntake} ml of {wellness.waterGoal} ml</p>
              </div>

              <div className="stat-card">
                <span>❤️</span>
                <h3>Overall Progress</h3>
                <strong>{overallProgress}%</strong>
              </div>

              <div className="stat-card">
                <span>😊</span>
                <h3>Today's Mood</h3>
                <strong>{wellness.mood}</strong>
              </div>
            </div>

            <div className="content-card">
              <h2>Daily Health Progress Graph</h2>

              <div className="health-chart">
                <div className="chart-row">
                  <span>Medicine completion</span>
                  <div className="progress-track">
                    <div style={{ width: `${progress}%` }} />
                  </div>
                  <strong>{progress}%</strong>
                </div>

                <div className="chart-row">
                  <span>Water goal completion</span>
                  <div className="progress-track">
                    <div style={{ width: `${waterPercent}%` }} />
                  </div>
                  <strong>{waterPercent}%</strong>
                </div>

                <div className="chart-row">
                  <span>Overall completion</span>
                  <div className="progress-track">
                    <div style={{ width: `${overallProgress}%` }} />
                  </div>
                  <strong>{overallProgress}%</strong>
                </div>
              </div>

              <p>
                Your overall percentage is an average of medicine completion and water goal completion.
              </p>
              <small>This is a wellness tracking summary, not a medical diagnosis.</small>
            </div>
          </section>
        )}

        {page === "mood" && (
          <section className="content-section">
            <div className="page-heading">
              <h1>😊 Daily Mood</h1>
              <p>How are you feeling today?</p>
            </div>

            <div className="content-card mood-panel">
              <h2>Select your mood</h2>

              <div className="mood-options">
                {[
                  ["Happy", "😄"],
                  ["Calm", "😌"],
                  ["Okay", "🙂"],
                  ["Sad", "😔"],
                  ["Stressed", "😣"]
                ].map(([mood, emoji]) => (
                  <button
                    key={mood}
                    className={wellness.mood === mood ? "mood-option chosen" : "mood-option"}
                    onClick={() => setWellness({ ...wellness, mood })}
                  >
                    <span>{emoji}</span>
                    {mood}
                  </button>
                ))}
              </div>

              <label className="field">
                Write something about your day
                <textarea
                  rows="4"
                  value={wellness.moodNote}
                  onChange={e => setWellness({ ...wellness, moodNote: e.target.value })}
                  placeholder="Write a few words..."
                />
              </label>

              <button
                className="primary-btn"
                onClick={() => saveWellness({
                  mood: wellness.mood,
                  moodNote: wellness.moodNote
                })}
              >
                Save Today's Mood
              </button>

              {wellnessMessage && <p className="notice">{wellnessMessage}</p>}
            </div>
          </section>
        )}

        {page === "settings" && (
          <section className="content-section">
            <div className="page-heading">
              <h1>⚙️ Settings</h1>
              <p>Personalise your MedCare+ experience.</p>
            </div>

            <div className="content-card settings-panel">
              {[
                ["voice", "🔊", "Spoken Responses", "Allow the assistant to speak replies."],
                ["voiceRecognition", "🎙️", "Voice Recognition", "Turn microphone voice commands on or off."],
                ["medicineReminders", "💊", "Medicine Reminders", "Show medicine alerts while MedCare+ is open."],
                ["waterReminders", "💧", "Hourly Water Reminders", "Receive a reminder every hour while the app is open."],
                ["easyMode", "🔎", "Easy Mode", "Use larger controls and simpler display."]
              ].map(([key, icon, title, description]) => (
                <div className="setting-row" key={key}>
                  <span className="setting-icon">{icon}</span>
                  <div className="setting-copy">
                    <strong>{title}</strong>
                    <p>{description}</p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={Boolean(settings[key])}
                      onChange={e => setSettings({ ...settings, [key]: e.target.checked })}
                    />
                    <span className="slider" />
                  </label>
                </div>
              ))}

              <div className="setting-row">
                <span className="setting-icon">🥤</span>
                <div className="setting-copy">
                  <strong>Water reminder amount</strong>
                  <p>Choose how much water to drink at each reminder.</p>
                </div>
                <select
                  value={settings.waterReminderAmount}
                  onChange={e => setSettings({
                    ...settings,
                    waterReminderAmount: Number(e.target.value)
                  })}
                >
                  <option value={250}>250 ml</option>
                  <option value={500}>500 ml</option>
                </select>
              </div>

              <button className="secondary-btn" onClick={enableNotifications}>
                🔔 Enable Browser Notifications
              </button>

              <p className="settings-note">
                Notification permission: {notificationPermission}
              </p>
              {reminderMessage && <p className="notice">{reminderMessage}</p>}

              <p className="settings-note">
                Reminders run while MedCare+ is open. Browser notifications and spoken reminders may not work after the browser or app is closed.
              </p>
            </div>
          </section>
        )}

        <footer className="app-footer">
          MedCare+ · Take care of yourself, every day 💙
        </footer>
      </main>
    </div>
  );
}

export default App;