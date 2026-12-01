import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { PlayIcon, ArrowUpRightIcon, PuzzlePieceIcon, HeartIcon } from '@phosphor-icons/react'
import {
  api,
  decodeEntities,
  fmtTime,
  ApiError,
  type CatalogContent,
  type CatalogEpisode,
  type ChatMessage,
  type LiveShow,
  type Moment,
  type Rating,
} from '../api'
import { useAsync, useFillCount } from '../hooks'
import { titleHref } from '../route-pure.js'
import { episodeLabel, episodeLine, episodeName, episodeTitle, hasEpisodeNumber, joinParts, seasonLabel } from '../episode-pure.js'
import { storeUrl } from '../store-pure.js'
import { platformName, watchCta, watchUrl } from '../watch-pure.js'
import { engaged, trackWatch } from '../analytics'
import { Avatar, Chip, MomentDots, PosterSlot, Reveal, Rule, SectionHead, Waveform } from '../components/primitives'
import { CardGridSkeleton, EmptyNote, RailSkeleton, RowsSkeleton } from '../components/skeleton'
import { Comments, RatingSummary } from '../components/Comments'
import { SPOILER_CUT } from '../activity-pure.js'

const SEC = 'wrap py-9'

const SUBNAV = [
  { id: 'episodes', label: '회차' },
  { id: 'moments', label: '순간과 채팅' },
  { id: 'comments', label: '평가' },
  { id: 'related', label: '함께 본 작품' },
]

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed border-line2 px-4 py-6 text-center text-[13px] text-muted">{children}</p>
}

function liveViewers(live: LiveShow[], episodeId: number | null) {
  const s = live.find((x) => x.showId === String(episodeId))
  return s ? s.segments.reduce((a, x) => a + x.viewers, 0) : 0
}

/* ═══ 히어로 ═════════════════════════════════════════════════ */
function Hero({ c, ep, live, peak, rating }: { c: CatalogContent; ep: CatalogEpisode | null; live: LiveShow[]; peak: Moment | null; rating: Rating }) {
  const viewers = liveViewers(live, ep?.episodeId ?? null)
  // 라프텔 딥링크는 작품 id 가 필수 — 카탈로그 응답의 platformContentId. 임시 작품(HP-168)이면 서버가 null 로 준다
  // (순위 행 titleId 와 같은 규칙, BE CatalogQueryService) → 링크 없음(HP-709).
  const play = ep ? watchUrl(c.platform, ep.platformEpisodeId, undefined, c.platformContentId, c.contentType) : null
  const maxShare = Math.max(1, ...c.episodes.map((e) => e.heatShare))
  // 시즌별 묶음(시즌 오름차순, 안에서 회차 오름차순). 영화·잠정 회차(진짜 회차 번호 없음, HP-807)나 시즌 정보가 없는 회차는 season 0.
  const seasons = Array.from(
    c.episodes.reduce((m, e) => { const k = hasEpisodeNumber(e, c.contentType) ? e.seasonNumber ?? 0 : 0; (m.get(k) ?? m.set(k, []).get(k)!).push(e); return m }, new Map<number, CatalogEpisode[]>()),
  ).sort((a, b) => a[0] - b[0]).map(([season, eps]) => ({ season, eps: [...eps].sort((a, b) => (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0)) }))
  // 히어로 메타 줄의 회차 — 표기('시즌1 3화'), 없으면 작품명과 다른 회차 제목. 영화는 앞에 '영화'가 이미 있어 비운다(HP-807).
  const epName = ep ? episodeName(ep, ep.title, c.title, c.contentType) : ''

  return (
    <section className={`border-b border-line bg-raise ${SEC}`}>
      <div className="flex flex-col gap-7 md:flex-row md:gap-10">
        <div className="w-[150px] shrink-0 lg:w-[190px]"><PosterSlot title={c.title} poster={c.posterUrl} /></div>

        <div className="min-w-0 flex-1">
          <h1 className="text-[34px] leading-[1.04] tracking-[-0.05em] lg:text-[40px]">{c.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-muted">
            <span>{c.contentType === 'MOVIE' ? '영화' : '시리즈'}</span>
            <Rule />
            <span>{platformName(c.platform)}</span>
            {epName && (<><Rule /><span>{epName}</span></>)}
          </div>

          <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-[150px_150px_240px_1fr] lg:gap-8">
            <div>
              <p className="text-[12px] font-semibold text-muted">지금 보는 사람</p>
              <p className="num mt-1 font-mono text-[38px] font-extrabold leading-none tracking-tight text-accent">{viewers}</p>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-muted"><a href="#comments" className="hover:text-ink">별점</a></p>
              <div className="mt-1.5"><RatingSummary rating={rating} /></div>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-muted">반응이 가장 컸던 장면의 채팅</p>
              {peak?.quote ? (
                <>
                  <p className="mt-1.5 text-[14px] font-bold leading-snug text-ink">“{decodeEntities(peak.quote)}”</p>
                  <p className="num mt-1 font-mono text-[11px] text-muted">{joinParts([ep ? episodeLabel(ep, c.contentType) : '', fmtTime(peak.at)], ' ')}</p>
                </>
              ) : (
                <p className="mt-1.5 text-[12.5px] text-faint">아직 인용할 채팅이 없습니다</p>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[12px] font-semibold text-muted">회차별 채팅 반응</p>
                              </div>
              {c.episodes.length === 0 ? (
                <p className="mt-3 text-[12.5px] text-faint">아직 회차가 없습니다.</p>
              ) : (
                /* 시즌별로 묶는다(2026-09-07 조현빈): 시즌 없이 회차 번호만 늘어놓으면 108, 162, 1, 2… 처럼
                   뒤섞여 읽히지 않는다. 시즌이 하나면 라벨 없이 그대로. 회차가 많으면 가로로 흐른다. */
                /* 격자 셀 폭 안에서 시즌 묶음이 회차 수에 비례해 폭을 나눠 갖고, 막대는 그 안에서 균등하다.
                   고정 폭을 쓰면 회차가 많을 때 셀을 밀어내 히어로 밖으로 넘친다(2026-09-07 실측). */
                <div className="mt-2.5 flex min-w-0 items-end gap-4">
                  {seasons.map((g) => (
                    <div key={g.season} className="min-w-0" style={{ flex: `${g.eps.length} 1 0`, minWidth: Math.min(g.eps.length, 3) * 16 + 16 /* '108'·'시즌4'가 잘리지 않는 최소 폭 */ }}>
                      <div className="flex h-[76px] items-end gap-[3px]">
                        {g.eps.map((e) => (
                          <a key={e.episodeId} href={titleHref(c.contentId, e.episodeId)} title={episodeLine(e, e.title, c.title, c.contentType)} onClick={() => engaged('episode_list', 'select')}
                            className="flex h-full min-w-0 flex-1 flex-col justify-end">
                            <div className="rounded-t-[2px]" style={{ height: `${Math.max(3, (e.heatShare / maxShare) * 100)}%`, background: e.episodeId === ep?.episodeId ? 'var(--color-accent)' : 'rgba(16,16,24,0.16)' }} />
                          </a>
                        ))}
                      </div>
                      {/* 회차 번호는 글자 높이(9~10px)만큼만 눌렸다 — 위아래 8px 를 더해 24px 이상으로, 음수 여백으로 배치는 그대로(HP-478). */}
                      <div className="mt-1.5 flex gap-[3px]">
                        {g.eps.map((e) => (
                          <a key={e.episodeId} href={titleHref(c.contentId, e.episodeId)} onClick={() => engaged('episode_list', 'select')}
                            className={`num min-w-0 flex-1 py-[8px] -my-[8px] whitespace-nowrap text-center font-mono leading-none hover:text-ink ${(e.episodeNumber ?? 0) >= 100 ? 'text-[9px]' : 'text-[10px]'} ${e.episodeId === ep?.episodeId ? 'font-bold text-accent' : 'text-muted'}`}>
                            {hasEpisodeNumber(e, c.contentType) ? e.episodeNumber : '·'}
                          </a>
                        ))}
                      </div>
                      {seasons.length > 1 && (
                        <p className="mt-1.5 truncate border-t border-line pt-1 text-[10.5px] font-semibold text-muted">
                          {seasonLabel(g.season) || '시즌 없음'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {play && (
              <a href={play} target="_blank" rel="noopener" onClick={() => trackWatch(play, 'title_hero')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-btn bg-accent px-4 py-2.5 text-[14px] font-bold text-white transition-all hover:brightness-110 active:translate-y-px">
                <PlayIcon size={15} weight="fill" />
                {/* 플랫폼 이름은 platformName — 라프텔 작품에 넷플릭스 문구가 붙지 않게(HP-709). */}
                {/* 영화는 회차 칸 없이 '넷플릭스에서 보기', 번호 없는 시리즈 회차는 '이 회차'(HP-807). */}
                {platformName(c.platform)}에서 {ep && c.contentType !== 'MOVIE' ? episodeLabel(ep, c.contentType) || '이 회차' : ''} 보기
                <ArrowUpRightIcon size={13} weight="bold" className="opacity-80" />
              </a>
            )}
            {/* 설치는 웹 스토어로 — data-cta 라야 설치 계측(install_cta_clicked)과 휴대폰 안내 시트(install-guide.js)를 탄다(HP-636). */}
            <a href={storeUrl('catalog_title_hero')} target="_blank" rel="noopener" data-cta="catalog_title_hero" className="inline-flex items-center gap-2 whitespace-nowrap rounded-btn border border-line2 bg-raise px-4 py-2.5 text-[14px] font-bold text-ink transition-colors hover:bg-soft">
              <PuzzlePieceIcon size={16} />
              크롬 익스텐션 설치하기
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

function SubNav() {
  const [active, setActive] = useState(SUBNAV[0].id)
  useEffect(() => {
    let raf = 0
    const pick = () => {
      raf = 0
      let cur = SUBNAV[0].id
      for (const s of SUBNAV) {
        const el = document.getElementById(s.id)
        if (el && el.getBoundingClientRect().top <= 130) cur = s.id
      }
      setActive(cur)
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(pick) }
    pick()
    window.addEventListener('scroll', on, { passive: true })
    return () => { window.removeEventListener('scroll', on); if (raf) cancelAnimationFrame(raf) }
  }, [])
  return (
    <div className="sticky top-[66px] z-30 border-b border-line bg-warm/92 backdrop-blur-md">
      <nav className="wrap flex gap-6 overflow-x-auto">
        {SUBNAV.map((s) => (
          <a key={s.id} href={`#${s.id}`}
            className={`whitespace-nowrap border-b-2 py-3 text-[13.5px] font-bold transition-colors ${s.id === active ? 'border-accent text-ink' : 'border-transparent text-muted hover:border-line2 hover:text-ink'}`}>
            {s.label}
          </a>
        ))}
      </nav>
    </div>
  )
}

/* ═══ 회차 카드 ══════════════════════════════════════════════
   카드의 몸통은 그 회차의 채팅이다. 순간은 작품 응답에 회차마다 실려 온다(HP-124 읽기 모델) — 카드가 따로 요청하지 않는다. */
function EpisodeCard({ c, e, selected, i }: { c: CatalogContent; e: CatalogEpisode; selected: boolean; i: number }) {
  const list = [...e.moments].sort((a, b) => b.strength - a.strength).slice(0, 3).sort((a, b) => a.at - b.at)
  const top = list.reduce<Moment | null>((a, x) => (!a || x.strength > a.strength ? x : a), null)
  const duration = list.length ? Math.max(...list.map((x) => x.at)) * 1.15 : 1
  // 제목 줄 — 카드 제목이 표기('시즌1 3화')일 때만 회차 제목을 덧붙인다. 표기가 없으면 제목이 이미 카드 제목이다(HP-807).
  const sub = episodeLabel(e, c.contentType) ? episodeTitle(e.title, e, c.title, c.contentType) : ''
  return (
    <Reveal delay={Math.min(i, 6) * 0.03} className="flex">
      <a href={titleHref(c.contentId, e.episodeId) + '#moments'} onClick={() => engaged('episode_list', 'select')}
        className={`flex w-full flex-col rounded-md border p-4 transition-colors ${selected ? 'border-accent/30 bg-accentw' : 'border-line bg-raise hover:bg-soft'}`}>
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-2">
            {/* 영화 카드는 회차 칸이 없어(HP-807) 이 자리만 종류 이름 '영화'를 직접 적는다. */}
            <h3 className="text-[20px]">{c.contentType === 'MOVIE' ? '영화' : episodeName(e, e.title, c.title, c.contentType) || '회차'}</h3>
            {list.length > 0 && <span className="text-[11.5px] text-muted">순간 {list.length}개</span>}
          </div>
          {e.heatShare > 0 && <span className="text-[11px] text-faint">채팅 반응 {e.heatShare}</span>}
        </div>
        <p className="mt-1 truncate text-[13px] text-ink2">
          {top ? (<><span className={`num font-mono font-bold ${selected ? 'text-accent' : 'text-ink'}`}>{fmtTime(top.at)}</span> 최고 반응 장면</>) : (sub || ' ')}
        </p>
        <ul className="mt-3 flex min-h-[64px] flex-col gap-1.5 border-t border-line pt-3">
          {list.filter((x) => x.quote).map((x) => (
            <li key={x.at} className="grid grid-cols-[44px_1fr] gap-x-2 text-[12.5px] leading-snug">
              <span className="num font-mono text-[11px] text-faint">{fmtTime(x.at)}</span>
              <span className="truncate text-ink2">{decodeEntities(x.quote)}</span>
            </li>
          ))}
          {list.length === 0 && <li className="text-[12px] text-faint">아직 순간이 없습니다.</li>}
        </ul>
        <div className="mt-auto pt-3">
          <MomentDots moments={list.map((x) => ({ id: String(x.at), sec: x.at }))} duration={duration} activeSec={top?.at} />
        </div>
      </a>
    </Reveal>
  )
}

function Episodes({ c, selected }: { c: CatalogContent; selected: CatalogEpisode | null }) {
  const [sort, setSort] = useState<'ep' | 'heat'>('ep')
  const list = [...c.episodes].sort((a, b) =>
    sort === 'ep' ? (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0) || (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0) : b.heatShare - a.heatShare)
  return (
    <section id="episodes" className={`scroll-mt-28 ${SEC}`}>
      <SectionHead title="회차"
        action={
          <div className="flex gap-1 rounded-sm bg-sink p-0.5 text-[12px] font-bold" role="group" aria-label="정렬">
            {(['ep', 'heat'] as const).map((k) => (
              <button key={k} type="button" onClick={() => { setSort(k); engaged('episode_list', 'sort', { sort: k }) }} aria-pressed={sort === k}
                className={`rounded-[6px] px-2.5 py-1 transition-colors ${sort === k ? 'bg-raise text-ink shadow-[0_1px_2px_rgba(16,16,24,0.12)]' : 'text-muted hover:text-ink'}`}>
                {k === 'ep' ? '회차순' : '반응순'}
              </button>
            ))}
          </div>
        } />
      {list.length === 0 ? (
        <>
          <CardGridSkeleton count={4} loading={false} />
          <EmptyNote>아직 회차가 없습니다.</EmptyNote>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((e, i) => <EpisodeCard key={e.episodeId} c={c} e={e} selected={e.episodeId === selected?.episodeId} i={i} />)}
        </div>
      )}
    </section>
  )
}

/* ═══ 순간 + 채팅 (마스터-디테일) ═══════════════════════════ */
function Moments({ c, ep, moments, momentsLoading, bars, onPeak }: { c: CatalogContent; ep: CatalogEpisode | null; moments: Moment[]; momentsLoading: boolean; bars: { values: number[]; duration: number }; onPeak: (m: Moment | null) => void }) {
  const [sel, setSel] = useState(0)
  const reduce = useReducedMotion()
  const episodeId = ep?.episodeId ?? null
  const peakIdx = moments.reduce((bi, m, i, arr) => (m.strength > (arr[bi]?.strength ?? -1) ? i : bi), 0)
  useEffect(() => { setSel(peakIdx) }, [peakIdx, episodeId])
  useEffect(() => { onPeak(moments[peakIdx] ?? null) }, [moments, peakIdx, onPeak])
  const m = moments[sel] ?? null
  const chats = useAsync(
    () => (episodeId && m ? api.messages(episodeId, Math.max(0, m.at - 15), m.at + 45, 60) : null),
    [episodeId, m?.at],
  )
  const log = useMemo(() => {
    const items = chats.data?.items ?? []
    return items
      .filter((x) => x.moderationStatus === 'visible' && (x.spoilerScore == null || x.spoilerScore < SPOILER_CUT) && x.message.trim())
      .sort((a, b) => b.likeCount - a.likeCount || a.playbackTime - b.playbackTime)
      .slice(0, 8)
      .sort((a, b) => a.playbackTime - b.playbackTime)
  }, [chats.data])
  const play = ep && m ? watchUrl(c.platform, ep.platformEpisodeId, m.at, c.platformContentId, c.contentType) : null // 작품 id(HP-709)

  return (
    <section id="moments" className={`scroll-mt-28 border-y border-line bg-soft ${SEC}`}>
      <SectionHead title="순간" chip={ep && c.contentType !== 'MOVIE' ? <Chip>{episodeName(ep, ep.title, c.title, c.contentType) || '회차'}</Chip> : undefined}
      />

      {moments.length === 0 ? (
        <>
          <RowsSkeleton rows={5} loading={momentsLoading} />
          {!momentsLoading && <EmptyNote>아직 순간이 없습니다.</EmptyNote>}
        </>
      ) : (
        <>
          {bars.duration > 0 && (
            <div className="px-1">
              <Waveform values={bars.values} height={64} active={m ? [m.at / bars.duration - 0.026, m.at / bars.duration + 0.026] : undefined} />
              <div className="relative mt-2 h-px bg-line2">
                {/* 누르는 칸 24px(WCAG 2.5.8, HP-478, 종전 20px) — 보이는 점(6·9px)은 안쪽 span 이라 모양은 같다. */}
                {moments.map((mm, i) => (
                  <button key={mm.at} type="button" onClick={() => { setSel(i); engaged('moments', 'select') }} aria-label={`${fmtTime(mm.at)} 순간 ${i + 1}`} aria-pressed={i === sel}
                    className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2" style={{ left: `${(mm.at / bars.duration) * 100}%` }}>
                    <span className="mx-auto block rounded-full ring-4 ring-soft" style={{ width: i === sel ? 9 : 6, height: i === sel ? 9 : 6, background: i === sel ? 'var(--color-accent)' : 'var(--color-faint)' }} />
                  </button>
                ))}
              </div>
              <div className="mt-2 flex justify-between font-mono text-[10.5px] text-faint"><span>00:00</span><span>{fmtTime(bars.duration)}</span></div>
            </div>
          )}

          <div className="mt-5 grid gap-4 lg:grid-cols-[320px_1fr] lg:gap-6">
            <ol className="grid auto-rows-fr divide-y divide-line overflow-hidden rounded-md border border-line bg-raise">
              {moments.map((mm, i) => {
                const on = i === sel
                return (
                  <li key={mm.at} className="flex">
                    <button type="button" onClick={() => { setSel(i); engaged('moments', 'select') }} aria-pressed={on}
                      className={`grid w-full grid-cols-[64px_1fr_auto] items-center gap-x-3 px-4 py-3 text-left transition-colors ${on ? 'bg-accentw' : 'hover:bg-soft'}`}>
                      <span className={`num font-mono text-[15px] font-bold ${on ? 'text-accent' : 'text-ink'}`}>{fmtTime(mm.at)}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-bold text-ink">순간 {i + 1}{i === peakIdx ? ' · 최고 반응' : ''}</span>
                        <span className="block truncate text-[12px] text-muted">{mm.quote ? `“${decodeEntities(mm.quote)}”` : '대표 채팅 없음'}</span>
                      </span>
                      <span className={`num font-mono text-[12px] ${on ? 'font-bold text-accent' : 'text-muted'}`} title="이 회차 안의 상대 강도">{mm.strength}</span>
                    </button>
                  </li>
                )
              })}
            </ol>

            {m && (
              <motion.div key={m.at} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="flex min-w-0 flex-col overflow-hidden rounded-md border border-line bg-raise">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-3.5">
                  <p className="num font-mono text-[22px] font-extrabold leading-none tracking-tight text-accent">{fmtTime(m.at)}</p>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold text-ink">순간 {sel + 1}</p>
                  </div>
                  {play && (
                    <a href={play} target="_blank" rel="noopener" onClick={() => trackWatch(play, 'moment')} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-btn bg-accent px-3.5 py-2 text-[13px] font-bold text-white transition-all hover:brightness-110">
                      <PlayIcon size={12} weight="fill" />{watchCta(c.platform, fmtTime(m.at))}<ArrowUpRightIcon size={11} weight="bold" className="opacity-80" />
                    </a>
                  )}
                </div>
                {/* amp-mask = 세션 리플레이 글자 가림(HP-457) — 남의 채팅·닉네임이 녹화에 찍히지 않게 */}
                <ol className="amp-mask flex-1 divide-y divide-line">
                  {log.map((x: ChatMessage) => (
                    <li key={x.id} className="grid grid-cols-[52px_28px_1fr_auto] items-start gap-x-3 px-5 py-3">
                      <span className="num pt-[3px] font-mono text-[11px] text-faint">{fmtTime(x.playbackTime)}</span>
                      <Avatar ch={(x.displayName ?? '익').slice(0, 1)} />
                      <p className="text-[14px] leading-relaxed text-ink">{decodeEntities(x.message)}</p>
                      <span className="flex items-center gap-1 pt-[3px] text-[11.5px] text-muted">
                        <HeartIcon size={12} weight="fill" className="text-accent" /><span className="num font-mono">{x.likeCount}</span>
                      </span>
                    </li>
                  ))}
                  {!chats.loading && log.length === 0 && <li className="px-5 py-6 text-center text-[12.5px] text-muted">채팅이 없습니다.</li>}
                </ol>
                <div className="flex items-center justify-end border-t border-line bg-soft px-5 py-3">
                  <a href={storeUrl('catalog_title')} target="_blank" rel="noopener" data-cta="catalog_title" className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-ink hover:text-accent"><PuzzlePieceIcon size={14} />크롬 익스텐션 설치하기</a>
                </div>
              </motion.div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function Related({ items }: { items: CatalogContent['alsoWatched'] }) {
  const fill = useFillCount(140, 16, 1)
  return (
    <section id="related" className={`scroll-mt-28 border-t border-line ${SEC}`}>
      <SectionHead title="함께 본 작품" />
      {items.length === 0 ? (
        <div ref={fill.ref}>
          <RailSkeleton count={fill.count} loading={false} />
          <EmptyNote>아직 함께 본 작품이 없습니다.</EmptyNote>
        </div>
      ) : (
        <ul ref={fill.ref} className="fill-grid rail-sm" style={{ '--min': '140px', '--gx': '16px', '--gy': '0px' } as React.CSSProperties}>
          {items.map((t, i) => (
            <li key={t.contentId} hidden={i >= fill.limit}>
              <a href={titleHref(t.contentId)} className="group block" onClick={() => engaged('also_watched', 'click')}>
                <PosterSlot title={t.title} poster={t.posterUrl} />
                <p className="mt-2 truncate text-[12.5px] font-bold text-ink">{t.title}</p>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ═══ 작품 상세 ══════════════════════════════════════════════ */
/* review = #/title/{id}/review 로 들어옴 — 평가 칸으로 스크롤·포커스(HP-443). 같은 작품 안에서 해시만 바뀌어도(remount 없이) Comments 가 effect 로 잡는다. */
export default function Title({ contentId, episodeId, review }: { contentId: number; episodeId: number | null; review: boolean }) {
  const detail = useAsync(() => api.catalogContent(contentId), [contentId])
  const live = useAsync(() => api.liveScenes(), [])
  const c = detail.data
  const ep = useMemo<CatalogEpisode | null>(() => {
    if (!c) return null
    return c.episodes.find((e) => e.episodeId === episodeId)
      ?? [...c.episodes].sort((a, b) => b.heatShare - a.heatShare)[0]
      ?? null
  }, [c, episodeId])
  // 선택한 회차의 파형·순간 한 번(HP-124 읽기 모델). 회차를 바꾸면 그 회차 것만 다시 받는다.
  const epDetail = useAsync(() => (ep ? api.catalogEpisode(ep.episodeId).catch(() => null) : null), [ep?.episodeId])
  const bars = useMemo(() => ({ values: epDetail.data?.bars.length ? epDetail.data.bars : [], duration: epDetail.data?.durationSec ?? 0 }), [epDetail.data])
  const [peak, setPeak] = useState<Moment | null>(null)
  const [rating, setRating] = useState<Rating>({ average: null, count: 0 })
  useEffect(() => { if (c) setRating(c.rating) }, [c])
  const onRating = useCallback((r: Rating) => setRating(r), [])

  if (detail.loading) {
    return (
      <section className={`border-b border-line bg-raise ${SEC}`} aria-busy>
        <div className="flex flex-col gap-7 md:flex-row md:gap-10">
          <div className="skeleton w-[150px] shrink-0 rounded-md lg:w-[190px]" style={{ aspectRatio: '2 / 3' }} />
          <div className="min-w-0 flex-1">
            <div className="skeleton h-9 w-2/5 rounded-sm" />
            <div className="skeleton mt-3 h-4 w-1/3 rounded-sm" />
            <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-[168px_260px_1fr] lg:gap-8">
              <div className="skeleton h-16 rounded-sm" /><div className="skeleton h-16 rounded-sm" /><div className="skeleton h-24 rounded-sm" />
            </div>
            <div className="skeleton mt-6 h-10 w-52 rounded-btn" />
          </div>
        </div>
      </section>
    )
  }
  if (detail.error || !c) {
    const notDeployed = detail.error instanceof ApiError && (detail.error.status === 404 || detail.error.status === 401)
    return (
      <section className={SEC}>
        <Empty>
          {notDeployed
            ? '작품을 찾을 수 없습니다.'
            : `작품을 불러오지 못했습니다: ${detail.error?.message}`}
        </Empty>
      </section>
    )
  }

  return (
    <>
      <Hero c={c} ep={ep} live={live.data?.shows ?? []} peak={peak} rating={rating} />
      <SubNav />
      <Episodes c={c} selected={ep} />
      <Moments c={c} ep={ep} moments={epDetail.data?.moments ?? ep?.moments ?? []} momentsLoading={epDetail.loading} bars={bars} onPeak={setPeak} />
      <Comments contentId={c.contentId} onRating={onRating} focusWrite={review} />
      <Related items={c.alsoWatched} />
    </>
  )
}
