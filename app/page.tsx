import GalleryClient from '@/components/GalleryClient';
import { listMediaItems, getSiteBanner, SiteBanner } from '@/lib/storage';

export default async function HomePage() {
  const isCloudflarePages = process.env.CLOUDFLARE_PAGES === '1';

  const defaultBanner: SiteBanner = {
    title: '',
    subtitle: '',
    updatedAt: new Date().toISOString(),
  };

  if (isCloudflarePages) {
    return <GalleryClient initialItems={[]} initialTotalBytes={0} initialBanner={defaultBanner} />;
  }

  const [{ items, totalBytes }, banner] = await Promise.all([
    listMediaItems(),
    getSiteBanner(),
  ]);

  return <GalleryClient initialItems={items} initialTotalBytes={totalBytes} initialBanner={banner} />;
}
