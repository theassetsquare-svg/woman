import { Link } from 'react-router-dom';
import { useOgMeta } from '../hooks/useOgMeta';

export default function GuidelinesPage() {
  useOgMeta({
    title: '글쓰기 전에 읽는 약속, 이런 글은 지웁니다',
    description: '욕설과 거짓 정보, 다른 사람을 괴롭히는 글은 지웁니다. 어떤 글이 괜찮고 어떤 글이 안 되는지, 신고는 어떻게 하는지 짧게 적었습니다. 서로 얼굴을 모르는 곳이라 더 조심해야 할 것도 함께 담았으니 먼저 읽어 주세요.',
    image: '/og/default.jpg',
    url: '/community/guidelines',
  });

  return (
    <div className="px-4 py-8">
      <nav className="breadcrumb mb-6" aria-label="경로">
        <Link to="/" target="_blank" rel="noopener noreferrer">홈</Link>
        <span aria-hidden="true">/</span>
        <Link to="/community" target="_blank" rel="noopener noreferrer">커뮤니티</Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#111111] font-medium">가이드라인</span>
      </nav>

      <h1 className="text-2xl font-extrabold text-[#111111] mb-6">커뮤니티 가이드라인</h1>

      <div className="space-y-6">
        <section className="content-section">
          <h2 className="text-lg">기본 원칙</h2>
          <ul className="space-y-2 text-base text-[#333333] leading-relaxed">
            <li>서로 존중합니다. 인격 모독, 혐오 발언, 차별적 표현은 금지합니다.</li>
            <li>직접 경험한 사실만 적습니다. 허위 후기, 과장된 정보는 삭제됩니다.</li>
            <li>홍보 글과 같은 글 여러 번 올리기는 지웁니다.</li>
            <li>개인정보 노출은 금지합니다. 본인 동의 없는 사진·연락처 게시는 삭제됩니다.</li>
          </ul>
        </section>

        <section className="content-section">
          <h2 className="text-lg">글 작성 규칙</h2>
          <ul className="space-y-2 text-base text-[#333333] leading-relaxed">
            <li>제목에 가게 이름을 정확히 작성합니다.</li>
            <li>후기는 다녀온 날짜와 함께 적으면 더 도움이 됩니다.</li>
            <li>욕설이 담긴 글은 지웁니다.</li>
            <li>같은 내용 반복 게시 (도배)는 계정 제한 사유입니다.</li>
          </ul>
        </section>

        <section className="content-section">
          <h2 className="text-lg">신고 절차</h2>
          <ul className="space-y-2 text-base text-[#333333] leading-relaxed">
            <li>부적절한 글 발견 시 "신고" 버튼을 눌러주세요.</li>
            <li>어떤 점이 문제인지 한 줄 적어 주시면 살펴보기 쉽습니다.</li>
            <li>가이드라인 위반 확인 시 해당 글은 삭제됩니다.</li>
            <li>반복 위반 시 계정이 제한됩니다.</li>
          </ul>
        </section>

        <section className="content-section">
          <h2 className="text-lg">얼굴을 모르는 사이라서</h2>
          <ul className="space-y-2 text-base text-[#333333] leading-relaxed">
            <li>처음 만나는 사람과는 밝고 사람 많은 곳에서 만나세요.</li>
            <li>돈을 먼저 보내 달라는 말에는 답하지 마세요.</li>
            <li>위험하다고 느끼면 자리를 뜨고 112에 전화하세요.</li>
          </ul>
        </section>
      </div>

      <div className="mt-8 text-center">
        <Link
          to="/community"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-accent hover:text-accent-hover font-semibold"
        >
          ← 커뮤니티로 돌아가기
        </Link>
      </div>
    </div>
  );
}
