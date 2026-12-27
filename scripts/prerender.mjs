/**
 * Post-build prerender (순수 Node, CF 빌드 호환 — 브라우저 불필요).
 *
 * 핵심: #root 안에 ★완전 렌더된 본문 HTML★(제목·요약·본문·섹션·FAQ·결론·NAP·
 * 놀쿨 링크)을 데이터(venues.ts + venueContent.ts)에서 생성해 주입한다.
 * 클라이언트는 createRoot(=하이드레이트 아님)로 새로 렌더하므로 미스매치 0.
 * → JS 미실행 크롤러(GPTBot·ClaudeBot·Perplexity·구글 첫 크롤·소셜)가
 *   본문/FAQ/놀쿨 링크를 curl(비-JS)로 그대로 본다.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { parseVenueContent } from './lib-content.mjs';

const BASE = 'https://ff.nolcool.com';
const SITE_NAME = '여성이 편안한 밤문화';
const MAIN = 'https://nolcool.com';
const template = readFileSync('dist/index.html', 'utf8');
const venuesSrc = readFileSync('src/data/venues.ts', 'utf8');
const CONTENT = parseVenueContent('src/data/venueContent.ts');
// 정리68-2(2026-11-07) — 상위노출 정리: 다른 가게 쪽(가게 전용 사이트와 지역이 다름)은 주소·글 그대로 두고 noindex + 사이트맵에서 뺀다(dedicated/noindex-paths.json).
const NOINDEX = new Set(JSON.parse(readFileSync('dedicated/noindex-paths.json', 'utf8')).paths.map((p) => String(p).replace(/\/$/, '')));

const CAT = { night: '나이트', club: '클럽', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };

// ====== Parse venue data (full fields) ======
function field(chunk, name) {
  const m = chunk.match(new RegExp(`${name}:\\s*'((?:[^'\\\\]|\\\\.)*)'`));
  return m ? m[1].replace(/\\n/g, '\n').replace(/\\'/g, "'") : '';
}
function parseVenues() {
  const results = [];
  const re = /\{\s*id:\s*'([^']+)',\s*name:\s*'([^']*)',\s*region:\s*'([^']+)',\s*area:\s*'([^']*)',\s*seoArea:\s*'([^']*)'/g;
  let m;
  while ((m = re.exec(venuesSrc)) !== null) {
    const id = m[1], name = m[2], region = m[3], area = m[4], seoArea = m[5];
    const idx = venuesSrc.indexOf(`id: '${id}'`);
    const chunk = venuesSrc.slice(idx, idx + 1000);
    const catMatch = chunk.match(/category:\s*'([^']*)'/);
    const keyword = field(chunk, 'keyword') || (seoArea + '나이트 ' + name);
    const category = catMatch ? catMatch[1] : 'night';
    const phone = field(chunk, 'phone');
    const address = field(chunk, 'address');
    const hours = field(chunk, 'hours');
    const description = field(chunk, 'description');
    const contact = field(chunk, 'contact');
    const cardHook = field(chunk, 'card_hook');
    const tagsM = chunk.match(/tags:\s*\[([^\]]*)\]/);
    const tags = tagsM ? [...tagsM[1].matchAll(/'([^']*)'/g)].map((x) => x[1]) : [];

    const prefix = region + '-';
    const slug = id.startsWith(prefix) ? id.slice(prefix.length) : id;
    const path = `/${region}/${slug}`;
    results.push({ id, name, region, area, seoArea, keyword, category, phone, address, hours, description, contact, cardHook, tags, path });
  }
  return results;
}

function getHook(venueId) {
  const hookStart = venuesSrc.indexOf('const seoHooks');
  const hookEnd = venuesSrc.indexOf('const seoDescriptions');
  const hookSection = venuesSrc.slice(hookStart, hookEnd);
  const hm = hookSection.match(new RegExp(`'${venueId}':\\s*'([^']*)'`));
  return hm ? hm[1] : '';
}
function getDesc(venueId) {
  const descStart = venuesSrc.indexOf('const seoDescriptions');
  const descSection = venuesSrc.slice(descStart);
  const dm = descSection.match(new RegExp(`'${venueId}':\\s*'([^']*)'`));
  return dm ? dm[1] : '';
}
function getRegionName(regionId) {
  const rm = venuesSrc.match(new RegExp(`id:\\s*'${regionId}',\\s*name:\\s*'([^']*)'`));
  return rm ? rm[1] : regionId;
}

function S(u) { return u.endsWith('/') ? u : u + '/'; }
function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
const len = (s) => [...String(s)].length;

// 본문 텍스트 → 단락 <p> (빈 줄 = 단락 구분)
function para(text) {
  return String(text).split(/\n{2,}/)
    .map((p) => p.trim().replace(/\n+/g, ' '))
    .filter(Boolean)
    .map((p) => `<p>${escHtml(p)}</p>`)
    .join('');
}

// meta 120~160자 보장 (실 토큰만 사용, 창작 0). 헤드가 페이지마다 달라 중복 없음.
const META_PAD = [
  '가는 길과 여는 시간, 예약할 때 물어볼 말을 정리했습니다.',
  '가기 전에 읽고 일행과 만날 시간을 정해 두세요.',
  '확인되지 않은 시간은 그렇다고 적어 두었습니다.',
];
function finalizeMeta(base, extras = []) {
  let s = String(base).trim().replace(/\s+/g, ' ');
  const pool = [...extras, ...META_PAD];
  let i = 0;
  while (len(s) < 120 && i < pool.length) { s = (s + ' ' + pool[i].trim()).replace(/\s+/g, ' '); i++; }
  if (len(s) > 160) {
    s = [...s].slice(0, 159).join('').replace(/[\s,·—\-]+$/, '') + '…';
  }
  return s;
}

const napLink = (label) =>
  `<p><a href="${MAIN}" target="_blank" rel="noopener noreferrer">놀쿨에서 ${escHtml(label)} 실시간 순위·더 많은 정보 보기 →</a></p>`;

function parseHours(h) {
  if (!h || h === '별도문의') return null;
  const m = h.match(/(AM|PM)\s*(\d{1,2}):(\d{2})\s*[~\-]\s*(AM|PM)\s*(\d{1,2}):(\d{2})/i);
  if (!m) return null;
  const to24 = (ap, hh) => { hh = +hh; ap = ap.toUpperCase(); if (ap === 'PM' && hh !== 12) hh += 12; if (ap === 'AM' && hh === 12) hh = 0; return hh; };
  const o = String(to24(m[1], m[2])).padStart(2, '0') + ':' + m[3];
  const c = String(to24(m[4], m[5])).padStart(2, '0') + ':' + m[6];
  return `Mo-Su ${o}-${c}`;
}

// ====== Body builders (SSR content into #root) ======
function venueBody(v) {
  const c = CONTENT[v.id] || {};
  const region = getRegionName(v.region);
  const summary = c.summary?.length
    ? `<h2>${escHtml(v.keyword)} 핵심 요약</h2><ul>${c.summary.map((s) => `<li>${escHtml(s)}</li>`).join('')}</ul>` : '';
  const intro = c.intro ? `<h2>${escHtml(v.keyword)} 이용 가이드</h2>${para(c.intro)}` : '';
  const secs = (c.sections || []).map((s) => `<h3>${escHtml(s.title)}</h3>${para(s.body)}`).join('');
  const qp = c.quickPlan?.decision
    ? `<h2>${escHtml(v.keyword)} 30초 플랜</h2><p>${escHtml(c.quickPlan.decision)}</p>` +
      (c.quickPlan.scenarios?.length ? `<ul>${c.quickPlan.scenarios.map((s) => `<li>${escHtml(s)}</li>`).join('')}</ul>` : '') +
      (c.quickPlan.costNote ? `<p>${escHtml(c.quickPlan.costNote)}</p>` : '') : '';
  const faq = c.faq?.length
    ? `<h2>${escHtml(v.keyword)} 자주 묻는 질문</h2><dl>${c.faq.map((f) => `<dt>${escHtml(f.q)}</dt><dd>${escHtml(f.a)}</dd>`).join('')}</dl>` : '';
  const concl = c.conclusion ? `<h2>${escHtml(v.keyword)} 마무리</h2>${para(c.conclusion)}` : '';
  const nap = [];
  if (v.address) nap.push(`<li><strong>주소</strong> ${escHtml(v.address)}</li>`);
  if (v.hours && v.hours !== '별도문의') nap.push(`<li><strong>영업시간</strong> ${escHtml(v.hours)}</li>`);
  if (v.phone && v.phone !== '별도문의') nap.push(`<li><strong>연락처</strong> ${escHtml(v.phone)}${v.contact ? ' (' + escHtml(v.contact) + ')' : ''}</li>`);
  const inq = inquiryCards[v.id];
  const ad = venueAds[v.id];
  if (ad) {
    nap.push(`<li><strong>연락처</strong> ${escHtml(ad.tel)}</li>`);   // 화면(VenueDetailPage InfoRow)과 같은 글자 꼴 — 전화 링크는 아래 고정 전화바 하나
    nap.push(`<li><strong>문의</strong> 담당 ${escHtml(ad.nick)}</li>`);
  } else if (inq) nap.push(`<li><strong>문의</strong> ${escHtml(inq.text)}</li>`);
  const card = ad || inq;
  const inqImg = card ? `\n<img src="${escAttr(card.card)}" width="1200" height="1200" alt="${escAttr(card.alt)}" style="max-width:100%;height:auto" />` : '';
  const adMark = ad ? '<p><span class="text-xs font-bold px-2 py-0.5 rounded bg-[#222] text-white">예약담당</span></p>\n' : '';
  const adBar = ad ? `\n<a href="${telHref(ad.tel)}" class="phone-bar flex items-center justify-center gap-3"><span class="text-white font-bold">${escHtml(ad.tel)}</span></a>` : '';
  const napBlock = nap.length ? `<h2>${escHtml(v.keyword)} 위치·이용 안내</h2><ul>${nap.join('')}</ul>` : '';
  // 관련 업소(실연관: 같은 지역 + 같은 유형) — dead-end 방지·페이지간 이동
  const sameRegion = linkVenues.filter((x) => x.region === v.region && x.id !== v.id).slice(0, 4);
  const sameCat = linkVenues.filter((x) => x.category === v.category && x.region !== v.region && x.id !== v.id).slice(0, 4);
  const relRegion = sameRegion.length ? `<h2>${escHtml(region)} 다른 업소</h2>${listLinks(sameRegion)}` : '';
  const relCat = sameCat.length ? `<h2>다른 지역 ${escHtml(CAT[v.category] || '')} 추천</h2>${listLinks(sameCat)}` : '';
  return `<nav aria-label="breadcrumb"><a href="${S(BASE)}" target="_blank" rel="noopener noreferrer">홈</a> / <a href="${S(BASE + '/' + v.region)}" target="_blank" rel="noopener noreferrer">${escHtml(region)}</a> / <span>${escHtml(v.keyword)}</span></nav>
${adMark}<h1>${escHtml(v.keyword)}</h1>${repLinkHtml(v.path)}${inqImg}
<p>${escHtml(v.description)}</p>${v.cardHook ? para(v.cardHook) : ''}
${summary}${intro}${secs}${qp}${faq}${concl}${napBlock}${relRegion}${relCat}
${napLink(v.keyword)}${adBar}`;
}

function listLinks(items) {
  return `<ul>${items.map((v) => `<li><a href="${S(BASE + v.path)}" target="_blank" rel="noopener noreferrer">${escHtml(v.keyword)}</a> — ${escHtml(v.area)} ${escHtml(CAT[v.category] || '')}</li>`).join('')}</ul>`;
}
// 전용22-8(2026-10-07) — 앱 자료에서 빼고 정적 쪽으로 둔 가게(src/data/staticVenueLinks.ts)는
// 「링크만 있는 줄」로 목록·추천·곳 수에 남긴다(닉네임·번호·그림 0). 빼기 전 venues.ts 의 그 자리(after 가게 바로 뒤)에
// 끼워 linkVenues 를 만든다 → 다른 쪽(지역·유형·전체 목록 · 가게 쪽의 「다른 업소」「다른 지역 추천」)의 HTML 이 빼기 전과 같다.
// 쪽을 만드는 루프(가게 쪽 · 사이트맵)는 venues 그대로 쓴다 — 정적 쪽은 public/ 의 손 파일이 그대로 dist 로 간다.
const staticLinks = [...readFileSync('src/data/staticVenueLinks.ts', 'utf8')
  .matchAll(/\{\s*region:\s*"([^"]+)",\s*name:\s*"([^"]*)",\s*tail:\s*"([^"]*)",\s*href:\s*"([^"]*)",\s*category:\s*"([^"]*)",\s*area:\s*"([^"]*)",\s*after:\s*"([^"]*)"\s*\}/g)]
  .map((m) => ({ region: m[1], name: m[2], tail: m[3], href: m[4], category: m[5], area: m[6], after: m[7] }));
// 일산31-3(2026-10-12) — 「광고문의」 카드(src/data/inquiryCards.ts): 광고주가 없는 가게 쪽의 맨 위 그림 · og:image · 구조화 데이터 그림 · 「문의」 줄.
// 목록·추천은 그대로(다른 쪽 HTML 변화 0) — 그 가게 쪽 하나만 바뀐다.
const inquiryCards = Object.fromEntries([...readFileSync('src/data/inquiryCards.ts', 'utf8')
  .matchAll(/\{\s*id:\s*"([^"]+)",\s*card:\s*"([^"]+)",\s*text:\s*"([^"]*)",\s*alt:\s*"([^"]*)"\s*\}/g)]
  .map((m) => [m[1], { card: m[2], text: m[3], alt: m[4] }]));
// 일산83-1(2026-11-15) — 광고주 세트(src/data/venueAds.ts): 그 가게 쪽 하나에만 카드 · og · 구조화 데이터 그림과 전화 · 「광고」 표시 ·
// 연락처 · 문의(담당) 줄 · 아래 고정 전화바(번호만). 목록·추천·홈은 그대로(가게 자료의 phone 칸을 쓰지 않는다 — 다른 쪽 HTML 변화 0).
const adSrc = readFileSync('src/data/venueAds.ts', 'utf8');
const venueAds = Object.fromEntries([...adSrc
  .matchAll(/\{\s*id:\s*"([^"]+)",\s*card:\s*"([^"]+)",\s*nick:\s*"([^"]+)",\s*tel:\s*"([^"]+)",\s*alt:\s*"([^"]*)"\s*\}/g)]
  .map((m) => [m[1], { card: m[2], nick: m[3], tel: m[4], alt: m[5] }]));
if ((adSrc.match(/\{\s*id:\s*"/g) || []).length !== Object.keys(venueAds).length) throw new Error('venueAds: 칸 순서(id, card, nick, tel, alt)가 다른 줄이 있음 — 읽지 못한 줄은 쪽에서 빠진다');
for (const id of Object.keys(venueAds)) if (inquiryCards[id]) throw new Error(`venueAds: ${id} 가 inquiryCards.ts 에도 있음 — 광고주 쪽은 광고문의 카드에 두지 않는다`);
const telHref = (tel) => `tel:${tel.replace(/-/g, '')}`;
// 네이버70-1(2026-11-08) — 같은 가게 대표 쪽이 다른 사이트에 있는 겹침 쪽(src/data/repLinks.ts): h1 바로 뒤에 대표 쪽 링크 한 줄.
// 검색 제외는 dedicated/noindex-paths.json 이 맡는다 — 링크 줄이 있는 쪽이 그 목록에 없으면 빌드를 멈춘다.
const repLinks = Object.fromEntries([...readFileSync('src/data/repLinks.ts', 'utf8')
  .matchAll(/\{\s*path:\s*"([^"]+)",\s*name:\s*"([^"]+)",\s*href:\s*"([^"]+)",\s*label:\s*"([^"]+)",\s*tail:\s*"([^"]*)"\s*\}/g)]
  .map((m) => [m[1], { name: m[2], href: m[3], label: m[4], tail: m[5] }]));
for (const p of Object.keys(repLinks)) if (!NOINDEX.has(p)) throw new Error(`repLinks: ${p} 가 dedicated/noindex-paths.json 에 없음 — 겹침 쪽은 검색 제외가 먼저`);
const repLinkHtml = (p) => {
  const r = repLinks[String(p).replace(/\/$/, '')];
  return r ? `\n<p class="zq-replink" data-r="replink" style="margin:6px 0 16px;font-size:.95rem;line-height:1.7">${escHtml(r.name)} 안내는 <a href="${escAttr(r.href)}">${escHtml(r.label)}</a>로 옮겨 정리했습니다. ${escHtml(r.tail)}</p>` : '';
};
const ogImageOf = (v) => (venueAds[v.id] ? `${BASE}${venueAds[v.id].card}` : inquiryCards[v.id] ?`${BASE}${inquiryCards[v.id].card}` : `${BASE}/og/${v.id === 'daejeon-won-night' ? 'daejeon-won-night-v2' : v.id}.jpg`);
function buildLinkVenues(list) {
  const out = [...list];
  for (const s of staticLinks) {
    if (!s.href.startsWith(BASE + '/')) throw new Error(`staticVenueLinks: 주소가 ${BASE}/ 로 시작하지 않음 — ${s.href}`);
    const at = out.findIndex((x) => x.id === s.after);
    if (at < 0) throw new Error(`staticVenueLinks: after 가게를 venues.ts 에서 못 찾음 — ${s.after}`);
    out.splice(at + 1, 0, { id: 'static:' + s.href, region: s.region, category: s.category, keyword: s.name, area: s.area, path: s.href.slice(BASE.length) });
  }
  return out;
}
function regionBody(regionId, desc, list) {
  const name = getRegionName(regionId);
  // 전체57-1(2026-10-25) — 광고문의 카드가 있는 지역 쪽만 h1 바로 뒤에 카드 그림(그 밖의 지역 쪽은 앞 판과 같다)
  // 2026-12-06 — 광고주 세트가 있는 지역 쪽(src/data/venueAds.ts · id = 지역 id): 가게 쪽(venueBody)과 같은 카드 · 「광고」 · 연락처 · 문의 줄 · 고정 전화바(번호만)
  const ad = venueAds[regionId];
  const inq = ad || inquiryCards[regionId];
  const inqImg = inq ? `\n<img src="${escAttr(inq.card)}" width="1200" height="1200" alt="${escAttr(inq.alt)}" style="max-width:100%;height:auto" />` : '';
  const adMark = ad ? '<p><span class="text-xs font-bold px-2 py-0.5 rounded bg-[#222] text-white">예약담당</span></p>\n' : '';
  const adInfo = ad ? `\n<ul><li><strong>연락처</strong> ${escHtml(ad.tel)}</li><li><strong>문의</strong> 담당 ${escHtml(ad.nick)}</li></ul>` : '';
  const adBar = ad ? `\n<a href="${telHref(ad.tel)}" class="phone-bar flex items-center justify-center gap-3"><span class="text-white font-bold">${escHtml(ad.tel)}</span></a>` : '';
  return `${adMark}<h1>${escHtml(name)} 나이트·클럽</h1>${repLinkHtml('/' + regionId)}${inqImg}${adInfo}${para(desc)}
<h2>${escHtml(name)} 업소 목록 (${list.length}곳)</h2>${listLinks(list)}
${napLink(name + ' 밤문화')}${adBar}`;
}
function categoryBody(label, key, desc, list) {
  return `<h1>전국 ${escHtml(label)} 전체보기</h1>${para(desc)}
<h2>${escHtml(label)} 업소 (${list.length}곳)</h2>${listLinks(list)}
${napLink('전국 ' + label)}`;
}
function guideBody(h1, intro) {
  return `<h1>${escHtml(h1)}</h1>${para(intro)}
${napLink(h1)}`;
}
function homeBody(allVenues, regionsList) {
  const top = allVenues.slice(0, 12);
  return `<h1>놀쿨 — 전국 나이트·클럽·라운지·룸·요정·호빠 TOP ${allVenues.length}</h1>
<p>강남부터 부산·울산까지 전국 ${allVenues.length}곳을 현장 검증해 분위기·실장 연락처·위치·이용 안내를 한곳에 정리했습니다. 오늘 갈 곳을 지역과 카테고리로 빠르게 비교하세요.</p>
<h2>카테고리</h2><ul>${categoryPages.map((c) => `<li><a href="${S(BASE + c.path)}" target="_blank" rel="noopener noreferrer">전국 ${escHtml(c.label)}</a></li>`).join('')}</ul>
<h2>지역별 바로가기</h2><ul>${regionsList.map((r) => `<li><a href="${S(BASE + '/' + r)}" target="_blank" rel="noopener noreferrer">${escHtml(getRegionName(r))}</a></li>`).join('')}</ul>
<h2>추천 업소</h2>${listLinks(top)}
${napLink('전국 업소')}`;
}

// 모든 페이지 공통 내부 내비 (dead-end/orphan 0 보장 — 홈·카테고리·허브 상호링크)
function siteNav() {
  const cats = categoryPages.map((c) => `<a href="${S(BASE + c.path)}" target="_blank" rel="noopener noreferrer">전국 ${escHtml(c.label)}</a>`).join(' · ');
  const hubs = [['/venues', '전체 업소'], ['/ranking', '인기 랭킹'], ['/map', '지역별 찾기'], ['/magazine', '매거진'], ['/events', '이벤트'], ['/quiz', '밤문화 MBTI'], ['/safety', '안전 가이드'], ['/community', '커뮤니티'], ['/community/guidelines', '가이드라인']]
    .map(([p, l]) => `<a href="${S(BASE + p)}" target="_blank" rel="noopener noreferrer">${escHtml(l)}</a>`).join(' · ');
  return `<nav aria-label="사이트 메뉴"><a href="${S(BASE)}" target="_blank" rel="noopener noreferrer">놀쿨 홈</a> · ${cats} · ${hubs}</nav>`;
}

// 사이트92-1(2026-12-23) — 화면 바닥글(components/Layout.tsx)에 있는 19세 안내 · 고지 · 문의 줄을 미리 만든 HTML 에도 같은 글로 둔다(로봇과 사람이 같은 것을 봄 · 홈 제외)
const SITE_NOTICE = readFileSync('src/data/siteNotice.ts', 'utf8').match(/SITE_NOTICE = "([^"]+)"/)[1];
function siteFoot() {
  return `<footer><p>본 사이트는 만 19세 이상 이용 가능합니다.</p><p>${escHtml(SITE_NOTICE)}</p><p>광고문의 카톡 besta12</p></footer>`;
}

// ====== generateHTML ======
function generateHTML(opts) {
  const { title, description, ogImage, jsonLd, bodyHtml } = opts;
  const canonical = S(opts.canonical);
  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escHtml(title)}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${escAttr(description)}"`);
  html = html.replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${escAttr(canonical)}"`);
  html = html.replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${escAttr(title)}"`);
  html = html.replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${escAttr(description)}"`);
  html = html.replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${escAttr(canonical)}"`);
  if (opts.noindex) html = html.replace(/<meta name="robots" content="[^"]*"/, '<meta name="robots" content="noindex, follow"');
  if (ogImage) html = html.replace(/<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="${escAttr(ogImage)}"`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*"/, `<meta name="twitter:title" content="${escAttr(title)}"`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*"/, `<meta name="twitter:description" content="${escAttr(description)}"`);
  if (ogImage) html = html.replace(/<meta name="twitter:image" content="[^"]*"/, `<meta name="twitter:image" content="${escAttr(ogImage)}"`);
  // 일산31-3 — 카드가 png 인 쪽(광고문의 카드)은 그림 종류·대체 글도 그 카드에 맞춘다(그 밖의 쪽은 틀 값 그대로)
  if (ogImage && /\.png$/i.test(ogImage)) html = html.replace(/<meta property="og:image:type" content="[^"]*"/, '<meta property="og:image:type" content="image/png"');
  if (opts.ogImageAlt) html = html.replace(/<meta property="og:image:alt" content="[^"]*"/, `<meta property="og:image:alt" content="${escAttr(opts.ogImageAlt)}"`);
  if (jsonLd) {
    const ldScripts = jsonLd.map((ld) => `<script type="application/ld+json">${JSON.stringify(ld)}</script>`).join('\n    ');
    html = html.replace('</head>', `    ${ldScripts}\n  </head>`);
  }
  const inner = (bodyHtml || '') + siteNav() + siteFoot();
  html = html.replace('<div id="root"></div>', `<div id="root">${inner}</div>`);
  return html;
}

function writePage(path, html) {
  const dir = `dist${path}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, html);
}

// ====== Generate ======
const venues = parseVenues();
const linkVenues = buildLinkVenues(venues); // 목록·추천·곳 수 전용(정적 쪽으로 둔 가게의 링크 줄 포함)
const regions = [...new Set(venues.map((v) => v.region))];
for (const p of Object.keys(repLinks)) if (!venues.some((v) => v.path === p) && !regions.some((r) => '/' + r === p)) throw new Error(`repLinks: 쪽을 못 찾음 — ${p}`);
let count = 0;

const categoryPages = [
  { path: '/clubs', label: '클럽', key: 'club' },
  { path: '/nights', label: '나이트', key: 'night' },
  { path: '/lounges', label: '라운지', key: 'lounge' },
  { path: '/rooms', label: '룸', key: 'room' },
  { path: '/yojeong', label: '요정', key: 'yojeong' },
  { path: '/hoppa', label: '호빠', key: 'hoppa' },
];

// Home
{
  const desc = finalizeMeta(
    '놀쿨에서 전국 나이트와 클럽, 라운지, 룸, 요정, 호빠 ' + linkVenues.length + '곳을 시간으로 고르세요.',
    ['초저녁에 여는 곳과 새벽까지 여는 곳, 금·토에만 여는 곳을 동네별로 나눠 놓았습니다. 막차 전에 나올지 첫차를 탈지부터 정하면 고르기 쉽습니다.']
  );
  let html = template;
  html = html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${escAttr(desc)}"`);
  html = html.replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${escAttr(desc)}"`);
  html = html.replace(/<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="${BASE}/og/default.jpg"`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*"/, `<meta name="twitter:image" content="${BASE}/og/default.jpg"`);
  html = html.replace('<div id="root"></div>', `<div id="root">${homeBody(linkVenues, regions)}${siteNav()}</div>`);
  writeFileSync('dist/index.html', html);
  count++;
}

// /venues
{
  const desc = finalizeMeta(
    '강남에서 울산까지 가게 이름을 한 줄로 모았습니다. 동네와 업종으로 걸러 보고, 이른 저녁에 여는 곳과 자정이 지나야 붐비는 곳을 나눠 고르세요.',
    ['여는 시간이 확인된 곳은 적어 두었고 나머지는 물어보라고 표시했습니다. 모두 ' + linkVenues.length + '곳입니다.']
  );
  writePage('/venues', generateHTML({
    title: `나이트·클럽 ${linkVenues.length}곳, 만날 시간으로 고르기`,
    description: desc, canonical: `${BASE}/venues`,
    bodyHtml: guideBody('전체 업소 목록', '강남부터 울산까지 전국 ' + linkVenues.length + '곳을 지역·분위기·실장·카테고리로 비교하세요.') + listLinks(linkVenues),
  }));
  count++;
}

// Region pages
const regionSeoSrc = readFileSync('src/data/regionSeo.ts', 'utf8');
const regionMeta = {};
for (const m of regionSeoSrc.matchAll(/'([a-z0-9-]+)':\s*\{\s*title:\s*"([^"]*)",\s*desc:\s*"([^"]*)"/g)) {
  regionMeta[m[1]] = { title: m[2], desc: m[3] };
}
for (const regionId of regions) {
  // 2026-12-23 — 정적으로 둔 지역 쪽(public/<지역>/index.html · 지금 busan)은 빌드가 그대로 옮긴 파일을 쓴다(앱 지역 쪽으로 덮지 않음 · 사이트맵에는 그대로 들어감)
  if (existsSync(`public/${regionId}/index.html`)) { count++; continue; }
  const name = getRegionName(regionId);
  const meta = regionMeta[regionId] || { title: `${name} 밤문화 가이드`, desc: `${name} 지역 밤문화 정보를 정리했습니다.` };
  const list = linkVenues.filter((v) => v.region === regionId);
  const desc = finalizeMeta(meta.desc, [`${name}에서 만날 역과 시간을 먼저 정하고 고르세요.`]);
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: S(BASE) },
      { '@type': 'ListItem', position: 2, name: name, item: S(`${BASE}/${regionId}`) },
    ],
  };
  // 전체57-1(2026-10-25) — 광고문의 카드가 있는 지역 쪽: og:image(·twitter·종류·대체 글) + 구조화 데이터 그림을 그 카드로
  // 2026-12-06 — 광고주 세트가 있는 지역 쪽(venueAds 의 지역 id)은 그 광고주 카드가 먼저
  const inqR = venueAds[regionId] || inquiryCards[regionId];
  const jsonLdR = [breadcrumb];
  if (inqR) jsonLdR.push({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: meta.title, url: S(`${BASE}/${regionId}`), image: `${BASE}${inqR.card}` });
  writePage(`/${regionId}`, generateHTML({
    title: meta.title, description: desc, canonical: `${BASE}/${regionId}`, noindex: NOINDEX.has(`/${regionId}`),
    ogImage: inqR ? `${BASE}${inqR.card}` : undefined, ogImageAlt: inqR?.alt,
    jsonLd: jsonLdR, bodyHtml: regionBody(regionId, meta.desc, list),
  }));
  count++;
}

// Category pages
const catSrc = readFileSync('src/pages/CategoryPage.tsx', 'utf8');
const catMeta = {};
for (const m of catSrc.matchAll(/(\w+):\s*\{\s*label:\s*'[^']*',\s*plural:\s*'[^']*',\s*title:\s*'([^']*)',\s*desc:\s*'([^']*)'/g)) {
  catMeta[m[1]] = { title: m[2], desc: m[3] };
}
for (const cp of categoryPages) {
  const list = linkVenues.filter((v) => v.category === cp.key);
  const meta = catMeta[cp.key] || { title: `전국 ${cp.label}`, desc: `전국 ${cp.label} ${list.length}곳 현장 검증.` };
  const desc = finalizeMeta(meta.desc, [`전국 ${cp.label} ${list.length}곳을 동네별로 나눠 놓았습니다.`]);
  writePage(cp.path, generateHTML({
    title: meta.title, description: desc, canonical: `${BASE}${cp.path}`,
    ogImage: `${BASE}/og/category-${cp.key}.jpg`,
    bodyHtml: categoryBody(cp.label, cp.key, meta.desc, list),
  }));
  count++;
}

// Static guide pages
const guides = [
  { path: '/quiz', title: `클럽과 라운지, 나는 어느 쪽일까? 열 가지 물음`, h1: '밤문화 MBTI',
    base: '시끄러운 게 좋은지 조용한 게 좋은지, 몇 시에 집에 가고 싶은지 열 번만 고르면 됩니다. 클럽과 나이트, 라운지, 룸 가운데 내게 맞는 쪽을 알려 주고, 그 답에 맞는 동네 가게 목록으로 이어집니다. 친구와 답을 견줘 보세요.',
    extra: [],
    intro: '10개 질문으로 알아보는 나의 밤문화 유형. 클럽이 맞는지 라운지가 맞는지, 룸이 편한지 답만 고르면 성향이 나옵니다. 결과에 맞는 전국 업소까지 바로 추천해 드리니 오늘 어디서 놀지 1분이면 정해집니다.' },
  { path: '/safety', title: `술 마신 밤, 집에 가기 전에 볼 번호와 계산기`, h1: '안전 가이드',
    base: '몇 잔을 마셨는지 넣으면 언제쯤 깨는지 어림해 볼 수 있습니다. 경찰 112와 구급 119, 여성긴급전화 1366, 대리운전 번호를 한 화면에 모았습니다. 계산은 어림값이니 한 잔이라도 마셨다면 운전대는 잡지 마세요.',
    extra: [],
    intro: '즐거운 밤도 안전이 먼저입니다. 혈중 알코올 음주 계산기로 상태를 점검하고, 24시간 긴급 연락처와 대리운전·콜택시 번호를 한 화면에 모았습니다. 무리하지 않고 집까지 무사히 돌아가는 방법을 미리 챙겨 두세요.' },
  { path: '/magazine', title: `강남과 홍대 중 어디부터? 처음 가는 밤 읽을거리`, h1: '매거진',
    base: '강남이 맞을지 홍대가 맞을지, 나이트가 처음이면 무엇부터 아는 게 좋은지, 룸과 요정은 어떻게 다른지. 가기 전날 밤에 읽기 좋은 세 가지 이야기를 모았습니다. 마음에 드는 동네가 생기면 가게 목록으로 이어서 보세요.',
    extra: [],
    intro: '현장 경험을 바탕으로 정리한 밤문화 가이드입니다. 강남과 홍대 중 어디부터 갈지, 나이트 초보가 알아둘 점, 룸과 요정의 차이까지 직접 다녀본 시선으로 비교하고 분석했습니다. 처음이라도 감을 잡고 움직일 수 있습니다.' },
  { path: '/ranking', title: `어디로 갈지 못 정한 밤, 스무 곳부터 훑어보기`, h1: '인기 랭킹 TOP 20',
    base: '나이트와 클럽, 라운지, 룸, 요정에서 스무 곳을 뽑아 한 줄로 놓았습니다. 동네와 업종을 보고 끌리는 이름을 누르면 가는 길과 여는 시간으로 이어집니다. 오늘 모이는 역에서 가까운 곳부터 좁혀 보세요.',
    extra: [],
    intro: '실장 연결이 가능한 업소를 우선으로, 전국 나이트·클럽·라운지·룸·요정 인기 업소를 순위로 정리했습니다. 지금 가장 많이 찾는 곳이 어디인지 한눈에 비교하고, 마음에 드는 업소의 상세 정보와 연락 방법까지 바로 확인하세요.' },
  { path: '/events', title: `금요일과 토요일, 밤은 언제부터 달아오를까`, h1: '이벤트 캘린더',
    base: '요일마다 밤이 어떻게 다른지 달력으로 봅니다. 금요일과 토요일에 사람이 모이는 때, 평일에 한가하게 놀기 좋은 때를 견줘 보고 약속 날짜를 고르세요. 가게마다 여는 날이 다르니 출발 전에 한 번 더 물어보세요.',
    extra: [],
    intro: '금요 나이트 피크타임, 토요 클럽 DJ 파티, 평일 이벤트까지 전국 밤문화 주요 일정을 한눈에 모았습니다. 요일과 시간대별로 분위기가 어떻게 달라지는지 미리 확인하고, 오늘 어디서 놀지 동선을 짜는 데 활용하세요.' },
  { path: '/map', title: `오늘 만날 동네만 고르세요, 가까운 가게 찾기`, h1: '지역별 업소 찾기',
    base: '서울과 경기, 부산, 대구, 광주, 대전까지 동네 이름을 누르면 그 동네 가게만 나옵니다. 약속 장소가 정해졌다면 가장 빠른 길입니다. 가게를 누르면 주소와 여는 시간, 예약할 때 물어볼 말로 이어집니다.',
    extra: [],
    intro: '지역만 고르면 끝입니다. 전국 나이트·클럽·라운지·룸·요정을 지역별로 모아 두어, 내 주변이나 가려는 동네의 업소를 빠르게 찾을 수 있습니다. 각 업소의 분위기와 실장 연결 방법, 위치까지 한 번에 확인하고 오늘 갈 곳을 정하세요.' },
  { path: '/community', title: `다녀온 이야기와 같이 갈 사람, 여기에 적어요`, h1: '커뮤니티',
    base: '어디가 좋았는지, 누구와 가면 재밌는지 회원들이 적는 곳입니다. 가기 전에 궁금한 것을 물어봐도 되고, 다녀온 뒤에 한 줄 남겨도 됩니다. 처음이라면 지켜야 할 약속부터 읽고 편하게 글을 써 보세요.',
    extra: [],
    intro: '전국 밤문화 솔직 후기와 꿀팁, 파티 모집까지 진짜 경험한 사람들의 이야기를 나누는 공간입니다. 광고가 아니라 실제로 다녀온 사람들의 생생한 코멘트를 먼저 확인하고, 궁금한 점이 있으면 편하게 물어보세요.' },
  { path: '/community/guidelines', title: `글쓰기 전에 읽는 약속, 이런 글은 지웁니다`, h1: '커뮤니티 가이드라인',
    base: '욕설과 거짓 정보, 다른 사람을 괴롭히는 글은 지웁니다. 어떤 글이 괜찮고 어떤 글이 안 되는지, 신고는 어떻게 하는지 짧게 적었습니다. 서로 얼굴을 모르는 곳이라 더 조심해야 할 것도 함께 담았으니 먼저 읽어 주세요.',
    extra: [],
    intro: '서로 존중하는 커뮤니티를 위한 가이드라인입니다. 욕설과 허위정보, 불법광고는 삭제되며 건강한 밤문화 이야기만 남깁니다. 모두가 편하게 정보를 나눌 수 있는 공간이 되도록 함께 지켜 주세요. 신고는 운영진이 빠르게 확인합니다.' },
];
for (const g of guides) {
  writePage(g.path, generateHTML({
    title: g.title, description: finalizeMeta(g.base, g.extra),
    canonical: `${BASE}${g.path}`, bodyHtml: guideBody(g.h1, g.intro),
  }));
  count++;
}

// Venue detail pages
for (const v of venues) {
  const hook = getHook(v.id);
  const desc0 = getDesc(v.id);
  const title = `${v.keyword}${hook ? ' — ' + hook : ''}`;
  const c = CONTENT[v.id] || {};
  const description = finalizeMeta(desc0, [
    `${v.keyword} 가는 길과 여는 시간, 예약할 때 물어볼 말을 정리했습니다.`,
    `방문 전 ${v.keyword} 정보를 확인하고 ${v.seoArea} ${CAT[v.category] || ''} 중에서 비교해 보세요.`,
  ]);

  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: S(BASE) },
      { '@type': 'ListItem', position: 2, name: getRegionName(v.region), item: S(`${BASE}/${v.region}`) },
      { '@type': 'ListItem', position: 3, name: v.keyword, item: S(`${BASE}${v.path}`) },
    ],
  };
  const localBusiness = {
    '@context': 'https://schema.org', '@type': 'NightClub',
    name: v.keyword, url: S(`${BASE}${v.path}`), image: ogImageOf(v),
  };
  if (v.description) localBusiness.description = v.description;
  if (v.phone && v.phone !== '별도문의') localBusiness.telephone = v.phone;
  if (venueAds[v.id]) localBusiness.telephone = `+82-${venueAds[v.id].tel.slice(1)}`;   // 일산83-1 — 광고주 쪽(이 사이트 광고주 쪽과 같은 +82 꼴)
  if (v.address) localBusiness.address = { '@type': 'PostalAddress', streetAddress: v.address, addressLocality: v.area, addressCountry: 'KR' };
  const oh = parseHours(v.hours);
  if (oh) localBusiness.openingHours = oh;

  const jsonLd = [breadcrumb, localBusiness];
  if (c.faq?.length) {
    jsonLd.push({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: c.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }

  writePage(v.path, generateHTML({
    title, description, canonical: `${BASE}${v.path}`, noindex: NOINDEX.has(v.path),
    ogImage: ogImageOf(v), ogImageAlt: venueAds[v.id]?.alt ?? inquiryCards[v.id]?.alt, jsonLd, bodyHtml: venueBody(v),
  }));
  count++;
}

// 404 (noindex)
{
  let html = template;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>페이지를 찾을 수 없습니다 | ${SITE_NAME}</title>`);
  html = html.replace(/<meta name="robots" content="[^"]*"/, '<meta name="robots" content="noindex, follow"');
  html = html.replace(/\s*<link rel="canonical" href="[^"]*"\s*\/>/, '');
  html = html.replace('<div id="root"></div>', `<div id="root"><h1>페이지를 찾을 수 없습니다</h1><p>요청하신 페이지가 없거나 이동되었습니다. <a href="${S(BASE)}" target="_blank" rel="noopener noreferrer">놀쿨 홈</a>에서 다시 찾아 주세요.</p></div>`);
  writeFileSync('dist/404.html', html);
  count++;
}

// sitemap.xml
{
  const staticPaths = ['/', '/venues', ...categoryPages.map((c) => c.path), '/quiz', '/safety', '/magazine', '/ranking', '/events', '/map', '/community', '/community/guidelines'];
  const all = [...staticPaths, ...regions.map((r) => `/${r}`), ...venues.map((v) => v.path)].filter((p) => !NOINDEX.has(p));   // 정리68-2 — noindex 쪽은 사이트맵에서 뺌
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜(새벽에 하루 이르게 적히던 것)
  const NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
  const urls = all.map((p) => {
    const loc = p === '/' ? `${BASE}/` : `${BASE}${p}/`;
    const priority = p === '/' ? '1.0' : venues.some((v) => v.path === p) ? '0.8' : '0.6';
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${NS}">\n${urls}\n</urlset>\n`;
  writeFileSync('dist/sitemap.xml', xml);
  writeFileSync('public/sitemap.xml', xml);
  count++;
  console.log(`Sitemap: ${all.length} URLs (trailing-slash).`);
}

console.log(`Prerender complete: ${count} pages generated.`);
