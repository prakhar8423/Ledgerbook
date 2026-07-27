import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Login from '@/routes/Login'
import ForgotPassword from '@/routes/ForgotPassword'
import UpdatePassword from '@/routes/UpdatePassword'
import Shell from '@/components/Shell'
import Dashboard from '@/pages/Dashboard'
import InboxPage from '@/pages/InboxPage'
import ReviewPage from '@/pages/ReviewPage'
import LedgerPage from '@/pages/LedgerPage'
import BudgetsPage from '@/pages/BudgetsPage'
import SettingsPage from '@/pages/SettingsPage'

const APP_BASE = import.meta.env.BASE_URL
const basename = (APP_BASE.startsWith('/') ? APP_BASE.replace(/\/+$/, '') : '') || undefined

export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/update-password" element={<UpdatePassword />} />
        <Route path="/" element={<Shell><Dashboard /></Shell>} />
        <Route path="/inbox" element={<Shell><InboxPage /></Shell>} />
        <Route path="/review/:id" element={<Shell><ReviewPage /></Shell>} />
        <Route path="/ledger" element={<Shell><LedgerPage /></Shell>} />
        <Route path="/budgets" element={<Shell><BudgetsPage /></Shell>} />
        <Route path="/settings" element={<Shell><SettingsPage /></Shell>} />
        <Route
          path="*"
          element={
            <Shell>
              <div className="py-24 text-center">
                <p className="font-heading text-2xl">Page not found</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  That page doesn’t exist in Ledgerbook.
                </p>
              </div>
            </Shell>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
