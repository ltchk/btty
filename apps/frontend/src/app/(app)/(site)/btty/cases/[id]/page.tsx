import { Workbench } from '@gitroom/frontend/components/btty/workbench';
export const metadata = { title: 'Карточка объекта · Бэтти' };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <Workbench caseId={id} />;
}
