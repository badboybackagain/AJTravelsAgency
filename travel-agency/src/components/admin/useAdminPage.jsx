import React, { useState } from 'react';

const pageSize = 15;

export function useAdminPage(rows, filter) {
  const [cursor, setCursor] = useState({ filter, page: 0 });
  const pages = Math.ceil(rows.length / pageSize);
  const page = Math.max(0, Math.min(cursor.filter === filter ? cursor.page : 0, pages - 1));
  const move = (event, next) => {
    const table = event.currentTarget.closest('nav').previousElementSibling;
    setCursor({ filter, page: next });
    table?.scrollIntoView({ block: 'start' });
  };
  const pagination = pages > 1 && (
    <nav aria-label="Results" className="admin-pagination">
      <button className="admin-btn-secondary" disabled={!page} onClick={e => move(e, page - 1)}>Previous</button>
      <span aria-live="polite">{page + 1} / {pages}</span>
      <button className="admin-btn-secondary" disabled={page + 1 >= pages} onClick={e => move(e, page + 1)}>Next</button>
    </nav>
  );
  return { rows: rows.slice(page * pageSize, (page + 1) * pageSize), pagination };
}
