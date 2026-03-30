export const STORAGE_KEY = "pomodoro_med_v4";

export const MODES = {
  focus: { key: "focus", label: "Foco", defaultMin: 25 },
  short: { key: "short", label: "Pausa curta", defaultMin: 5 },
  long: { key: "long", label: "Pausa longa", defaultMin: 15 },
};

export const STREAK_MILESTONES = [1, 3, 7, 14, 30, 60, 100];

export const STREAK_MSGS = {
  1: "Primeiro foco do dia! Bora manter o ritmo 💪",
  3: "3 dias seguidos! Tá ganhando consistência 🚀",
  7: "Uma semana inteira! Isso é hábito real 🏅",
  14: "Duas semanas! Você é imparável 🔥",
  30: "30 dias seguidos! Consistência de elite 🏆",
  60: "60 dias! Nível outro completamente 👑",
  100: "100 DIAS!! Lendária. Ponto final. 🌟",
};
