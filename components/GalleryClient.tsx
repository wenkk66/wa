'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderArchive,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  List,
  Maximize2,
  Package,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { MediaItem } from '@/lib/storage';

interface GalleryClientProps {
  initialItems: MediaItem[];
  initialTotalBytes: number;
}

type FilterType = 'all' | 'file' | 'link';
type ViewMode = 'gallery' | 'index';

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
  if (parts.length < 2) return 'BIN';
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

export default function GalleryClient({ initialItems, initialTotalBytes }: GalleryClientProps) {
  const prefersReducedMotion = useReducedMotion();

  const [items, setItems] = useState<MediaItem[]>(initialItems);
  const [totalBytes, setTotalBytes] = useState<number>(initialTotalBytes);
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [activeCategory, setActiveCategory] = useState<string>('全部');
  const [viewMode, setViewMode] = useState<ViewMode>('gallery');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [hasLoadedEdge, setHasLoadedEdge] = useState<boolean>(initialItems.length > 0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchMedia = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const resp = await fetch('/api/media', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok: boolean;
        items?: MediaItem[];
        totalBytes?: number;
      };
      if (data.ok && Array.isArray(data.items)) {
        setItems(data.items);
        setTotalBytes(data.totalBytes ?? data.items.reduce((acc, item) => acc + item.size, 0));
      }
    } finally {
      setHasLoadedEdge(true);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function syncMedia() {
      try {
        const resp = await fetch('/api/media', { cache: 'no-store' });
        if (!cancelled && resp.ok) {
          const data = (await resp.json()) as {
            ok: boolean;
            items?: MediaItem[];
            totalBytes?: number;
          };
          if (data.ok && Array.isArray(data.items)) {
            setItems(data.items);
            setTotalBytes(
              data.totalBytes ?? data.items.reduce((acc, item) => acc + item.size, 0)
            );
            const targetKey = new URLSearchParams(window.location.search).get('item');
            if (targetKey) {
              const matched = data.items.find((it) => it.key === targetKey);
              if (matched) setLightboxItem(matched);
            }
          }
        }
      } catch {
        // Keep initial SSR items if network fails
      } finally {
        if (!cancelled) {
          setHasLoadedEdge(true);
        }
      }
    }

    void syncMedia();
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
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
      if (activeCategory !== '全部' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.originalName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        (item.externalUrl || '').toLowerCase().includes(q)
      );
    });
  }, [items, filterType, activeCategory, searchQuery]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxItem) return -1;
    return filteredItems.findIndex((it) => it.key === lightboxItem.key);
  }, [filteredItems, lightboxItem]);

  const goLightbox = useCallback(
    (delta: number) => {
      if (filteredItems.length === 0 || lightboxIndex < 0) return;
      const nextIdx = (lightboxIndex + delta + filteredItems.length) % filteredItems.length;
      setLightboxItem(filteredItems[nextIdx]);
    },
    [filteredItems, lightboxIndex]
  );

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      } else if (e.key === 'ArrowRight') {
        goLightbox(1);
      } else if (e.key === 'ArrowLeft') {
        goLightbox(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem, goLightbox]);

  const handleCopyShareLink = async (item: MediaItem) => {
    try {
      const extUrl = getSafeExternalUrl(item);
      const fullUrl = extUrl || `${window.location.origin}${item.downloadUrl}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(item.key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const leadItem =
    viewMode === 'gallery' && filteredItems.length > 0 ? filteredItems[0] : null;
  const gridItems = leadItem ? filteredItems.slice(1) : filteredItems;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#050505] text-zinc-50">
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-8 pb-16">
        {/* Non-Sticky Editorial Masthead */}
        <section
          aria-label="画廊标题与控制栏"
          className="pb-7 border-b border-zinc-800/80 flex flex-col gap-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-zinc-400 font-mono-data tracking-wide">
                Root 工具 · 品牌驱动 · 远程控制 · {items.length} 项资源 · {formatBytes(totalBytes)}
              </p>
              <h1
                className="mt-2 font-serif-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-50"
                style={{ textWrap: 'balance' }}
              >
                安卓 Root 与驱动分发站
              </h1>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-end">
              {/* View Mode Segmented Switch */}
              <div className="flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode('gallery')}
                  aria-label="卡片视图"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'gallery'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>卡片</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('index')}
                  aria-label="清单视图"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    viewMode === 'index'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>清单</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void fetchMedia()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B705]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? '同步中' : '刷新归档'}</span>
              </button>
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterType === 'all'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  全部资源
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('file')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterType === 'file'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  工具与驱动包
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('link')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterType === 'link'
                      ? 'bg-zinc-800 text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  驱动下载链接
                </button>
              </div>

              {categories.length > 2 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeCategory === cat
                          ? 'bg-zinc-800 text-[#F2B705]'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索 Root 工具、品牌驱动或远控..."
                aria-label="搜索 Root 工具、品牌驱动或远程控制软件"
                className="w-full pl-10 pr-4 py-2 text-xs bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F2B705]"
              />
            </div>
          </div>
        </section>

        {/* Gallery Body */}
        <section aria-label="作品与文件列表" className="pt-8">
          {!hasLoadedEdge && items.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="bg-zinc-900/70 border border-zinc-800/80 rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-zinc-800" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-28 bg-zinc-800 rounded" />
                    <div className="h-5 w-48 bg-zinc-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="border border-zinc-800 rounded-2xl bg-[#0D0D10] py-24 px-6 text-center">
              <FolderArchive className="w-8 h-8 text-zinc-500 mx-auto" />
              <h2 className="mt-4 text-base font-semibold text-zinc-100">暂无匹配的资源</h2>
              <p className="mt-1.5 text-sm text-zinc-400">
                {searchQuery || filterType !== 'all' || activeCategory !== '全部'
                  ? '请尝试清除搜索关键词或切换品牌/类型筛选条件。'
                  : '在 Telegram 机器人点击「上传文件」发送工具安装包，或点击「添加链接」发布品牌驱动外链后，将自动展示在此处。'}
              </p>
              {(searchQuery || filterType !== 'all' || activeCategory !== '全部') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterType('all');
                    setActiveCategory('全部');
                  }}
                  className="mt-5 px-4 py-2 text-xs font-medium text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors cursor-pointer"
                >
                  显示全部内容
                </button>
              )}
            </div>
          ) : viewMode === 'index' ? (
            /* Index Table View */
            <div className="border border-zinc-800 rounded-2xl overflow-hidden bg-[#0D0D10]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 text-xs text-zinc-400">
                      <th className="py-3.5 px-5 font-medium">预览与名称</th>
                      <th className="py-3.5 px-4 font-medium hidden sm:table-cell">分类</th>
                      <th className="py-3.5 px-4 font-medium">格式</th>
                      <th className="py-3.5 px-4 font-medium">体积</th>
                      <th className="py-3.5 px-4 font-medium hidden md:table-cell">归档时间</th>
                      <th className="py-3.5 px-5 font-medium text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70 text-sm">
                    {filteredItems.map((item) => {
                      const isImage = item.kind === 'image' && !failedImages[item.key];
                      const safeExtUrl = getSafeExternalUrl(item);
                      const isLink = Boolean(safeExtUrl);
                      const ext = isLink ? '外链' : getFileExt(item.originalName);

                      return (
                        <tr key={item.key} className="hover:bg-zinc-900/60 transition-colors">
                          <td className="py-3.5 px-5">
                            <button
                              type="button"
                              onClick={() => setLightboxItem(item)}
                              className="flex items-center gap-3.5 text-left cursor-pointer group"
                            >
                              <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0 flex items-center justify-center">
                                {isImage ? (
                                  <Image
                                    src={item.url}
                                    alt={item.title}
                                    fill
                                    sizes="48px"
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setFailedImages((prev) => ({
                                        ...prev,
                                        [item.key]: true,
                                      }))
                                    }
                                    className="object-cover"
                                  />
                                ) : isLink ? (
                                  <Link2 className="w-5 h-5 text-[#F2B705]" />
                                ) : (
                                  <FileText className="w-5 h-5 text-zinc-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-zinc-100 group-hover:text-[#F2B705] transition-colors truncate max-w-[240px] sm:max-w-[340px]">
                                  {item.title}
                                </p>
                                <p className="text-xs text-zinc-500 font-mono-data truncate max-w-[240px] sm:max-w-[340px]">
                                  {isLink
                                    ? getLinkHost(safeExtUrl, item.originalName)
                                    : item.originalName}
                                </p>
                              </div>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-zinc-300 hidden sm:table-cell whitespace-nowrap">
                            {item.category}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono-data text-zinc-400 whitespace-nowrap">
                            {ext}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono-data text-zinc-300 whitespace-nowrap">
                            {isLink ? '外链直达' : formatBytes(item.size)}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono-data text-zinc-400 hidden md:table-cell whitespace-nowrap">
                            {formatDate(item.uploadedAt)}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setLightboxItem(item)}
                                className="px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-50 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                              >
                                详情
                              </button>
                              {isLink && safeExtUrl ? (
                                <a
                                  href={safeExtUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>前往</span>
                                </a>
                              ) : (
                                <a
                                  href={item.downloadUrl}
                                  download={item.originalName}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>下载</span>
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Editorial Exhibition Gallery View */
            <div className="space-y-10">
              {/* Featured Lead Exhibit */}
              {leadItem && (() => {
                const leadExtUrl = getSafeExternalUrl(leadItem);
                const leadIsLink = Boolean(leadExtUrl);
                const leadHost = getLinkHost(leadExtUrl, leadItem.originalName);
                return (
                  <article className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch bg-[#0D0D10] border border-zinc-800/90 rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setLightboxItem(leadItem)}
                      className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] lg:min-h-[400px] bg-zinc-950 overflow-hidden cursor-pointer group text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#F2B705]"
                    >
                      {leadItem.kind === 'image' && !failedImages[leadItem.key] ? (
                        <Image
                          src={leadItem.url}
                          alt={leadItem.title}
                          fill
                          priority
                          sizes="(max-width: 1024px) 100vw, 58vw"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [leadItem.key]: true,
                            }))
                          }
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      ) : leadIsLink ? (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-zinc-300">
                          <div className="w-16 h-16 rounded-2xl bg-[#F2B705]/10 border border-[#F2B705]/30 flex items-center justify-center">
                            <Link2 className="w-8 h-8 text-[#F2B705]" />
                          </div>
                          <span className="mt-4 font-mono-data text-sm font-medium text-zinc-100">
                            驱动 / 工具外链下载
                          </span>
                          <span className="mt-1.5 font-mono-data text-xs text-zinc-400">
                            {leadHost}
                          </span>
                        </div>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-zinc-400">
                          <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                            <Package className="w-8 h-8 text-[#F2B705]" />
                          </div>
                          <span className="mt-4 font-mono-data text-sm text-zinc-100">
                            {getFileExt(leadItem.originalName)} 安装包 / 工具文件
                          </span>
                          <span className="mt-1.5 font-mono-data text-xs text-zinc-500 max-w-[300px] truncate">
                            {leadItem.originalName}
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-data">
                          <span className="font-sans text-[#F2B705] font-medium">最新发布</span>
                          <span aria-hidden="true">·</span>
                          <span>{leadItem.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{leadIsLink ? '外链直达' : getFileExt(leadItem.originalName)}</span>
                        </div>

                        <h2
                          className="mt-4 font-serif-editorial text-2xl sm:text-3xl font-medium text-zinc-50 leading-snug"
                          style={{ textWrap: 'balance' }}
                        >
                          {leadItem.title}
                        </h2>

                        {leadItem.caption && (
                          <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                            {leadItem.caption}
                          </p>
                        )}

                        <dl className="mt-6 pt-5 border-t border-zinc-800/80 grid grid-cols-2 gap-4 text-xs">
                          <div>
                            <dt className="text-zinc-500">
                              {leadIsLink ? '来源站点' : '原始文件名'}
                            </dt>
                            <dd className="mt-1 font-mono-data text-zinc-200 truncate">
                              {leadIsLink ? leadHost : leadItem.originalName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-zinc-500">
                              {leadIsLink ? '资源类型' : '文件体积'}
                            </dt>
                            <dd className="mt-1 font-mono-data text-zinc-200">
                              {leadIsLink ? '外部下载链接' : formatBytes(leadItem.size)}
                            </dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="text-zinc-500">更新时间</dt>
                            <dd className="mt-1 font-mono-data text-zinc-300">
                              {formatDate(leadItem.uploadedAt)}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        {leadIsLink && leadExtUrl ? (
                          <a
                            href={leadExtUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-xl transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-4 h-4" />
                            <span>前往下载链接</span>
                          </a>
                        ) : (
                          <a
                            href={leadItem.downloadUrl}
                            download={leadItem.originalName}
                            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-xl transition-colors whitespace-nowrap"
                          >
                            <Download className="w-4 h-4" />
                            <span>下载文件 ({formatBytes(leadItem.size)})</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setLightboxItem(leadItem)}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>查看详情</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })()}

              {/* Exhibition Grid */}
              {gridItems.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
                  {gridItems.map((item) => {
                    const isImage = item.kind === 'image' && !failedImages[item.key];
                    const safeExtUrl = getSafeExternalUrl(item);
                    const isLink = Boolean(safeExtUrl);
                    const linkHost = getLinkHost(safeExtUrl, item.originalName);
                    const ext = isLink ? '外链' : getFileExt(item.originalName);

                    return (
                      <article key={item.key} className="flex flex-col group">
                        <button
                          type="button"
                          onClick={() => setLightboxItem(item)}
                          className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#0D0D10] border border-zinc-800/90 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2B705]"
                        >
                          {isImage ? (
                            <Image
                              src={item.url}
                              alt={item.title}
                              fill
                              sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [item.key]: true,
                                }))
                              }
                              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : isLink ? (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-zinc-900/50 text-zinc-300">
                              <div className="w-12 h-12 rounded-xl bg-[#F2B705]/10 border border-[#F2B705]/30 flex items-center justify-center">
                                <Link2 className="w-6 h-6 text-[#F2B705]" />
                              </div>
                              <span className="mt-3 font-mono-data text-sm font-semibold text-zinc-100">
                                驱动 / 工具外链
                              </span>
                              <span className="mt-1 text-xs text-zinc-400 font-mono-data max-w-[240px] truncate">
                                {linkHost}
                              </span>
                            </div>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-zinc-900/50 text-zinc-300">
                              <FileText className="w-10 h-10 text-zinc-400" />
                              <span className="mt-3 font-mono-data text-sm font-semibold text-zinc-100">
                                {ext} 文件
                              </span>
                              <span className="mt-1 text-xs text-zinc-500 max-w-[240px] truncate">
                                {item.originalName}
                              </span>
                            </div>
                          )}
                        </button>

                        <div className="pt-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 font-mono-data">
                              <span className="font-sans text-[#F2B705] font-medium">
                                {item.category}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{ext}</span>
                              <span aria-hidden="true">·</span>
                              <span>{isLink ? linkHost : formatBytes(item.size)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatDate(item.uploadedAt)}</span>
                            </div>

                            <h3 className="mt-1.5 font-display text-lg font-semibold text-zinc-100 line-clamp-1">
                              {item.title}
                            </h3>

                            {item.caption && (
                              <p className="mt-1 text-sm text-zinc-400 line-clamp-2 leading-relaxed">
                                {item.caption}
                              </p>
                            )}
                          </div>

                          <div className="pt-2 flex items-center justify-between gap-3 border-t border-zinc-900">
                            <button
                              type="button"
                              onClick={() => setLightboxItem(item)}
                              className="inline-flex items-center gap-1.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>查看详情</span>
                            </button>

                            {isLink && safeExtUrl ? (
                              <a
                                href={safeExtUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors whitespace-nowrap"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>前往下载</span>
                              </a>
                            ) : (
                              <a
                                href={item.downloadUrl}
                                download={item.originalName}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>下载文件</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-zinc-900">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <span>安卓 Root 与驱动分发站 · 工具安装包与品牌驱动链接</span>
          <a href="#top" className="hover:text-zinc-200 transition-colors">
            回到顶部
          </a>
        </div>
      </footer>

      {/* Darkroom Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (() => {
          const modalExtUrl = getSafeExternalUrl(lightboxItem);
          const modalIsLink = Boolean(modalExtUrl);
          const modalHost = getLinkHost(modalExtUrl, lightboxItem.originalName);

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
              onClick={() => setLightboxItem(null)}
              role="dialog"
              aria-modal="true"
              aria-label={lightboxItem.title}
            >
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-6xl bg-[#0D0D10] rounded-2xl overflow-hidden border border-zinc-800 grid grid-cols-1 lg:grid-cols-12 max-h-[90vh]"
              >
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="关闭详情弹窗"
                  className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-zinc-900/90 border border-zinc-700 text-zinc-100 hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Media Viewport with Prev/Next navigation */}
                <div className="lg:col-span-8 relative bg-[#050505] flex items-center justify-center min-h-[280px] sm:min-h-[420px] lg:min-h-[520px] max-h-[60vh] lg:max-h-[90vh] overflow-hidden">
                  {lightboxItem.kind === 'image' && !failedImages[lightboxItem.key] ? (
                    <Image
                      src={lightboxItem.url}
                      alt={lightboxItem.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 66vw"
                      referrerPolicy="no-referrer"
                      className="object-contain p-3"
                    />
                  ) : modalIsLink && modalExtUrl ? (
                    <div className="p-10 text-center text-zinc-200 flex flex-col items-center max-w-lg">
                      <div className="w-16 h-16 rounded-2xl bg-[#F2B705]/10 border border-[#F2B705]/30 flex items-center justify-center">
                        <Link2 className="w-8 h-8 text-[#F2B705]" />
                      </div>
                      <p className="mt-5 font-display text-lg font-semibold text-zinc-100">
                        {lightboxItem.title}
                      </p>
                      <p className="mt-2 font-mono-data text-xs text-zinc-400 break-all">
                        {modalExtUrl}
                      </p>
                    </div>
                  ) : (
                    <div className="p-10 text-center text-zinc-200 flex flex-col items-center">
                      <ImageIcon className="w-12 h-12 text-zinc-500" />
                      <p className="mt-4 font-mono-data text-sm">{lightboxItem.originalName}</p>
                      <p className="mt-1 text-xs text-zinc-400">
                        {lightboxItem.contentType} · {formatBytes(lightboxItem.size)}
                      </p>
                    </div>
                  )}

                  {filteredItems.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => goLightbox(-1)}
                        aria-label="上一项"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-zinc-900/80 border border-zinc-700 text-zinc-100 hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => goLightbox(1)}
                        aria-label="下一项"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-zinc-900/80 border border-zinc-700 text-zinc-100 hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Archival Spec Sheet & Download */}
                <div className="lg:col-span-4 p-6 sm:p-8 flex flex-col justify-between bg-[#0D0D10] border-t lg:border-t-0 lg:border-l border-zinc-800 overflow-y-auto">
                  <div>
                    <p className="text-xs text-zinc-400 font-mono-data">
                      {lightboxItem.category} ·{' '}
                      {modalIsLink ? '外链直达' : getFileExt(lightboxItem.originalName)}
                      {filteredItems.length > 1 && lightboxIndex >= 0
                        ? ` · ${lightboxIndex + 1} / ${filteredItems.length}`
                        : ''}
                    </p>
                    <h3 className="mt-2.5 font-serif-editorial text-2xl font-medium text-zinc-50">
                      {lightboxItem.title}
                    </h3>
                    {lightboxItem.caption && (
                      <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                        {lightboxItem.caption}
                      </p>
                    )}

                    <dl className="mt-6 pt-5 border-t border-zinc-800 space-y-3 text-xs">
                      <div className="flex justify-between gap-4">
                        <dt className="text-zinc-500">
                          {modalIsLink ? '来源域名' : '原始文件名'}
                        </dt>
                        <dd className="font-mono-data text-zinc-200 truncate max-w-[190px]">
                          {modalIsLink ? modalHost : lightboxItem.originalName}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-zinc-500">
                          {modalIsLink ? '资源类型' : '文件体积'}
                        </dt>
                        <dd className="font-mono-data text-zinc-200">
                          {modalIsLink ? '外部下载链接' : formatBytes(lightboxItem.size)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-zinc-500">发布时间</dt>
                        <dd className="font-mono-data text-zinc-200">
                          {formatDate(lightboxItem.uploadedAt)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-8 space-y-2.5">
                    {modalIsLink && modalExtUrl ? (
                      <a
                        href={modalExtUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-xl transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>前往外部下载链接</span>
                      </a>
                    ) : (
                      <a
                        href={lightboxItem.downloadUrl}
                        download={lightboxItem.originalName}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-xl transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>下载原始文件 ({formatBytes(lightboxItem.size)})</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink(lightboxItem)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium text-zinc-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
                    >
                      {copiedKey === lightboxItem.key ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedKey === lightboxItem.key ? '已复制下载地址' : '复制下载地址'}
                      </span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
