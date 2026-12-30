import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Menu,
  Bell,
  Sun,
  Moon,
  Plus,
  Search,
  CheckCheck,
  Settings,
  User,
  Sparkles,
  LogOut,
} from 'lucide-react'
import { NAV_ITEMS } from '@/utils/constants'
import { MOCK_USER } from '@/data/mockDashboardData'
import { useUIStore } from '@/store/useUIStore'
import { toast } from '@/store/useToastStore'
import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownDivider,
} from '@/components/ui'
import { GlobalSearchModal } from '@/components/ui/GlobalSearchModal'
import { cn } from '@/utils/cn'

export function TopNav() {
  const location = useLocation()
  const navigate = useNavigate()

  const theme = useUIStore((s) => s.theme)
  const toggleTheme = useUIStore((s) => s.toggleTheme)
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen)
  const apiStatus = useUIStore((s) => s.apiStatus)
  const notifications = useUIStore((s) => s.notifications)
  const markAllNotificationsRead = useUIStore((s) => s.markAllNotificationsRead)
  const markNotificationRead = useUIStore((s) => s.markNotificationRead)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const apiPill =
    apiStatus === 'connected'
      ? {
          label: 'API Live',
          dot: 'bg-emerald-400',
          classes: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        }
      : apiStatus === 'offline'
        ? {
            label: 'API Offline',
            dot: 'bg-rose-400',
            classes: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
          }
        : {
            label: 'Connecting',
            dot: 'bg-amber-400 animate-pulse',
            classes: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
          }

  const unreadCount = notifications.filter((n) => !n.read).length
  const isStudio = location.pathname.startsWith('/studio/')
  const isPosters = location.pathname.startsWith('/direct-posters')
  const isImages = location.pathname.startsWith('/images')
  const isTemplates = location.pathname.startsWith('/templates')
  const currentNav = isStudio
    ? {
        label: 'Carousel Studio',
        description: '3-step workflow: Write → Visuals & Design → Export.',
      }
    : isPosters
      ? {
          label: 'Direct AI Posters',
          description: 'Copy text-included prompts, bulk upload posters/ZIP, and download ready-to-post.',
        }
      : isImages
      ? {
          label: 'AI Image Studio',
          description: 'Generate, copy prompts, or upload custom slide visuals.',
        }
      : isTemplates
        ? {
            label: 'Templates',
            description: 'Preview all 7 Pillow design templates and render directly.',
          }
        : NAV_ITEMS.find((item) =>
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path)
          ) || NAV_ITEMS[0]

  return (
    <header className="sticky top-0 z-20 h-16 bg-canvas/85 backdrop-blur-md border-b border-border-subtle px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile trigger + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="lg:hidden shrink-0"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-fg-primary tracking-tight truncate">
              {currentNav.label}
            </h1>
            <span
              className={cn(
                'hidden sm:inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium border',
                apiPill.classes
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', apiPill.dot)} />
              {apiPill.label}
            </span>
          </div>
          <p className="hidden md:block text-[11px] text-fg-subtle truncate">
            {currentNav.description}
          </p>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Working Global Search (Ctrl+K) */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="hidden xl:flex items-center gap-2 h-9 w-56 px-3 rounded-lg bg-surface border border-border-subtle text-xs text-fg-subtle hover:border-border-default hover:text-fg-muted transition-colors"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 text-left truncate">Search topics...</span>
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-inset border border-border-subtle">
            Ctrl K
          </kbd>
        </button>

        {/* Quick Create */}
        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate('/create')}
          className="hidden sm:inline-flex"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Carousel
        </Button>

        {/* Theme Switcher */}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-fg-secondary" />
          ) : (
            <Moon className="h-4 w-4 text-fg-secondary" />
          )}
        </Button>

        {/* Notifications Dropdown */}
        <Dropdown
          align="right"
          widthClass="w-80"
          trigger={
            <button
              type="button"
              aria-label="Open notifications"
              className="relative h-8 w-8 rounded-lg inline-flex items-center justify-center text-fg-secondary hover:text-fg-primary hover:bg-surface-hover transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-violet-500 ring-2 ring-canvas" />
              )}
            </button>
          }
        >
          {() => (
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-border-subtle">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-fg-primary">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-violet-500/15 text-violet-400">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-400 hover:text-violet-300"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className={cn(
                      'w-full text-left px-3.5 py-2.5 hover:bg-surface-hover transition-colors flex items-start gap-2.5',
                      !n.read && 'bg-violet-500/4'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-1.5 h-1.5 w-1.5 rounded-full shrink-0',
                        !n.read ? 'bg-violet-400' : 'bg-transparent'
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-fg-primary truncate">
                          {n.title}
                        </p>
                        <span className="text-[10px] text-fg-subtle shrink-0">
                          {n.time}
                        </span>
                      </div>
                      <p className="text-[11px] text-fg-muted mt-0.5 leading-snug">
                        {n.message}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Dropdown>

        {/* User Profile Dropdown */}
        <Dropdown
          align="right"
          widthClass="w-56"
          trigger={
            <button
              type="button"
              aria-label="Open profile menu"
              className="flex items-center gap-2 h-8 pl-1 pr-2 rounded-lg hover:bg-surface-hover transition-colors border border-transparent hover:border-border-subtle"
            >
              <div className="h-6 w-6 rounded-full brand-gradient-bg flex items-center justify-center text-[10px] font-semibold text-white">
                {MOCK_USER.initials}
              </div>
              <span className="hidden md:inline text-xs font-medium text-fg-primary">
                {MOCK_USER.name}
              </span>
            </button>
          }
        >
          <div className="px-3 py-2 border-b border-border-subtle mb-1">
            <p className="text-xs font-semibold text-fg-primary">
              {MOCK_USER.name}
            </p>
            <p className="text-[10px] text-fg-subtle truncate">
              {MOCK_USER.email}
            </p>
          </div>
          <DropdownItem icon={User} onClick={() => navigate('/settings')}>
            Workspace Profile
          </DropdownItem>
          <DropdownItem icon={Sparkles} onClick={() => navigate('/create')}>
            New AI Carousel
          </DropdownItem>
          <DropdownItem icon={Settings} onClick={() => navigate('/settings')}>
            Preferences
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem
            icon={LogOut}
            danger
            onClick={() =>
              toast.info('Local workspace mode', 'Authentication is not enabled in Phase 1.')
            }
          >
            Sign out
          </DropdownItem>
        </Dropdown>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  )
}
