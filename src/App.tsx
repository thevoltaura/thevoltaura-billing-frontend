import { Suspense, lazy, type ReactNode } from 'react'
import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { getToken } from './services/api'
import Layout from './components/Layout'
import PageLoader from './components/PageLoader'

const Login = lazy(() => import('./pages/Login'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Customers = lazy(() => import('./pages/Customers'))
const Products = lazy(() => import('./pages/Products'))
const Quotations = lazy(() => import('./pages/Quotations'))
const Invoices = lazy(() => import('./pages/Invoices'))
const Payments = lazy(() => import('./pages/Payments'))
const AMC = lazy(() => import('./pages/AMC'))
const Reports = lazy(() => import('./pages/Reports'))
const Settings = lazy(() => import('./pages/Settings'))
const CreateQuotation = lazy(() => import('./pages/CreateQuotation'))
const CreateInvoice = lazy(() => import('./pages/CreateInvoice'))
const ViewInvoice = lazy(() => import('./pages/ViewInvoice'))
const ViewQuotation = lazy(() => import('./pages/ViewQuotation'))
const EditCustomer = lazy(() => import('./pages/EditCustomer'))
const CustomerLedger = lazy(() => import('./pages/CustomerLedger'))
const EditProduct = lazy(() => import('./pages/EditProduct'))
const RecordPayment = lazy(() => import('./pages/RecordPayment'))
const EditAMC = lazy(() => import('./pages/EditAMC'))
const EditInvoice = lazy(() => import('./pages/EditInvoice'))
const ViewAMC = lazy(() => import('./pages/ViewAMC'))
const ViewPayment = lazy(() => import('./pages/ViewPayment'))
const PriorityOrders = lazy(() => import('./pages/PriorityOrders'))
const ViewOrder = lazy(() => import('./pages/ViewOrder'))
const SystemDiagnostics = lazy(() => import('./pages/SystemDiagnostics'))
const FranchiseManagement = lazy(() => import('./pages/FranchiseManagement'))
const ApprovalsDashboard = lazy(() => import('./pages/ApprovalsDashboard'))

function AuthGuard({ children }: { children: ReactNode }) {
  if (!getToken()) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RouteFallback({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        width: '100%',
        minHeight: fullScreen ? '100vh' : '240px',
        padding: '32px 24px',
        color: 'var(--g600)',
        fontSize: '14px',
        fontWeight: 500,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '20px',
          height: '20px',
          borderRadius: '50%',
          border: '2.5px solid var(--g200)',
          borderTopColor: 'var(--orange)',
          flexShrink: 0,
        }}
      />
      <span>Loading page...</span>
    </div>
  )
}

export default function App() {
  return (
    <>
      <PageLoader />
      <Routes>
        <Route
          path="/login"
          element={
            <Suspense fallback={<RouteFallback fullScreen />}>
              <Login />
            </Suspense>
          }
        />
        <Route path="/" element={<AuthGuard><Layout /></AuthGuard>}>
          <Route element={<Suspense fallback={<RouteFallback />}><Outlet /></Suspense>}>
            <Route index element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="customers" element={<Customers />} />
            <Route path="customers/new" element={<EditCustomer />} />
            <Route path="customers/:id/edit" element={<EditCustomer />} />
            <Route path="customers/:id/ledger" element={<CustomerLedger />} />
            <Route path="products" element={<Products />} />
            <Route path="products/new" element={<EditProduct />} />
            <Route path="products/:id/edit" element={<EditProduct />} />
            <Route path="quotations" element={<Quotations />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="invoices/new" element={<CreateInvoice />} />
            <Route path="invoices/:id" element={<ViewInvoice />} />
            <Route path="view-invoice/:id" element={<ViewInvoice />} />
            <Route path="invoices/:id/edit" element={<EditInvoice />} />
            <Route path="priority-orders" element={<PriorityOrders />} />
            <Route path="orders/:id" element={<ViewOrder />} />
            <Route path="payments" element={<Payments />} />
            <Route path="payments/new" element={<RecordPayment />} />
            <Route path="view-payment/:id" element={<ViewPayment />} />
            <Route path="amc" element={<AMC />} />
            <Route path="amc/new" element={<EditAMC />} />
            <Route path="amc/:id" element={<ViewAMC />} />
            <Route path="amc/:id/edit" element={<EditAMC />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="system-diagnostics" element={<SystemDiagnostics />} />
            <Route path="create-quotation" element={<CreateQuotation />} />
            <Route path="quotation/edit/:id" element={<CreateQuotation />} />
            <Route path="create-invoice" element={<CreateInvoice />} />
            <Route path="view-quotation/:id" element={<ViewQuotation />} />
            {/* ── Multi-Tenant Administration Routes ── */}
            <Route path="administration/franchises" element={<FranchiseManagement />} />
            <Route path="approvals" element={<ApprovalsDashboard />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
