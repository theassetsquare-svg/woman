import { useState } from 'react';
import { Link } from 'react-router-dom';
import { venues, getVenueLabel, getMainLink } from '../data/venues';
import { useOgMeta } from '../hooks/useOgMeta';
import { venuePath } from '../utils/slug';
import { hoursLabel } from '../components/HookingWidgets';

const MAIN = getMainLink();

type CategoryFilter = 'all' | 'night' | 'club' | 'lounge' | 'room' | 'yojeong' | 'hoppa';

const filterButtons: { key: CategoryFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'night', label: '나이트' },
  { key: 'club', label: '클럽' },
  { key: 'lounge', label: '라운지' },
  { key: 'room', label: '룸' },
  { key: 'yojeong', label: '요정' },
  { key: 'hoppa', label: '호빠' },
];

const categoryLabels: Record<string, string> = {
  night: '나이트',
  club: '클럽',
  lounge: '라운지',
  room: '룸',
  yojeong: '요정',
  hoppa: '호빠',
};

/** Contact venues first (array order preserved), then non-contact venues. */
function getRankedVenues() {
  const contactVenues = venues.filter(
    (v) => !!v.contact && v.phone !== '별도문의',
  );
  const nonContactVenues = venues.filter(
    (v) => !v.contact || v.phone === '별도문의',
  );
  return [...contactVenues, ...nonContactVenues];
}

const rankedVenues = getRankedVenues().slice(0, 20);

export default function RankingPage() {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  useOgMeta({
    title: '어디로 갈지 못 정한 밤, 스무 곳부터 훑어보기',
    description: '나이트와 클럽, 라운지, 룸, 요정에서 스무 곳을 뽑아 한 줄로 놓았습니다. 동네와 업종을 보고 끌리는 이름을 누르면 가는 길과 여는 시간으로 이어집니다. 오늘 모이는 역에서 가까운 곳부터 좁혀 보세요.',
    image: '/og/default.jpg',
    url: '/ranking',
  });

  const filtered =
    filter === 'all'
      ? rankedVenues
      : rankedVenues.filter((v) => v.category === filter);

  return (
    <div className="px-4 py-8" style={{ maxWidth: 480, margin: '0 auto' }}>
      {/* Breadcrumb */}
      <nav className="text-xs text-[#555555] mb-4 flex items-center">
        <Link to="/" target="_blank" rel="noopener noreferrer" className="hover:text-accent min-h-[44px] inline-flex items-center">
          홈
        </Link>
        <span className="mx-1">/</span>
        <span className="text-[#111111] font-semibold">스무 곳</span>
      </nav>

      <h1 className="text-2xl font-extrabold text-[#111111] mb-2">처음 고를 때 훑어볼 스무 곳</h1>
      <p className="text-base text-[#333333] leading-relaxed mb-6">
        순위가 아닙니다. 담당 연락처가 있는 곳을 먼저 놓고, 그다음은 서울부터 동네 차례로 놓았습니다. 업종 단추를 누르면 그 업종만 남습니다.
      </p>

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-2 mb-6">
        {filterButtons.map((fb) => (
          <button
            key={fb.key}
            onClick={() => setFilter(fb.key)}
            className={`px-4 py-1.5 min-h-[44px] text-sm font-semibold rounded-full border transition-colors ${
              filter === fb.key
                ? 'bg-accent text-white border-accent'
                : 'bg-white text-[#333333] border-rosegold hover:border-accent'
            }`}
          >
            {fb.label}
          </button>
        ))}
      </div>

      {/* 목록 */}
      <div className="space-y-3 mb-8">
        {filtered.map((venue, idx) => {
          const rank = idx + 1;
          const isContact = !!venue.contact && venue.phone !== '별도문의';
          return (
            <Link
              key={venue.id}
              to={venuePath(venue)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-white border-2 border-rosegold rounded-xl hover:border-accent transition-colors"
            >
              {/* 차례 번호 */}
              <div
                className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-full font-black text-sm"
                style={{
                  backgroundColor: '#F5EDE4',
                  color: '#333',
                }}
              >
                {rank}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-base font-extrabold text-[#111111] truncate">
                    {getVenueLabel(venue)}
                  </span>
                  {isContact && (
                    <span className="flex-shrink-0 text-xs font-bold text-white bg-accent px-1.5 py-0.5 rounded-full">
                      담당 있음
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#555555]">
                  {venue.area} · {categoryLabels[venue.category || 'night'] || '나이트'} · {hoursLabel(venue.hours)}
                </p>
              </div>
            </Link>
          );
        })}

        {filtered.length === 0 && (
          <p className="text-center text-sm text-[#555555] py-8">
            스무 곳 가운데 이 업종은 없습니다. 전체 목록에서 찾아보세요.
          </p>
        )}
      </div>

      {/* CTA */}
      <div className="text-center mb-6">
        <a
          href={MAIN}
          target="_blank"
          rel="noopener noreferrer"
          className="main-hook-banner inline-block text-center px-6 py-3"
        >
          <p className="font-black text-base mb-1">전국 가게를 동네별로 보기</p>
          <p className="text-sm opacity-80">놀쿨에서 보기 →</p>
        </a>
      </div>
    </div>
  );
}
