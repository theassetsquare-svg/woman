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
    const hoursLd = field(chunk, 'hours_ld');
    const description = field(chunk, 'description');
    const contact = field(chunk, 'contact');
    const cardHook = field(chunk, 'card_hook');
    const tagsM = chunk.match(/tags:\s*\[([^\]]*)\]/);
    const tags = tagsM ? [...tagsM[1].matchAll(/'([^']*)'/g)].map((x) => x[1]) : [];

    const prefix = region + '-';
    const slug = id.startsWith(prefix) ? id.slice(prefix.length) : id;
    const path = `/${region}/${slug}`;
    results.push({ id, name, region, area, seoArea, keyword, category, phone, address, hours, hoursLd, description, contact, cardHook, tags, path });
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
  `<p><a href="${MAIN}" target="_blank" rel="noopener noreferrer">놀쿨에서 ${escHtml(label)} 주소와 여는 시각 더 보기 →</a></p>`;

// 화면(HookingWidgets hoursLabel)과 같은 글자 — 「PM 7:00 ~ AM 5:00」 → 「저녁 7시 ~ 새벽 5시」
function hoursLabel(h) {
  return String(h).replace(/PM (\d+)/g, (_, n) => `${+n >= 9 && +n < 12 ? '밤' : '저녁'} ${n}`).replace(/AM (\d+)/g, '새벽 $1').replace(/(\d+):00/g, '$1시').replace(/(\d+):(\d+)/g, '$1시 $2분');
}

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
    ? `<h2>${escHtml(v.keyword)} 먼저 알 것</h2><ul>${c.summary.map((s) => `<li>${escHtml(s)}</li>`).join('')}</ul>` : '';
  const intro = c.intro ? `<h2>${escHtml(v.keyword)}, 몇 시에 가고 몇 시에 나올까</h2>${para(c.intro)}` : '';
  const secs = (c.sections || []).map((s) => `<h3>${escHtml(s.title)}</h3>${para(s.body)}`).join('');
  const qp = c.quickPlan?.decision
    ? `<h2>${escHtml(v.keyword)} 오늘 밤 차례</h2><p>${escHtml(c.quickPlan.decision)}</p>` +
      (c.quickPlan.scenarios?.length ? `<ul>${c.quickPlan.scenarios.map((s) => `<li>${escHtml(s)}</li>`).join('')}</ul>` : '') +
      (c.quickPlan.costNote ? `<p>${escHtml(c.quickPlan.costNote)}</p>` : '') : '';
  const faq = c.faq?.length
    ? `<h2>${escHtml(v.keyword)} 자주 묻는 질문</h2><dl>${c.faq.map((f) => `<dt>${escHtml(f.q)}</dt><dd>${escHtml(f.a)}</dd>`).join('')}</dl>` : '';
  const concl = c.conclusion ? `<h2>나서기 전에</h2>${para(c.conclusion)}` : '';
  const nap = [];
  if (v.address) nap.push(`<li><strong>주소</strong> ${escHtml(v.address)}</li>`);
  if (v.hours && v.hours !== '별도문의') nap.push(`<li><strong>여는 시각</strong> ${escHtml(hoursLabel(v.hours))}</li>`);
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
  const napBlock = nap.length ? `<h2>${escHtml(v.keyword)} 주소와 시각</h2><ul>${nap.join('')}</ul>` : '';
  // 관련 업소(실연관: 같은 지역 + 같은 유형) — dead-end 방지·페이지간 이동
  const sameRegion = linkVenues.filter((x) => x.region === v.region && x.id !== v.id).slice(0, 4);
  const sameCat = linkVenues.filter((x) => x.category === v.category && x.region !== v.region && x.id !== v.id).slice(0, 4);
  const relRegion = sameRegion.length ? `<h2>${escHtml(region)} 다른 가게</h2>${listLinks(sameRegion)}` : '';
  const relCat = sameCat.length ? `<h2>다른 동네 ${escHtml(CAT[v.category] || '')}</h2>${listLinks(sameCat)}` : '';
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
<h2>${escHtml(name)} 가게 (${list.length}곳)</h2>${listLinks(list)}
${napLink(name + ' 밤문화')}${adBar}`;
}
function categoryBody(label, key, desc, list, qa = []) {
  return `<h1>전국 ${escHtml(label)} 전체보기</h1>${para(desc)}
<h2>${escHtml(label)} 가게 (${list.length}곳)</h2>${listLinks(list)}
${qa.length ? `<h2>${escHtml(label)}, 처음이라면</h2><dl>${qa.map(([q, a]) => `<dt>${escHtml(q)}</dt><dd>${escHtml(a)}</dd>`).join('')}</dl>` : ''}
${napLink('전국 ' + label)}`;
}
function guideBody(h1, intro) {
  return `<h1>${escHtml(h1)}</h1>${para(intro)}
<p><a href="${MAIN}" target="_blank" rel="noopener noreferrer">놀쿨에서 전국 가게 보기 →</a></p>`;
}
function homeBody(allVenues, regionsList) {
  const top = allVenues.slice(0, 12);
  return `<h1>놀쿨 — 전국 나이트·클럽·라운지·룸·요정·호빠 ${allVenues.length}곳</h1>
<p>강남부터 부산·울산까지 전국 ${allVenues.length}곳의 주소와 여는 시각을 동네별로 모았습니다. 확인하지 못한 것은 그렇다고 적었습니다.</p>
<h2>카테고리</h2><ul>${categoryPages.map((c) => `<li><a href="${S(BASE + c.path)}" target="_blank" rel="noopener noreferrer">전국 ${escHtml(c.label)}</a></li>`).join('')}</ul>
<h2>지역별 바로가기</h2><ul>${regionsList.map((r) => `<li><a href="${S(BASE + '/' + r)}" target="_blank" rel="noopener noreferrer">${escHtml(getRegionName(r))}</a></li>`).join('')}</ul>
<h2>먼저 볼 가게</h2>${listLinks(top)}
${napLink('전국 가게')}`;
}

// 모든 페이지 공통 내부 내비 (dead-end/orphan 0 보장 — 홈·카테고리·허브 상호링크)
function siteNav() {
  const cats = categoryPages.map((c) => `<a href="${S(BASE + c.path)}" target="_blank" rel="noopener noreferrer">전국 ${escHtml(c.label)}</a>`).join(' · ');
  const hubs = [['/venues', '전체 가게'], ['/ranking', '스무 곳'], ['/map', '동네로 찾기'], ['/magazine', '읽을거리'], ['/events', '요일 달력'], ['/quiz', '나에게 맞는 밤'], ['/safety', '안전 가이드'], ['/community', '커뮤니티'], ['/community/guidelines', '글쓰기 약속']]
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
    bodyHtml: guideBody('전체 가게 목록', '강남부터 울산까지 전국 ' + linkVenues.length + '곳입니다. 만날 역에서 가까운 이름을 누르면 주소와 여는 시각이 나옵니다. 시각을 확인하지 못한 곳은 전화로 물어보라고 적었습니다.') + listLinks(linkVenues),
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
  const meta = regionMeta[regionId] || { title: `${name} 밤문화 가이드`, desc: `${name} 가게의 주소와 여는 시각입니다.` };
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
  const at = catSrc.slice(m.index);
  const intro = (at.match(/intro: `([^`]*)`/) || [])[1] || '';
  const gs = catSrc.slice(catSrc.indexOf('const firstVisitGuide'));
  const gm = gs.match(new RegExp(`\\n  ${m[1]}: \\[([\\s\\S]*?)\\n  \\],`));
  const qa = gm ? [...gm[1].matchAll(/q: '([^']*)', a: '([^']*)'/g)].map((x) => [x[1], x[2]]) : [];
  catMeta[m[1]] = { title: m[2], desc: m[3], intro: intro.replace(/\\n/g, '\n'), qa };
}
for (const cp of categoryPages) {
  const list = linkVenues.filter((v) => v.category === cp.key);
  const meta = catMeta[cp.key] || { title: `전국 ${cp.label}`, desc: `전국 ${cp.label} ${list.length}곳입니다.` };
  const desc = finalizeMeta(meta.desc, [`전국 ${cp.label} ${list.length}곳을 동네별로 나눠 놓았습니다.`]);
  writePage(cp.path, generateHTML({
    title: meta.title, description: desc, canonical: `${BASE}${cp.path}`,
    ogImage: `${BASE}/og/category-${cp.key}.jpg`,
    bodyHtml: categoryBody(cp.label, cp.key, meta.intro || meta.desc, list, meta.qa || []),
  }));
  count++;
}

// Static guide pages
const guides = [
  { path: '/quiz', title: `클럽과 라운지, 나는 어느 쪽일까? 열 가지 물음`, h1: '나에게 맞는 밤',
    base: '시끄러운 게 좋은지 조용한 게 좋은지, 몇 시에 집에 가고 싶은지 열 번만 고르면 됩니다. 클럽과 나이트, 라운지, 룸 가운데 내게 맞는 쪽을 알려 주고, 그 답에 맞는 동네 가게 목록으로 이어집니다. 친구와 답을 견줘 보세요.',
    extra: [],
    intro: '열 가지 물음에 답하면 클럽과 나이트, 라운지, 룸, 요정 가운데 어디가 편할지 알려 드립니다. 맞고 틀리는 시험이 아니라 일행과 이야기를 꺼내기 좋은 놀이입니다.\n\n시끄러운 곳이 좋은지, 몇 시에 집에 가고 싶은지, 누구와 가는지를 차례로 고르세요. 답이 나오면 그 업종의 가게 목록으로 이어집니다.\n\n넷이 함께 해 보면 서로 다른 답이 나옵니다. 가장 많이 겹친 쪽으로 정하면 다툴 일이 줄어듭니다.' },
  { path: '/safety', title: `술 마신 밤, 집에 가기 전에 볼 번호와 계산기`, h1: '안전 가이드',
    base: '몇 잔을 마셨는지 넣으면 언제쯤 깨는지 어림해 볼 수 있습니다. 경찰 112와 구급 119, 여성긴급전화 1366, 대리운전 번호를 한 화면에 모았습니다. 계산은 어림값이니 한 잔이라도 마셨다면 운전대는 잡지 마세요.',
    extra: [],
    intro: '술을 마신 날에는 운전대를 잡지 않는 것이 첫째입니다. 마신 잔 수를 넣으면 언제쯤 깨는지 어림해 볼 수 있지만, 사람마다 다르니 어림값으로만 보세요.\n\n위험한 일은 경찰 112, 다치거나 쓰러진 사람은 구급 119, 여성긴급전화는 1366입니다. 많이 취한 일행은 혼자 보내지 말고 옆으로 눕혀 숨을 쉬는지 지켜보세요.\n\n집에 갈 때는 밝은 길에서 택시를 기다리고, 번호판을 일행에게 보내 두세요.' },
  { path: '/magazine', title: `강남과 홍대 중 어디부터? 처음 가는 밤 읽을거리`, h1: '처음 가는 밤 읽을거리',
    base: '강남이 맞을지 홍대가 맞을지, 나이트가 처음이면 무엇부터 아는 게 좋은지, 룸과 요정은 어떻게 다른지. 가기 전날 밤에 읽기 좋은 세 가지 이야기를 모았습니다. 마음에 드는 동네가 생기면 가게 목록으로 이어서 보세요.',
    extra: [],
    intro: '가기 전날 밤에 읽기 좋은 이야기 세 편입니다.\n\n강남과 홍대, 처음 간다면 어디부터. 두 동네를 가르는 것은 돌아가는 길입니다. 강남은 신논현역과 신사역, 압구정로데오역으로 가게가 흩어져 있어 만날 역을 먼저 정해야 합니다. 홍대는 상수역과 홍대입구역 사이에 모여 있어 걸어서 옮기기 쉽습니다. 옷차림이 신경 쓰인다면 홍대가 마음이 편하고, 저녁 식사부터 차려입고 시작할 생각이라면 강남이 어울립니다. 어느 쪽이든 첫날은 한 곳만 정하세요. 두 곳을 다 보려다 길에서 시간을 보내기 쉽습니다.\n\n나이트가 처음이면 이것부터. 문 앞에서 직원에게 몇 명인지 말하면 자리로 데려다줍니다. 앉기 전에 기본으로 무엇이 나오고 얼마인지 들으세요. 그 한마디가 계산할 때 놀라는 일을 막습니다. 옆자리와 인사를 시켜 주는 곳이 많습니다. 내키지 않으면 「오늘은 저희끼리 있을게요」라고 하면 됩니다. 많은 나이트가 저녁 7시나 8시에 엽니다. 막차로 돌아갈 생각이면 저녁을 일찍 먹고 바로 들어가는 편이 오래 놉니다.\n\n룸과 요정은 무엇이 다를까. 룸은 저녁 식사를 마친 뒤 우리끼리 이야기하고 노래하는 방입니다. 요정은 식사가 곧 자리입니다. 한정식 상이 나오고 국악을 들으며 이야기합니다. 그래서 시간 잡는 법이 다릅니다. 룸은 식사와 사이를 한 시간쯤 비우고, 요정은 상이 나오는 시각에 맞춰 십 분 먼저 닿으면 됩니다. 어른을 모신다면 신을 벗는 방인지, 의자에 앉는지부터 물어보세요. 무릎이 편해야 이야기도 길어집니다.' },
  { path: '/ranking', title: `어디로 갈지 못 정한 밤, 스무 곳부터 훑어보기`, h1: '처음 고를 때 훑어볼 스무 곳',
    base: '나이트와 클럽, 라운지, 룸, 요정에서 스무 곳을 뽑아 한 줄로 놓았습니다. 동네와 업종을 보고 끌리는 이름을 누르면 가는 길과 여는 시간으로 이어집니다. 오늘 모이는 역에서 가까운 곳부터 좁혀 보세요.',
    extra: [],
    intro: '순위가 아닙니다. 담당 연락처가 있는 곳을 먼저 놓고, 그다음은 서울부터 동네 차례로 놓았습니다. 이름을 누르면 주소와 여는 시각, 물어볼 말이 나옵니다.\n\n고르는 차례는 이렇습니다. 만날 역을 정하고, 그 역에서 가까운 가게를 두 곳만 남기고, 여는 시각이 확인된 쪽을 먼저 봅니다. 둘 다 모르면 전화를 먼저 받는 쪽으로 가면 됩니다.' },
  { path: '/events', title: `금요일과 토요일, 밤은 언제부터 달아오를까`, h1: '요일마다 다른 밤',
    base: '요일마다 밤이 어떻게 다른지 달력으로 봅니다. 금요일과 토요일에 사람이 모이는 때, 평일에 한가하게 놀기 좋은 때를 견줘 보고 약속 날짜를 고르세요. 가게마다 여는 날이 다르니 출발 전에 한 번 더 물어보세요.',
    extra: [],
    intro: '금요일은 일이 끝나는 시각이 저마다 달라 늦게 모입니다. 저녁 식사 자리를 먼저 정하고 거기서 함께 옮기면 덜 엇갈립니다.\n\n토요일은 한두 시간 더 늦게 닫는 가게가 있습니다. 사람이 많은 날이니 돌아올 차편을 먼저 정하세요.\n\n화요일부터 목요일은 자리를 고르기 쉽습니다. 대신 평일에 쉬는 가게와 일찍 닫는 가게가 있고, 클럽은 금·토에만 여는 곳도 있으니 여는지부터 확인하세요.' },
  { path: '/map', title: `오늘 만날 동네만 고르세요, 가까운 가게 찾기`, h1: '동네로 찾기',
    base: '서울과 경기, 부산, 대구, 광주, 대전까지 동네 이름을 누르면 그 동네 가게만 나옵니다. 약속 장소가 정해졌다면 가장 빠른 길입니다. 가게를 누르면 주소와 여는 시간, 예약할 때 물어볼 말로 이어집니다.',
    extra: [],
    intro: '만날 동네를 누르면 그 동네 가게와 주소가 나옵니다. 약속 장소가 정해졌다면 가장 빠른 길입니다.\n\n동네가 아직 안 정해졌다면 일행이 사는 곳의 한가운데 역을 고르세요. 돌아가는 길이 비슷해야 마지막까지 함께 놉니다.\n\n가게를 누르면 가까운 역과 여는 시각, 예약할 때 물어볼 말로 이어집니다.' },
  { path: '/community', title: `다녀온 이야기와 같이 갈 사람, 여기에 적어요`, h1: '커뮤니티',
    base: '어디가 좋았는지, 누구와 가면 재밌는지 회원들이 적는 곳입니다. 가기 전에 궁금한 것을 물어봐도 되고, 다녀온 뒤에 한 줄 남겨도 됩니다. 처음이라면 지켜야 할 약속부터 읽고 편하게 글을 써 보세요.',
    extra: [],
    intro: '글은 놀쿨 커뮤니티에 적습니다. 처음 쓰는 분을 위해 답이 잘 달리는 글쓰기를 모았습니다.\n\n질문에는 언제 가는지, 몇 명인지, 어느 동네인지 셋을 적으세요. 후기에는 간 날과 들어간 시각을 먼저 적으세요. 같은 가게도 요일마다 다릅니다.\n\n같이 갈 사람을 찾을 때 첫 만남은 사람 많은 역 출구나 카페로 정하세요. 돈을 먼저 보내 달라는 사람은 피하고, 다른 사람의 이름과 전화번호는 적지 마세요.' },
  { path: '/community/guidelines', title: `글쓰기 전에 읽는 약속, 이런 글은 지웁니다`, h1: '글쓰기 약속',
    base: '욕설과 거짓 정보, 다른 사람을 괴롭히는 글은 지웁니다. 어떤 글이 괜찮고 어떤 글이 안 되는지, 신고는 어떻게 하는지 짧게 적었습니다. 서로 얼굴을 모르는 곳이라 더 조심해야 할 것도 함께 담았으니 먼저 읽어 주세요.',
    extra: [],
    intro: '서로 존중합니다. 욕설과 거짓 정보, 다른 사람을 괴롭히는 글은 지웁니다. 가 보지 않은 가게의 후기도 올리지 않습니다.\n\n제목에는 가게 이름을 정확히 적고, 후기에는 다녀온 날짜를 함께 적어 주세요. 다른 사람의 이름과 전화번호, 허락받지 않은 사진은 올리지 않습니다.\n\n문제가 있는 글을 보면 신고 단추를 누르고 어떤 점이 문제인지 한 줄 적어 주세요.' },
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
    `가기 전에 ${v.keyword} 여는 시각을 한 번 더 확인하세요.`,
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
  const oh = v.hoursLd ? v.hoursLd.split(' | ') : parseHours(v.hours);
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
  const today = '2026-12-27';   // 글을 마지막으로 고친 날. 올릴 때마다 오늘로 적으면 구글 사이트맵 안내(정말 고쳤을 때만)에 어긋난다. 글을 고치면 이 날짜도 고친다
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
