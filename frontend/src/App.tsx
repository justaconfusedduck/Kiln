import { useEffect, useState } from "react";
import { ArrowUpRight, LogOut, ShoppingBag, Sparkles } from "lucide-react";
import { api, CartItem, Restaurant, User } from "./api";
import AdminDashboard from "./pages/AdminDashboard";
import Discover from "./pages/Discover";
import FloorPlanBooking from "./pages/FloorPlanBooking";
import LoginPage from "./pages/LoginPage";
import MenuAndBuilder from "./pages/MenuAndBuilder";
import OrderHistory from "./pages/OrderHistory";

type Page = "discover" | "menu" | "booking" | "history" | "admin" | "login";

export default function App() {
  const [page, setPage] = useState<Page>("discover");
  const [returnTo, setReturnTo] = useState<Page>("discover");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [attachPlateOnBook, setAttachPlateOnBook] = useState(false);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("token")
  );
  const [user, setUser] = useState<User | null>(null);
  const [plate, setPlate] = useState<CartItem[]>([]);

  const loadRestaurants = () => {
    api
      .getRestaurants()
      .then((list) => {
        setRestaurants(list);
        setSelectedRestaurant((prev) =>
          prev ? list.find((r) => r.id === prev.id) ?? prev : null
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadRestaurants();
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    api
      .me(token)
      .then(setUser)
      .catch(() => {
        localStorage.removeItem("token");
        setToken(null);
      });
  }, [token]);

  const redirectToLogin = (from: Page = page) => {
    setReturnTo(from === "login" ? "discover" : from);
    setPage("login");
  };

  const handleLoginSuccess = (newToken: string, loggedInUser: User) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
    setUser(loggedInUser);
    if (loggedInUser.role === "admin") {
      if (loggedInUser.restaurant_id) {
        const own = restaurants.find((r) => r.id === loggedInUser.restaurant_id);
        if (own) setSelectedRestaurant(own);
      }
      setPage("admin");
      return;
    }
    setPage(returnTo);
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    if (page === "admin" || page === "history") setPage("discover");
  };

  const handleAddPlate = (item: CartItem) => {
    setPlate((prev) => {
      if (prev.length > 0 && prev[0].restaurant_id !== item.restaurant_id) {
        return [item];
      }
      return [...prev, item];
    });
  };

  const handlePickRestaurant = (
    r: Restaurant,
    target: "menu" | "booking" = "menu"
  ) => {
    setSelectedRestaurant(r);
    setAttachPlateOnBook(false);
    setPage(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showRestroTabs =
    selectedRestaurant !== null && (page === "menu" || page === "booking");

  const navItems: [Page, string][] = [
    ["discover", "Discover"],
    ...(showRestroTabs
      ? ([
          ["menu", "Our menu"],
          ["booking", "Table booking"],
        ] as [Page, string][])
      : []),
    ["history", "History & picks"],
    ...(user?.role === "admin" ? ([["admin", "Admin portal"]] as [Page, string][]) : []),
  ];

  const plateCount = plate.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] text-[#1A1514]">
      {/* Signature Top Announcement Strip */}
      <div className="bg-[#6E1D2F] text-[#FAF6F0]">
        <div className="mx-auto max-w-7xl px-6 h-9 flex items-center justify-between text-[11px] tracking-[0.04em]">
          <span className="hidden sm:inline uppercase tracking-[0.14em] text-[10px] opacity-90">
            Here&rsquo;s to mindful dining
          </span>
          <span className="flex items-center gap-2 font-medium mx-auto sm:mx-0">
            <span>Recipe-derived nutrient estimates</span>
            <Sparkles className="h-3 w-3 text-[#C5A059]" aria-hidden="true" />
            <span className="hidden md:inline opacity-90">
              Allergens restaurant-verified
            </span>
          </span>
          <button
            onClick={() => {
              setSelectedRestaurant(null);
              setPage("discover");
            }}
            className="hidden sm:inline-flex items-center gap-1 opacity-90 hover:opacity-100 cursor-pointer transition"
          >
            Find a table <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Editorial Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF6F0]/95 backdrop-blur-sm border-b border-[#E5DDD2]">
        <div className="mx-auto max-w-7xl px-6 h-20 flex items-center justify-between gap-4">
          {/* Left Wordmark */}
          <button
            onClick={() => {
              setSelectedRestaurant(null);
              setPage("discover");
            }}
            className="text-left group cursor-pointer shrink-0"
          >
            <div className="text-[26px] leading-none font-bold tracking-[-0.045em] text-[#1A1514] group-hover:text-[#6E1D2F] transition">
              K̇iLn
            </div>
            <div className="mt-1 text-[9px] font-medium tracking-[0.26em] uppercase text-[#6B5E57]">
              Fresh · Measured
            </div>
          </button>

          {/* Center Nav */}
          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium">
            {navItems.map(([key, label]) => {
              const active = page === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    if (key === "discover") setSelectedRestaurant(null);
                    if (key === "history" && !token) {
                      redirectToLogin("history");
                      return;
                    }
                    setPage(key);
                  }}
                  className={`relative py-1 cursor-pointer transition ${
                    active
                      ? "text-[#6E1D2F]"
                      : "text-[#1A1514]/80 hover:text-[#6E1D2F]"
                  }`}
                >
                  {label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#6E1D2F]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            {plateCount > 0 && selectedRestaurant && (
              <button
                onClick={() => setPage("menu")}
                aria-label={`View plate with ${plateCount} items`}
                className="relative p-2 text-[#1A1514] hover:text-[#6E1D2F] cursor-pointer transition"
              >
                <ShoppingBag className="h-5 w-5 stroke-[1.6]" />
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] rounded-full bg-[#6E1D2F] text-[#FAF6F0] text-[10px] font-semibold flex items-center justify-center px-1">
                  {plateCount}
                </span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right leading-tight">
                  <div className="text-[12px] font-medium text-[#1A1514]">
                    {user.username || user.email.split("@")[0]}
                  </div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#6B5E57]">
                    {user.role}
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#1A1514]/20 px-3.5 py-2 text-[12px] font-medium text-[#1A1514] hover:border-[#6E1D2F] hover:text-[#6E1D2F] cursor-pointer transition"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => redirectToLogin(page)}
                className="inline-flex items-center gap-2 rounded-[2px] bg-[#6E1D2F] px-5 py-2.5 text-[13px] font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer transition"
              >
                <span>Sign in</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden border-t border-[#E5DDD2] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {navItems.map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                if (key === "discover") setSelectedRestaurant(null);
                if (key === "history" && !token) {
                  redirectToLogin("history");
                  return;
                }
                setPage(key);
              }}
              className={`shrink-0 py-1 cursor-pointer ${
                page === key
                  ? "text-[#6E1D2F] border-b border-[#6E1D2F]"
                  : "text-[#6B5E57]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8 sm:py-10">
        {page === "login" && (
          <LoginPage
            onSuccess={handleLoginSuccess}
            onCancel={() =>
              setPage(
                returnTo === "history" && !token ? "discover" : returnTo
              )
            }
          />
        )}
        {page === "discover" && (
          <Discover
            restaurants={restaurants}
            onPickRestaurant={handlePickRestaurant}
          />
        )}
        {page === "menu" && selectedRestaurant && (
          <MenuAndBuilder
            restaurant={selectedRestaurant}
            token={token}
            cart={plate}
            onAddCart={handleAddPlate}
            onRemoveCart={(idx) =>
              setPlate((c) => c.filter((_, i) => i !== idx))
            }
            onBack={() => {
              setSelectedRestaurant(null);
              setPage("discover");
            }}
            onGoBook={(attach = false) => {
              setAttachPlateOnBook(attach);
              setPage("booking");
            }}
            onRequireLogin={() => redirectToLogin("menu")}
            onRefreshRestaurants={loadRestaurants}
          />
        )}
        {page === "booking" && selectedRestaurant && (
          <FloorPlanBooking
            restaurant={selectedRestaurant}
            restaurants={restaurants}
            onSwitchRestaurant={setSelectedRestaurant}
            token={token}
            user={user}
            cart={plate}
            onClearCart={() => setPlate([])}
            defaultAttachPlate={attachPlateOnBook}
            onRequireLogin={() => redirectToLogin("booking")}
            onRefreshRestaurants={loadRestaurants}
          />
        )}
        {page === "admin" && token && user?.role === "admin" && (
          <AdminDashboard
            token={token}
            user={user}
            onRefreshRestaurants={loadRestaurants}
          />
        )}
        {page === "history" && (
          <OrderHistory
            token={token}
            user={user}
            onUserUpdate={setUser}
            onRequireLogin={() => redirectToLogin("history")}
            onRefreshRestaurants={loadRestaurants}
          />
        )}
      </main>

      <footer className="border-t border-[#E5DDD2] bg-[#FAF6F0]">
        <div className="mx-auto max-w-7xl px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#6B5E57]">
          <div>
            <span className="font-bold tracking-[-0.03em] text-[#1A1514] text-sm mr-2">
              K̇iLn
            </span>
            <span>
              Made fresh, measured honestly. Ask staff about allergies anytime.
            </span>
          </div>
          <div className="text-[11px] uppercase tracking-[0.14em]">
            Nutrient values are recipe-derived estimates
          </div>
        </div>
      </footer>
    </div>
  );
}
