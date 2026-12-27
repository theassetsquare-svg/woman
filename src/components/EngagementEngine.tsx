import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { venues, getVenueLabel } from '../data/venues';
import { venuePath } from '../utils/slug';

// ========== 로컬스토리지 유틸 ==========
function getLS(key: string, fallback: unknown = null) {
  try { const v = localStorage.getItem(`bamkey_${key}`); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function setLS(key: string, value: unknown) {
  try { localStorage.setItem(`bamkey_${key}`, JSON.stringify(value)); } catch { /* quota */ }
}

// ========== 날짜 시드 (매일 다른 콘텐츠) ==========
function daySeed(): number {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807 + 0) % 2147483647; return s / 2147483647; };
}

// ========== [1] 가변보상 — 매일 다른 추천 ==========
export function DailyReward() {
  const rng = seededRandom(daySeed());
  const idx = Math.floor(rng() * venues.length);
  const venue = venues[idx];
  const fortunes = [
    '오늘은 안 가 본 동네를 골라 보세요',
    '막차 시각을 먼저 보고 나서면 마음이 편합니다',
    '저녁을 든든히 먹고 가면 밤이 길어집니다',
    '일행에게 만날 역 출구부터 보내 보세요',
    '일찍 가서 일찍 나오는 밤도 좋습니다',
    '전화 한 통이면 헛걸음을 막습니다',
    '신분증은 지금 가방에 넣어 두세요',
  ];
  const fortune = fortunes[Math.floor(rng() * fortunes.length)];

  return (
    <div className="engagement-card">
      <p className="text-xs text-accent font-bold mb-1">오늘의 한 줄</p>
      <p className="text-sm text-[#333333] mb-3 leading-relaxed">{fortune}</p>
      <Link
        to={venuePath(venue)}
        target="_blank"
        rel="noopener noreferrer"
        className="block p-3 bg-surface-warm rounded-xl border border-rosegold hover:border-accent transition-colors"
      >
        <p className="text-xs text-accent font-bold mb-0.5">오늘 펼쳐 볼 가게</p>
        <p className="text-sm font-black text-[#111111]">{getVenueLabel(venue)}</p>
        <p className="text-xs text-[#555555] mt-0.5">{venue.area}</p>
      </Link>
    </div>
  );
}

// ========== [2] 스트릭 — 연속 방문 보상 ==========
export function StreakTracker() {
  const [streak, setStreak] = useState(0);
  const [todayVisited, setTodayVisited] = useState(false);

  useEffect(() => {
    const today = new Date().toDateString();
    const lastVisit = getLS('lastVisit', '') as string;
    const currentStreak = getLS('streak', 0) as number;

    if (lastVisit === today) {
      setStreak(currentStreak);
      setTodayVisited(true);
    } else {
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      const newStreak = lastVisit === yesterday ? currentStreak + 1 : 1;
      setStreak(newStreak);
      setLS('streak', newStreak);
      setLS('lastVisit', today);
      setTodayVisited(false);
    }
  }, []);

  const level = streak >= 30 ? '레전드 👑' : streak >= 14 ? 'VIP 💎' : streak >= 7 ? '파티피플 🎉' : streak >= 3 ? '클러버 🌙' : '뉴비 🌱';

  return (
    <div className="engagement-card">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-accent font-bold">이어서 온 날</p>
        <span className="text-xs font-bold text-[#111111]">{level}</span>
      </div>
      <div className="flex gap-1 mb-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
              i < streak % 7
                ? 'bg-accent text-white'
                : i === streak % 7 && todayVisited
                ? 'bg-accent text-white'
                : 'bg-surface-warm text-[#555555] border border-rosegold'
            }`}
          >
            {i < streak % 7 || (i === streak % 7 && todayVisited) ? '✓' : i + 1}
          </div>
        ))}
      </div>
      <p className="text-xs text-[#555555]">
        {streak}일 연속 방문 중 {streak >= 7 ? '— 자주 오시네요' : streak >= 3 ? '— 반갑습니다' : '— 처음 오셨네요'}
      </p>
    </div>
  );
}

// ========== [3] 탐험 진행률 (자이가르닉) ==========
export function ExplorationProgress() {
  // 마운트 시 1회만 읽으므로 지연 초기화 — 불필요한 추가 렌더 제거
  const [visited] = useState<string[]>(() => getLS('visitedVenues', []) as string[]);

  const pct = Math.round((visited.length / venues.length) * 100);
  const nextMilestone = [10, 25, 50, 75, 100].find(m => pct < m) || 100;

  return (
    <div className="engagement-card">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-accent font-bold">둘러본 가게</p>
        <span className="text-xs font-black text-[#111111]">{visited.length}/{venues.length}</span>
      </div>
      <div className="h-2 bg-rosegold/30 rounded-full overflow-hidden mb-2">
        <div className="h-full bg-gradient-to-r from-accent to-pink rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-[#555555]">
        {pct < 10 ? '이제 시작입니다. 옆 동네도 눌러 보세요.' :
         pct < 25 ? `다음 목표: ${nextMilestone}% — ${nextMilestone - pct}% 남았어요!` :
         pct < 50 ? '절반 가까이 봤습니다.' :
         pct < 75 ? '절반을 넘겼습니다.' :
         '거의 다 봤습니다.'}
      </p>
    </div>
  );
}

// ========== [4] 탐험 기록 트래커 (상세 방문 시 호출) ==========
export function useTrackVisit(venueId: string) {
  useEffect(() => {
    if (!venueId) return;
    const visited = getLS('visitedVenues', []) as string[];
    if (!visited.includes(venueId)) {
      const updated = [...visited, venueId];
      setLS('visitedVenues', updated);
    }
    // 포인트 적립
    const points = (getLS('points', 0) as number) + 5;
    setLS('points', points);
  }, [venueId]);
}

// ========== [5] 포인트 + 레벨 시스템 (도파민) ==========
export function PointsBadge() {
  const [points, setPoints] = useState(() => getLS('points', 0) as number);

  useEffect(() => {
    // 방문할 때마다 업데이트(폴링)
    const interval = setInterval(() => {
      setPoints(getLS('points', 0) as number);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const level = points >= 1000 ? '레전드' : points >= 500 ? 'VIP' : points >= 200 ? '파티피플' : points >= 50 ? '클러버' : '뉴비';
  const emoji = points >= 1000 ? '👑' : points >= 500 ? '💎' : points >= 200 ? '🎉' : points >= 50 ? '🌙' : '🌱';

  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-accent bg-surface-warm px-2 py-0.5 rounded-full">
      {emoji} {level} · {points}P
    </span>
  );
}

// ========== [6] 일일 미션 ==========
export function DailyMission() {
  const [missions, setMissions] = useState<{ text: string; done: boolean }[]>([]);

  useEffect(() => {
    const today = new Date().toDateString();
    const savedDate = getLS('missionDate', '') as string;
    const visited = getLS('visitedVenues', []) as string[];

    if (savedDate !== today) {
      const rng = seededRandom(daySeed());
      const regionIdx = Math.floor(rng() * 10);
      const regionNames = ['강남', '부산', '홍대', '이태원', '압구정', '수원', '대전', '대구', '광주', '인천'];
      const region = regionNames[regionIdx % regionNames.length];

      setMissions([
        { text: `${region} 지역 가게 3곳 둘러보기`, done: false },
        { text: '퀴즈 한 번 도전하기', done: false },
        { text: '오늘의 한 줄 읽기', done: true },
      ]);
      setLS('missionDate', today);
    } else {
      setMissions([
        { text: '가게 3곳 둘러보기', done: visited.length >= 3 },
        { text: '퀴즈 도전하기', done: (getLS('quizDone', false) as boolean) },
        { text: '오늘의 한 줄 읽기', done: true },
      ]);
    }
  }, []);

  const completed = missions.filter(m => m.done).length;

  return (
    <div className="engagement-card">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-accent font-bold">오늘의 미션</p>
        <span className="text-xs font-bold text-[#111111]">{completed}/{missions.length}</span>
      </div>
      <div className="space-y-2">
        {missions.map((m, i) => (
          <div key={i} className={`flex items-center gap-2.5 text-sm ${m.done ? 'text-[#555555] line-through' : 'text-[#111111] font-semibold'}`}>
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0 ${
              m.done ? 'bg-accent text-white' : 'bg-surface-warm border border-rosegold text-[#555555]'
            }`}>
              {m.done ? '✓' : i + 1}
            </span>
            <span>{m.text}</span>
          </div>
        ))}
      </div>
      {completed === missions.length && (
        <p className="text-xs text-accent font-bold mt-2">오늘 할 일을 다 했습니다</p>
      )}
    </div>
  );
}

// ========== [7] 끝없는 추천 피드 (틱톡식 무한 스크롤) ==========
export function EndlessFeed() {
  const [items, setItems] = useState<typeof venues>([]);
  const [page, setPage] = useState(0);
  const CHUNK = 5;

  useEffect(() => {
    const rng = seededRandom(daySeed() + page);
    const shuffled = [...venues].sort(() => rng() - 0.5);
    setItems(prev => [...prev, ...shuffled.slice(0, CHUNK)]);
  }, [page]);

  const loadMore = useCallback(() => setPage(p => p + 1), []);

  return (
    <div>
      <h3 className="text-base font-extrabold text-[#111111] mb-3">더 둘러보기</h3>
      <div className="space-y-3">
        {items.map((v, i) => (
          <Link
            key={`${v.id}-${i}`}
            to={venuePath(v)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 bg-white border-2 border-rosegold rounded-xl hover:border-accent transition-colors"
          >
            <div className="w-12 h-12 rounded-lg bg-surface-warm flex items-center justify-center text-lg shrink-0">
              {v.category === 'club' ? '🎵' : v.category === 'night' ? '🌙' : v.category === 'lounge' ? '🍷' : v.category === 'room' ? '🚪' : v.category === 'yojeong' ? '🏮' : '💜'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#111111] truncate">{getVenueLabel(v)}</p>
              <p className="text-xs text-[#555555]">{v.area}</p>
            </div>
            <span className="text-accent text-xs font-bold shrink-0">→</span>
          </Link>
        ))}
      </div>
      <button
        onClick={loadMore}
        className="w-full mt-4 p-3 text-sm font-bold text-accent bg-surface-warm border-2 border-rosegold rounded-xl hover:border-accent transition-colors min-h-[48px]"
      >
        더 보기 (+{CHUNK}곳)
      </button>
    </div>
  );
}

// ========== [8] 스크롤 깊이 보상 ==========
export function ScrollReward() {
  const [depth, setDepth] = useState(0);
  const [rewarded, setRewarded] = useState<number[]>([]);

  useEffect(() => {
    const handler = () => {
      const scrolled = window.scrollY;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) setDepth(Math.round((scrolled / total) * 100));
    };
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => {
    const milestones = [25, 50, 75, 100];
    milestones.forEach(m => {
      if (depth >= m && !rewarded.includes(m)) {
        setRewarded(prev => [...prev, m]);
        const points = (getLS('points', 0) as number) + 2;
        setLS('points', points);
      }
    });
  }, [depth, rewarded]);

  if (depth < 20) return null;

  return (
    <div className="fixed top-14 left-0 right-0 z-40 max-w-[480px] mx-auto px-4">
      <div className="h-1 bg-rosegold/20 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-accent to-pink rounded-full transition-all duration-300"
          style={{ width: `${depth}%` }}
        />
      </div>
    </div>
  );
}

// ========== 메인 사이드바 위젯 (홈페이지 전용) ==========
export function EngagementSidebar() {
  return (
    <div className="space-y-4">
      <StreakTracker />
      <DailyMission />
      <DailyReward />
      <ExplorationProgress />
    </div>
  );
}

// ========== 글로벌 오버레이 (Layout에 포함) ==========
// 2026-12-27 — 글을 가리며 따라다니던 두 칸(머문 시간 축하 · 다음 가게 카운트다운)은 읽기를 막아 없앰. 진행 막대만 둔다.
export function EngagementOverlay() {
  return <ScrollReward />;
}
