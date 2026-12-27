import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useOgMeta } from '../hooks/useOgMeta';
import { getMainLink } from '../data/venues';

const MAIN = getMainLink();

const boards = [
  { label: '자유', desc: '밤 약속 이야기 아무거나' },
  { label: '후기', desc: '다녀온 날짜와 좋았던 점' },
  { label: '같이 가요', desc: '날짜와 동네, 모이는 곳' },
  { label: '팁', desc: '다음 사람이 알면 좋은 것' },
  { label: '옷차림', desc: '무엇을 입고 갔는지' },
  { label: '질문', desc: '가기 전에 궁금한 것' },
];

const howTo = [
  { title: '질문은 셋을 적으면 답이 빨라요', body: '언제 가는지, 몇 명인지, 어느 동네인지. 「토요일 세 명, 신논현역 근처 어디가 좋을까요」처럼 적으면 답하는 사람도 쉽습니다.' },
  { title: '후기는 날짜부터', body: '같은 가게도 요일마다 다릅니다. 간 날과 들어간 시각을 먼저 적고, 좋았던 점과 아쉬웠던 점을 하나씩 적으세요.' },
  { title: '같이 갈 사람을 찾을 때', body: '첫 만남은 사람 많은 역 출구나 카페로 정하세요. 돈을 먼저 보내 달라는 사람은 피하고, 집 주소와 얼굴 사진은 올리지 마세요.' },
  { title: '옷차림을 물을 때', body: '가려는 가게 이름과 요일을 함께 적으세요. 클럽과 나이트는 보는 눈이 다릅니다.' },
  { title: '적지 말아야 할 것', body: '다른 사람의 이름과 전화번호, 허락받지 않은 사진, 가 보지 않은 가게의 후기는 올리지 않습니다.' },
];

export default function CommunityPage() {
  useOgMeta({
    title: '다녀온 이야기와 같이 갈 사람, 여기에 적어요',
    description: '어디가 좋았는지, 누구와 가면 재밌는지 회원들이 적는 곳입니다. 가기 전에 궁금한 것을 물어봐도 되고, 다녀온 뒤에 한 줄 남겨도 됩니다. 처음이라면 지켜야 할 약속부터 읽고 편하게 글을 써 보세요.',
    image: '/og/default.jpg',
    url: '/community',
  });

  return (
    <div className="px-4 py-8">
      <h1 className="text-2xl font-extrabold text-[#111111] mb-2">커뮤니티</h1>
      <p className="text-sm text-[#333333] leading-relaxed mb-6">
        글은 놀쿨 커뮤니티에 적습니다. 처음 쓰는 분을 위해 답이 잘 달리는 글쓰기를 모았습니다.
      </p>

      {/* 적을 수 있는 이야기 여섯 */}
      <div className="grid grid-cols-3 gap-2 mb-8">
        {boards.map((b) => (
          <div key={b.label} className="p-3 bg-surface-warm border border-rosegold rounded-xl text-center">
            <p className="text-sm font-bold text-[#111111]">{b.label}</p>
            <p className="text-xs text-[#555555] mt-0.5">{b.desc}</p>
          </div>
        ))}
      </div>

      {/* 답이 잘 달리는 글쓰기 */}
      <section className="mb-8">
        <h2 className="text-lg font-extrabold text-[#111111] mb-4">이렇게 적으면 답이 잘 달려요</h2>
        <div className="space-y-3">
          {howTo.map((h) => (
            <div key={h.title} className="p-4 bg-white border-2 border-rosegold rounded-xl">
              <h3 className="text-base font-bold text-[#111111] mb-1">{h.title}</h3>
              <p className="text-base text-[#333333] leading-relaxed">{h.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 글쓰기 → 놀쿨 유입 */}
      <section className="mb-8">
        <a
          href={MAIN}
          target="_blank"
          rel="noopener noreferrer"
          className="main-hook-banner block text-center"
        >
          <p className="font-black text-base mb-1">글 쓰러 가기</p>
          <p className="text-sm opacity-80">놀쿨 커뮤니티 열기 →</p>
        </a>
      </section>

      {/* [나눠 내기 계산기] */}
      <section className="mb-8">
        <NbbangCalculator />
      </section>

      {/* 가이드라인 링크 */}
      <div className="text-center">
        <Link
          to="/community/guidelines"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-accent hover:text-accent-hover font-semibold"
        >
          글쓰기 약속 읽기 →
        </Link>
      </div>
    </div>
  );
}

function NbbangCalculator() {
  const [total, setTotal] = useState('');
  const [people, setPeople] = useState('');
  const perPerson = total && people && Number(people) > 0 ? Math.ceil(Number(total) / Number(people)) : 0;

  return (
    <div className="cta-section p-5">
      <h3 className="text-base font-extrabold text-[#111111] mb-3">나눠 내기 계산기</h3>
      <div className="flex gap-3 mb-3">
        <div className="flex-1">
          <label htmlFor="nbbang-total" className="text-xs text-[#555555] font-medium block mb-1">총 금액 (원)</label>
          <input
            id="nbbang-total"
            type="number"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            placeholder="300000"
            className="search-input text-sm"
          />
        </div>
        <div className="flex-1">
          <label htmlFor="nbbang-people" className="text-xs text-[#555555] font-medium block mb-1">인원 수</label>
          <input
            id="nbbang-people"
            type="number"
            value={people}
            onChange={(e) => setPeople(e.target.value)}
            placeholder="4"
            className="search-input text-sm"
          />
        </div>
      </div>
      {perPerson > 0 && (
        <div className="text-center p-3 bg-surface-warm rounded-xl">
          <p className="text-xs text-[#555555]">1인당</p>
          <p className="text-xl font-black text-accent">{perPerson.toLocaleString()}원</p>
        </div>
      )}
    </div>
  );
}
