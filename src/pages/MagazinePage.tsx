import { Link } from 'react-router-dom';
import { getMainLink } from '../data/venues';
import { useOgMeta } from '../hooks/useOgMeta';

const MAIN = getMainLink();

const articles = [
  {
    title: '강남과 홍대, 처음 간다면 어디부터',
    category: '동네 고르기',
    to: '/map',
    body: [
      '두 동네를 가르는 것은 돌아가는 길입니다. 강남은 신논현역과 신사역, 압구정로데오역으로 가게가 흩어져 있어 만날 역을 먼저 정해야 합니다. 홍대는 상수역과 홍대입구역 사이에 모여 있어 걸어서 옮기기 쉽습니다.',
      '옷차림이 신경 쓰인다면 홍대가 마음이 편하고, 저녁 식사부터 차려입고 시작할 생각이라면 강남이 어울립니다.',
      '어느 쪽이든 첫날은 한 곳만 정하세요. 두 곳을 다 보려다 길에서 시간을 보내기 쉽습니다.',
    ],
  },
  {
    title: '나이트가 처음이면 이것부터',
    category: '처음 가는 사람',
    to: '/nights',
    body: [
      '문 앞에서 직원에게 몇 명인지 말하면 자리로 데려다줍니다. 앉기 전에 기본으로 무엇이 나오고 얼마인지 들으세요. 그 한마디가 계산할 때 놀라는 일을 막습니다.',
      '옆자리와 인사를 시켜 주는 곳이 많습니다. 내키지 않으면 「오늘은 저희끼리 있을게요」라고 하면 됩니다.',
      '많은 나이트가 저녁 7시나 8시에 엽니다. 막차로 돌아갈 생각이면 저녁을 일찍 먹고 바로 들어가는 편이 오래 놉니다.',
    ],
  },
  {
    title: '룸과 요정은 무엇이 다를까',
    category: '모임 자리',
    to: '/yojeong',
    body: [
      '룸은 저녁 식사를 마친 뒤 우리끼리 이야기하고 노래하는 방입니다. 요정은 식사가 곧 자리입니다. 한정식 상이 나오고 국악을 들으며 이야기합니다.',
      '그래서 시간 잡는 법이 다릅니다. 룸은 식사와 사이를 한 시간쯤 비우고, 요정은 상이 나오는 시각에 맞춰 십 분 먼저 닿으면 됩니다.',
      '어른을 모신다면 신을 벗는 방인지, 의자에 앉는지부터 물어보세요. 무릎이 편해야 이야기도 길어집니다.',
    ],
  },
];

export default function MagazinePage() {
  useOgMeta({
    title: '강남과 홍대 중 어디부터? 처음 가는 밤 읽을거리',
    description: '강남이 맞을지 홍대가 맞을지, 나이트가 처음이면 무엇부터 아는 게 좋은지, 룸과 요정은 어떻게 다른지. 가기 전날 밤에 읽기 좋은 세 가지 이야기를 모았습니다. 마음에 드는 동네가 생기면 가게 목록으로 이어서 보세요.',
    image: '/og/default.jpg',
    url: '/magazine',
  });

  return (
    <div className="px-4 py-8" style={{ maxWidth: 480, margin: '0 auto' }}>
      {/* Breadcrumb */}
      <nav className="text-xs text-[#555555] mb-4 flex items-center">
        <Link to="/" target="_blank" rel="noopener noreferrer" className="hover:text-accent min-h-[44px] inline-flex items-center">
          홈
        </Link>
        <span className="mx-1">/</span>
        <span className="text-[#111111] font-semibold">읽을거리</span>
      </nav>

      <h1 className="text-2xl font-extrabold text-[#111111] mb-2">처음 가는 밤 읽을거리</h1>
      <p className="text-base text-[#333333] leading-relaxed mb-6">
        가기 전날 밤에 읽기 좋은 이야기 세 편입니다.
      </p>

      {/* 글 세 편 — 이 쪽에서 끝까지 읽는다 */}
      <div className="space-y-4 mb-8">
        {articles.map((a) => (
          <article key={a.title} className="p-5 bg-white border-2 border-rosegold rounded-xl">
            <span className="text-sm font-bold text-accent bg-surface-warm px-2 py-0.5 rounded-full">{a.category}</span>
            <h2 className="text-lg font-extrabold text-[#111111] leading-snug mt-2 mb-2">{a.title}</h2>
            {a.body.map((t) => (
              <p key={t} className="text-base text-[#333333] leading-[1.85] mb-3">{t}</p>
            ))}
            <Link to={a.to} target="_blank" rel="noopener noreferrer" className="text-accent font-bold text-base min-h-[44px] inline-flex items-center">
              가게 목록으로 이어서 보기 →
            </Link>
          </article>
        ))}
      </div>

      {/* CTA */}
      <div className="text-center mb-6">
        <a
          href={MAIN}
          target="_blank"
          rel="noopener noreferrer"
          className="main-hook-banner inline-block text-center px-6 py-3"
        >
          <p className="font-black text-base mb-1">놀쿨에서 더 보기</p>
          <p className="text-sm opacity-80">동네별 가게와 이야기 →</p>
        </a>
      </div>
    </div>
  );
}
