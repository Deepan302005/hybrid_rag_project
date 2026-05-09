import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../api";

const Icon = ({ d, size = 20, className = "" }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export default function Auth() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login"); // login, register, forgot
  const [otpStep, setOtpStep] = useState(1); // 1: request, 2: verify, 3: reset
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [simulatedSMS, setSimulatedSMS] = useState(null);
  
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Request Notification Permission on Mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  const sendNotification = (code) => {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("SmartMind Security", {
        body: `Your security code is: ${code}. Do not share this code.`,
        icon: "/favicon.ico",
        tag: "otp-notification"
      });
    }
  };

  const resetStates = () => {
    setError("");
    setSuccess("");
    setPassword("");
    setConfirmPassword("");
    setOtp("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPhone("");
    setOtpStep(1);
    setSimulatedSMS(null);
  };

  const validatePassword = (pwd) => {
    if (pwd.length < 8) return "Password must be at least 8 characters long.";
    if (!/[0-9]/.test(pwd)) return "Password must contain at least one number.";
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) return "Password must contain at least one special character.";
    return null;
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (mode === "register") {
        if (!phone || phone.length < 10) throw new Error("Enter a valid phone number.");
        const pwdError = validatePassword(password);
        if (pwdError) throw new Error(pwdError);
        if (password !== confirmPassword) throw new Error("Passwords do not match!");
        await register(username, password, phone);
        setSuccess("Account created! Please login.");
        setMode("login");
      } else if (mode === "login") {
        await login(username, password);
      } else if (mode === "forgot") {
        const formData = new FormData();
        formData.append("phone", phone);
        
        if (otpStep === 1) {
          if (!phone) throw new Error("Phone number is required.");
          const res = await api.post("/auth/forgot-password", formData);
          if (res.data.real_sms_sent) {
            setSuccess("A real security code has been sent to your physical phone!");
            // Still send a local notification if they are on the browser on their phone
            sendNotification(res.data.otp_simulated);
          } else {
            setSuccess("Simulated OTP sent to your device.");
            if (res.data.otp_simulated) {
              setSimulatedSMS(res.data.otp_simulated);
              sendNotification(res.data.otp_simulated);
            }
          }
          setOtpStep(2);
        } else if (otpStep === 2) {
          if (!otp) throw new Error("OTP is required.");
          formData.append("otp", otp);
          await api.post("/auth/verify-otp", formData);
          setSuccess("OTP verified! Set your new password.");
          setOtpStep(3);
        } else if (otpStep === 3) {
          const pwdError = validatePassword(newPassword);
          if (pwdError) throw new Error(pwdError);
          if (newPassword !== confirmNewPassword) throw new Error("Passwords do not match!");
          
          formData.append("otp", otp);
          formData.append("new_password", newPassword);
          await api.post("/auth/reset-password", formData);
          setSuccess("Password reset successfully! Redirecting to login...");
          setTimeout(() => {
            setMode("login");
            resetStates();
          }, 2000);
        }
      }
    } catch (err) {
      if (err.message === "Network Error") {
        setError("Network Error: Backend is unreachable. Please ensure the server is running on port 8000.");
      } else {
        setError(err.response?.data?.detail || err.message || "Authentication failure.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05070a] flex items-center justify-center px-4 relative overflow-hidden font-sans">
      
      {/* Real-time SMS Simulator */}
      {simulatedSMS && (
        <div className="fixed top-8 right-8 z-[200] animate-in slide-in-from-right-10 duration-500">
          <div className="bg-white/10 backdrop-blur-2xl border border-white/20 rounded-[2rem] p-6 shadow-2xl w-80 relative overflow-hidden group">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500" />
            <div className="flex items-center gap-4 mb-4">
               <div className="w-10 h-10 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <Icon d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" size={16} className="text-white" />
               </div>
               <div>
                  <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Incoming Message</p>
                  <p className="text-xs font-bold text-white">SmartMind Security</p>
               </div>
               <button onClick={() => setSimulatedSMS(null)} className="ml-auto text-slate-500 hover:text-white">
                 <Icon d="M18 6L6 18M6 6l12 12" size={14} />
               </button>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed bg-black/20 p-4 rounded-2xl border border-white/5">
              Your security code is: <span className="text-lg font-black text-emerald-400 tracking-[0.2em]">{simulatedSMS}</span>. Do not share this code.
            </p>
          </div>
        </div>
      )}
      
      {/* Dynamic Background Effects */}
      <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] bg-purple-600/10 blur-[150px] rounded-full animate-pulse" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[800px] h-[800px] bg-blue-600/10 blur-[150px] rounded-full" />
      <div className="absolute top-[40%] left-[30%] w-[400px] h-[400px] bg-cyan-500/5 blur-[120px] rounded-full" />

      <div className="w-full max-w-md relative z-10 animate-in fade-in zoom-in-95 duration-700">
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-[0_0_40px_rgba(79,70,229,0.3)] group hover:scale-110 transition-transform cursor-default">
            <span className="text-white text-3xl font-black italic tracking-tighter">S</span>
          </div>
          <h1 className="text-5xl font-black tracking-tighter mb-2 text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-200 to-slate-500">
            SmartMind
          </h1>
        </div>

        <div className="glass-card bg-white/[0.03] border border-white/10 backdrop-blur-3xl rounded-[3rem] p-10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          {/* Toggle Tabs */}
          {mode !== "forgot" && (
            <div className="flex bg-black/40 rounded-2xl p-1.5 border border-white/5 mb-8">
              {["login", "register"].map((m) => (
                <button
                  key={m}
                  onClick={() => { setMode(m); resetStates(); }}
                  className={`flex-1 py-3 text-[10px] font-black uppercase tracking-[0.2em] transition-all rounded-xl ${mode === m
                    ? "bg-white text-slate-900 shadow-xl scale-[1.02]"
                    : "text-slate-500 hover:text-slate-300"
                    } `}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          {mode === "forgot" && (
            <div className="mb-8 flex items-center justify-between">
               <button onClick={() => { setMode("login"); resetStates(); }} className="p-2 bg-white/5 rounded-xl text-slate-400 hover:text-white transition-all">
                  <Icon d="M19 12H5M12 19l-7-7 7-7" size={16} />
               </button>
               <h2 className="text-sm font-black text-white uppercase tracking-widest">Reset Core</h2>
               <div className="w-8" />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Username Field (Login/Register) */}
            {(mode === "login" || mode === "register") && (
              <div className="space-y-2 group">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 group-focus-within:text-cyan-400 transition-colors">
                  Academic Identity
                </label>
                <div className="relative">
                  <input
                    type="text" value={username} onChange={(e) => setUsername(e.target.value)}
                    required placeholder="Enter your ID"
                    className="w-full bg-black/40 border border-white/10 focus:border-cyan-500/50 focus:ring-4 focus:ring-cyan-500/10 rounded-2xl px-6 py-4 text-sm text-white placeholder-slate-700 outline-none transition-all shadow-inner"
                  />
                  <div className="absolute right-5 top-4 text-slate-700 group-focus-within:text-cyan-500/30">
                    <Icon d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z" size={18} />
                  </div>
                </div>
              </div>
            )}

            {/* Phone Field (Register or Forgot Step 1) */}
            {(mode === "register" || (mode === "forgot" && otpStep === 1)) && (
              <div className="space-y-2 group animate-in slide-in-from-top-2">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1 group-focus-within:text-emerald-400 transition-colors">
                  Contact Number
                </label>
                <div className="relative">
                  <input
                    type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                    required placeholder="Enter phone number"
                    className="w-full bg-black/40 border border-white/10 focus:border-emerald-500/50 focus:ring-4 focus:ring-emerald-500/10 rounded-2xl px-6 py-4 text-sm text-white placeholder-slate-700 outline-none transition-all shadow-inner"
                  />
                  <div className="absolute right-5 top-4 text-slate-700 group-focus-within:text-emerald-500/30">
                    <Icon d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" size={16} />
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Login/Register Password */}
            {(mode === "login" || mode === "register") && (
              <div className="space-y-2 group">
                <div className="flex justify-between items-center px-1">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest group-focus-within:text-purple-400 transition-colors">
                    Passkey
                  </label>
                  {mode === "login" && (
                    <button type="button" onClick={() => { setMode("forgot"); resetStates(); }} className="text-[9px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest transition-all">
                      Lost Key?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                    required placeholder="••••••••"
                    className="w-full bg-black/40 border border-white/10 focus:border-purple-500/50 focus:ring-4 focus:ring-purple-500/10 rounded-2xl px-6 py-4 text-sm text-white placeholder-slate-700 outline-none transition-all shadow-inner"
                  />
                  <div className="absolute right-5 top-4 text-slate-700 group-focus-within:text-purple-500/30">
                    <Icon d="M12 11V7a4 4 0 018 0v4M8 11v10a2 2 0 002 2h4a2 2 0 002-2V11M8 11h8" size={18} />
                  </div>
                </div>
                {mode === "register" && (
                  <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest px-1">
                    Min 8 chars, 1 number, 1 special char
                  </p>
                )}
              </div>
            )}

            {/* Register: Confirm Password */}
            {mode === "register" && (
              <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
                  Validate Passkey
                </label>
                <input
                  type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  required placeholder="Confirm Password"
                  className="w-full bg-black/40 border border-white/10 focus:border-rose-500/50 focus:ring-4 focus:ring-rose-500/10 rounded-2xl px-6 py-4 text-sm text-white placeholder-slate-700 outline-none transition-all shadow-inner"
                />
              </div>
            )}

            {/* Forgot: OTP Input */}
            {mode === "forgot" && otpStep === 2 && (
              <div className="space-y-4 animate-in fade-in zoom-in-95">
                <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl">
                  <p className="text-[10px] font-bold text-indigo-400 leading-relaxed text-center">
                    A security code was generated. For this demo, please retrieve it from the <span className="font-black text-white underline">Backend Console</span>.
                  </p>
                </div>
                <div className="space-y-2 group">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">
                    6-Digit Security Code
                  </label>
                  <input
                    type="text" value={otp} onChange={(e) => setOtp(e.target.value)}
                    required placeholder="000000" maxLength={6}
                    className="w-full bg-black/40 border border-white/10 focus:border-cyan-500/50 rounded-2xl px-6 py-5 text-2xl text-center font-black tracking-[0.5em] text-cyan-400 placeholder-slate-800 outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {/* Forgot: New Password */}
            {mode === "forgot" && otpStep === 3 && (
              <div className="space-y-6 animate-in slide-in-from-bottom-2">
                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    New Passkey
                  </label>
                  <input
                    type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                    required placeholder="Enter new password"
                    className="w-full bg-black/40 border border-white/10 focus:border-emerald-500/50 rounded-2xl px-6 py-4 text-sm text-white outline-none transition-all"
                  />
                  <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest px-1">
                    Min 8 chars, 1 number, 1 special char
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Validate New Passkey
                  </label>
                  <input
                    type="password" value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required placeholder="Confirm new password"
                    className="w-full bg-black/40 border border-white/10 focus:border-rose-500/50 rounded-2xl px-6 py-4 text-sm text-white outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {/* Status Messages */}
            {(error || success) && (
              <div className={`flex items-center gap-4 px-6 py-4 rounded-2xl border animate-in slide-in-from-top-2 duration-500 ${
                success ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-rose-500/10 border-rose-500/20 text-rose-400"
              }`}>
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${success ? "bg-emerald-500/20" : "bg-rose-500/20"}`}>
                  <Icon d={success ? "M20 6L9 17l-5-5" : "M18 6L6 18M6 6l12 12"} size={14} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest leading-tight flex-1">{success || error}</span>
              </div>
            )}

            <button
              disabled={loading}
              className="group relative w-full overflow-hidden rounded-2xl py-5 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-600 via-indigo-600 to-purple-600 group-hover:scale-110 transition-transform duration-500" />
              <span className="relative text-white font-black text-[11px] uppercase tracking-[0.3em]">
                {loading ? "Syncing..." : 
                 mode === "login" ? "Initialize Interface" : 
                 mode === "register" ? "Create Signature" : 
                 otpStep === 1 ? "Request Code" : 
                 otpStep === 2 ? "Verify Access" : "Reset Passkey"}
              </span>
            </button>
          </form>
        </div>

        <p className="text-center mt-10 text-[9px] font-black text-slate-700 uppercase tracking-[0.4em]">
          &copy; MMXXVI SMARTMIND • DISTRIBUTED INTELLIGENCE
        </p>
      </div>
    </div>
  );
}
