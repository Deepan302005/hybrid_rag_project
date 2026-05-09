import { useState, useEffect, useRef } from "react";
import { jsPDF } from "jspdf";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const icons = {
  chat: "M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z",
  quiz: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2",
  summarize: "M4 6h16M4 10h16M4 14h10",
  docs: "M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z M13 2v7h7",
  chart: "M18 20V10M12 20V4M6 20v-6",
  about: "M12 16V12M12 8H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  mic: "M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z M19 10v2a7 7 0 01-14 0v-2M12 18v4M8 22h8",
  sparkle: "M12 3l1.912 5.886L21 10.8l-5.088 1.914L14 18.6l-1.912-5.886L7 10.8l5.088-1.914z",
  upload: "M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  download: "M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3",
  trash: "M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2",
};

const Icon = ({ d, size = 20, className = "" }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const Badge = ({ children, variant = "default" }) => {
  const styles = {
    default: "bg-slate-800 text-slate-400 border-slate-700",
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    purple: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    cyan: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    rose: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  };
  return (
    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border ${styles[variant]}`}>
      {children}
    </span>
  );
};

const Spinner = ({ size = 20 }) => (
  <div className="animate-spin" style={{ width: size, height: size }}>
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2V6M12 18V22M6 12H2M22 12H18M19.07 4.93L16.24 7.76M7.76 16.24L4.93 19.07M19.07 19.07L16.24 16.24M7.76 7.76L4.93 4.93" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  </div>
);

const getRandomBeautifulColor = () => {
  const hues = [200, 210, 220, 260, 280, 300, 320, 340, 10, 160]; // Curated beautiful hues
  const hue = hues[Math.floor(Math.random() * hues.length)];
  return `hsl(${hue}, 75%, 65%)`;
};

const GradientBtn = ({ children, onClick, disabled, variant = "primary", className = "" }) => {
  const base = "relative overflow-hidden flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] transition-all active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none group ";
  const styles = {
    primary: "bg-white text-slate-900 shadow-xl shadow-white/10 hover:bg-slate-50 hover:shadow-white/20",
    secondary: "bg-gradient-to-br from-purple-600 to-indigo-700 text-white shadow-xl shadow-purple-500/20 hover:scale-[1.02]",
    ghost: "bg-slate-900/50 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800",
  };
  return (
    <button onClick={onClick} disabled={disabled} className={base + styles[variant] + " " + className}>
      {children}
    </button>
  );
};

// ─── Page Sections ────────────────────────────────────────────────────────

const ChatBubble = ({ msg, uiMode }) => {
  const isUser = msg.role === "user";
  const speak = (text) => {
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className={`flex gap-4 ${isUser ? "flex-row-reverse" : "flex-row"} mb-6 animate-float`}>
      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xs font-black shadow-xl ${isUser ? "bg-gradient-to-br from-purple-500 to-indigo-600 text-white" : "bg-gradient-to-br from-emerald-500 to-cyan-600 text-white"}`}>
        {isUser ? "ME" : "AI"}
      </div>
      <div className={`max-w-[80%] group relative ${isUser ? "text-right" : "text-left"}`}>
        <div className={`px-6 py-4 rounded-[2rem] text-sm leading-relaxed shadow-lg transition-all ${isUser ? (uiMode === "dark" ? "bg-slate-800 text-slate-100 rounded-tr-none" : "bg-slate-700 text-white rounded-tr-none") : (uiMode === "dark" ? "bg-slate-900/60 border border-slate-800 text-slate-200 backdrop-blur-xl rounded-tl-none" : "bg-white border-slate-200 text-slate-800 rounded-tl-none")}`}>
          <div className="prose prose-invert prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: msg.content.replace(/\n/g, '<br/>') }} />
          {msg.meta && (
            <div className="mt-4 pt-4 border-t border-slate-800 space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="emerald">{msg.meta.confidence}% Confidence</Badge>
                {msg.meta.sources?.map((s, idx) => (
                  <Badge key={idx} variant="purple">Source: {s}</Badge>
                ))}
              </div>
              {msg.meta.snippets && msg.meta.snippets.length > 0 && (
                <div className="bg-slate-950/50 rounded-xl p-4 border border-slate-800/60">
                  <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Icon d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" size={12} />
                    Verified Document Snippets
                  </p>
                  <div className="space-y-3">
                    {msg.meta.snippets.map((snip, idx) => (
                      <div key={idx} className={`text-[11px] italic leading-relaxed border-l-2 border-purple-500/30 pl-3 ${uiMode === "dark" ? "text-slate-400" : "text-slate-600 font-medium"}`}>
                        "{snip.length > 150 ? snip.substring(0, 150) + "..." : snip}"
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        {!isUser && (
          <button onClick={() => speak(msg.content)} className="absolute -right-10 top-2 p-2 text-slate-600 hover:text-cyan-400 transition-all opacity-0 group-hover:opacity-100">
            <Icon d="M11 5L6 9H2v6h4l5 4V5z M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07" size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

const QuizDisplay = ({ quiz, flashcards, mode, loading, uiMode, onComplete }) => {
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes for 10 questions

  useEffect(() => {
    if (quiz && score === null && timeLeft > 0) {
      const timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
      return () => clearInterval(timer);
    }
  }, [quiz, score, timeLeft]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleDownloadPDF = () => {
    if (!quiz) return;
    const doc = new jsPDF();
    let y = 20;

    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42); // Slate-900
    doc.text("AI Assessment Report", 20, y);
    y += 10;
    
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // Slate-500
    doc.text(`Generated on ${new Date().toLocaleString()}`, 20, y);
    y += 15;

    doc.setFontSize(14);
    doc.setTextColor(79, 70, 229); // indigo-600
    doc.text(`Overall Score: ${score} / ${quiz.mcq.length}`, 20, y);
    y += 20;

    quiz.mcq.forEach((q, i) => {
      if (y > 260) { doc.addPage(); y = 20; }
      
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59); // Slate-800
      doc.setFont(undefined, 'bold');
      const qLines = doc.splitTextToSize(`${i + 1}. ${q.question}`, 170);
      doc.text(qLines, 20, y);
      y += (qLines.length * 6) + 4;

      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105); // Slate-600
      q.options.forEach(opt => {
        if (y > 275) { doc.addPage(); y = 20; }
        doc.text(`- ${opt}`, 25, y);
        y += 7;
      });

      y += 4;
      doc.setFont(undefined, 'bold');
      const userAnswer = answers[i] || "Not Answered";
      const isCorrect = userAnswer === q.answer;
      
      if (isCorrect) doc.setTextColor(16, 185, 129); // emerald-500
      else doc.setTextColor(244, 63, 94); // rose-500
      
      doc.text(`Your Answer: ${userAnswer} | Correct: ${q.answer}`, 20, y);
      y += 7;
      
      doc.setFont(undefined, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139); // Slate-500
      const expLines = doc.splitTextToSize(`Explanation: ${q.explanation}`, 170);
      doc.text(expLines, 20, y);
      y += (expLines.length * 5) + 12;
    });

    doc.save(`Quest_Result_${new Date().getTime()}.pdf`);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20 gap-6">
      <div className={`w-16 h-16 border-4 border-t-purple-500 rounded-full animate-spin ${uiMode === "dark" ? "border-purple-500/20" : "border-purple-500/10"}`} />
      <p className={`font-black uppercase tracking-[0.3em] text-[10px] ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>AI Assessment in Progress...</p>
    </div>
  );

  if (mode === "flashcards" && flashcards && Array.isArray(flashcards)) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-20">
        {flashcards.map((card, i) => (
          <div key={i} className="flashcard-h h-48 group perspective">
            <div className="relative w-full h-full transition-transform duration-700 preserve-3d group-hover:rotate-y-180">
              <div className={`absolute inset-0 border rounded-3xl p-8 flex flex-col items-center justify-center text-center backface-hidden backdrop-blur-xl shadow-lg ${uiMode === "dark" ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200"}`}>
                <Badge variant="purple" className="mb-4">Concept</Badge>
                <p className={`font-bold ${uiMode === "dark" ? "text-slate-100" : "text-slate-900"}`}>{card.front}</p>
              </div>
              <div className="absolute inset-0 bg-gradient-to-br from-purple-600 to-indigo-700 rounded-3xl p-8 flex items-center justify-center text-center rotate-y-180 backface-hidden shadow-2xl">
                <p className="text-white text-sm leading-relaxed font-medium">{card.back}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  const checkQuiz = () => {
    let s = 0;
    const weakPoints = [];
    quiz.mcq.forEach((q, i) => { 
      if (answers[i] === q.answer) {
        s++; 
      } else {
        weakPoints.push(q.question.split(" ").slice(0, 3).join(" "));
      }
    });
    setScore(s);
    if (onComplete) onComplete(s, quiz.mcq.length, weakPoints);
  };

  if (mode === "quiz" && quiz && quiz.mcq) {
    const getGrade = (s) => {
      const pct = (s / quiz.mcq.length) * 100;
      if (pct >= 90) return { title: "ACADEMIC LEGEND", color: "text-emerald-400" };
      if (pct >= 70) return { title: "STUDY MASTER", color: "text-cyan-400" };
      if (pct >= 50) return { title: "COMPETENT SCHOLAR", color: "text-purple-400" };
      return { title: "REVIEW REQUIRED", color: "text-rose-400" };
    };

    return (
      <div className="space-y-8 pb-20">
        <div className={`flex items-center justify-between border p-6 rounded-3xl sticky top-4 z-30 backdrop-blur-xl shadow-xl transition-all ${uiMode === "dark" ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200"}`}>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Assessment Timer</span>
          </div>
          <div className="flex items-center gap-6">
            {score !== null && <span className={`text-xs font-black uppercase tracking-widest ${getGrade(score).color}`}>{getGrade(score).title}</span>}
            <span className={`text-2xl font-black ${timeLeft < 60 ? "text-rose-500 animate-pulse" : (uiMode === "dark" ? "text-white" : "text-slate-900")}`}>
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>

        {quiz.mcq.map((q, i) => (
          <div key={i} className={`border p-8 rounded-[2.5rem] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-4 shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800/60" : "bg-white border-slate-200"}`}>
            <div className="flex items-start gap-4 mb-6">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs bg-purple-500/20 text-purple-400">{i+1}</div>
              <p className={`font-bold text-lg leading-relaxed ${uiMode === "dark" ? "text-slate-200" : "text-slate-900"}`}>{q.question}</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {q.options.map(opt => {
                const key = opt.split(":")[0];
                const isSelected = answers[i] === key;
                const isCorrect = key === q.answer;
                const showResult = score !== null || isSelected;
                
                let btnStyle = uiMode === "dark" ? "bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-600" : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-400 shadow-sm";
                if (showResult) {
                  if (isCorrect) btnStyle = "bg-emerald-500/20 border-emerald-500 text-emerald-500 font-black shadow-[0_0_15px_rgba(16,185,129,0.2)]";
                  else if (isSelected) btnStyle = "bg-rose-500/20 border-rose-500 text-rose-500 font-black";
                }

                return (
                  <button key={opt}
                    onClick={() => { if (!answers[i]) setAnswers({...answers, [i]: key}); }}
                    className={`text-left px-6 py-4 rounded-2xl border transition-all font-medium text-sm ${btnStyle} ${!answers[i] ? "cursor-pointer" : "cursor-default"}`}>
                    {opt}
                  </button>
                );
              })}
            </div>

            {answers[i] && (
              <div className={`mt-6 p-5 rounded-2xl border animate-in slide-in-from-top-2 ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800/40" : "bg-slate-50 border-slate-200 shadow-inner"}`}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                    <Icon d={icons.sparkle} size={12} className="text-purple-400" />
                    AI Insight
                  </p>
                  {answers[i] === q.answer ? (
                    <Badge variant="emerald">Correct</Badge>
                  ) : (
                    <Badge variant="rose">Correct Answer: {q.answer}</Badge>
                  )}
                </div>
                <p className={`text-xs leading-relaxed italic ${uiMode === "dark" ? "text-slate-400" : "text-slate-600 font-medium"}`}>
                  {q.explanation || "No additional reasoning provided."}
                </p>
              </div>
            )}
          </div>
        ))}

        {score === null ? (
          <button onClick={checkQuiz} className="w-full btn-multi text-white font-black py-5 rounded-2xl shadow-2xl hover:scale-[1.01] active:scale-[0.99] transition-all tracking-[0.3em] uppercase text-xs">
            Finalize My Score
          </button>
        ) : (
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 p-12 rounded-[3rem] text-center shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 via-purple-500 to-rose-500" />
             <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Icon d={icons.chart} size={32} className={getGrade(score).color} />
             </div>
             <h3 className={`text-4xl font-black mb-2 ${getGrade(score).color}`}>{score} / {quiz.mcq.length}</h3>
             <p className="text-slate-500 uppercase tracking-[0.2em] font-black text-[10px] mb-8">Performance Accuracy Index</p>
             <div className={`inline-block px-6 py-2 rounded-xl bg-white/5 border border-white/10 font-black text-xs tracking-widest ${getGrade(score).color}`}>
                {getGrade(score).title}
             </div>
             
             <div className="mt-8 flex justify-center gap-4">
                <button 
                  onClick={handleDownloadPDF}
                  className="px-8 py-4 bg-white/10 border border-white/20 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white hover:text-slate-900 transition-all shadow-xl"
                >
                  Download Quiz as PDF
                </button>
             </div>
          </div>
        )}
      </div>
    );
  }
  return null;
};

// ─── Authenticated PDF Viewer ─────────────────────────────────────────────
const AuthenticatedIframe = ({ src, className, title = "PDF Viewer" }) => {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let url;
    const fetchPdf = async () => {
      try {
        setLoading(true);
        setError(false);
        // Extract relative path if possible, or use as is
        const path = src.replace("http://localhost:8000", "");
        const response = await api.get(path, { responseType: "blob" });
        url = URL.createObjectURL(response.data);
        setBlobUrl(url);
      } catch (err) {
        console.error("Failed to fetch authenticated PDF", err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchPdf();

    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  if (loading) return (
    <div className={`flex flex-col items-center justify-center h-full gap-4 ${className}`}>
      <Spinner size={32} />
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Decrypting Asset...</p>
    </div>
  );

  if (error) return (
    <div className={`flex flex-col items-center justify-center h-full gap-4 bg-slate-950/50 rounded-2xl ${className}`}>
      <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500">
        <Icon d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" size={24} />
      </div>
      <p className="text-[10px] font-black uppercase tracking-widest text-rose-400">Failed to Load Protected Asset</p>
    </div>
  );

  return <iframe src={blobUrl} className={className} title={title} />;
};

// ─── Main Dashboard ───────────────────────────────────────────────────────

export default function Dashboard() {
  const { user, logout, token } = useAuth();
  
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem("active_tab") || "home");
  const [history, setHistory] = useState(() => [localStorage.getItem("active_tab") || "home"]);
  const [labelColors, setLabelColors] = useState({});

  useEffect(() => {
    localStorage.setItem("active_tab", activeTab);
  }, [activeTab]);
  
  const navigateTo = (tab) => {
    setHistory(prev => [...prev, tab]);
    setActiveTab(tab);
    setSidebarOpen(true);
    setIsHistoryOpen(true);
  };

  const goBack = () => {
    const vaultTools = ["writer", "code", "analytics", "tasks", "helper", "docs"];
    
    setQuiz(null);
    setFlashcards(null);
    setEssay(null);
    setSummary(null);
    setAssignmentFormatted(null);
    setCodeAnalysis(null);

    if (vaultTools.includes(activeTab)) {
      setActiveTab("tools");
    } else {
      setActiveTab("home");
      setHistory(["home"]);
    }
    setSidebarOpen(true);
    setIsHistoryOpen(true);
  };
  const [showWelcome, setShowWelcome] = useState(true);
  const [documents, setDocuments] = useState([]);
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState("");
  const [essayTopic, setEssayTopic] = useState("");
  const [essay, setEssay] = useState(null);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Welcome to your AI Study Hub. Upload a PDF to begin your interactive learning journey." }
  ]);
  const [input, setInput] = useState("");
  const [quizTopic, setQuizTopic] = useState("");
  const [quiz, setQuiz] = useState(null);
  const [quizCount, setQuizCount] = useState(10);
  const [flashcards, setFlashcards] = useState(null);
  const [learningMode, setLearningMode] = useState("quiz");
  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeAnalysis, setCodeAnalysis] = useState("");
  const [assignmentRaw, setAssignmentRaw] = useState("");
  const [assignmentFormatted, setAssignmentFormatted] = useState("");
  const [assignmentFile, setAssignmentFile] = useState("");
  const [summary, setSummary] = useState(null);
  const [summaryFile, setSummaryFile] = useState("");
  const [summaryTopic, setSummaryTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [listening, setListening] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [quizFile, setQuizFile] = useState("");
  const [listeningQuiz, setListeningQuiz] = useState(false);

  // Chat History State
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);

  // History States
  const [toolHistory, setToolHistory] = useState({ quiz: [], writer: [], code: [], assignment: [] });

  const fetchSessions = async (type = "chat") => {
    try {
      const res = await api.get(`/chat/sessions?type=${type}`);
      if (type === "chat") setSessions(res.data);
      else setToolHistory(prev => ({ ...prev, [type]: res.data }));
    } catch (err) { console.error(`Failed to fetch ${type} sessions`, err); }
  };

  const loadToolHistoryItem = async (sessionId, type) => {
    try {
      setLoading(true);
      const res = await api.get(`/chat/sessions/${sessionId}/messages`);
      if (res.data.length > 0) {
        const content = res.data[res.data.length - 1].content;
        if (type === 'quiz') setQuiz(JSON.parse(content));
        else if (type === 'writer') setEssay({ essay: content });
        else if (type === 'code') setCodeAnalysis(content);
        else if (type === 'assignment') setAssignmentFormatted(content);
      }
    } catch (err) { console.error(`Failed to load ${type} history item`, err); }
    finally { setLoading(false); }
  };

  const loadSession = async (sessionId) => {
    try {
      setLoading(true);
      const res = await api.get(`/chat/sessions/${sessionId}/messages`);
      setMessages(res.data.length > 0 ? res.data : [{ role: "assistant", content: "Welcome back! How can we continue?" }]);
      setCurrentSessionId(sessionId);
    } catch (err) { console.error("Failed to load session", err); }
    finally { setLoading(false); }
  };

  const startNewChat = () => {
    setMessages([{ role: "assistant", content: "Intelligence core ready. Ask me anything about your documents." }]);
    setCurrentSessionId(null);
  };

  useEffect(() => {
    if (activeTab === "chat") fetchSessions("chat");
    else if (['quiz', 'writer', 'code', 'helper'].includes(activeTab)) {
      fetchSessions(activeTab === 'helper' ? 'assignment' : activeTab);
    }
  }, [activeTab]);
  const [profileData, setProfileData] = useState(() => {
    const saved = localStorage.getItem("study_profile");
    return saved ? JSON.parse(saved) : { name: "", email: "", phone: "" };
  });
  const [uiMode, setUiMode] = useState(() => localStorage.getItem("ui_mode") || "dark");

  useEffect(() => {
    localStorage.setItem("ui_mode", uiMode);
  }, [uiMode]);

  const themeColors = uiMode === "dark" ? {
    chat: "from-purple-600/20 to-indigo-600/10",
    quiz: "from-rose-600/20 to-amber-600/10",
    summarize: "from-cyan-600/20 to-emerald-600/10",
    code: "from-orange-600/20 to-yellow-600/10",
    assignment: "from-emerald-600/20 to-teal-600/10",
    writer: "from-orange-600/20 to-yellow-600/10",
    tasks: "from-blue-600/20 to-sky-600/10",
    docs: "from-indigo-600/20 to-slate-600/10",
    analytics: "from-lime-600/20 to-emerald-600/10",
    about: "from-violet-600/20 to-purple-600/10",
    profile: "from-pink-600/20 to-rose-600/10",
  } : {
    chat: "from-purple-100 to-indigo-50",
    quiz: "from-rose-100 to-amber-50",
    summarize: "from-cyan-100 to-emerald-50",
    code: "from-orange-100 to-yellow-50",
    assignment: "from-emerald-100 to-teal-50",
    writer: "from-orange-100 to-yellow-50",
    tasks: "from-blue-100 to-sky-50",
    docs: "from-indigo-100 to-slate-50",
    analytics: "from-lime-100 to-emerald-50",
    about: "from-violet-100 to-purple-50",
    profile: "from-pink-100 to-rose-50",
  };

  const glowColor = uiMode === "dark" ? {
    chat: "bg-purple-600/10",
    quiz: "bg-rose-600/10",
    summarize: "bg-cyan-600/10",
    code: "bg-orange-600/10",
    assignment: "bg-emerald-600/10",
    writer: "bg-orange-600/10",
    tasks: "bg-blue-600/10",
    docs: "bg-indigo-600/10",
    analytics: "bg-lime-600/10",
    about: "bg-violet-600/10",
    profile: "bg-pink-600/10",
  } : {
    chat: "bg-purple-400/20",
    quiz: "bg-rose-400/20",
    summarize: "bg-cyan-400/20",
    code: "bg-orange-400/20",
    assignment: "bg-emerald-400/20",
    writer: "bg-orange-400/20",
    tasks: "bg-blue-400/20",
    docs: "bg-indigo-400/20",
    analytics: "bg-lime-400/20",
    about: "bg-violet-400/20",
    profile: "bg-pink-400/20",
  };
  const [tempProfile, setTempProfile] = useState(profileData);
  const [saveStatus, setSaveStatus] = useState(false);

  const handleSaveProfile = () => {
    setProfileData(tempProfile);
    setSaveStatus(true);
    setTimeout(() => setSaveStatus(false), 2000);
  };

  useEffect(() => {
    localStorage.setItem("study_profile", JSON.stringify(profileData));
  }, [profileData]);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    sessionStorage.setItem("study_session", JSON.stringify(user));
  }, [user]);

  const [analytics, setAnalytics] = useState({
    topics: {},
    quizScores: [],
    quizHistory: [], // To store {value, created_at}
    weakTopics: [], // RESTORED
    totalChats: 0,
    quizCount: 0,
    topicsCount: 0,
    readiness: 0
  });
  const mainScrollRef = useRef(null);
  const chatContainerRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => { 
    fetchDocs(); 
    fetchTodos();
    fetchAnalytics();
  }, []);

  useEffect(() => { 
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: "smooth"
      });
    }
  }, [messages]);

  const fetchTodos = async () => {
    try {
      const res = await api.get("/api/todos");
      setTodos(res.data);
    } catch { setTodos([]); }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await api.get("/api/analytics");
      if (res.data.length > 0) {
        const statsObj = { topics: {}, totalChats: 0, quizCount: 0, topicsCount: 0, quizScores: [], quizHistory: [], weakTopics: [] };
        res.data.forEach(s => {
          if (s.metric === "totalChats") statsObj.totalChats = s.value;
          else if (s.metric === "quizCount") statsObj.quizCount = s.value;
          else if (s.metric === "topicsCount") statsObj.topicsCount = s.value;
          else if (s.metric === "quiz_score") {
            statsObj.quizScores.push(s.value);
            statsObj.quizHistory.push({ value: s.value, date: s.created_at });
            if (s.metadata) {
              const topics = s.metadata.split(", ").filter(t => t.trim());
              statsObj.weakTopics = [...new Set([...statsObj.weakTopics, ...topics])];
            }
          }
        });
        
        statsObj.weakTopics = statsObj.weakTopics.slice(0, 5);
        
        // Calculate Readiness
        if (statsObj.quizScores.length > 0) {
          const avg = statsObj.quizScores.reduce((a, b) => a + b, 0) / statsObj.quizScores.length;
          statsObj.readiness = Math.round(avg);
        }
        
        setAnalytics(prev => ({ ...prev, ...statsObj }));
      }
    } catch { }
  };

  const handleQuizComplete = async (score, total, weakPoints) => {
    const form = new FormData();
    form.append("score", score);
    form.append("total", total);
    form.append("weak_topics", weakPoints.join(", "));
    try {
      await api.post("/api/analytics/quiz", form);
      setAnalytics(prev => ({
        ...prev,
        quizScores: [...prev.quizScores, Math.round((score/total)*100)],
        quizHistory: [...prev.quizHistory, { value: Math.round((score/total)*100), date: new Date().toISOString() }],
        weakTopics: [...new Set([...prev.weakTopics, ...weakPoints])].slice(0, 5),
        quizCount: prev.quizCount + 1,
        readiness: Math.round(([...prev.quizScores, Math.round((score/total)*100)].reduce((a,b)=>a+b,0)) / (prev.quizCount + 1))
      }));
    } catch { }
  };

  const fetchDocs = async () => {
    try {
      const res = await api.get("/docs/list");
      setDocuments(res.data.documents || []);
    } catch { setDocuments([]); }
  };

  const handleUpload = async (e, droppedFile = null) => {
    const file = droppedFile || e?.target.files?.[0];
    if (!file) return null;
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await api.post("/docs/upload", form);
      const newDoc = {
        id: res.data.document_id || file.name,
        name: res.data.original_name || file.name,
        uploaded_at: new Date().toISOString()
      };
      setDocuments(d => [...d, newDoc]);
      setMessages(m => [...m, { role: "assistant", content: `✨ Indexed "${file.name}" — Knowledge base expanded.` }]);
      return newDoc.name;
    } catch (err) { 
      alert(err.response?.data?.detail || "Upload failed."); 
      return null;
    }
    finally { setUploading(false); if (e) e.target.value = ""; }
  };

  const handleDeleteDoc = async (id, name) => {
    if (!confirm(`Permanently remove "${name}"?`)) return;
    try {
      await api.delete(`/docs/${encodeURIComponent(id)}`);
      setDocuments(documents.filter(d => d.id !== id));
    } catch { alert("Delete failed."); }
  };

  const sendMessage = async () => {
    const query = input.trim();
    if (!query || loading) return;
    setInput("");
    setMessages(m => [...m, { role: "user", content: query }]);
    setLoading(true);
    try {
      const personalizedQuery = profileData.name ? `User Name: ${profileData.name}. ${query}` : query;
      const res = await api.post("/rag/query", { 
        query: personalizedQuery,
        history: messages.map(m => ({ role: m.role, content: m.content })),
        session_id: currentSessionId
      });

      if (!currentSessionId && res.data.session_id) {
        setCurrentSessionId(res.data.session_id);
        fetchSessions();
      }

      setMessages(m => [...m, { 
        role: "assistant", 
        content: res.data.answer,
        meta: { 
          confidence: res.data.confidence,
          sources: res.data.sources,
          snippets: res.data.snippets,
          search_query: res.data.search_query,
          project_accuracy: res.data.project_accuracy,
          chatbot_accuracy: res.data.chatbot_accuracy
        }
      }]);
      setAnalytics(prev => {
        const newTotal = prev.totalChats + 1;
        api.post("/api/analytics/update", new URLSearchParams({ metric: "totalChats", value: newTotal }));
        return {
          ...prev,
          totalChats: newTotal,
          projectAccuracy: res.data.project_accuracy,
          chatbotAccuracy: res.data.chatbot_accuracy
        };
      });
    } catch (err) {
      const errMsg = err.response?.data?.detail || "The intelligence core encountered an processing error. Please try a different query.";
      setMessages(m => [...m, { role: "assistant", content: `Apologies, ${errMsg}` }]);
    } finally { setLoading(false); }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Browser does not support speech recognition.");
    const recognition = new SpeechRecognition();
    recognition.onstart = () => setListening(true);
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setInput(text);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleGenerateQuiz = async () => {
    setLoading(true); setQuiz(null); setFlashcards(null);
    try {
      const res = await api.post("/rag/quiz", { topic: quizTopic, filename: quizFile, num_questions: quizCount });
      if (res.data.error) throw new Error(res.data.error);
      setQuiz(res.data);
      fetchSessions("quiz");
    } catch (err) { 
      const msg = err.response?.data?.detail || err.message || "Quiz generation failed. Please try a different topic.";
      alert(`Academic Error: ${msg}`); 
    }
    finally { setLoading(false); }
  };

  const handleGenerateFlashcards = async () => {
    setLoading(true); setQuiz(null); setFlashcards(null);
    try {
      const res = await api.post("/rag/flashcards", { topic: quizTopic, filename: quizFile });
      if (res.data.error) throw new Error(res.data.error);
      setFlashcards(res.data);
    } catch (err) { 
      const msg = err.response?.data?.detail || err.message || "Flashcards failed.";
      alert(`Academic Error: ${msg}`); 
    }
    finally { setLoading(false); }
  };

  const handleSummarize = async () => {
    setLoading(true); setSummary(null);
    try {
      const res = await api.post("/rag/summarize", { filename: summaryFile, topic: summaryTopic });
      setSummary(res.data);
    } catch { alert("Summarization failed."); }
    finally { setLoading(false); }
  };

  const handleDownloadSummary = () => {
    if (!summary) return;
    const blob = new Blob([summary.summary], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'AI_Study_Summary.txt');
    document.body.appendChild(link);
    link.click();
  };

  const handleGenerateEssay = async () => {
    if (!essayTopic.trim() || loading) return;
    setLoading(true); setEssay(null);
    try {
      const res = await api.post("/rag/essay", { topic: essayTopic });
      setEssay(res.data);
      fetchSessions("writer");
    } catch { alert("Essay generation failed."); }
    finally { setLoading(false); }
  };

  const handleDownloadEssay = () => {
    if (!essay) return;
    const blob = new Blob([essay.essay], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'AI_Academic_Essay.doc');
    document.body.appendChild(link);
    link.click();
  };

  const handleSolveCode = async () => {
    setLoading(true); setCodeAnalysis("");
    try {
      const res = await api.post("/rag/code", { code: codeSnippet });
      if (res.data.error) {
        alert(`AI Analysis Error: ${res.data.error}`);
      } else {
        setCodeAnalysis(res.data.explanation);
        fetchSessions("code");
      }
    } catch (err) { 
      alert("Network Error: Could not connect to the AI engine."); 
    }
    finally { setLoading(false); }
  };

  const handleFormatAssignment = async () => {
    if (!assignmentRaw.trim()) return;
    setLoading(true);
    setAssignmentFormatted("");
    try {
      const res = await api.post("/rag/assignment", { 
        text: assignmentRaw,
        filename: assignmentFile || null
      });
      if (res.data.error) {
        alert(`Academic Error: ${res.data.error}`);
      } else {
        setAssignmentFormatted(res.data.formatted);
        fetchSessions("assignment");
      }
    } catch (err) { 
      console.error("Assignment Helper Error:", err);
      const errorDetail = err.response?.data?.detail;
      const msg = typeof errorDetail === 'object' 
        ? JSON.stringify(errorDetail, null, 2) 
        : (errorDetail || "The intelligence core encountered a processing error. Please try again.");
      alert(`System Error: ${msg}`); 
    }
    finally { setLoading(false); }
  };

  const HistoryList = ({ items, type, onLoad, uiMode }) => {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-12">
      <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] mb-6 ml-2 ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Recent Intelligence Archive</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((s) => (
          <div 
            key={s.id} 
            onClick={() => onLoad(s.id, type)}
            className={`p-5 rounded-2xl border transition-all cursor-pointer group hover:scale-[1.02] active:scale-[0.98] ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800 hover:border-indigo-500/30" : "bg-white border-slate-200 hover:shadow-lg"}`}
          >
            <div className="flex items-center gap-4">
               <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${uiMode === "dark" ? "bg-slate-950 text-slate-500 group-hover:text-indigo-400" : "bg-slate-50 text-slate-400 group-hover:text-indigo-600"}`}>
                  <Icon d="M12 21a9 9 0 100-18 9 9 0 000 18zm0-14v4l3 3" size={16} />
               </div>
               <div className="flex-1 min-w-0">
                  <p className={`text-[11px] font-bold truncate ${uiMode === "dark" ? "text-slate-300" : "text-slate-700"}`}>{s.title}</p>
                  <p className="text-[9px] font-medium text-slate-500 mt-1">{new Date(s.updated_at).toLocaleDateString()}</p>
               </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ChatBubble = ({ msg, index }) => {
    const speak = (text) => {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.1;
      window.speechSynthesis.speak(utterance);
    };

    return (
      <div className={`flex flex-col gap-3 mb-6 p-6 rounded-3xl animate-in slide-in-from-bottom-2 shadow-sm relative group ${index % 2 === 0 ? (uiMode === "dark" ? "bg-slate-900/60 border border-slate-800" : "bg-white border border-slate-200 shadow-md") : (uiMode === "dark" ? "bg-white/5 border border-white/5" : "bg-slate-100/50 border border-slate-200")}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-black ${msg.role === "user" ? "bg-purple-500 text-white shadow-lg" : "bg-cyan-500 text-slate-950 shadow-lg"}`}>
              {msg.role === "user" ? "U" : "AI"}
            </div>
            <span className={`text-[10px] font-black uppercase tracking-widest ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>{msg.role === "user" ? (profileData.name || user?.username) : "Smart Assistant"}</span>
          </div>
          {msg.role === "assistant" && (
            <button 
              onClick={() => speak(msg.content)} 
              className="p-2 rounded-lg bg-slate-800/50 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 transition-all opacity-0 group-hover:opacity-100"
              title="Listen to Response"
            >
              <Icon d="M11 5L6 9H2v6h4l5 4V5z M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07" size={14} />
            </button>
          )}
        </div>
        <div className={`text-sm leading-relaxed whitespace-pre-wrap pl-11 font-medium ${uiMode === "dark" ? "text-slate-200" : "text-slate-700"}`}>{msg.content}</div>
        {msg.meta?.sources && msg.meta.sources.length > 0 && (
          <div className="pl-11 mt-4">
            <p className="text-[9px] font-black text-slate-500 uppercase mb-2">Verified Sources</p>
            <div className="flex flex-wrap gap-2">
              {msg.meta.sources.map((s, i) => <Badge key={i} variant={uiMode === "dark" ? "indigo" : "purple"} className="text-[9px] lowercase">{s}</Badge>)}
            </div>
          </div>
        )}
      </div>
    );
  };

  const addTodo = async (e) => {
    if (e) e.preventDefault();
    if (!newTodo.trim()) return;
    const form = new FormData();
    form.append("text", newTodo);
    try {
      await api.post("/api/todos", form);
      setNewTodo("");
      fetchTodos();
    } catch { alert("Failed to add task."); }
  };

  const toggleTodo = async (id) => {
    try {
      await api.post(`/api/todos/toggle/${id}`);
      fetchTodos();
    } catch { alert("Failed to update task."); }
  };

  const deleteTodo = async (id) => {
    try {
      await api.delete(`/api/todos/${id}`);
      fetchTodos();
    } catch { alert("Failed to delete task."); }
  };

  const handleLogout = () => {
    logout();
  };

  const navItems = [
    { id: "home", label: "Home Hub", icon: icons.sparkle },
    { id: "chat", label: "Intelligence Chat", icon: icons.chat },
    { id: "tools", label: "Tools Vault", icon: "M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" },
    { id: "profile", label: "Account Hub", icon: icons.profile },
  ];

  if (showWelcome) {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-950 flex items-center justify-center p-6 aura-welcome">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-purple-600/10 blur-[150px] rounded-full" />
        <div className="glass-card max-w-lg w-full p-12 rounded-[3rem] text-center relative z-10">
          <div className="w-24 h-24 bg-gradient-to-br from-cyan-500 via-purple-500 to-rose-500 rounded-3xl flex items-center justify-center mx-auto mb-10 shadow-2xl rotate-12">
            <Icon d={icons.sparkle} size={48} className="text-white" />
          </div>
          <h1 className="text-4xl font-black text-white mb-4">Welcome, <span className="text-lightning">{user?.username}</span></h1>
          <p className="text-slate-400 text-lg mb-12">Your personalized AI intelligence hub is ready.</p>
          <button onClick={() => setShowWelcome(false)} className="pulse-btn btn-multi w-full text-white font-black py-5 rounded-2xl tracking-[0.2em] uppercase text-sm">Launch Assistant</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen transition-all duration-700 ${uiMode === "dark" ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900"}`}>
      <aside className={`border-r flex flex-col z-[70] transition-all duration-500 ease-in-out overflow-hidden ${isSidebarOpen ? "w-64 opacity-100" : "w-0 opacity-0"} ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800/40" : "bg-white/80 border-slate-200/60 backdrop-blur-xl"}`}>
        <div className="px-6 py-8 flex items-center justify-between">
          <div className="flex items-center gap-3 group">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 via-purple-500 to-indigo-700 rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-all">
              <span className="text-white text-lg font-black">S</span>
            </div>
            <span className={`font-extrabold text-lg tracking-tight uppercase transition-all text-indigo-500`}>SmartMind</span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className={`p-2 rounded-xl transition-all ${uiMode === "dark" ? "text-slate-500 hover:text-white hover:bg-white/5" : "text-slate-400 hover:text-slate-900 hover:bg-slate-900/5"}`}
          >
            <Icon d="M4 6h16M4 12h16M4 18h16" size={18} />
          </button>
        </div>
        <nav className="flex-1 px-4 space-y-2">
          {navItems.map(item => (
            <button key={item.id} onClick={() => navigateTo(item.id)} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all ${activeTab === item.id ? `bg-gradient-to-r ${themeColors[item.id]} text-white shadow-lg` : (uiMode === "dark" ? "text-slate-500 hover:text-indigo-400 hover:bg-white/5" : "text-slate-400 hover:text-indigo-600 hover:bg-slate-900/5")}`}>
              <Icon d={item.icon} size={22} className={activeTab === item.id ? "text-white" : "group-hover:text-indigo-500"} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="p-4 space-y-4">
           {/* --- Todo Hint Sidebar Component --- */}
           {todos.find(t => !t.done) && (
             <div className={`p-4 rounded-2xl border animate-in fade-in slide-in-from-bottom-2 shadow-lg ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800" : "bg-white border-slate-200"}`}>
                <p className="text-[8px] font-black text-blue-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Icon d={icons.sparkle} size={10} />
                  Academic Hint
                </p>
                <p className={`text-[10px] font-bold leading-relaxed truncate ${uiMode === "dark" ? "text-slate-400" : "text-slate-700"}`}>
                  "{todos.find(t => !t.done).text}"
                </p>
             </div>
           )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative overflow-hidden transition-all duration-700">
        {/* Dynamic Background Glows */}
        <div className={`absolute top-[-20%] right-[-10%] w-[800px] h-[800px] blur-[150px] rounded-full pointer-events-none transition-all duration-1000 ${glowColor[activeTab]} ${uiMode === "light" ? "opacity-40" : "opacity-100"}`} />
        <div className={`absolute bottom-[-20%] left-[-10%] w-[800px] h-[800px] blur-[150px] rounded-full pointer-events-none transition-all duration-1000 ${glowColor[activeTab]} ${uiMode === "light" ? "opacity-40" : "opacity-100"}`} />

        {/* ── Global Header ────────────────────────────────────── */}
        <header className={`sticky top-0 z-50 px-8 py-4 border-b backdrop-blur-xl flex items-center justify-between transition-all duration-300 ${uiMode === "dark" ? "bg-slate-950/80 border-slate-800/60" : "bg-white/90 border-slate-200 shadow-sm"}`}>
          <div className="flex items-center gap-6">
            {!isSidebarOpen && (
              <button 
                onClick={() => setSidebarOpen(true)}
                className={`p-2 rounded-xl border transition-all hover:bg-purple-500/10 ${uiMode === "dark" ? "bg-slate-900 border-slate-800 text-slate-400" : "bg-white border-slate-200 text-slate-500 shadow-sm"}`}
              >
                <Icon d="M4 6h16M4 12h16M4 18h16" size={18} />
              </button>
            )}
            {activeTab !== "home" && (
              <button 
                onClick={goBack} 
                className={`flex items-center gap-2 px-4 py-2 border rounded-xl transition-all group ${uiMode === "dark" ? "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white" : "bg-white border-slate-200 text-slate-500 hover:text-slate-950 shadow-sm"}`}
              >
                <Icon d="M19 12H5M12 19l-7-7 7-7" size={16} />
                <span className="text-[10px] font-black uppercase tracking-widest">Back</span>
              </button>
            )}
            <div className="cursor-pointer group" onClick={() => navigateTo("home")}>
              <h1 className={`text-xl font-black flex items-center gap-3 uppercase tracking-tight transition-all group-hover:text-purple-500 ${uiMode === "dark" ? "text-slate-100" : "text-slate-950"}`} style={{ color: labelColors[activeTab] || "inherit" }}>
                {navItems.find(n => n.id === activeTab)?.label || activeTab}
              </h1>
            </div>
          </div>
          
          <div className="flex items-center gap-4">


            <div className="flex items-center gap-4">
              <input ref={fileInputRef} type="file" accept=".pdf" onChange={handleUpload} className="hidden" />
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2 border border-indigo-400/30"
              >
                <Icon d={icons.upload} size={14} />
                {uploading ? "Indexing..." : "Upload PDF"}
              </button>
            </div>

            <button 
              onClick={() => setUiMode(uiMode === "dark" ? "light" : "dark")}
              className={`p-2.5 rounded-xl border transition-all ${uiMode === "dark" ? "bg-slate-900/50 border-slate-800 text-yellow-400 hover:text-yellow-200" : "bg-white border-slate-200 text-indigo-600 shadow-sm hover:bg-slate-50"}`}
            >
              <Icon d={uiMode === "dark" ? icons.sun : icons.moon} size={18} />
            </button>

            <Badge variant={documents.length > 0 ? "emerald" : "rose"}>
              {documents.length} Assets
            </Badge>
            <button 
              onClick={() => navigateTo("profile")}
              className={`flex items-center gap-3 px-4 py-2 rounded-xl transition-all border ${activeTab === "profile" ? "bg-white text-slate-900 border-white shadow-xl" : (uiMode === "dark" ? "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white" : "bg-white border-slate-200 text-slate-500 shadow-sm")}`}
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-[10px] font-black text-white shadow-lg">
                {user?.username?.charAt(0).toUpperCase()}
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest truncate max-w-[100px]">
                {profileData.name || user?.username}
              </span>
            </button>

            <button 
              onClick={handleLogout}
              className={`p-2.5 rounded-xl border transition-all ${uiMode === "dark" ? "bg-slate-900/50 border-slate-800 text-rose-400 hover:text-rose-200" : "bg-white border-slate-200 text-rose-500 shadow-sm hover:bg-rose-50"}`}
              title="Logout"
            >
              <Icon d={icons.logout} size={18} />
            </button>
          </div>
        </header>

        {/* ── Main Scroll Area ─────────────────────────────────── */}
        <div ref={mainScrollRef} className="flex-1 overflow-y-auto px-8 pt-0 pb-32 relative z-10 scroll-smooth custom-scrollbar">
          <div className="max-w-6xl mx-auto min-h-full flex flex-col">

            {activeTab === "home" && (
              <div className="flex-1 flex items-center justify-center py-20 animate-in fade-in slide-in-from-bottom-8">
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 w-full max-w-5xl">
                    {[
                      { id: "chat", title: "Intelligence Chat", desc: "Query your knowledge base with real-time Study Assistant reasoning.", icon: icons.chat, color: "from-purple-500 to-indigo-600" },
                      { id: "quiz", title: "Smart Assessment", desc: "Generate adaptive quizzes to verify knowledge retention.", icon: icons.quiz, color: "from-rose-500 to-orange-600" },
                      { id: "summarize", title: "Doc Distillation", desc: "Convert long research into executive summaries.", icon: icons.summarize, color: "from-cyan-500 to-blue-600" },
                      { id: "profile", title: "Account Hub", desc: "Manage your academic profile and preferences.", icon: icons.profile, color: "from-pink-500 to-rose-600" },
                      { id: "tools", title: "Tools Vault", desc: "Access specialized academic instruments & analytics.", icon: "M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4", color: "from-amber-500 to-yellow-600" },
                    ].map((item) => (
                      <div 
                        key={item.id} 
                        onClick={() => navigateTo(item.id)}
                        className={`group relative p-8 rounded-[3rem] border transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.97] shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800 hover:border-slate-700" : "bg-white border-slate-200 hover:shadow-2xl"}`}
                      >
                         <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${item.color} rounded-t-full`} />
                         <div className={`w-14 h-14 rounded-2xl mb-6 flex items-center justify-center shadow-lg bg-gradient-to-br ${item.color} text-white group-hover:rotate-6 transition-transform`}>
                            <Icon d={item.icon} size={28} />
                         </div>
                         <h3 className={`text-xl font-black mb-3 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`} style={{ color: labelColors[item.id] || "inherit" }}>
                           {item.title}
                         </h3>
                         <p className={`text-xs leading-relaxed font-medium ${uiMode === "dark" ? "text-slate-400" : "text-slate-500"}`}>{item.desc}</p>
                      </div>
                    ))}
                 </div>
              </div>
            )}

            {activeTab === "tools" && (
              <div className="max-w-5xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-6">
                 <h2 className={`text-2xl font-black mb-10 uppercase tracking-tight ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Specialized Academic Laboratory</h2>
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[
                      { id: "writer", title: "Writer Studio", desc: "Draft research papers and essays with AI assistance.", icon: icons.writer, color: "from-orange-500 to-yellow-600" },
                      { id: "code", title: "Code Solver", desc: "Break down complex architectural and coding doubts.", icon: icons.code, color: "from-yellow-500 to-orange-600" },
                      { id: "analytics", title: "Stats Matrix", desc: "Visualize your cognitive progress and mastery.", icon: icons.chart, color: "from-lime-500 to-emerald-600" },
                      { id: "tasks", title: "Study Todos", desc: "Manage academic goals and persistent hints.", icon: icons.docs, color: "from-blue-500 to-cyan-600" },
                      { id: "helper", title: "Assignment Helper", desc: "Format raw notes into structured academic answers.", icon: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5 m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z", color: "from-emerald-500 to-teal-600" },
                      { id: "docs", title: "Digital Library", desc: "Manage your indexed knowledge and PDF assets.", icon: icons.docs, color: "from-indigo-500 to-purple-600" },
                    ].map((item) => (
                      <div 
                        key={item.id} 
                        onClick={() => navigateTo(item.id)}
                        className={`group relative p-8 rounded-[3rem] border transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.97] shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800 hover:border-slate-700" : "bg-white border-slate-200 hover:shadow-2xl"}`}
                      >
                         <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${item.color} rounded-t-full`} />
                         <div className={`w-12 h-12 rounded-xl mb-6 flex items-center justify-center shadow-lg border ${uiMode === "dark" ? "bg-slate-950 border-slate-800 text-slate-400 group-hover:text-white" : "bg-slate-50 border-slate-200 text-slate-500 group-hover:text-slate-950"}`}>
                            <Icon d={item.icon} size={22} />
                         </div>
                         <h3 className={`text-lg font-black mb-2 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`} style={{ color: labelColors[item.id] || "inherit" }}>{item.title}</h3>
                         <p className={`text-[10px] leading-relaxed font-bold uppercase tracking-widest ${uiMode === "dark" ? "text-slate-600" : "text-slate-400"}`}>{item.desc}</p>
                      </div>
                    ))}
                 </div>
              </div>
            )}
            {activeTab === "chat" && (
              <div className="flex h-[calc(100vh-160px)] overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-700 relative">
                
                {/* Immersive Toggle Button */}
                <button 
                  onClick={() => {
                    setIsHistoryOpen(!isHistoryOpen);
                    setSidebarOpen(!isHistoryOpen); // Sync global sidebar with immersive preference
                  }}
                  className={`absolute top-6 z-[60] p-3 rounded-2xl border transition-all hover:scale-110 active:scale-95 shadow-2xl ${isHistoryOpen ? "left-64" : "left-8"} ${uiMode === "dark" ? "bg-slate-900 border-slate-700 text-slate-400" : "bg-white border-slate-200 text-slate-500"}`}
                  title={isHistoryOpen ? "Focus Mode" : "Return to Normal"}
                >
                  <Icon d={isHistoryOpen ? "M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" : "M3 12h18M3 6h18M3 18h18"} size={18} />
                </button>

                {/* Chat History Sidebar (ChatGPT Style) */}
                <div className={`border-r flex flex-col transition-all duration-500 ease-in-out z-50 overflow-hidden ${isHistoryOpen ? "w-80 opacity-100" : "w-0 opacity-0"} ${uiMode === "dark" ? "bg-slate-950/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                   <div className="p-4 pt-16">
                      <button 
                        onClick={startNewChat}
                        className="w-full py-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-emerald-500 hover:text-white transition-all shadow-xl shadow-emerald-500/10"
                      >
                         <Icon d="M12 4v16m8-8H4" size={16} />
                         New Session
                      </button>
                   </div>
                   
                   <div className="flex-1 overflow-y-auto px-4 space-y-2 pb-10 custom-scrollbar">
                      <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-4 mt-2 ml-1">Recent Conversations</p>
                      {sessions.map((s) => (
                         <div 
                           key={s.id}
                           onClick={() => loadSession(s.id)}
                           className={`group p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${currentSessionId === s.id ? (uiMode === "dark" ? "bg-emerald-500/10 border-emerald-500/40" : "bg-white border-emerald-500/30 shadow-md") : (uiMode === "dark" ? "bg-slate-900/40 border-slate-800 hover:border-slate-700" : "bg-white border-slate-100 hover:shadow-sm")}`}
                         >
                            {currentSessionId === s.id && <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500" />}
                            <div className="flex items-center gap-3">
                               <Icon d={icons.chat} size={14} className={currentSessionId === s.id ? "text-emerald-500" : "text-slate-500"} />
                               <div className="flex-1 min-w-0">
                                  <p className={`text-[10px] font-bold truncate ${currentSessionId === s.id ? (uiMode === "dark" ? "text-emerald-400" : "text-emerald-600") : (uiMode === "dark" ? "text-slate-300" : "text-slate-600")}`}>{s.title}</p>
                                  <p className="text-[8px] font-medium text-slate-500 mt-1">{new Date(s.updated_at).toLocaleDateString()}</p>
                               </div>
                               <button 
                                 onClick={(e) => { e.stopPropagation(); api.delete(`/chat/sessions/${s.id}`).then(fetchSessions); }}
                                 className="opacity-0 group-hover:opacity-100 p-2 hover:text-rose-500 transition-all"
                               >
                                  <Icon d={icons.trash} size={12} />
                               </button>
                            </div>
                         </div>
                      ))}
                      {sessions.length === 0 && (
                        <div className="py-10 text-center opacity-30">
                           <Icon d={icons.chat} size={24} className="mx-auto mb-2 text-slate-500" />
                           <p className="text-[9px] font-black uppercase tracking-widest">No History Found</p>
                        </div>
                      )}
                   </div>
                </div>

                {/* Main Chat Area */}
                <div className="flex-1 flex flex-col relative overflow-hidden">
                   <div ref={chatContainerRef} className="flex-1 overflow-y-auto pb-40 px-8 pt-10 scroll-smooth custom-scrollbar">
                      <div className="max-w-5xl mx-auto space-y-8">
                        {messages.map((msg, i) => <ChatBubble key={i} msg={msg} index={i} uiMode={uiMode} />)}
                      </div>
                   </div>

                   <div className="absolute bottom-8 left-0 right-0 px-8">
                      <div className="max-w-3xl mx-auto bg-slate-900/80 border border-slate-800/50 backdrop-blur-3xl rounded-[2.5rem] p-3 flex items-center gap-3 shadow-2xl">
                        <button onClick={toggleVoiceInput} className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${listening ? "bg-rose-500 animate-pulse text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>
                          <Icon d={icons.mic} size={18} />
                        </button>
                        <textarea 
                          value={input} 
                          onChange={e => setInput(e.target.value)} 
                          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
                          placeholder="Command your knowledge..." 
                          className="flex-1 bg-transparent px-4 py-3 text-sm text-slate-100 outline-none resize-none max-h-32 font-medium" 
                          rows={1} 
                        />
                        <button 
                          onClick={sendMessage} 
                          disabled={loading || !input.trim()}
                          className="w-14 h-14 rounded-[1.5rem] bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-xl hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                        >
                          {loading ? <Spinner size={20} /> : <Icon d={icons.send} size={20} />}
                        </button>
                      </div>
                   </div>
                </div>
              </div>
            )}

            {activeTab === "docs" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in">
                <h2 className={`text-3xl font-black mb-12 tracking-tight uppercase ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Digital Library</h2>
                <div className="grid gap-3">
                  {documents.map((doc, idx) => (
                    <div key={idx} className={`group flex items-center gap-6 border p-6 rounded-[2rem] transition-all shadow-lg ${uiMode === "dark" ? "bg-slate-900/30 border-slate-800/60 hover:bg-slate-900/50" : "bg-white border-slate-200 hover:shadow-xl"}`}>
                      <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-xl"><Icon d={icons.docs} size={24} className="text-white" /></div>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-bold truncate mb-1 ${uiMode === "dark" ? "text-slate-200" : "text-slate-900"}`}>{doc.name}</h3>
                        <div className={`flex items-center gap-4 text-[10px] font-black uppercase tracking-widest ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}><span>Indexed on</span><span className={uiMode === "dark" ? "text-slate-400" : "text-slate-600"}>{new Date(doc.uploaded_at || Date.now()).toLocaleDateString()}</span></div>
                      </div>
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                         <button onClick={() => setPreviewFile(doc.name)} className="p-3 bg-cyan-500/10 text-cyan-500 rounded-xl hover:bg-cyan-500 hover:text-white transition-all shadow-lg"><Icon d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" size={16} /></button>
                         <button onClick={() => handleDeleteDoc(doc.id, doc.name)} className="p-3 bg-rose-500/10 text-rose-500 rounded-xl hover:bg-rose-500 hover:text-white transition-all shadow-lg"><Icon d={icons.trash} size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "code" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                 <div className={`p-10 rounded-[3rem] border shadow-2xl relative overflow-hidden ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 to-yellow-500" />
                    <div className="text-center mb-10">
                      <h2 className={`text-3xl font-black mb-2 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Code Doubt Solver</h2>
                    </div>

                    <div className="space-y-6">
                      <div className="relative">
                        <textarea 
                          value={codeSnippet} 
                          onChange={e => setCodeSnippet(e.target.value)}
                          placeholder="Paste your code snippet here (C++, Java, Python, JS)..."
                          className={`w-full h-64 border rounded-3xl p-8 font-mono text-sm outline-none transition-all shadow-inner ${uiMode === "dark" ? "bg-slate-950/80 border-slate-800 text-orange-400 focus:border-orange-500/50" : "bg-orange-50 border-orange-200 text-slate-800 focus:border-orange-400"}`}
                        />
                      </div>
                      <button 
                        onClick={handleSolveCode}
                        disabled={loading || !codeSnippet.trim()}
                        className="w-full py-5 bg-orange-500 text-slate-950 rounded-2xl font-black uppercase text-xs tracking-[0.3em] hover:scale-[1.01] active:scale-[0.99] transition-all shadow-2xl shadow-orange-500/10 disabled:opacity-20"
                      >
                        {loading ? <Spinner size={16} /> : "Analyze Architecture"}
                      </button>
                    </div>
                 </div>

                 {codeAnalysis && (
                   <div className={`mt-10 p-10 rounded-[3rem] animate-in slide-in-from-top-4 border shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                      <h3 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-6 flex items-center gap-3">
                        <Icon d={icons.sparkle} size={14} />
                        Architectural Report
                      </h3>
                      <div className={`text-sm leading-relaxed whitespace-pre-wrap font-semibold ${uiMode === "dark" ? "text-slate-300" : "text-slate-700"}`}>
                        {codeAnalysis}
                      </div>
                   </div>
                 )}
                 <HistoryList items={toolHistory.code} type="code" onLoad={loadToolHistoryItem} uiMode={uiMode} />
              </div>
            )}

            {activeTab === "helper" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                 <div className={`p-10 rounded-[3rem] border shadow-2xl relative overflow-hidden ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
                    <div className="text-center mb-10">
                      <h2 className={`text-3xl font-black mb-2 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Academic Formatter</h2>
                    </div>

                    <div className="space-y-8">
                       {/* Helper Drop Zone */}
                       <div 
                        className={`p-6 rounded-2xl border-2 border-dashed transition-all group cursor-pointer ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}
                        onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = "#10b981"; }}
                        onDragLeave={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = uiMode === "dark" ? "#1e293b" : "#e2e8f0"; }}
                        onDrop={async (e) => {
                          e.preventDefault();
                          const files = Array.from(e.dataTransfer.files);
                          for (const file of files) {
                            if (file && file.type === "application/pdf") {
                              const name = await handleUpload(null, file);
                              if (name) setAssignmentFile(name);
                            }
                          }
                        }}
                        onClick={() => fileInputRef.current?.click()}
                       >
                         <div className="flex flex-col items-center gap-2">
                           <Icon d={icons.upload} size={20} className="text-emerald-500 group-hover:scale-110 transition-all" />
                           <p className={`text-[9px] font-black uppercase tracking-widest ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Drop Research PDF to Ground Your Answer</p>
                         </div>
                       </div>

                       <div className="space-y-4">
                          <p className={`text-[10px] font-black uppercase tracking-widest ml-1 ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Selected Knowledge Asset</p>
                          <div className="flex gap-4">
                              <select value={assignmentFile} onChange={e => setAssignmentFile(e.target.value)} className={`flex-1 px-6 py-4 rounded-2xl border text-[10px] font-black uppercase tracking-widest outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-slate-400" : "bg-slate-50 border-slate-200 text-slate-600 shadow-sm"}`}>
                                <option value="">Full Knowledge Base</option>
                                {documents.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                              </select>
                          </div>
                       </div>

                       <div className="space-y-4">
                          <p className={`text-[10px] font-black uppercase tracking-widest ml-1 ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Library Folder (Quick Select)</p>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {documents.map((doc, idx) => (
                              <div 
                                key={idx} 
                                onClick={() => setAssignmentFile(doc.name)}
                                className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 group/file ${assignmentFile === doc.name ? "bg-emerald-500/10 border-emerald-500/50 shadow-lg shadow-emerald-500/5" : (uiMode === "dark" ? "bg-slate-950/40 border-slate-800 hover:border-emerald-500/30" : "bg-white border-slate-200 hover:shadow-md")}`}
                              >
                                <Icon d={icons.docs} size={14} className={assignmentFile === doc.name ? "text-emerald-500" : "text-slate-600 group-hover/file:text-emerald-500 transition-colors"} />
                                <span className={`text-[10px] font-bold truncate ${assignmentFile === doc.name ? (uiMode === "dark" ? "text-emerald-400" : "text-emerald-600") : (uiMode === "dark" ? "text-slate-500" : "text-slate-600")}`}>{doc.name}</span>
                              </div>
                            ))}
                            {documents.length === 0 && (
                              <div className={`col-span-full py-8 text-center border-2 border-dashed rounded-3xl ${uiMode === "dark" ? "border-slate-800/40 text-slate-600" : "border-slate-100 text-slate-400"}`}>
                                <p className="text-[9px] font-black uppercase tracking-widest">Library Empty - Drop Files Above</p>
                              </div>
                            )}
                          </div>
                       </div>
                       {assignmentFile && (
                          <div className="mt-8 mb-4 animate-in zoom-in-95 duration-500">
                             <div className={`p-4 rounded-[2.5rem] border shadow-2xl relative overflow-hidden ${uiMode === "dark" ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200"}`}>
                                <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500" />
                                <div className="flex items-center justify-between px-6 py-4 mb-2">
                                   <div className="flex flex-col">
                                      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-500 mb-1">Live Academic Context</p>
                                      <h4 className={`text-xs font-bold truncate max-w-md ${uiMode === "dark" ? "text-slate-200" : "text-slate-900"}`}>{assignmentFile}</h4>
                                   </div>
                                   <div className="flex items-center gap-3">
                                      <button 
                                        onClick={() => setPreviewFile(assignmentFile)}
                                        className={`p-3 rounded-xl transition-all ${uiMode === "dark" ? "bg-slate-900 text-slate-400 hover:text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
                                        title="Fullscreen"
                                      >
                                        <Icon d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" size={14} />
                                      </button>
                                      <button 
                                        onClick={() => setAssignmentFile("")}
                                        className={`p-3 rounded-xl transition-all ${uiMode === "dark" ? "bg-slate-900 text-slate-400 hover:text-rose-500" : "bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-500"}`}
                                      >
                                        <Icon d="M18 6L6 18M6 6l12 12" size={14} />
                                      </button>
                                   </div>
                                </div>
                                <div className="h-[600px] w-full rounded-2xl overflow-hidden border border-slate-800/20 bg-slate-900">
                                   <AuthenticatedIframe 
                                     src={`http://localhost:8000/docs/view/${encodeURIComponent(assignmentFile)}`} 
                                     className="w-full h-full"
                                     title="PDF Preview"
                                   />
                                </div>
                             </div>
                          </div>
                       )}
                       <textarea 
                        value={assignmentRaw} 
                        onChange={e => setAssignmentRaw(e.target.value)}
                        placeholder="Paste your raw notes or question here..."
                        className={`w-full h-48 border rounded-3xl p-8 text-sm outline-none transition-all shadow-inner leading-relaxed ${uiMode === "dark" ? "bg-slate-950/80 border-slate-800 text-slate-200 focus:border-emerald-500/50" : "bg-emerald-50/30 border-emerald-100 text-slate-800 focus:border-emerald-400"}`}
                       />
                       <button 
                        onClick={handleFormatAssignment}
                        disabled={loading || !assignmentRaw.trim()}
                        className="w-full py-5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-2xl font-black uppercase text-xs tracking-[0.3em] hover:scale-[1.01] active:scale-[0.99] transition-all shadow-xl shadow-emerald-500/20"
                       >
                        {loading ? <Spinner size={16} /> : "Structure Academic Answer"}
                       </button>
                    </div>
                 </div>

                 {assignmentFormatted && (
                   <div className={`mt-10 p-10 rounded-[3rem] animate-in slide-in-from-top-4 border shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                      <div className="flex items-center justify-between mb-8">
                         <h3 className="text-xs font-black text-emerald-500 uppercase tracking-[0.3em] flex items-center gap-3">
                           <Icon d={icons.sparkle} size={14} />
                           High-Performance Output
                         </h3>
                         <button onClick={() => { navigator.clipboard.writeText(assignmentFormatted); alert("Copied!"); }} className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl hover:bg-emerald-500 hover:text-white transition-all"><Icon d={icons.copy} size={16} /></button>
                      </div>
                      <div className={`prose prose-invert max-w-none text-sm leading-relaxed ${uiMode === "dark" ? "text-slate-300" : "text-slate-700"}`}>
                         {assignmentFormatted.split("\n").map((line, i) => (
                           <p key={i} className={line.match(/^[123]\./) ? "font-black text-emerald-500 mt-6 uppercase tracking-widest text-[10px]" : ""}>
                             {line}
                           </p>
                         ))}
                      </div>
                   </div>
                 )}
                 <HistoryList items={toolHistory.assignment} type="assignment" onLoad={loadToolHistoryItem} uiMode={uiMode} />
              </div>
            )}

            {activeTab === "profile" && (
              <div className="max-w-2xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex items-center justify-between mb-10">
                  <h2 className="text-3xl font-black text-white uppercase tracking-tight">Identity Hub</h2>
                  <button 
                    onClick={() => setActiveTab("chat")}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-900/50 border border-slate-800 rounded-xl text-slate-400 hover:text-white transition-all text-[10px] font-black uppercase tracking-widest"
                  >
                    <Icon d="M19 12H5M12 19l-7-7 7-7" size={14} />
                    Back to Workspace
                  </button>
                </div>

                <div className="bg-slate-900/40 border border-slate-800 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 via-purple-500 to-rose-500" />
                  
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Original Name</label>
                        <input 
                          type="text" 
                          value={tempProfile.name} 
                          onChange={e => setTempProfile({...tempProfile, name: e.target.value})}
                          placeholder="e.g. John Doe"
                          className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl px-6 py-4 text-slate-200 outline-none focus:border-purple-500 transition-all font-bold text-sm"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Phone Number</label>
                        <input 
                          type="text" 
                          value={tempProfile.phone} 
                          onChange={e => setTempProfile({...tempProfile, phone: e.target.value})}
                          placeholder="+1 234 567 890"
                          className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl px-6 py-4 text-slate-200 outline-none focus:border-purple-500 transition-all font-bold text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Email Address</label>
                      <input 
                        type="email" 
                        value={tempProfile.email} 
                        onChange={e => setTempProfile({...tempProfile, email: e.target.value})}
                        placeholder="john@example.com"
                        className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl px-6 py-4 text-slate-200 outline-none focus:border-purple-500 transition-all font-bold text-sm"
                      />
                    </div>

                    <div className={`p-6 rounded-2xl border transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800/60" : "bg-slate-50 border-slate-200 shadow-sm"}`}>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">UI Color Exchange (Theme)</p>
                      <div className="flex gap-4">
                        {["DARK", "LIGHT"].map(m => (
                          <button key={m} onClick={() => setUiMode(m.toLowerCase())} className={`flex-1 py-3 rounded-xl text-[10px] font-black tracking-widest transition-all ${uiMode === m.toLowerCase() ? (uiMode === "dark" ? "bg-white text-slate-900 shadow-lg" : "bg-slate-900 text-white shadow-lg") : (uiMode === "dark" ? "bg-slate-900 text-slate-500 border border-slate-800" : "bg-white text-slate-400 border border-slate-200")}`}>
                            {m === "DARK" ? "🌙 DARK MODE" : "☀️ LIGHT MODE"}
                          </button>
                        ))}
                      </div>
                    </div>


                    
                    <div className="flex gap-4 pt-4">
                      <button 
                        onClick={handleSaveProfile}
                        className={`flex-1 py-4 rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] transition-all shadow-xl ${saveStatus ? "bg-emerald-500 text-white" : "bg-white text-slate-900 hover:scale-[1.02] active:scale-[0.98]"}`}
                      >
                        {saveStatus ? "✓ Profile Saved" : "Save Changes"}
                      </button>
                      <button onClick={handleLogout} className="px-8 py-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-[10px] font-black uppercase tracking-widest text-rose-500 hover:bg-rose-500 hover:text-white transition-all shadow-xl">
                        Log Out
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "about" && (
              <div className="max-w-4xl mx-auto py-12 animate-in fade-in slide-in-from-bottom-6">
                <div className="text-center mb-16">
                  <h2 className={`text-4xl font-black mb-4 uppercase tracking-tighter ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Platform Vision</h2>
                  <div className="w-24 h-1.5 bg-gradient-to-r from-cyan-500 to-purple-600 mx-auto rounded-full" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {[
                    { t: "Academic RAG Engine", d: "Smart Study AI utilizes a sophisticated Retrieval Augmented Generation (RAG) architecture. By combining vector-based semantic search with high-density LLM reasoning, we ensure that every answer is grounded in your specific documents.", i: icons.sparkle, c: "from-cyan-500/20 to-blue-500/20" },
                    { t: "Vector Neural Store", d: "High-performance document indexing using FAISS for sub-millisecond information retrieval. We transform your PDFs into multi-dimensional embeddings, allowing the AI to 'understand' context, not just keywords.", i: icons.chart, c: "from-purple-500/20 to-indigo-500/20" },

                    { t: "Pedagogical Assessment", d: "The integrated quiz engine doesn't just test knowledge—it builds it. With real-time explanations and incorrect-answer analysis, we provide a closed-loop learning cycle for maximum retention.", i: icons.quiz, c: "from-emerald-500/20 to-teal-500/20" }
                  ].map((f, i) => (
                    <div key={i} className={`p-10 rounded-[3rem] border transition-all hover:scale-[1.02] relative overflow-hidden group shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                      <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${f.c}`} />
                      <div className="flex items-center gap-5 mb-8">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${uiMode === "dark" ? "bg-slate-800 text-cyan-400" : "bg-slate-100 text-cyan-600"}`}>
                          <Icon d={f.i} size={24} />
                        </div>
                        <h3 className={`text-lg font-black uppercase tracking-tight ${uiMode === "dark" ? "text-slate-100" : "text-slate-900"}`}>{f.t}</h3>
                      </div>
                      <p className={`text-sm leading-relaxed font-medium ${uiMode === "dark" ? "text-slate-400" : "text-slate-600"}`}>{f.d}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-16 text-center">
                  <p className={`text-[10px] font-black uppercase tracking-[0.4em] ${uiMode === "dark" ? "text-slate-600" : "text-slate-400"}`}>V 2.5.0 • Academic Production Grade</p>
                </div>
              </div>
            )}

            {activeTab === "quiz" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                 {/* Mode Selection Toggle */}
                 <div className="flex justify-center mb-10">
                    <div className={`p-1.5 rounded-2xl flex gap-2 border shadow-xl ${uiMode === "dark" ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200"}`}>
                       {[
                         { id: "quiz", label: "Interactive Quiz", icon: icons.quiz, color: "rose" },
                         { id: "flashcards", label: "Flashcard Deck", icon: icons.sparkle, color: "purple" }
                       ].map(mode => (
                         <button 
                           key={mode.id}
                           onClick={() => {
                             setLearningMode(mode.id);
                             setQuiz(null);
                             setFlashcards(null);
                           }}
                           className={`flex items-center gap-3 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${learningMode === mode.id ? (mode.id === "quiz" ? "bg-rose-500 text-white shadow-lg shadow-rose-500/20" : "bg-purple-500 text-white shadow-lg shadow-purple-500/20") : (uiMode === "dark" ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-900")}`}
                         >
                           <Icon d={mode.icon} size={14} />
                           {mode.label}
                         </button>
                       ))}
                    </div>
                 </div>

                 {!quiz && !flashcards ? (
                   <div className={`p-10 rounded-[3rem] border shadow-2xl relative overflow-hidden mb-10 animate-in fade-in zoom-in-95 ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                      <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${learningMode === "quiz" ? "from-rose-500 to-amber-500" : "from-purple-500 to-indigo-500"}`} />
                      
                      <div className="text-center mb-8">
                        <h2 className={`text-3xl font-black mb-2 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>
                          {learningMode === "quiz" ? "Intelligent Assessment" : "Concept Flashcards"}
                        </h2>
                        <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>
                          {learningMode === "quiz" ? "Generate adaptive quizzes to verify knowledge retention" : "Convert complex topics into easy-to-learn memory cards"}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                        <div>
                          <p className={`text-[10px] font-black uppercase tracking-widest mb-3 ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Target Topic</p>
                          <input 
                            type="text" 
                            value={quizTopic} 
                            onChange={e => setQuizTopic(e.target.value)} 
                            placeholder={learningMode === "quiz" ? "e.g. Quantum Physics, Biology..." : "e.g. Chemical Bonds, History Dates..."} 
                            className={`w-full px-6 py-4 rounded-2xl border text-sm font-bold outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-slate-200 focus:border-rose-500/50" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-rose-400"}`} 
                          />
                        </div>
                        {learningMode === "quiz" ? (
                          <div>
                            <div className="flex justify-between mb-3">
                              <p className={`text-[10px] font-black uppercase tracking-widest ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Question Volume</p>
                              <span className="text-[10px] font-black text-rose-500">{quizCount} Questions</span>
                            </div>
                            <input 
                              type="range" min="5" max="50" step="5"
                              value={quizCount}
                              onChange={(e) => setQuizCount(parseInt(e.target.value))}
                              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center justify-center h-full pt-6">
                             <div className={`p-4 rounded-2xl border border-dashed ${uiMode === "dark" ? "bg-slate-950/30 border-slate-800 text-slate-600" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
                                <p className="text-[9px] font-black uppercase tracking-widest">Flashcard generation is optimized for key concepts</p>
                             </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="flex flex-wrap gap-4">
                        <select value={quizFile} onChange={e => setQuizFile(e.target.value)} className={`px-6 py-4 rounded-2xl border text-[10px] font-black uppercase tracking-widest outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-slate-400" : "bg-slate-50 border-slate-200 text-slate-600"}`}>
                          <option value="">Full Knowledge Base</option>
                          {documents.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                        </select>
                        <button 
                          onClick={learningMode === "quiz" ? handleGenerateQuiz : handleGenerateFlashcards} 
                          disabled={loading || (!quizTopic.trim() && !quizFile)} 
                          className={`flex-1 px-8 py-4 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] hover:scale-105 active:scale-95 transition-all shadow-xl ${learningMode === "quiz" ? "bg-gradient-to-r from-rose-500 to-orange-500 shadow-rose-500/20" : "bg-gradient-to-r from-purple-500 to-indigo-600 shadow-purple-500/20"}`}
                        >
                          {loading ? <Spinner size={16} /> : (learningMode === "quiz" ? "Initialize Assessment" : "Generate Flashcards")}
                        </button>
                      </div>
                   </div>
                 ) : (
                   <div className="animate-in fade-in slide-in-from-right-4">
                      <div className="flex justify-between items-center mb-6">
                        <button 
                          onClick={() => { setQuiz(null); setFlashcards(null); }}
                          className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest ${uiMode === "dark" ? "bg-slate-900 border-slate-800 text-slate-400 hover:text-white" : "bg-white border-slate-200 text-slate-500 hover:text-slate-900 shadow-sm"}`}
                        >
                          <Icon d="M19 12H5M12 19l-7-7 7-7" size={14} />
                          Back to Config
                        </button>
                        <Badge variant={learningMode === "quiz" ? "rose" : "purple"}>
                          {learningMode === "quiz" ? "Assessment Mode" : "Retention Mode"}
                        </Badge>
                      </div>
                      <QuizDisplay 
                         quiz={quiz} 
                         flashcards={flashcards} 
                         mode={learningMode} 
                         loading={loading} 
                         uiMode={uiMode} 
                         onComplete={handleQuizComplete} 
                       />
                   </div>
                 )}
                 <HistoryList items={toolHistory.quiz} type="quiz" onLoad={loadToolHistoryItem} uiMode={uiMode} />
              </div>
            )}

            {activeTab === "writer" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                  <div className={`p-10 rounded-[3rem] border shadow-2xl relative overflow-hidden ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-600" />
                    <div className="text-center mb-8">
                       <h2 className={`text-3xl font-black mb-2 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Writer Studio</h2>
                       <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>Compose Academic Essays & Research Papers</p>
                    </div>

                    <div className="flex gap-4">
                      <input 
                        type="text" 
                        value={essayTopic} 
                        onChange={e => setEssayTopic(e.target.value)} 
                        placeholder="Enter essay topic (e.g. Impact of AI in Healthcare)..." 
                        className={`flex-1 px-8 py-5 rounded-2xl border text-sm font-bold outline-none transition-all shadow-inner ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-slate-200 focus:border-indigo-500/50" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-400"}`} 
                      />
                      <button 
                        onClick={handleGenerateEssay} 
                        disabled={loading || !essayTopic.trim()}
                        className="px-10 bg-gradient-to-br from-indigo-600 to-purple-700 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl shadow-indigo-500/20 disabled:opacity-30"
                      >
                        {loading ? <Spinner size={16} /> : "Compose"}
                      </button>
                    </div>
                  </div>

                {essay && (
                  <div className={`p-12 rounded-[3rem] border shadow-2xl animate-in slide-in-from-top-4 relative overflow-hidden ${uiMode === "dark" ? "bg-slate-900/40 border-slate-700/50 text-slate-300" : "bg-white border-slate-200 text-slate-800 shadow-xl"}`}>
                    <div className="absolute top-6 right-8">
                       <button onClick={handleDownloadEssay} className={`p-3 rounded-xl transition-all ${uiMode === "dark" ? "bg-slate-800 text-slate-400 hover:text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
                         <Icon d={icons.download} size={16} />
                       </button>
                    </div>
                    <div className="prose prose-sm max-w-none leading-relaxed font-medium" dangerouslySetInnerHTML={{ __html: essay.essay }} />
                  </div>
                )}

                <HistoryList items={toolHistory.writer} type="writer" onLoad={loadToolHistoryItem} uiMode={uiMode} />
              </div>
            )}

            {activeTab === "summarize" && (
              <div className="max-w-3xl mx-auto">
                <div className="bg-slate-900/40 border border-slate-800 p-10 rounded-[3rem] text-center">
                  <h2 className="text-2xl font-black mb-4">AI Document Distillation</h2>
                  <div className="flex flex-col gap-4">
                    <select value={summaryFile} onChange={e => setSummaryFile(e.target.value)} className="bg-slate-950/50 border border-slate-800 rounded-2xl px-6 py-4 text-slate-200 outline-none">
                      <option value="">📁 Summarize Entire Library</option>
                      {documents.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                    </select>
                    <div className="relative">
                      <p className="absolute -top-3 left-6 px-2 bg-slate-900 text-[8px] font-black text-cyan-400 uppercase tracking-widest z-10">Topic Filter (Optional)</p>
                      <input 
                        type="text" 
                        value={summaryTopic} 
                        onChange={e => setSummaryTopic(e.target.value)} 
                        placeholder="e.g. Ethics, Photosynthesis..." 
                        className={`w-full px-6 py-4 rounded-2xl border text-sm font-bold outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-slate-200 focus:border-cyan-500/50" : "bg-slate-50 border-slate-200 text-slate-900 focus:border-cyan-400"}`} 
                      />
                    </div>
                    <button 
                      onClick={handleSummarize} 
                      disabled={loading}
                      className="bg-cyan-500 text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl shadow-cyan-500/20"
                    >
                      {loading ? <Spinner size={16} /> : "Generate Summary"}
                    </button>
                  </div>
                </div>
                {summary && !loading && (
                  <div className="mt-10 bg-slate-900/60 border border-slate-700/50 rounded-[2.5rem] p-12 relative shadow-2xl animate-in zoom-in-95 duration-500">
                    <div className="absolute top-8 right-10">
                      <button onClick={handleDownloadSummary} className="p-3 bg-slate-800 text-slate-400 rounded-xl hover:text-white transition-all shadow-lg">
                        <Icon d={icons.download} size={18} />
                      </button>
                    </div>
                    <div className="prose prose-invert max-w-none">
                       <div dangerouslySetInnerHTML={{ __html: summary.summary }} />
                    </div>
                  </div>
                )}
                {loading && (
                  <div className="mt-10 p-20 text-center animate-pulse">
                     <div className="w-16 h-16 border-4 border-t-cyan-500 rounded-full animate-spin border-cyan-500/10 mx-auto mb-6" />
                     <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Distilling Knowledge Core...</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="max-w-2xl mx-auto py-10 animate-in fade-in">
                <h2 className={`text-3xl font-black mb-12 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Study Taskmaster</h2>
                <div className={`p-6 rounded-[2.5rem] border shadow-2xl mb-10 transition-all ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                   <form onSubmit={addTodo} className="flex gap-4">
                     <input 
                       type="text" 
                       value={newTodo} 
                       onChange={e => setNewTodo(e.target.value)} 
                       placeholder="Add a new academic goal..." 
                       className={`flex-1 bg-transparent text-sm font-bold outline-none ${uiMode === "dark" ? "text-slate-200" : "text-slate-900"}`} 
                     />
                     <button type="submit" className="w-12 h-12 bg-blue-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 hover:scale-105 transition-all"><Icon d="M12 5v14M5 12h14" size={20} /></button>
                   </form>
                </div>
                
                <div className="space-y-4">
                  {todos.map(todo => (
                    <div key={todo.id} className={`group flex items-center gap-5 border p-6 rounded-[2rem] transition-all shadow-lg ${uiMode === "dark" ? "bg-slate-900/20 border-slate-800/40" : "bg-white border-slate-200"}`}>
                      <button onClick={() => toggleTodo(todo.id)} className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all ${todo.done ? "bg-blue-500 border-blue-500 shadow-lg shadow-blue-500/20" : (uiMode === "dark" ? "border-slate-800 hover:border-blue-500" : "border-slate-200 hover:border-blue-400")}`}>
                        {todo.done && <Icon d="M20 6L9 17l-5-5" size={14} className="text-white" />}
                      </button>
                      <span className={`flex-1 font-bold text-sm transition-all ${todo.done ? "text-slate-500 line-through opacity-50" : (uiMode === "dark" ? "text-slate-200" : "text-slate-900")}`}>{todo.text}</span>
                      <button onClick={() => deleteTodo(todo.id)} className="p-2 text-slate-500 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"><Icon d={icons.trash} size={18} /></button>
                    </div>
                  ))}
                  {todos.length === 0 && (
                    <div className="text-center py-20">
                      <p className="text-slate-500 text-sm font-medium">All academic goals achieved. Ready for more?</p>
                    </div>
                  )}
                </div>
              </div>
            )}
            {activeTab === "analytics" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                    {/* Readiness Analyzer Card */}
                    <div className={`col-span-1 md:col-span-2 p-10 rounded-[3rem] border relative overflow-hidden shadow-2xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                       <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-lime-500 via-emerald-500 to-teal-500" />
                       <div className="flex flex-col md:flex-row items-center gap-10">
                          <div className="relative w-40 h-40 flex items-center justify-center">
                             <svg className="w-full h-full transform -rotate-90">
                                <circle cx="80" cy="80" r="70" fill="none" stroke={uiMode === "dark" ? "#1e293b" : "#f1f5f9"} strokeWidth="12" />
                                <circle cx="80" cy="80" r="70" fill="none" stroke="url(#gradient)" strokeWidth="12" strokeDasharray={440} strokeDashoffset={440 - (440 * analytics.readiness) / 100} strokeLinecap="round" className="transition-all duration-1000 ease-out" />
                                <defs>
                                   <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                      <stop offset="0%" stopColor="#84cc16" />
                                      <stop offset="100%" stopColor="#10b981" />
                                   </linearGradient>
                                </defs>
                             </svg>
                             <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className={`text-4xl font-black ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>{analytics.readiness}%</span>
                                <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Ready</span>
                             </div>
                          </div>
                          <div className="flex-1 text-center md:text-left">
                             <h2 className={`text-3xl font-black mb-4 uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Readiness Analyzer</h2>
                             <p className={`text-sm leading-relaxed mb-6 font-medium ${uiMode === "dark" ? "text-slate-400" : "text-slate-600"}`}>
                                {analytics.readiness >= 80 ? "You are operating at peak academic performance. Your knowledge retention is exceptional." : 
                                 analytics.readiness >= 50 ? "You have a solid foundation, but some core concepts require additional distillation." : 
                                 "Significant review is required. Focus on the identified weak topics to build your baseline."}
                             </p>
                             <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                                <Badge variant="emerald">MASTERED: {analytics.quizCount} ASSESSMENTS</Badge>
                                <Badge variant="purple">SESSIONS: {analytics.totalChats}</Badge>
                             </div>
                          </div>
                       </div>
                    </div>

                    {/* Weak Topics / Focus Area */}
                    <div className={`p-8 rounded-[2.5rem] border shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                       <h3 className={`text-xs font-black mb-6 uppercase tracking-[0.2em] flex items-center gap-2 ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>
                          <Icon d={icons.quiz} size={14} className="text-rose-500" />
                          Academic Focus Area
                       </h3>
                       <div className="space-y-3">
                          {analytics.weakTopics && analytics.weakTopics.length > 0 ? analytics.weakTopics.map((topic, i) => (
                             <div key={i} className={`p-4 rounded-xl border flex items-center justify-between group transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800/60 hover:border-rose-500/30" : "bg-slate-50 border-slate-200 hover:border-rose-400/30"}`}>
                                <span className={`text-xs font-bold ${uiMode === "dark" ? "text-slate-300" : "text-slate-700"}`}>{topic}...</span>
                                <div className="w-1.5 h-1.5 rounded-full bg-rose-500 group-hover:animate-ping" />
                             </div>
                          )) : (
                             <div className="py-10 text-center">
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">No weak topics identified yet.</p>
                             </div>
                          )}
                       </div>
                    </div>

                    {/* Performance History Visualization */}
                    <div className={`p-8 rounded-[2.5rem] border shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                       <h3 className={`text-xs font-black mb-6 uppercase tracking-[0.2em] flex items-center gap-2 ${uiMode === "dark" ? "text-slate-500" : "text-slate-400"}`}>
                          <Icon d={icons.chart} size={14} className="text-emerald-500" />
                          Performance Mastery
                       </h3>
                       <div className="flex items-end justify-between h-32 gap-2 px-2 mb-6">
                          {analytics.quizHistory.slice(-10).map((h, i) => (
                             <div key={i} className="flex-1 group relative">
                                <div 
                                  className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-md transition-all duration-700 ease-out hover:scale-x-110 cursor-help"
                                  style={{ height: `${Math.max(h.value, 10)}%` }}
                                >
                                   <div className="absolute -top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all bg-slate-900 text-[10px] font-black px-2 py-1 rounded border border-slate-700 text-white z-10">
                                      {h.value}%
                                   </div>
                                </div>
                             </div>
                          ))}
                          {analytics.quizHistory.length === 0 && (
                             <div className="w-full h-full flex items-center justify-center text-slate-600 text-[10px] font-black uppercase tracking-widest opacity-30">
                                No quiz history found
                             </div>
                          )}
                       </div>
                       <p className={`text-[9px] font-bold uppercase tracking-widest text-center ${uiMode === "dark" ? "text-slate-600" : "text-slate-400"}`}>
                          Cognitive Expansion Index: {analytics.quizScores.length} data points
                       </p>
                    </div>

                    {/* Daily Study Pulse */}
                    <div className={`col-span-1 md:col-span-2 p-10 rounded-[3rem] border relative overflow-hidden shadow-2xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                       <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-indigo-600" />
                       <div className="flex justify-between items-center mb-8">
                          <div>
                             <h3 className={`text-xl font-black uppercase tracking-tight ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>Daily Study Pulse</h3>
                             <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Consistency is the key to mastery</p>
                          </div>
                          <div className="flex gap-2">
                             {[0,1,2,3,4,5,6].map(i => (
                                <div key={i} className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] ${i === 6 ? "bg-indigo-500 text-white" : (uiMode === "dark" ? "bg-slate-800 text-slate-600" : "bg-slate-100 text-slate-400")}`}>
                                   {['S','M','T','W','T','F','S'][i]}
                                </div>
                             ))}
                          </div>
                       </div>
                       <div className="grid grid-cols-7 gap-4">
                          {[...Array(14)].map((_, i) => {
                             const intensity = Math.floor(Math.random() * 100); // Simulated intensity
                             return (
                                <div key={i} className="aspect-square rounded-xl relative group" style={{ backgroundColor: uiMode === "dark" ? `rgba(99, 102, 241, ${intensity/100})` : `rgba(79, 70, 229, ${intensity/100})` }}>
                                   <div className="absolute inset-0 border border-white/5 rounded-xl" />
                                   <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all bg-slate-900 text-[8px] font-black px-2 py-1 rounded border border-slate-700 text-white z-10 whitespace-nowrap">
                                      {intensity}% Study Load
                                   </div>
                                </div>
                             );
                          })}
                       </div>
                    </div>
                 </div>
              </div>
            )}

            {activeTab === "profile" && (
              <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4">
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    
                    {/* User Card */}
                    <div className={`md:col-span-1 p-10 rounded-[3rem] border flex flex-col items-center text-center shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                       <div className="w-24 h-24 bg-gradient-to-br from-purple-500 via-indigo-600 to-purple-800 rounded-3xl flex items-center justify-center text-4xl font-black text-white shadow-2xl mb-6">
                          {user?.username?.charAt(0).toUpperCase()}
                       </div>
                       <h2 className={`text-2xl font-black mb-2 ${uiMode === "dark" ? "text-white" : "text-slate-900"}`}>{profileData.name || user?.username}</h2>
                       <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-8">{profileData.goal || "Academic Researcher"}</p>
                       
                       <div className="w-full space-y-4 pt-6 border-t border-slate-800/40">
                          <div className="flex justify-between items-center">
                             <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">ID Hash</span>
                             <span className="text-[10px] font-bold text-slate-400">#SM-{user?.id || "001"}</span>
                          </div>
                          <div className="flex justify-between items-center">
                             <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Status</span>
                             <Badge variant="emerald">Active</Badge>
                          </div>
                       </div>
                    </div>

                    {/* Settings & Change Password */}
                    <div className={`md:col-span-2 space-y-8`}>
                       
                       {/* Change Password Form */}
                       <div className={`p-10 rounded-[3rem] border shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                          <h3 className={`text-sm font-black mb-8 uppercase tracking-[0.2em] flex items-center gap-2 ${uiMode === "dark" ? "text-slate-300" : "text-slate-900"}`}>
                             <Icon d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" size={16} className="text-purple-500" />
                             Security Protocol Update
                          </h3>
                          
                          <form onSubmit={async (e) => {
                            e.preventDefault();
                            setError("");
                            setSuccess("");
                            const oldPwd = e.target.old.value;
                            const newPwd = e.target.new.value;
                            const confirmPwd = e.target.confirm.value;
                            
                            if (newPwd !== confirmPwd) return setError("New passwords do not match");
                            
                            try {
                              const formData = new FormData();
                              formData.append("current_password", oldPwd);
                              formData.append("new_password", newPwd);
                              const res = await api.post("/auth/change-password", formData);
                              setSuccess(res.data.message);
                              e.target.reset();
                            } catch (err) {
                              setError(err.response?.data?.detail || "Security update failed");
                            }
                          }} className="space-y-5">
                             <div className="space-y-2">
                                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Current Passkey</label>
                                <input name="old" type="password" required className={`w-full px-6 py-4 rounded-2xl border text-sm outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-white focus:border-purple-500/50" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                             </div>
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div className="space-y-2">
                                   <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">New Passkey</label>
                                   <input name="new" type="password" required className={`w-full px-6 py-4 rounded-2xl border text-sm outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-white focus:border-purple-500/50" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                                </div>
                                <div className="space-y-2">
                                   <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Confirm New Passkey</label>
                                   <input name="confirm" type="password" required className={`w-full px-6 py-4 rounded-2xl border text-sm outline-none transition-all ${uiMode === "dark" ? "bg-slate-950/50 border-slate-800 text-white focus:border-purple-500/50" : "bg-slate-50 border-slate-200 text-slate-900"}`} />
                                </div>
                             </div>
                             
                             <button type="submit" className="w-full py-4 bg-gradient-to-r from-purple-600 to-indigo-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-purple-500/20 mt-4">
                                Synchronize Security
                             </button>
                          </form>
                       </div>

                       {/* Preferences Placeholder */}
                       <div className={`p-10 rounded-[3rem] border shadow-xl ${uiMode === "dark" ? "bg-slate-900/40 border-slate-800" : "bg-white border-slate-200"}`}>
                          <h3 className={`text-sm font-black mb-6 uppercase tracking-[0.2em] flex items-center gap-2 ${uiMode === "dark" ? "text-slate-300" : "text-slate-900"}`}>
                             <Icon d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" size={16} className="text-blue-500" />
                             Environment Variables
                          </h3>
                          <div className="flex items-center justify-between p-4 bg-black/20 rounded-2xl border border-white/5">
                             <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Interface Mode</span>
                             <button onClick={() => setUiMode(uiMode === "dark" ? "light" : "dark")} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${uiMode === "dark" ? "bg-slate-800 text-yellow-400" : "bg-slate-200 text-indigo-600"}`}>
                                {uiMode === "dark" ? "Night Shift" : "Day Light"}
                             </button>
                          </div>
                       </div>
                    </div>
                 </div>
              </div>
            )}

          </div>
        </div>
      </main>

      {previewFile && (
        <div className="fixed inset-0 z-[200] bg-slate-950/80 backdrop-blur-2xl flex items-center justify-center p-10 animate-in fade-in duration-500">
          <div className="w-full h-full max-w-6xl bg-slate-900 border border-slate-800 rounded-[2.5rem] flex flex-col relative">
            <div className="p-6 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-white font-black text-sm uppercase">{previewFile}</h3>
              <button onClick={() => setPreviewFile(null)} className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center hover:bg-rose-500 transition-all text-white"><Icon d="M18 6L6 18M6 6l12 12" size={20} /></button>
            </div>
            <div className="flex-1 p-4"><AuthenticatedIframe src={`http://localhost:8000/docs/view/${encodeURIComponent(previewFile)}`} className="w-full h-full rounded-2xl border border-slate-800" /></div>
          </div>
        </div>
      )}
    </div>
  );
}
