// scripts/test-invite.mjs — 초대 착지(/invite)와 디스코드 연결 착지(/together)의 순수 함수 + 소스 규칙 검사(HP-497).
// 두 페이지는 외부 리소스 0 원칙의 단일 파일이라 빌드도 import 도 없다 — 이 검사가 회귀망이다.
// 휴대폰 판정 사본의 대조는 test-install-guide.mjs 가 한다. 실행: node scripts/test-invite.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

const invite = read('docs/invite/index.html');
const together = read('docs/together/index.html');
// 웹 스토어 링크 — 스토어 대시보드가 어느 페이지에서 왔는지 가르게 utm 을 붙인다(HP-615). 페이지는 계측하지 않는다(아래 공통 규칙).
const store = (medium) => ('https://chromewebstore.google.com/detail/replix/lgfllmbombkdbebcepigebnbmeaacikp?utm_source=replix.tv&amp;utm_medium=' + medium)
  .replace(/[.?]/g, '\\$&');

// 화면 글자 — HTML 주석·<style>을 빼고, <script> 안에서는 주석을 뺀 문자열 리터럴만, 나머지는 태그를 뺀 본문.
function screenText(html) {
  const doc = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
  const literals = [...doc.matchAll(/<script>([\s\S]*?)<\/script>/g)].flatMap(([, js]) =>
    js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').match(/'(?:[^'\\\n]|\\.)*'/g) || []);
  return doc.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ') + '\n' + literals.join('\n');
}

// ── 방 요약 → 문구: 초대 페이지의 inviteCopy:start~end 구간을 꺼내 돌린다.
const block = /\/\* inviteCopy:start \*\/([\s\S]*?)\/\* inviteCopy:end \*\//.exec(invite);
assert.ok(block, '초대 페이지에 문구 구간(inviteCopy:start~end)이 있다');
const { formatEpisodeLabel, inviteCopy } = new Function(`${block[1]}; return { formatEpisodeLabel, inviteCopy };`)();

// 회차 표기(HP-807) — 작품 탐색 episode-pure.js 와 같은 규칙(세 곳 대조는 scripts/test-episode.mjs). 시즌 1도 붙인다.
assert.equal(formatEpisodeLabel(8, 35), '시즌8 35화');
assert.equal(formatEpisodeLabel(1, 3), '시즌1 3화', '시즌은 플랫폼이 준 그대로 — 시즌 1도 붙인다');
assert.equal(formatEpisodeLabel(null, 3), '3화', '시즌 미상도 회차만');
assert.equal(formatEpisodeLabel(8, null), '', '영화 — 회차 개념이 없다');
assert.equal(formatEpisodeLabel(null, null), '');

const INSTALL = '리플릭스 익스텐션을 설치하면 이 방으로 바로 들어가요.';
assert.deepEqual(inviteCopy({ platform: 'netflix', platformEpisodeId: '81234567', contentTitle: '흑백요리사',
  seasonNumber: 1, episodeNumber: 2, onlineCount: 3 }), { title: '『흑백요리사』 시즌1 2화', desc: '3명이 함께 보고 있어요. ' + INSTALL },
'설계 §3.1 응답 예시 그대로');
assert.equal(inviteCopy({ contentTitle: '오징어 게임', seasonNumber: 2, episodeNumber: 3, onlineCount: 1 }).title,
  '『오징어 게임』 시즌2 3화');
assert.deepEqual(inviteCopy({ contentTitle: '헤어질 결심', seasonNumber: null, episodeNumber: null, onlineCount: 1 }),
  { title: '『헤어질 결심』', desc: '1명이 함께 보고 있어요. ' + INSTALL }, '영화는 회차 표기 없이 작품명만(뒤 공백 없음)');
// 서버는 영화도 자리 채움 회차(시즌 1·1화)를 싣는다 — contentType·hasEpisodeNumber(HP-807 BE)가 오면 '1화'를 붙이지 않는다.
assert.equal(inviteCopy({ contentTitle: '헤어질 결심', seasonNumber: 1, episodeNumber: 1, contentType: 'MOVIE', hasEpisodeNumber: false }).title,
  '『헤어질 결심』', '영화 — 자리 채움 1화를 적지 않는다');
assert.equal(inviteCopy({ contentTitle: '헤어질 결심', seasonNumber: 1, episodeNumber: 1, contentType: 'MOVIE' }).title, '『헤어질 결심』', 'contentType 만 와도');
assert.equal(inviteCopy({ contentTitle: '잠정 작품', seasonNumber: 1, episodeNumber: 1, contentType: 'SERIES', hasEpisodeNumber: false }).title,
  '『잠정 작품』', '잠정 회차의 자리 채움 번호도 적지 않는다');
assert.equal(inviteCopy({ contentTitle: '흑백요리사', seasonNumber: 1, episodeNumber: 2, contentType: 'SERIES', hasEpisodeNumber: true }).title,
  '『흑백요리사』 시즌1 2화');
assert.equal(inviteCopy({ contentTitle: '흑백요리사', episodeNumber: 2, onlineCount: 0 }).desc, INSTALL, '0명이면 인원 문장을 뺀다');
assert.equal(inviteCopy({ contentTitle: '흑백요리사', episodeNumber: 2 }).desc, INSTALL, '인원이 없어도 뺀다');
// 요약 실패(404·네트워크·시간 초과 = null)나 작품명이 빈 응답은 일반 제목으로.
const FALLBACK = { title: '리플릭스 그룹방 초대', desc: INSTALL };
// 스트리머 방(HP-786) — 무엇이 필요한지 한 줄과 휴대폰 안내를 더한다. 광고형 안내는 넷플릭스에만, 플랫폼 이름이 없으면 넷플릭스.
const NEED = 'PC 크롬과 넷플릭스 계정(광고형도 돼요)이 있으면 돼요. 로그인은 한 번만 하면 되고, 대화는 방송 채팅에서 해요.';
const MOBILE = '방송 화면의 같이보기 타이머를 보고 맞춰 보세요.';
assert.deepEqual(inviteCopy({ contentTitle: '흑백요리사', episodeNumber: 2, onlineCount: 84, streamMode: true }, '넷플릭스'),
  { title: '『흑백요리사』 2화', desc: '84명이 함께 보고 있어요. ' + INSTALL, need: NEED, mobile: MOBILE });
assert.equal(inviteCopy({ contentTitle: '흑백요리사', streamMode: true }).need, NEED);
assert.equal(inviteCopy({ contentTitle: '귀멸의 칼날', streamMode: true }, '라프텔').need,
  'PC 크롬과 라프텔 계정이 있으면 돼요. 로그인은 한 번만 하면 되고, 대화는 방송 채팅에서 해요.');
const plain = inviteCopy({ contentTitle: '흑백요리사', streamMode: false }, '넷플릭스');
assert.equal(plain.need, undefined, '스트리머 방이 아니면 안내를 더하지 않는다');
assert.equal(plain.mobile, undefined);
assert.equal(inviteCopy({ contentTitle: '흑백요리사', streamMode: 'true' }).need, undefined, 'true 만 스트리머 방으로 읽는다');

assert.deepEqual(inviteCopy(null), FALLBACK);
assert.deepEqual(inviteCopy({}), FALLBACK);
assert.deepEqual(inviteCopy({ contentTitle: '  ', episodeNumber: 2 }), FALLBACK);
// 문구는 서버 문자열을 글자 그대로 담는다 — 막는 곳은 화면에 넣는 자리(textContent, 아래 소스 규칙).
assert.equal(inviteCopy({ contentTitle: '<img src=x onerror=alert(1)>' }).title, '『<img src=x onerror=alert(1)>』');

// ── 초대 페이지(PC 경로) 소스 규칙
assert.match(invite, /var WAIT_MS = 2500;/, 'PC 는 2.5초 동안 익스텐션 가로채기를 기다린다');
assert.match(invite, /setTimeout\(function \(\) \{ fetchPreview\(t, showInstall\); \}, WAIT_MS\)/,
  '기다린 뒤에야 방 요약을 묻는다 — 설치자의 탭은 그 전에 넘어간다');
assert.match(invite, /<main id="go" hidden>[\s\S]*?<p class="msg">리플릭스로 이동하고 있어요…<\/p>/, '기다리는 동안의 문구');
assert.match(invite, /<meta name="api-base" content="https:\/\/api\.replix\.tv">/, '방 요약은 운영 API 에 묻는다');
assert.match(invite, /'\/api\/v1\/rooms\/invite-preview\?t=' \+ encodeURIComponent\(token\)/, '공개 요약 API(설계 §3.1)');
assert.equal((invite.match(/fetch\(/g) || []).length, 1, '나가는 요청은 방 요약 하나뿐');
assert.match(invite, /credentials: 'omit'/, '공개 GET — 쿠키를 싣지 않는다');
assert.match(invite, /var PREVIEW_TIMEOUT_MS = \d+;/, '요약이 늦으면 요약 없이 안내한다');
assert.match(invite, /title\.textContent = copy\.title;/, '작품명은 textContent 로만 넣는다(HTML 주입 방지)');
assert.match(invite, /getElementById\('desc'\)\.textContent = copy\.desc;/);
assert.match(invite, new RegExp(`<a class="btn cta" href="${store('invite')}" target="_blank"`),
  '[크롬에 추가]는 웹 스토어를 새 탭으로 — 이 탭이 남아 있어야 설치 뒤 익스텐션이 이어 간다');
assert.match(invite, /<p class="sub">설치가 끝나면 이 페이지에서 자동으로 이어져요\.<\/p>/);
// 라프텔(HP-709) — 셋째 사본. 익스텐션 test/disney-room assertCopy 가 `laftel:` 뒤 첫 URL 리터럴을 대조한다.
assert.match(invite, /laftel: \{\s*name: '라프텔',\s*url: function \(id, showId\) \{ return showId \? 'https:\/\/laftel\.net\/player\/' \+ encodeURIComponent\(showId\) \+ '\/' \+ encodeURIComponent\(id\) : null; \},/,
  '라프텔 재생 URL 은 작품 id 가 있을 때만 — 없으면 null(회차 id 를 작품 자리에 넣지 않는다)');
const navBlock = /var NAV = \{[\s\S]*?\};/.exec(invite);
assert.ok(navBlock && navBlock[0].includes("'https://laftel.net/player/'"), 'NAV 블록이 라프텔 재생 URL 리터럴을 담는다(HP-709)');
// 티빙(HP-882) — 셋째 사본. 익스텐션 PLATFORM_NAV.tving·INVITE_WATCH_URL.tving 과 같은 꼴(회차 id 하나, encodeURIComponent 조립)이어야 한다.
assert.match(navBlock[0], /tving: \{\s*name: '티빙',\s*url: function \(id\) \{ return 'https:\/\/www\.tving\.com\/player\/' \+ encodeURIComponent\(id\); \},/,
  '티빙 재생 URL 은 회차 id 하나로 — 작품 id 를 받지 않는다');
assert.match(invite, /var s = p\.get\('s'\);/, '작품 id 는 링크의 s(BE DiscordText.inviteUrl·익스텐션 buildInviteLink 와 같은 이름)');
// 쿠팡플레이(HP-912) — 셋째 사본. 익스텐션 test/disney-room assertCopy 가 `coupang_play:` 뒤 첫 URL 리터럴을 대조한다.
assert.match(navBlock[0], /coupang_play: \{\s*name: '쿠팡플레이',\s*url: function \(id, showId, contentType\) \{/, '쿠팡플레이 조립기는 (회차 id, 작품 id, 유형)을 받는다');
// 익스텐션 assertCopy(urlAfterKey)와 같은 방법으로 읽는다 — 파일 전체에서 키 + 쌍점이 처음 나오는 자리부터 400자 안의 첫 URL 리터럴.
// 주석에 키 + 쌍점을 먼저 적으면 그 자리가 잡혀 익스텐션 쪽 대조가 깨진다.
const urlAfterKey = (src, key) => {
  const at = src.indexOf(key + ':');
  const m = at === -1 ? null : src.slice(at, at + 400).match(/'(https:\/\/[^']+)'/);
  return m ? m[1] : null;
};
assert.equal(urlAfterKey(invite, 'coupang_play'), 'https://www.coupangplay.com/play/', '쿠팡플레이 키 뒤 첫 URL 리터럴이 재생 경로 앞부분이어야 한다');
for (const [key, origin] of Object.entries({ netflix: 'https://www.netflix.com/watch/', disney_plus: 'https://www.disneyplus.com/play/',
  laftel: 'https://laftel.net/player/', tving: 'https://www.tving.com/player/' })) assert.equal(urlAfterKey(invite, key), origin, key);
assert.match(navBlock[0], /'https:\/\/www\.coupangplay\.com\/play\/' \+ encodeURIComponent\(ep\) \+ \(movie \? '\/movie' : '\/episode'\)/);
assert.match(invite, /function buildUrl\(showId, contentType\) \{[\s\S]*?NAV\[pk\]\.url\(w, showId, contentType\)[\s\S]*?'#replix-invite=' \+ encodeURIComponent\(t\)/, '토큰은 해시로');
assert.match(invite, /if \(!url && preview && typeof preview\.platformContentId === 'string'\) url = buildUrl\(preview\.platformContentId\);/,
  's 없는 라프텔 초대는 방 요약의 작품 id 로 보조 링크를 만든다');
assert.match(invite, /openLink\.textContent = '이미 설치했어요\. ' \+ NAV\[pk\]\.name \+ '에서 열기';\s*if \(url\) openLink\.href = url;\s*else openLink\.removeAttribute\('href'\);/,
  '보조 링크는 예전 이동 주소(해시 토큰 포함) 그대로 — 주소가 없으면 href 를 남기지 않는다(href="null" 은 상대 주소로 열린다)');
assert.match(invite, /openLink\.hidden = !url;/, '작품 id 를 끝내 못 받으면 보조 링크를 숨긴다(엉뚱한 곳으로 보내지 않는다)');
assert.match(invite, /anyway\.hidden = !url;/, '휴대폰도 같다');
assert.match(invite, /function showInstall\(preview\) \{\s*applyPreview\(preview\);/, 'PC 보조 링크는 설치 안내를 여는 자리에서 요약 폴백과 함께 맞춘다');
assert.match(invite, /if \(isMobileDevice\(device\)\) \{[\s\S]*?setAnywayLink\(\);/, '휴대폰 갈래는 setAnywayLink 로');

// ── 초대 링크 해석·이동 주소(HP-709): inviteNav:start~end 구간을 꺼내 가짜 document 로 돌린다(소스 글자가 아니라 동작을 본다).
const navSlice = /\/\* inviteNav:start \*\/([\s\S]*?)\/\* inviteNav:end \*\//.exec(invite);
assert.ok(navSlice, '초대 페이지에 링크 구간(inviteNav:start~end)이 있다');
function stub(search) {
  const els = {};
  const getElementById = (id) => (els[id] ||= {
    id, hidden: false, textContent: '', attrs: { href: 'stale' }, // 앞선 값이 남아 있어도 지우는지 보려고 일부러 채워 둔다
    set href(v) { this.attrs.href = String(v); }, get href() { return this.attrs.href; },
    removeAttribute(name) { delete this.attrs[name]; },
  });
  const api = new Function('location', 'document',
    `${navSlice[1]}; return { get pk() { return pk; }, get url() { return url; }, setOpenLink, applyPreview, setAnywayLink };`,
  )({ search }, { getElementById });
  return { api, el: getElementById };
}
const LAFTEL = 'https://laftel.net/player/47088/99909#replix-invite=tok';
{ // 라프텔 + s — 처음부터 주소가 있다
  const { api, el } = stub('?w=99909&t=tok&p=laftel&s=47088');
  assert.equal(api.pk, 'laftel');
  assert.equal(api.url, LAFTEL);
  api.applyPreview({ platformContentId: '11111' });
  assert.equal(api.url, LAFTEL, '링크의 s 가 정본 — 요약이 다른 작품 id 를 줘도 덮지 않는다');
  assert.deepEqual([el('open').hidden, el('open').attrs.href, el('open').textContent], [false, LAFTEL, '이미 설치했어요. 라프텔에서 열기']);
}
{ // 라프텔, s 없음 — 넷플릭스로 떨어지지 않고 주소 없음, 요약의 작품 id 로 다시 만든다
  const { api, el } = stub('?w=99909&t=tok&p=laftel');
  assert.equal(api.pk, 'laftel', '숫자 회차 id 여도 p=laftel 이면 넷플릭스로 추론하지 않는다');
  assert.equal(api.url, null, '작품 id 없이 라프텔 주소를 추측하지 않는다');
  api.setOpenLink(); // 폴백 전에 맞추면 숨긴 채다 — 그래서 applyPreview 는 폴백을 먼저 한다
  assert.equal(el('open').hidden, true);
  assert.ok(!('href' in el('open').attrs), '주소가 없으면 href 를 남기지 않는다');
  api.applyPreview({ contentTitle: 'x', platformContentId: '47088' });
  assert.equal(api.url, LAFTEL);
  assert.deepEqual([el('open').hidden, el('open').attrs.href], [false, LAFTEL], '요약 폴백 뒤 보조 링크가 보인다');
}
for (const preview of [null, {}, { platformContentId: 47088 }, { platformContentId: '' }]) { // 요약 실패·작품 id 없음·문자열 아님·빈 값
  const { api, el } = stub('?w=99909&t=tok&p=laftel');
  api.applyPreview(preview);
  assert.equal(api.url, null, JSON.stringify(preview));
  assert.equal(el('open').hidden, true, JSON.stringify(preview));
  assert.ok(!('href' in el('open').attrs), JSON.stringify(preview));
}
{ // 휴대폰 — 주소가 없으면 '그냥 열기'를 숨기고 href 를 쓰지 않는다
  const { api, el } = stub('?w=99909&t=tok&p=laftel');
  el('anyway').attrs = {};
  api.setAnywayLink();
  assert.equal(el('anyway').hidden, true);
  assert.ok(!('href' in el('anyway').attrs), "href 에 'null' 을 넣지 않는다");
  assert.equal(el('anyway').textContent, '라프텔에서 그냥 열기 →');
  const withS = stub('?w=99909&t=tok&p=laftel&s=47088');
  withS.api.setAnywayLink();
  assert.deepEqual([withS.el('anyway').hidden, withS.el('anyway').attrs.href], [false, LAFTEL]);
}
{ // 넷플릭스·디즈니+ — 둘째 인자(s·요약)를 쓰지 않고 종전 주소 그대로
  const { api, el } = stub('?w=81234567&t=tok&p=netflix&s=999');
  assert.equal(api.url, 'https://www.netflix.com/watch/81234567#replix-invite=tok');
  api.applyPreview({ platformContentId: '1' });
  assert.equal(el('open').attrs.href, 'https://www.netflix.com/watch/81234567#replix-invite=tok');
  assert.equal(stub('?w=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa&t=tok&p=disney_plus').api.url,
    'https://www.disneyplus.com/play/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa#replix-invite=tok');
}
// 티빙(HP-882) — 회차 id 하나로 연다. 라프텔과 달리 작품 id 가 필요 없어 s 가 없어도 주소가 있고, 있어도 쓰지 않는다.
const TVING = 'https://www.tving.com/player/E004627952#replix-invite=tok';
{
  const { api, el } = stub('?w=E004627952&t=tok&p=tving');
  assert.equal(api.pk, 'tving');
  assert.equal(api.url, TVING, '작품 id(s)가 없어도 회차 id 하나로 만든다');
  api.applyPreview(null); // PC 가 설치 안내를 여는 자리(showInstall)와 같다 — 요약이 실패해도 보조 링크가 보인다
  assert.deepEqual([el('open').hidden, el('open').attrs.href, el('open').textContent], [false, TVING, '이미 설치했어요. 티빙에서 열기']);
}
{
  const { api } = stub('?w=E004627952&t=tok&p=tving&s=P001791157');
  assert.equal(api.url, TVING, 's 는 무시한다');
}
// 쿠팡플레이(HP-912) — 회차 id(소문자 UUID) 뒤에 종류가 붙는다. 링크에는 유형이 없어 처음엔 s == w(영화 초대)인지로 정하고,
// PC 는 방 요약의 유형(contentType)으로 한 번 더 맞춘다. 시각(?t=)은 싣지 않는다.
const CP_EP = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const CP_SHOW = 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b';
const cp = (kind) => `https://www.coupangplay.com/play/${CP_EP}/${kind}#replix-invite=tok`;
{ // 시리즈 회차 — s 가 회차 id 와 다르다
  const { api, el } = stub(`?w=${CP_EP}&t=tok&p=coupang_play&s=${CP_SHOW}`);
  assert.equal(api.pk, 'coupang_play', '쿠팡플레이 초대는 유효한 링크다(잘못된 링크 화면이 아니다)');
  assert.equal(api.url, cp('episode'));
  api.applyPreview(null); // 요약 실패 — 처음 만든 주소 그대로
  assert.deepEqual([el('open').hidden, el('open').attrs.href, el('open').textContent], [false, cp('episode'), '이미 설치했어요. 쿠팡플레이에서 열기']);
  api.applyPreview({ contentType: 'SERIES', platformContentId: CP_SHOW });
  assert.equal(api.url, cp('episode'));
  api.setAnywayLink();
  assert.deepEqual([el('anyway').hidden, el('anyway').attrs.href, el('anyway').textContent], [false, cp('episode'), '쿠팡플레이에서 그냥 열기 →']);
}
{ // 영화 — 초대 링크의 s 에 회차 id 가 실린다(s == w)
  const { api, el } = stub(`?w=${CP_EP}&t=tok&p=coupang_play&s=${CP_EP}`);
  assert.equal(api.url, cp('movie'));
  api.applyPreview({ contentType: 'MOVIE' });
  assert.equal(el('open').attrs.href, cp('movie'));
}
{ // 유형 없음(s 없음) — 처음엔 /episode, 요약이 영화라고 알리면 /movie 로 맞춘다
  const { api, el } = stub(`?w=${CP_EP}&t=tok&p=coupang_play`);
  assert.equal(api.url, cp('episode'), 's 가 없으면 회차로 만든다');
  for (const preview of [null, {}, { contentType: 'movie' }, { contentType: 1 }, { platformContentId: CP_EP }]) { // 유형을 못 받으면 그대로
    api.applyPreview(preview);
    assert.equal(api.url, cp('episode'), JSON.stringify(preview));
  }
  api.applyPreview({ contentType: 'MOVIE', platformContentId: null }); // 잠정 영화 — 요약의 작품 id 는 null 이다
  assert.equal(api.url, cp('movie'));
  assert.deepEqual([el('open').hidden, el('open').attrs.href], [false, cp('movie')]);
}
{ // 요약의 유형이 링크의 s 비교보다 먼저다
  const { api } = stub(`?w=${CP_EP}&t=tok&p=coupang_play&s=${CP_EP}`);
  api.applyPreview({ contentType: 'SERIES' });
  assert.equal(api.url, cp('episode'));
}
{ // 대문자 id — 소문자로 낮춘다(비교도 낮춘 뒤에 한다)
  assert.equal(stub(`?w=${CP_EP.toUpperCase()}&t=tok&p=coupang_play&s=${CP_SHOW.toUpperCase()}`).api.url, cp('episode'));
  assert.equal(stub(`?w=${CP_EP.toUpperCase()}&t=tok&p=coupang_play&s=${CP_EP}`).api.url, cp('movie'));
}
for (const bad of ['81234567', 'E004627952', CP_EP.slice(1), CP_EP + '0', CP_EP.replace(/-/g, ''), '----------------', 'g' + CP_EP.slice(1),
  encodeURIComponent(CP_EP + '/movie')]) { // 잘못된 모양 — 플랫폼은 맞지만 주소를 만들지 않고 보조 링크를 숨긴다
  const { api, el } = stub(`?w=${bad}&t=tok&p=coupang_play&s=${CP_SHOW}`);
  assert.equal(api.pk, 'coupang_play', bad);
  assert.equal(api.url, null, bad);
  api.applyPreview({ contentType: 'MOVIE', platformContentId: CP_SHOW });
  assert.equal(api.url, null, '요약이 와도 회차 id 가 틀리면 주소가 없다: ' + bad);
  assert.equal(el('open').hidden, true, bad);
  assert.ok(!('href' in el('open').attrs), bad);
  el('anyway').attrs = {};
  api.setAnywayLink();
  assert.equal(el('anyway').hidden, true, bad);
  assert.ok(!('href' in el('anyway').attrs), bad);
}
{ // 다른 플랫폼은 요약의 유형으로 주소가 바뀌지 않는다
  const tv = stub('?w=E004627952&t=tok&p=tving');
  tv.api.applyPreview({ contentType: 'MOVIE' });
  assert.equal(tv.api.url, TVING);
  const lf = stub('?w=99909&t=tok&p=laftel&s=47088');
  lf.api.applyPreview({ contentType: 'MOVIE', platformContentId: '11111' });
  assert.equal(lf.api.url, LAFTEL);
  const nf = stub('?w=81234567&t=tok&p=netflix');
  nf.api.applyPreview({ contentType: 'MOVIE' });
  assert.equal(nf.api.url, 'https://www.netflix.com/watch/81234567#replix-invite=tok');
}
// p 가 없는 링크(HP-318 이전, 익스텐션 0.8.0 이하)는 회차 id 모양으로 추측하지 않는다(HP-749) — 숫자·UUID 회차 모두 잘못된 링크 화면.
// 익스텐션도 같은 링크를 가로채지 않는다(core/link-rules.js parseReplixLink).
for (const q of ['?w=81234567&t=tok', '?w=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa&t=tok', '?w=81234567&t=tok&p=']) {
  const bare = stub(q);
  assert.equal(bare.api.pk, null, q);
  assert.equal(bare.api.url, null, q);
}
// 모르는 p·프로토타입 키도 플랫폼이 아니다(hasOwnProperty 가드) — 숫자 회차여도 넷플릭스로 추측하지 않는다(익스텐션 inviteWatchUrl 과 같다).
for (const bogus of ['__proto__', 'constructor', 'toString', 'bogus', 'wavve']) {
  const odd = stub(`?w=81234567&t=tok&p=${bogus}`);
  assert.equal(odd.api.pk, null, bogus);
  assert.equal(odd.api.url, null, bogus);
}
// pk 가 없으면 페이지는 #bad('유효하지 않은 초대 링크')를 연다 — 판정이 inviteNav 구간 밖(아래 if)에 있어 소스로 고정한다.
assert.match(invite, /if \(w && t && pk\) \{[\s\S]*\} else \{\s*document\.getElementById\('bad'\)\.hidden = false;/,
  'w·t·p 중 하나라도 없으면 잘못된 링크 안내');
assert.equal(stub('?w=99909&p=laftel&s=47088').api.url, null, '토큰이 없으면 주소도 없다(잘못된 링크 화면)');

// ── 디스코드 연결 페이지 소스 규칙
assert.match(together, /var WAIT_MS = 2500;/, '초대 페이지와 같은 대기 시간');
assert.match(together, /<main id="go" hidden>[\s\S]*?<p class="msg">리플릭스로 이동하고 있어요…<\/p>/);
assert.match(together, /if \(new URLSearchParams\(location\.search\)\.get\('p'\)\)/, '연결 토큰 p 가 있을 때만 안내한다');
assert.match(together, /<main id="bad" hidden>/, 'p 가 없으면 잘못된 링크 안내');
assert.match(together, /if \(isMobileDevice\(/, '휴대폰 판정으로 갈린다');
assert.match(together, /<main id="mobile" hidden>[\s\S]*?id="copy"/, '휴대폰은 PC 안내 + 링크 복사');
assert.match(together, /<h1 class="title" id="title" tabindex="-1">리플릭스 익스텐션이 설치된 PC 크롬에서 열어 주세요<\/h1>/);
assert.match(together, new RegExp(`<a class="btn cta" href="${store('together')}" target="_blank"`));
assert.match(together, /<p class="sub">설치가 끝나면 이 페이지에서 자동으로 이어져요\.<\/p>/);
assert.doesNotMatch(together, /fetch\(|XMLHttpRequest|sendBeacon/, '연결 토큰을 어디로도 보내지 않는다(익스텐션만 읽는다)');

// ── 두 페이지 공통
for (const [label, html] of [['초대 페이지', invite], ['연결 페이지', together]]) {
  assert.match(html, /<meta name="robots" content="noindex">/, `${label}: 검색 제외(토큰이 실린 주소)`);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=/, `${label}: 외부 리소스 0`);
  assert.doesNotMatch(html, /<img\b/, `${label}: 이미지를 싣지 않는다 — 작품 정보는 작품명과 회차 번호 글자만(CLAUDE.md §7 ⑥)`);
  assert.doesNotMatch(html, /analytics|amplitude|gtag/i, `${label}: 계측하지 않는다(토큰이 실린 페이지)`);
  assert.doesNotMatch(html, /innerHTML|insertAdjacentHTML|document\.write/, `${label}: HTML 문자열로 그리지 않는다`);
  assert.match(html, /target="_blank" rel="noopener" referrerpolicy="strict-origin"/,
    `${label}: 웹 스토어엔 출처만 — 토큰이 실린 주소를 리퍼러로 넘기지 않는다`);
  const text = screenText(html);
  assert.doesNotMatch(text, /·/, `${label}: 화면 글자에 중간점을 쓰지 않는다`);
  assert.doesNotMatch(text, /확장/, `${label}: 제품 호칭은 '익스텐션'`);
}

console.log('scripts/test-invite.mjs: 통과');
