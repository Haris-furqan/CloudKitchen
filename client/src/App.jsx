import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Spinner } from "./components/ui";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import { homeFor } from "./utils/homeFor";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import CustomerLayout from "./layouts/CustomerLayout";
import CustomerMenu from "./pages/customer/Menu";
import Cart from "./pages/customer/Cart";
import Checkout from "./pages/customer/Checkout";
import Orders from "./pages/customer/Orders";
import OrderDetail from "./pages/customer/OrderDetail";
import Slip from "./pages/customer/Slip";
import NotFound from "./pages/NotFound";

const KitchenLayout = lazy(() => import("./layouts/KitchenLayout"));
const KitchenOrders = lazy(() => import("./pages/kitchen/Orders"));
const Inventory = lazy(() => import("./pages/kitchen/Inventory"));
const Recipes = lazy(() => import("./pages/kitchen/Recipes"));
const StockLog = lazy(() => import("./pages/kitchen/StockLog"));
const KitchenMenu = lazy(() => import("./pages/kitchen/Menu"));
const Revenue = lazy(() => import("./pages/kitchen/Revenue"));
const Staff = lazy(() => import("./pages/kitchen/Staff"));
const RiderLayout = lazy(() => import("./layouts/RiderLayout"));
const Available = lazy(() => import("./pages/rider/Available"));
const Active = lazy(() => import("./pages/rider/Active"));
const History = lazy(() => import("./pages/rider/History"));
const UiDemo = lazy(() => import("./pages/UiDemo"));

function Lazy({ children }) {
  return <Suspense fallback={<Spinner label="Loading page..." />}>{children}</Suspense>;
}

function Home() {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner label="Restoring your session..." />;
  return <Navigate to={user ? homeFor(user.role) : "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      {import.meta.env.DEV && <Route path="/ui-demo" element={<Lazy><UiDemo /></Lazy>} />}

      <Route element={<ProtectedRoute roles={["customer"]} />}>
        <Route element={<CustomerLayout />}>
          <Route path="/menu" element={<CustomerMenu />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["customer", "staff"]} />}>
        <Route path="/orders/:id/slip" element={<main className="min-h-screen bg-cream px-4 py-6"><Slip /></main>} />
      </Route>

      <Route element={<ProtectedRoute roles={["staff"]} />}>
        <Route element={<Lazy><KitchenLayout /></Lazy>}>
          <Route path="/kitchen/orders" element={<Lazy><KitchenOrders /></Lazy>} />
          <Route path="/kitchen/inventory" element={<Lazy><Inventory /></Lazy>} />
          <Route path="/kitchen/recipes" element={<Lazy><Recipes /></Lazy>} />
          <Route path="/kitchen/stock-log" element={<Lazy><StockLog /></Lazy>} />
          <Route path="/kitchen/menu" element={<Lazy><KitchenMenu /></Lazy>} />
          <Route path="/kitchen/revenue" element={<Lazy><Revenue /></Lazy>} />
          <Route path="/kitchen/staff" element={<Lazy><Staff /></Lazy>} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["rider"]} />}>
        <Route element={<Lazy><RiderLayout /></Lazy>}>
          <Route path="/rider/available" element={<Lazy><Available /></Lazy>} />
          <Route path="/rider/active" element={<Lazy><Active /></Lazy>} />
          <Route path="/rider/history" element={<Lazy><History /></Lazy>} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
