
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";

import axios from "axios";

import {
  Activity,
  ArrowUp,
  Bell,
  Bot,
  CalendarDays,
  ChevronRight,
  FileText,
  HeartPulse,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Paperclip,
  Pill,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  User,
  X,
  BookOpen,
  LockKeyhole,
  CheckCircle2,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react";

import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import MedicationTracker from "./components/MedicationTracker";
import Appointments from "./components/Appointments";
import Auth from "./components/Auth";
import HealthAnalytics from "./components/HealthAnalytics";
import VitalTrends from "./components/VitalTrends";
import KnowledgeHub from "./components/KnowledgeHub";
import Notifications from "./components/Notifications";

import api, {
  notificationApi,
  VAPID_PUBLIC_KEY,
} from "./services/api";

import "./App.css";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ConversationSummary = {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
};

type ReportHistoryItem = {
  id: number;
  filename: string;
  file_hash: string | null;
  question: string;
  answer: string | null;
  source_pages: number[];
  sources: {
    page_number: number;
    text: string;
    similarity_score?: number;
  }[];
  created_at: string;
};

type ActivityDay = {
  date: string;
  chats: number;
  reports: number;
};

type NavigationItem = {
  label: string;
  icon: LucideIcon;
};

const navigationGroups: {
  title: string;
  items: NavigationItem[];
}[] = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Overview", icon: LayoutDashboard },
      { label: "AI Assistant", icon: MessageCircle },
      { label: "Report Analysis", icon: FileText },
      { label: "Health Analytics", icon: Activity },
      { label: "History", icon: History },
    ],
  },
  {
    title: "HEALTH MANAGEMENT",
    items: [
      { label: "Health Records", icon: HeartPulse },
      { label: "Vital Trends", icon: TrendingUp },
      { label: "Medication Tracker", icon: Pill },
      { label: "Appointments", icon: CalendarDays },
    ],
  },
  {
    title: "TOOLS & ACCOUNT",
    items: [
      { label: "Knowledge Hub", icon: BookOpen },
      { label: "Notifications", icon: Bell },
      { label: "Privacy & Security", icon: LockKeyhole },
      { label: "Profile & Settings", icon: Settings },
    ],
  },
];

const supportedLanguages = [
  { label: "English", value: "English" },
  { label: "à®¤à®®à®¿à®´à¯ (Tamil)", value: "Tamil" },
  { label: "à¤¹à¤¿à¤¨à¥à¤¦à¥€ (Hindi)", value: "Hindi" },
  { label: "à°¤à±†à°²à±à°—à± (Telugu)", value: "Telugu" },
  { label: "à²•à²¨à³à²¨à²¡ (Kannada)", value: "Kannada" },
  { label: "à´®à´²à´¯à´¾à´³à´‚ (Malayalam)", value: "Malayalam" },
];

function getErrorMessage(error: unknown, fallback: string) {
  if (
    axios.isAxiosError(error) &&
    typeof error.response?.data?.detail === "string"
  ) {
    return error.response.data.detail;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

// CONVERT VAPID PUBLIC KEY INTO THE FORMAT REQUIRED BY PUSH API.
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat(
    (4 - (base64String.length % 4)) % 4
  );

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(
    [...rawData].map((char) => char.charCodeAt(0))
  );
}

function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("mediassist_token") || ""
  );

  const [userEmail, setUserEmail] = useState(
    () => sessionStorage.getItem("mediassist_email") || ""
  );

  const [preferredLanguage, setPreferredLanguage] = useState(() => {
    return localStorage.getItem("mediassist-language") || "English";
  });

  const handleLanguageChange = (language: string) => {
    setPreferredLanguage(language);
    localStorage.setItem("mediassist-language", language);
  };

  const [activeTab, setActiveTab] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm MediAssist AI, your healthcare information assistant. You can ask me general health questions or upload a medical report for help understanding its contents.",
    },
  ]);

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);

  const [activityData, setActivityData] = useState<ActivityDay[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");

  const [conversationHistory, setConversationHistory] = useState<
    ConversationSummary[]
  >([]);

  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const [openingConversationId, setOpeningConversationId] = useState<
    number | null
  >(null);

  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [reportHistoryLoading, setReportHistoryLoading] = useState(false);
  const [reportHistoryError, setReportHistoryError] = useState("");

  const [openingReportId, setOpeningReportId] = useState<number | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfQuestion, setPdfQuestion] = useState("");
  const [pdfAnswer, setPdfAnswer] = useState("");
  const [pdfSources, setPdfSources] = useState<number[]>([]);
  const [pdfFilename, setPdfFilename] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // NOTIFICATION SOUND SETTINGS.
  const [notificationSoundEnabled, setNotificationSoundEnabled] =
    useState(
      () =>
        localStorage.getItem("mediassist-notification-sound") === "true"
    );

  const audioContextRef = useRef<AudioContext | null>(null);

  const knownNotificationIdsRef = useRef<Set<number> | null>(null);

  const notificationPollInProgressRef = useRef(false);

  // WEB PUSH NOTIFICATION SETTINGS.
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushError, setPushError] = useState("");
  const [pushMessage, setPushMessage] = useState("");

  const authHeaders = {
    Authorization: `Bearer ${token}`,
  };

  // PLAY A SHORT TWO-TONE NOTIFICATION SOUND.
  const playNotificationSound = () => {
    if (!notificationSoundEnabled) return;

    const audioContext = audioContextRef.current;

    if (!audioContext || audioContext.state !== "running") return;

    try {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      const currentTime = audioContext.currentTime;

      oscillator.type = "sine";

      oscillator.frequency.setValueAtTime(880, currentTime);
      oscillator.frequency.setValueAtTime(660, currentTime + 0.16);

      gainNode.gain.setValueAtTime(0.0001, currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.12,
        currentTime + 0.02
      );
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        currentTime + 0.45
      );

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(currentTime);
      oscillator.stop(currentTime + 0.46);
    } catch (error) {
      console.error("Unable to play notification sound:", error);
    }
  };

  // ENABLE OR DISABLE NOTIFICATION SOUND.
  const handleToggleNotificationSound = async () => {
    if (notificationSoundEnabled) {
      setNotificationSoundEnabled(false);

      localStorage.setItem(
        "mediassist-notification-sound",
        "false"
      );

      return;
    }

    try {
      const audioContext =
        audioContextRef.current ?? new AudioContext();

      audioContextRef.current = audioContext;

      await audioContext.resume();

      if (audioContext.state !== "running") {
        throw new Error("Audio playback is not available.");
      }

      setNotificationSoundEnabled(true);

      localStorage.setItem(
        "mediassist-notification-sound",
        "true"
      );

      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      const currentTime = audioContext.currentTime;

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, currentTime);

      gainNode.gain.setValueAtTime(0.0001, currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.10,
        currentTime + 0.02
      );
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        currentTime + 0.25
      );

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(currentTime);
      oscillator.stop(currentTime + 0.26);
    } catch (error) {
      console.error("Unable to enable notification sound:", error);

      setNotificationSoundEnabled(false);

      localStorage.setItem(
        "mediassist-notification-sound",
        "false"
      );

      alert(
        "Unable to enable notification sound. Please check your browser settings."
      );
    }
  };

  // REGISTER SERVICE WORKER AND SYNCHRONIZE EXISTING PUSH SUBSCRIPTION.
  useEffect(() => {
    if (!token) {
      setPushEnabled(false);
      return;
    }

    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setPushEnabled(false);
      return;
    }

    let isActive = true;

    const syncPushSubscription = async () => {
      try {
        const registration =
          await navigator.serviceWorker.register("/sw.js");

        await navigator.serviceWorker.ready;

        const subscription =
          await registration.pushManager.getSubscription();

        if (!subscription) {
          if (isActive) {
            setPushEnabled(false);
          }

          return;
        }

        const subscriptionData = subscription.toJSON();

        if (
          !subscriptionData.endpoint ||
          !subscriptionData.keys?.p256dh ||
          !subscriptionData.keys?.auth
        ) {
          throw new Error(
            "The browser returned an incomplete push subscription."
          );
        }

        await api.post(
          "/push/subscribe",
          subscriptionData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (isActive) {
          setPushEnabled(true);
          setPushError("");
          setPushMessage("");

          console.log(
            "Web Push subscription synchronized successfully."
          );
        }
      } catch (error) {
        console.error(
          "Unable to synchronize Web Push subscription:",
          error
        );

        if (isActive) {
          setPushEnabled(false);

          setPushError(
            getErrorMessage(
              error,
              "Unable to synchronize your browser push subscription."
            )
          );
        }
      }
    };

    void syncPushSubscription();

    return () => {
      isActive = false;
    };
  }, [token]);

  // ENABLE WEB PUSH NOTIFICATIONS.
  const handleEnablePush = async () => {
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setPushError(
        "Your browser does not support Web Push notifications."
      );
      return;
    }

    if (!VAPID_PUBLIC_KEY) {
      setPushError(
        "The VAPID public key is missing from the frontend configuration."
      );
      return;
    }

    setPushLoading(true);
    setPushError("");
    setPushMessage("");

    try {
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        throw new Error(
          "Notification permission was not granted. Please allow notifications in your browser settings."
        );
      }

      const registration =
        await navigator.serviceWorker.register("/sw.js");

      await navigator.serviceWorker.ready;

      const existingSubscription =
        await registration.pushManager.getSubscription();

      const subscription =
        existingSubscription ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey:
            urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
        }));

      const subscriptionData = subscription.toJSON();

      if (
        !subscriptionData.endpoint ||
        !subscriptionData.keys?.p256dh ||
        !subscriptionData.keys?.auth
      ) {
        throw new Error(
          "The browser returned an incomplete push subscription."
        );
      }

      await api.post(
        "/push/subscribe",
        subscriptionData,
        { headers: authHeaders }
      );

      setPushEnabled(true);

      setPushMessage(
        "Web Push notifications enabled successfully!"
      );
    } catch (error) {
      console.error("Unable to enable Web Push:", error);

      setPushError(
        getErrorMessage(
          error,
          "Unable to enable Web Push notifications."
        )
      );
    } finally {
      setPushLoading(false);
    }
  };

  // DISABLE WEB PUSH NOTIFICATIONS.
  const handleDisablePush = async () => {
    setPushLoading(true);
    setPushError("");
    setPushMessage("");

    try {
      const registration =
        await navigator.serviceWorker.getRegistration("/");

      const subscription =
        await registration?.pushManager.getSubscription();

      if (subscription) {
        await api.delete("/push/unsubscribe", {
          params: {
            endpoint: subscription.endpoint,
          },
          headers: authHeaders,
        });

        await subscription.unsubscribe();
      }

      setPushEnabled(false);

      setPushMessage(
        "Web Push notifications have been disabled."
      );
    } catch (error) {
      console.error("Unable to disable Web Push:", error);

      setPushError(
        getErrorMessage(
          error,
          "Unable to disable Web Push notifications."
        )
      );
    } finally {
      setPushLoading(false);
    }
  };

  // AUTOMATICALLY CHECK FOR NEW NOTIFICATIONS.
  useEffect(() => {
    if (!token) {
      knownNotificationIdsRef.current = null;
      return;
    }

    let isActive = true;

    const checkForNotifications = async () => {
      if (notificationPollInProgressRef.current) return;

      notificationPollInProgressRef.current = true;

      try {
        const response = await notificationApi.getAll();

        if (!isActive) return;

        const notifications = Array.isArray(response.data)
          ? response.data
          : [];

        const currentIds = new Set<number>(
          notifications.map((item) => item.id)
        );

        if (knownNotificationIdsRef.current === null) {
          knownNotificationIdsRef.current = currentIds;
          return;
        }

        const previousIds = knownNotificationIdsRef.current;

        const hasNewNotification = notifications.some(
          (item) => !previousIds.has(item.id)
        );

        knownNotificationIdsRef.current = currentIds;

        if (hasNewNotification && notificationSoundEnabled) {
          playNotificationSound();
        }
      } catch (error) {
        console.error(
          "Unable to check for new notifications:",
          error
        );
      } finally {
        notificationPollInProgressRef.current = false;
      }
    };

    void checkForNotifications();

    const intervalId = window.setInterval(() => {
      void checkForNotifications();
    }, 10000);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [token, notificationSoundEnabled]);

  const handleAuthenticated = (newToken: string, email: string) => {
    sessionStorage.setItem("mediassist_token", newToken);
    sessionStorage.setItem("mediassist_email", email);

    setToken(newToken);
    setUserEmail(email);
    setConversationId(null);
    setConversationHistory([]);
    setReportHistory([]);
    setActivityData([]);
    setActivityError("");

    knownNotificationIdsRef.current = null;
  };

  const handleLogout = () => {
    sessionStorage.removeItem("mediassist_token");
    sessionStorage.removeItem("mediassist_email");

    setToken("");
    setUserEmail("");
    setConversationId(null);
    setConversationHistory([]);
    setHistoryError("");
    setReportHistory([]);
    setReportHistoryError("");
    setActivityData([]);
    setActivityError("");
    setActiveTab("Overview");

    knownNotificationIdsRef.current = null;

    setMessages([
      {
        role: "assistant",
        content: "Hello! I'm MediAssist AI. Please sign in to continue.",
      },
    ]);

    setSelectedFile(null);
    setPdfQuestion("");
    setPdfAnswer("");
    setPdfSources([]);
    setPdfFilename("");
    setPdfError("");
    setMessage("");

    setPushEnabled(false);
    setPushError("");
    setPushMessage("");
  };

  const loadActivity = async () => {
    if (!token) return;

    setActivityLoading(true);
    setActivityError("");

    try {
      const response = await api.get("/activity", {
        headers: authHeaders,
      });

      const activity = response.data?.activity;

      if (!Array.isArray(activity)) {
        throw new Error("Invalid activity response.");
      }

      setActivityData(activity);
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401
      ) {
        handleLogout();
        return;
      }

      setActivityError(
        getErrorMessage(
          error,
          "Unable to load workspace activity. Please try again."
        )
      );
    } finally {
      setActivityLoading(false);
    }
  };

  const loadReportHistory = async () => {
    if (!token) return;

    setReportHistoryLoading(true);
    setReportHistoryError("");

    try {
      const response = await api.get("/report-history", {
        headers: authHeaders,
      });

      const reports = response.data?.reports;

      if (!Array.isArray(reports)) {
        throw new Error("Invalid report history response.");
      }

      setReportHistory(reports);
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401
      ) {
        handleLogout();
        return;
      }

      setReportHistoryError(
        getErrorMessage(
          error,
          "Unable to load your saved report analyses. Please try again."
        )
      );
    } finally {
      setReportHistoryLoading(false);
    }
  };

  // LOAD DASHBOARD ACTIVITY.
  useEffect(() => {
    if (!token || activeTab !== "Overview") return;

    void loadActivity();
  }, [token, activeTab]);

  // LOAD SAVED REPORTS FOR REPORT-RELATED SECTIONS.
  useEffect(() => {
    if (
      !token ||
      !["Health Analytics", "Health Records", "Vital Trends"].includes(
        activeTab
      )
    ) {
      return;
    }

    void loadReportHistory();
  }, [token, activeTab]);

  const workspaceChartData = activityData.map((item) => ({
    day: new Date(`${item.date}T12:00:00`).toLocaleDateString(
      undefined,
      { weekday: "short" }
    ),
    chats: item.chats,
    reports: item.reports,
  }));

  // SEND AI MESSAGE AND CREATE NOTIFICATION.
  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || sending) return;

    setMessages((previous) => [
      ...previous,
      { role: "user", content: trimmedMessage },
    ]);

    setMessage("");
    setSending(true);

    try {
      const response = await api.post(
        "/chat",
        {
          message: trimmedMessage,
          language: preferredLanguage,
          conversation_id: conversationId,
        },
        {
          headers: authHeaders,
        }
      );

      setConversationId(response.data.conversation_id);

      const assistantResponse =
        response.data.response || "No response was returned.";

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: assistantResponse,
        },
      ]);

      void notificationApi
        .create({
          title: "AI Assistant response ready",
          message:
            "MediAssist AI has successfully responded to your question.",
          notification_type: "assistant",
        })
        .catch((error) => {
          console.error(
            "Unable to create AI notification:",
            error
          );
        });

      void loadActivity();
    } catch (error: unknown) {
      let errorMessage =
        "Unable to contact MediAssist AI. Please try again.";

      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          handleLogout();
          return;
        }

        if (typeof error.response?.data?.detail === "string") {
          errorMessage = error.response.data.detail;
        }
      }

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: errorMessage },
      ]);
    } finally {
      setSending(false);
    }
  };

  // ANALYZE PDF AND CREATE NOTIFICATION.
  const handleAnalyzePdf = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedFile || !pdfQuestion.trim() || analyzing) return;

    setAnalyzing(true);
    setPdfError("");
    setPdfAnswer("");
    setPdfSources([]);
    setPdfFilename("");

    const formData = new FormData();

    formData.append("file", selectedFile);
    formData.append("question", pdfQuestion.trim());
    formData.append("language", preferredLanguage);

    try {
      const response = await api.post("/analyze-pdf", formData, {
        headers: authHeaders,
      });

      setPdfAnswer(response.data.answer || "No answer was returned.");
      setPdfSources(response.data.source_pages || []);
      setPdfFilename(response.data.filename || selectedFile.name);

      void notificationApi
        .create({
          title: "Medical report analysis completed",
          message: `Your medical report "${selectedFile.name}" has been analyzed successfully.`,
          notification_type: "report",
        })
        .catch((error) => {
          console.error(
            "Unable to create report notification:",
            error
          );
        });

      void loadActivity();
      void loadReportHistory();
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          handleLogout();
          return;
        }

        const detail = error.response?.data?.detail;

        setPdfError(
          typeof detail === "string"
            ? detail
            : "Unable to analyze the PDF. Please try again."
        );
      } else {
        setPdfError("Something went wrong while analyzing the PDF.");
      }
    } finally {
      setAnalyzing(false);
    }
  };

  // FILE SELECTION.
  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      alert("Please select a PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("Please select a PDF smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setPdfQuestion("");
    setPdfAnswer("");
    setPdfSources([]);
    setPdfFilename("");
    setPdfError("");

    setActiveTab("Report Analysis");
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setPdfQuestion("");
    setPdfAnswer("");
    setPdfSources([]);
    setPdfFilename("");
    setPdfError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // START NEW CHAT.
  const startNewChat = () => {
    setConversationId(null);

    setMessages([
      {
        role: "assistant",
        content:
          "Hello! I'm MediAssist AI. What would you like to know today?",
      },
    ]);

    setMessage("");
    setSelectedFile(null);
    setPdfQuestion("");
    setPdfAnswer("");
    setPdfSources([]);
    setPdfFilename("");
    setPdfError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setActiveTab("AI Assistant");
    setSidebarOpen(false);
  };

  const navigateTo = (tab: string) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  // LOAD CONVERSATION HISTORY.
  useEffect(() => {
    if (!token || activeTab !== "History") return;

    let isCurrent = true;

    const loadConversationHistory = async () => {
      setHistoryLoading(true);
      setHistoryError("");

      try {
        const response = await api.get("/conversations", {
          headers: authHeaders,
        });

        if (isCurrent) {
          setConversationHistory(
            Array.isArray(response.data) ? response.data : []
          );
        }
      } catch (error: unknown) {
        if (!isCurrent) return;

        if (
          axios.isAxiosError(error) &&
          error.response?.status === 401
        ) {
          handleLogout();
          return;
        }

        setHistoryError(
          getErrorMessage(
            error,
            "Unable to load your conversation history. Please try again."
          )
        );
      } finally {
        if (isCurrent) {
          setHistoryLoading(false);
        }
      }
    };

    void loadConversationHistory();
    void loadReportHistory();

    return () => {
      isCurrent = false;
    };
  }, [activeTab, token]);

  // OPEN SAVED CONVERSATION.
  const openConversation = async (selectedId: number) => {
    if (openingConversationId !== null) return;

    setOpeningConversationId(selectedId);
    setHistoryError("");

    try {
      const response = await api.get(
        `/conversations/${selectedId}/messages`,
        {
          headers: authHeaders,
        }
      );

      const restoredMessages: ChatMessage[] = Array.isArray(response.data)
        ? response.data.map(
            (item: {
              role: "user" | "assistant";
              content: string;
            }) => ({
              role: item.role,
              content: item.content,
            })
          )
        : [];

      setMessages(restoredMessages);
      setConversationId(selectedId);
      setMessage("");
      setActiveTab("AI Assistant");
      setSidebarOpen(false);
    } catch (error: unknown) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401
      ) {
        handleLogout();
        return;
      }

      setHistoryError(
        getErrorMessage(
          error,
          "Unable to open this conversation. Please try again."
        )
      );
    } finally {
      setOpeningConversationId(null);
    }
  };

  // OPEN SAVED REPORT.
  const openSavedReport = (report: ReportHistoryItem) => {
    if (!report.answer) {
      setReportHistoryError(
        "This older report does not have a saved answer. Upload the PDF again to analyze it."
      );
      return;
    }

    setOpeningReportId(report.id);
    setPdfAnswer(report.answer);
    setPdfQuestion(report.question);
    setPdfSources(report.source_pages || []);
    setPdfFilename(report.filename);
    setPdfError("");
    setSelectedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setActiveTab("Report Analysis");
    setSidebarOpen(false);
    setOpeningReportId(null);
  };

  const formatConversationDate = (dateValue: string) => {
    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  if (!token) {
    return <Auth onAuthenticated={handleAuthenticated} />;
  }

  const pageHeading = (
    eyebrow: string,
    title: string,
    description: string,
    Icon: LucideIcon
  ) => (
    <div className="page-heading">
      <div>
        <div className="eyebrow">
          <Icon size={14} />
          {eyebrow}
        </div>

        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      <div className="heading-icon">
        <Icon size={27} />
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
      <aside
        className={`sidebar ${sidebarOpen ? "" : "sidebar-hidden"}`}
      >
        <div className="brand">
          <div className="brand-icon">
            <HeartPulse size={25} />
          </div>

          <div>
            <h2 className="brand-name">
              <span className="brand-main">MediAssist</span>
              <span className="brand-ai"> AI</span>
            </h2>
            <p>YOUR HEALTHCARE COMPANION</p>
          </div>

          <button
            className="icon-button mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <button
          className="new-chat-button"
          onClick={startNewChat}
        >
          <Plus size={19} />
          <span>New conversation</span>
        </button>

        <nav className="sidebar-nav">
          {navigationGroups.map((group) => (
            <div className="nav-group" key={group.title}>
              <p className="sidebar-label">{group.title}</p>

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.label}
                    className={
                      activeTab === item.label
                        ? "nav-item active"
                        : "nav-item"
                    }
                    onClick={() => navigateTo(item.label)}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={20} />

            <div>
              <strong>Your privacy matters</strong>
              <p>Use your information responsibly.</p>
            </div>
          </div>

          <div className="profile">
            <button
                type="button"
                className="avatar profile-avatar profile-clickable"
                onClick={() => navigateTo("Profile & Settings")}
                aria-label="Open Profile and Settings"
                title="Profile & Settings"
            >
              <User size={18} />
            </button>


            <div className="profile-info">
              <strong>{userEmail || "Signed-in User"}</strong>
              <span>Personal workspace</span>
            </div>

            <button
              className="icon-button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN DASHBOARD */}
      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle sidebar"
            >
              <Menu size={21} />
            </button>

            <div>
              <p className="breadcrumb">
                Workspace / <strong>{activeTab}</strong>
              </p>

              <span className="mobile-brand brand-name">
                <span className="brand-main">MediAssist</span>
                <span className="brand-ai"> AI</span>
              </span>
            </div>
          </div>

          <div className="topbar-right">
            <div className="status-indicator">
              <span className="status-dot" />
              AI workspace
            </div>

            {/* NOTIFICATION SOUND CONTROL */}
            <button
              className="icon-button"
              onClick={() => void handleToggleNotificationSound()}
              aria-label={
                notificationSoundEnabled
                  ? "Mute notification sound"
                  : "Enable notification sound"
              }
              title={
                notificationSoundEnabled
                  ? "Notification sound enabled"
                  : "Notification sound muted"
              }
            >
              {notificationSoundEnabled ? (
                <Volume2 size={19} />
              ) : (
                <VolumeX size={19} />
              )}
            </button>

            <button
              className="icon-button"
              onClick={() => navigateTo("Notifications")}
              aria-label="Notifications"
            >
              <Bell size={19} />
            </button>


          <button
              type="button"
              className="avatar top-avatar"
              onClick={() => navigateTo("Profile & Settings")}
              aria-label="Open Profile and Settings"
              title="Profile & Settings"
        >
              <User size={17} />
          </button>

          </div>
        </header>

        <section className="content-area">
          {/* OVERVIEW */}
          {activeTab === "Overview" && (
            <div className="dashboard-page">
              {pageHeading(
                "YOUR PERSONAL WORKSPACE",
                "Welcome to MediAssist AI.",
                "Your healthcare information workspace, all in one place.",
                Home
              )}

              <div className="welcome-banner">
                <div className="banner-content">
                  <span className="welcome-tag">
                    <Sparkles size={14} />
                    YOUR AI HEALTHCARE COMPANION
                  </span>

                  <h2>
                    Understand your health information better.
                  </h2>

                  <p>
                    Ask questions, explore your medical reports, and
                    organize your health information.
                  </p>

                  <button
                    className="banner-button"
                    onClick={() => navigateTo("AI Assistant")}
                  >
                    Start a conversation
                    <ChevronRight size={17} />
                  </button>
                </div>

                <div className="banner-visual" aria-hidden="true">
                  <img
                     src="/anatomical-heart.png"
                     alt="Anatomical heart illustration"
                     className="banner-heart-image"
                     loading="eager"
                     decoding="async"
                  />
                </div>
            </div>
              <div className="section-heading">
                <div>
                  <h2>Your workspace</h2>
                  <p>Quick access to your MediAssist tools.</p>
                </div>
              </div>

              <div className="overview-stats">
                <button
                  className="overview-card"
                  onClick={() => navigateTo("AI Assistant")}
                >
                  <img
                    className="overview-card-image"
                    src="https://cdn.sanity.io/images/eqrfvjm8/production/093e2c7e2485963124f48a04a4db91ee80b8965a-2688x1520.png?auto=format&fit=max&w=1200"
                    alt="Futuristic digital healthcare technology"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      height: "88px",
                      objectFit: "cover",
                      objectPosition: "center",
                      borderRadius: "12px",
                      marginBottom: "12px",
                    }}
                  />
                  <div className="stat-icon blue">
                    <MessageCircle size={21} />
                  </div>

                  <span>AI Assistant</span>
                  <strong>Ready to chat</strong>
                  <small>Ask health-related questions</small>
                </button>

                <button
                  className="overview-card"
                  onClick={() => navigateTo("Report Analysis")}
                >
                  <img
                    className="overview-card-image"
                    src="https://www.rschealth.com/cdn/shop/articles/lab_result_1.jpg?v=1724891631"
                    alt="Medical laboratory report and blood sample"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      height: "88px",
                      objectFit: "cover",
                      objectPosition: "center",
                      borderRadius: "12px",
                      marginBottom: "12px",
                    }}
                  />
                  <div className="stat-icon purple">
                    <FileText size={21} />
                  </div>

                  <span>Report Analysis</span>
                  <strong>PDF supported</strong>
                  <small>Understand your medical reports</small>
                </button>

                <button
                  className="overview-card"
                  onClick={() => navigateTo("Health Analytics")}
                >
                  <img
                    className="overview-card-image"
                    src="https://media.aiclips.net/aiclips/aiclips/files/items/mrlnbw6jayg5/rG3LhLvVWDhnw6e_1745651039.webp"
                    alt="Digital medical vital-sign monitoring interface"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      height: "88px",
                      objectFit: "cover",
                      objectPosition: "center",
                      borderRadius: "12px",
                      marginBottom: "12px",
                    }}
                  />
                  <div className="stat-icon green">
                    <Activity size={21} />
                  </div>

                  <span>Health Analytics</span>
                  <strong>Explore trends</strong>
                  <small>View available health insights</small>
                </button>

                <button
                  className="overview-card"
                  onClick={() => navigateTo("History")}
                >
                  <img
                    className="overview-card-image"
                    src="https://www.neom.com/content/dam/neom/health-and-wellbeing/slidshow/preventive-healthcare-01.jpg"
                    alt="Holographic human anatomy medical visualization"
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      height: "88px",
                      objectFit: "cover",
                      objectPosition: "center",
                      borderRadius: "12px",
                      marginBottom: "12px",
                    }}
                  />
                  <div className="stat-icon orange">
                    <History size={21} />
                  </div>

                  <span>History</span>
                  <strong>Saved conversations</strong>
                  <small>Review your previous chats</small>
                </button>
              </div>

              <div className="overview-grid">
                <div className="dashboard-card chart-card">
                  <div className="section-heading">
                    <div>
                      <h2>Workspace activity</h2>
                      <p>Your actual activity over the last seven days.</p>
                    </div>

                    <button
                      type="button"
                      className="text-action"
                      onClick={() => void loadActivity()}
                      disabled={activityLoading}
                    >
                      {activityLoading ? "Refreshing..." : "Refresh"}
                    </button>
                  </div>

                  {activityError && (
                    <p className="auth-error">{activityError}</p>
                  )}

                  {activityLoading && activityData.length === 0 ? (
                    <div className="empty-state">
                      <Activity size={28} />
                      <h2>Loading workspace activity...</h2>
                      <p>
                        Retrieving your activity from the database.
                      </p>
                    </div>
                  ) : (
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={workspaceChartData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />

                          <XAxis dataKey="day" />
                          <YAxis allowDecimals={false} />
                          <Tooltip />

                          <Bar
                            dataKey="chats"
                            name="Chats"
                            fill="#3978d5"
                            radius={[5, 5, 0, 0]}
                          />

                          <Bar
                            dataKey="reports"
                            name="Reports"
                            fill="#8b78d8"
                            radius={[5, 5, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="dashboard-card quick-actions-card">
                  <div className="section-heading">
                    <div>
                      <h2>Quick actions</h2>
                      <p>Get started with a tool.</p>
                    </div>
                  </div>

                  <button
                    className="quick-action"
                    onClick={() => navigateTo("AI Assistant")}
                  >
                    <span className="quick-action-icon">
                      <Bot size={19} />
                    </span>

                    <span>
                      <strong>Ask AI Assistant</strong>
                      <small>Get health information</small>
                    </span>

                    <ChevronRight size={17} />
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => navigateTo("Report Analysis")}
                  >
                    <span className="quick-action-icon">
                      <Upload size={19} />
                    </span>

                    <span>
                      <strong>Analyze a report</strong>
                      <small>Upload a medical PDF</small>
                    </span>

                    <ChevronRight size={17} />
                  </button>

                  <button
                    className="quick-action"
                    onClick={() => navigateTo("Health Records")}
                  >
                    <span className="quick-action-icon">
                      <HeartPulse size={19} />
                    </span>

                    <span>
                      <strong>Health records</strong>
                      <small>Explore your saved reports</small>
                    </span>

                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>

              <div className="dashboard-card recent-activity">
                <div className="section-heading">
                  <div>
                    <h2>Recent activity</h2>
                    <p>Activity from your current session.</p>
                  </div>
                </div>

                <div className="activity-row">
                  <div className="activity-icon">
                    <MessageCircle size={18} />
                  </div>

                  <div>
                    <strong>AI Assistant</strong>
                    <p>
                      {messages.length > 1
                        ? `${messages.length - 1} message(s) in this session`
                        : "Start a conversation with MediAssist AI"}
                    </p>
                  </div>

                  <button
                    className="text-action"
                    onClick={() => navigateTo("AI Assistant")}
                  >
                    Open
                  </button>
                </div>

                <div className="activity-row">
                  <div className="activity-icon">
                    <FileText size={18} />
                  </div>

                  <div>
                    <strong>Report analysis</strong>
                    <p>
                      {pdfAnswer
                        ? "A report has been analyzed in this session"
                        : "No report analyzed in this session"}
                    </p>
                  </div>

                  <button
                    className="text-action"
                    onClick={() => navigateTo("Report Analysis")}
                  >
                    Open
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* AI ASSISTANT */}
          {activeTab === "AI Assistant" && (
            <div className="chat-page">
              {pageHeading(
                "INTELLIGENT HEALTHCARE",
                "Your health, understood.",
                "Ask questions and explore health information with AI assistance.",
                Sparkles
              )}

              <div className="section-visual-banner assistant-visual-banner">
                <div className="section-visual-copy">
                  <span className="section-visual-kicker">AI-POWERED HEALTHCARE</span>
                  <h2>Intelligent support for your health journey</h2>
                  <p>Explore health information with a modern AI-assisted experience.</p>
                </div>
                <img
                  src="https://medical.vizensoft.com/upload/blog/1778090468335_341.png"
                  alt="AI-assisted healthcare interface with medical imaging and digital health data"
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              </div>

              <div className="chat-container">
                <div className="chat-toolbar">
                  <div className="assistant-identity">
                    <div className="assistant-icon">
                      <Bot size={21} />
                    </div>

                    <div>
                      <strong>MediAssist Assistant</strong>
                      <span>
                        <span className="status-dot" />
                        Ready to assist
                      </span>
                    </div>
                  </div>

                  <span className="secure-label">
                    <ShieldCheck size={15} />
                    Private session
                  </span>
                </div>

                <div className="messages-area">
                  {messages.map((item, index) => (
                    <div
                      className={`message-row ${item.role}`}
                      key={index}
                    >
                      <div
                        className={`avatar message-avatar ${item.role}`}
                      >
                        {item.role === "assistant" ? (
                          <Bot size={18} />
                        ) : (
                          <User size={17} />
                        )}
                      </div>

                      <div className="message-content">
                        <span className="message-author">
                          {item.role === "assistant"
                            ? "MediAssist AI"
                            : "You"}
                        </span>

                        <div className="message-bubble">
                          {item.role === "assistant" ? (
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {item.content}
                            </ReactMarkdown>
                          ) : (
                            item.content
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {sending && (
                    <div className="message-row assistant">
                      <div className="avatar message-avatar assistant">
                        <Bot size={18} />
                      </div>

                      <div className="message-content">
                        <span className="message-author">
                          MediAssist AI
                        </span>

                        <div className="message-bubble">
                          Thinking...
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="suggestion-area">
                  <p>TRY ASKING</p>

                  <div className="suggestions">
                    {[
                      "What is a complete blood count?",
                      "How can I maintain a healthy lifestyle?",
                      "What does haemoglobin mean?",
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        className="suggestion-chip"
                        onClick={() => setMessage(suggestion)}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>

                <form className="message-form" onSubmit={handleSend}>
                  <button
                    type="button"
                    className="attach-button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload medical report"
                  >
                    <Paperclip size={19} />
                  </button>

                  <input
                    type="text"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Ask MediAssist anything..."
                    aria-label="Type your message"
                  />

                  <button
                    type="submit"
                    className="send-button"
                    disabled={!message.trim() || sending}
                    aria-label="Send message"
                  >
                    <ArrowUp size={20} />
                  </button>
                </form>

                <p className="disclaimer">
                  <ShieldCheck size={13} />
                  AI-generated information is for educational purposes
                  and is not a substitute for professional medical advice.
                </p>
              </div>
            </div>
          )}

          {/* REPORT ANALYSIS */}
          {activeTab === "Report Analysis" && (
            <div className="secondary-page">
              {pageHeading(
                "DOCUMENT INTELLIGENCE",
                "Medical report analysis.",
                "Upload a medical PDF and ask questions about the information it contains.",
                FileText
              )}

              <div className="section-visual-banner report-visual-banner">
                <div className="section-visual-copy">
                  <span className="section-visual-kicker">SMART DOCUMENT INSIGHTS</span>
                  <h2>Make medical reports easier to understand</h2>
                  <p>Review laboratory information and explore your uploaded PDF with AI assistance.</p>
                </div>
                <img
                  src="https://images.squarespace-cdn.com/content/v1/655f9be88bc75834d7da4e68/594a6581-21b7-4674-babf-104fa9cdfe91/ChatGPT%2BImage%2BJan%2B9%2C%2B2026%2C%2B05_33_22%2BAM.png"
                  alt="Blood test report with laboratory sample tubes"
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              </div>

              <div className="upload-card">
                <div className="upload-icon">
                  <Upload size={28} />
                </div>

                <h2>Upload your medical report</h2>

                <p>
                  Choose a PDF file to get started. Maximum file size: 10 MB.
                </p>

                <button
                  type="button"
                  className="primary-button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={17} />
                  Choose PDF file
                </button>

                {selectedFile && (
                  <div className="selected-file">
                    <FileText size={19} />
                    <span>{selectedFile.name}</span>

                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      aria-label="Remove file"
                    >
                      <X size={17} />
                    </button>
                  </div>
                )}

                {!selectedFile && pdfFilename && (
                  <div className="selected-file">
                    <FileText size={19} />
                    <span>Saved analysis: {pdfFilename}</span>
                  </div>
                )}

                <div className="upload-note">
                  <ShieldCheck size={15} />
                  Avoid uploading reports containing unnecessary personal information.
                </div>
              </div>

              {selectedFile && (
                <div className="upload-card">
                  <h2>Ask your report</h2>

                  <form
                    onSubmit={handleAnalyzePdf}
                    className="auth-form"
                  >
                    <label>
                      Your question

                      <textarea
                        value={pdfQuestion}
                        onChange={(event) =>
                          setPdfQuestion(event.target.value)
                        }
                        placeholder="Example: What is my haemoglobin value in this report?"
                        rows={3}
                        maxLength={500}
                        required
                      />
                    </label>

                    {pdfError && (
                      <p className="auth-error">{pdfError}</p>
                    )}

                    <button
                      type="submit"
                      className="primary-button"
                      disabled={!pdfQuestion.trim() || analyzing}
                    >
                      {analyzing
                        ? "Analyzing report..."
                        : "Analyze report"}
                    </button>
                  </form>
                </div>
              )}

              {pdfAnswer && (
                <div className="upload-card">
                  <div className="assistant-identity">
                    <div className="assistant-icon">
                      <Bot size={21} />
                    </div>

                    <div>
                      <strong>MediAssist AI Analysis</strong>
                      <span>
                        Answer based on your uploaded report
                      </span>
                    </div>
                  </div>

                  {pdfQuestion && (
                    <div className="upload-note">
                      <strong>Question:</strong> {pdfQuestion}
                    </div>
                  )}

                  <div className="message-bubble">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {pdfAnswer}
                    </ReactMarkdown>
                  </div>

                  {pdfSources.length > 0 && (
                    <div className="upload-note">
                      <FileText size={16} />
                      Source pages: {pdfSources.join(", ")}
                    </div>
                  )}

                  <p className="disclaimer">
                    AI-generated information is for educational purposes
                    and is not a substitute for professional medical advice.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* HEALTH ANALYTICS */}
          {activeTab === "Health Analytics" && (
            <>
              <div className="section-visual-banner analytics-visual-banner">
                <div className="section-visual-copy">
                  <span className="section-visual-kicker">CONNECTED HEALTH INSIGHTS</span>
                  <h2>See the bigger picture in your health data</h2>
                  <p>Explore measurements, patterns, and report-backed trends in one place.</p>
                </div>
                <img
                  src="https://lifestyle.sahabat.com/2025/11/e985b4b1bbec755a2a36c0e87c19d76e-11-2025.jpg"
                  alt="Digital human anatomy and vital-sign monitoring interface"
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              </div>
              <HealthAnalytics
              reports={reportHistory}
              loading={reportHistoryLoading}
              error={reportHistoryError}
              onRefresh={() => void loadReportHistory()}
              />
            </>
          )}

          {/* HISTORY */}
          {activeTab === "History" && (
            <div className="secondary-page">
              {pageHeading(
                "YOUR WORKSPACE",
                "History.",
                "View and reopen your saved conversations and PDF analyses.",
                History
              )}

              <div className="dashboard-card">
                <div className="section-heading">
                  <div>
                    <h2>Saved conversations</h2>

                    <p>
                      Your conversations are stored with your account and
                      are only available to you.
                    </p>
                  </div>

                  <button
                    className="primary-button"
                    onClick={startNewChat}
                  >
                    <Plus size={17} />
                    New conversation
                  </button>
                </div>

                {historyError && (
                  <p className="auth-error">{historyError}</p>
                )}

                {historyLoading ? (
                  <div className="empty-state">
                    <History size={30} />
                    <h2>Loading your conversations...</h2>
                    <p>
                      Please wait while we retrieve your saved history.
                    </p>
                  </div>
                ) : conversationHistory.length > 0 ? (
                  <div className="history-list">
                    {conversationHistory.map((conversation) => (
                      <div
                        className="activity-row"
                        key={conversation.id}
                      >
                        <div className="activity-icon">
                          <MessageCircle size={18} />
                        </div>

                        <div className="history-conversation-info">
                          <strong>{conversation.title}</strong>

                          <p>
                            {formatConversationDate(
                              conversation.updated_at
                            )}
                            {" Â· "}
                            {conversation.message_count} message(s)
                          </p>
                        </div>

                        <button
                          className="text-action"
                          onClick={() =>
                            openConversation(conversation.id)
                          }
                          disabled={openingConversationId !== null}
                        >
                          {openingConversationId === conversation.id
                            ? "Opening..."
                            : "Open"}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <History size={30} />
                    <h2>No saved conversations yet</h2>

                    <p>
                      Start a conversation with MediAssist AI. It will appear
                      here so you can return to it later.
                    </p>

                    <button
                      className="primary-button"
                      onClick={() => navigateTo("AI Assistant")}
                    >
                      <MessageCircle size={17} />
                      Open AI Assistant
                    </button>
                  </div>
                )}
              </div>

              <div
                className="dashboard-card"
                style={{ marginTop: "24px" }}
              >
                <div className="section-heading">
                  <div>
                    <h2>Saved PDF analyses</h2>

                    <p>
                      Your previous report questions and AI-generated answers,
                      saved in your account.
                    </p>
                  </div>

                  <button
                    className="text-action"
                    onClick={() => void loadReportHistory()}
                    disabled={reportHistoryLoading}
                  >
                    {reportHistoryLoading ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                {reportHistoryError && (
                  <p className="auth-error">{reportHistoryError}</p>
                )}

                {reportHistoryLoading && reportHistory.length === 0 ? (
                  <div className="empty-state">
                    <FileText size={30} />
                    <h2>Loading saved report analyses...</h2>
                    <p>
                      Please wait while we retrieve your reports.
                    </p>
                  </div>
                ) : reportHistory.length > 0 ? (
                  <div className="history-list">
                    {reportHistory.map((report) => (
                      <div
                        className="activity-row"
                        key={report.id}
                      >
                        <div className="activity-icon">
                          <FileText size={18} />
                        </div>

                        <div className="history-conversation-info">
                          <strong>{report.filename}</strong>

                          <p>
                            {formatConversationDate(report.created_at)}
                          </p>

                          <p>
                            <strong>Question:</strong> {report.question}
                          </p>

                          <p>
                            <strong>Source pages:</strong>{" "}
                            {report.source_pages?.length
                              ? report.source_pages.join(", ")
                              : "Not available"}
                          </p>
                        </div>

                        <button
                          className="text-action"
                          onClick={() => openSavedReport(report)}
                          disabled={openingReportId !== null}
                        >
                          {openingReportId === report.id
                            ? "Opening..."
                            : report.answer
                              ? "View analysis"
                              : "Unavailable"}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <FileText size={30} />
                    <h2>No saved report analyses yet</h2>

                    <p>
                      Analyze a PDF report. Its question, answer, and source
                      information will appear here.
                    </p>

                    <button
                      className="primary-button"
                      onClick={() => navigateTo("Report Analysis")}
                    >
                      <Upload size={17} />
                      Analyze a report
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* HEALTH RECORDS */}
          {activeTab === "Health Records" && (
            <div className="secondary-page">
              {pageHeading(
                "PERSONAL HEALTH",
                "Health records.",
                "View your saved medical report analyses and their source information.",
                HeartPulse
              )}

              <div className="overview-stats">
                <div className="overview-card">
                  <div className="stat-icon blue">
                    <FileText size={21} />
                  </div>

                  <span>Saved reports</span>
                  <strong>{reportHistory.length}</strong>
                  <small>Report analyses in your account</small>
                </div>

                <div className="overview-card">
                  <div className="stat-icon green">
                    <CheckCircle2 size={21} />
                  </div>

                  <span>Available analyses</span>

                  <strong>
                    {reportHistory.filter(
                      (report) => Boolean(report.answer)
                    ).length}
                  </strong>

                  <small>Reports with saved AI answers</small>
                </div>
              </div>

              <div
                className="dashboard-card"
                style={{ marginTop: "24px" }}
              >
                <div className="section-heading">
                  <div>
                    <h2>Your saved medical reports</h2>

                    <p>
                      These entries contain saved report questions, answers,
                      and source-page information.
                    </p>
                  </div>

                  <button
                    className="text-action"
                    onClick={() => void loadReportHistory()}
                    disabled={reportHistoryLoading}
                  >
                    {reportHistoryLoading ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                {reportHistoryError && (
                  <p className="auth-error">{reportHistoryError}</p>
                )}

                {reportHistoryLoading && reportHistory.length === 0 ? (
                  <div className="empty-state">
                    <FileText size={30} />
                    <h2>Loading your health records...</h2>
                    <p>Retrieving your saved reports.</p>
                  </div>
                ) : reportHistory.length > 0 ? (
                  <div className="history-list">
                    {reportHistory.map((report) => (
                      <div
                        className="activity-row"
                        key={report.id}
                      >
                        <div className="activity-icon">
                          <FileText size={18} />
                        </div>

                        <div className="history-conversation-info">
                          <strong>{report.filename}</strong>

                          <p>
                            {formatConversationDate(report.created_at)}
                          </p>

                          <p>
                            <strong>Question:</strong> {report.question}
                          </p>

                          <p>
                            <strong>Source pages:</strong>{" "}
                            {report.source_pages?.length
                              ? report.source_pages.join(", ")
                              : "Not available"}
                          </p>

                          <p>
                            <strong>Analysis:</strong>{" "}
                            {report.answer
                              ? "Available"
                              : "No saved answer"}
                          </p>
                        </div>

                        <button
                          className="text-action"
                          onClick={() => openSavedReport(report)}
                          disabled={
                            !report.answer ||
                            openingReportId !== null
                          }
                        >
                          {openingReportId === report.id
                            ? "Opening..."
                            : "View analysis"}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <HeartPulse size={32} />
                    <h2>No health records yet</h2>

                    <p>
                      Upload and analyze a medical PDF. Your saved analysis
                      will appear here.
                    </p>

                    <button
                      className="primary-button"
                      onClick={() => navigateTo("Report Analysis")}
                    >
                      <Upload size={17} />
                      Upload a report
                    </button>
                  </div>
                )}
              </div>

              <p className="disclaimer">
                Original PDF files are not stored for download in this version.
                Your saved entries contain analysis information and source
                details. Avoid uploading unnecessary sensitive personal information.
              </p>
            </div>
          )}

          {/* VITAL TRENDS */}
          {activeTab === "Vital Trends" && (
            <div className="secondary-page">
              {pageHeading(
                "HEALTH MONITORING",
                "Vital trends.",
                "Explore measurements extracted from your saved medical report analyses.",
                TrendingUp
              )}

              <div
                className="dashboard-card"
                style={{ marginBottom: "24px" }}
              >
                <div className="section-heading">
                  <div>
                    <h2>Measurement history</h2>

                    <p>
                      Trends are based on available report data. More reports
                      may be needed to establish meaningful changes.
                    </p>
                  </div>

                  <button
                    className="text-action"
                    onClick={() => void loadReportHistory()}
                    disabled={reportHistoryLoading}
                  >
                    {reportHistoryLoading ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                <p>
                  <strong>{reportHistory.length}</strong> saved report
                  analysis record(s) available.
                </p>

                {reportHistoryError && (
                  <p className="auth-error">{reportHistoryError}</p>
                )}

                {reportHistory.length === 0 && !reportHistoryLoading ? (
                  <div className="empty-state">
                    <TrendingUp size={32} />
                    <h2>No measurements available yet</h2>

                    <p>
                      Analyze a medical report to make its available
                      measurements part of your health analytics.
                    </p>

                    <button
                      className="primary-button"
                      onClick={() => navigateTo("Report Analysis")}
                    >
                      <Upload size={17} />
                      Analyze a report
                    </button>
                  </div>
                ) : (
                  <p className="disclaimer">
                    The charts below use report-backed measurement data.
                    A single recorded value does not establish a trend.
                  </p>
                )}
              </div>

              {(reportHistory.length > 0 || reportHistoryLoading) && (
                <VitalTrends
                  reports={reportHistory}
                  loading={reportHistoryLoading}
                  error={reportHistoryError}
                  onRefresh={() => void loadReportHistory()}
                />
              )}
            </div>
          )}

          {/* MEDICATION TRACKER */}
          {activeTab === "Medication Tracker" && (
            <>
              <div className="section-visual-banner medication-visual-banner">
                <div className="section-visual-copy">
                  <span className="section-visual-kicker">MEDICATION MANAGEMENT</span>
                  <h2>Stay organized with your medication routine</h2>
                  <p>Keep your medication schedule and daily reminders easy to review.</p>
                </div>
                <img
                  src="https://cdn-s.oncue.so/media/V1qVItS33y0e7YbPv6UbEUZsxo0vN9Bb/med_frwH2hxXZ3I4mgqDn23mj/original"
                  alt="Medication tracking app beside a weekly pill organizer"
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              </div>
              <MedicationTracker />
            </>
          )}

          {/* APPOINTMENTS */}
          {activeTab === "Appointments" && (
            <>
              <div className="section-visual-banner appointments-visual-banner">
                <div className="section-visual-copy">
                  <span className="section-visual-kicker">CARE & CONSULTATIONS</span>
                  <h2>Make time for your wellbeing</h2>
                  <p>Keep your healthcare visits and consultations organized.</p>
                </div>
                <img
                  src="https://www.unicareglobalhospitals.com/assets/general-medicine-DsaRrgoF.webp"
                  alt="Doctor discussing medical information with a patient"
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              </div>
              <Appointments />
            </>
          )}

          {/* KNOWLEDGE HUB */}
          {activeTab === "Knowledge Hub" && (
            <>
              <div className="section-visual-banner knowledge-visual-banner">
                <div className="section-visual-copy">
                  <span className="section-visual-kicker">LEARN & DISCOVER</span>
                  <h2>Build your understanding of health and anatomy</h2>
                  <p>Explore helpful medical concepts and educational resources.</p>
                </div>
                <img
                  src="https://images.squarespace-cdn.com/content/v1/67afaf75e5707c630477f661/1753790575522-H4LV5HA6802YYTMUGB8I/Impression%2BSection%2Bof%2Ba%2BRadiology%2BReport.jpg"
                  alt="Anatomical illustration alongside radiology images"
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.display = "none"; }}
                />
              </div>
              <KnowledgeHub />
            </>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === "Notifications" && (
            <Notifications />
          )}

          {/* PRIVACY & SECURITY */}
          {activeTab === "Privacy & Security" && (
            <div className="secondary-page">
              {pageHeading(
                "ACCOUNT PROTECTION",
                "Privacy & security.",
                "Review the security features available in your MediAssist workspace.",
                ShieldCheck
              )}

              <div className="dashboard-card settings-list">
                {/* AUTHENTICATED ACCESS */}
                <div className="settings-row">
                  <div className="settings-icon">
                    <LockKeyhole size={20} />
                  </div>

                  <div>
                    <strong>Authenticated access</strong>
                    <p>
                      Your protected API requests use an authentication token.
                    </p>
                  </div>

                  <span className="feature-status">Enabled</span>
                </div>

                {/* SESSION STORAGE */}
                <div className="settings-row">
                  <div className="settings-icon">
                    <ShieldCheck size={20} />
                  </div>

                  <div>
                    <strong>Session storage</strong>
                    <p>
                      Your login session is stored in this browser tab's
                      session storage.
                    </p>
                  </div>

                  <span className="feature-status">Active</span>
                </div>

                {/* PDF UPLOAD LIMIT */}
                <div className="settings-row">
                  <div className="settings-icon">
                    <FileText size={20} />
                  </div>

                  <div>
                    <strong>PDF upload limit</strong>
                    <p>PDF uploads are limited to 10 MB.</p>
                  </div>

                  <span className="feature-status">Enabled</span>
                </div>

                {/* WEB PUSH NOTIFICATION SETTINGS */}
                <div className="settings-row push-settings-row">
                  <div className="settings-icon push-settings-icon">
                    <Bell size={20} />
                  </div>

                  <div className="push-settings-content">
                    <div className="push-settings-heading">
                      <strong>Browser Push Notifications</strong>

                      <span
                        className={`push-status-badge ${
                          pushEnabled
                            ? "push-status-enabled"
                            : "push-status-disabled"
                        }`}
                      >
                        <span className="push-status-dot" />
                        {pushEnabled ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <p>
                      Receive notifications through your browser, even when
                      MediAssist AI is not currently open in a tab.
                    </p>

                    {pushError && (
                      <p className="push-feedback push-feedback-error">
                        {pushError}
                      </p>
                    )}

                    {pushMessage && (
                      <p className="push-feedback push-feedback-success">
                        <CheckCircle2 size={15} />
                        {pushMessage}
                      </p>
                    )}

                    {pushEnabled && !pushMessage && !pushError && (
                      <p className="push-feedback push-feedback-success">
                        <CheckCircle2 size={15} />
                        Push subscription is active in this browser.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`push-toggle-button ${
                      pushEnabled
                        ? "push-disable-button"
                        : "push-enable-button"
                    }`}
                    onClick={() => {
                      if (pushEnabled) {
                        void handleDisablePush();
                      } else {
                        void handleEnablePush();
                      }
                    }}
                    disabled={pushLoading}
                  >
                    {pushLoading ? (
                      <>
                        <span className="push-button-spinner" />
                        Please wait...
                      </>
                    ) : pushEnabled ? (
                      <>
                        <VolumeX size={16} />
                        Disable
                      </>
                    ) : (
                      <>
                        <Bell size={16} />
                        Enable
                      </>
                    )}
                  </button>
                </div>
                {/* END WEB PUSH NOTIFICATION SETTINGS */}
              </div>
            </div>
          )}

          {/* PROFILE & SETTINGS */}
          {activeTab === "Profile & Settings" && (
            <div className="secondary-page">
              {pageHeading(
                "ACCOUNT PREFERENCES",
                "Profile & settings.",
                "View your account information and manage your preferences.",
                User
              )}

              <div className="dashboard-card profile-settings-card">
                <div className="large-profile-avatar">
                  <User size={32} />
                </div>

                <h2>Personal workspace</h2>
                <p>Signed-in account</p>

                <div className="profile-detail">
                  <span>Email address</span>
                  <strong>{userEmail || "Not available"}</strong>
                </div>

                <div className="profile-detail">
                  <span>Account status</span>
                  <strong>Signed in</strong>
                </div>

                <div className="profile-detail">
                  <span>Workspace</span>
                  <strong>MediAssist AI</strong>
                </div>

                <div className="profile-detail language-setting">
                  <span>Preferred language</span>

                  <select
                    value={preferredLanguage}
                    onChange={(event) =>
                      handleLanguageChange(event.target.value)
                    }
                  >
                    {supportedLanguages.map((language) => (
                      <option
                        key={language.value}
                        value={language.value}
                      >
                        {language.label}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="disclaimer">
                  Your language preference is saved in this browser.
                  MediAssist AI will use your selected language for chat
                  and PDF analysis responses.
                </p>

                <button
                  className="primary-button logout-button"
                  onClick={handleLogout}
                >
                  <LogOut size={17} />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </section>

        {/* HIDDEN PDF INPUT */}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={handleFileChange}
        />
      </main>
    </div>
  );
}

export default App;
