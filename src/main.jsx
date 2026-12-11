import { Modal } from "./ui";
import { Pwa } from "./Pwa";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { api, setToken } from "./api";
import { Auth, Password } from "./Auth";
import { Platform } from "./Platform";
import { Business } from "./Business";
import { OwnerProfile } from "./OwnerProfile";
import { StaffProfile } from "./StaffProfile";
import { Operations } from "./operations";
import {
  LayoutDashboard,
  Building2,
  ClipboardCheck,
  Users,
  CreditCard,
  Settings,
  UserRound,
  CalendarCheck,
  ClipboardList,
  Wrench,
  House,
  Grid2X2,
  LogOut,
  ArrowLeft,
} from "lucide-react";
import "./styles.css";
const menuIcons = {
  Dashboard: LayoutDashboard,
  Customers: Building2,
  "Registration Requests": ClipboardCheck,
  "Staff Directory": Users,
  Subscriptions: CreditCard,
  Settings,
  Subscription: CreditCard,
  "Staff Access": Users,
  Reports: ClipboardList,
  "My Profile": UserRound,
  Home: LayoutDashboard,
  Staff: Users,
  "Work Master": Wrench,
  "Work Entry": ClipboardList,
  "My Work": ClipboardList,
  Attendance: CalendarCheck,
  "Advance Payment": CreditCard,
  Salary: CreditCard,
  "Salary History": ClipboardList,
  "My Salary": CreditCard,
  "My Advances": CreditCard,
};
function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [page, setPage] = useState("Dashboard"),
    [history, setHistory] = useState([]),
    [platformNavigation, setPlatformNavigation] = useState(null),
    [refresh, setRefresh] = useState(0),
    [mobileMore, setMobileMore] = useState(false);
  useEffect(() => {
    api("/me")
      .then((data) => {
        setUser(data.user);
        if (data.user.role === "Staff") setPage("Home");
      })
      .catch(() => setToken(""))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  if (loading) return <p className="loading">Loading your accountâ€¦</p>;
  if (!user)
    return (
      <Auth
        onLogin={(u) => {
          setUser(u);
          setHistory([]);
          setPage(u.role === "Staff" ? "Home" : "Dashboard");
        }}
      />
    );
  const platform = user.role === "ApplicationOwner";
  const menus =
    user.role === "Staff"
      ? [
          "Home",
          "My Work",
          "Attendance",
          "My Salary",
          "My Advances",
          "My Profile",
        ]
      : platform
        ? [
            "Dashboard",
            "Customers",
            "Registration Requests",
            "Staff Directory",
            "Subscriptions",
            "Settings",
            "My Profile",
          ]
        : [
            "Dashboard",
            "Staff",
            "Work Master",
            "Work Entry",
            "Attendance",
            "Advance Payment",
            "Salary",
            "Salary History",
            "Reports",
            "Subscription",
            "Settings",
            "My Profile",
          ];
  async function logout() {
    try {
      await api("/auth/logout", "POST", {});
    } catch {}
    setToken("");
    setUser(null);
    setMobileMore(false);
  }
  const primaryMobile =
    user.role === "Staff"
      ? [
          { page: "Home", label: "Home", icon: House },
          { page: "My Work", label: "Work", icon: ClipboardList },
          { page: "Attendance", label: "Attendance", icon: CalendarCheck },
          { page: "My Salary", label: "Salary", icon: CreditCard },
        ]
      : platform
        ? [
            { page: "Dashboard", label: "Home", icon: House },
            { page: "Customers", label: "Businesses", icon: Building2 },
            {
              page: "Registration Requests",
              label: "Requests",
              icon: ClipboardCheck,
            },
            { page: "Subscriptions", label: "Plans", icon: CreditCard },
          ]
        : [
            { page: "Dashboard", label: "Home", icon: House },
            { page: "Staff", label: "Staff", icon: Users },
            { page: "Work Entry", label: "Work", icon: ClipboardList },
            { page: "Salary", label: "Salary", icon: CreditCard },
          ];
  const secondaryMobile = menus.filter(
    (item) => !primaryMobile.some((tab) => tab.page === item),
  );
  const homePage = user.role === "Staff" ? "Home" : "Dashboard";
  function navigateTo(target) {
    if (target && target !== page) {
      setHistory((prev) => [...prev.slice(-19), page]);
      setPage(target);
    }
  }
  function goBack() {
    if (history.length > 0) {
      const prev = history[history.length - 1];
      setHistory((h) => h.slice(0, -1));
      setPage(prev);
    } else if (page !== homePage) {
      setPage(homePage);
    }
  }
  function navigateMobile(target) {
    navigateTo(target);
    setMobileMore(false);
  }
  const reload = () => setRefresh((x) => x + 1);
  return (
    <div className="app">
      <header className="payroll-mobile-header">
        <div className="mobile-payroll-brand">
          <b>TF</b>
          <div>
            <strong>ThreadFlow Payroll</strong>
            <small>
              {user.name} ·{" "}
              {platform
                ? "Application Owner"
                : user.role === "Staff"
                  ? "Staff"
                  : "Garment Owner"}
            </small>
          </div>
        </div>
        <button type="button" onClick={logout} aria-label="Sign Out">
          <LogOut size={19} />
          <span>Sign out</span>
        </button>
      </header>
      <aside>
        <div className="brand">
          <b>TF</b>
          <div>
            <strong>ThreadFlow</strong>
            <small>Payroll</small>
          </div>
        </div>
        <nav>
          {menus.map((item) => (
            <button
              key={item}
              className={page === item ? "active" : ""}
              onClick={() => navigateTo(item)}
            >
              {React.createElement(menuIcons[item], { size: 16 })}
              {item}
            </button>
          ))}
        </nav>
        <div className="profile">
          <strong>{user.name}</strong>
          <small>
            {platform
              ? "Application Owner"
              : user.role === "Staff"
                ? "Staff"
                : "Garment Owner"}
          </small>
          <button onClick={logout}>Sign Out</button>
        </div>
      </aside>
      <main>
        <h1 className="sr-only">{page}</h1>
        {!user.must_change_password && page !== homePage && (
          <div className="page-topbar no-print">
            <span className="page-topbar-title">{page}</span>
            <button type="button" className="page-back-btn" onClick={goBack}>
              <ArrowLeft size={15} />
              Back
            </button>
          </div>
        )}
        {!user.must_change_password &&
        page === "My Profile" &&
        user.role === "Staff" ? (
          <StaffProfile onDone={logout} />
        ) : !user.must_change_password &&
          page === "My Profile" &&
          user.role === "GarmentOwner" ? (
          <OwnerProfile user={user} onDone={logout} />
        ) : user.must_change_password || page === "My Profile" ? (
          <>
            {platform && !user.must_change_password && (
              <article className="card">
                <h2>My Profile</h2>
                <dl className="admin-profile">
                  <dt>Name</dt>
                  <dd>{user.name}</dd>
                  <dt>Account</dt>
                  <dd>{user.email || user.username || "Application Admin"}</dd>
                  <dt>Role</dt>
                  <dd>Application Owner</dd>
                </dl>
              </article>
            )}
            <Password onDone={logout} temporary={user.must_change_password} />
          </>
        ) : platform ? (
          <Platform
            key={page}
            page={page}
            refresh={refresh}
            reload={reload}
            navigation={platformNavigation}
            onNavigate={(target, status = "") => {
              setPlatformNavigation({ page: target, status });
              navigateTo(target);
              window.scrollTo(0, 0);
            }}
          />
        ) : [
            "Staff",
            "Work Master",
            "Work Entry",
            "My Work",
            "Reports",
            "Advance Payment",
            "Salary",
            "Salary History",
            "My Salary",
            "My Advances",
            "Attendance",
            "Settings",
          ].includes(page) ? (
          <Operations page={page} user={user} />
        ) : (
          <Business
            page={page}
            user={user}
            refresh={refresh}
            reload={reload}
            onLogout={logout}
            onNavigate={navigateMobile}
          />
        )}
      </main>
      <nav className="payroll-mobile-tabs" aria-label="Mobile navigation">
        {primaryMobile.map((tab) => (
          <button
            type="button"
            key={tab.page}
            className={!mobileMore && page === tab.page ? "active" : ""}
            aria-current={!mobileMore && page === tab.page ? "page" : undefined}
            onClick={() => navigateMobile(tab.page)}
          >
            <tab.icon size={22} />
            <span>{tab.label}</span>
          </button>
        ))}
        <button
          type="button"
          className={
            mobileMore || secondaryMobile.includes(page) ? "active" : ""
          }
          aria-expanded={mobileMore}
          aria-haspopup="dialog"
          onClick={() => setMobileMore(true)}
        >
          <Grid2X2 size={22} />
          <span>More</span>
        </button>
      </nav>
      {mobileMore && (
        <Modal title="More" onClose={() => setMobileMore(false)}>
          <div className="payroll-more-grid">
            {secondaryMobile.map((item, index) => (
              <button
                type="button"
                key={item}
                className={page === item ? "selected" : ""}
                onClick={() => navigateMobile(item)}
              >
                <span className={`more-tile-icon more-tone-${index % 4}`}>
                  {React.createElement(menuIcons[item], { size: 25 })}
                </span>
                <strong>{item}</strong>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <>
    <Pwa />
    <App />
  </>,
);
