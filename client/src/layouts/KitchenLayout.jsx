import { Link, Outlet, useNavigate } from "react-router-dom";
import { BookOpen, ClipboardList, History, Package, Receipt, Settings, Utensils } from "lucide-react";
import { Button, Logo, NavLinks, TopBar } from "../components/ui";
import LowStockAlert from "../components/LowStockAlert";
import { useAuth } from "../context/AuthContext";

export default function KitchenLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = [
    { to: "/kitchen/orders", label: "Orders", icon: ClipboardList },
    { to: "/kitchen/inventory", label: "Inventory", icon: Package },
    { to: "/kitchen/recipes", label: "Recipes", icon: BookOpen },
    { to: "/kitchen/stock-log", label: "Stock log", icon: History },
    { to: "/kitchen/menu", label: "Menu", icon: Utensils },
    { to: "/kitchen/revenue", label: "Revenue", icon: Receipt },
    { to: "/kitchen/staff", label: "Staff", icon: Settings },
  ];
  const signOut = () => { logout(); navigate("/login", { replace: true }); };
  return (
    <div className="min-h-screen bg-cream">
      <TopBar
        left={<Link to="/kitchen/orders"><Logo portal="Kitchen" light /></Link>}
        right={<><span className="hidden max-w-44 truncate text-sm text-white/80 md:block">{user?.name || user?.phone}</span><Button size="sm" variant="accent" onClick={signOut}>Log out</Button></>}
      ><NavLinks items={links} /></TopBar>
      <main className="mx-auto max-w-7xl"><div className="px-4 pt-6 empty:hidden"><LowStockAlert /></div><Outlet /></main>
    </div>
  );
}
