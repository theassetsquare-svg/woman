import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { regions, venues, getRegionCount, getVenuesByRegion, getContactVenues, getVenueLabel, getVenueById } from '../data/venues';
import { useOgMeta } from '../hooks/useOgMeta';
import { venuePath } from '../utils/slug';
import VenueCard from '../components/VenueCard';
import SearchBox from '../components/SearchBox';
import { hoursLabel, openHour, TodayRecommendHook, FullCompareHook, PullToRefresh } from '../components/HookingWidgets';
import { EngagementSidebar, EndlessFeed } from '../components/EngagementEngine';

export default function HomePage() {
  const activeRegions = regions.filter((r) => getRegionCount(r.id) > 0);
  const contactVenues = getContactVenues();
  const premiumVenues = [getVenueById('ilsan-myeongwolgwan'), getVenueById('ilsan-room')].filter(Boolean);

  const earlyVenues = venues.filter((v) => openHour(v.hours) !== null).sort((a, b) => openHour(a.hours)! - openHour(b.hours)!).slice(0, 6);

  useOgMeta({
    title: '놀쿨 — 몇 시에 만날까? 시간으로 고르는 전국의 밤',
    description: '초저녁에 여는 곳과 새벽까지 여는 곳, 금·토에만 여는 곳을 동네별로 나눠 놓았습니다. 막차 전에 나올지 첫차를 탈지부터 정하면 고르기 쉽습니다.',
    image: '',
    url: '',
    isHome: true,
  });

  const handleRefresh = useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <div>
      {/* Pull to Refresh */}
      <PullToRefresh onRefresh={handleRefresh} />

      {/* Hero */}
      <section className="hero-section">
        <div className="relative px-4 py-12 text-center">
          <p className="text-accent text-xs font-bold tracking-[0.2em] uppercase mb-3 animate-fade-in">
            나이트 · 클럽 · 라운지 · 룸 · 요정 · 호빠
          </p>
          <h1 className="text-3xl font-extrabold text-[#111111] leading-tight mb-3 animate-fade-in-up">
            <span className="logo-text text-4xl">놀쿨</span><br />
            전국 밤 나들이 <span className="text-accent">{venues.length}곳</span>
          </h1>
          <p className="text-sm text-[#333333] mb-6 leading-relaxed">
            주소와 여는 시각을 동네별로 모았습니다
          </p>
          <div className="mb-6">
            <SearchBox />
          </div>
          {/* 바로 찾기 — 자료에 있는 것만 */}
          <div className="flex flex-wrap justify-center gap-2 mb-4">
            {['일산 룸', '일산 요정', '강남 클럽', '압구정 클럽', '강남 호빠', '부산 나이트', '수원 나이트', '홍대 클럽', '이태원 클럽'].map((tag) => (
              <Link
                key={tag}
                to="/venues"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#333333] bg-white border border-rosegold px-3 py-1.5 rounded-full hover:bg-surface-warm hover:text-accent transition-colors min-h-[44px] inline-flex items-center"
              >
                #{tag}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ★ PREMIUM — 일산명월관요정 + 일산룸 ★ */}
      <section className="px-4 pt-6 pb-4">
        <div className="premium-section p-1 rounded-2xl">
          <div className="flex items-center gap-2 px-4 pt-4 mb-3">
            <span className="text-xs font-black text-[#B8860B] bg-[#FFF8DC] px-2.5 py-1 rounded-full border border-[#DAA520]">PREMIUM</span>
            <span className="text-xs font-semibold text-[#333333]">광고문의 카톡 besta12</span>
          </div>
          <div className="grid grid-cols-2 gap-3 px-3 pb-4">
            {premiumVenues.map((v) => v && (
              <Link
                key={v.id}
                to={venuePath(v)}
                target="_blank"
                rel="noopener noreferrer"
                className="premium-card block p-4 rounded-xl text-center"
              >
                <p className="text-lg font-black text-[#111111] mb-1 leading-tight">{getVenueLabel(v)}</p>
                <p className="text-xs text-[#555555] mb-3">{v.area}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 담당 연락처 */}
      <section className="px-4 py-4">
        <div className="hooking-warm p-5">
          <p className="text-accent text-xs font-bold tracking-[0.15em] uppercase mb-2">전화로 바로 물어볼 수 있는 곳</p>
          <h2 className="text-lg font-extrabold text-[#111111] mb-4 leading-tight">
            담당 연락처가 있는 곳 <span className="text-accent">{contactVenues.length}곳</span>
          </h2>
          <div className="space-y-2.5">
            {contactVenues.map((v) => (
              <div key={v.id} className="hooking-item">
                <div className="shrink-0 flex flex-col items-center gap-0.5">
                  <span className="text-accent font-black text-sm">{v.contact}</span>
                  <span className="text-xs text-[#555555]">실장</span>
                </div>
                <div className="min-w-[8rem] flex-1">
                  <Link
                    to={venuePath(v)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#111111] font-bold text-sm hover:text-accent transition-colors flex items-center min-h-[44px] -my-3"
                  >
                    <span className="truncate">{getVenueLabel(v)}</span>
                  </Link>
                  <p className="text-[#475569] text-xs mt-0.5">{v.area} · {hoursLabel(v.hours)}</p>
                </div>
                <a
                  href={`tel:${v.phone.replace(/-/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 text-xs font-bold text-white bg-accent px-3 py-1.5 rounded-lg hover:bg-accent-hover transition-colors min-h-[44px] inline-flex items-center"
                >
                  {v.phone}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* [A] 한 곳 뽑기 */}
      <section className="px-4 py-6">
        <RouletteWidget />
      </section>

      {/* 저녁 일찍 여는 곳 — 확인된 시각만 */}
      <section className="px-4 py-4">
        <h2 className="text-lg font-extrabold text-[#111111] mb-3">저녁 일찍 여는 곳</h2>
        <div className="space-y-2">
          {earlyVenues.map((v) => (
            <Link key={v.id} to={venuePath(v)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 p-3 min-h-[48px] bg-surface-warm rounded-xl border border-rosegold hover:border-accent transition-colors">
              <span className="text-base font-bold text-[#111111]">{getVenueLabel(v)}</span>
              <span className="text-sm text-[#475569] shrink-0">{hoursLabel(v.hours)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* [D] 첫 방문 가이드 */}
      <section className="px-4 py-4">
        <div className="space-y-3">
          {[
            { title: '나서기 전에 확인할 것', desc: '오늘 여는지, 옷차림에 정해 둔 것이 있는지, 자리를 미리 잡아야 하는지. 전화로 이 셋을 물어보면 문 앞에서 당황하지 않습니다.' },
            { title: '몇 시에 가면 좋을까', desc: '저녁 일찍 여는 나이트는 밥을 먹고 바로 옮기기 좋고, 클럽은 밤이 깊어야 붐빕니다. 닫는 시각에서 거꾸로 세면 갈 시각이 나옵니다.' },
            { title: '혼자 가도 괜찮을까?', desc: '혼자 받는지는 가게마다 다릅니다. 전화로 「혼자인데 괜찮나요」 한마디면 됩니다. 자리는 벽을 등진 쪽이 편합니다.' },
          ].map((item) => (
            <div key={item.title} className="tip-card">
              <h3 className="text-base font-extrabold text-[#111111] mb-1.5">{item.title}</h3>
              <p className="text-[#475569] text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 동네별로 고르기 → 놀쿨 */}
      <section className="px-4 py-2">
        <TodayRecommendHook />
      </section>

      {/* [E] 지금 갈 수 있는 곳 */}
      <section className="px-4 py-4">
        <PopularTimeWidget />
      </section>

      {/* Region Cards */}
      <section id="regions" className="px-4 py-6">
        <div className="section-header">
          <h2 className="text-[#111111] mb-2">동네별로 보기</h2>
          <p className="text-[#475569] text-sm mt-4">모이는 역에서 가까운 동네부터 눌러 보세요.</p>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {activeRegions.slice(0, 15).map((r) => (
            <Link
              key={r.id}
              to={`/${r.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="region-card group"
            >
              <h3 className="text-sm font-bold text-[#111111] group-hover:text-accent transition-colors">
                {r.name}
              </h3>
              <p className="text-xs text-[#475569] mt-0.5 font-medium">{getRegionCount(r.id)}곳</p>
            </Link>
          ))}
        </div>
        {activeRegions.length > 15 && (
          <Link
            to="/venues"
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center text-sm text-accent font-semibold mt-4 hover:text-accent-hover"
          >
            전체 {activeRegions.length}개 지역 보기 →
          </Link>
        )}
      </section>

      {/* 전국 가게 보기 → 놀쿨 */}
      <section className="px-4 py-2">
        <FullCompareHook />
      </section>

      {/* Region Venue Previews — 가로 스와이프 (상위 10개 지역만) */}
      {activeRegions.slice(0, 10).map((r) => {
        const regionVenues = getVenuesByRegion(r.id);
        if (regionVenues.length === 0) return null;
        return (
          <section key={r.id} className="py-5">
            <div className="flex items-center justify-between mb-3 px-4">
              <h2 className="text-lg">{r.name}</h2>
              <Link to={`/${r.id}`} target="_blank" rel="noopener noreferrer" className="text-sm text-accent hover:text-accent-hover font-semibold transition-colors">
                전체보기 →
              </Link>
            </div>
            <div className="flex gap-4 overflow-x-auto scrollbar-hide px-4 snap-x snap-mandatory">
              {regionVenues.map((v) => (
                <div key={v.id} className="shrink-0 w-[280px] snap-start">
                  <VenueCard venue={v} />
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* 내가 둘러본 기록(이 휴대전화에만 남음) */}
      <section className="px-4 py-6">
        <EngagementSidebar />
      </section>

      {/* 더 둘러보기 */}
      <section className="px-4 py-6">
        <EndlessFeed />
      </section>

      {/* CTA */}
      <section className="px-4 py-6 pb-10">
        <div className="cta-section p-6 text-center">
          <h3 className="text-lg font-extrabold text-[#111111] mb-2">
            가기 전에 전화 한 통이면 됩니다
          </h3>
          <p className="text-[#475569] text-sm leading-relaxed mb-6">
            오늘 여는지, 몇 시까지인지, 무엇이 얼마인지. 세 가지만 물어보고 나서세요.
          </p>
          <Link to="/venues" target="_blank" rel="noopener noreferrer" className="btn-primary text-sm">
            전국 {venues.length}곳 보기
          </Link>
        </div>
      </section>

    </div>
  );
}

/** [A] 한 곳 뽑기 */
function RouletteWidget() {
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<typeof venues[0] | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    return () => { clearTimeout(timerRef.current); };
  }, []);

  const spin = () => {
    setSpinning(true);
    setResult(null);
    timerRef.current = setTimeout(() => {
      const random = venues[Math.floor(Math.random() * venues.length)];
      setResult(random);
      setSpinning(false);
    }, 1500);
  };

  return (
    <div className="cta-section p-6 text-center">
      <h3 className="text-lg font-extrabold text-[#111111] mb-2">어디 갈지 못 정했다면</h3>
      <p className="text-sm text-[#475569] mb-4">단추를 누르면 한 곳을 뽑아 드립니다.</p>
      <button
        onClick={spin}
        disabled={spinning}
        className="btn-primary text-sm mb-4"
      >
        {spinning ? '뽑는 중...' : '한 곳 뽑기'}
      </button>
      {result && (
        <div className="animate-fade-in-up mt-4 p-4 bg-surface-warm rounded-xl border-2 border-rosegold">
          <p className="text-xs text-accent font-bold mb-1">뽑힌 곳</p>
          <Link
            to={venuePath(result)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-lg font-black text-[#111111] hover:text-accent transition-colors block"
          >
            {getVenueLabel(result)}
          </Link>
          <p className="text-sm text-[#475569] mt-1">{result.area} · {hoursLabel(result.hours)}</p>
        </div>
      )}
    </div>
  );
}


/** [E] 지금 시각에 맞는 안내 — 확인된 여는 시각으로만 고른다 */
function PopularTimeWidget() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  const night = h < 6 ? h + 24 : h;
  const soon = venues
    .filter((v) => { const o = openHour(v.hours); return o !== null && o >= night - 1; })
    .sort((a, b) => openHour(a.hours)! - openHour(b.hours)!)
    .slice(0, 4);

  return (
    <div className="info-box">
      <h3 className="text-base font-extrabold text-[#111111] mb-3">{soon.length ? '이제 문을 여는 곳' : '밤이 깊었습니다'}</h3>
      {soon.length ? (
        <div className="space-y-2">
          {soon.map((v) => (
            <Link key={v.id} to={venuePath(v)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-rosegold hover:border-accent transition-colors min-h-[44px]">
              <span className="text-base font-bold text-[#111111]">{getVenueLabel(v)}</span>
              <span className="text-sm text-accent font-semibold">{hoursLabel(v.hours)}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-base text-[#333333]">지금 나선다면 몇 시까지 받는지부터 전화로 물어보세요.</p>
      )}
    </div>
  );
}
