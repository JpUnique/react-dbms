import React, { lazy, Suspense, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LicenseProvider } from "@/context/LicenseContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { UploadJobProvider } from "@/context/UploadJobContext";
import { ClipboardProvider } from "@/context/ClipboardContext";
import SplashScreen from "@/components/SplashScreen";
import VideoBackground from "@/components/VideoBackground";

const Dashboard = lazy(() => import("@/pages/Dashboard"));
const DocumentList = lazy(() => import("@/pages/DocumentList"));
const DocumentUpload = lazy(() => import("@/pages/DocumentUpload"));
const DocumentView = lazy(() => import("@/pages/DocumentView"));
const DocumentBrowser = lazy(() => import("@/pages/DocumentBrowser"));
const FolderView = lazy(() => import("@/pages/FolderView"));
const PermissionsManagement = lazy(() => import("@/pages/PermissionsManagement"));
const Profile = lazy(() => import("@/pages/Profile"));
const ChangePassword = lazy(() => import("@/pages/ChangePassword"));
const TwoFactorAuth = lazy(() => import("@/pages/TwoFactorAuth"));
const TagView = lazy(() => import("@/pages/TagView"));
const TagsManagement = lazy(() => import("@/pages/TagsManagement"));
const RecentDocuments = lazy(() => import("@/pages/RecentDocuments"));
const StarredDocuments = lazy(() => import("@/pages/StarredDocuments"));
const UserManagement = lazy(() => import("@/pages/UserManagement"));
const DepartmentUsers = lazy(() => import("@/pages/DepartmentUsers"));
const DocumentShare = lazy(() => import("@/pages/DocumentShare"));
const LicenseActivation = lazy(() => import("@/pages/LicenseActivation"));
const LicenseManagement = lazy(() => import("@/pages/LicenseManagement"));
const LicenseDebug = lazy(() => import("@/pages/LicenseDebug"));
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
const LoginTwoFactorChallenge = lazy(() => import("@/pages/LoginTwoFactorChallenge"));
const TwoFactorSetupRequired = lazy(() => import("@/pages/TwoFactorSetupRequired"));
const ResetPasswordTwoFactor = lazy(() => import("@/pages/ResetPasswordTwoFactor"));
const Settings = lazy(() => import("./pages/Settings"));
const TrashPage = lazy(() => import("@/pages/Trash"));
const AuditLog = lazy(() => import("@/pages/AuditLog"));
const Reports = lazy(() => import("@/pages/Reports"));
const Search = lazy(() => import("@/pages/Search"));
const PublicShare = lazy(() => import("@/pages/PublicShare"));
const ReviewQueue = lazy(() => import("@/pages/ReviewQueue"));
const Collaborators = lazy(() => import("@/pages/Collaborators"));
const SharedWithMe = lazy(() => import("@/pages/SharedWithMe"));
const MyShareLinks = lazy(() => import("@/pages/MyShareLinks"));
const Chat = lazy(() => import("@/pages/Chat"));
const Departments = lazy(() => import("@/pages/Departments"));

const queryClient = new QueryClient();

//  PROTECTED ROUTE
const ProtectedRoute: React.FC<{ element: React.ReactNode }> = ({
  element,
}) => {
  const { currentUser, isLoading, authLoadError } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  if (authLoadError) return <AuthLoadError />;
  return currentUser ? <>{element}</> : <Navigate to="/login" replace />;
};

//  SUPER-ADMIN-ONLY ROUTE — same shape as ProtectedRoute, plus a role check.
//  Defense in depth alongside the backend's SuperAdminOnly() middleware:
//  hiding a sidebar link alone doesn't stop someone navigating to the URL
//  directly. "admin" is now department-scoped and does NOT qualify here —
//  only "super_admin" does.
const AdminRoute: React.FC<{ element: React.ReactNode }> = ({ element }) => {
  const { currentUser, isLoading, authLoadError } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  if (authLoadError) return <AuthLoadError />;
  if (!currentUser) return <Navigate to="/login" replace />;
  return currentUser.role === "super_admin" ? <>{element}</> : <Navigate to="/" replace />;
};

//  DEPARTMENT-ADMIN ROUTE — either "admin" (department-scoped) or
//  "super_admin" qualifies. Used for the department-scoped user-management
//  page; super_admin can reach it too since it's a strict subset of what
//  the full User Management page already lets them do.
const DeptAdminRoute: React.FC<{ element: React.ReactNode }> = ({ element }) => {
  const { currentUser, isLoading, authLoadError } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  if (authLoadError) return <AuthLoadError />;
  if (!currentUser) return <Navigate to="/login" replace />;
  return currentUser.role === "admin" || currentUser.role === "super_admin"
    ? <>{element}</>
    : <Navigate to="/" replace />;
};

//  FIXED PUBLIC ROUTE
const PublicRoute: React.FC<{
  element: React.ReactNode;
  allowWhenAuth?: boolean;
}> = ({ element, allowWhenAuth = false }) => {
  const { currentUser, isLoading, authLoadError } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  if (authLoadError) return <AuthLoadError />;

  //  Only block if NOT explicitly allowed
  if (currentUser && !allowWhenAuth) {
    return <Navigate to="/" replace />;
  }

  return <>{element}</>;
};

const AuthLoadError: React.FC = () => {
  const { authLoadError, retryAuthLoad } = useAuth();

  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <p className="max-w-md text-sm text-muted-foreground">
        We couldn’t verify your session. Check your connection and try again.
      </p>
      {authLoadError && <p className="max-w-md text-sm">{authLoadError}</p>}
      <button
        type="button"
        className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
        onClick={() => void retryAuthLoad()}
      >
        Retry
      </button>
    </div>
  );
};

//  Shows the shared video background for as long as the user is
//  unauthenticated (splash, login, register, 2FA, reset password), and hides
//  it once signed in so it isn't rendered behind the authenticated app.
const ConditionalVideoBackground: React.FC = () => {
  const { currentUser } = useAuth();
  return currentUser ? null : <VideoBackground />;
};

const App = () => {
  const [splashDone, setSplashDone] = useState(false);

  return (
  <ThemeProvider>
    {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <LicenseProvider>
        <AuthProvider>
          <UploadJobProvider>
          <ClipboardProvider>
          <ConditionalVideoBackground />
          <BrowserRouter>
                    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading page...</div>}>
                    <Routes>
                      {/*  PUBLIC ROUTES */}
                      <Route
                        path="/login"
                        element={<PublicRoute element={<Login />} />}
                      />
                      <Route
                        path="/register"
                        element={<PublicRoute element={<Register />} />}
                      />

                      {/*  ALLOW EVEN WHEN LOGGED IN — mid-auth challenge screens
                          and the TOTP/recovery-code password reset flow */}
                      <Route
                        path="/login/verify"
                        element={
                          <PublicRoute
                            element={<LoginTwoFactorChallenge />}
                            allowWhenAuth
                          />
                        }
                      />
                      <Route
                        path="/login/setup-2fa"
                        element={
                          <PublicRoute
                            element={<TwoFactorSetupRequired />}
                            allowWhenAuth
                          />
                        }
                      />
                      <Route
                        path="/reset-password"
                        element={
                          <PublicRoute
                            element={<ResetPasswordTwoFactor />}
                            allowWhenAuth
                          />
                        }
                      />

                      {/*  PUBLIC SHARE ROUTE — no auth required */}
                      <Route path="/share/:token" element={<PublicShare />} />

                      {/*  LICENSE ROUTES */}
                      <Route
                        path="/activate-license"
                        element={<LicenseActivation />}
                      />
                      <Route path="/license-debug" element={<LicenseDebug />} />

                      {/*  PROTECTED ROUTES */}
                      <Route
                        path="/"
                        element={<ProtectedRoute element={<Dashboard />} />}
                      />
                      <Route
                        path="/documents"
                        element={<ProtectedRoute element={<DocumentList />} />}
                      />
                      <Route
                        path="/documents/browse"
                        element={<ProtectedRoute element={<DocumentBrowser />} />}
                      />
                      <Route
                        path="/documents/new"
                        element={
                          <ProtectedRoute element={<DocumentUpload />} />
                        }
                      />
                      <Route
                        path="/documents/:documentId"
                        element={<ProtectedRoute element={<DocumentView />} />}
                      />
                      <Route
                        path="/documents/:documentId/permissions"
                        element={
                          <ProtectedRoute element={<PermissionsManagement />} />
                        }
                      />
                      <Route
                        path="/documents/:documentId/share"
                        element={<ProtectedRoute element={<DocumentShare />} />}
                      />
                      <Route
                        path="/folders/:folderId"
                        element={<ProtectedRoute element={<FolderView />} />}
                      />
                      <Route
                        path="/recent"
                        element={
                          <ProtectedRoute element={<RecentDocuments />} />
                        }
                      />
                      <Route
                        path="/starred"
                        element={
                          <ProtectedRoute element={<StarredDocuments />} />
                        }
                      />
                      <Route
                        path="/profile"
                        element={<ProtectedRoute element={<Profile />} />}
                      />
                      <Route
                        path="/settings"
                        element={<ProtectedRoute element={<Settings />} />}
                      />
                      <Route
                        path="/settings/change-password"
                        element={
                          <AdminRoute element={<ChangePassword />} />
                        }
                      />
                      <Route
                        path="/settings/two-factor"
                        element={<ProtectedRoute element={<TwoFactorAuth />} />}
                      />
                      <Route
                        path="/tags/:tagId"
                        element={<ProtectedRoute element={<TagView />} />}
                      />
                      <Route
                        path="/tags"
                        element={<ProtectedRoute element={<TagsManagement />} />}
                      />
                      <Route
                        path="/users"
                        element={
                          <AdminRoute element={<UserManagement />} />
                        }
                      />
                      <Route
                        path="/my-team"
                        element={
                          <DeptAdminRoute element={<DepartmentUsers />} />
                        }
                      />
                      <Route
                        path="/departments"
                        element={
                          <AdminRoute element={<Departments />} />
                        }
                      />
                      <Route
                        path="/admin/licenses"
                        element={
                          <ProtectedRoute element={<LicenseManagement />} />
                        }
                      />
                      <Route
                        path="/trash"
                        element={<ProtectedRoute element={<TrashPage />} />}
                      />
                      <Route
                        path="/audit"
                        element={<AdminRoute element={<AuditLog />} />}
                      />
                      <Route
                        path="/reports"
                        element={<ProtectedRoute element={<Reports />} />}
                      />
                      <Route
                        path="/search"
                        element={<ProtectedRoute element={<Search />} />}
                      />
                      <Route
                        path="/review-queue"
                        element={<AdminRoute element={<ReviewQueue />} />}
                      />
                      <Route
                        path="/collaborators"
                        element={<AdminRoute element={<Collaborators />} />}
                      />
                      <Route
                        path="/documents/shared"
                        element={<ProtectedRoute element={<SharedWithMe />} />}
                      />
                      <Route
                        path="/share-links"
                        element={<ProtectedRoute element={<MyShareLinks />} />}
                      />
                      <Route
                        path="/chat"
                        element={<ProtectedRoute element={<Chat />} />}
                      />
                    </Routes>
                    </Suspense>
          </BrowserRouter>
          </ClipboardProvider>
          </UploadJobProvider>
        </AuthProvider>
      </LicenseProvider>
    </TooltipProvider>
  </QueryClientProvider>
  </ThemeProvider>
  );
};

export default App;
