'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Link2,
  Lock,
  Package,
  RefreshCw,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import type { MediaItem } from '@/lib/storage';

interface SiteBannerData {
  title: string;
  subtitle: string;
  updatedAt: string;
}

interface GalleryClientProps {
  initialItems: MediaItem[];
  initialTotalBytes: number;
  initialBanner: SiteBannerData;
}

type FilterType = 'all' | 'file' | 'link';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const cst = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const y = cst.getUTCFullYear();
  const m = String(cst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(cst.getUTCDate()).padStart(2, '0');
  const hh = String(cst.getUTCHours()).padStart(2, '0');
  const mm = String(cst.getUTCMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
}

function getFileExt(name: string): string {
  const parts = name.split('.');
  if (parts.length < 2) return 'FILE';
  return parts[parts.length - 1].toUpperCase().slice(0, 6);
}

function getSafeExternalUrl(item: MediaItem): string | null {
  if (item.kind !== 'link') return null;
  const candidate = (item.externalUrl || item.url || '').trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getLinkHost(rawUrl: string | null, fallback: string): string {
  if (!rawUrl) return fallback;
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return fallback;
  }
}

export default function GalleryClient({
  initialItems,
  initialTotalBytes,
  initialBanner,
}: GalleryClientProps) {
  const prefersReducedMotion = useReducedMotion();

  const [items, setItems] = useState<MediaItem[]>(initialItems);
  const [totalBytes, setTotalBytes] = useState<number>(initialTotalBytes);
  const [banner, setBanner] = useState<SiteBannerData>(initialBanner);
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [activeBrand, setActiveBrand] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [hasLoadedEdge, setHasLoadedEdge] = useState<boolean>(initialItems.length > 0);
  const [detailItem, setDetailItem] = useState<MediaItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [mediaResp, bannerResp] = await Promise.all([
        fetch('/api/media', { cache: 'no-store' }),
        fetch('/api/banner', { cache: 'no-store' }),
      ]);

      if (mediaResp.ok) {
        const mediaData = (await mediaResp.json()) as {
          ok: boolean;
          items?: MediaItem[];
          totalBytes?: number;
        };
        if (mediaData.ok && Array.isArray(mediaData.items)) {
          setItems(mediaData.items);
          setTotalBytes(
            mediaData.totalBytes ?? mediaData.items.reduce((acc, item) => acc + item.size, 0)
          );
        }
      }

      if (bannerResp.ok) {
        const bannerData = (await bannerResp.json()) as {
          ok: boolean;
          banner?: SiteBannerData;
        };
        if (bannerData.ok && bannerData.banner) {
          setBanner(bannerData.banner);
        }
      }
    } finally {
      setHasLoadedEdge(true);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function syncAll() {
      try {
        const [mediaResp, bannerResp] = await Promise.all([
          fetch('/api/media', { cache: 'no-store' }),
          fetch('/api/banner', { cache: 'no-store' }),
        ]);

        if (!cancelled) {
          if (mediaResp.ok) {
            const mediaData = (await mediaResp.json()) as {
              ok: boolean;
              items?: MediaItem[];
              totalBytes?: number;
            };
            if (mediaData.ok && Array.isArray(mediaData.items)) {
              setItems(mediaData.items);
              setTotalBytes(
                mediaData.totalBytes ?? mediaData.items.reduce((acc, item) => acc + item.size, 0)
              );
              const params = new URLSearchParams(window.location.search);
              const targetKey = params.get('item');
              const targetBrand = params.get('brand');
              if (targetKey) {
                const matched = mediaData.items.find((it) => it.key === targetKey);
                if (matched) setDetailItem(matched);
              }
              if (targetBrand) {
                setActiveBrand(decodeURIComponent(targetBrand));
              }
            }
          }

          if (bannerResp.ok) {
            const bannerData = (await bannerResp.json()) as {
              ok: boolean;
              banner?: SiteBannerData;
            };
            if (bannerData.ok && bannerData.banner) {
              setBanner(bannerData.banner);
            }
          }
        }
      } catch {
        // Keep SSR data
      } finally {
        if (!cancelled) {
          setHasLoadedEdge(true);
        }
      }
    }

    void syncAll();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!detailItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailItem]);

  const brandOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const item of items) {
      if (item.category) unique.add(item.category);
    }
    return ['全部', ...Array.from(unique)];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterType === 'link' && item.kind !== 'link') return false;
      if (filterType === 'file' && item.kind === 'link') return false;
      if (activeBrand !== '全部' && item.category !== activeBrand) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.originalName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        (item.externalUrl || '').toLowerCase().includes(q)
      );
    });
  }, [items, filterType, activeBrand, searchQuery]);

  const handleCopyLink = async (item: MediaItem) => {
    try {
      const extUrl = getSafeExternalUrl(item);
      const fullUrl = extUrl || `${window.location.origin}${item.downloadUrl}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(item.key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const hasBanner = Boolean(banner.title.trim());

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#050505] text-zinc-50">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-7 pb-14">
        {/* Minimal Header / Banner set by Bot Administrator */}
        <header className="pb-5 border-b border-zinc-800/80 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              {hasBanner ? (
                <>
                  <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-zinc-50">
                    {banner.title}
                  </h1>
                  {banner.subtitle && (
                    <p className="mt-1 text-xs text-zinc-400 font-sans">{banner.subtitle}</p>
                  )}
                </>
              ) : (
                <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-zinc-400">
                  {items.length === 0 ? '（页面暂无内容，请由 Telegram Bot 管理员设置横幅并发布文件或链接）' : '资源展示中心'}
                </h1>
              )}
              {items.length > 0 && (
                <p className="mt-1 text-xs text-zinc-500 font-mono-data">
                  {items.length} 项资源{totalBytes > 0 ? ` · ${formatBytes(totalBytes)}` : ''}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void fetchData()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? '刷新中' : '刷新'}</span>
              </button>
              <a
                href="/sc"
                title="管理员后台 (/sc)"
                className="p-1.5 text-zinc-500 hover:text-[#F2B705] bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors inline-flex items-center justify-center"
              >
                <Lock className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Search & Filter Row */}
          {items.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterType === 'all'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  全部
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('file')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterType === 'file'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  文件包
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('link')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterType === 'link'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  外链
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索资源或链接..."
                  aria-label="搜索资源与链接"
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F2B705]"
                />
              </div>
            </div>
          )}

          {/* Category / Brand Tabs Grid */}
          {brandOptions.length > 1 && (
            <div className="pt-1 flex flex-wrap items-center gap-1.5">
              {brandOptions.map((brand) => {
                const count =
                  brand === '全部'
                    ? items.length
                    : items.filter((i) => i.category === brand).length;
                return (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setActiveBrand(brand)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      activeBrand === brand
                        ? 'bg-[#F2B705] text-zinc-950 font-semibold'
                        : 'text-zinc-300 hover:text-zinc-50 bg-zinc-900 border border-zinc-800'
                    }`}
                  >
                    <Smartphone className="w-3 h-3 opacity-80" />
                    <span>{brand}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        activeBrand === brand
                          ? 'bg-zinc-950/20 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Minimal Resource List / Clean Blank Page */}
        <section aria-label="资源列表" className="mt-5">
          {!hasLoadedEdge && items.length === 0 ? (
            <div className="border border-zinc-800 rounded-xl bg-[#0D0D10] divide-y divide-zinc-800/70">
              {[0, 1, 2].map((row) => (
                <div key={row} className="px-4 py-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-zinc-800" />
                    <div className="space-y-2">
                      <div className="h-3.5 w-40 bg-zinc-800 rounded" />
                      <div className="h-3 w-28 bg-zinc-800 rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-20 bg-zinc-800 rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="border border-zinc-800 rounded-xl bg-[#0D0D10] py-16 px-6 text-center">
              <FolderArchive className="w-7 h-7 text-zinc-500 mx-auto" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                {items.length === 0
                  ? '当前页面干净空白，请在 Telegram 机器人发送文件或链接进行发布。'
                  : `「${activeBrand}」板块暂无匹配资源`}
              </p>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterType('all');
                    setActiveBrand('全部');
                  }}
                  className="mt-4 px-3.5 py-1.5 text-xs font-medium text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors cursor-pointer"
                >
                  查看全部资源
                </button>
              )}
            </div>
          ) : (
            <div className="border border-zinc-800 rounded-xl bg-[#0D0D10] divide-y divide-zinc-800/80 overflow-hidden">
              {filteredItems.map((item) => {
                const safeExtUrl = getSafeExternalUrl(item);
                const isLink = Boolean(safeExtUrl);
                const linkHost = getLinkHost(safeExtUrl, item.originalName);
                const ext = isLink ? '外链' : getFileExt(item.originalName);

                return (
                  <div
                    key={item.key}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/50 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 text-left min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5 cursor-pointer hover:border-[#F2B705] transition-colors"
                      >
                        {isLink ? (
                          <Link2 className="w-4 h-4 text-[#F2B705]" />
                        ) : (
                          <Package className="w-4 h-4 text-zinc-300" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isLink && safeExtUrl ? (
                            <a
                              href={safeExtUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm sm:text-base font-medium text-zinc-100 hover:text-[#F2B705] transition-colors truncate max-w-full inline-flex items-center gap-1.5"
                            >
                              <span>{item.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              className="text-sm sm:text-base font-medium text-zinc-100 hover:text-[#F2B705] transition-colors truncate max-w-full text-left cursor-pointer"
                            >
                              {item.title}
                            </button>
                          )}

                          <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 shrink-0">
                            {item.category}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-zinc-500 font-mono-data truncate">
                          {isLink
                            ? `${ext} · ${linkHost} · ${formatDate(item.uploadedAt)}`
                            : `${ext} · ${formatBytes(item.size)} · ${item.originalName} · ${formatDate(item.uploadedAt)}`}
                        </p>

                        {item.caption && item.caption !== item.title && (
                          <p className="mt-1 text-xs text-zinc-400 truncate">{item.caption}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(item)}
                        aria-label="复制下载地址"
                        title="复制下载地址"
                        className="p-2 text-zinc-400 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                      >
                        {copiedKey === item.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isLink && safeExtUrl ? (
                        <a
                          href={safeExtUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>前往下载</span>
                        </a>
                      ) : (
                        <a
                          href={item.downloadUrl}
                          download={item.originalName}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>下载</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Lightweight Detail Modal */}
      <AnimatePresence>
        {detailItem && (() => {
          const modalExtUrl = getSafeExternalUrl(detailItem);
          const modalIsLink = Boolean(modalExtUrl);
          const modalHost = getLinkHost(modalExtUrl, detailItem.originalName);

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setDetailItem(null)}
              role="dialog"
              aria-modal="true"
              aria-label={detailItem.title}
            >
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-lg bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6"
              >
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  aria-label="关闭详情"
                  className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>

                <p className="text-xs text-[#F2B705] font-mono-data pr-10">
                  {detailItem.category} ·{' '}
                  {modalIsLink ? '外链直达' : getFileExt(detailItem.originalName)}
                </p>

                <h2 className="mt-2 font-display text-lg font-semibold text-zinc-50 pr-8">
                  {detailItem.title}
                </h2>

                {detailItem.caption && detailItem.caption !== detailItem.title && (
                  <p className="mt-2.5 text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {detailItem.caption}
                  </p>
                )}

                <dl className="mt-5 pt-4 border-t border-zinc-800/80 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500 shrink-0">
                      {modalIsLink ? '来源域名' : '文件名'}
                    </dt>
                    <dd className="font-mono-data text-zinc-200 truncate">
                      {modalIsLink ? modalHost : detailItem.originalName}
                    </dd>
                  </div>
                  {modalIsLink && modalExtUrl ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500 shrink-0">链接地址</dt>
                      <dd className="font-mono-data text-zinc-300 break-all text-right">
                        {modalExtUrl}
                      </dd>
                    </div>
                  ) : (
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500 shrink-0">大小</dt>
                      <dd className="font-mono-data text-zinc-200">
                        {formatBytes(detailItem.size)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500 shrink-0">发布时间</dt>
                    <dd className="font-mono-data text-zinc-300">
                      {formatDate(detailItem.uploadedAt)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex items-center gap-2.5">
                  {modalIsLink && modalExtUrl ? (
                    <a
                      href={modalExtUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>前往下载链接</span>
                    </a>
                  ) : (
                    <a
                      href={detailItem.downloadUrl}
                      download={detailItem.originalName}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>下载文件 ({formatBytes(detailItem.size)})</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyLink(detailItem)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedKey === detailItem.key ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === detailItem.key ? '已复制' : '复制地址'}</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
