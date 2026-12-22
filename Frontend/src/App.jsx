import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AboutPage from './pages/AboutPage.jsx';
import BusinessDetailPage from './pages/BusinessDetailPage.jsx';
import BusinessFormPage from './pages/BusinessFormPage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ListingsPage from './pages/ListingsPage.jsx';
import MaterialGroupPage from './pages/MaterialGroupPage.jsx';
import MaterialsPage from './pages/MaterialsPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import PaymentsPage from './pages/PaymentsPage.jsx';
import PhotoCreditsPage from './pages/PhotoCreditsPage.jsx';
import PortalDashboardPage from './pages/PortalDashboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import PublicSite from './pages/PublicSite.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import ResourcePage from './pages/ResourcePage.jsx';
import RfqDetailPage from './pages/RfqDetailPage.jsx';
import RfqFormPage from './pages/RfqFormPage.jsx';
import RolesPage from './pages/RolesPage.jsx';
import TradeListPage from './pages/TradeListPage.jsx';
import VerificationDetailPage from './pages/VerificationDetailPage.jsx';
import VerificationsPage from './pages/VerificationsPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicSite />} />
      <Route path="/materials" element={<MaterialsPage />} />
      <Route path="/materials/:slug" element={<MaterialsPage />} />
      <Route path="/materials/:slug/:group" element={<MaterialGroupPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/photo-credits" element={<PhotoCreditsPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="profile" element={<ProfilePage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />

          <Route element={<ProtectedRoute role="customer" />}>
            <Route path="customer" element={<PortalDashboardPage kind="customer" />} />
          </Route>
          <Route element={<ProtectedRoute role="supplier" />}>
            <Route path="supplier" element={<PortalDashboardPage kind="supplier" />} />
          </Route>
          <Route element={<ProtectedRoute permission="businesses.own" />}>
            <Route path="businesses/new" element={<BusinessFormPage />} />
            <Route path="businesses/:id" element={<BusinessDetailPage />} />
            <Route path="businesses/:id/edit" element={<BusinessFormPage />} />
          </Route>

          <Route element={<ProtectedRoute permission="trade.buy" />}>
            <Route path="rfqs/new" element={<RfqFormPage />} />
            <Route path="rfqs/:id/edit" element={<RfqFormPage />} />
          </Route>
          <Route element={<ProtectedRoute permission={['trade.buy', 'trade.sell', 'trade.view_all']} />}>
            <Route path="rfqs" element={<TradeListPage key="rfqs" type="rfqs" />} />
            <Route path="rfqs/:id" element={<RfqDetailPage />} />
            <Route path="orders" element={<TradeListPage key="orders" type="orders" />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="trade.sell" />}>
            <Route path="listings" element={<ListingsPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="payments.confirm" />}>
            <Route path="manage/payments" element={<PaymentsPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="catalogue.manage" />}>
            <Route path="manage/products" element={<ResourcePage key="products" resourceKey="products" />} />
          </Route>

          <Route element={<ProtectedRoute permission="dashboard.view" />}>
            <Route path="dashboard" element={<DashboardPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="businesses.view_all" />}>
            <Route path="manage/verifications" element={<VerificationsPage />} />
            <Route path="manage/verifications/:id" element={<VerificationDetailPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="users.view" />}>
            <Route path="manage/users" element={<ResourcePage key="users" resourceKey="users" />} />
            <Route path="manage/roles" element={<RolesPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="audit.view" />}>
            <Route path="manage/audit-logs" element={<ResourcePage key="audit-logs" resourceKey="audit-logs" />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
