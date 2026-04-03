import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "./components/common/Modal";
import { Toast } from "./components/common/Toast";
import { PlanRow } from "./components/plan/PlanRow";
import { DurationField } from "./components/settings/DurationField";
import { Toggle } from "./components/settings/Toggle";
import { StreakCard } from "./components/stats/StreakCard";
import { ResponsiveProgressRing } from "./components/timer/ResponsiveProgressRing";
import { MODES, STORAGE_KEY, STREAK_MILESTONES, STREAK_MSGS } from "./constants/pomodoro";
import { usePrefersReducedMotion } from "./hooks/usePrefersReducedMotion";
import { classNames } from "./utils/classNames";
import { playPremiumChime, vibrate } from "./utils/feedback";
import {
  calcStreak,
  clamp,
  dayKeyNow,
  energyPreset,
  fmtTimeHM,
  formatDateBR,
  formatTime,
  getMonthMatrix,
  pad2,
  safeJsonParse,
  toDayKey,
} from "./utils/pomodoro";
export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const [hydrated, setHydrated] = useState(false);

  const [mode, setMode] = useState("focus");
  const [minsFocus, setMinsFocus] = useState(25);
  const [minsShort, setMinsShort] = useState(5);
  const [minsLong, setMinsLong] = useState(15);

  const [isRunning, setIsRunning] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const [endsAt, setEndsAt] = useState(null);
  // remainingSec por modo — nunca perde o tempo ao trocar de aba
  const [remainingByMode, setRemainingByMode] = useState({
    focus: 25 * 60,
    short: 5 * 60,
    long: 15 * 60,
  });
  const remainingSec = remainingByMode[mode] ?? 0;

  // Helpers para ler/escrever o tempo do modo atual ou de um modo específico
  function setRemForMode(m, val) {
    setRemainingByMode((prev) => ({ ...prev, [m]: typeof val === "function" ? val(prev[m]) : val }));
  }
  function setRemainingSec(val) { setRemForMode(mode, val); }

  const [dark, setDark] = useState(false);
  const [intensive, setIntensive] = useState(false);
  const [silent, setSilent] = useState(false);
  const [vibrateOnDone, setVibrateOnDone] = useState(true);
  const [energy, setEnergy] = useState(3);

  const [plan, setPlan] = useState([
    { id: "anat", title: "Anatomia", done: false, notes: "" },
    { id: "fisio", title: "Fisiologia", done: false, notes: "" },
    { id: "pato", title: "Patologia", done: false, notes: "" },
  ]);

  const [dayKey, setDayKey] = useState(dayKeyNow());
  const [toast, setToast] = useState({ show: false, title: "", message: "" });
  const [aboutOpen, setAboutOpen] = useState(false);

  const [intentionOpen, setIntentionOpen] = useState(false);
  const [videosOpen, setVideosOpen] = useState(false);
  const [videoList, setVideoList] = useState(() => {
    try {
      const saved = localStorage.getItem("pomodoro_videos_v1");
      return saved ? JSON.parse(saved) : [
        { id: "v1", label: "Billie Eilish – WILDFLOWER", url: "https://youtu.be/xAWDqdpOlu8?si=UILTmaS7htVzQbA9" },
        { id: "v2", label: "Particular vs Pública", url: "https://youtube.com/shorts/E2UN7n7i_XA?si=Be1b2Kiq2xVm-G9Z" },
        { id: "v3", label: "Natiruts - Sorri, Sou Rei", url: "https://youtu.be/tRmtL8yxcSA?si=jhrxLS97gCD87oDL" },
      ];
    } catch { return []; }
  });
  const [newVideoLabel, setNewVideoLabel] = useState("");
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [pendingIntent, setPendingIntent] = useState("");
  const [pendingTopicId, setPendingTopicId] = useState("none");
  const pendingStartRef = useRef(false);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [sessionMeta, setSessionMeta] = useState({ topicId: null, topicTitle: "Sem tópico", intention: null });

  // Reflexão pós-foco
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [reflectionText, setReflectionText] = useState("");
  const pendingEntryRef = useRef(null);

  const [sessionsByDay, setSessionsByDay] = useState({});
  const [scheduleByDay, setScheduleByDay] = useState({}); // conteúdo planejado por dia
  const [daySelected, setDaySelected] = useState(dayKeyNow());
  const [goalDaily, setGoalDaily] = useState(6);

  const streak = useMemo(() => calcStreak(sessionsByDay), [sessionsByDay]);
  const todayHasFocus = useMemo(
    () => (sessionsByDay[dayKeyNow()] || []).some((e) => e.mode === "focus"),
    [sessionsByDay]
  );

  const tickRef = useRef(null);

  const durationSec = useMemo(() => {
    if (mode === "focus") return minsFocus * 60;
    if (mode === "short") return minsShort * 60;
    return minsLong * 60;
  }, [mode, minsFocus, minsShort, minsLong]);

  const modeLabel = MODES[mode]?.label ?? "Modo";

  const progress = useMemo(() => {
    const total = durationSec;
    const rem = remainingSec;
    return total > 0 ? (total - clamp(rem, 0, total)) / total : 0;
  }, [durationSec, remainingSec]);

  const randomMotivation = useMemo(() => {
    const lines = [
      "Um caso por vez. Um foco por vez.",
      "Constância vence cansaço.",
      "Hoje é treino. Amanhã é confiança.",
      "Você está construindo excelência.",
      "Aquela destraida , ninguém é de ferro.",
    ];
    const idx = Math.floor((Date.now() / 1000) % lines.length);
    return lines[idx];
  }, []);

  function showToast(title, message) {
    setToast({ show: true, title, message });
  }
  function closeToast() {
    setToast((t) => ({ ...t, show: false }));
  }

  // Load
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? safeJsonParse(raw, null) : null;

    if (saved) {
      if (saved.mode) setMode(saved.mode);
      if (typeof saved.minsFocus === "number") setMinsFocus(clamp(saved.minsFocus, 1, 1440));
      if (typeof saved.minsShort === "number") setMinsShort(clamp(saved.minsShort, 1, 90));
      if (typeof saved.minsLong === "number") setMinsLong(clamp(saved.minsLong, 1, 90));
      if (typeof saved.dark === "boolean") setDark(saved.dark);
      if (typeof saved.intensive === "boolean") setIntensive(saved.intensive);
      if (typeof saved.silent === "boolean") setSilent(saved.silent);
      if (typeof saved.vibrateOnDone === "boolean") setVibrateOnDone(saved.vibrateOnDone);
      if (typeof saved.goalDaily === "number") setGoalDaily(clamp(saved.goalDaily, 1, 30));
      if (typeof saved.energy === "number") setEnergy(clamp(saved.energy, 1, 5));
      if (Array.isArray(saved.plan) && saved.plan.length) setPlan(saved.plan);
      if (saved.sessionsByDay && typeof saved.sessionsByDay === "object") setSessionsByDay(saved.sessionsByDay);
      if (saved.scheduleByDay && typeof saved.scheduleByDay === "object") setScheduleByDay(saved.scheduleByDay);

      const today = dayKeyNow();
      setDayKey(today);
      setDaySelected(today);

      if (saved.isRunning && saved.endsAt && saved.startedAt) {
        const now = Date.now();
        if (saved.endsAt > now) {
          setIsRunning(true);
          setStartedAt(saved.startedAt);
          setEndsAt(saved.endsAt);
          const rem = Math.ceil((saved.endsAt - now) / 1000);
          const m = saved.mode || "focus";
          setRemainingByMode((prev) => ({ ...prev, [m]: rem }));
          setSessionStarted(true);
        }
        // Se o timer expirou enquanto estava fechado, não restaura como running
      } else if (saved.remainingByMode && typeof saved.remainingByMode === "object") {
        // Formato novo — restaura todos os modos
        setRemainingByMode((prev) => ({
          focus: typeof saved.remainingByMode.focus === "number" ? saved.remainingByMode.focus : prev.focus,
          short: typeof saved.remainingByMode.short === "number" ? saved.remainingByMode.short : prev.short,
          long:  typeof saved.remainingByMode.long  === "number" ? saved.remainingByMode.long  : prev.long,
        }));
        if (typeof saved.sessionStarted === "boolean") setSessionStarted(saved.sessionStarted);
      } else if (typeof saved.remainingSec === "number" && saved.remainingSec > 0) {
        // Compatibilidade com formato antigo
        const m = saved.mode || "focus";
        setRemainingByMode((prev) => ({ ...prev, [m]: saved.remainingSec }));
        if (typeof saved.sessionStarted === "boolean") setSessionStarted(saved.sessionStarted);
      }
    } else {
      const today = dayKeyNow();
      setDayKey(today);
      setDaySelected(today);
    }

    setHydrated(true);
  }, []);

  // Persist videos separately
  useEffect(() => {
    localStorage.setItem("pomodoro_videos_v1", JSON.stringify(videoList));
  }, [videoList]);

  // Persist
  useEffect(() => {
    if (!hydrated) return;
    const payload = {
      mode, minsFocus, minsShort, minsLong,
      isRunning, startedAt, endsAt, remainingByMode, sessionStarted,
      dark, intensive, silent, vibrateOnDone,
      goalDaily, energy, plan, sessionsByDay, scheduleByDay,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [hydrated, mode, minsFocus, minsShort, minsLong, isRunning, startedAt, endsAt, remainingByMode, sessionStarted, dark, intensive, silent, vibrateOnDone, goalDaily, energy, plan, sessionsByDay, scheduleByDay]);

  // Reseta remainingSec do modo APENAS quando o usuário muda a duração nas configs
  const prevMinsRef = useRef(null); // null = aguardando primeiro render pós-hydration
  useEffect(() => {
    if (!hydrated) return;
    if (prevMinsRef.current === null) {
      // Primeiro disparo após hydration — só inicializa, não reseta nada
      prevMinsRef.current = { focus: minsFocus, short: minsShort, long: minsLong };
      return;
    }
    const prev = prevMinsRef.current;
    const changes = [];
    if (prev.focus !== minsFocus) changes.push({ m: "focus", mins: minsFocus });
    if (prev.short !== minsShort) changes.push({ m: "short", mins: minsShort });
    if (prev.long  !== minsLong)  changes.push({ m: "long",  mins: minsLong  });
    prevMinsRef.current = { focus: minsFocus, short: minsShort, long: minsLong };

    if (changes.length === 0) return;
    // Para cada modo cujo tempo foi alterado, reseta o remaining — a menos que esteja
    // naquele modo com sessão ativa/pausada em andamento
    setRemainingByMode((prev) => {
      const next = { ...prev };
      for (const { m, mins } of changes) {
        const isActivePaused = m === mode && sessionStarted && !isRunning;
        const isActiveRunning = m === mode && isRunning;
        if (!isActivePaused && !isActiveRunning) {
          next[m] = mins * 60;
        }
      }
      return next;
    });
  }, [hydrated, minsFocus, minsShort, minsLong]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dark mode is applied via className on the root div (works without tailwind darkMode: 'class' config)

  // Visibility precision — when returning to tab, sync time immediately
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible" || !isRunning || !endsAt) return;
      const now = Date.now();
      const rem = Math.ceil((endsAt - now) / 1000);
      if (rem <= 0) {
        if (tickRef.current) { clearTimeout(tickRef.current); tickRef.current = null; }
        setIsRunning(false);
        setStartedAt(null);
        setEndsAt(null);
        setRemainingSec(0);
        completeSessionRef.current();
      } else {
        setRemainingSec(rem);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [isRunning, endsAt]);

  // Update page title — visible even when tab is in background
  useEffect(() => {
    if (isRunning) {
      document.title = `⏱ ${formatTime(remainingSec)} · ${modeLabel} | Pomodoro Da Anny`;
    } else if (remainingSec === 0) {
      document.title = `✅ Sessão concluída! | Pomodoro Da Anny`;
    } else {
      document.title = "Pomodoro Da Anny";
    }
  }, [isRunning, remainingSec, modeLabel]);

  function setModeSafe(nextMode) {
    if (nextMode === mode) return;
    // Se estava rodando, salva o tempo restante real antes de parar
    if (isRunning && endsAt) {
      const rem = clamp(Math.ceil((endsAt - Date.now()) / 1000), 1, durationSec);
      setRemForMode(mode, rem);
    }
    setMode(nextMode);
    setIsRunning(false);
    setStartedAt(null);
    setEndsAt(null);
    // remainingByMode[nextMode] já está correto — não precisa setar nada
  }

  const isFreshStart = useMemo(() => {
    return mode === "focus" && !isRunning && !sessionStarted && remainingSec === durationSec;
  }, [mode, isRunning, remainingSec, durationSec, sessionStarted]);

  function finalizeStart() {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    const now = Date.now();
    const end = now + remainingSec * 1000;
    setIsRunning(true);
    setStartedAt(now);
    setEndsAt(end);
    setSessionStarted(true);
    setIntentionOpen(false);
    pendingStartRef.current = false;
  }

  function start() {
    if (isRunning) return;
    if (isFreshStart && !pendingStartRef.current) {
      pendingStartRef.current = true;
      setPendingIntent("");
      setPendingTopicId("none");
      setIntentionOpen(true);
      return;
    }
    const now = Date.now();
    const end = now + remainingSec * 1000;
    setIsRunning(true);
    setStartedAt(now);
    setEndsAt(end);
    setSessionStarted(true);
  }

  function pause() {
    if (!isRunning || !endsAt) return;
    if (tickRef.current) { clearTimeout(tickRef.current); tickRef.current = null; }
    const rem = clamp(Math.ceil((endsAt - Date.now()) / 1000), 1, durationSec);
    setIsRunning(false);
    setStartedAt(null);
    setEndsAt(null);
    setRemainingSec(rem);
  }

  function resetTimer() {
    if (tickRef.current) { clearTimeout(tickRef.current); tickRef.current = null; }
    setIsRunning(false);
    setStartedAt(null);
    setEndsAt(null);
    setSessionStarted(false);
    setRemainingSec(durationSec);
  }

  const energySuggestion = useMemo(() => energyPreset(energy), [energy]);
  const isEnergyDifferent =
    minsFocus !== energySuggestion.focus ||
    minsShort !== energySuggestion.short ||
    minsLong !== energySuggestion.long;

  function applyEnergySuggestion() {
    if (isRunning) return;
    setMinsFocus(energySuggestion.focus);
    setMinsShort(energySuggestion.short);
    setMinsLong(energySuggestion.long);
    setMode("focus");
    setSessionStarted(false);
    setRemainingByMode({ focus: energySuggestion.focus * 60, short: energySuggestion.short * 60, long: energySuggestion.long * 60 });
    showToast("Ajuste aplicado", `${energySuggestion.label}: ${energySuggestion.focus}/${energySuggestion.short}/${energySuggestion.long}`);
  }

  function applyExamWeekPreset() {
    if (isRunning) return;
    setMinsFocus(30);
    setMinsShort(5);
    setMinsLong(20);
    setIntensive(true);
    setMode("focus");
    setSessionStarted(false);
    setRemainingByMode({ focus: 30 * 60, short: 5 * 60, long: 20 * 60 });
    showToast("Preset aplicado", "Semana de prova: 30/5/20 + Intensivo ligado.");
  }

  const importFileRef = useRef(null);

  function exportData() {
    try {
      const storage = localStorage.getItem(STORAGE_KEY);
      const videos = localStorage.getItem("pomodoro_videos_v1");
      const data = {
        version: 1,
        exportedAt: new Date().toISOString(),
        storage: storage ? JSON.parse(storage) : {},
        videos: videos ? JSON.parse(videos) : [],
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pomodoro-backup-${dayKeyNow()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Backup exportado!", "Guarde esse arquivo em lugar seguro.");
    } catch {
      showToast("Erro ao exportar", "Tente novamente.");
    }
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.storage && typeof data.storage === "object") {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.storage));
        }
        if (Array.isArray(data.videos)) {
          localStorage.setItem("pomodoro_videos_v1", JSON.stringify(data.videos));
        }
        showToast("Backup importado!", "A página vai recarregar em instantes.");
        setTimeout(() => window.location.reload(), 1800);
      } catch {
        showToast("Arquivo inválido", "Selecione um backup válido do Pomodoro.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function confirmIntention() {
    const topic = pendingTopicId === "none" ? null : plan.find((p) => p.id === pendingTopicId) || null;
    setSessionMeta({
      topicId: topic?.id ?? null,
      topicTitle: topic?.title ?? "Sem tópico",
      intention: pendingIntent?.trim() ? pendingIntent.trim() : null,
    });
    finalizeStart();
  }

  function addEntryToRegistry(entry) {
    setSessionsByDay((prev) => {
      const day = entry.dayKey;
      const list = Array.isArray(prev[day]) ? prev[day] : [];
      return { ...prev, [day]: [entry, ...list].slice(0, 200) };
    });
  }

  function completeSession() {
    if (!silent) playPremiumChime();
    if (vibrateOnDone) vibrate(80);
    if (!silent && typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(
          mode === "focus" ? "🎯 Foco concluído!" : mode === "short" ? "☕ Pausa curta concluída!" : "🛋️ Pausa longa concluída!",
          {
            body: mode === "focus"
              ? `${Math.round(durationSec / 60)} min de foco entregues! Hora da reflexão.`
              : "Hora de voltar ao foco 💪",
            icon: "/icon.svg",
            tag: "pomodoro-complete",
            renotify: true,
          }
        );
      } catch {}
    }

    const minutes = Math.round(durationSec / 60);
    const now = Date.now();
    const dk = dayKeyNow();

    const entry = {
      id: crypto.randomUUID?.() || String(now),
      ts: now,
      dayKey: dk,
      mode,
      label: modeLabel,
      minutes,
      topicTitle: mode === "focus" ? sessionMeta.topicTitle : null,
      intention: mode === "focus" ? sessionMeta.intention : null,
      reflection: null,
    };

    if (mode === "focus") {
      pendingEntryRef.current = entry;
      setReflectionText("");
      setReflectionOpen(true);
      setTimeout(() => {
        setRemForMode("short", minsShort * 60);
        setMode("short");
        setSessionStarted(false);
      }, 0);
    } else {
      showToast("Sessão concluída", "Pausa feita. Bora voltar bem.");
      addEntryToRegistry(entry);
      setTimeout(() => {
        setRemForMode("focus", minsFocus * 60);
        setMode("focus");
        setSessionStarted(false);
      }, 0);
    }
  }

  function confirmReflection(text) {
    const entry = pendingEntryRef.current;
    if (entry) {
      addEntryToRegistry({ ...entry, reflection: text?.trim() || null });
      pendingEntryRef.current = null;
    }
    setReflectionOpen(false);
    setReflectionText("");
    showToast("Foco concluído! 🎉", "Reflexão salva. Excelente trabalho.");
  }

  // Milestone toast — fires when streak hits a landmark (after hydration)
  const prevStreakRef = useRef(null);
  useEffect(() => {
    if (!hydrated) return;
    if (prevStreakRef.current === null) { prevStreakRef.current = streak; return; }
    if (streak > prevStreakRef.current && STREAK_MILESTONES.includes(streak)) {
      setTimeout(() => showToast(
        `🔥 ${streak} dia${streak > 1 ? "s" : ""} seguido${streak > 1 ? "s" : ""}!`,
        STREAK_MSGS[streak] || "Continue assim!"
      ), 900);
    }
    prevStreakRef.current = streak;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streak, hydrated]);

  // Keep completeSession in a ref to avoid stale closure
  const completeSessionRef = useRef(null);
  completeSessionRef.current = completeSession;

  // Wake Lock: keeps tablet screen awake while timer runs
  const wakeLockRef = useRef(null);
  useEffect(() => {
    if (isRunning) {
      navigator.wakeLock?.request("screen").then((lock) => { wakeLockRef.current = lock; }).catch(() => {});
    } else {
      wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    }
    return () => { wakeLockRef.current?.release().catch(() => {}); };
  }, [isRunning]);

  // Re-acquire wake lock when coming back from background
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible" && isRunning && !wakeLockRef.current) {
        navigator.wakeLock?.request("screen").then((lock) => { wakeLockRef.current = lock; }).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [isRunning]);

  // Ticker — uses self-correcting setTimeout for accuracy even in background tabs
  useEffect(() => {
    if (!isRunning || !endsAt) {
      if (tickRef.current) { clearTimeout(tickRef.current); tickRef.current = null; }
      return;
    }
    const schedule = () => {
      const now = Date.now();
      const rem = Math.ceil((endsAt - now) / 1000);
      if (rem <= 0) {
        tickRef.current = null;
        setIsRunning(false);
        setStartedAt(null);
        setEndsAt(null);
        setRemainingSec(0);
        completeSessionRef.current();
      } else {
        setRemainingSec(rem);
        // Schedule next tick aligned to the next whole second
        const msToNextSec = (endsAt - Date.now()) % 1000 || 250;
        tickRef.current = setTimeout(schedule, Math.min(250, msToNextSec));
      }
    };
    schedule();
    return () => { if (tickRef.current) { clearTimeout(tickRef.current); tickRef.current = null; } };
  }, [isRunning, endsAt]);

  // Keyboard
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      const isTyping = tag === "input" || tag === "textarea" || e.target?.isContentEditable;
      if (isTyping) return;
      if (e.code === "Space") { e.preventDefault(); isRunning ? pause() : start(); }
      if (e.key?.toLowerCase() === "r") resetTimer();
      if (e.key === "1") setModeSafe("focus");
      if (e.key === "2") setModeSafe("short");
      if (e.key === "3") setModeSafe("long");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, endsAt, remainingSec, durationSec, isFreshStart]);

  const topHint = useMemo(() => {
    if (mode === "focus") return "Foco total. Deixa o resto pra depois.";
    if (mode === "short") return "Pausa curta. Solta os ombros e respira.";
    return "Pausa longa. Recupera energia de verdade.";
  }, [mode]);

  const primaryBtnLabel = isRunning ? "Pausar" : "Iniciar";

  const todayEntries = useMemo(() => sessionsByDay[dayKeyNow()] || [], [sessionsByDay]);
  const todayFocusCount = useMemo(() => todayEntries.filter((e) => e.mode === "focus").length, [todayEntries]);
  const goalPct = useMemo(() => clamp(todayFocusCount / Math.max(1, goalDaily), 0, 1), [todayFocusCount, goalDaily]);

  const incGoalDaily = () => setGoalDaily((g) => clamp((Number(g) || 0) + 1, 1, 30));
  const decGoalDaily = () => setGoalDaily((g) => clamp((Number(g) || 0) - 1, 1, 30));

  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const monthWeeks = useMemo(() => getMonthMatrix(viewMonth.y, viewMonth.m), [viewMonth]);
  const monthLabel = useMemo(() => {
    const dt = new Date(viewMonth.y, viewMonth.m, 1);
    return dt.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  }, [viewMonth]);

  const selectedEntries = useMemo(() => sessionsByDay[daySelected] || [], [sessionsByDay, daySelected]);

  const selectedSummary = useMemo(() => {
    const focus = selectedEntries.filter((e) => e.mode === "focus");
    const map = new Map();
    focus.forEach((e) => { const t = e.topicTitle || "Sem tópico"; map.set(t, (map.get(t) || 0) + 1); });
    const topTopics = Array.from(map.entries()).map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count);
    return { focusCount: focus.length, totalMin: focus.reduce((acc, e) => acc + (e.minutes || 0), 0), topTopics };
  }, [selectedEntries]);

  const monthSummary = useMemo(() => {
    const prefix = `${viewMonth.y}-${pad2(viewMonth.m + 1)}-`;
    const days = Object.keys(sessionsByDay).filter((k) => k.startsWith(prefix));
    const all = days.flatMap((k) => sessionsByDay[k] || []);
    const focus = all.filter((e) => e.mode === "focus");
    const map = new Map();
    focus.forEach((e) => { const t = e.topicTitle || "Sem tópico"; map.set(t, (map.get(t) || 0) + 1); });
    const topTopics = Array.from(map.entries()).map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count).slice(0, 5);
    return { focusCount: focus.length, totalMin: focus.reduce((acc, e) => acc + (e.minutes || 0), 0), topTopics, daysCount: days.length };
  }, [sessionsByDay, viewMonth]);

  function dayBadgeCount(dk) {
    return (sessionsByDay[dk] || []).filter((e) => e.mode === "focus").length;
  }

  const shell = classNames(
    "min-h-screen",
    dark ? "dark" : "",
    "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50",
    intensive ? "tracking-wide" : ""
  );

  return (
    <div className={shell}>
      <Toast show={toast.show} title={toast.title} message={toast.message} onClose={closeToast} />

      {/* ABOUT MODAL */}
      <Modal open={aboutOpen} title="Sobre" onClose={() => setAboutOpen(false)}>
        <div className="space-y-4">
          <div className="rounded-2xl border border-black/10 bg-black/5 p-4 dark:border-white/10 dark:bg-white/5">
            <p className="text-sm text-zinc-700 dark:text-zinc-200">
              <span className="font-semibold text-zinc-900 dark:text-zinc-50">Eu respeito o jeito que você leva seus estudos a sério.</span>{" "}
              Fiz esse Pomodoro pra te ajudar a manter ritmo nos dias puxados.{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-50">Um foco por vez.</span>
            </p>
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Feito com carinho e respeito pela sua dedicação. 💛</div>
        </div>
      </Modal>

      {/* INTENTION MODAL */}
      <Modal open={intentionOpen} title="Antes de começar…" onClose={() => { setIntentionOpen(false); pendingStartRef.current = false; }}>
        <div className="space-y-4">
          <div className="rounded-2xl border border-black/10 bg-black/5 p-4 text-sm text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200">
            Ritual rápido: define intenção e tópico. Isso melhora o foco de verdade.
          </div>

          <label className="block">
            <span className="text-xs text-zinc-600 dark:text-zinc-300">Tópico (opcional)</span>
            <select
              value={pendingTopicId}
              onChange={(e) => setPendingTopicId(e.target.value)}
              className="mt-2 w-full rounded-2xl border border-black/10 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:ring-2 focus:ring-black/20 dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
            >
              <option value="none">Sem tópico</option>
              {plan.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs text-zinc-600 dark:text-zinc-300">O que você vai concluir nesse foco?</span>
            <input
              value={pendingIntent}
              onChange={(e) => setPendingIntent(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && confirmIntention()}
              placeholder="Ex: revisar nervos cranianos + 5 questões"
              className="mt-2 w-full rounded-2xl border border-black/10 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:ring-2 focus:ring-black/20 dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
            />
          </label>

          <div className="flex gap-2">
            <button
              onClick={confirmIntention}
              className="flex-1 rounded-2xl px-4 py-3 text-sm font-semibold shadow-sm transition bg-zinc-900 text-white hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Começar foco
            </button>
            <button
              onClick={() => { setSessionMeta({ topicId: null, topicTitle: "Sem tópico", intention: null }); finalizeStart(); }}
              className="flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
            >
              Pular
            </button>
          </div>
        </div>
      </Modal>

      {/* REFLECTION MODAL */}
      <Modal open={reflectionOpen} title="✨ Foco concluído!" onClose={() => confirmReflection(reflectionText)}>
        {(() => {
          const chips = [
            "Revisei o conteúdo planejado",
            "Fiz as questões propostas",
            "Li e anotei o material",
            "Entendi os conceitos principais",
            "Pratiquei casos clínicos",
            "Organizei minhas anotações",
          ];
          return (
            <div className="space-y-4">
              {/* Celebração */}
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-4 dark:border-emerald-500/25 dark:from-emerald-500/10 dark:to-teal-500/10">
                <div className="flex items-center gap-3">
                  <span className="text-3xl leading-none">🎯</span>
                  <div>
                    <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                      {pendingEntryRef.current?.minutes ?? 0} minutos de foco entregues!
                    </p>
                    {pendingEntryRef.current?.intention && (
                      <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400 italic">
                        "{pendingEntryRef.current.intention}"
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Campo de reflexão */}
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">O que você conseguiu nesse foco?</p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Uma linha é suficiente. Registre seu progresso real.</p>
                <textarea
                  autoFocus
                  value={reflectionText}
                  onChange={(e) => setReflectionText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) confirmReflection(reflectionText); }}
                  placeholder="Ex: revisei nervos cranianos, fiz 8 questões de cardiologia..."
                  rows={3}
                  className="mt-2 w-full rounded-2xl border border-black/10 bg-white px-3 py-2.5 text-sm shadow-sm outline-none focus:ring-2 focus:ring-black/20 resize-none dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
                />
              </div>

              {/* Chips de sugestão rápida */}
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">Ou clique para preencher rápido:</p>
                <div className="flex flex-wrap gap-1.5">
                  {chips.map((chip) => (
                    <button
                      key={chip}
                      onClick={() => setReflectionText((prev) => prev ? `${prev}, ${chip.toLowerCase()}` : chip)}
                      className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-xs text-zinc-700 hover:bg-black/5 hover:border-black/20 transition active:scale-[0.97] dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ações */}
              <div className="flex gap-2">
                <button
                  onClick={() => confirmReflection(reflectionText)}
                  className="flex-1 rounded-2xl px-4 py-3 text-sm font-semibold shadow-sm transition bg-zinc-900 text-white hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Salvar reflexão
                </button>
                <button
                  onClick={() => confirmReflection("")}
                  className="flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                >
                  Pular
                </button>
              </div>
              <p className="text-center text-xs text-zinc-400 dark:text-zinc-500">Ctrl+Enter para salvar</p>
            </div>
          );
        })()}
      </Modal>
      <Modal open={videosOpen} title="🎵 Vídeos de estudo" onClose={() => setVideosOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Clique em um vídeo para abrir em nova aba. Adicione seus favoritos abaixo.</p>

          {/* List */}
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {videoList.length === 0 && (
              <div className="rounded-2xl border border-dashed border-black/10 dark:border-white/10 p-4 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Nenhum vídeo ainda. Adicione um abaixo!
              </div>
            )}
            {videoList.map((v) => (
              <div key={v.id} className="flex items-center gap-2 rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2.5 shadow-sm">
                <button
                  onClick={() => window.open(v.url, "_blank", "noopener,noreferrer")}
                  className="min-w-0 flex-1 text-left group"
                >
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition truncate">{v.label}</p>
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate">{v.url}</p>
                </button>
                <a
                  href={v.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 h-8 w-8 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 flex items-center justify-center text-zinc-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition"
                  title="Abrir vídeo"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24"><path fill="currentColor" d="M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7Zm-2 16H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-3h-2v3Z"/></svg>
                </a>
                <button
                  onClick={() => setVideoList((prev) => prev.filter((x) => x.id !== v.id))}
                  className="shrink-0 h-8 w-8 rounded-xl flex items-center justify-center text-zinc-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition"
                  title="Remover"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24"><path fill="currentColor" d="M9,3V4H4V6H5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V6H20V4H15V3H9M7,6H17V19H7V6Z"/></svg>
                </button>
              </div>
            ))}
          </div>

          {/* Add new */}
          <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 p-3 space-y-2">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">Adicionar vídeo</p>
            <input
              value={newVideoLabel}
              onChange={(e) => setNewVideoLabel(e.target.value)}
              placeholder="Nome (ex: Lo-fi para estudar)"
              className="w-full rounded-2xl border border-black/10 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:ring-2 focus:ring-black/20 dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
            />
            <input
              value={newVideoUrl}
              onChange={(e) => setNewVideoUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const label = newVideoLabel.trim();
                  const url = newVideoUrl.trim();
                  if (!url) return;
                  setVideoList((prev) => [...prev, { id: crypto.randomUUID?.() || String(Date.now()), label: label || url, url }]);
                  setNewVideoLabel(""); setNewVideoUrl("");
                }
              }}
              placeholder="URL (https://youtube.com/...)"
              className="w-full rounded-2xl border border-black/10 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:ring-2 focus:ring-black/20 dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
            />
            <button
              onClick={() => {
                const label = newVideoLabel.trim();
                const url = newVideoUrl.trim();
                if (!url) return;
                setVideoList((prev) => [...prev, { id: crypto.randomUUID?.() || String(Date.now()), label: label || url, url }]);
                setNewVideoLabel(""); setNewVideoUrl("");
                showToast("Vídeo adicionado", label || url);
              }}
              className="w-full rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-sm transition bg-zinc-900 text-white hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              + Adicionar
            </button>
          </div>
        </div>
      </Modal>

      <div className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl border border-black/10 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" className="opacity-80">
                  <path fill="currentColor" d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-7 14h-2v-2h2Zm1.07-7.75l-.9.92A2.5 2.5 0 0 0 11 12h-2v-.5a3.5 3.5 0 0 1 1.02-2.48l1.24-1.26a1.5 1.5 0 1 0-2.56-1.06H6.7a3.5 3.5 0 1 1 6.37 2.55Z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-semibold sm:text-2xl">Pomodoro Da Anny</h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-300">Feito pelo Matheus Dev ❤️</p>
              </div>
            </div>
            {intensive && <p className="text-sm text-zinc-700 dark:text-zinc-200 italic">{randomMotivation}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importFileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportFile}
              aria-label="Importar backup"
            />
            <button
              onClick={exportData}
              className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
              title="Exportar todos os dados como backup JSON"
            >
              Exportar dados
            </button>
            <button
              onClick={() => importFileRef.current?.click()}
              className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
              title="Importar backup JSON"
            >
              Importar dados
            </button>
            <button
              onClick={() => setAboutOpen(true)}
              className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
            >
              Sobre
            </button>
            <button
              onClick={() => setVideosOpen(true)}
              className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
            >
              🎵 Vídeos
            </button>
            <button
              onClick={applyExamWeekPreset}
              disabled={isRunning}
              className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Semana de prova
            </button>
            <button
              onClick={() => setIntensive((v) => !v)}
              className={classNames(
                "rounded-2xl border px-3 py-2 text-sm shadow-sm transition",
                "border-black/10 bg-white hover:bg-black/5 active:scale-[0.99]",
                "dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10",
                intensive ? "ring-2 ring-black/20 dark:ring-white/20" : ""
              )}
            >
              {intensive ? "Intensivo ✓" : "Modo Intensivo"}
            </button>
            <button
              onClick={() => setDark((v) => !v)}
              className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
              aria-label="Alternar tema"
            >
              {dark ? "🌙 Dark" : "☀️ Light"}
            </button>
          </div>
        </header>

        {/* ── Motivation + Videos banner ─────────────────────────────── */}
        {(() => {
          const lines = [
            ["Um caso por vez. Um foco por vez.", "🩺"],
            ["Constância vence cansaço.", "💪"],
            ["Hoje é treino. Amanhã é confiança.", "🌟"],
            ["Você está construindo excelência.", "🏆"],
            ["Respira. Faz o próximo minuto contar.", "🌬️"],
            ["Cada foco é um tijolo na sua formação.", "🧱"],
            ["A Anny que começou não é a mesma que vai concluir.", "🎓"],
            ["Dificuldade é sinal de crescimento.", "🌱"],
            ["Seja a médica que o paciente merece.", "❤️"],
            ["Foco agora, orgulho depois.", "✨"],
          ];
          const idx = new Date().getDate() % lines.length;
          const [quote, emoji] = lines[idx];
          return (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3 shadow-sm dark:border-white/10 dark:bg-zinc-900">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xl shrink-0 leading-none">{emoji}</span>
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200 italic truncate">"{quote}"</p>
              </div>
              <button
                onClick={() => setVideosOpen(true)}
                className="shrink-0 flex items-center gap-1.5 rounded-2xl border border-black/10 bg-black/5 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-black/10 active:scale-[0.98] transition dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" className="shrink-0"><path fill="currentColor" d="M10 15l5.19-3L10 9v6Zm11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73Z"/></svg>
                Vídeos
              </button>
            </div>
          );
        })()}

        <main className="mt-5 grid gap-4 lg:grid-cols-2 lg:gap-6">
          {/* ── Timer card ─────────────────────────────── */}
          <section className="rounded-3xl border bg-white p-4 shadow-sm sm:p-6 dark:border-white/10 dark:bg-zinc-900 border-black/10 overflow-hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-zinc-600 dark:text-zinc-300">{topHint}</p>
                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium">{modeLabel}</span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">• {todayFocusCount} focos hoje</span>
                  {sessionMeta.intention && isRunning && (
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[180px]" title={sessionMeta.intention}>
                      • {sessionMeta.intention}
                    </span>
                  )}
                </div>
              </div>
              <div
                className="rounded-2xl border px-2 py-1.5 text-xs border-black/10 bg-black/5 text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 shrink-0 hidden sm:block"
                title="Atalhos: Space iniciar/pausar • R reset • 1/2/3 modos"
              >
                Space • R • 1/2/3
              </div>
            </div>

            {/* Mode selector */}
            <div className="mt-4 flex rounded-2xl border border-black/10 bg-black/5 p-1 dark:border-white/10 dark:bg-white/5">
              {Object.values(MODES).map((m) => {
                const active = m.key === mode;
                return (
                  <button
                    key={m.key}
                    onClick={() => setModeSafe(m.key)}
                    className={classNames(
                      "flex-1 rounded-xl px-2 py-2 text-xs sm:text-sm font-medium transition",
                      active
                        ? "bg-white shadow-sm text-zinc-900 dark:bg-zinc-900 dark:text-zinc-50"
                        : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
                    )}
                    aria-pressed={active}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Timer ring */}
            <div className="mt-5 flex flex-col items-center gap-4">
              <div className={classNames("relative flex items-center justify-center", intensive && !reducedMotion ? "scale-[1.02]" : "")}>
                <ResponsiveProgressRing progress={progress} />
                <div className="absolute flex flex-col items-center text-center pointer-events-none">
                  <div className="text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums">
                    {formatTime(remainingSec)}
                  </div>
                  <div className="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
                    {isRunning ? "Em execução" : remainingSec === 0 ? "Concluído ✓" : "Pronto"}
                  </div>
                </div>
              </div>

              {/* Linear progress */}
              <div className="w-full">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Progresso</span>
                  <span>{Math.round(progress * 100)}%</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-2 rounded-full bg-black/80 dark:bg-white transition-all duration-300"
                    style={{ width: `${clamp(progress * 100, 0, 100)}%` }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex w-full gap-2">
                <button
                  onClick={() => (isRunning ? pause() : start())}
                  className="flex-1 rounded-2xl px-4 py-3 text-sm font-semibold shadow-sm transition bg-zinc-900 text-white hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {primaryBtnLabel}
                </button>
                <button
                  onClick={resetTimer}
                  className="flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                >
                  Resetar
                </button>
              </div>

              {/* Goal */}
              <div className="w-full rounded-2xl border border-black/10 bg-zinc-50 p-4 dark:border-white/10 dark:bg-zinc-950">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold">Meta do dia</p>
                    <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                      {todayFocusCount}/{goalDaily} focos
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">Meta:</span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={decGoalDaily}
                        disabled={goalDaily <= 1}
                        className={classNames(
                          "h-10 w-10 rounded-2xl border border-black/10 bg-white shadow-sm transition active:scale-[0.99] text-lg leading-none",
                          "hover:bg-black/5 disabled:opacity-40 disabled:cursor-not-allowed",
                          "dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                        )}
                        aria-label="Diminuir meta"
                      >
                        −
                      </button>

                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={30}
                        value={goalDaily}
                        onChange={(e) => setGoalDaily(clamp(Number(e.target.value || 0), 1, 30))}
                        className="h-10 w-20 rounded-2xl border border-black/10 bg-white px-2 text-sm text-center shadow-sm outline-none focus:ring-2 focus:ring-black/20 dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
                        aria-label="Valor da meta"
                      />

                      <button
                        type="button"
                        onClick={incGoalDaily}
                        disabled={goalDaily >= 30}
                        className={classNames(
                          "h-10 w-10 rounded-2xl border border-black/10 bg-white shadow-sm transition active:scale-[0.99] text-lg leading-none",
                          "hover:bg-black/5 disabled:opacity-40 disabled:cursor-not-allowed",
                          "dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                        )}
                        aria-label="Aumentar meta"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                    <span>{Math.round(goalPct * 100)}%</span>
                    <span>{todayFocusCount >= goalDaily ? "🎉 Meta batida!" : `Faltam ${goalDaily - todayFocusCount}`}</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-black/10 dark:bg-white/10">
                    <div
                      className="h-2 rounded-full bg-black/80 dark:bg-white transition-all duration-300"
                      style={{ width: `${clamp(goalPct * 100, 0, 100)}%` }}
                    />
                  </div>
                </div>

              </div>

              {/* Streak */}
              <StreakCard streak={streak} todayDone={todayHasFocus} />

              {/* Energy */}
              {!intensive && (
                <div className="w-full rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">Energia</p>
                      <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">Ajuste o ritmo do seu dia.</p>
                    </div>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">{energySuggestion.label}</span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">1</span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={energy}
                      onChange={(e) => setEnergy(clamp(Number(e.target.value), 1, 5))}
                      className="w-full accent-zinc-900 dark:accent-white"
                    />
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">5</span>
                    <span className="w-6 text-right text-sm font-semibold tabular-nums shrink-0">{energy}</span>
                  </div>
                  <div className="mt-3 rounded-2xl border border-black/10 bg-black/5 p-3 text-sm text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200">
                    Sugestão: <span className="font-semibold">{energySuggestion.focus}/{energySuggestion.short}/{energySuggestion.long}</span>{" "}
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">(foco/curta/longa)</span>
                  </div>
                  {isEnergyDifferent && (
                    <button
                      onClick={applyEnergySuggestion}
                      disabled={isRunning}
                      className="mt-3 w-full rounded-2xl px-4 py-3 text-sm font-semibold shadow-sm transition bg-zinc-900 text-white hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Aplicar sugestão
                    </button>
                  )}
                </div>
              )}

              {/* Settings */}
              {!intensive && (
                <div className="w-full space-y-3 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-900">
                  <p className="text-sm font-semibold">Duração</p>
                  <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                    <DurationField label="Foco (até 24h)" value={minsFocus} onChange={setMinsFocus} disabled={isRunning} max={1440} />
                    <DurationField label="Pausa curta" value={minsShort} onChange={setMinsShort} disabled={isRunning} max={90} />
                    <DurationField label="Pausa longa" value={minsLong} onChange={setMinsLong} disabled={isRunning} max={180} />
                  </div>
                  <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
                    <Toggle label="Modo silencioso" desc="Desliga o som de conclusão." value={silent} onChange={setSilent} />
                    <Toggle label="Vibrar ao concluir" desc="Feedback leve no celular." value={vibrateOnDone} onChange={setVibrateOnDone} />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ── Plan + Registro card ─────────────────── */}
          <section className="rounded-3xl border bg-white p-4 shadow-sm sm:p-6 dark:border-white/10 dark:bg-zinc-900 border-black/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Plano e Registro</h2>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">Tópicos de estudo + histórico por dia.</p>
              </div>
              <button
                onClick={() => {
                  setPlan((p) => [...p, { id: crypto.randomUUID?.() || String(Date.now()), title: "Novo tópico", done: false, notes: "" }]);
                  showToast("Item adicionado", "Coloque um tema específico e feche com um foco.");
                }}
                className="rounded-2xl border px-3 py-2 text-sm shadow-sm transition border-black/10 bg-white hover:bg-black/5 active:scale-[0.99] dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10 shrink-0"
              >
                + Adicionar
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {plan.length === 0 && (
                <div className="rounded-2xl border border-dashed border-black/10 p-4 text-sm text-zinc-500 dark:border-white/10 dark:text-zinc-400 text-center">
                  Nenhum tópico ainda. Adicione um acima!
                </div>
              )}
              {plan.map((item) => (
                <PlanRow
                  key={item.id}
                  item={item}
                  onToggle={() => setPlan((p) => p.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)))}
                  onRename={(title) => setPlan((p) => p.map((x) => (x.id === item.id ? { ...x, title } : x)))}
                  onNotes={(notes) => setPlan((p) => p.map((x) => (x.id === item.id ? { ...x, notes } : x)))}
                  onDelete={() => setPlan((p) => p.filter((x) => x.id !== item.id))}
                />
              ))}
            </div>

            {/* Calendário */}
            <div className="mt-5 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-zinc-950">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">Registro mensal</p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300 capitalize">{monthLabel}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setViewMonth((v) => { const p = new Date(v.y, v.m - 1, 1); return { y: p.getFullYear(), m: p.getMonth() }; })}
                    className="rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs hover:bg-black/5 dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                    aria-label="Mês anterior"
                  >◀</button>
                  <button
                    onClick={() => { const d = new Date(); setViewMonth({ y: d.getFullYear(), m: d.getMonth() }); setDaySelected(dayKeyNow()); }}
                    className="rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs hover:bg-black/5 dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                  >Hoje</button>
                  <button
                    onClick={() => setViewMonth((v) => { const n = new Date(v.y, v.m + 1, 1); return { y: n.getFullYear(), m: n.getMonth() }; })}
                    className="rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs hover:bg-black/5 dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10"
                    aria-label="Próximo mês"
                  >▶</button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-7 gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
                  <div key={d} className="text-center py-1">{d}</div>
                ))}
              </div>

              <div className="mt-1 space-y-1">
                {monthWeeks.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7 gap-1">
                    {week.map((d, di) => {
                      if (!d) return <div key={di} className="h-9 rounded-xl" />;
                      const dk = toDayKey(viewMonth.y, viewMonth.m, d);
                      const count = dayBadgeCount(dk);
                      const isSel = dk === daySelected;
                      const isToday = dk === dayKeyNow();
                      const hasSchedule = !!(scheduleByDay[dk]?.trim());

                      return (
                        <button
                          key={di}
                          onClick={() => setDaySelected(dk)}
                          className={classNames(
                            "h-9 rounded-xl border text-xs transition relative flex flex-col items-center justify-center",
                            "border-black/10 bg-white hover:bg-black/5 active:scale-[0.98]",
                            "dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10",
                            isSel ? "ring-2 ring-black/30 dark:ring-white/30" : "",
                            isToday && !isSel ? "border-black/30 dark:border-white/30" : ""
                          )}
                          title={count ? `${count} focos` : "Sem focos"}
                        >
                          <span className={classNames("font-medium leading-none", isToday ? "font-bold" : "")}>{d}</span>
                          <div className="flex gap-0.5 mt-0.5 items-center">
                            {count > 0 && <span className="text-[8px] leading-none text-zinc-500 dark:text-zinc-400">{count}</span>}
                            {hasSchedule && <span className="w-1 h-1 rounded-full bg-violet-500 dark:bg-violet-400 shrink-0" title="Tem plano" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Resumo do mês */}
              <div className="mt-4 rounded-2xl border border-black/10 bg-black/5 p-3 text-sm text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200">
                <p className="font-semibold text-zinc-900 dark:text-zinc-50 text-xs">Resumo do mês</p>
                <p className="mt-1 text-xs">
                  {monthSummary.focusCount} focos • {monthSummary.totalMin} min • {monthSummary.daysCount} dias
                </p>
                {monthSummary.topTopics.length > 0 && (
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                    Top: {monthSummary.topTopics.slice(0, 3).map((t) => `${t.title} (${t.count})`).join(", ")}
                  </p>
                )}
              </div>

              {/* Detalhe do dia */}
              <div className="mt-3 rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-zinc-900">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">Dia selecionado</p>
                    <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">{formatDateBR(daySelected)}</p>
                  </div>
                  <button
                    onClick={() => {
                      setSessionsByDay((prev) => {
                        if (!prev[daySelected]) return prev;
                        const copy = { ...prev };
                        delete copy[daySelected];
                        return copy;
                      });
                      showToast("Dia limpo", "Registros desse dia foram removidos.");
                    }}
                    className="rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs hover:bg-red-50 hover:text-red-600 dark:border-white/10 dark:bg-zinc-950 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition"
                  >
                    Limpar
                  </button>
                </div>

                {/* ── Conteúdo planejado para o dia ── */}
                {(() => {
                  const text = scheduleByDay[daySelected] ?? "";
                  const isPast = daySelected < dayKeyNow();
                  const isToday = daySelected === dayKeyNow();
                  return (
                    <div className="mt-2 rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 to-indigo-50 p-3 dark:border-violet-500/20 dark:from-violet-500/10 dark:to-indigo-500/5">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-base leading-none">📚</span>
                        <p className="text-xs font-semibold text-violet-800 dark:text-violet-300 flex-1">
                          {isPast ? "O que era para estudar" : isToday ? "O que estudar hoje" : "O que estudar nesse dia"}
                        </p>
                        {text.trim() && (
                          <span className="text-[9px] text-violet-500 dark:text-violet-400 font-medium">
                            {text.trim().split("\n").filter(Boolean).length} {text.trim().split("\n").filter(Boolean).length === 1 ? "item" : "itens"}
                          </span>
                        )}
                      </div>
                      <textarea
                        value={text}
                        onChange={(e) => setScheduleByDay((prev) => ({ ...prev, [daySelected]: e.target.value }))}
                        placeholder={"Ex:\n- Anatomia: nervos cranianos\n- Fisiologia: ciclo cardíaco\n- 20 questões de renal"}
                        rows={text.trim().split("\n").filter(Boolean).length > 2 ? Math.min(text.split("\n").length + 1, 8) : 3}
                        className="w-full bg-transparent text-xs text-violet-900 dark:text-violet-100 placeholder-violet-400 dark:placeholder-violet-600 resize-none outline-none leading-relaxed"
                      />
                      {!text.trim() && (
                        <p className="text-[10px] text-violet-400 dark:text-violet-600 mt-1">
                          Clique para adicionar o plano do dia ✏️
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="mt-2 rounded-xl border border-black/10 bg-black/5 p-2.5 dark:border-white/10 dark:bg-white/5">
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    <span className="font-semibold">{selectedSummary.focusCount}</span> focos •{" "}
                    <span className="font-semibold">{selectedSummary.totalMin}</span> min em foco
                  </p>
                  {selectedSummary.topTopics.length > 0 && (
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                      {selectedSummary.topTopics.slice(0, 3).map((t) => `${t.title} (${t.count})`).join(", ")}
                    </p>
                  )}
                </div>

                {/* ── Conquistas do dia ── */}
                {(() => {
                  const reflections = selectedEntries.filter((e) => e.mode === "focus" && e.reflection);
                  if (reflections.length === 0) return null;
                  return (
                    <div className="mt-2 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-3 dark:border-emerald-500/20 dark:from-emerald-500/10 dark:to-teal-500/5">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-base leading-none">✨</span>
                        <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                          O que você conquistou hoje
                        </p>
                        <span className="ml-auto text-[10px] text-emerald-600 dark:text-emerald-500 font-medium">{reflections.length} {reflections.length === 1 ? "registro" : "registros"}</span>
                      </div>
                      <ol className="space-y-1.5">
                        {reflections.map((e, i) => (
                          <li key={e.id} className="flex gap-2 items-start">
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0 w-4">{i + 1}.</span>
                            <div className="min-w-0">
                              <p className="text-[11px] text-emerald-900 dark:text-emerald-200 leading-snug">{e.reflection}</p>
                              <p className="text-[9px] text-emerald-600/70 dark:text-emerald-500/70 mt-0.5">{fmtTimeHM(e.ts)} · {e.topicTitle || "Sem tópico"}</p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })()}

                <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto">
                  {selectedEntries.length === 0 ? (
                    <div className="rounded-xl border border-black/10 bg-black/5 p-3 text-xs text-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400">
                      Sem registros nesse dia.
                    </div>
                  ) : (
                    selectedEntries.slice(0, 25).map((e) => (
                      <div key={e.id} className="rounded-xl border border-black/10 bg-black/5 p-2.5 dark:border-white/10 dark:bg-white/5">
                        <p className="text-xs font-medium text-zinc-900 dark:text-zinc-50">
                          {e.label} • {e.minutes}min {e.mode === "focus" ? "✅" : "☕"}
                        </p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400">{fmtTimeHM(e.ts)}</p>
                        {e.mode === "focus" && (
                          <div className="mt-1 space-y-0.5">
                            <p className="text-[10px] text-zinc-600 dark:text-zinc-300">
                              <span className="font-semibold">Tópico:</span> {e.topicTitle || "Sem tópico"}
                            </p>
                            {e.intention && (
                              <p className="text-[10px] text-zinc-600 dark:text-zinc-300">
                                <span className="font-semibold">Intenção:</span> {e.intention}
                              </p>
                            )}
                            {e.reflection && (
                              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1">
                                ✨ <span className="font-semibold">Conquista:</span> {e.reflection}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <footer className="mt-5 text-xs text-zinc-500 dark:text-zinc-400 text-center">
              Feito com carinho e respeito pela sua dedicação. 💛
            </footer>
          </section>
        </main>
      </div>
    </div>
  );
}