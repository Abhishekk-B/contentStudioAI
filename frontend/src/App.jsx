import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/DashboardPage'
import { CreateContentPage } from '@/pages/CreateContentPage'
import { ImageStudioPage } from '@/pages/ImageStudioPage'
import { ContentLibraryPage } from '@/pages/ContentLibraryPage'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { PostStudioPage } from '@/pages/PostStudioPage'
import { DirectPostersPage } from '@/pages/DirectPostersPage'
import { CombinedResultsPage } from '@/pages/CombinedResultsPage'
import { ReelPromptsPage } from '@/pages/ReelPromptsPage'

function LegacyRedirect({ step }) {
  const { postId } = useParams()
  return <Navigate to={`/studio/${postId}?step=${step}`} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/create" element={<CreateContentPage />} />
          <Route path="/direct-posters" element={<DirectPostersPage />} />
          <Route path="/reel-prompts" element={<ReelPromptsPage />} />
          <Route path="/results/:postId" element={<CombinedResultsPage />} />
          <Route path="/library" element={<ContentLibraryPage />} />
          <Route path="/studio/:postId" element={<PostStudioPage />} />
          <Route path="/settings" element={<SettingsPage />} />

          {/* Clean redirects from legacy URLs into the unified 3-step studio */}
          <Route path="/content/:postId" element={<LegacyRedirect step="write" />} />
          <Route path="/editor/:postId" element={<LegacyRedirect step="design" />} />

          {/* Optional power-user views remain accessible directly */}
          <Route path="/images" element={<ImageStudioPage />} />
          <Route path="/templates" element={<TemplatesPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
