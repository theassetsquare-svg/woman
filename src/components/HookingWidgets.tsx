import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Venue } from '../data/venues';
import { getMainLink, getVenueLabel, getVenuesByRegion, venues } from '../data/venues';
import { venuePath } from '../utils/slug';

const MAIN = getMainLink();

/**
 * 스크롤 진행률 바 — 상단 고정
 */
export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handler = () => {
      const scrolled = window.scrollY;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) setProgress(Math.min(100, (scrolled / total) * 100));
    };
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] h-[3px] bg-black/5">
      <div
        className="h-full transition-[width] duration-150"
        style={{ width: `${progress}%`, background: 'linear-gradient(90deg, #7C3AED, #A855F7, #C084FC)' }}
      />
    </div>
  );
}

/**
 * 상세페이지 중간 끊기 — 메인 유입
 */
export function MidBreakHook() {
  return (
    <a
      href={MAIN}
      target="_blank"
      rel="noopener noreferrer"
      className="main-hook-banner block my-8"
    >
      <p className="font-black text-base mb-1">동네와 시각으로 전국 가게 찾기</p>
      <p className="text-sm opacity-80">놀쿨에서 보기 →</p>
    </a>
  );
}

/**
 * 비슷한 업소 추천 → 메인 연결
 */
export function SimilarHook() {
  return (
    <a
      href={MAIN}
      target="_blank"
      rel="noopener noreferrer"
      className="main-hook-banner block my-6"
    >
      <p className="font-black text-base mb-1">같은 동네 다른 가게도 볼까요</p>
      <p className="text-sm opacity-80">놀쿨에서 주소와 여는 시각 보기 →</p>
    </a>
  );
}

/**
 * 103개 전체 비교
 */
export function FullCompareHook() {
  return (
    <a
      href={MAIN}
      target="_blank"
      rel="noopener noreferrer"
      className="main-hook-banner block my-6"
    >
      <p className="font-black text-base mb-1">주소와 여는 시각을 한 번에</p>
      <p className="text-sm opacity-80">놀쿨에서 전국 가게 보기 →</p>
    </a>
  );
}

/**
 * 공유 → 메인 링크
 */
export function ShareButton({ venueName }: { venueName: string }) {
  const handleShare = async () => {
    const shareUrl = `${MAIN}?ref=share`;
    const shareText = `${venueName} 정보를 확인해 보세요`;

    if (navigator.share) {
      try {
        await navigator.share({ title: venueName, text: shareText, url: shareUrl });
      } catch {
        // user cancelled
      }
    } else {
      await navigator.clipboard.writeText(shareUrl);
      alert('링크가 복사되었습니다!');
    }
  };

  return (
    <button
      onClick={handleShare}
      className="btn-outline text-sm px-4 py-2"
    >
      친구에게 공유
    </button>
  );
}

/**
 * 오늘의 추천 — 메인에만
 */
export function TodayRecommendHook() {
  return (
    <a
      href={MAIN}
      target="_blank"
      rel="noopener noreferrer"
      className="main-hook-banner block my-6"
    >
      <p className="font-black text-base mb-1">오늘은 어느 동네로 갈까요</p>
      <p className="text-sm opacity-80">놀쿨에서 동네별로 고르기 →</p>
    </a>
  );
}

/**
 * 자이가르닉 — "N/총 탐색 진행률" (실데이터: 업소 순번)
 */
export function ExploreProgress({ current, total }: { current: number; total: number }) {
  const pct = Math.round((current / total) * 100);
  return (
    <div className="explore-progress">
      <p className="text-xs font-bold text-[#111111]">
        전체 {total}곳 가운데 {current}번째 가게
      </p>
      <div className="explore-progress-bar">
        <div className="explore-progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/**
 * 오토플레이 — 글 읽고 후 다음 업소로 자동 이동 안내
 */
// 자동 이동/카운트다운 없음 — 사용자가 직접 클릭하는 다음 추천 카드(다크패턴 제거).
export function AutoplayNext({ venue }: { venue: Venue }) {
  return (
    <div className="autoplay-next">
      <p className="text-sm font-bold text-[#111111] mb-2">다음에 볼 가게</p>
      <Link
        to={venuePath(venue)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent font-bold text-sm hover:text-accent-hover min-h-[44px] inline-flex items-center"
      >
        {getVenueLabel(venue)} 보러 가기 →
      </Link>
    </div>
  );
}

/**
 * 무한 스크롤 관련 업소 — 끝없는 추천
 */
export function InfiniteRelated({ venue }: { venue: Venue }) {
  const [items, setItems] = useState<Venue[]>([]);
  const [page, setPage] = useState(0);
  const CHUNK = 4;

  useEffect(() => {
    const pool = venues.filter((v) => v.id !== venue.id);
    let s = venue.id.length + page * 7;
    const shuffled = [...pool].sort(() => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; });
    setItems((prev) => [...prev, ...shuffled.slice(0, CHUNK)]);
  }, [page, venue.id]);

  return (
    <section className="mb-8">
      <h2 className="text-lg mb-4">다른 동네 가게도 보기</h2>
      <div className="venue-grid">
        {items.map((v, i) => (
          <Link
            key={`${v.id}-${i}`}
            to={venuePath(v)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 bg-white border-2 border-rosegold rounded-xl hover:border-accent transition-colors"
          >
            <img
              src={`/og/${v.id === 'daejeon-won-night' ? 'daejeon-won-night-v2' : v.id}.jpg`}
              alt={getVenueLabel(v)}
              width={56}
              height={56}
              loading="lazy"
              className="w-14 h-14 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#111111] truncate">{getVenueLabel(v)}</p>
              <p className="text-xs text-[#555555]">{v.area}</p>
            </div>
          </Link>
        ))}
      </div>
      <button
        onClick={() => setPage((p) => p + 1)}
        className="w-full mt-4 p-3 text-sm font-bold text-accent bg-surface-warm border-2 border-rosegold rounded-xl hover:border-accent transition-colors min-h-[48px]"
      >
        더 많은 업소 보기
      </button>
    </section>
  );
}

/**
 * Pull-to-Refresh 제스처
 */
export function PullToRefresh({ onRefresh }: { onRefresh: () => void }) {
  const [pulling, setPulling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(0);

  useEffect(() => {
    let active = false;

    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY === 0) {
        startY.current = e.touches[0].clientY;
        active = true;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!active) return;
      const diff = e.touches[0].clientY - startY.current;
      if (diff > 60) setPulling(true);
    };
    const onTouchEnd = () => {
      if (pulling && !refreshing) {
        setRefreshing(true);
        setPulling(false);
        onRefresh();
        setTimeout(() => setRefreshing(false), 1200);
      } else {
        setPulling(false);
      }
      active = false;
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd);
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, [pulling, refreshing, onRefresh]);

  if (!pulling && !refreshing) return null;

  return (
    <div className="fixed top-12 left-0 right-0 z-[70] flex justify-center">
      <div className="bg-white border-2 border-rosegold rounded-full px-4 py-2 shadow-lg animate-fade-in">
        <p className="text-xs font-bold text-accent">
          {refreshing ? '새로고침 중...' : '놓으면 새로고침'}
        </p>
      </div>
    </div>
  );
}

/**
 * Haptic feedback 유틸
 */
export function haptic(style: 'light' | 'medium' | 'heavy' = 'light') {
  if (!navigator.vibrate) return;
  const ms = style === 'heavy' ? 30 : style === 'medium' ? 15 : 8;
  navigator.vibrate(ms);
}

/** 「PM 7:00 ~ AM 5:00」 → 여는 시각(오후 기준 시). 시각이 확인되지 않은 곳은 null */
export function openHour(hours: string): number | null {
  const m = hours.match(/^(AM|PM) (\d+):(\d+)/);
  if (!m) return null;
  const h = (Number(m[2]) % 12) + (m[1] === 'PM' ? 12 : 24);
  return h + Number(m[3]) / 60;
}

/** 화면에 보일 시각 — 확인되지 않은 곳은 그렇다고 적는다 */
export function hoursLabel(hours: string): string {
  if (openHour(hours) === null) return '전화로 확인';
  return hours.replace(/PM (\d+)/g, (_, h) => `${Number(h) >= 9 && Number(h) < 12 ? '밤' : '저녁'} ${h}`).replace(/AM (\d+)/g, '새벽 $1').replace(/(\d+):00/g, '$1시').replace(/(\d+):(\d+)/g, '$1시 $2분');
}

/** 두 가게 견주기 — 주소 · 시각만. 가까운 시각에 여는 같은 업종을 고른다 */
export function ComparisonTable({ venue }: { venue: Venue }) {
  const other = getVenuesByRegion(venue.region).find((v) => v.id !== venue.id && v.category === venue.category)
    || venues.find((v) => v.category === venue.category && v.id !== venue.id && v.region !== venue.region);
  if (!other) return null;
  const rows = [
    { label: '동네', a: venue.area, b: other.area },
    { label: '여는 시각', a: hoursLabel(venue.hours), b: hoursLabel(other.hours) },
    { label: '주소', a: venue.address, b: other.address },
  ];
  return (
    <section className="my-8">
      <h3 className="text-base font-black text-[#111111] mb-4">두 곳을 나란히 보면</h3>
      <div className="rounded-2xl border border-rosegold overflow-hidden">
        <div className="grid grid-cols-2 bg-surface-warm">
          <p className="p-3 text-center text-base font-black text-accent">{getVenueLabel(venue)}</p>
          <p className="p-3 text-center text-base font-black">
            <Link to={venuePath(other)} target="_blank" rel="noopener noreferrer" className="text-[#333] hover:text-accent min-h-[44px] inline-flex items-center">
              {getVenueLabel(other)}
            </Link>
          </p>
        </div>
        {rows.map((row, i) => (
          <div key={row.label} className={i % 2 ? 'bg-surface-warm/30' : ''}>
            <p className="pt-2.5 text-center text-sm font-bold text-[#64748B]">{row.label}</p>
            <div className="grid grid-cols-2 text-base">
              <p className="pb-2.5 px-3 text-center text-[#1e293b]">{row.a}</p>
              <p className="pb-2.5 px-3 text-center text-[#1e293b]">{row.b}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 찾아가는 길 — 확인된 주소와 역만 적는다 */
export function SimpleMap({ venue }: { venue: Venue }) {
  const station = venue.tags.find((t) => t.endsWith('역'));
  const known = /\d/.test(venue.address);
  return (
    <section className="my-8">
      <h3 className="text-base font-black text-[#111111] mb-4">찾아가는 길</h3>
      <div className="p-4 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]">
        <p className="text-base font-bold text-[#111]">{known ? venue.address : station ? `${station} 가까이` : '주소는 확인하는 중입니다'}</p>
        <p className="text-base text-[#475569] leading-relaxed mt-2">
          {known
            ? `지도 앱에 위 주소를 그대로 넣으면 건물을 찾기 쉽습니다.${station ? ` 가까운 역은 ${station}입니다.` : ''} 층과 문 위치는 출발하기 전에 전화로 물어보세요.`
            : '번지와 층은 가는 날 전화로 물어보세요. 일행에게는 만날 역 출구를 먼저 정해 보내는 편이 빠릅니다.'}
        </p>
      </div>
    </section>
  );
}

/** 읽는 시간 — 실제 글자 수로 센다(1분에 500자) */
export function ReadTime({ venue, chars }: { venue: Venue; chars: number }) {
  return (
    <p className="mb-4 px-3 py-2 bg-surface-warm rounded-xl border border-rosegold/30 text-sm font-bold text-[#475569]">
      {getVenueLabel(venue)} 안내 · 다 읽는 데 {Math.max(1, Math.round(chars / 500))}분쯤
    </p>
  );
}

/** 가기 전에 눌러 보는 확인 목록 — 누른 것은 이 휴대전화에만 남는다 */
export function ReadyCheck({ venue }: { venue: Venue }) {
  const items = [
    openHour(venue.hours) === null ? '오늘 여는지, 몇 시까지인지 전화로 물었다' : '오늘도 같은 시각에 여는지 전화로 물었다',
    '몇 명이 몇 시에 가는지 말했다',
    '무엇이 얼마인지 들었다',
    '신분증을 챙겼다',
    '돌아올 차편을 정했다',
  ];
  const [done, setDone] = useState<number[]>([]);
  const flip = (i: number) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  return (
    <section className="my-8 p-5 bg-surface-warm border-2 border-rosegold rounded-2xl">
      <h3 className="text-base font-black text-[#111111] mb-3">나서기 전에 눌러 보세요</h3>
      <div className="space-y-2">
        {items.map((t, i) => (
          <button
            key={t}
            onClick={() => flip(i)}
            aria-pressed={done.includes(i)}
            className={`w-full text-left min-h-[48px] px-4 py-2.5 rounded-xl border-2 text-base font-semibold ${done.includes(i) ? 'bg-accent text-white border-accent' : 'bg-white text-[#1e293b] border-rosegold'}`}
          >
            {done.includes(i) ? '✓ ' : ''}{t}
          </button>
        ))}
      </div>
      <p className="mt-3 text-base text-[#475569]">{done.length === items.length ? '다 챙겼습니다. 즐거운 밤 보내세요.' : `${items.length - done.length}가지 남았습니다.`}</p>
    </section>
  );
}
