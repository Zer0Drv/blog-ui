export const groups = [
  { label: 'nav.overview', items: [{ to: '/admin', label: 'nav.dashboard' }] },
  {
    label: 'nav.editorial',
    items: [
      { to: '/admin/articles', label: 'nav.articleAdmin' },
      { to: '/admin/pages', label: 'nav.pagesAdmin' },
      { to: '/admin/taxonomy', label: 'nav.taxonomyAdmin' }
    ]
  },
  {
    label: 'nav.community',
    items: [
      { to: '/admin/comments', label: 'nav.commentsAdmin' },
      { to: '/admin/sensitive-words', label: 'nav.sensitiveAdmin' },
      { to: '/admin/users', label: 'nav.usersAdmin' },
      { to: '/admin/subscriptions', label: 'nav.subscriptionAdmin' }
    ]
  },
  {
    label: 'nav.operations',
    items: [
      { to: '/admin/site', label: 'nav.siteAdmin' },
      { to: '/admin/sys/config', label: 'nav.sysAdmin' },
      { to: '/admin/attachments/cleanup', label: 'nav.cleanupAdmin' },
      { to: '/admin/friend-links', label: 'nav.linksAdmin' }
    ]
  }
]
