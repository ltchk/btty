'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { useMenuItem } from '@gitroom/frontend/components/layout/top.menu';
export const Title = () => {
  const path = usePathname();
  const { all: menuItems } = useMenuItem();
  const currentTitle = useMemo(() => {
    if (path === '/btty/calendar') return 'Календарь';
    return [...menuItems]
      .sort((a, b) => b.path.length - a.path.length)
      .find((item) => path === item.path || path.startsWith(item.path + '/'))
      ?.name;
  }, [path]);

  return <h1 className="truncate">{currentTitle}</h1>;
};
