import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Login from "./components/Login";
import LiveTV from "./components/LiveTV";
import Movies from "./components/Movies";
import Series from "./components/Series";
import MovieDetail from "./components/MovieDetail";
import SeriesDetail from "./components/SeriesDetail";
import { AuthProvider, useAuth } from "./auth";

function Protected({ children }: { children: React.ReactNode }) {
  const { creds } = useAuth();
  if (!creds) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RootRedirect() {
  const { creds } = useAuth();
  return <Navigate to={creds ? "/live" : "/login"} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route path="/live" element={<LiveTV />} />
          <Route path="/movies" element={<Movies />} />
          <Route path="/movies/:id" element={<MovieDetail />} />
          <Route path="/series" element={<Series />} />
          <Route path="/series/:id" element={<SeriesDetail />} />
        </Route>
        <Route path="/" element={<RootRedirect />} />
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </AuthProvider>
  );
}
