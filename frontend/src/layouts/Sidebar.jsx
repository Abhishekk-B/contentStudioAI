import { NavLink } from 'react-router-dom'
import {
  GalleryHorizontalEnd,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Activity,
} from 'lucide-react'
import { NAV_ITEMS } from '@/utils/constants'
import { MOCK_USER } from '@/data/mockDashboardData'
import { useUIStore } from '@/store/useUIStore'
import { cn } from '@/utils/cn'

function SidebarContent({ collapsed, onNavigate, isMobile = false }) {
  const toggleSidebarCollapsed = useUIStore((s) => s.toggleSidebarCollapsed)
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen)
  const apiStatus = useUIStore((s) => s.apiStatus)

  const statusMeta =
    apiStatus === 'connected'
      ? {
          label: 'FastAPI Connected',
          hint: 'Synced with PostgreSQL on port 8001.',
          dot: 'bg-emerald-400',
          icon: 'text-emerald-400',
        }
      : apiStatus === 'offline'
        ? {
            label: 'Backend Offline',
            hint: 'Start uvicorn on port 8001 to load data.',
            dot: 'bg-rose-400',
            icon: 'text-rose-400',
          }
        : {
            label: 'Connecting...',
            hint: 'Checking FastAPI backend status.',
            dot: 'bg-amber-400 animate-pulse',
            icon: 'text-amber-400',
          }

  return (
    <div className="flex flex-col h-full bg-surface border-r border-border-subtle">
      {/* Brand Header */}
      <div
        className={cn(
          'h-16 flex items-center border-b border-border-subtle px-4 shrink-0',
          collapsed && !isMobile ? 'justify-center px-2' : 'justify-between'
        )}
      >
        <NavLink
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 min-w-0 group"
        >
          <div className="h-8 w-8 rounded-lg brand-gradient-bg flex items-center justify-center shrink-0 shadow-sm shadow-violet-900/30">
            <GalleryHorizontalEnd className="h-4 w-4 text-white" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold tracking-tight text-fg-primary truncate">
                  ContentStudio
                </span>
                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-violet-500/15 text-violet-400 border border-violet-500/20">
                  AI
                </span>
              </div>
              <p className="text-[10px] text-fg-subtle truncate">
                Instagram Automation
              </p>
            </div>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-fg-muted hover:text-fg-primary hover:bg-surface-hover transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="h-7 w-7 rounded-md inline-flex items-center justify-center text-fg-subtle hover:text-fg-primary hover:bg-surface-hover transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1"
      >
        {(!collapsed || isMobile) && (
          <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
            Workspace
          </p>
        )}

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.id}
              to={item.path}
              end={item.path === '/'}
              onClick={onNavigate}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                  collapsed && !isMobile
                    ? 'justify-center h-10 w-10 mx-auto'
                    : 'px-2.5 py-2',
                  isActive
                    ? 'bg-violet-500/12 text-fg-primary border border-violet-500/20'
                    : 'text-fg-muted hover:text-fg-primary hover:bg-surface-hover border border-transparent'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive
                        ? 'text-violet-400'
                        : 'text-fg-subtle group-hover:text-fg-secondary'
                    )}
                  />
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="truncate flex-1">{item.label}</span>
                      {item.badge && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </NavLink>
          )
        })}

        {/* Expand toggle when collapsed */}
        {collapsed && !isMobile && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mt-2 h-10 w-10 mx-auto rounded-lg flex items-center justify-center text-fg-subtle hover:text-fg-primary hover:bg-surface-hover transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}
      </nav>

      {/* Bottom Environment Badge & Profile */}
      <div className="p-2.5 border-t border-border-subtle space-y-2 shrink-0">
        {(!collapsed || isMobile) && (
          <div className="rounded-lg bg-surface-inset border border-border-subtle px-3 py-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-fg-secondary">
                <Activity className={cn('h-3 w-3', statusMeta.icon)} />
                {statusMeta.label}
              </span>
              <span className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dot)} />
            </div>
            <p className="text-[10px] text-fg-subtle mt-1 leading-snug">
              {statusMeta.hint}
            </p>
          </div>
        )}

        <div
          className={cn(
            'flex items-center gap-2.5 rounded-lg p-2 hover:bg-surface-hover transition-colors',
            collapsed && !isMobile ? 'justify-center' : ''
          )}
        >
          <div className="h-8 w-8 rounded-full brand-gradient-bg flex items-center justify-center text-[11px] font-semibold text-white shrink-0">
            {MOCK_USER.initials}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-fg-primary truncate">
                {MOCK_USER.name}
              </p>
              <p className="text-[10px] text-fg-subtle truncate">
                {MOCK_USER.handle}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function Sidebar() {
  const collapsed = useUIStore((s) => s.sidebarCollapsed)
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen)
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen)

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block fixed inset-y-0 left-0 z-30 transition-[width] duration-200 ease-out',
          collapsed ? 'w-[72px]' : 'w-[248px]'
        )}
      >
        <SidebarContent collapsed={collapsed} />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full animate-fade-in">
            <SidebarContent
              collapsed={false}
              isMobile
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}
    </>
  )
}
