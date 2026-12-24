import { lazy } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useSeo } from './seo/useSeo';
import { IntroSplash } from './components/BrandLoader';
import { Layout } from './components/Layout';
import { ConsentGate } from './components/ConsentGate';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { SaveHistoryProvider } from './context/SaveHistoryContext';
import { EmptyState } from './components/ui';

const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const ChatPage = lazy(() => import('./pages/ChatPage').then((module) => ({ default: module.ChatPage })));
const JournalPage = lazy(() => import('./pages/JournalPage').then((module) => ({ default: module.JournalPage })));
const MoodPage = lazy(() => import('./pages/MoodPage').then((module) => ({ default: module.MoodPage })));
const CommunityPage = lazy(() => import('./pages/CommunityPage').then((module) => ({ default: module.CommunityPage })));
const CommunityDetailPage = lazy(() =>
  import('./pages/CommunityPage').then((module) => ({ default: module.CommunityDetailPage }))
);
const CounsellingPage = lazy(() =>
  import('./pages/CounsellingPage').then((module) => ({ default: module.CounsellingPage }))
);
const CrisisPage = lazy(() => import('./pages/CrisisPage').then((module) => ({ default: module.CrisisPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const CareerPage = lazy(() => import('./pages/CareerPage').then((module) => ({ default: module.CareerPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })));
const LearnPage = lazy(() => import('./pages/LearnPage').then((module) => ({ default: module.LearnPage })));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage').then((module) => ({ default: module.FeedbackPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })));
const StaffJoinPage = lazy(() =>
  import('./pages/StaffJoinPage').then((module) => ({ default: module.StaffJoinPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage }))
);

function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <EmptyState
      title={t('notFoundTitle')}
      text={t('notFoundText')}
      action={<Link to="/" className="btn-primary">{t('backHome')}</Link>}
    />
  );
}

function SeoManager() {
  useSeo();
  return null;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SaveHistoryProvider>
        <IntroSplash />
        <ConsentGate />
        <SeoManager />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="journal" element={<JournalPage />} />
            <Route path="mood" element={<MoodPage />} />
            <Route path="community" element={<CommunityPage />} />
            <Route path="community/:slug" element={<CommunityDetailPage />} />
            <Route path="counselling" element={<CounsellingPage />} />
            <Route path="crisis" element={<CrisisPage />} />
            <Route path="career" element={<CareerPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="learn" element={<LearnPage />} />
            <Route path="learn/:slug" element={<LearnPage />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="privacy" element={<Navigate to="/settings" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="staff/join" element={<StaffJoinPage />} />
            <Route path="staff/join/:token" element={<StaffJoinPage />} />
            {/* Short addresses a counsellor can type or be told: all open the counsellor sign-in / desk. */}
            {['staff', 'counsellor', 'counselor', 'therapist'].map((path) => (
              <Route key={path} path={path} element={<Navigate to="/dashboard" replace />} />
            ))}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        </SaveHistoryProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
