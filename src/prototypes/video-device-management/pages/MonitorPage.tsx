/**
 * 视频监控（UR2.1 实时监控 / UR2.3 视频回放）
 *
 * 原「视频远程集中监控」与「视频回放查询」两个入口合并为本页。
 * 两个 Tab 共用同一套现网交互：左树分组批量点播 / 摄像头点播到选中分屏，
 * 右下角状态栏提供分屏切换、全屏、全部关闭。
 * 视频回放默认逐窗口独立控制；底部控制条「是否同播」勾选后，各窗口按查询开始时间对齐，
 * 播放 / 暂停 / 进度拖拽 / 倍速改为全局控制所有在播窗口。
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Camera as CameraIcon,
    Maximize2,
    Minimize2,
    Pause,
    Play,
    PowerOff,
    RotateCcw,
    RotateCw,
    Search,
    Video,
    X,
} from 'lucide-react';
import { DeviceDomainData } from '../data';
import {
    LAYOUTS,
    LayoutSize,
    PLAY_MODE_TIPS,
    PLAYBACK_LAYOUTS,
    PLAYBACK_SLOT_COUNT,
    PlayMode,
    QUICK_RANGES,
    QuickRangeKey,
    RecordSegment,
    SLOT_COUNT,
    TimeRange,
    fmtClock,
    fmtDateTime,
    fromLocalInput,
    frameOf,
    gridColumns,
    hasRecordAt,
    matchSmoothFps,
    orderCameras,
    quickRange,
    readClientCapacity,
    segmentsForRange,
    smoothBitrate,
    streamStats,
    toLocalInput,
} from '../monitor-data';
import { MonitorTree } from '../components/MonitorTree';
import { PlaybackTimeline } from '../components/PlaybackTimeline';
import { Button, Checkbox, message } from '../components/ui';

type TabKey = 'live' | 'playback';

/** 倍速：0.5 ~ 2 倍连续可拖，步进 0.1；刻度文字只作参考锚点 */
const SPEED_MIN = 0.5;
const SPEED_MAX = 2;
const SPEED_STEP = 0.1;
const SPEED_MARKS = [0.5, 1, 1.5, 2];

const fmtSpeed = (value: number) => String(Number(value.toFixed(1)));

/** 单个回放窗口的播放状态；同播开启时由全局控制对齐 */
interface SlotPlayback {
    cursor: number;
    playing: boolean;
    speed: number;
}

/** 一面视频墙的槽位状态：点播记录、选中窗口、单窗口放大、分屏档位 */
function useWall(initialIds: string[], slotCount: number, defaultLayout: LayoutSize) {
    const [slots, setSlots] = useState<(string | null)[]>(() => {
        const init: (string | null)[] = Array(slotCount).fill(null);
        initialIds.slice(0, slotCount).forEach((id, index) => {
            init[index] = id;
        });
        return init;
    });
    const [active, setActive] = useState(0);
    const [solo, setSolo] = useState(-1);
    const [layout, setLayout] = useState<LayoutSize>(defaultLayout);
    return { slots, setSlots, active, setActive, solo, setSolo, layout, setLayout, slotCount };
}

interface MonitorPageProps {
    data: DeviceDomainData;
    /** 初始 Tab，默认实时监控 */
    initialTab?: TabKey;
    /** 回放初始筛选区间（事件回放场景），不传则为「今天」 */
    initialRange?: TimeRange;
    /** 只保留回放，不显示 Tab 切换 */
    playbackOnly?: boolean;
    /** 事件回放：区间内视为连续录像 */
    continuousRecord?: boolean;
    /** 左侧平铺摄像头列表，不展示分组树 */
    flatCameraList?: boolean;
}

export function MonitorPage({
    data,
    initialTab = 'live',
    initialRange: presetRange,
    playbackOnly = false,
    continuousRecord = false,
    flatCameraList = false,
}: MonitorPageProps) {
    const ordered = useMemo(() => orderCameras(data), [data]);
    const cameraMap = useMemo(() => new Map(ordered.map((item) => [item.camera.id, item])), [ordered]);
    const defaultIds = useMemo(() => ordered.slice(0, 4).map((item) => item.camera.id), [ordered]);

    const [tab, setTab] = useState<TabKey>(playbackOnly ? 'playback' : initialTab);

    const live = useWall(defaultIds, SLOT_COUNT, 4);
    const playback = useWall(
        defaultIds,
        PLAYBACK_SLOT_COUNT,
        presetRange && defaultIds.length <= 1 ? 1 : 4,
    );

    const segmentsOf = (cameraId: string, range: TimeRange): RecordSegment[] => {
        if (!continuousRecord) return segmentsForRange(cameraId, range);
        const end = Math.min(range.to, Date.now());
        return end > range.from ? [{ start: range.from, end }] : [];
    };
    const wall = tab === 'live' ? live : playback;
    const layout = wall.layout;

    const visibleSlots = wall.slots.slice(0, layout);
    const playingIds = visibleSlots.filter((id): id is string => !!id);

    /* ================= 回放窗口状态（先于点播逻辑声明，供点播复位使用） ================= */

    const initialRange = useMemo(() => presetRange ?? quickRange('today'), []);
    const [fromText, setFromText] = useState(() => toLocalInput(initialRange.from));
    const [toText, setToText] = useState(() => toLocalInput(initialRange.to));
    const [quickKey, setQuickKey] = useState<QuickRangeKey | ''>(presetRange ? '' : 'today');
    const [query, setQuery] = useState<{ range: TimeRange; token: number }>(() => ({
        range: initialRange,
        token: 0,
    }));
    const [loading, setLoading] = useState(false);
    const [speedTip, setSpeedTip] = useState(false);
    /** 是否同播：开启后各窗口对齐查询开始时间，底部控件全局生效 */
    const [syncPlay, setSyncPlay] = useState(false);
    const [slotPlay, setSlotPlay] = useState<SlotPlayback[]>(() =>
        Array.from({ length: PLAYBACK_SLOT_COUNT }, () => ({
            cursor: initialRange.from,
            playing: false,
            speed: 1,
        })),
    );

    const patchSlotPlay = (slot: number, partial: Partial<SlotPlayback>) =>
        setSlotPlay((prev) => prev.map((item, index) => (index === slot ? { ...item, ...partial } : item)));

    /** 对当前分屏内所有有画面的回放窗口统一打补丁 */
    const patchOccupiedPlay = (partial: Partial<SlotPlayback>) => {
        setSlotPlay((prev) =>
            prev.map((item, index) => {
                if (index >= playback.layout || !playback.slots[index]) return item;
                return { ...item, ...partial };
            }),
        );
    };

    /** 窗口内的起播点：区间起点无录像时落到该路最早一段录像（独立模式） */
    const startCursorOf = (cameraId: string, range: TimeRange): number => {
        const segments = segmentsOf(cameraId, range);
        if (hasRecordAt(segments, range.from)) return range.from;
        return segments.length ? segments[0].start : range.from;
    };

    /** 开启同播时：全部在播窗口按查询开始时间重新对齐并起播 */
    const resyncToQuery = (speed = 1) => {
        patchOccupiedPlay({ cursor: query.range.from, playing: true, speed });
    };

    /* ================= 点播 / 分屏（两个 Tab 一致） ================= */

    const playCamera = (cameraId: string) => {
        const slot = Math.min(wall.active, layout - 1);
        wall.setSlots((prev) => {
            const next = [...prev];
            next[slot] = cameraId;
            return next;
        });
        wall.setActive((slot + 1) % layout);
        if (tab === 'playback') {
            if (syncPlay) {
                const leaderSlot = Math.min(playback.active, playback.layout - 1);
                const leader =
                    slotPlay.find((item, index) => index < playback.layout && playback.slots[index]) ??
                    slotPlay[leaderSlot] ??
                    { cursor: query.range.from, playing: true, speed: 1 };
                patchSlotPlay(slot, {
                    cursor: leader.cursor,
                    playing: leader.playing,
                    speed: leader.speed,
                });
            } else {
                patchSlotPlay(slot, { cursor: startCursorOf(cameraId, query.range), playing: true });
            }
        }
    };

    const batchPlay = (cameraIds: string[]) => {
        if (!cameraIds.length) {
            message.warning('该分组下暂无摄像头');
            return;
        }
        const picked = cameraIds.slice(0, layout);
        wall.setSlots(() => {
            const next: (string | null)[] = Array(wall.slotCount).fill(null);
            picked.forEach((id, index) => {
                next[index] = id;
            });
            return next;
        });
        wall.setActive(picked.length < layout ? picked.length : 0);
        wall.setSolo(-1);
        if (tab === 'playback') {
            const syncCursor = query.range.from;
            const syncSpeed =
                slotPlay.find((item, index) => index < playback.layout && playback.slots[index])?.speed ?? 1;
            setSlotPlay((prev) =>
                prev.map((item, index) => {
                    const cameraId = picked[index];
                    if (!cameraId) return { ...item, cursor: query.range.from, playing: false };
                    if (syncPlay) {
                        return { ...item, cursor: syncCursor, playing: true, speed: syncSpeed };
                    }
                    return { ...item, cursor: startCursorOf(cameraId, query.range), playing: true };
                }),
            );
        }
        message.success(
            cameraIds.length > picked.length
                ? `分组共 ${cameraIds.length} 路，已按 ${layout} 分屏播放前 ${picked.length} 路`
                : `已批量播放 ${picked.length} 路`,
        );
    };

    const closeSlot = (slot: number) => {
        wall.setSlots((prev) => {
            const next = [...prev];
            next[slot] = null;
            return next;
        });
        wall.setActive(slot);
        if (wall.solo === slot) wall.setSolo(-1);
        if (tab === 'playback') patchSlotPlay(slot, { playing: false });
    };

    const closeAll = () => {
        if (!playingIds.length) return;
        wall.setSlots(Array(wall.slotCount).fill(null));
        wall.setActive(0);
        wall.setSolo(-1);
        if (tab === 'playback') {
            setSlotPlay((prev) => prev.map((item) => ({ ...item, playing: false })));
        }
        message.success('已关闭全部画面');
    };

    const changeLayout = (next: LayoutSize) => {
        const dropped = wall.slots.slice(next).filter(Boolean).length;
        wall.setLayout(next);
        wall.setActive((prev) => Math.min(prev, next - 1));
        wall.setSolo(-1);
        if (dropped) message.info(`切换为 ${next} 分屏，${dropped} 路移出画面，切回后自动复位`);
    };

    const stageRef = useRef<HTMLDivElement>(null);
    const toggleStageFullscreen = () => {
        const el = stageRef.current;
        if (!el) return;
        if (document.fullscreenElement) {
            document.exitFullscreen?.();
            return;
        }
        const request = el.requestFullscreen?.bind(el);
        if (!request) {
            message.warning('当前环境不支持全屏');
            return;
        }
        request().catch(() => message.warning('全屏被浏览器拒绝'));
    };

    /* ================= 实时监控 ================= */

    const [liveClock, setLiveClock] = useState(() => Date.now());
    useEffect(() => {
        if (tab !== 'live') return;
        const id = setInterval(() => setLiveClock(Date.now()), 1000);
        return () => clearInterval(id);
    }, [tab]);

    /** 每路实时窗口的播放模式，回放不使用 */
    const [slotModes, setSlotModes] = useState<PlayMode[]>(() => Array(SLOT_COUNT).fill('hd'));
    const clientCapacity = useMemo(() => readClientCapacity(), []);
    /** 流畅帧率随当前分屏路数重算，不落配置 */
    const smoothFps = useMemo(
        () => matchSmoothFps(live.layout, clientCapacity),
        [live.layout, clientCapacity],
    );

    const setSlotMode = (slot: number, mode: PlayMode) => {
        setSlotModes((prev) => prev.map((item, index) => (index === slot ? mode : item)));
    };

    const applyAllModes = (mode: PlayMode) => {
        setSlotModes(Array(SLOT_COUNT).fill(mode));
        if (mode === 'smooth') {
            message.info('已全部切换为流畅');
            return;
        }
        message.success('已全部切换为高清');
    };

    const playingModes = live.slots
        .slice(0, live.layout)
        .map((id, index) => (id ? slotModes[index] : null))
        .filter((mode): mode is PlayMode => !!mode);
    const allHd = playingModes.length > 0 && playingModes.every((mode) => mode === 'hd');
    const allSmooth = playingModes.length > 0 && playingModes.every((mode) => mode === 'smooth');

    /** 总流量：高清按主码流累加，流畅按图片帧码率累加 */
    const totalFlow = visibleSlots.reduce((sum, id, index) => {
        if (!id || tab !== 'live') return sum;
        const camera = cameraMap.get(id)?.camera;
        if (!camera) return sum;
        return sum + (slotModes[index] === 'smooth' ? smoothBitrate(smoothFps) : streamStats(camera.channelId).bitrate);
    }, 0);

    /* ================= 视频回放 ================= */

    const playbackIds = playback.slots.slice(0, playback.layout).filter((id): id is string => !!id);
    const segmentMap = useMemo(() => {
        const map = new Map<string, RecordSegment[]>();
        playbackIds.forEach((id) => map.set(id, segmentsOf(id, query.range)));
        return map;
    }, [playbackIds.join('|'), query.token]);

    const applyQuick = (key: QuickRangeKey) => {
        const next = quickRange(key);
        setQuickKey(key);
        setFromText(toLocalInput(next.from));
        setToText(toLocalInput(next.to));
    };

    const runQuery = () => {
        const range: TimeRange = { from: fromLocalInput(fromText), to: fromLocalInput(toText) };
        if (!range.from || !range.to) {
            message.warning('请填写完整的开始时间与结束时间');
            return;
        }
        if (range.to <= range.from) {
            message.warning('结束时间须晚于开始时间');
            return;
        }
        if (!playingIds.length) {
            message.warning('请先从左侧摄像头列表选择需要回放的摄像头');
            return;
        }
        setQuery((prev) => ({ range, token: prev.token + 1 }));
        setSlotPlay((prev) => prev.map((item) => ({ ...item, cursor: range.from, playing: false })));
        setLoading(true);
    };

    /** 加载完成后：独立模式各窗口落到自己最早一段；同播模式全部对齐查询开始时间 */
    const playbackSlotsRef = useRef(playback.slots);
    playbackSlotsRef.current = playback.slots;
    const syncPlayRef = useRef(syncPlay);
    syncPlayRef.current = syncPlay;

    useEffect(() => {
        if (!loading) return;
        const timer = setTimeout(() => {
            setLoading(false);
            const sync = syncPlayRef.current;
            setSlotPlay((prev) =>
                prev.map((item, index) => {
                    const cameraId = playbackSlotsRef.current[index];
                    if (!cameraId) return { ...item, cursor: query.range.from, playing: false };
                    if (sync) {
                        return { ...item, cursor: query.range.from, playing: true };
                    }
                    return { ...item, cursor: startCursorOf(cameraId, query.range), playing: true };
                }),
            );
        }, 700);
        return () => clearTimeout(timer);
    }, [loading, query.token]);

    /** 首次进入回放 Tab 时按默认时间范围自动加载 */
    const playbackReady = useRef(false);
    useEffect(() => {
        if (tab !== 'playback' || playbackReady.current) return;
        playbackReady.current = true;
        setLoading(true);
    }, [tab]);

    /** 播放推进：按各窗口倍速走游标；同播时倍速已对齐，进度保持一致 */
    useEffect(() => {
        if (tab !== 'playback' || loading) return;
        const step = 250;
        const id = setInterval(() => {
            setSlotPlay((prev) => {
                let changed = false;
                const next = prev.map((item, index) => {
                    if (!item.playing || !playbackSlotsRef.current[index]) return item;
                    changed = true;
                    const ms = item.cursor + step * item.speed;
                    if (ms >= query.range.to) return { ...item, cursor: query.range.to, playing: false };
                    return { ...item, cursor: ms };
                });
                return changed ? next : prev;
            });
        }, step);
        return () => clearInterval(id);
    }, [tab, loading, query.token, query.range.to]);

    /** 播放控制条与时间轴：独立模式只控选中窗口，同播模式全局控制 */
    const activeSlot = Math.min(playback.active, playback.layout - 1);
    const activeCameraId = playback.slots[activeSlot] ?? null;
    const activeCamera = activeCameraId ? cameraMap.get(activeCameraId) : undefined;
    const firstOccupiedSlot = playback.slots.slice(0, playback.layout).findIndex((id) => !!id);
    const controlSlot =
        syncPlay && !activeCameraId && firstOccupiedSlot >= 0 ? firstOccupiedSlot : activeSlot;
    const activeState = slotPlay[controlSlot] ?? { cursor: query.range.from, playing: false, speed: 1 };
    const occupiedCount = playback.slots.slice(0, playback.layout).filter(Boolean).length;
    const controlsControllable = syncPlay
        ? occupiedCount > 0 && !loading
        : !!activeCameraId && !loading;

    const clampCursor = (ms: number) => Math.min(query.range.to, Math.max(query.range.from, ms));

    const seekControls = (ms: number) => {
        if (!controlsControllable) return;
        const cursor = clampCursor(ms);
        if (syncPlay) {
            patchOccupiedPlay({ cursor });
            return;
        }
        patchSlotPlay(activeSlot, { cursor });
    };

    const togglePlayControls = () => {
        if (!controlsControllable) return;
        if (syncPlay) {
            patchOccupiedPlay({ playing: !activeState.playing });
            return;
        }
        patchSlotPlay(activeSlot, { playing: !activeState.playing });
    };

    const setSpeedControls = (speed: number) => {
        if (!controlsControllable) return;
        if (syncPlay) {
            patchOccupiedPlay({ speed });
            return;
        }
        patchSlotPlay(activeSlot, { speed });
    };

    const toggleSyncPlay = (next: boolean) => {
        setSyncPlay(next);
        if (!next) return;
        if (!occupiedCount || loading) {
            message.info('已开启同播，查询或点播后将按查询开始时间对齐');
            return;
        }
        const speed = activeState.speed || 1;
        resyncToQuery(speed);
        message.success('已开启同播，各窗口已按查询开始时间重新同步播放');
    };

    const activeTrack = activeCameraId
        ? {
              cameraId: activeCameraId,
              name: activeCamera?.camera.name || activeCameraId,
              segments: segmentMap.get(activeCameraId) || [],
          }
        : null;

    /* ================= 渲染 ================= */

    useEffect(() => {
        if (wall.solo < 0) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') wall.setSolo(-1);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [wall.solo]);

    const renderWindow = (slot: number, cameraId: string | null) => {
        const entry = cameraId ? cameraMap.get(cameraId) : undefined;
        const camera = entry?.camera;
        const selected = wall.active === slot;
        const solo = wall.solo === slot;
        const stats = camera ? streamStats(camera.channelId) : null;
        const mode: PlayMode = slotModes[slot] ?? 'hd';
        const smooth = tab === 'live' && mode === 'smooth';
        const segments = cameraId ? segmentMap.get(cameraId) || [] : [];
        const state = slotPlay[slot] ?? { cursor: query.range.from, playing: false, speed: 1 };
        const onAir =
            !!camera && (tab === 'live' || (!loading && hasRecordAt(segments, state.cursor)));

        return (
            <div
                key={`slot-${slot}`}
                className={[
                    'vdm-mon-window',
                    selected ? 'is-selected' : '',
                    camera ? '' : 'is-idle',
                    smooth ? 'is-smooth' : '',
                ]
                    .filter(Boolean)
                    .join(' ')}
                onClick={() => wall.setActive(slot)}
                onDoubleClick={() => camera && wall.setSolo(solo ? -1 : slot)}
            >
                {onAir && camera ? (
                    <>
                        <img
                            className="vdm-mon-frame"
                            src={frameOf(camera.name, entry?.group || '')}
                            alt={`${camera.name} 画面`}
                        />
                        <div className="vdm-mon-grain" aria-hidden="true" />
                    </>
                ) : camera ? (
                    <div className="vdm-mon-blank">
                        {loading ? '正在加载录像…' : segments.length === 0 ? '所选时段无录像' : '当前时段无录像'}
                    </div>
                ) : (
                    <div className="vdm-mon-blank">
                        {selected ? '已选中，从左侧选择摄像头' : `窗口 ${slot + 1}`}
                    </div>
                )}

                {camera ? (
                    <>
                        <div className="vdm-mon-osd is-top">
                            {tab === 'live' ? (
                                <>
                                    <span className="vdm-mon-chip is-live">
                                        <i />
                                        LIVE
                                    </span>
                                    <span className={`vdm-mon-chip${smooth ? ' is-smooth' : ''}`}>
                                        {smooth ? '流畅' : '高清'}
                                    </span>
                                </>
                            ) : (
                                <span className={`vdm-mon-chip${state.playing ? ' is-playing' : ''}`}>
                                    {state.playing ? `播放中 ${fmtSpeed(state.speed)}倍` : '已暂停'}
                                </span>
                            )}
                            <span className="vdm-mon-osd-name">{camera.name}</span>
                        </div>
                        <div className="vdm-mon-osd is-top-right">
                            {fmtDateTime(tab === 'live' ? liveClock : state.cursor)}
                        </div>
                        {onAir && stats ? (
                            <div className="vdm-mon-osd is-bottom-right">
                                {tab === 'live'
                                    ? smooth
                                        ? `图片帧 · ${smoothFps}fps · 无声`
                                        : `${stats.resolution} · ${stats.fps}fps`
                                    : `${stats.resolution} · ${stats.fps}fps · ${stats.bitrate}kbps`}
                            </div>
                        ) : null}
                        <div className="vdm-mon-window-tools">
                            {tab === 'live' ? (
                                <div
                                    className="vdm-mon-mode"
                                    onClick={(e) => e.stopPropagation()}
                                    onDoubleClick={(e) => e.stopPropagation()}
                                >
                                    {(['hd', 'smooth'] as PlayMode[]).map((item) => (
                                        <button
                                            key={item}
                                            type="button"
                                            className={mode === item ? 'is-active' : ''}
                                            onClick={() => setSlotMode(slot, item)}
                                        >
                                            {item === 'hd' ? '高清' : '流畅'}
                                        </button>
                                    ))}
                                    <div className="vdm-mon-mode-tip" role="tooltip">
                                        <p>
                                            <b>高清</b>：{PLAY_MODE_TIPS.hd}
                                        </p>
                                        <p>
                                            <b>流畅</b>：{PLAY_MODE_TIPS.smooth}
                                        </p>
                                    </div>
                                </div>
                            ) : null}
                            {tab === 'live' ? (
                                <button
                                    type="button"
                                    title="抓图"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        message.success(`已抓拍「${camera.name}」当前画面`);
                                    }}
                                >
                                    <CameraIcon size={13} />
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    title={
                                        syncPlay
                                            ? state.playing
                                                ? '全局暂停'
                                                : '全局播放'
                                            : state.playing
                                              ? '暂停本窗口'
                                              : '播放本窗口'
                                    }
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        wall.setActive(slot);
                                        if (syncPlay) {
                                            patchOccupiedPlay({ playing: !state.playing });
                                        } else {
                                            patchSlotPlay(slot, { playing: !state.playing });
                                        }
                                    }}
                                >
                                    {state.playing ? <Pause size={13} /> : <Play size={13} />}
                                </button>
                            )}
                            <button
                                type="button"
                                title={solo ? '还原' : '单窗口放大'}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    wall.setSolo(solo ? -1 : slot);
                                }}
                            >
                                {solo ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                            </button>
                            <button
                                type="button"
                                title="关闭画面"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    closeSlot(slot);
                                }}
                            >
                                <X size={13} />
                            </button>
                        </div>
                    </>
                ) : null}
            </div>
        );
    };

    const cols = wall.solo >= 0 ? 1 : gridColumns(layout);
    const layoutOptions = tab === 'live' ? LAYOUTS : PLAYBACK_LAYOUTS;

    return (
        <div className="vdm-split">
            <MonitorTree
                data={data}
                capacity={layout}
                playingIds={playingIds}
                onPlayCamera={playCamera}
                onBatchPlay={batchPlay}
                actionText={tab === 'live' ? '点播' : '回放'}
                flat={flatCameraList}
            />

            <section className="vdm-mon-content">
                <header className="vdm-content-head">
                    <div className="vdm-content-title">
                        <h2>{playbackOnly ? '视频回放' : '视频监控'}</h2>
                        <span>
                            {tab === 'live' ? '正在播放' : '正在回放'} {playingIds.length} 路 · {layout} 分屏
                        </span>
                    </div>
                    {playbackOnly ? null : (
                    <div className="vdm-mon-tabs">
                        <button
                            type="button"
                            className={`vdm-mon-tab${tab === 'live' ? ' is-active' : ''}`}
                            onClick={() => setTab('live')}
                        >
                            <Video size={14} />
                            实时监控
                        </button>
                        <button
                            type="button"
                            className={`vdm-mon-tab${tab === 'playback' ? ' is-active' : ''}`}
                            onClick={() => setTab('playback')}
                        >
                            <Play size={14} />
                            视频回放
                        </button>
                    </div>
                    )}
                </header>

                {tab === 'playback' ? (
                    <div className="vdm-mon-toolbar">
                        <label className="vdm-mon-time">
                            <span>开始时间</span>
                            <input
                                type="datetime-local"
                                step={1}
                                className="vdm-datetime"
                                value={fromText}
                                onChange={(e) => {
                                    setFromText(e.target.value);
                                    setQuickKey('');
                                }}
                            />
                        </label>
                        <label className="vdm-mon-time">
                            <span>结束时间</span>
                            <input
                                type="datetime-local"
                                step={1}
                                className="vdm-datetime"
                                value={toText}
                                onChange={(e) => {
                                    setToText(e.target.value);
                                    setQuickKey('');
                                }}
                            />
                        </label>
                        <div className="vdm-mon-quick">
                            {QUICK_RANGES.map((item) => (
                                <button
                                    key={item.key}
                                    type="button"
                                    className={`vdm-mon-quick-btn${quickKey === item.key ? ' is-active' : ''}`}
                                    onClick={() => applyQuick(item.key)}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                        <Button variant="primary" icon={<Search size={14} />} onClick={runQuery}>
                            查询
                        </Button>
                    </div>
                ) : null}

                <div className="vdm-mon-wall" ref={stageRef}>
                    <div className="vdm-mon-stage is-flush">
                        <div
                            className="vdm-mon-grid"
                            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                        >
                            {wall.solo >= 0
                                ? renderWindow(wall.solo, wall.slots[wall.solo])
                                : visibleSlots.map((cameraId, slot) => renderWindow(slot, cameraId))}
                        </div>
                    </div>

                    <div className="vdm-mon-statusbar">
                        <span className="vdm-mon-flow">
                            {tab === 'live'
                                ? `总流量：${totalFlow ? Math.round(totalFlow / 8).toLocaleString('en-US') : 0}KB/s`
                                : syncPlay
                                  ? `同播 ${playingIds.length} 路 · ${fmtDateTime(activeState.cursor)} · ${activeState.playing ? '播放中' : '已暂停'} ${fmtSpeed(activeState.speed)}倍`
                                  : activeCamera
                                    ? `选中窗口 ${activeSlot + 1}：${activeCamera.camera.name} · ${fmtDateTime(activeState.cursor)} · 在播 ${playingIds.length} 路`
                                    : `选中窗口 ${activeSlot + 1}：暂无画面 · 在播 ${playingIds.length} 路`}
                        </span>
                        <div className="vdm-mon-statusbar-tools">
                            {tab === 'live' ? (
                                <div className="vdm-mon-mode is-global">
                                    <button
                                        type="button"
                                        className={allHd ? 'is-active' : ''}
                                        disabled={!playingIds.length}
                                        onClick={() => applyAllModes('hd')}
                                    >
                                        高清
                                    </button>
                                    <button
                                        type="button"
                                        className={allSmooth ? 'is-active' : ''}
                                        disabled={!playingIds.length}
                                        onClick={() => applyAllModes('smooth')}
                                    >
                                        流畅
                                    </button>
                                    <div className="vdm-mon-mode-tip" role="tooltip">
                                        <p>一次切换当前所有在播窗口。</p>
                                        <p>
                                            <b>高清</b>：{PLAY_MODE_TIPS.hd}
                                        </p>
                                        <p>
                                            <b>流畅</b>：{PLAY_MODE_TIPS.smooth}
                                        </p>
                                    </div>
                                </div>
                            ) : null}
                            <div className="vdm-mon-layouts is-dark">
                                {layoutOptions.map((item) => (
                                    <button
                                        key={item.value}
                                        type="button"
                                        className={`vdm-mon-layout-btn${layout === item.value ? ' is-active' : ''}`}
                                        title={`${item.label} 分屏`}
                                        onClick={() => changeLayout(item.value)}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                className="vdm-mon-status-btn"
                                title="全屏"
                                onClick={toggleStageFullscreen}
                            >
                                <Maximize2 size={14} />
                                全屏
                            </button>
                            <button
                                type="button"
                                className="vdm-mon-status-btn is-danger"
                                title="全部关闭"
                                onClick={closeAll}
                            >
                                <PowerOff size={14} />
                                全部关闭
                            </button>
                        </div>
                    </div>
                </div>

                {tab === 'playback' ? (
                    <>
                        <div className="vdm-mon-transport">
                            <div className="vdm-mon-transport-left">
                                <Checkbox checked={syncPlay} onChange={toggleSyncPlay}>
                                    是否同播
                                </Checkbox>
                                <span className="vdm-mon-transport-target">
                                    {syncPlay
                                        ? `全局同播 · ${occupiedCount} 路`
                                        : `控制窗口 ${activeSlot + 1}${
                                              activeCamera ? ` · ${activeCamera.camera.name}` : ' · 未点播'
                                          }`}
                                </span>
                                <button
                                    type="button"
                                    title={syncPlay ? '全局后退 15 秒' : '本窗口后退 15 秒'}
                                    disabled={!controlsControllable}
                                    onClick={() => seekControls(activeState.cursor - 15000)}
                                >
                                    <RotateCcw size={15} />
                                </button>
                                <button
                                    type="button"
                                    className="is-primary"
                                    title={
                                        syncPlay
                                            ? activeState.playing
                                                ? '全局暂停'
                                                : '全局播放'
                                            : activeState.playing
                                              ? '暂停本窗口'
                                              : '播放本窗口'
                                    }
                                    disabled={!controlsControllable}
                                    onClick={togglePlayControls}
                                >
                                    {activeState.playing ? <Pause size={16} /> : <Play size={16} />}
                                </button>
                                <button
                                    type="button"
                                    title={syncPlay ? '全局前进 15 秒' : '本窗口前进 15 秒'}
                                    disabled={!controlsControllable}
                                    onClick={() => seekControls(activeState.cursor + 15000)}
                                >
                                    <RotateCw size={15} />
                                </button>
                                <span className="vdm-mon-transport-clock">{fmtDateTime(activeState.cursor)}</span>
                                <span className="vdm-mon-transport-range">
                                    {fmtClock(query.range.from)} ~ {fmtClock(query.range.to)}
                                </span>
                            </div>
                            <div className="vdm-mon-speeds">
                                <span className="vdm-mon-speed-title">倍速播放</span>
                                <div className={`vdm-mon-speed-slider${speedTip ? ' is-tip' : ''}`}>
                                    <input
                                        type="range"
                                        min={SPEED_MIN}
                                        max={SPEED_MAX}
                                        step={SPEED_STEP}
                                        value={activeState.speed}
                                        aria-label="倍速播放"
                                        disabled={!controlsControllable}
                                        onChange={(e) =>
                                            setSpeedControls(Number(Number(e.target.value).toFixed(1)))
                                        }
                                        onMouseDown={() => setSpeedTip(true)}
                                        onMouseUp={() => setSpeedTip(false)}
                                        onMouseEnter={() => setSpeedTip(true)}
                                        onMouseLeave={() => setSpeedTip(false)}
                                        onFocus={() => setSpeedTip(true)}
                                        onBlur={() => setSpeedTip(false)}
                                    />
                                    <span
                                        className="vdm-mon-speed-bubble"
                                        style={{
                                            left: `${((activeState.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100}%`,
                                        }}
                                    >
                                        {fmtSpeed(activeState.speed)} 倍
                                    </span>
                                    <div className="vdm-mon-speed-ticks">
                                        {SPEED_MARKS.map((item) => (
                                            <span
                                                key={item}
                                                className={activeState.speed === item ? 'is-active' : ''}
                                                onClick={() => setSpeedControls(item)}
                                            >
                                                {item}倍
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <PlaybackTimeline
                            range={query.range}
                            track={activeTrack}
                            slotIndex={activeSlot}
                            cursor={activeState.cursor}
                            syncMode={syncPlay}
                            onSeek={seekControls}
                        />
                    </>
                ) : null}
            </section>
        </div>
    );
}
