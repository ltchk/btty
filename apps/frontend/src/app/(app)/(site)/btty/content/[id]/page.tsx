import { SocialEditor } from '@gitroom/frontend/components/btty/content-editor';
export const metadata = { title: 'Публикация · Бэтти' };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SocialEditor key={id} contentId={id} />;
}
