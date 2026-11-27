import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
import heartImg from './assets/heart.png';
import daddcoinImg from './assets/daddcoin.webp';
import exitButtonImg from './assets/ExitButton.svg';
import bgImg from './assets/bg.png';
import trackImg from './assets/track.png';
import train1Img from '../Trian1.png';
import train2Img from '../Trian2.png';
import train3Img from '../Trian3.png';
import trainIntroSound from './assets/train.mpeg?url';
import boxImg from '../Box.png';
import Celebration from './Celebration/Celebration';
import ResultsPanel from './ResultsPanel/ResultsPanel';
import WelcomeScreen from './components/WelcomeScreen/WelcomeScreen';
import ErrorScreen from './components/ErrorScreen/ErrorScreen';
import { preloadCelebrationAndResults } from './utils/preloadAssets';

// React createElement helper for SVGs
const b = {
  jsx: (tag, props) => {
    const { children, ...rest } = props || {};
    return React.createElement(tag, rest, children);
  },
  jsxs: (tag, props) => {
    const { children, ...rest } = props || {};
    if (Array.isArray(children)) {
      return React.createElement(tag, rest, ...children);
    }
    return React.createElement(tag, rest, children);
  }
};


const GAME_DATA = {
  1: {
    surah: "سورة الإخلاص الكريمة",
    type: "quran",
    timePerRound: 45,
    rounds: [
      {
        verseBefore: "قُلْ هُوَ اللَّهُ",
        answer: "أَحَدٌ",
        fullVerse: "قُلْ هُوَ اللَّهُ أَحَدٌ",
        options: ["أَحَدٌ", "كَرِيمٌ", "عَظِيمٌ", "رَحِيمٌ", "قَدِيرٌ", "عَلِيمٌ", "قَوِيٌّ"]
      },
      {
        verseBefore: "اللَّهُ",
        answer: "الصَّمَدُ",
        fullVerse: "اللَّهُ الصَّمَدُ",
        options: ["الصَّمَدُ", "الْوَاحِدُ", "الْأَحَدُ", "الْقَيُّومُ", "الْخَالِقُ", "الرَّزَّاقُ", "الْمَجِيدُ"]
      },
    ]
  },

};

const GAME_ROUNDS = [];
for (let levelId in GAME_DATA) {
  GAME_DATA[levelId].rounds.forEach((round, idx) => {
    GAME_ROUNDS.push({
      id: `${levelId}-${idx}`,
      verseBefore: round.verseBefore,
      answer: round.answer,
      options: round.options,
      type: GAME_DATA[levelId].type,
      surah: GAME_DATA[levelId].surah
    });
  });
}

const ARABIC_NUMS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function toArabicNum(n) {
  return String(n).split('').map(d => ARABIC_NUMS[parseInt(d)] || d).join('');
}

// Sound Synthesizer using Web Audio API
const playSFX = (type, isMuted) => {
  if (isMuted) return;
  try {
    let AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    let ctx = new AudioContextClass();
    let osc = ctx.createOscillator();
    let gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    let now = ctx.currentTime;

    if (type === "click") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === "correct") {
      osc.type = "sine";
      [523, 659, 784, 1047].forEach((n, i) => {
        osc.frequency.setValueAtTime(n, now + i * 0.12);
      });
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.55);
    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.setValueAtTime(250, now + 0.15);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (type === "win") {
      osc.type = "sine";
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((n, i) => {
        osc.frequency.setValueAtTime(n, now + i * 0.15);
      });
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.start(now);
      osc.stop(now + 1.2);
    }
  } catch (e) {
    console.error("Audio failed", e);
  }
};

const MAX_LIVES = 3;

export default function App() {
  const [screen, setScreen] = useState('name'); // name, game, celebration, complete
  const [playerName, setPlayerName] = useState('');
  const [currentRound, setCurrentRound] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [isMuted, setIsMuted] = useState(false);
  const [trainX, setTrainX] = useState(50);
  const [stars, setStars] = useState([]);
  const [isAnswerLocked, setIsAnswerLocked] = useState(false);
  const [isVerseSolved, setIsVerseSolved] = useState(false);
  const [resultMessage, setResultMessage] = useState(null);
  const [particles, setParticles] = useState([]);
  const [isQuestionImageOpen, setIsQuestionImageOpen] = useState(false);
  const [isStartingGame, setIsStartingGame] = useState(false);

  // API State
  const [apiQuestions, setApiQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [sessionToken, setSessionToken] = useState(null);
  const [answersList, setAnswersList] = useState([]);
  const [answerCounts, setAnswerCounts] = useState({ correct: 0, wrong: 0 });
  const [victoryData, setVictoryData] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const livesRef = useRef(MAX_LIVES);
  const answersListRef = useRef([]);
  const roundStartedAtRef = useRef(0);
  const roundCompletionRef = useRef(false);
  const latestTokenRef = useRef(null);

  const handleCelebrationComplete = useCallback(() => {
    setScreen('complete');
  }, []);

  const containerRef = useRef(null);

  const refreshPromiseRef = useRef(null);
  const refreshEndpointRef = useRef(null);

  const doRefresh = async () => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL;
      const endpoints = ['/api/v1/student/refresh', '/api/v1/auth/refresh'];
      // Try the endpoint that worked last time first (and only), to avoid duplicate calls
      const order = refreshEndpointRef.current ? [refreshEndpointRef.current] : endpoints;

      let refreshRes = null;
      let usedEndpoint = null;
      for (const ep of order) {
        refreshRes = await fetch(`${baseUrl}${ep}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: "{}",
          credentials: 'include',
        });
        usedEndpoint = ep;
        if (refreshRes.ok) break;
      }

      if (refreshRes && refreshRes.ok) {
        const refreshData = await refreshRes.json();
        const newToken = refreshData?.data?.accessToken || refreshData?.data?.token || refreshData?.accessToken || refreshData?.token;
        if (newToken) {
          console.log("Token refreshed successfully.");
          refreshEndpointRef.current = usedEndpoint;
          setSessionToken(newToken);
          latestTokenRef.current = newToken;
          return newToken;
        }
      } else {
        // Forget cached endpoint so the next attempt can try both again
        refreshEndpointRef.current = null;
        console.error("Token refresh failed with status", refreshRes?.status);
      }
    } catch (err) {
      console.error("Error during token refresh", err);
    }
    return null;
  };

  // Concurrent callers (StrictMode double effects, parallel 401s) share one request
  const refreshAccessToken = () => {
    if (!refreshPromiseRef.current) {
      refreshPromiseRef.current = doRefresh().finally(() => {
        refreshPromiseRef.current = null;
      });
    }
    return refreshPromiseRef.current;
  };

  const apiFetch = async (url, options = {}) => {
    const currentToken = latestTokenRef.current;
    const fetchOptions = { ...options };
    if (currentToken) {
      fetchOptions.headers = { ...(fetchOptions.headers || {}), Authorization: `Bearer ${currentToken}` };
    }

    let res = await fetch(url, fetchOptions);

    if (res.status === 401) {
      console.warn("401 Unauthorized encountered. Attempting to refresh token...");
      const newToken = await refreshAccessToken();
      if (newToken) {
        fetchOptions.headers = { ...(fetchOptions.headers || {}), Authorization: `Bearer ${newToken}` };
        res = await fetch(url, fetchOptions);
      }
    }
    return res;
  };
  const animationRef = useRef(0);
  const questionAudioRef = useRef(null);
  const trainIntroAudioRef = useRef(null);
  const startSequenceActiveRef = useRef(false);
  const trainCarRefs = useRef([]);
  const resultMessageTimeoutRef = useRef(null);
  const isTouchDraggingRef = useRef(false);
  const touchPointerIdRef = useRef(null);

  const showResultMessage = (text, type) => {
    if (resultMessageTimeoutRef.current) {
      clearTimeout(resultMessageTimeoutRef.current);
    }
    setResultMessage({ text, type });
    resultMessageTimeoutRef.current = setTimeout(() => {
      setResultMessage(null);
      resultMessageTimeoutRef.current = null;
    }, 900);
  };

  useEffect(() => {
    if (isLoading) return;
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => preloadCelebrationAndResults(), { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => preloadCelebrationAndResults(), 1000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  useEffect(() => () => {
    if (resultMessageTimeoutRef.current) {
      clearTimeout(resultMessageTimeoutRef.current);
    }
    startSequenceActiveRef.current = false;
    trainIntroAudioRef.current?.pause();
    questionAudioRef.current?.pause();
  }, []);

  useEffect(() => {
    if (!isQuestionImageOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsQuestionImageOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isQuestionImageOpen]);

  const welcomeTrainPlayedRef = useRef(false);

  useEffect(() => {
    if (isLoading || screen !== 'name' || isMuted) {
      if (trainIntroAudioRef.current) {
        trainIntroAudioRef.current.pause();
        trainIntroAudioRef.current.currentTime = 0;
        trainIntroAudioRef.current = null;
      }
      return;
    }

    if (welcomeTrainPlayedRef.current) return;
    welcomeTrainPlayedRef.current = true;

    const audioObj = new Audio(trainIntroSound);
    audioObj.volume = 0.5;
    trainIntroAudioRef.current = audioObj;

    const cleanupListeners = () => {
      window.removeEventListener('click', onWelcomeInteract);
      window.removeEventListener('pointerdown', onWelcomeInteract);
    };

    const onWelcomeInteract = (event) => {
      const target = event?.target;
      if (target?.closest?.('.gws-start-btn, .gws-img-btn, button, .gws-footer')) {
        cleanupListeners();
        return;
      }
      if (trainIntroAudioRef.current === audioObj && screen === 'name') {
        audioObj.play().catch(() => {});
      }
      cleanupListeners();
    };

    const playPromise = audioObj.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        window.addEventListener('click', onWelcomeInteract, { once: true });
        window.addEventListener('pointerdown', onWelcomeInteract, { once: true });
      });
    }

    return () => {
      cleanupListeners();
      if (trainIntroAudioRef.current === audioObj) {
        audioObj.pause();
        audioObj.currentTime = 0;
        trainIntroAudioRef.current = null;
      }
    };
  }, [isLoading, screen, isMuted]);

  // Question audio
  useEffect(() => {
    if (screen !== 'game' || isMuted || isStartingGame) return;
    const roundData = apiQuestions[currentRound];
    if (!roundData?.audioUrl) return;

    if (questionAudioRef.current) {
      questionAudioRef.current.pause();
    }

    questionAudioRef.current = new Audio(roundData.audioUrl);
    questionAudioRef.current.play().catch(e => console.log(e));

    return () => {
      if (questionAudioRef.current) {
        questionAudioRef.current.pause();
      }
    };
  }, [currentRound, screen, isMuted, isStartingGame, apiQuestions]);

  useEffect(() => {
    fetchQuestions();
  }, []);

  const getTrain2Rect = () => {
    if (!containerRef.current) return null;
    const train2 = trainCarRefs.current[1];
    if (!train2) return null;

    const trainRect = train2.getBoundingClientRect();
    const containerRect = containerRef.current.getBoundingClientRect();

    return {
      left: trainRect.left - containerRect.left,
      right: trainRect.right - containerRect.left,
      top: trainRect.top - containerRect.top,
      bottom: trainRect.bottom - containerRect.top,
      width: trainRect.width,
      height: trainRect.height
    };
  };

  const getTrain2CatchOffset = (star) => {
    const train2 = trainCarRefs.current[1];
    const answerNode = document.getElementById(`falling-star-${star.id}`);
    if (!train2 || !answerNode) return { x: 0, y: 0 };

    const trainRect = train2.getBoundingClientRect();
    const answerRect = answerNode.getBoundingClientRect();

    return {
      x: (trainRect.left + trainRect.width / 2) - (answerRect.left + answerRect.width / 2),
      y: (trainRect.top + trainRect.height / 2) - (answerRect.top + answerRect.height / 2)
    };
  };

  const intersectsTrain2 = (star) => {
    const trainRect = getTrain2Rect();
    const answerNode = document.getElementById(`falling-star-${star.id}`);
    if (!trainRect || !answerNode || !containerRef.current) return false;

    const containerRect = containerRef.current.getBoundingClientRect();
    const answerRect = answerNode.getBoundingClientRect();
    const answerLeft = answerRect.left - containerRect.left;
    const answerRight = answerRect.right - containerRect.left;
    const answerTop = answerRect.top - containerRect.top;
    const answerBottom = answerRect.bottom - containerRect.top;

    return answerRight > trainRect.left && answerLeft < trainRect.right && answerBottom > trainRect.top && answerTop < trainRect.bottom;
  };

  const startNewSession = async () => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const lessonId = urlParams.get('lessonId');
      if (!lessonId) return null;

      const token = await refreshAccessToken();
      if (!token) return null;

      const baseUrl = import.meta.env.VITE_API_BASE_URL;
      const sessionRes = await apiFetch(`${baseUrl}/api/v1/student/games/9/sessions?lessonId=${lessonId}`, {
        method: 'POST'
      });
      if (sessionRes.ok) {
        const sData = await sessionRes.json();
        if (sData?.data?.id) {
          setSessionId(sData.data.id);
          return sData.data.id;
        }
      }
    } catch (e) {
      console.error("Failed to create session", e);
    }
    return null;
  };

  const fetchQuestions = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const lessonId = urlParams.get('lessonId');
      const isDemo = urlParams.get('demo') === 'true';

      if (!lessonId && !isDemo) {
        setError('Missing lessonId in URL parameters.');
        setIsLoading(false);
        return;
      }

      if (isDemo && !lessonId) {
        setApiQuestions(GAME_ROUNDS);
        setIsLoading(false);
        return;
      }

      // Initialize session token directly from the website's refresh endpoint
      const token = await refreshAccessToken();
      if (!token) {
        console.warn("Could not retrieve initial access token");
        setError('تعذر الحصول على رمز الدخول.');
        setIsLoading(false);
        return;
      }

      const baseUrl = import.meta.env.VITE_API_BASE_URL;

      // 1. Create Session
      await startNewSession();

      // 2. Fetch Questions
      const response = await apiFetch(`${baseUrl}/api/v1/student/games/9/questions?lessonId=${lessonId}`);

      if (!response.ok) throw new Error('فشل في جلب البيانات من الخادم.');
      const resData = await response.json();

      let fetched = [];
      if (resData && resData.data && Array.isArray(resData.data.questions)) {
        fetched = resData.data.questions;
      } else if (resData && resData.data && Array.isArray(resData.data.answers)) {
        fetched = resData.data.answers;
      } else if (resData && resData.data && Array.isArray(resData.data)) {
        fetched = resData.data;
      } else if (Array.isArray(resData)) {
        fetched = resData;
      }

      if (fetched.length > 0) {
        const mapped = fetched.map((q, idx) => {
          const isOptionsFormat = q.question !== undefined && q.options !== undefined;
          const isAnswerFormat = q.questionTitle !== undefined && q.choices !== undefined;
          const hasChoiceDetails = q.choiceDetails !== undefined;

          let questionText = 'بدون سؤال';
          let choicesArr = [];
          let word = 'إجابة';
          let distractors = [];

          if (isOptionsFormat) {
            questionText = q.question || 'بدون سؤال';
            choicesArr = q.options || [];
            word = q.correctAnswer || 'إجابة';
            const mappedChoices = choicesArr.map(c => typeof c === 'string' ? c : c?.text).filter(t => typeof t === 'string' && t.trim() !== '');
            distractors = mappedChoices.filter(t => t !== word);
          } else if (isAnswerFormat) {
            questionText = q.questionTitle || 'بدون سؤال';
            choicesArr = q.choices || [];
            word = q.correctAnswer || 'إجابة';
            const mappedChoices = choicesArr.map(c => typeof c === 'string' ? c : c?.text).filter(t => typeof t === 'string' && t.trim() !== '');
            distractors = mappedChoices.filter(t => t !== word);
          } else if (hasChoiceDetails) {
            const details = q.choiceDetails || {};
            questionText = details.title || 'بدون سؤال';
            choicesArr = details.choices || [];
            const correctIndex = details.correctAnswer !== undefined ? details.correctAnswer : 0;
            const mappedChoices = choicesArr.map(c => typeof c === 'string' ? c : c?.text).filter(t => typeof t === 'string' && t.trim() !== '');
            word = mappedChoices[correctIndex] || 'إجابة';
            distractors = mappedChoices.filter((_, i) => i !== correctIndex);
          }

          distractors = distractors.slice(0, 3);
          let options = [word, ...distractors].sort(() => Math.random() - 0.5);
          const optionWithImage = Array.isArray(q.options)
            ? q.options.find(option => option && typeof option === 'object' && option.imageUrl)
            : null;
          const optionWithAudio = Array.isArray(q.options)
            ? q.options.find(option => option && typeof option === 'object' && option.audioUrl)
            : null;

          return {
            id: q.id || q.questionId || idx,
            verseBefore: questionText,
            answer: word,
            options: options,
            type: 'quiz',
            surah: 'تحدي',
            audioUrl: q.audioUrl || q.audio || optionWithAudio?.audioUrl || null,
            imageUrl: q.imageUrl || q.image || optionWithImage?.imageUrl || null
          };
        });
        setApiQuestions(mapped);
      } else {
        setError('لا توجد أسئلة متاحة في هذا التقييم.');
      }
    } catch (err) {
      console.error("Error fetching questions:", err);
      setError('حدث خطأ أثناء جلب الأسئلة. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsLoading(false);
    }
  };

  const roundData = apiQuestions[currentRound] || {};
  const playQuestionAudio = () => {
    if (!roundData.audioUrl) return;
    if (questionAudioRef.current) questionAudioRef.current.pause();
    questionAudioRef.current = new Audio(roundData.audioUrl);
    questionAudioRef.current.play().catch(() => { });
  };
  const currentLevel = Math.floor(currentRound / 4) + 1;
  const correctAnswers = answerCounts.correct;
  const wrongAnswers = answerCounts.wrong;

  const handlePointerMove = (e) => {
    if (screen !== 'game' || isAnswerLocked) return;
    if (e.pointerType === 'touch' && !isTouchDraggingRef.current) return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / rect.width) * 100;
    if (e.pointerType === 'touch') {
      x = Math.max(-35, Math.min(x, 135));
    } else {
      x = Math.max(0, Math.min(x, 100));
    }
    setTrainX(x);
  };

  const handlePointerDown = (e) => {
    if (screen !== 'game' || isAnswerLocked) return;
    if (e.pointerType === 'touch') return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / rect.width) * 100;
    x = Math.max(0, Math.min(x, 100));
    setTrainX(x);
  };

  const handleTrainTouchStart = (e) => {
    if (e.pointerType !== 'touch' || screen !== 'game' || isAnswerLocked) return;
    isTouchDraggingRef.current = true;
    touchPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    handlePointerMove(e);
  };

  const handleTrainTouchEnd = (e) => {
    if (e.pointerId !== touchPointerIdRef.current) return;
    isTouchDraggingRef.current = false;
    touchPointerIdRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleLoginSubmit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    playSFX('click', isMuted);
    const isSmallTouchScreen = window.matchMedia?.('(max-width: 768px), (pointer: coarse)').matches;
    if (isSmallTouchScreen && !document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => { });
    }

    welcomeTrainPlayedRef.current = true;
    if (trainIntroAudioRef.current) {
      trainIntroAudioRef.current.pause();
      trainIntroAudioRef.current.currentTime = 0;
      trainIntroAudioRef.current = null;
    }

    setIsStartingGame(false);
    setScreen('game');
    setCurrentRound(0);
    setScore(0);
    setLives(MAX_LIVES);
    livesRef.current = MAX_LIVES;
    answersListRef.current = [];
    setAnswersList([]);
    setAnswerCounts({ correct: 0, wrong: 0 });
    startRound(0);
  };

  const startRound = (roundIdx) => {
    setIsAnswerLocked(false);
    setIsVerseSolved(false);
    setResultMessage(null);
    if (resultMessageTimeoutRef.current) {
      clearTimeout(resultMessageTimeoutRef.current);
      resultMessageTimeoutRef.current = null;
    }
    setTrainX(50);
    const startedAt = Date.now();
    roundStartedAtRef.current = startedAt;
    roundCompletionRef.current = false;

    let rData = apiQuestions[roundIdx];
    let lvl = Math.floor(roundIdx / 4) + 1;

    let items = rData.options.map((opt, idx) => {
      const laneWidth = 100 / rData.options.length;
      const minLeft = idx * laneWidth + 5;
      const maxLeft = (idx + 1) * laneWidth - 15;
      const randomLeft = minLeft + Math.random() * (maxLeft - minLeft);

      return {
        id: idx,
        text: opt,
        x: randomLeft,
        y: -10 - (idx * 22),
        speed: (lvl === 1 ? 0.15 : lvl === 2 ? 0.20 : 0.25) + Math.random() * 0.05,
        isCorrect: opt === rData.answer,
        status: 'falling',
        scale: 1
      };
    });
    setStars(items);
  };

  const handleRetry = () => {
    playSFX('click', isMuted);
    setCurrentRound(0);
    setScore(0);
    setLives(MAX_LIVES);
    livesRef.current = MAX_LIVES;
    answersListRef.current = [];
    setAnswersList([]);
    setAnswerCounts({ correct: 0, wrong: 0 });
    setVictoryData(null);
    setScreen('game');
    startRound(0);
    startNewSession();
  };

  const handleResultsBack = () => {
    playSFX('click', isMuted);
    setVictoryData(null);
    setPlayerName('');
    welcomeTrainPlayedRef.current = false;
    setScreen('name');
  };

  const handleExitSite = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = '/';
    }
  };

  // Main animation / Physics Loop
  useEffect(() => {
    if (screen !== 'game' || isAnswerLocked) return;

    const updatePhysics = () => {
      setStars(list => {
        const collided = list.find(star => star.status === 'falling' && intersectsTrain2(star));
        if (collided) {
          triggerSelection(collided);
          return list;
        }

        return list.map(star => {
          if (star.status === 'falling') {
            let nextY = star.y + star.speed;

            if (nextY > 105) {
              const laneWidth = 100 / list.length;
              const minLeft = star.id * laneWidth + 5;
              const maxLeft = (star.id + 1) * laneWidth - 15;
              const randomLeft = minLeft + Math.random() * (maxLeft - minLeft);

              return {
                ...star,
                x: randomLeft,
                y: -12 - (Math.random() * 8)
              };
            }
            return { ...star, y: nextY };
          }
          return star;
        });
      });

      animationRef.current = requestAnimationFrame(updatePhysics);
    };

    animationRef.current = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animationRef.current);
  }, [screen, isAnswerLocked, trainX, currentRound, apiQuestions]);

  const submitGameSession = async (finalAnswers = answersListRef.current) => {
    const correctCount = (finalAnswers && finalAnswers.filter(a => a.isCorrect).length) || 0;
    const wrongCount = answerCounts.wrong;
    const totalAns = correctCount + wrongCount;
    const percentage = totalAns > 0 ? Math.round((correctCount / totalAns) * 100) : 0;
    const shouldCelebrate = percentage > 50;

    setIsSubmitting(true);

    if (!sessionId || !sessionToken) {
      setIsSubmitting(false);
      // Generate some stars based on final answers (mock offline data)
      const ratio = totalAns > 0 ? correctCount / totalAns : 0;
      const offlineStars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.5 ? 1 : 0;
      setVictoryData({ score: percentage, percentage, stars: offlineStars, coins: 0 });
      setScreen(shouldCelebrate ? 'celebration' : 'complete');
      if (shouldCelebrate) {
        playSFX('win', isMuted);
      } else {
        playSFX('wrong', isMuted);
      }
      return;
    }

    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL;
      if (finalAnswers && finalAnswers.length > 0) {
        await apiFetch(`${baseUrl}/api/v1/student/games/sessions/${sessionId}/submit-answers`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(finalAnswers.map(({ questionId, selectedAnswer, timeTaken }) => ({
            questionId,
            selectedAnswer,
            timeTaken,
          })))
        });
      }

      const completeRes = await apiFetch(`${baseUrl}/api/v1/student/games/sessions/${sessionId}/complete`, {
        method: 'POST'
      });

      if (completeRes.ok) {
        const cData = await completeRes.json();
        if (cData?.data) {
          // Explicitly take coins from the first/root coins value on data, not reward.coins
          setVictoryData({
            ...cData.data,
            coins: typeof cData.data.coins === 'number' ? cData.data.coins : 0
          });
        }
      }
    } catch (e) {
      console.error("Submission error", e);
    } finally {
      setIsSubmitting(false);
      setScreen(shouldCelebrate ? 'celebration' : 'complete');
      if (shouldCelebrate) {
        playSFX('win', isMuted);
      } else {
        playSFX('wrong', isMuted);
      }
    }
  };

  const finishRound = (isCorrect, selectedAnswerText) => {
    const timeTaken = Math.max(1, Math.floor((Date.now() - roundStartedAtRef.current) / 1000));
    const currentQ = apiQuestions[currentRound];

    const newAnswer = {
      questionId: currentQ.id,
      selectedAnswer: selectedAnswerText,
      isCorrect: Boolean(isCorrect),
      timeTaken: timeTaken
    };

    let triggerSubmit = false;
    let newAnswersList = [];

    setAnswersList(prev => {
      const nextList = [...prev, newAnswer];
      newAnswersList = nextList;
      answersListRef.current = nextList;
      if (currentRound + 1 >= apiQuestions.length) {
        triggerSubmit = true;
      }
      return nextList;
    });

    setTimeout(() => {
      if (triggerSubmit) {
        submitGameSession(newAnswersList);
      } else {
        const nextIdx = currentRound + 1;
        setCurrentRound(nextIdx);
        startRound(nextIdx);
      }
    }, 700);
  };

  const triggerSelection = (star) => {
    if (!star || isAnswerLocked || roundCompletionRef.current || star.status === 'caught') return;
    roundCompletionRef.current = true;
    setIsAnswerLocked(true);
    const catchOffset = getTrain2CatchOffset(star);

    setStars(list => list.map(s => s.id === star.id ? {
      ...s,
      status: 'caught',
      catchOffset
    } : s));

    if (star.isCorrect) {
      setIsVerseSolved(true);
      setAnswerCounts((counts) => ({ ...counts, correct: counts.correct + 1 }));
      setTimeout(() => {
        playSFX('correct', isMuted);
        setScore(s => s + 1);
        createParticles(star.x, 80);

        showResultMessage('أحسنت', 'success');

        finishRound(true, star.text);
      }, 220);
    } else {
      setIsVerseSolved(false);
      setAnswerCounts((counts) => ({ ...counts, wrong: counts.wrong + 1 }));
      const nextLives = Math.max(0, livesRef.current - 1);
      livesRef.current = nextLives;
      setLives(nextLives);

      setTimeout(() => {
        playSFX('wrong', isMuted);
        setScore(s => s);
        showResultMessage('خطأ', 'wrong');

        if (nextLives <= 0) {
          setIsAnswerLocked(true);
          setTimeout(() => {
            submitGameSession(answersListRef.current);
          }, 500);
          return;
        }

        const totalOpts = apiQuestions[currentRound]?.options?.length || 4;
        const laneWidth = 100 / totalOpts;
        const minLeft = star.id * laneWidth + 5;
        const maxLeft = (star.id + 1) * laneWidth - 15;
        const randomLeft = minLeft + Math.random() * (maxLeft - minLeft);

        setStars(list => list.map(s => s.id === star.id ? {
          ...s,
          status: 'falling',
          x: randomLeft,
          y: -15 - (Math.random() * 12)
        } : s));

        setIsAnswerLocked(false);
        roundCompletionRef.current = false;
      }, 250);
    }
  };

  const createParticles = (starX, starY) => {
    let list = [];
    const colors = ['#fbbf24', '#10b981', '#60a5fa', '#f472b6', '#a78bfa', '#34d399'];
    for (let i = 0; i < 20; i++) {
      let angle = Math.random() * Math.PI * 2;
      let distance = 30 + Math.random() * 80;
      list.push({
        id: i,
        x: starX,
        y: starY,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 5 + Math.random() * 6,
        duration: 0.6 + Math.random() * 0.4
      });
    }
    setParticles(list);
    setTimeout(() => setParticles([]), 1200);
  };

  if (error || (!isLoading && apiQuestions.length === 0)) {
    return (
      <ErrorScreen
        onExit={handleExitSite}
        description={
          typeof error === 'string' && error.toLowerCase().includes('lessonid')
            ? 'لا يمكننا العثور على الدرس المطلوب. يرجى التأكد من الرابط أو العودة للرئيسية.'
            : (typeof error === 'string' ? error : 'لا يمكننا العثور على هذه الصفحة. دعنا نذهب إلى مكان مألوف.')
        }
      />
    );
  }

  if (isLoading) {
    return (
      <div className="screen" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a', color: 'white', fontSize: '24px', fontWeight: 'bold' }} dir="rtl">
        تحميل
      </div>
    );
  }

  return (
    <div id="game-container" ref={containerRef} onPointerMove={handlePointerMove} onPointerDown={handlePointerDown}>
      <div className="custom-bg" style={{ backgroundImage: `url(${bgImg})` }} />



      <div className="custom-track" style={{ backgroundImage: `url(${trackImg})` }} />

      {screen === 'name' && (
        <WelcomeScreen
          questionsCount={apiQuestions.length || Object.keys(GAME_DATA).length}
          onStart={(e) => handleLoginSubmit(e || { preventDefault: () => { } })}
          onExit={handleExitSite}
          isLoading={isLoading || isStartingGame}
          error={error}
        />
      )}

      {(screen === 'game' || screen === 'complete') && roundData && (
        <div className="screen" id="game-screen">
          <div className="verse-area">
            <div className="ayat-game-header__main" dir="ltr">
              <div className="ayat-game-header__left">
                <div className="ayat-game-header__lives" dir="rtl">
                  <span className="ayat-game-header__lives-label">القلوب</span>
                  <div className="ayat-game-header__hearts">
                    {Array.from({ length: MAX_LIVES }).map((_, idx) => (
                      <img
                        key={idx}
                        src={heartImg}
                        alt=""
                        className={idx < lives ? 'is-active' : 'is-inactive'}
                      />
                    ))}
                  </div>
                </div>
                <div className="ayat-game-header__coins" aria-label={`النقاط: ${score}`}>
                  <img src={daddcoinImg} alt="" />
                  <strong>{score}</strong>
                </div>
              </div>
              <div className="ayat-game-header__question" dir="rtl">
                <span>السؤال</span>
                <strong dir="ltr">{Math.min(currentRound + 1, apiQuestions.length)}/{apiQuestions.length}</strong>
              </div>
              <button className="ayat-game-header__exit" type="button" onClick={handleExitSite} aria-label="خروج إلى الرئيسية">
                <img src={exitButtonImg} alt="" />
              </button>
            </div>
            <div className="ayat-game-header__progress" role="progressbar" aria-valuemin={0} aria-valuemax={apiQuestions.length} aria-valuenow={currentRound + 1}>
              <span style={{ width: `${apiQuestions.length ? (Math.min(currentRound + 1, apiQuestions.length) / apiQuestions.length) * 100 : 0}%` }} />
            </div>

            <div className="verse-question-row" dir="rtl">
              {roundData.verseBefore && roundData.verseBefore !== "." && <div className="verse-text">
                {roundData.verseBefore} <span className={`verse-blank ${isVerseSolved ? 'filled' : ''}`}>{isVerseSolved ? roundData.answer : '؟'}</span>
              </div>}
              {roundData.imageUrl && (
                <button className="question-image-preview" type="button" onClick={() => setIsQuestionImageOpen(true)} aria-label="عرض صورة السؤال بحجم أكبر">
                  <img src={roundData.imageUrl} alt="صورة السؤال" />
                  <span>اضغط للتكبير</span>
                </button>
              )}
              {roundData.audioUrl && (
                <button className="question-audio-button" type="button" onClick={playQuestionAudio} aria-label="تشغيل صوت السؤال">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
                </button>
              )}
            </div>
          </div>

          {isQuestionImageOpen && roundData.imageUrl && (
            <div className="question-image-lightbox" role="dialog" aria-modal="true" aria-label="صورة السؤال" onClick={() => setIsQuestionImageOpen(false)}>
              <button className="question-image-lightbox__close" type="button" onClick={() => setIsQuestionImageOpen(false)} aria-label="إغلاق الصورة">×</button>
              <img src={roundData.imageUrl} alt="صورة السؤال بالحجم الكامل" onClick={event => event.stopPropagation()} />
            </div>
          )}

          <div className="options-area">
            {stars.map(star => {
              if (star.status === 'disabled') return null;
              const isCaught = star.status === 'caught';
              return (
                <div
                  key={star.id}
                  id={`falling-star-${star.id}`}
                  className={`falling-star ${star.status === 'correct' ? 'correct' : ''} ${star.status === 'wrong' ? 'wrong' : ''} ${isCaught ? 'caught' : ''}`}
                  style={{
                    left: `${star.x}%`,
                    top: `${star.y}%`,
                    transform: `scale(${star.scale || 1})`,
                    '--catch-x': `${star.catchOffset?.x || 0}px`,
                    '--catch-y': `${star.catchOffset?.y || 0}px`,
                    backgroundImage: `url(${boxImg})`,
                    pointerEvents: isCaught ? 'none' : 'auto'
                  }}
                  onClick={() => triggerSelection(star)}
                >
                  <svg className="star-shape" viewBox="0 0 24 24">
                    <path d="M12 .587l3.668 7.431 8.2 1.192-5.934 5.787 1.4 8.168L12 18.896l-7.334 3.857 1.4-8.168L.132 9.21l8.2-1.192z" />
                  </svg>
                  <span className="star-text">{star.text}</span>
                </div>
              );
            })}
          </div>

          {particles.map(p => (
            <div
              key={p.id}
              className="particle"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                background: p.color,
                boxShadow: `0 0 ${p.size}px ${p.color}`,
                transform: `translate(${p.dx}px, ${p.dy}px)`,
                opacity: 0,
                transition: `all ${p.duration}s ease-out`
              }}
            />
          ))}

          <div className="train-area">
            <div
              id="train-hitbox"
              className="train-container"
              style={{ left: `${trainX}%`, transform: 'translateX(-50%)', display: 'flex', gap: '0' }}
              onPointerDown={handleTrainTouchStart}
              onPointerUp={handleTrainTouchEnd}
              onPointerCancel={handleTrainTouchEnd}
              onLostPointerCapture={handleTrainTouchEnd}
            >
              <div className="train-composite" aria-label="train">
                <img
                  ref={(el) => { trainCarRefs.current[0] = el; }}
                  src={train1Img}
                  alt="train part 1"
                  className="train-part train-part-1"
                />
                <img
                  ref={(el) => { trainCarRefs.current[1] = el; }}
                  src={train2Img}
                  alt="train part 2"
                  className="train-part train-part-2"
                />
                <img
                  ref={(el) => { trainCarRefs.current[2] = el; }}
                  src={train3Img}
                  alt="train part 3"
                  className="train-part train-part-3"
                />
              </div>
            </div>
          </div>

          {resultMessage && (
            <div className={`result-message ${resultMessage.type}`} role="status" aria-live="polite">
              <svg className="answer-feedback__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {resultMessage.type === 'success' ? <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></> : <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></>}
              </svg><span>{resultMessage.text}</span>
            </div>
          )}
        </div>
      )}

      {isSubmitting && (
        <div className="submitting-overlay" aria-busy="true">
          <div className="submitting-spinner" />
        </div>
      )}

      {screen === 'complete' && (
        <ResultsPanel
          score={victoryData?.score ?? score}
          totalScore={100}
          correctAnswers={correctAnswers}
          wrongAnswers={wrongAnswers}
          totalAnswers={correctAnswers + wrongAnswers}
          coins={victoryData?.coins ?? 0}
          totalQuestions={apiQuestions.length}
          onRetry={handleRetry}
          onBack={handleExitSite}
        />
      )}

      <Celebration
        isVisible={screen === 'celebration'}
        muted={isMuted}
        onComplete={handleCelebrationComplete}
      />
    </div>
  );
}
