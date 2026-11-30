// 재생 딥링크 규칙(HP-709) — catalog/app/src/watch-pure.js 를 node 로 검사한다(React·DOM 없음).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { watchUrl, watchPlatformOf, platformName, watchCta, watchSceneTitle } from '../catalog/app/src/watch-pure.js';

// 넷플릭스 — 종전 그대로(시각은 초, 내림, 음수 금지)
assert.equal(watchUrl('netflix', '81234567'), 'https://www.netflix.com/watch/81234567');
assert.equal(watchUrl('netflix', '81234567', 61.9), 'https://www.netflix.com/watch/81234567?t=61');
assert.equal(watchUrl('netflix', '81234567', -3), 'https://www.netflix.com/watch/81234567?t=0');
assert.equal(watchUrl('netflix', '81234567', 61.9, '81000000'), 'https://www.netflix.com/watch/81234567?t=61', '넷플릭스는 작품 id 를 쓰지 않는다');
assert.equal(watchUrl('netflix', null), null);
// 라프텔(HP-709) — /player/<작품>/<회차>, 시작 시각 파라미터는 라프텔에 없다
assert.equal(watchUrl('laftel', '99909', 120, '47088'), 'https://laftel.net/player/47088/99909');
assert.equal(watchUrl('laftel', '99909', undefined, 47088), 'https://laftel.net/player/47088/99909', '숫자여도 같다');
assert.equal(watchUrl('laftel', '99909', 120, null), null, '작품 id 없음(잠정 작품) — /player/<회차>/<회차> 는 404 라 추측하지 않는다');
assert.equal(watchUrl('laftel', '99909', 120, ''), null);
assert.equal(watchUrl('laftel', '99909', 120), null);
assert.equal(watchUrl('laftel', null, 120, '47088'), null);
assert.equal(watchUrl('laftel', '9 9', 0, '4/7'), 'https://laftel.net/player/4%2F7/9%209', 'URL 조립 방어(encodeURIComponent)');
// 티빙(HP-882) — 회차 id 하나로 열린다(작품 id 불필요), 시작 시각 파라미터는 약속하지 않는다
assert.equal(watchUrl('tving', 'E004627952', 120, null), 'https://www.tving.com/player/E004627952');
assert.equal(watchUrl('tving', 'E004627952', 120, 'P001791157'), 'https://www.tving.com/player/E004627952', '티빙은 작품 id 를 쓰지 않는다');
assert.equal(watchUrl('tving', 'M000377673'), 'https://www.tving.com/player/M000377673');
assert.equal(watchUrl('tving', null, 0, 'P001791157'), null);
assert.equal(watchUrl('tving', 'E 1/2'), 'https://www.tving.com/player/E%201%2F2', 'URL 조립 방어');
assert.equal(watchPlatformOf('https://www.tving.com/player/E004627952'), 'tving');
assert.equal(watchPlatformOf('https://evil.com/www.tving.com'), null);
assert.equal(platformName('tving'), '티빙');
assert.equal(watchCta('tving', '12:34'), '티빙에서 보기', '티빙은 시각을 약속하지 않는다');
assert.equal(watchSceneTitle('tving', '1:00–1:30'), '티빙에서 이 회차 보기');
// 쿠팡플레이(HP-912) — /play/<회차 UUID>/episode · /play/<작품 UUID>/movie. 종류는 유형 값이 있으면 그것으로, 없으면 작품 id == 회차 id 면 영화.
const CP_EP = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const CP_SHOW = 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b';
const CP = 'https://www.coupangplay.com/play/';
assert.equal(watchUrl('coupang_play', CP_EP, 120, CP_SHOW, 'SERIES'), CP + CP_EP + '/episode', '시리즈 회차 — 시각(?t=)은 싣지 않는다');
assert.equal(watchUrl('coupang_play', CP_EP, undefined, CP_EP, 'MOVIE'), CP + CP_EP + '/movie', '영화 — 작품 id 가 회차 id 와 같다');
assert.equal(watchUrl('coupang_play', CP_EP, 0, null, 'MOVIE'), CP + CP_EP + '/movie', '잠정 영화(작품 id null)도 유형 값으로 /movie');
assert.equal(watchUrl('coupang_play', CP_EP, 0, null, 'SERIES'), CP + CP_EP + '/episode', '잠정 회차(작품 id null)');
assert.equal(watchUrl('coupang_play', CP_EP, 0, CP_EP, 'SERIES'), CP + CP_EP + '/episode', '유형 값이 있으면 id 비교보다 먼저다');
assert.equal(watchUrl('coupang_play', CP_EP, 0, CP_EP), CP + CP_EP + '/movie', '유형 없음 — 작품 id == 회차 id 면 영화');
assert.equal(watchUrl('coupang_play', CP_EP, 0, CP_SHOW), CP + CP_EP + '/episode', '유형 없음 — 작품 id 가 다르면 회차');
assert.equal(watchUrl('coupang_play', CP_EP), CP + CP_EP + '/episode', '유형·작품 id 둘 다 없으면 회차');
assert.equal(watchUrl('coupang_play', CP_EP, 0, CP_EP, 'movie'), CP + CP_EP + '/movie', "모르는 유형 값('MOVIE'·'SERIES' 가 아님)은 없는 것으로 본다 — id 비교");
assert.equal(watchUrl('coupang_play', CP_EP, 0, CP_SHOW, 'CHANNEL'), CP + CP_EP + '/episode');
assert.equal(watchUrl('coupang_play', CP_EP.toUpperCase(), 0, CP_SHOW, 'SERIES'), CP + CP_EP + '/episode', '대문자 id 는 소문자로 낮춘다');
assert.equal(watchUrl('coupang_play', CP_EP.toUpperCase(), 0, CP_EP), CP + CP_EP + '/movie', '작품 id 비교는 대소문자를 가리지 않는다');
assert.equal(watchUrl('coupang_play', CP_EP, 0, CP_EP.toUpperCase()), CP + CP_EP + '/movie');
for (const bad of ['81234567', 'E004627952', CP_EP.slice(1), CP_EP + '0', CP_EP.replace(/-/g, ''), '----------------', 'g' + CP_EP.slice(1),
  CP_EP + '/movie', ' ' + CP_EP, '', null, undefined, 81234567]) {
  assert.equal(watchUrl('coupang_play', bad, 0, CP_SHOW, 'SERIES'), null, 'UUID 모양이 아니면 링크 없음: ' + String(bad));
}
assert.equal(watchUrl('coupang_play', CP_EP, 0, 'not-a-uuid'), CP + CP_EP + '/episode', '작품 id 가 UUID 가 아니면 비교에 쓰지 않는다');
assert.doesNotMatch(watchUrl('coupang_play', CP_EP, 120, CP_SHOW, 'SERIES'), /[?&]t=/, 'has_timestamp 는 false 가 된다');
assert.equal(watchPlatformOf(CP + CP_EP + '/episode'), 'coupang_play');
assert.equal(watchPlatformOf('https://coupangplay.com/play/' + CP_EP + '/episode'), null, '호스트는 www.coupangplay.com 만');
assert.equal(watchPlatformOf('https://evil.com/www.coupangplay.com'), null);
assert.equal(platformName('coupang_play'), '쿠팡플레이');
assert.equal(watchCta('coupang_play', '12:34'), '쿠팡플레이에서 보기', '쿠팡플레이는 시각을 약속하지 않는다');
assert.equal(watchSceneTitle('coupang_play', '1:00–1:30'), '쿠팡플레이에서 이 회차 보기');
// 그 밖(디즈니+ 등)은 종전처럼 null — 사이트는 디즈니+ 딥링크를 만들지 않는다
assert.equal(watchUrl('disney_plus', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 0, 'entity-x'), null);
assert.equal(watchUrl('wavve', '1', 0, '1'), null);
// 계측 — URL 호스트로 플랫폼을 적는다(trackWatch)
assert.equal(watchPlatformOf('https://www.netflix.com/watch/81234567?t=1'), 'netflix');
assert.equal(watchPlatformOf('https://laftel.net/player/47088/99909'), 'laftel');
assert.equal(watchPlatformOf('https://evil.com/laftel.net'), null);
assert.equal(watchPlatformOf(null), null);
// 재생 버튼 문구(HP-709) — 플랫폼 이름을 붙이고, 시작 시각("…부터")은 넷플릭스만 약속한다(라프텔 딥링크엔 시작 시각이 없다).
assert.equal(platformName('netflix'), '넷플릭스');
assert.equal(platformName('laftel'), '라프텔');
assert.equal(platformName('disney_plus'), '디즈니+');
assert.equal(platformName('wavve'), 'wavve', '모르는 플랫폼은 코드 그대로(던지지 않는다)');
assert.equal(watchCta('netflix', '12:34'), '넷플릭스에서 12:34부터 보기');
assert.equal(watchCta('netflix', undefined), '넷플릭스에서 보기');
assert.equal(watchCta('laftel', '12:34'), '라프텔에서 보기', '라프텔은 그 시각부터 열리지 않으니 "부터"를 쓰지 않는다');
assert.equal(watchCta('wavve', '1:00'), 'wavve에서 보기');
assert.equal(watchSceneTitle('netflix', undefined), '넷플릭스에서 이 장면 보기');
assert.equal(watchSceneTitle('netflix', '1:00–1:30'), '넷플릭스에서 이 장면 보기 (1:00–1:30)');
assert.equal(watchSceneTitle('laftel', '1:00–1:30'), '라프텔에서 이 회차 보기', '라프텔은 회차 처음에 닿으므로 장면·구간을 약속하지 않는다');

// 호출부가 작품 id 를 넘기는지(정적) — 자리마다 출처가 다르다
const home = readFileSync(new URL('../catalog/app/src/pages/Home.tsx', import.meta.url), 'utf8');
const title = readFileSync(new URL('../catalog/app/src/pages/Title.tsx', import.meta.url), 'utf8');
const me = readFileSync(new URL('../catalog/app/src/pages/Me.tsx', import.meta.url), 'utf8');
const api = readFileSync(new URL('../catalog/app/src/api.ts', import.meta.url), 'utf8');
const analytics = readFileSync(new URL('../catalog/app/src/analytics.ts', import.meta.url), 'utf8');
// 다섯째 인자는 유형(contentType) — 쿠팡플레이 주소의 종류를 정한다. 잠정 작품은 작품 id 가 null 이라 유형 없이는 영화가 /episode 로 간다(HP-912).
assert.equal((home.match(/watchUrl\(top\.platform, top\.platformEpisodeId, [^,)]+, top\.titleId, top\.contentType\)/g) || []).length, 2, '홈 순위·순간 행은 titleId + 유형');
assert.match(home, /watchUrl\(s\.platform, s\.watchId, hot\?\.at, s\.titleId, s\.contentType\)/, '지금 보는 중은 titleId + 유형');
assert.match(title, /watchUrl\(c\.platform, ep\.platformEpisodeId, undefined, c\.platformContentId, c\.contentType\)/, '작품 상세 — 시각 없는 재생');
assert.match(title, /watchUrl\(c\.platform, ep\.platformEpisodeId, m\.at, c\.platformContentId, c\.contentType\)/, '작품 상세 — 순간');
assert.equal((me.match(/watchUrl\(w\.platform, \w+\.platformEpisodeId, \w+\.\w+, w\.platformContentId, w\.contentType\)/g) || []).length, 3, '내 활동 세 줄은 Work.platformContentId + 유형');
assert.equal((home + title + me).match(/watchUrl\(/g).length, 8, '호출부는 여덟 곳 — 새 호출부도 유형을 넘겨야 한다');
assert.doesNotMatch(api, /function watchUrl\(/, 'watchUrl 본체는 watch-pure.js 로 옮겼다');
assert.match(api, /export \{ watchUrl \} from '\.\/watch-pure\.js'/);
assert.match(api, /titleId: string \| null/, 'RankItem 에 titleId');
assert.match(api, /platformContentId\?: string \| null/, 'MyActivityWork.platformContentId 는 1차 서버엔 없어 optional');
assert.match(analytics, /platform: watchPlatformOf\(url\) \?\? 'other'/, 'trackWatch 는 호스트로 플랫폼을 적는다(속성 타입이 null 을 받지 않아 닿지 않는 갈래는 other)');
assert.doesNotMatch(analytics, /platform: 'netflix'/);
// 화면 글자에 '넷플릭스에서'를 박아 두지 않는다 — 라프텔 링크에 넷플릭스 문구가 붙는다(HP-709). 주석은 빼고 본다.
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
assert.doesNotMatch(stripComments(home + title + me), /넷플릭스에서/, '재생 문구는 watchCta·watchSceneTitle·platformName 으로');
assert.match(home, /\{watchCta\(top\.platform, peak \? fmtTime\(peak\.at\) : undefined\)\}/, '홈 빌보드 버튼');
assert.match(title, /\{watchCta\(c\.platform, fmtTime\(m\.at\)\)\}/, '작품 상세 순간 버튼');
assert.match(title, /\{platformName\(c\.platform\)\}에서 \{ep && c\.contentType !== 'MOVIE' \? episodeLabel\(ep, c\.contentType\) \|\| '이 회차' : ''\} 보기/, '작품 상세 첫 화면 버튼(영화는 회차 칸 없이, HP-807)');
assert.match(title, /<span>\{platformName\(c\.platform\)\}<\/span>/, '작품 상세 플랫폼 표기');
assert.equal((me.match(/title=\{watchSceneTitle\(w\.platform\)\}/g) || []).length, 2, '내 활동 채팅·좋아요 줄 툴팁');
assert.match(me, /title=\{watchSceneTitle\(w\.platform, span\)\}/, '내 활동 장면 칩 툴팁(구간)');
console.log('scripts/test-deeplink.mjs: 통과');
