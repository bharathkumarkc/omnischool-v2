import { Refine, Authenticated } from "@refinedev/core";
import { CatchAllNavigate, NavigateToResource } from "@refinedev/react-router-v6";
import routerProvider from "@refinedev/react-router-v6";
import { BrowserRouter, Route, Routes, Outlet } from "react-router-dom";
import { authProvider } from "./providers/auth-provider";
import { dataProvider } from "./providers/data-provider";
import { Layout } from "./components/Layout";

// Pages
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";

// Resources
import { LeadsKanban } from "./resources/leads/LeadsKanban";
import { LeadDetail } from "./resources/leads/LeadDetail";
import { StudentsList } from "./resources/students/StudentsList";
import { GradebookList, GradebookCreate } from "./resources/gradebook/GradebookList";
import { VehiclesList } from "./resources/vehicles/VehiclesList";
import { LiveMap } from "./resources/vehicles/LiveMap";
import { DoubtsList } from "./resources/doubts/DoubtsList";
import { LessonPlansList } from "./resources/lesson-plans/LessonPlansList";
import { LessonPlanDetail } from "./resources/lesson-plans/LessonPlanDetail";
import { CourseGraphView } from "./resources/course-graph/CourseGraphView";

export function App() {
  return (
    <BrowserRouter>
      <Refine
        authProvider={authProvider}
        dataProvider={dataProvider}
        routerProvider={routerProvider}
        resources={[
          { name: "dashboard",    list: "/dashboard" },
          { name: "leads",        list: "/leads",        show: "/leads/:id",
            meta: { label: "Admissions" } },
          { name: "students",     list: "/students" },
          { name: "gradebook",    list: "/gradebook" },
          { name: "vehicles",     list: "/transport/vehicles" },
          { name: "doubts",       list: "/doubts" },
          { name: "lesson-plans", list: "/lesson-plans", show: "/lesson-plans/:id" },
          { name: "course-graph", list: "/course-graph" },
        ]}
        options={{ syncWithLocation: true, warnWhenUnsavedChanges: true }}
      >
        <Routes>
          <Route element={
            <Authenticated key="auth" fallback={<CatchAllNavigate to="/login" />}>
              <Layout />
            </Authenticated>
          }>
            <Route index element={<NavigateToResource resource="dashboard" />} />

            <Route path="dashboard" element={<DashboardPage />} />

            <Route path="leads"        element={<LeadsKanban />} />
            <Route path="leads/:id"    element={<LeadDetail />} />

            <Route path="students"     element={<StudentsList />} />

            <Route path="gradebook"    element={<GradebookList />} />
            <Route path="gradebook/new" element={<GradebookCreate />} />

            <Route path="transport/vehicles" element={<VehiclesList />} />
            <Route path="transport/live"     element={<LiveMap />} />

            <Route path="doubts"       element={<DoubtsList />} />

            <Route path="lesson-plans"     element={<LessonPlansList />} />
            <Route path="lesson-plans/:id" element={<LessonPlanDetail />} />

            <Route path="course-graph" element={<CourseGraphView />} />
          </Route>

          <Route element={<Outlet />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
        </Routes>
      </Refine>
    </BrowserRouter>
  );
}
