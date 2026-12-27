import { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { venues, regions, getVenueLabel, getMainLink } from '../data/venues';
import { useOgMeta } from '../hooks/useOgMeta';
import { staticVenueLinks } from '../data/staticVenueLinks';
import VenueCard from '../components/VenueCard';
import { hoursLabel, openHour } from '../components/HookingWidgets';
import { venuePath } from '../utils/slug';

const MAIN = getMainLink();

type CatKey = 'club' | 'night' | 'lounge' | 'room' | 'yojeong' | 'hoppa';

const catConfig: Record<CatKey, { label: string; plural: string; title: string; desc: string; intro: string }> = {
  club: {
    label: '클럽',
    plural: 'clubs',
    title: '클럽은 몇 시에 가야 안 심심할까, 전국 목록',
    desc: '너무 이르면 비어 있고 너무 늦으면 줄이 깁니다. 강남과 압구정, 홍대, 이태원, 지방까지 클럽을 모았습니다. 금·토만 여는 곳도 있으니 여는 날을 먼저 보세요. 나서기 전에 한 번 더 물어보면 확실합니다. 신분증은 꼭 챙기세요.',
    intro: `클럽은 일찍 가면 넓고 늦게 가면 붐빕니다. 밤 10시쯤은 첫 손님이 되기 쉽고, 자정이 지나야 바닥이 차는 곳이 많습니다. 천천히 둘러보고 싶으면 문 여는 시각에, 사람 많은 밤이 좋으면 자정 무렵에 맞추세요.\n\n클럽은 여는 날이 가게마다 다릅니다. 금요일과 토요일에만 여는 곳도 있어서 평일 약속이라면 요일부터 물어야 합니다. 아래에서 동네를 누르면 그 동네 가게만 남습니다.\n\n주소를 확인한 곳은 번지까지 적었고, 확인하지 못한 곳은 그렇다고 적었습니다.`,
  },
  night: {
    label: '나이트',
    plural: 'nights',
    title: '나이트, 저녁 6시에 여는 곳부터 새벽 6시까지',
    desc: '동네마다 여닫는 시간이 다릅니다. 초저녁에 들를 곳과 새벽까지 놀 곳을 나눠 보고, 시간이 확인되지 않은 가게는 전화로 먼저 물어보세요. 일행과 만날 시간부터 맞춰 두세요. 돌아갈 길도 미리 정해 두세요. 궁금한 것은 적어 두었다가 한 번에 물어보세요.',
    intro: `나이트는 저녁을 먹고 바로 옮기기 좋은 곳입니다. 이른 곳은 저녁 6시에 열고, 많은 곳이 새벽 4시나 5시에 닫습니다. 막차로 돌아갈지 첫차를 탈지 먼저 정하면 갈 시각이 저절로 나옵니다.\n\n시각을 확인한 가게는 여닫는 때를 그대로 적었습니다. 확인하지 못한 가게는 전화로 물어보라고 적었으니, 그런 곳은 나서기 전에 한 통 걸어 보세요.\n\n아래 단추로 동네를 고르면 가까운 곳만 볼 수 있습니다.`,
  },
  lounge: {
    label: '라운지',
    plural: 'lounges',
    title: '라운지, 붐비기 전에 가면 뭐가 좋을까',
    desc: '압구정 세 곳을 모았습니다. 이른 시간에는 이야기하기 좋고 늦을수록 시끄러워집니다. 금·토에만 여는 곳도 있으니 요일부터 맞추세요. 가기 전에 차근차근 읽어 보세요. 나서기 전에 한 번 더 물어보면 확실합니다. 신분증은 꼭 챙기세요.',
    intro: `라운지는 앉아서 이야기하기 좋은 이른 시간이 가장 편합니다. 늦을수록 음악이 커지고 서 있는 사람이 많아집니다. 이야기가 먼저인 날에는 문 여는 시각에 맞춰 가세요.\n\n압구정코드라운지처럼 금요일과 토요일에만 여는 곳도 있습니다. 약속 날짜를 잡기 전에 요일부터 맞추는 편이 빠릅니다.\n\n자리를 미리 잡아야 하는지는 가게마다 다르니 전화로 물어보세요.`,
  },
  room: {
    label: '룸',
    plural: 'rooms',
    title: '룸 예약, 저녁 식사와 몇 시간 띄울까',
    desc: '일산과 해운대 두 곳입니다. 식사 자리가 길어지면 룸 시간이 밀립니다. 손님을 모시는 날 시간을 어떻게 잡는지, 무엇을 물어보는지 적었습니다. 술을 마신다면 차는 두고 오세요. 일행과 만날 시간부터 맞춰 두세요. 돌아갈 길도 미리 정해 두세요.',
    intro: `룸은 저녁 식사 다음에 가는 일이 많습니다. 식사가 길어지는 날이 잦으니 약속 시각 사이를 한 시간쯤 비워 두면 서두르지 않습니다. 늦어질 것 같으면 출발하면서 전화 한 통이면 됩니다.\n\n손님을 모시는 날에는 세 가지를 미리 물어보세요. 몇 명까지 앉는지, 몇 시까지 있을 수 있는지, 무엇이 얼마인지.\n\n일산과 해운대 두 곳을 실었습니다. 이름을 누르면 여는 시각과 가는 길로 이어집니다.`,
  },
  yojeong: {
    label: '요정',
    plural: 'yojeong',
    title: '요정, 점심도 되는지 저녁만인지 궁금하다면',
    desc: '한정식과 국악이 있는 자리라 시간 약속이 먼저입니다. 처음 모시는 자리라면 언제 도착하고 언제 상이 나오는지, 며칠 전에 말해야 하는지부터 보세요. 궁금한 것은 적어 두었다가 한 번에 물어보세요. 가기 전에 차근차근 읽어 보세요.',
    intro: `요정은 상이 차려지는 시각이 약속의 중심입니다. 한정식과 국악이 있는 자리라 며칠 앞서 전화해 두는 편이 안전합니다. 점심에도 되는지, 저녁만 되는지는 전화로 물어보면 바로 압니다.\n\n처음 모시는 자리라면 상이 나오기 십 분 전에 닿는 것으로 잡으세요. 신을 벗는 방인지, 의자에 앉는 방인지도 함께 물어보면 어른을 모시기 쉽습니다.`,
  },
  hoppa: {
    label: '호빠',
    plural: 'hoppa',
    title: '호빠, 처음이면 이른 시간이 편한 까닭',
    desc: '붐비기 전에는 천천히 물어볼 수 있습니다. 강남과 건대, 장안동, 부산 네 곳을 모았고, 몇 명이 몇 시에 가면 좋은지 물어볼 말을 적었습니다. 신분증은 꼭 챙기세요. 술을 마신다면 차는 두고 오세요. 일행과 만날 시간부터 맞춰 두세요.',
    intro: `호빠는 여자 손님이 이야기하고 쉬는 곳입니다. 처음이라면 붐비기 전 이른 시간이 편합니다. 직원에게 천천히 물어볼 수 있고, 둘러보고 나오기도 쉽습니다.\n\n가기 전에 네 가지를 물어보세요. 오늘 여는지, 몇 시부터인지, 몇 명까지 앉는지, 무엇이 얼마인지. 답을 듣고 마음에 걸리면 가지 않아도 됩니다.\n\n불편한 일이 생기면 참지 말고 직원을 부르거나 바로 나오세요. 돌아올 차편은 집에서 정해 두세요.`,
  },
};

const firstVisitGuide: Record<CatKey, { q: string; a: string }[]> = {
  club: [
    { q: '옷차림을 보나요?', a: '보는 곳이 있습니다. 슬리퍼와 운동복은 돌려보내는 곳이 많으니 피하고, 정해 둔 옷차림이 있는지 전화로 물어보세요.' },
    { q: '혼자 가도 되나요?', a: '혼자 받는지는 가게마다 다릅니다. 전화로 「혼자인데 괜찮나요」라고 물어보세요.' },
    { q: '예약해야 하나요?', a: '서서 노는 자리는 그냥 가는 곳도 있고, 앉는 자리는 미리 잡아야 하는 곳이 많습니다. 금·토는 전화부터 하세요.' },
    { q: '몇 시에 가는 게 좋아요?', a: '넓게 놀고 싶으면 문 여는 시각에, 붐비는 밤이 좋으면 자정 무렵에 맞추세요.' },
  ],
  night: [
    { q: '처음인데 어떻게 하나요?', a: '입구에서 몇 명인지 말하면 직원이 자리로 데려다줍니다. 앉기 전에 무엇이 얼마인지 들으세요.' },
    { q: '다른 자리와 인사를 시켜 주나요?', a: '그런 곳이 많습니다. 내키지 않으면 웃으며 거절하면 됩니다. 처음부터 원하지 않는다고 말해 두어도 됩니다.' },
    { q: '차를 가져가도 되나요?', a: '댈 곳이 있는지는 가게마다 다릅니다. 술을 마실 생각이라면 두고 가세요.' },
    { q: '나이 제한이 있나요?', a: '만 19세가 되는 해의 1월 1일부터 들어갈 수 있습니다. 신분증 실물을 챙기세요.' },
  ],
  lounge: [
    { q: '클럽과 무엇이 다른가요?', a: '라운지는 앉는 자리가 많고, 이른 시간에는 말소리가 들립니다. 늦게 가면 클럽처럼 붐비는 곳도 있습니다.' },
    { q: '예약해야 하나요?', a: '앉을 자리는 미리 잡아야 하는 곳이 많습니다. 몇 명이 몇 시에 가는지 말하고 물어보세요.' },
    { q: '무엇을 입고 가나요?', a: '깔끔한 셔츠나 원피스면 걱정이 없습니다. 운동복과 슬리퍼는 피하세요.' },
  ],
  room: [
    { q: '몇 명까지 앉을 수 있나요?', a: '방 크기가 가게마다 다릅니다. 인원을 먼저 말하고 그 인원이 앉을 방이 있는지 물어보세요.' },
    { q: '예약은 어떻게 하나요?', a: '전화가 가장 빠릅니다. 날짜, 사람 수, 도착할 시각, 나올 시각을 말하면 됩니다.' },
    { q: '약속이 바뀌면 어떻게 하나요?', a: '아는 즉시 전화하세요. 언제까지 바꿀 수 있는지는 예약할 때 함께 물어 두세요.' },
  ],
  yojeong: [
    { q: '요정은 어떤 곳인가요?', a: '한정식을 먹으며 국악을 듣는 자리입니다. 어른이나 손님을 모시는 날에 많이 찾습니다.' },
    { q: '얼마인지 어떻게 알 수 있나요?', a: '전화로 물어보세요. 상과 술, 그 밖에 드는 것을 나눠서 물으면 계산할 때 놀라지 않습니다.' },
    { q: '당일에도 되나요?', a: '상을 차리는 곳이라 며칠 앞서 말하는 편이 안전합니다. 급한 날에는 전화로 물어보세요.' },
  ],
  hoppa: [
    { q: '어떤 곳인가요?', a: '여자 손님이 남자 직원과 이야기하며 쉬는 곳입니다.' },
    { q: '혼자 가도 괜찮아요?', a: '혼자 받는지는 가게마다 다르니 전화로 물어보세요. 믿을 만한 사람에게 어디에 가는지 알려 두세요.' },
    { q: '안전한가요?', a: '가기 전에 값과 시각을 확인하고, 술은 스스로 멈출 만큼만 드세요. 불편하면 바로 나오고, 위험하면 112에 전화하세요.' },
    { q: '무엇을 입고 가나요?', a: '평소 외출할 때 입는 옷이면 됩니다. 신이 편하면 돌아올 때도 편합니다.' },
  ],
};

const pathToCat: Record<string, CatKey> = {
  '/clubs': 'club',
  '/nights': 'night',
  '/lounges': 'lounge',
  '/rooms': 'room',
  '/yojeong': 'yojeong',
  '/hoppa': 'hoppa',
};

export default function CategoryPage() {
  const location = useLocation();
  const catKey = pathToCat[location.pathname] as CatKey;
  const cat = catKey ? catConfig[catKey] : undefined;

  const filteredVenues = useMemo(() => {
    if (!catKey) return [];
    return venues.filter((v) => v.category === catKey);
  }, [catKey]);

  const [selectedRegion, setSelectedRegion] = useState('all');

  const displayVenues = useMemo(() => {
    if (selectedRegion === 'all') return filteredVenues;
    return filteredVenues.filter((v) => v.region === selectedRegion);
  }, [filteredVenues, selectedRegion]);

  const activeRegions = useMemo(() => {
    const regionIds = new Set(filteredVenues.map((v) => v.region));
    return regions.filter((r) => regionIds.has(r.id));
  }, [filteredVenues]);

  useOgMeta(
    cat
      ? { title: cat.title, description: cat.desc, image: `/og/category-${catKey}.jpg`, url: `/${cat.plural}` }
      : { title: '카테고리를 찾을 수 없습니다', description: '', image: '', url: '' }
  );

  if (!cat) {
    return (
      <div className="px-4 py-24 text-center">
        <h1 className="text-xl mb-3">카테고리를 찾을 수 없습니다</h1>
        <Link to="/venues" target="_blank" rel="noopener noreferrer" className="text-accent hover:text-accent-hover font-semibold text-sm">
          전체 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const guide = firstVisitGuide[catKey] || [];
  const isHoppa = catKey === 'hoppa';

  // 전용22-8(2026-10-07) — 정적 쪽으로 둔 가게: 곳 수에 넣어 세고 링크만 있는 줄로 싣는다(닉네임·번호·그림 0)
  const staticLinks = staticVenueLinks.filter((s) => s.category === catKey);

  return (
    <div className={isHoppa ? 'hoppa-theme' : ''}>
      {/* Breadcrumb */}
      <nav className="breadcrumb px-4 pt-6 mb-4" aria-label="경로">
        <Link to="/" target="_blank" rel="noopener noreferrer">홈</Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#111111] font-medium">{cat.label}</span>
      </nav>

      {/* Header */}
      <section className="px-4 mb-6">
        <h1 className="text-2xl font-extrabold text-[#111111] mb-2">{cat.label} <span className="text-accent">{filteredVenues.length + staticLinks.length}곳</span></h1>
        <p className="text-base text-[#333333] leading-[1.85] whitespace-pre-line">{cat.intro}</p>
      </section>

      {/* [D] 첫 방문 가이드 */}
      {guide.length > 0 && (
        <section className="px-4 mb-6">
          <h2 className="text-lg font-extrabold text-[#111111] mb-3">{cat.label} 처음이세요?</h2>
          <div className="space-y-2">
            {guide.map((item, i) => (
              <details key={i} className="faq-item">
                <summary className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer text-sm font-semibold text-[#111111] hover:bg-surface-warm transition-colors">
                  {item.q}
                </summary>
                <div className="px-4 pb-3">
                  <p className="text-base text-[#333333] leading-relaxed">{item.a}</p>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Region Filter */}
      <div className="flex flex-wrap gap-2 px-4 mb-6">
        <button
          onClick={() => setSelectedRegion('all')}
          className={`region-pill text-sm ${selectedRegion === 'all' ? 'region-pill--active' : 'region-pill--inactive'}`}
        >
          전체
        </button>
        {activeRegions.map((r) => (
          <button
            key={r.id}
            onClick={() => setSelectedRegion(r.id)}
            className={`region-pill text-sm ${selectedRegion === r.id ? 'region-pill--active' : 'region-pill--inactive'}`}
          >
            {r.name}
          </button>
        ))}
      </div>

      {/* Venue List */}
      <section className="px-4 mb-8">
        <p className="text-sm text-[#475569] font-medium mb-4">가게 {displayVenues.length}곳</p>
        {displayVenues.length === 0 ? (
          <p className="text-center py-16 text-[#475569]">이 지역에 {cat.label} 가게가 없습니다.</p>
        ) : (
          <div className="venue-grid">
            {displayVenues.map((v) => (
              <VenueCard key={v.id} venue={v} />
            ))}
          </div>
        )}
        {/* 정적 쪽으로 둔 가게 — 링크만 있는 줄 */}
        {staticLinks.filter((s) => selectedRegion === 'all' || s.region === selectedRegion).length > 0 && (
          <ul className="mt-6 text-base text-[#475569]">
            {staticLinks.filter((s) => selectedRegion === 'all' || s.region === selectedRegion).map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] text-accent hover:text-accent-hover font-semibold"
                >
                  {s.name}
                </a>{' '}
                — {s.tail}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* [E] 갈 시각 */}
      <section className="px-4 mb-6">
        <div className="info-box">
          <h3 className="text-base font-extrabold text-[#111111] mb-2">{cat.label}, 몇 시에 갈까</h3>
          <BestTime catKey={catKey} />
        </div>
      </section>

      {/* [B] 일찍 여는 차례 */}
      <section className="px-4 mb-6">
        <OpenOrder list={filteredVenues} />
      </section>

      {/* 놀쿨 CTA */}
      <section className="px-4 mb-8">
        <a
          href={MAIN}
          target="_blank"
          rel="noopener noreferrer"
          className="footer-mega-cta block"
        >
          <p className="text-lg font-black mb-1">전국 가게를 동네별로</p>
          <p className="text-sm opacity-80">놀쿨에서 보기 →</p>
        </a>
      </section>
    </div>
  );
}

function BestTime({ catKey }: { catKey: CatKey }) {
  const data: Record<CatKey, { when: string; tip: string }> = {
    club: { when: '문 여는 시각은 조용하고 자정 무렵이 붐빕니다.', tip: '첫차를 탈 생각이 아니라면 들어갈 때 나올 시각을 정해 두세요.' },
    night: { when: '저녁 7시나 8시에 여는 곳이 가장 많습니다.', tip: '밥을 먹고 바로 옮기면 자리를 고를 수 있습니다.' },
    lounge: { when: '이른 시간일수록 이야기하기 좋습니다.', tip: '늦게 가면 음악이 커지니 할 이야기는 먼저 하세요.' },
    room: { when: '저녁 식사 뒤 한 시간쯤 비워 두세요.', tip: '식사가 길어져도 서두르지 않습니다.' },
    yojeong: { when: '상이 나오는 시각에서 십 분 앞서 닿으세요.', tip: '손님보다 먼저 와 있으면 자리를 살필 수 있습니다.' },
    hoppa: { when: '처음이라면 문 여는 시각이 편합니다.', tip: '붐비기 전에는 물어볼 것을 다 물어볼 수 있습니다.' },
  };
  const d = data[catKey];
  return (
    <div>
      <p className="text-base text-[#111111] font-bold mb-1">{d.when}</p>
      <p className="text-base text-[#475569] leading-relaxed">{d.tip}</p>
    </div>
  );
}

/** 일찍 여는 차례 — 확인된 시각만 */
function OpenOrder({ list }: { list: typeof venues }) {
  const known = list.filter((v) => openHour(v.hours) !== null);
  if (known.length < 2) return null;
  const early = [...known].sort((a, b) => openHour(a.hours)! - openHour(b.hours)!).slice(0, 5);
  return (
    <div className="cta-section p-4">
      <h3 className="text-base font-extrabold text-[#111111] mb-3">일찍 여는 차례로</h3>
      <div className="space-y-2">
        {early.map((v) => (
          <Link key={v.id} to={venuePath(v)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 px-3 min-h-[48px] bg-white rounded-xl border border-rosegold hover:border-accent">
            <span className="text-base font-bold text-[#111111]">{getVenueLabel(v)}</span>
            <span className="text-sm text-[#475569] shrink-0">{hoursLabel(v.hours)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
