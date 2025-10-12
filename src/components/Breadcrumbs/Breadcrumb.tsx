import React from 'react';
import Link from 'next/link';

interface BreadcrumbProps {
  pageName: string;
  items?: Array<{
    name: string;
    href?: string;
  }>;
}

const Breadcrumb: React.FC<BreadcrumbProps> = ({ pageName, items = [] }) => {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h2 className="text-title-md2 font-semibold text-black dark:text-white">
        {pageName}
      </h2>

      <nav>
        <ol className="flex items-center gap-2">
          <li>
            <Link className="font-medium" href="/">
              Dashboard /
            </Link>
          </li>
          {items.map((item, index) => (
            <li key={index}>
              {item.href ? (
                <Link className="font-medium" href={item.href}>
                  {item.name} /
                </Link>
              ) : (
                <span className="font-medium">{item.name} /</span>
              )}
            </li>
          ))}
          <li className="font-medium text-primary">{pageName}</li>
        </ol>
      </nav>
    </div>
  );
};

export default Breadcrumb;