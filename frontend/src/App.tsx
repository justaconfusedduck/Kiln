import { useEffect, useState } from "react";
import { LogIn, LogOut, UtensilsCrossed } from "lucide-react";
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
  };

  const showRestroTabs =
    selectedRestaurant !== null && (page === "menu" || page === "booking");

  const navItems: [Page, string][] = [
    ["discover", "Discover"],
    ...(showRestroTabs
      ? ([
          ["menu", `Menu: ${selectedRestaurant.name}`],
          ["booking", "Table Booking"],
        ] as [Page, string][])
      : []),
    ["history", "History & Picks"],
    ...(user?.role === "admin" ? ([["admin", "Admin"]] as [Page, string][]) : []),
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <button
              onClick={() => {
                setSelectedRestaurant(null);
                setPage("discover");
              }}
              className="flex items-center gap-2 font-bold text-emerald-700"
            >
              <UtensilsCrossed className="h-5 w-5" />
              <span>NutriCanteen</span>
            </button>
            <nav className="flex flex-wrap gap-2 text-sm">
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
                  className={`rounded-lg px-3 py-1.5 font-medium ${
                    page === key
                      ? "bg-emerald-50 text-emerald-800"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-stone-600">
                  {user.email} ({user.role})
                </span>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 hover:bg-stone-100"
                >
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </button>
              </div>
            ) : (
              <button
                onClick={() => redirectToLogin(page)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
              >
                <LogIn className="h-3.5 w-3.5" /> Login
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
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
    </div>
  );
}
