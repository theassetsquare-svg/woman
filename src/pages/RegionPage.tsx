import { useParams, Link } from 'react-router-dom';
import { useEffect } from 'react';
import { regions, getVenuesByRegion, getRegionName, getRegionCount, getMainLink } from '../data/venues';
import { regionSeo } from '../data/regionSeo';
import { staticVenueLinks } from '../data/staticVenueLinks';
import { getInquiryCard } from '../data/inquiryCards';
import { getVenueAd } from '../data/venueAds';
import { getRepLink } from '../data/repLinks';
import { useOgMeta } from '../hooks/useOgMeta';
import { useRobots } from '../hooks/useRobots';
import VenueCard from '../components/VenueCard';

const BASE = 'https://ff.nolcool.com';
const MAIN = getMainLink();
// 2026-12-23 — 정적 쪽(public/<지역>/index.html)으로 둔 지역. 앱 안에서 이 주소로 오면 옛 앱 지역 쪽을 그리지 않고 그 파일을 새로 읽는다
// (크롤러와 사람이 같은 쪽을 보게 · scripts/prerender.mjs 도 이 지역은 덮지 않는다).
const STATIC_REGIONS = new Set(['busan']);

export default function RegionPage() {
  const { regionId } = useParams<{ regionId: string }>();
  const region = regions.find((r) => r.id === regionId);
  const venueList = regionId ? getVenuesByRegion(regionId) : [];

  const seo = region ? regionSeo[region.id] : null;
  // 정적 쪽으로 둔 가게 — 링크만 있는 줄(라우터 밖 쪽이라 보통 a · 닉네임·번호·그림 0)
  const staticLinks = staticVenueLinks.filter((s) => s.region === regionId);
  // 전체57-1(2026-10-25) — 광고문의 카드가 있는 지역 쪽(scripts/prerender.mjs 와 같은 카드)
  const inq = region ? getInquiryCard(region.id) : undefined;
  // 2026-12-06 — 광고주 세트가 있는 지역 쪽(venueAds 의 지역 id): 그 광고주 카드 · 「광고」 · 연락처 · 문의 줄 · 고정 전화바(번호만)
  const ad = region ? getVenueAd(region.id) : undefined;
  const card = ad || inq;
  // 네이버70-1(2026-11-08) — 대표 쪽이 다른 사이트에 있는 겹침 쪽이면 h1 바로 뒤에 링크 한 줄(src/data/repLinks.ts)
  const rep = region ? getRepLink('/' + region.id) : undefined;

  useOgMeta(
    region
      ? {
          title: seo?.title || `${getRegionName(region.id)} 밤문화 가이드`,
          description: seo?.desc || `${getRegionName(region.id)} 지역 밤문화 정보를 정리했습니다.`,
          image: card ? card.card : '',
          url: `/${region.id}`,
          imageAlt: card?.alt,
        }
      : { title: '지역을 찾을 수 없습니다', description: '', image: '', url: '' }
  );
  // 존재하지 않는 지역(구 URL)은 noindex 처리
  useRobots(!region);

  const isStatic = !!region && STATIC_REGIONS.has(region.id);
  useEffect(() => {
    if (isStatic && region) window.location.replace(`/${region.id}/`);
  }, [isStatic, region]);

  useEffect(() => {
    if (!region) return;
    const breadcrumb = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: BASE },
        { '@type': 'ListItem', position: 2, name: getRegionName(region.id), item: `${BASE}/${region.id}` },
      ],
    };
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.dynamic = 'true';
    script.textContent = JSON.stringify(breadcrumb);
    document.head.appendChild(script);
    return () => { document.head.removeChild(script); };
  }, [region]);

  if (isStatic) return null;

  if (!region) {
    return (
      <div className="px-4 py-24 text-center">
        <h1 className="text-xl mb-3">지역을 찾을 수 없습니다</h1>
        <Link to="/venues" target="_blank" rel="noopener noreferrer" className="text-accent hover:text-accent-hover font-semibold text-sm">
          전체 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="px-4 py-8">
      {/* Breadcrumb */}
      <nav className="breadcrumb mb-8" aria-label="경로">
        <Link to="/" target="_blank" rel="noopener noreferrer">홈</Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#111111] font-medium">{getRegionName(region.id)}</span>
      </nav>

      <div className="mb-8">
        {ad && (
          <p className="mb-2">
            <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#222] text-white">예약담당</span>
          </p>
        )}
        <h1 className="mb-2">{region.name} 밤문화 가이드</h1>
        {rep && (
          <p className="zq-replink" data-r="replink" style={{ margin: '6px 0 16px', fontSize: '.95rem', lineHeight: 1.7 }}>
            {rep.name} 안내는 <a href={rep.href}>{rep.label}</a>로 옮겨 정리했습니다. {rep.tail}
          </p>
        )}
        {card && (
          <img
            src={card.card}
            alt={card.alt}
            width={1200}
            height={1200}
            style={{ display: 'block', width: '100%', maxWidth: 480, height: 'auto', margin: '0 auto 1.5rem', borderRadius: 16 }}
          />
        )}
        {ad && (
          <ul className="text-sm text-[#111111] mb-4 space-y-1">
            <li><strong>연락처</strong> {ad.tel}</li>
            <li><strong>문의</strong> 담당 {ad.nick}</li>
          </ul>
        )}
        <p className="text-[#475569] text-sm leading-relaxed">
          {seo ? seo.desc : `${region.name}에서 갈 수 있는 ${venueList.length}곳의 주소와 여는 시각입니다.`}
        </p>
      </div>

      {/* Region pills */}
      <div className="flex flex-wrap gap-2 mb-8">
        {regions.filter((r) => getRegionCount(r.id) > 0).map((r) => (
          <Link
            key={r.id}
            to={`/${r.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`region-pill text-sm ${r.id === regionId ? 'region-pill--active' : 'region-pill--inactive'}`}
            aria-current={r.id === regionId ? 'page' : undefined}
          >
            {r.name}
          </Link>
        ))}
      </div>

      {/* Venues */}
      {venueList.length === 0 ? (
        <div className="text-center py-20 text-[#475569]">
          <p className="text-base font-medium">이 동네에는 아직 실은 가게가 없습니다.</p>
        </div>
      ) : (
        <div className="venue-grid">
          {venueList.map((v) => (
            <VenueCard key={v.id} venue={v} />
          ))}
        </div>
      )}

      {/* 정적 쪽으로 둔 가게 — 링크만 있는 줄 */}
      {staticLinks.length > 0 && (
        <ul className="mt-6 text-base text-[#475569]">
          {staticLinks.map((s) => (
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

      {/* 메인 유입 CTA */}
      <a
        href={MAIN}
        target="_blank"
        rel="noopener noreferrer"
        className="footer-mega-cta block mt-10"
      >
        <p className="text-lg font-black mb-1">다른 동네도 함께 보기</p>
        <p className="text-sm opacity-80">놀쿨에서 보기 →</p>
      </a>

      {/* Note */}
      <div className="note-box mt-10">
        <h3 className="text-base font-bold text-[#111111] mb-2">나서기 전에</h3>
        <ul className="text-sm text-[#475569] space-y-1.5 leading-relaxed">
          <li>여는 시각은 바뀔 수 있습니다. 가는 날 전화로 확인하세요.</li>
          <li>신분증과 돌아올 차편은 집에서 챙기세요.</li>
        </ul>
      </div>

      {/* 광고주 지역 쪽 — 아래 고정 전화바(번호만 · 가게 쪽과 같은 꼴) */}
      {ad && (
        <a href={`tel:${ad.tel.replace(/-/g, '')}`} className="phone-bar flex items-center justify-center gap-3">
          <span className="text-white font-bold">{ad.tel}</span>
        </a>
      )}
    </div>
  );
}
