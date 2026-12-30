import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'
import { ToastContainer } from '@/components/ui'
import { useUIStore } from '@/store/useUIStore'
import { cn } from '@/utils/cn'

export function AppLayout() {
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed)

  return (
    <div className="min-h-screen bg-canvas text-fg-primary">
      <Sidebar />

      <div
        className={cn(
          'flex flex-col min-h-screen transition-[padding-left] duration-200 ease-out',
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[248px]'
        )}
      >
        <TopNav />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  )
}
